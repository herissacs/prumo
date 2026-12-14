/* Prumo — nuvem.js
   Login (Google ou e-mail e senha) e sincronização com o Supabase.

   - Os dados saem do aparelho já criptografados (veja cripto.js). No Supabase fica um "cofre" por pessoa.
   - Funciona sem internet: tudo é salvo primeiro no aparelho (também criptografado) e enviado quando a conexão volta.
   - Se a pessoa mexer em dois aparelhos ao mesmo tempo, as mudanças são mescladas item a item (vale a mais recente).

   A URL e a chave abaixo são públicas por natureza: quem protege os dados são as regras do banco
   (Row Level Security, no arquivo supabase/configurar.sql) e a criptografia.
   NUNCA coloque aqui a chave secreta (service_role / secret). */

const SUPA_URL = 'https://hvgiipcsrofstxlhftes.supabase.co';
const SUPA_CHAVE = 'sb_publishable_lGtTM0hMPOhY-bZ4ufJRiw_3DvVZ9cA';
const SITE = location.origin + location.pathname;

let sb = null, // cliente do Supabase
  usuario = null,
  DEK = null, // chave dos dados (só em memória e no IndexedDB deste aparelho)
  rev = 0, // versão do cofre que este aparelho conhece
  sujo = false, // há mudanças ainda não enviadas
  mudancas = 0,
  abrindo = false,
  enviando = false,
  timerEnvio = null,
  ultimoSync = null,
  cofreRemoto = null, // usado nas telas de senha
  pend = {}; // dados temporários das telas de criação

const estaOnline = () => navigator.onLine !== false;
const localKey = uid => 'prumo-local:' + uid;
const LK_ANTIGO = 'prumo-v1'; // onde os dados ficavam antes do login

function setStatus(t) {
  const e = $('#store');
  if (e) e.textContent = t;
}

