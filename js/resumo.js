/* Meu termômetro — resumo.js
   Patrimônio, visão anual e o cadastro de contas e categorias. */

/* ---------- resumo: patrimônio, visão anual, contas, categorias ---------- */
let yView = null;
function worth(E) {
  const accs = ACCS().map(a => ({ n: a.name, v: C.balA(a.id, E) })),
    contas = accs.reduce((x, a) => x + a.v, 0);
  const boxes = S.goals.reduce((a, g) => a + C.boxBal(g, E), 0);
  const debt = dir =>
    S.debts
      .filter(d => d.dir === dir && d.date <= E)
      .reduce(
        (a, d) =>
          a + Math.max(0, d.amount - (d.pays || []).filter(p => p.d <= E).reduce((x, p) => x + p.v, 0)),
        0,
      );
  let fat = 0;
  for (const c of S.cards)
    for (const M in C.charges[c.id] || {}) {
      if (dayOf(M, c.dueDay) <= E) continue;
      for (const e of C.charges[c.id][M]) if (!e.date || e.date <= E) fat += e.amt;
    }
  const rec = debt('in'),
    pay = debt('out');
  return { accs, contas, boxes, rec, pay, fat, net: contas + boxes + rec - fat - pay };
}
function worthChart() {
  const pts = [];
  let M = C.fM > addM(C.tM, -11) ? C.fM : addM(C.tM, -11);
  for (; M <= C.tM; M = addM(M, 1)) {
    const E = M === C.tM ? C.T : dayOf(M, 31);
    pts.push({ M, v: worth(E).net });
  }
  const mx = Math.max(1, ...pts.map(p => Math.abs(p.v))),
    hasNeg = pts.some(p => p.v < 0);
  return `<div class="wch${hasNeg ? ' hn' : ''}">${pts.map(p => `<div><span class="wv">${esc(Math.round(p.v).toLocaleString('pt-BR'))}</span><span class="wbar"><i class="${p.v < 0 ? 'n' : ''}" style="height:${(Math.abs(p.v) / mx) * 100}%"></i></span><span>${ms2(p.M)}</span></div>`).join('')}</div>`;
}
function vResumo() {
  const W = worth(C.T),
    Y = yView || C.tM.slice(0, 4);
  const months = [...Array(12)].map((_, i) => Y + '-' + pad(i + 1)),
    sums = months.map(monthSum);
  const cats = [...new Set(months.flatMap(M => Object.keys(C.spend[M] || {})))].sort((a, b) => {
    const t = c => months.reduce((x, M) => x + ((C.spend[M] || {})[c] || 0), 0);
    return t(b) - t(a);
  });
  const cell = v => (v ? esc(Math.round(v).toLocaleString('pt-BR')) : '<span class="mute">—</span>');
  const act = sums.filter(s => s.inn || s.out).length || 1;
  const row = (label, vals, cls) => {
    const tot = vals.reduce((a, v) => a + v, 0);
    return `<tr class="${cls || ''}"><th>${label}</th>${vals.map(v => `<td>${cell(v)}</td>`).join('')}<td><b>${cell(tot)}</b></td><td>${cell(tot / act)}</td></tr>`;
  };
  const dv = S.debts.filter(d => dRem(d) > 0.005);
  return `<section><div class="wrap"><h2>Resumo</h2><div class="cols">
  ${sec(
    'r-pat',
    'Patrimônio',
    `<div class="big ${W.net < 0 ? 'neg' : ''}">${R(W.net)}</div><p class="mute" style="margin:4px 0 14px;font-size:14px">Tudo o que você tem menos o que já está comprometido</p>
  <ul class="list wl">${W.accs.map(a => `<li class="item"><span>${ACCS().length > 1 ? 'Conta ' + esc(a.n) : 'Saldo em conta'}</span><b>${R(a.v)}</b></li>`).join('')}
  <li class="item"><span>Caixinhas</span><b class="pos">${R(W.boxes)}</b></li>${W.rec ? `<li class="item"><span>Te devem</span><b class="pos">${R(W.rec)}</b></li>` : ''}
  <li class="item"><span>Faturas e parcelas a pagar</span><b class="neg">−${R(W.fat)}</b></li>${W.pay ? `<li class="item"><span>Você deve</span><b class="neg">−${R(W.pay)}</b></li>` : ''}</ul>`,
    { open: true, meta: R(W.net) },
  )}
  ${sec('r-evo', 'Evolução do patrimônio', `<p class="mute" style="margin:0 0 10px;font-size:14px">Valor no fim de cada mês, em R$</p>${worthChart()}`, { open: true })}
  ${sec('r-div', 'Dívidas', vDividas(), { open: dv.length > 0, full: true, meta: dv.length ? dv.length + ' em aberto' : 'nenhuma' })}
  ${sec(
    'r-ano',
    'Visão anual ' + Y,
    `<div class="mnav" style="margin-bottom:10px"><button class="ghost sm" data-a="yprev" aria-label="Ano anterior">‹</button><b style="flex:1;text-align:center">${Y}</b><button class="ghost sm" data-a="ynext" aria-label="Próximo ano">›</button></div>
  <div class="scroll"><table class="yt"><thead><tr><th></th>${months.map(M => `<th>${mShort(M)}</th>`).join('')}<th>Total</th><th>Média</th></tr></thead><tbody>
  ${row(
    'Entradas',
    sums.map(s => s.inn - s.resg),
    'pos',
  )}${row(
    'Saídas',
    sums.map(s => s.out - s.metas),
    '',
  )}${row(
    'Guardado',
    sums.map(s => s.metas - s.resg),
    '',
  )}
  <tr class="hl"><th>Economia</th>${sums.map(s => `<td class="${s.pct != null && s.pct < 0 ? 'neg' : ''}">${s.pct == null ? '<span class="mute">—</span>' : s.pct.toFixed(0) + '%'}</td>`).join('')}<td></td><td></td></tr>
  <tr class="sep"><th colspan="15">Gastos por categoria</th></tr>
  ${
    cats
      .map(c =>
        row(
          `<span class="dot" style="background:${esc(catColor(c))}"></span>${esc(c)}`,
          months.map(M => (C.spend[M] || {})[c] || 0),
        ),
      )
      .join('') || '<tr><td colspan="15" class="mute">Sem gastos neste ano.</td></tr>'
  }
  </tbody></table></div><p class="mute" style="font-size:13px;margin:10px 0 0">Valores em R$. A média considera só os meses com movimento. Meses futuros mostram o que já está previsto.</p>`,
    { open: false, full: true },
  )}
  </div></div></section>`;
}
let catSeq = 0;
const catRow = (k, c) =>
  `<div class="catr"><input type="color" name="${k}_c_${++catSeq}" value="${esc(c.c || '#6d5efc')}" aria-label="Cor"><input name="${k}_n_${catSeq}" value="${esc(c.n || '')}" placeholder="Nome da categoria" aria-label="Nome"><input type="hidden" name="${k}_o_${catSeq}" value="${esc(c.n || '')}"><button type="button" class="sm ghost" data-a="catdel" aria-label="Excluir categoria">Excluir</button></div>`;
