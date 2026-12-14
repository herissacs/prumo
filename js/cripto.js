/* Prumo — cripto.js
   Criptografia feita no próprio aparelho, com a Web Crypto do navegador.

   Como funciona:
   - Cada pessoa tem uma "chave dos dados" (DEK) aleatória, que tranca e destranca os dados (AES-GCM 256).
   - Essa chave nunca sai do aparelho aberta. No servidor ela fica guardada duas vezes, embrulhada:
       1) pela "senha dos dados" da pessoa (PBKDF2 com 600.000 rodadas);
       2) pelo "código de recuperação", para quando a pessoa esquecer a senha.
   - Sem a senha ou o código, nem a dona do projeto consegue ler os dados no Supabase.
   - Neste aparelho, a chave fica guardada no IndexedDB como "não exportável": dá para usar,
     mas nenhum script consegue copiá-la. Ao sair da conta, ela é apagada. */

const te = new TextEncoder();
const td = new TextDecoder();
const RODADAS = 600000;

// Bytes aleatórios
const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));

// Bytes <-> texto base64 (em pedaços, para não estourar com arquivos grandes)
function b64(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Transforma uma senha (ou código) em uma chave que embrulha a chave dos dados.
async function derivar(segredo, sal) {
  const base = await crypto.subtle.importKey('raw', te.encode(segredo), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sal, iterations: RODADAS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

// Cria uma chave dos dados nova (exportável só para poder ser embrulhada).
const novaChaveDados = () =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);

// Embrulha a chave dos dados com uma senha ou código.
async function embrulhar(dek, segredo) {
  const sal = aleatorio(16),
    iv = aleatorio(12);
  const kek = await derivar(segredo, sal);
  const w = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv });
  return { sal: b64(sal), iv: b64(iv), chave: b64(w) };
}

// Desembrulha a chave dos dados. Dá erro se a senha estiver errada.
async function desembrulhar(e, segredo, exportavel = false) {
  const kek = await derivar(segredo, deB64(e.sal));
  return crypto.subtle.unwrapKey(
    'raw',
    deB64(e.chave),
    kek,
    { name: 'AES-GCM', iv: deB64(e.iv) },
    { name: 'AES-GCM', length: 256 },
    exportavel,
    ['encrypt', 'decrypt'],
  );
}

// Cópia não exportável de uma chave, para guardar no aparelho.
async function chaveParaGuardar(dek) {
  const raw = await crypto.subtle.exportKey('raw', dek);
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

// Tranca e destranca os dados (qualquer objeto JSON).
async function cifrar(dek, obj) {
  const iv = aleatorio(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, te.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function decifrar(dek, iv, ct) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, dek, deB64(ct));
  return JSON.parse(td.decode(pt));
}

// Código de recuperação: 20 letras e números, sem os que se confundem (0/O, 1/I).
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function novoCodigo() {
  const r = aleatorio(20);
  let s = '';
  for (let i = 0; i < 20; i++) s += ALFA[r[i] % 32] + (i % 5 === 4 && i < 19 ? '-' : '');
  return s;
}
const normalizarCodigo = s =>
  String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/(.{5})(?=.)/g, '$1-');

/* ---------- guardar a chave neste aparelho (IndexedDB) ---------- */
function bancoLocal() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('prumo', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('chaves');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
async function guardarChave(uid, chave) {
  const db = await bancoLocal();
  return new Promise((ok, erro) => {
    const t = db.transaction('chaves', 'readwrite');
    t.objectStore('chaves').put(chave, uid);
    t.oncomplete = () => ok();
    t.onerror = () => erro(t.error);
  });
}
async function lerChave(uid) {
  try {
    const db = await bancoLocal();
    return await new Promise(ok => {
      const r = db.transaction('chaves').objectStore('chaves').get(uid);
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ok(null);
    });
  } catch (e) {
    return null;
  }
}
async function apagarChave(uid) {
  try {
    const db = await bancoLocal();
    await new Promise(ok => {
      const t = db.transaction('chaves', 'readwrite');
      t.objectStore('chaves').delete(uid);
      t.oncomplete = t.onerror = () => ok();
    });
  } catch (e) {}
}