/* ---------- início ---------- */
async function iniciarNuvem() {
  telaAuth('carregando');
  if (!window.supabase || !window.supabase.createClient)
    return telaAuth('erro', 'Não consegui carregar o login. Confira a internet e recarregue a página.');
  sb = window.supabase.createClient(SUPA_URL, SUPA_CHAVE, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  sb.auth.onAuthStateChange((ev, ses) => {
    if (ev === 'PASSWORD_RECOVERY') {
      usuario = ses && ses.user;
      telaAuth('novaSenhaLogin');
    } else if (ev === 'SIGNED_IN' && ses && !usuario) {
      usuario = ses.user;
      setTimeout(abrirCofre, 0);
    }
  });
  let ses = null;
  try {
    ses = (await sb.auth.getSession()).data.session;
  } catch (e) {}
  limparUrl();
  if (!ses) return usuario ? null : telaAuth('entrar');
  usuario = ses.user;
  await abrirCofre();
}

// Tira da barra de endereço o código que volta do login do Google ou do link do e-mail.
function limparUrl() {
  if (/[?&](code|error)=/.test(location.search)) history.replaceState(null, '', SITE + location.hash);
}

// Abre os dados da pessoa: primeiro a cópia do aparelho; se não houver, busca no Supabase.
async function abrirCofre() {
  if (abrindo || !usuario) return;
  abrindo = true;
  try {
    const uid = usuario.id,
      chave = await lerChave(uid),
      loc = lerLocal(uid);
    if (chave && loc) {
      try {
        aplicarDados(await decifrar(chave, loc.iv, loc.ct));
        DEK = chave;
        rev = loc.rev || 0;
        sujo = !!loc.sujo;
        entrarNoApp();
        puxar();
        return;
      } catch (e) {
        /* cópia local ilegível: busca no servidor */
      }
    }
    if (!estaOnline()) return telaAuth('semInternet');
    telaAuth('carregando');
    const { data, error } = await sb.from('cofres').select('*').eq('user_id', uid).maybeSingle();
    if (error) return telaAuth('erro', erroBanco(error));
    if (!data) return telaAuth('criarSenha');
    cofreRemoto = data;
    if (chave) {
      try {
        aplicarDados(await decifrar(chave, data.iv_dados, data.dados));
        DEK = chave;
        rev = data.rev;
        sujo = false;
        await salvarLocal();
        entrarNoApp();
        return;
      } catch (e) {
        /* a senha foi trocada em outro aparelho: pede de novo */
      }
    }
    telaAuth('pedirSenha');
  } finally {
    abrindo = false;
  }
}

function entrarNoApp() {
  mode = 'app';
  document.body.classList.remove('pre');
  $('#auth').hidden = true;
  setStatus(sujo ? 'Salvo no aparelho' : 'Sincronizado');
  render();
  if (sujo) agendarEnvio();
}

/* ---------- dados no aparelho ---------- */
function lerLocal(uid) {
  try {
    return JSON.parse(localStorage.getItem(localKey(uid)) || 'null');
  } catch (e) {
    return null;
  }
}
async function salvarLocal() {
  if (!DEK || !usuario) return;
  try {
    const c = await cifrar(DEK, S);
    localStorage.setItem(localKey(usuario.id), JSON.stringify({ iv: c.iv, ct: c.ct, rev, sujo }));
  } catch (e) {
    flash('Não consegui salvar no aparelho: o armazenamento do navegador está cheio ou bloqueado.');
  }
}

// Chamada a cada mudança (por salvar(), em armazenamento.js).
let timerLocal = null;
function mudou() {
  if (mode !== 'app') return;
  sujo = true;
  mudancas++;
  clearTimeout(timerLocal);
  timerLocal = setTimeout(salvarLocal, 300);
  agendarEnvio();
}

/* ---------- sincronização ---------- */
function agendarEnvio(ms = 1200) {
  clearTimeout(timerEnvio);
  timerEnvio = setTimeout(enviar, ms);
}

async function enviar(tentativa = 0) {
  if (!sujo || enviando || !DEK) return;
  if (!estaOnline()) return setStatus('Sem internet: salvo no aparelho');
  enviando = true;
  setStatus('Salvando…');
  const n = mudancas;
  try {
    const c = await cifrar(DEK, S);
    const { data, error } = await sb
      .from('cofres')
      .update({ iv_dados: c.iv, dados: c.ct, rev: rev + 1, atualizado_em: new Date().toISOString() })
      .eq('user_id', usuario.id)
      .eq('rev', rev)
      .select('rev');
    if (error) throw error;
    if (!data || !data.length) {
      // Outro aparelho salvou antes: junta as mudanças e tenta de novo.
      enviando = false;
      await puxar(true);
      if (tentativa < 3) return enviar(tentativa + 1);
      throw new Error('conflito');
    }
    rev = data[0].rev;
    sujo = mudancas !== n;
    ultimoSync = Date.now();
    await salvarLocal();
    setStatus(sujo ? 'Salvando…' : 'Sincronizado');
    if (sujo) agendarEnvio();
  } catch (e) {
    setStatus(estaOnline() ? 'Não sincronizou: vou tentar de novo' : 'Sem internet: salvo no aparelho');
    agendarEnvio(20000);
  } finally {
    enviando = false;
  }
}

// Busca a versão do servidor. Se for mais nova, mescla com o que está no aparelho.
async function puxar(forcar = false) {
  if (!DEK || !estaOnline()) return;
  try {
    const { data, error } = await sb
      .from('cofres')
      .select('rev,iv_dados,dados')
      .eq('user_id', usuario.id)
      .maybeSingle();
    if (error || !data) return;
    if (data.rev <= rev && !forcar) return;
    const remoto = await decifrar(DEK, data.iv_dados, data.dados);
    aplicarDados(sujo ? mesclar(S, remoto) : remoto);
    rev = data.rev;
    ultimoSync = Date.now();
    await salvarLocal();
    if (mode === 'app') render();
    if (sujo) agendarEnvio(300);
    else setStatus('Sincronizado');
  } catch (e) {
    /* tenta de novo na próxima vez */
  }
}

// Junta duas versões dos dados: em cada item vale a mudança mais recente (_u); exclusões também valem.
function mesclar(a, b) {
  const del = { ...(b._del || {}) };
  for (const k in a._del || {}) del[k] = Math.max(del[k] || 0, a._del[k]);
  const out = { _del: del };
  for (const k of LISTS) {
    const m = new Map();
    for (const o of [...(b[k] || []), ...(a[k] || [])]) {
      const x = m.get(o.id);
      if (!x || (o._u || 0) >= (x._u || 0)) m.set(o.id, o);
    }
    out[k] = [...m.values()].filter(o => !(del[k + ':' + o.id] > (o._u || 0)));
  }
  out.cfg = ((a.cfg && a.cfg._u) || 0) >= ((b.cfg && b.cfg._u) || 0) ? a.cfg : b.cfg;
  return out;
}

window.addEventListener('online', () => {
  if (mode === 'app') {
    puxar();
    agendarEnvio(500);
  }
});
window.addEventListener('offline', () => mode === 'app' && setStatus('Sem internet: salvo no aparelho'));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && mode === 'app') puxar();
});