function saveCats(form) {
  const fd = new FormData(form),
    out = { out: [], in: [] },
    ren = {};
  for (const [k, v] of fd) {
    const m = k.match(/^(out|in)_n_(\d+)$/);
    if (!m) continue;
    const n = String(v).trim();
    if (!n) continue;
    const kind = m[1],
      i = m[2];
    if (out[kind].some(x => x.n === n)) continue;
    out[kind].push({ n, c: fd.get(`${kind}_c_${i}`) || '#6d5efc' });
    const o = fd.get(`${kind}_o_${i}`);
    if (o && o !== n) ren[o] = n;
  }
  if (!out.out.length || !out.in.length) {
    flash('Deixe pelo menos uma categoria de gasto e uma de receita');
    return;
  }
  const bud = { ...(S.cfg.budgets || {}) };
  for (const o in ren)
    if (bud[o] != null) {
      bud[ren[o]] = bud[o];
      delete bud[o];
    }
  setCfg({ cats: out, budgets: bud });
  const tx = S.tx.filter(t => ren[t.cat]).map(t => ({ ...t, cat: ren[t.cat] })),
    rc = S.rec.filter(r => ren[r.cat]).map(r => ({ ...r, cat: ren[r.cat] }));
  if (tx.length) putMany('tx', tx);
  if (rc.length) putMany('rec', rc);
  flash(
    'Categorias salvas' + (tx.length + rc.length ? ` · ${tx.length + rc.length} lançamentos renomeados` : ''),
  );
}
function accForm(a) {
  const first = !S.accounts.length;
  a = a || { color: PAL[S.accounts.length % PAL.length] };
  modal(
    a.id ? 'Editar conta' : 'Nova conta',
    `${first && !a.id ? '<p class="mute" style="margin:0">Esta será sua conta principal: o saldo que o app já tem fica nela. Depois cadastre as outras.</p>' : ''}
  <div class="catr" style="grid-template-columns:52px minmax(0,1fr)"><input type="color" name="color" value="${esc(a.color || '#6d5efc')}" aria-label="Cor"><input name="name" required value="${esc(a.name || '')}" placeholder="Ex.: Itaú, Nubank, dinheiro" aria-label="Nome da conta"></div>
  ${!first ? `<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="def" style="width:24px;min-height:24px"${a.def ? ' checked' : ''}> Conta principal (de onde saem gastos e faturas por padrão)</label>` : ''}
  ${a.id && !a.def ? `<button type="button" class="ghost" data-a="delacc" data-id="${esc(a.id)}">Excluir conta</button>` : ''}`,
    fd => {
      const id = a.id || (first ? 'main' : uid());
      const def = first || !!fd.def;
      if (def && !a.def) {
        const olds = S.accounts.filter(x => x.def && x.id !== id).map(x => ({ ...x, def: false }));
        if (olds.length) putMany('accounts', olds);
      }
      put('accounts', { ...a, id, name: fd.name.trim(), color: fd.color, def });
    },
  );
}
