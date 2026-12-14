/* Prumo — armazenamento.js
   Funções que mudam os dados. Toda mudança:
   1) atualiza o estado S na memória e redesenha a tela;
   2) marca o item com a hora da mudança (_u), para mesclar certo entre aparelhos;
   3) avisa a nuvem (mudou(), em nuvem.js), que salva no aparelho e envia para a conta.
   Aqui também ficam o backup em arquivo (exportar e importar). */

const agora = () => Date.now();

// Troca todos os dados de S pelos de um objeto (vindo da conta, do aparelho ou de um backup).
function aplicarDados(d) {
  d = d || {};
  LISTS.forEach(k => {
    S[k] = Array.isArray(d[k]) ? d[k] : [];
  });
  S.cfg = { ...DEF, ...(d.cfg || {}) };
  S._del = { ...(d._del || {}) };
}

function salvar() {
  mudou();
}

// Cria ou atualiza um item de uma lista (tx, rec, cards, goals, debts, accounts).
function put(k, o) {
  o = { ...o, _u: agora() };
  const i = S[k].findIndex(x => x.id === o.id);
  if (i >= 0) S[k][i] = o;
  else S[k].push(o);
  render();
  salvar();
}

// Igual ao put, para vários itens de uma vez (por exemplo, na importação de extrato).
function putMany(k, list) {
  const t = agora();
  for (let o of list) {
    o = { ...o, _u: t };
    const i = S[k].findIndex(x => x.id === o.id);
    if (i >= 0) S[k][i] = o;
    else S[k].push(o);
  }
  render();
  salvar();
}

// Exclui um item, com opção de desfazer. A exclusão fica registrada para valer nos outros aparelhos.
function del(k, id) {
  const o = S[k].find(x => x.id === id);
  S[k] = S[k].filter(x => x.id !== id);
  S._del = { ...(S._del || {}), [k + ':' + id]: agora() };
  render();
  salvar();
  flash('Item excluído', () => o && put(k, o));
}

// Muda as configurações (saldo conferido, regras, categorias, tema…).
function setCfg(p) {
  S.cfg = { ...S.cfg, ...p, _u: agora() };
  render();
  salvar();
}

function init() {
  iniciarNuvem();
}

/* ---------- backup em arquivo ---------- */

// Baixa um arquivo .json com todos os dados (sem criptografia: guarde em lugar seguro).
function exportar() {
  const dados = { app: 'prumo', versao: 2, exportadoEm: new Date().toISOString(), dados: S };
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'prumo-backup-' + today() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setCfg({ lastBackup: today() });
  flash('Backup baixado');
}

// Lê um arquivo de backup e, depois de confirmar, substitui os dados atuais (em todos os aparelhos).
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
      flash('Esse arquivo não é um backup do Prumo');
      return;
    }
    const n = (d.tx || []).length;
    modal(
      'Restaurar backup',
      `<p style="margin:0">O arquivo tem <b>${n}</b> ${n === 1 ? 'lançamento' : 'lançamentos'}${
        j.exportadoEm ? ' e foi gerado em ' + esc(new Date(j.exportadoEm).toLocaleDateString('pt-BR')) : ''
      }.</p>
       <p class="neg" style="margin:0"><b>Isso substitui todos os seus dados atuais, em todos os aparelhos.</b></p>`,
      () => {
        // O que existia e não está no backup fica marcado como excluído, para sumir dos outros aparelhos também.
        const t0 = agora(),
          antes = {};
        LISTS.forEach(k => S[k].forEach(o => (antes[k + ':' + o.id] = t0)));
        aplicarDados(d);
        LISTS.forEach(k => S[k].forEach(o => delete antes[k + ':' + o.id]));
        const t = agora();
        LISTS.forEach(k => {
          S[k] = S[k].map(o => ({ ...o, _u: t }));
        });
        S.cfg._u = t;
        S._del = antes;
        render();
        salvar();
        flash('Backup restaurado');
      },
      'Substituir meus dados',
    );
  };
  fr.readAsText(file);
}