/* ---------- criar, abrir e recuperar o cofre ---------- */
const embrulhoSenha = c => ({ sal: c.sal_senha, iv: c.iv_senha, chave: c.chave_senha });
const embrulhoCodigo = c => ({ sal: c.sal_rec, iv: c.iv_rec, chave: c.chave_rec });

async function criarCofre(dadosIniciais) {
  const dek = await novaChaveDados();
  const ws = await embrulhar(dek, pend.senha),
    wr = await embrulhar(dek, normalizarCodigo(pend.codigo));
  aplicarDados(dadosIniciais || {});
  const t = Date.now();
  for (const k of LISTS) S[k] = S[k].map(o => ({ ...o, _u: o._u || t }));
  S.cfg._u = S.cfg._u || t;
  const c = await cifrar(dek, S);
  const { error } = await sb.from('cofres').insert({
    user_id: usuario.id,
    sal_senha: ws.sal,
    iv_senha: ws.iv,
    chave_senha: ws.chave,
    sal_rec: wr.sal,
    iv_rec: wr.iv,
    chave_rec: wr.chave,
    iv_dados: c.iv,
    dados: c.ct,
    rev: 1,
  });
  if (error) throw error;
  DEK = await chaveParaGuardar(dek);
  await guardarChave(usuario.id, DEK);
  rev = 1;
  sujo = false;
  pend = {};
  await salvarLocal();
  entrarNoApp();
}

async function abrirComSenha(senha) {
  const dek = await desembrulhar(embrulhoSenha(cofreRemoto), senha); // erro = senha errada
  aplicarDados(await decifrar(dek, cofreRemoto.iv_dados, cofreRemoto.dados));
  DEK = dek;
  await guardarChave(usuario.id, dek);
  rev = cofreRemoto.rev;
  sujo = false;
  await salvarLocal();
  entrarNoApp();
}

async function recuperarComCodigo(codigo, novaSenha) {
  const dek = await desembrulhar(embrulhoCodigo(cofreRemoto), normalizarCodigo(codigo), true);
  const ws = await embrulhar(dek, novaSenha);
  const { error } = await sb
    .from('cofres')
    .update({ sal_senha: ws.sal, iv_senha: ws.iv, chave_senha: ws.chave })
    .eq('user_id', usuario.id);
  if (error) throw error;
  aplicarDados(await decifrar(dek, cofreRemoto.iv_dados, cofreRemoto.dados));
  DEK = await chaveParaGuardar(dek);
  await guardarChave(usuario.id, DEK);
  rev = cofreRemoto.rev;
  sujo = false;
  await salvarLocal();
  entrarNoApp();
}

async function buscarCofre() {
  const { data, error } = await sb.from('cofres').select('*').eq('user_id', usuario.id).single();
  if (error) throw error;
  return data;
}

/* ---------- ações da tela Ajustes ---------- */
function contaHtml() {
  if (!usuario) return '';
  const prov =
    (usuario.app_metadata && usuario.app_metadata.provider) === 'google' ? 'Google' : 'e-mail e senha';
  return `<p style="margin:0 0 4px">Conectada como <b>${esc(usuario.email || '')}</b> <span class="mute">(${prov})</span></p>
  <p class="mute" style="margin:0 0 14px;font-size:14px">Seus dados ficam salvos na sua conta, criptografados: só quem tem a sua senha dos dados consegue lê-los. ${
    ultimoSync
      ? 'Última sincronização às ' +
        new Date(ultimoSync).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
        '.'
      : ''
  }</p>
  <div class="row"><button class="sm" data-a="syncagora">Sincronizar agora</button><button class="sm ghost" data-a="trocarsenha">Trocar senha dos dados</button><button class="sm ghost" data-a="novocodigo">Novo código de recuperação</button><button class="sm ghost" data-a="sair">Sair da conta</button></div>
  <button class="sm ghost" data-a="apagarconta" style="margin-top:14px;color:var(--pk)">Apagar minha conta e meus dados</button>`;
}

