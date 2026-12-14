/* Meu termômetro — busca-e-graficos.js
   Gráfico de gastos por categoria e a busca de lançamentos. */

/* ---------- gráfico por categoria e busca ---------- */
function catChart(M) {
  const cur = C.spend[M] || {},
    prev = C.spend[addM(M, -1)] || {};
  const cats = [...new Set([...Object.keys(cur), ...Object.keys(prev)])]
    .filter(c => (cur[c] || 0) > 0)
    .sort((a, b) => (cur[b] || 0) - (cur[a] || 0));
  if (!cats.length) return `<p class="mute" style="margin:0">Sem gastos em ${mName(M)}.</p>`;
  const mx = Math.max(...cats.map(c => Math.max(cur[c] || 0, prev[c] || 0))),
    tot = cats.reduce((a, c) => a + (cur[c] || 0), 0);
  return `<p class="mute" style="margin:0 0 12px;font-size:14px">Total ${R(tot)} · a faixa clara é ${mName(addM(M, -1))}</p><div class="cats">${cats
    .map(c => {
      const a = cur[c] || 0,
        b = prev[c] || 0,
        ch = b ? (a / b - 1) * 100 : null;
      return `<div class="crow"><span class="cn">${esc(c)}</span><span class="cb"><i class="p" style="width:${(b / mx) * 100}%"></i><i class="c" style="width:${(a / mx) * 100}%;background:${esc(catColor(c))}"></i></span><span class="cv"><b>${R(a)}</b>${ch == null ? '<small class="mute">novo</small>' : `<small class="${ch > 10 ? 'neg' : ch < -10 ? 'pos' : 'mute'}">${ch > 0 ? '+' : ''}${ch.toFixed(0)}%</small>`}</span></div>`;
    })
    .join('')}</div>`;
}
let srch = { q: '', cat: '', pay: '', per: 'mes', kind: '' };
const optsV = (pairs, sel) =>
  pairs
    .map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`)
    .join('');
const norm = s =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
function searchCard() {
  return `<div class="sgrid">
  <label class="sq">Texto<input id="s_q" value="${esc(srch.q)}" placeholder="Ex.: uber, mercado" autocomplete="off"></label>
  <label>Categoria<select id="s_cat">${optsV([['', 'Todas'], ...[...new Set([...CAT_OUT, ...CAT_IN, 'Caixinha', 'Resgate'])].map(c => [c, c])], srch.cat)}</select></label>
  <label>Pagamento<select id="s_pay">${optsV([['', 'Todos'], ['pix', 'Pix'], ['debito', 'Débito'], ['dinheiro', 'Dinheiro'], ...S.cards.map(c => ['card:' + c.id, 'Cartão ' + c.name])], srch.pay)}</select></label>
  <label>Período<select id="s_per">${optsV(
    [
      ['mes', 'Mês em tela'],
      ['3m', 'Últimos 3 meses'],
      ['ano', 'Ano em tela'],
      ['tudo', 'Tudo'],
    ],
    srch.per,
  )}</select></label>
  <label>Tipo<select id="s_kind">${optsV(
    [
      ['', 'Todos'],
      ['out', 'Gastos'],
      ['in', 'Receitas'],
      ['box', 'Caixinhas'],
    ],
    srch.kind,
  )}</select></label></div><div id="sres"></div>`;
}
function doSearch() {
  const el = $('#sres');
  if (!el) return;
  const q = norm(srch.q),
    from = dayOf(addM(C.tM, -2), 1);
  const l = S.tx
    .filter(
      t =>
        (!q || norm(t.desc).includes(q) || norm(t.cat).includes(q)) &&
        (!srch.cat || t.cat === srch.cat) &&
        (!srch.pay ||
          (srch.pay.startsWith('card:')
            ? t.pay === 'cartao' && 'card:' + t.cardId === srch.pay
            : t.pay === srch.pay)) &&
        (srch.per === 'tudo' ||
          (srch.per === 'mes' && ym(t.date) === mView) ||
          (srch.per === '3m' && t.date >= from) ||
          (srch.per === 'ano' && t.date.slice(0, 4) === mView.slice(0, 4))) &&
        (!srch.kind || (srch.kind === 'box' ? !!t.boxId : t.kind === srch.kind && !t.boxId)),
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const g = l.filter(t => t.kind === 'out' && !t.boxId).reduce((a, t) => a + t.amount, 0),
    r = l.filter(t => t.kind === 'in' && !t.boxId).reduce((a, t) => a + t.amount, 0);
  el.innerHTML = `<p class="mute" style="margin:12px 0 0;font-size:14px">${l.length} ${l.length === 1 ? 'lançamento' : 'lançamentos'}${g ? ' · gastos ' + esc(R(g)) : ''}${r ? ' · receitas ' + esc(R(r)) : ''}</p>${
    l.length
      ? `<ul class="list">${l
          .slice(0, 200)
          .map(t => txItem(t, true))
          .join('')}</ul>`
      : ''
  }${l.length > 200 ? '<p class="mute">Mostrando os 200 mais recentes.</p>' : ''}`;
}
