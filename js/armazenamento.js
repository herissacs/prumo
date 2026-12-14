/* Meu termômetro — armazenamento.js
   Guarda todos os dados no localStorage deste navegador.
   Nada sai do aparelho: para levar os dados para outro lugar, use o backup
   (exportar e importar um arquivo .json) na tela de Ajustes. */

const LK = 'termometro-v1'; // chave onde os dados ficam guardados

// Lê os dados salvos no navegador para dentro do estado S.
function carregar() {
  try {
    const j = JSON.parse(localStorage.getItem(LK) || '{}');
    LISTS.forEach(k => {
      S[k] = Array.isArray(j[k]) ? j[k] : [];
    });
    S.cfg = { ...DEF, ...(j.cfg || {}) };
  } catch (e) {
    flash('Não consegui ler os dados salvos neste navegador.');
  }
}

// Grava o estado S inteiro no navegador.
function salvar() {
  try {
    localStorage.setItem(LK, JSON.stringify(S));
  } catch (e) {
    flash('Não consegui salvar: o armazenamento do navegador está cheio ou bloqueado.');
  }
}

// Cria ou atualiza um item de uma lista (tx, rec, cards, goals, debts, accounts).
function put(k, o) {
  const i = S[k].findIndex(x => x.id === o.id);
  if (i >= 0) S[k][i] = o;
  else S[k].push(o);
  render();
  salvar();
}

// Igual ao put, para vários itens de uma vez (por exemplo, na importação de extrato).
function putMany(k, list) {
  for (const o of list) {
    const i = S[k].findIndex(x => x.id === o.id);
    if (i >= 0) S[k][i] = o;
    else S[k].push(o);
  }
  render();
  salvar();
}

// Exclui um item, com opção de desfazer.
function del(k, id) {
  const o = S[k].find(x => x.id === id);
  S[k] = S[k].filter(x => x.id !== id);
  render();
  salvar();
  flash('Item excluído', () => o && put(k, o));
}

// Muda as configurações (saldo conferido, regras, categorias, tema…).
function setCfg(p) {
  S.cfg = { ...S.cfg, ...p };
  render();
  salvar();
}

function init() {
  mode = 'local';
  carregar();
  $('#store').textContent = 'Salvo neste navegador';
  render();
}

/* ---------- backup ---------- */

// Baixa um arquivo .json com todos os dados.
function exportar() {
  const dados = { app: 'meu-termometro', versao: 1, exportadoEm: new Date().toISOString(), dados: S };
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'meu-termometro-backup-' + today() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setCfg({ lastBackup: today() });
  flash('Backup baixado');
}

// Lê um arquivo de backup e, depois de confirmar, substitui os dados atuais.
function importar(file) {
  const fr = new FileReader();
  fr.onload = () => {
    let j;
    try {
      j = JSON.parse(String(fr.result));
    } catch (e) {
      flash('Esse arquivo não é um backup válido');
      return;
    }
    const d = j && j.dados;
    if (!d || !Array.isArray(d.tx) || typeof d.cfg !== 'object') {
      flash('Esse arquivo não é um backup do Meu termômetro');
      return;
    }
    const n = (d.tx || []).length;
    modal(
      'Restaurar backup',
      `<p style="margin:0">O arquivo tem <b>${n}</b> ${n === 1 ? 'lançamento' : 'lançamentos'}${j.exportadoEm ? ' e foi gerado em ' + esc(new Date(j.exportadoEm).toLocaleDateString('pt-BR')) : ''}.</p>
       <p class="neg" style="margin:0"><b>Isso substitui todos os dados que estão neste navegador agora.</b></p>`,
      () => {
        LISTS.forEach(k => {
          S[k] = Array.isArray(d[k]) ? d[k] : [];
        });
        S.cfg = { ...DEF, ...(d.cfg || {}) };
        salvar();
        render();
        flash('Backup restaurado');
      },
      'Substituir meus dados',
    );
  };
  fr.readAsText(file);
}