async function syncAgora() {
  if (!estaOnline()) return flash('Sem internet agora. Os dados estão salvos no aparelho.');
  await puxar(true);
  sujo = true;
  await enviar();
  flash('Sincronizado');
}

function trocarSenhaDados() {
  modal(
    'Trocar senha dos dados',
    `<label>Senha dos dados atual<input type="password" name="atual" required autocomplete="current-password"></label>
  <label>Nova senha dos dados<input type="password" name="nova" required minlength="8" autocomplete="new-password"></label>
  <label>Repita a nova senha<input type="password" name="nova2" required minlength="8" autocomplete="new-password"></label>`,
    fd => {
      if (fd.nova.length < 8) return (flash('A nova senha precisa ter pelo menos 8 caracteres'), false);
      if (fd.nova !== fd.nova2) return (flash('As senhas novas não são iguais'), false);
      (async () => {
        try {
          const c = await buscarCofre();
          const dek = await desembrulhar(embrulhoSenha(c), fd.atual, true);
          const ws = await embrulhar(dek, fd.nova);
          const { error } = await sb
            .from('cofres')
            .update({ sal_senha: ws.sal, iv_senha: ws.iv, chave_senha: ws.chave })
            .eq('user_id', usuario.id);
          if (error) throw error;
          flash('Senha dos dados trocada');
        } catch (e) {
          flash(
            e && e.name === 'OperationError'
              ? 'Senha atual incorreta'
              : 'Não consegui trocar a senha. Confira a internet.',
          );
        }
      })();
    },
    'Trocar senha',
  );
}

function novoCodigoRecuperacao() {
  modal(
    'Novo código de recuperação',
    `<p class="mute" style="margin:0">O código antigo deixa de funcionar.</p><label>Sua senha dos dados<input type="password" name="atual" required autocomplete="current-password"></label>`,
    fd => {
      (async () => {
        try {
          const c = await buscarCofre();
          const dek = await desembrulhar(embrulhoSenha(c), fd.atual, true);
          const codigo = novoCodigo();
          const wr = await embrulhar(dek, codigo);
          const { error } = await sb
            .from('cofres')
            .update({ sal_rec: wr.sal, iv_rec: wr.iv, chave_rec: wr.chave })
            .eq('user_id', usuario.id);
          if (error) throw error;
          modal(
            'Seu novo código',
            `<p style="margin:0">Guarde este código em um lugar seguro (por exemplo, no gerenciador de senhas ou impresso). Ele é a única forma de recuperar seus dados se você esquecer a senha dos dados.</p><div class="codigo">${esc(codigo)}</div>
            <button type="button" class="ghost" data-a="copiarcod" data-cod="${esc(codigo)}">Copiar código</button>`,
            () => {},
            'Guardei o código',
          );
        } catch (e) {
          flash(
            e && e.name === 'OperationError'
              ? 'Senha incorreta'
              : 'Não consegui gerar o código. Confira a internet.',
          );
        }
      })();
    },
    'Gerar código',
  );
}

async function sairDaConta() {
  if (sujo && estaOnline()) await enviar();
  if (sujo)
    return modal(
      'Sair sem sincronizar?',
      '<p style="margin:0">Há mudanças que ainda não foram enviadas. Se sair agora, elas se perdem.</p>',
      () => {
        sujo = false;
        sairDaConta();
      },
      'Sair mesmo assim',
    );
  const uid = usuario.id;
  await apagarChave(uid);
  localStorage.removeItem(localKey(uid));
  try {
    await sb.auth.signOut();
  } catch (e) {}
  location.href = SITE;
}

function apagarConta() {
  modal(
    'Apagar conta e dados',
    `<p style="margin:0">Isso apaga sua conta e todos os seus dados do Prumo, de todos os aparelhos. <b class="neg">Não dá para desfazer.</b> Se quiser, baixe um backup antes.</p>
  <label>Para confirmar, escreva APAGAR<input name="conf" required autocomplete="off"></label>`,
    fd => {
      if (String(fd.conf).trim().toUpperCase() !== 'APAGAR')
        return (flash('Escreva APAGAR para confirmar'), false);
      (async () => {
        const { error } = await sb.rpc('apagar_minha_conta');
        if (error) return flash('Não consegui apagar. Confira a internet e tente de novo.');
        const uid = usuario.id;
        await apagarChave(uid);
        localStorage.removeItem(localKey(uid));
        try {
          await sb.auth.signOut();
        } catch (e) {}
        location.href = SITE;
      })();
    },
    'Apagar tudo',
  );
}

