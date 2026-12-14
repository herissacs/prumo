/* Prumo — utilitarios.js
   Constantes, formatação de valores e datas, categorias, contas e o estado (S) com todos os dados. */

const $ = s => document.querySelector(s);
const esc = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const R = v => fmt.format(Math.round((+v || 0) * 100) / 100);
const pad = n => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
const ym = d => d.slice(0, 7);
const addM = (s, n) => {
  let [y, m] = s.split('-').map(Number);
  m += n;
  y += Math.floor((m - 1) / 12);
  m = ((((m - 1) % 12) + 12) % 12) + 1;
  return y + '-' + pad(m);
};
const dim = s => {
  const [y, m] = s.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
const dayOf = (s, d) => s + '-' + pad(Math.min(Math.max(1, d), dim(s)));
const MES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const mName = s => MES[+s.slice(5) - 1] + ' ' + s.slice(0, 4);
const mShort = s => MES[+s.slice(5) - 1].slice(0, 3);
const fDate = d => +d.slice(8) + ' ' + MES[+d.slice(5, 7) - 1].slice(0, 3);
const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '' + Math.random()).replace(/-/g, '').slice(0, 20);
const mv = v =>
  (+v || +v === 0) && v !== '' && v != null && +v !== 0
    ? (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';
const money = v => {
  v = String(v ?? '').replace(/[R$\s]/g, '');
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(v);
  return isFinite(n) ? n : 0;
};
const CAT_OUT0 = [
  'Moradia',
  'Mercado',
  'Delivery',
  'Transporte',
  'Lazer',
  'Saúde',
  'Educação',
  'Assinaturas',
  'Compras',
  'Beleza',
  'Viagem',
  'Contas',
  'Outros',
];
const CAT_IN0 = ['Salário', 'Extra', 'Reembolso', 'Outros'];
const PAL = [
  '#6d5efc',
  '#16a34a',
  '#f59e0b',
  '#0ea5e9',
  '#ec4899',
  '#ef4444',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
  '#84cc16',
  '#06b6d4',
  '#a855f7',
  '#64748b',
  '#e11d48',
  '#22c55e',
];
const DEF_CATS = {
  out: CAT_OUT0.map((n, i) => ({ n, c: PAL[i % PAL.length] })),
  in: CAT_IN0.map((n, i) => ({ n, c: ['#16a34a', '#0ea5e9', '#f59e0b', '#64748b'][i] })),
};
const catList = k => (S.cfg.cats && S.cfg.cats[k] && S.cfg.cats[k].length ? S.cfg.cats[k] : DEF_CATS[k]);
let CAT_OUT = CAT_OUT0,
  CAT_IN = CAT_IN0;
function syncCats() {
  CAT_OUT = catList('out').map(x => x.n);
  CAT_IN = catList('in').map(x => x.n);
}
const catColor = n => {
  for (const k of ['out', 'in']) {
    const x = catList(k).find(c => c.n === n);
    if (x) return x.c;
  }
  return n === 'Caixinha' || n === 'Resgate' ? '#6d5efc' : n === 'Transferência' ? '#64748b' : '#9aa1ad';
};
const tag = n => `<span class="tag" style="--cc:${esc(catColor(n))}">${esc(n)}</span>`;
/* contas */
const ACCS = () =>
  S.accounts.length
    ? [...S.accounts].sort((a, b) => (b.def ? 1 : 0) - (a.def ? 1 : 0) || (a.name < b.name ? -1 : 1))
    : [{ id: 'main', name: 'Conta', def: true }];
const defAcc = () => ACCS()[0].id;
const accOf = x => {
  const a = x && x.acc;
  return a && ACCS().some(y => y.id === a) ? a : defAcc();
};
const accName = id => (ACCS().find(a => a.id === id) || { name: 'Conta' }).name;
const accSel = (name, sel, label) =>
  ACCS().length > 1
    ? `<label>${label || 'Conta'}<select name="${name}">${ACCS()
        .map(
          a =>
            `<option value="${esc(a.id)}"${a.id === (sel || defAcc()) ? ' selected' : ''}>${esc(a.name)}</option>`,
        )
        .join('')}</select></label>`
    : `<input type="hidden" name="${name}" value="${esc(defAcc())}">`;
const PAY = { pix: 'Pix', debito: 'Débito', dinheiro: 'Dinheiro', cartao: 'Cartão' };
const CC = ['#6d5efc', '#4f46e5', '#8b7cff', '#475569', '#1f2937'];
const LISTS = ['tx', 'rec', 'cards', 'goals', 'debts', 'accounts'];
const SAVE_CATS = ['Metas', 'Caixinha'];
const DEF = {
  dailyMax: 0,
  projDaily: true,
  savePct: 20,
  budgets: {},
  anchor: null,
  checks: [],
  theme: '',
  reviewSeen: '',
  lastBackup: '',
};
const S = { tx: [], rec: [], cards: [], goals: [], debts: [], accounts: [], cfg: { ...DEF }, _del: {} };
let mode = 'loading',
  C = null,
  mView = ym(today()),
  goalSel = null;