/* ---------- telas de entrada ---------- */
const LOGO =
  '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5v8.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="8.2" y="9" width="7.6" height="3.2" rx="1.2" fill="currentColor"/><path d="M8.4 12.6h7.2L12 22z" fill="currentColor"/></svg>';

function erroBanco(e) {
  const m = String((e && (e.message || e.code)) || '');
  const det = ' (detalhe: ' + m.slice(0, 160) + ')';
  if (/permission denied/i.test(m))
    return 'O banco existe, mas falta a permissão de acesso. Rode de novo o arquivo supabase/configurar.sql no Supabase.' + det;
  if (/relation|does not exist|schema cache|cofres/i.test(m))
    return 'O banco de dados ainda não foi configurado. Rode o arquivo supabase/configurar.sql no Supabase.' + det;
  return 'Não consegui falar com o servidor. Confira a internet e tente de novo.' + (m ? det : '');
}
function erroLogin(e) {
  const m = String((e && e.message) || '');
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/already registered|already been registered/i.test(m))
    return 'Esse e-mail já tem conta. Entre ou use "Esqueci minha senha".';
  if (/password/i.test(m) && /6|characters|weak/i.test(m))
    return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
  if (/rate|too many/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos.';
  return 'Não deu certo agora. Confira a internet e tente de novo.';
}

function telaAuth(nome, msg) {
  document.body.classList.add('pre');
  const box = $('#auth');
  box.hidden = false;
  const aviso = msg ? `<p class="amsg">${esc(msg)}</p>` : '';
  const voltar = '<button type="button" class="link" data-auth="entrar">Voltar para entrar</button>';
  const T = {
    carregando: `<p class="mute">Abrindo o Prumo…</p>`,
    erro: `${aviso}<button type="button" data-auth="recarregar">Tentar de novo</button>`,
    semInternet: `<p>Para entrar pela primeira vez neste aparelho, conecte-se à internet.</p><button type="button" data-auth="recarregar">Tentar de novo</button>`,
    entrar: `<h2>Entrar no Prumo</h2>${aviso}
      <button type="button" class="google" data-auth="google"><span class="g">G</span> Entrar com Google</button>
      <div class="ou"><span>ou</span></div>
      <form data-form="entrar"><label>E-mail<input type="email" name="email" required autocomplete="email"></label>
      <label>Senha<input type="password" name="senha" required autocomplete="current-password"></label>
      <button type="submit">Entrar</button></form>
      <div class="links"><button type="button" class="link" data-auth="cadastro">Criar conta</button><button type="button" class="link" data-auth="esqueci">Esqueci minha senha</button></div>`,
    cadastro: `<h2>Criar conta</h2>${aviso}
      <form data-form="cadastro"><label>E-mail<input type="email" name="email" required autocomplete="email"></label>
      <label>Senha (mínimo 8 caracteres)<input type="password" name="senha" required minlength="8" autocomplete="new-password"></label>
      <label>Repita a senha<input type="password" name="senha2" required minlength="8" autocomplete="new-password"></label>
      <button type="submit">Criar conta</button></form>${voltar}`,
    esqueci: `<h2>Esqueci minha senha</h2>${aviso}<p class="mute">Enviamos um link para você criar uma senha nova.</p>
      <form data-form="esqueci"><label>E-mail<input type="email" name="email" required autocomplete="email"></label><button type="submit">Enviar link</button></form>${voltar}`,
    aviso: `${aviso}${voltar}`,
    novaSenhaLogin: `<h2>Nova senha de login</h2>${aviso}
      <form data-form="novaSenhaLogin"><label>Nova senha (mínimo 8 caracteres)<input type="password" name="senha" required minlength="8" autocomplete="new-password"></label>
      <label>Repita a senha<input type="password" name="senha2" required minlength="8" autocomplete="new-password"></label><button type="submit">Salvar senha</button></form>`,
    criarSenha: `<h2>Crie sua senha dos dados</h2>${aviso}
      <p>Seus dados são trancados no seu aparelho com uma <b>senha dos dados</b>, diferente da senha de login. Assim, só você consegue lê-los, nem a dona do app.</p>
      <p class="mute" style="font-size:14px">Ela é pedida uma vez em cada aparelho novo. Dica: use uma frase fácil de lembrar.</p>
      <form data-form="criarSenha"><label>Senha dos dados (mínimo 8 caracteres)<input type="password" name="senha" required minlength="8" autocomplete="new-password"></label>
      <label>Repita a senha dos dados<input type="password" name="senha2" required minlength="8" autocomplete="new-password"></label>
      <label class="chk"><input type="checkbox" name="ok" required> Entendi que, se eu esquecer essa senha e perder o código de recuperação, ninguém consegue recuperar meus dados.</label>
      <button type="submit">Continuar</button></form>${sairLink()}`,
    codigo: `<h2>Seu código de recuperação</h2>
      <p>Se um dia você esquecer a senha dos dados, este código é a única forma de recuperar tudo. <b>Guarde em um lugar seguro</b> (gerenciador de senhas, impresso, anotado longe do celular).</p>
      <div class="codigo">${esc(pend.codigo || '')}</div>
      <button type="button" class="ghost" data-a="copiarcod" data-cod="${esc(pend.codigo || '')}">Copiar código</button>
      <form data-form="codigo"><label class="chk"><input type="checkbox" name="ok" required> Guardei meu código de recuperação</label><button type="submit">Continuar</button></form>`,
    trazer: trazerHtml(aviso),
    pedirSenha: `<h2>Digite sua senha dos dados</h2>${aviso}<p class="mute">Conta: ${esc((usuario && usuario.email) || '')}. Ela é pedida uma vez neste aparelho.</p>
      <form data-form="pedirSenha"><label>Senha dos dados<input type="password" name="senha" required autocomplete="current-password"></label><button type="submit">Abrir meus dados</button></form>
      <div class="links"><button type="button" class="link" data-auth="recuperar">Esqueci a senha dos dados</button>${sairLink(true)}</div>`,
    recuperar: `<h2>Recuperar com o código</h2>${aviso}
      <form data-form="recuperar"><label>Código de recuperação<input name="codigo" required autocomplete="off" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="text-transform:uppercase"></label>
      <label>Nova senha dos dados (mínimo 8 caracteres)<input type="password" name="senha" required minlength="8" autocomplete="new-password"></label>
      <label>Repita a nova senha<input type="password" name="senha2" required minlength="8" autocomplete="new-password"></label>
      <button type="submit">Recuperar meus dados</button></form><button type="button" class="link" data-auth="pedirSenha">Voltar</button>`,
  };
  box.querySelector('.authbox').innerHTML =
    `<div class="abrand">${LOGO}<b>Prumo</b></div>${T[nome] || T.erro}`;
  const i = box.querySelector('input:not([type=checkbox])');
  if (i) setTimeout(() => i.focus(), 50);
}
const sairLink = inline =>
  `<button type="button" class="link" data-auth="sair"${inline ? '' : ' style="margin-top:6px"'}>Entrar com outra conta</button>`;

function antigosDados() {
  try {
    const j = JSON.parse(localStorage.getItem(LK_ANTIGO) || 'null');
    return j && Array.isArray(j.tx) ? j : null;
  } catch (e) {
    return null;
  }
}
function trazerHtml(aviso) {
  const a = antigosDados();
  return `<h2>Por onde começar?</h2>${aviso || ''}
    <div class="opts">
      ${a ? `<button type="button" data-auth="trazerLocal">Trazer os dados deste navegador <small>${a.tx.length} lançamentos</small></button>` : ''}
      <button type="button" class="ghost" data-auth="trazerArquivo">Restaurar um arquivo de backup <small>arquivo .json baixado em Ajustes</small></button>
      <button type="button" class="ghost" data-auth="zero">Começar do zero</button>
    </div><input type="file" id="authFile" accept=".json,application/json" hidden>`;
}

async function comecar(dados) {
  telaAuth('carregando');
  try {
    await criarCofre(dados);
    if (dados && dados === antigosDados()) localStorage.removeItem(LK_ANTIGO);
  } catch (e) {
    telaAuth('trazer', erroBanco(e));
  }
}

// Cliques nas telas de entrada
document.addEventListener('click', async e => {
  const cp = e.target.closest('[data-a=copiarcod]');
  if (cp) {
    e.preventDefault();
    navigator.clipboard.writeText(cp.dataset.cod).then(
      () => flash('Código copiado'),
      () => flash('Não consegui copiar: selecione o código e copie'),
    );
    return;
  }
  const b = e.target.closest('[data-auth]');
  if (!b) return;
  const a = b.dataset.auth;
  if (a === 'recarregar') return location.reload();
  if (a === 'google') {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: SITE } });
    if (error) telaAuth('entrar', 'O login com Google ainda não está ativado.');
    return;
  }
  if (a === 'sair') {
    try {
      await sb.auth.signOut();
    } catch (_) {}
    usuario = null;
    return telaAuth('entrar');
  }
  if (a === 'zero') return comecar({});
  if (a === 'trazerLocal') {
    const d = antigosDados();
    return comecar(d);
  }
  if (a === 'trazerArquivo') return $('#authFile').click();
  telaAuth(a);
});
document.addEventListener('change', e => {
  if (e.target.id !== 'authFile' || !e.target.files[0]) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(String(fr.result));
      if (!j.dados || !Array.isArray(j.dados.tx)) throw 0;
      comecar(j.dados);
    } catch (_) {
      telaAuth('trazer', 'Esse arquivo não é um backup do Prumo.');
    }
  };
  fr.readAsText(e.target.files[0]);
});

// Formulários das telas de entrada
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(f)),
    nome = f.dataset.form;
  const btn = f.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  try {
    if (nome === 'entrar') {
      const { data, error } = await sb.auth.signInWithPassword({
        email: fd.email.trim(),
        password: fd.senha,
      });
      if (error) return telaAuth('entrar', erroLogin(error));
      usuario = data.user;
      return abrirCofre();
    }
    if (nome === 'cadastro') {
      if (fd.senha !== fd.senha2) return telaAuth('cadastro', 'As senhas não são iguais.');
      const { data, error } = await sb.auth.signUp({
        email: fd.email.trim(),
        password: fd.senha,
        options: { emailRedirectTo: SITE },
      });
      if (error) return telaAuth('cadastro', erroLogin(error));
      if (data.session) {
        usuario = data.user;
        return abrirCofre();
      }
      return telaAuth(
        'aviso',
        'Enviamos um link de confirmação para ' +
          fd.email.trim() +
          '. Abra o e-mail e toque no link para entrar.',
      );
    }
    if (nome === 'esqueci') {
      await sb.auth.resetPasswordForEmail(fd.email.trim(), { redirectTo: SITE });
      return telaAuth(
        'aviso',
        'Se esse e-mail tiver conta, você vai receber um link para criar uma senha nova.',
      );
    }
    if (nome === 'novaSenhaLogin') {
      if (fd.senha !== fd.senha2) return telaAuth('novaSenhaLogin', 'As senhas não são iguais.');
      const { error } = await sb.auth.updateUser({ password: fd.senha });
      if (error) return telaAuth('novaSenhaLogin', erroLogin(error));
      flash('Senha de login trocada');
      return abrirCofre();
    }
    if (nome === 'criarSenha') {
      if (fd.senha !== fd.senha2) return telaAuth('criarSenha', 'As senhas não são iguais.');
      pend = { senha: fd.senha, codigo: novoCodigo() };
      return telaAuth('codigo');
    }
    if (nome === 'codigo') return telaAuth('trazer');
    if (nome === 'pedirSenha') {
      telaAuth('carregando');
      try {
        await abrirComSenha(fd.senha);
      } catch (err) {
        telaAuth(
          'pedirSenha',
          err && err.name === 'OperationError' ? 'Senha dos dados incorreta.' : erroBanco(err),
        );
      }
      return;
    }
    if (nome === 'recuperar') {
      if (fd.senha !== fd.senha2) return telaAuth('recuperar', 'As senhas não são iguais.');
      telaAuth('carregando');
      try {
        await recuperarComCodigo(fd.codigo, fd.senha);
        flash('Dados recuperados. Use a nova senha dos dados daqui para frente.');
      } catch (err) {
        telaAuth(
          'recuperar',
          err && err.name === 'OperationError' ? 'Código de recuperação incorreto.' : erroBanco(err),
        );
      }
    }
  } finally {
    if (btn && btn.isConnected) btn.disabled = false;
  }
});
