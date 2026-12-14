/* Meu termômetro — calculos.js
   Motor de cálculo: monta os eventos de cada dia (lançamentos, fixos, faturas), saldos por conta, resumo do mês, cartões e o "pode gastar hoje". */

/* ---------- motor de cálculo ---------- */
function dueYM(c, d) {
  let close = ym(d);
  if (+d.slice(8) >= c.closeDay) close = addM(close, 1);
  return c.dueDay <= c.closeDay ? addM(close, 1) : close;
}
function compute() {
  const T = today(),
    tM = ym(T);
  const firsts = [addM(tM, -2), ...S.tx.map(t => ym(t.date)), ...S.rec.map(r => r.start).filter(Boolean)];
  if (S.cfg.anchor) firsts.push(ym(S.cfg.anchor.date));
  for (const k in S.cfg.anchors || {}) firsts.push(ym(S.cfg.anchors[k].date));
  let fM = firsts.reduce((a, b) => (a < b ? a : b));
  if (fM < addM(tM, -36)) fM = addM(tM, -36);
  const lM = addM(tM, 24);
  const ev = {},
    charges = {},
    spend = {},
    cardTx = {},
    box = {};
  const bx = (id, d, v) => {
    (box[id] = box[id] || []).push({ d, v });
  };
  const push = (d, e) => {
    (ev[d] = ev[d] || []).push(e);
  };
  const sp = (m, c, a) => {
    spend[m] = spend[m] || {};
    spend[m][c] = (spend[m][c] || 0) + a;
  };
  const card = id => S.cards.find(c => c.id === id);
  const charge = (c, M, e) => {
    const k = c.id;
    charges[k] = charges[k] || {};
    (charges[k][M] = charges[k][M] || []).push(e);
  };
  for (const t of S.tx) {
    const c = t.pay === 'cartao' && card(t.cardId);
    if (t.kind === 'tr') {
      push(t.date, {
        amt: -t.amount,
        desc: 'Transferência para ' + accName(t.toAcc),
        cat: 'Transferência',
        src: 'tr',
        ref: t,
        acc: accOf(t),
      });
      push(t.date, {
        amt: t.amount,
        desc: 'Transferência de ' + accName(accOf(t)),
        cat: 'Transferência',
        src: 'tr',
        ref: t,
        acc: accOf({ acc: t.toAcc }),
      });
      continue;
    }
    if (t.kind === 'out' && !SAVE_CATS.includes(t.cat)) sp(ym(t.date), t.cat, t.amount);
    if (t.boxId) bx(t.boxId, t.date, t.kind === 'out' ? t.amount : -t.amount);
    if (c) {
      const n = Math.max(1, t.inst | 0),
        per = t.amount / n,
        d0 = dueYM(c, t.date);
      (cardTx[t.date] = cardTx[t.date] || []).push(t);
      for (let i = 0; i < n; i++)
        charge(c, addM(d0, i), {
          amt: per,
          desc: t.desc + (n > 1 ? ` (${i + 1}/${n})` : ''),
          date: t.date,
          tx: t.id,
          i,
          n,
        });
    } else
      push(t.date, {
        amt: t.kind === 'in' ? t.amount : -t.amount,
        desc: t.desc,
        cat: t.cat,
        src: 'tx',
        ref: t,
        acc: accOf(t),
      });
  }
  for (const r of S.rec) {
    const c = r.pay === 'cartao' && card(r.cardId);
    let M = r.start && r.start > fM ? r.start : fM;
    const end = r.end && r.end < lM ? r.end : lM;
    for (; M <= end; M = addM(M, 1)) {
      const d = dayOf(M, r.day);
      if (r.kind === 'out' && !SAVE_CATS.includes(r.cat)) sp(M, r.cat, r.amount);
      if (r.boxId) bx(r.boxId, d, r.kind === 'out' ? r.amount : -r.amount);
      if (c) charge(c, dueYM(c, d), { amt: r.amount, desc: r.desc + ' (fixo)', date: d, rec: r.id });
      else
        push(d, {
          amt: r.kind === 'in' ? r.amount : -r.amount,
          desc: r.desc,
          cat: r.cat,
          src: 'rec',
          ref: r,
          acc: accOf(r),
        });
    }
  }
  for (const g of S.goals) for (const x of g.deps || []) if (x && x.d && +x.v) bx(g.id, x.d, +x.v);
  for (const c of S.cards)
    for (const M in c.adj || {})
      if (+c.adj[M] > 0) charge(c, M, { amt: +c.adj[M], desc: 'Já estava na fatura', date: null, adj: true });
  for (const c of S.cards)
    for (const M in charges[c.id] || {}) {
      const tot = charges[c.id][M].reduce((a, e) => a + e.amt, 0);
      push(dayOf(M, c.dueDay), {
        amt: -tot,
        desc: 'Fatura ' + c.name,
        cat: 'Cartão',
        src: 'fat',
        card: c,
        M,
        acc: accOf({ acc: c.payAcc }),
      });
    }
  const daily = d => (S.cfg.projDaily !== false && d > T ? +S.cfg.dailyMax || 0 : 0);
  const cum = {},
    cumND = {},
    AC = ACCS().map(a => a.id),
    D0 = AC[0],
    cumA = {},
    runA = {};
  let acc = 0,
    accND = 0;
  AC.forEach(a => {
    cumA[a] = {};
    runA[a] = 0;
  });
  for (let M = fM; M <= lM; M = addM(M, 1))
    for (let i = 1; i <= dim(M); i++) {
      const d = dayOf(M, i);
      for (const e of ev[d] || []) {
        acc += e.amt;
        accND += e.amt;
        const k = runA[e.acc] != null ? e.acc : D0;
        runA[k] += e.amt;
      }
      const dl = daily(d);
      acc -= dl;
      runA[D0] -= dl;
      cum[d] = acc;
      cumND[d] = accND;
      for (const a of AC) cumA[a][d] = runA[a];
    }
  const anchors = { ...(S.cfg.anchors || {}) };
  if (S.cfg.anchor && !anchors[D0]) anchors[D0] = S.cfg.anchor;
  const baseA = {};
  let base = 0;
  for (const id of AC) {
    const a = anchors[id];
    let b = 0;
    if (a && cumA[id][a.date] != null) {
      let notIncl = 0;
      if (a.at)
        for (const e of ev[a.date] || []) {
          if ((runA[e.acc] != null ? e.acc : D0) !== id) continue;
          if (e.src === 'tx' || e.src === 'tr') {
            if ((e.ref.at || 0) > a.at) notIncl += e.amt;
          } else if (!a.billsIncl) notIncl += e.amt;
        }
      b = a.balance + notIncl - cumA[id][a.date];
    }
    baseA[id] = b;
    base += b;
  }
  return {
    T,
    tM,
    fM,
    lM,
    ev,
    charges,
    spend,
    cardTx,
    cum,
    base,
    daily,
    box,
    boxBal: (g, u) =>
      (+g.saved || 0) + (box[g.id] || []).filter(e => e.d <= (u || T)).reduce((a, e) => a + e.v, 0),
    bal: d => base + (cum[d] ?? (d < dayOf(fM, 1) ? 0 : acc)),
    balND: d => base + (cumND[d] ?? (d < dayOf(fM, 1) ? 0 : accND)),
    balA: (id, d) => (baseA[id] || 0) + (cumA[id]?.[d] ?? (d < dayOf(fM, 1) ? 0 : runA[id] || 0)),
    anchors,
  };
}
function monthSum(M) {
  let inn = 0,
    out = 0,
    daily = 0,
    metas = 0,
    resg = 0;
  for (let i = 1; i <= dim(M); i++) {
    const d = dayOf(M, i);
    for (const e of C.ev[d] || []) {
      if (e.src === 'tr') continue;
      if (e.amt > 0) {
        inn += e.amt;
        if (e.cat === 'Resgate') resg += e.amt;
      } else {
        out -= e.amt;
        if (SAVE_CATS.includes(e.cat)) metas -= e.amt;
      }
    }
    daily += C.daily(d);
  }
  const perf = inn - out - daily,
    econ = perf + metas - resg;
  return {
    inn,
    out,
    daily,
    perf,
    metas,
    resg,
    econ,
    pct: inn - resg > 0 ? (econ / (inn - resg)) * 100 : null,
    end: C.bal(dayOf(M, 31)),
  };
}
const closeOf = (c, M) => (c.dueDay <= c.closeDay ? dayOf(addM(M, -1), c.closeDay) : dayOf(M, c.closeDay));
function cardInfo(c) {
  const T = C.T,
    ch = C.charges[c.id] || {};
  let M = C.tM;
  if (dayOf(M, c.dueDay) < T) M = addM(M, 1);
  const tot = m => (ch[m] || []).reduce((a, e) => a + e.amt, 0);
  const closed = T >= closeOf(c, M),
    O = closed ? addM(M, 1) : M;
  const next = [0, 1, 2, 3, 4, 5].map(i => ({ M: addM(M, i), v: tot(addM(M, i)) }));
  let used = 0;
  for (const m in ch) if (m >= M) used += tot(m);
  return {
    M,
    due: dayOf(M, c.dueDay),
    cur: tot(M),
    items: ch[M] || [],
    next,
    used,
    closed,
    O,
    oDue: dayOf(O, c.dueDay),
    oClose: closeOf(c, O),
    open: tot(O),
    oItems: ch[O] || [],
    tot,
  };
}
function adjForm(c) {
  const I = cardInfo(c),
    adj = c.adj || {};
  const rows = [0, 1, 2, 3, 4, 5]
    .map(i => {
      const M = addM(I.M, i),
        buys = (C.charges[c.id]?.[M] || []).filter(e => !e.adj).reduce((a, e) => a + e.amt, 0);
      const st = T0() >= closeOf(c, M) ? 'fechada' : 'aberta';
      return `<label>Fatura de ${mName(M)} · vence ${fDate(dayOf(M, c.dueDay))} · ${st}${buys ? ` <small class="mute">(+ ${R(buys)} em compras lançadas no app)</small>` : ''}<input name="${M}" inputmode="decimal" placeholder="0,00" value="${+adj[M] ? esc(mv(adj[M])) : ''}"></label>`;
    })
    .join('');
  modal(
    'Ajustar faturas · ' + c.name,
    `<p class="mute" style="margin:0">Informe quanto já tem em cada fatura hoje (o valor que aparece no app do banco). As compras que você lançar daqui pra frente somam em cima.</p>${rows}`,
    fd => {
      const a = {};
      for (const k in fd) if (money(fd[k]) > 0) a[k] = money(fd[k]);
      put('cards', { ...c, adj: a });
      flash('Faturas ajustadas');
    },
  );
}
const T0 = () => today();
const isoD = x => x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
function todayInfo() {
  const T = C.T,
    es = (C.ev[T] || []).filter(e => e.src !== 'tr'),
    sum = f => es.filter(f).reduce((a, e) => a + Math.abs(e.amt), 0);
  const inn = sum(e => e.amt > 0),
    bills = sum(e => e.src !== 'tx' && e.amt < 0 && !SAVE_CATS.includes(e.cat)),
    boxOut = sum(e => e.amt < 0 && SAVE_CATS.includes(e.cat));
  const spentCash = sum(e => e.src === 'tx' && e.amt < 0 && !SAVE_CATS.includes(e.cat));
  const spentCard = (C.cardTx[T] || [])
      .filter(t => t.kind === 'out')
      .reduce((a, t) => a + t.amount / Math.max(1, t.inst | 0), 0),
    spent = spentCash + spentCard;
  const now = C.bal(T),
    start = now - (C.ev[T] || []).reduce((a, e) => a + e.amt, 0);
  let safe = Infinity,
    tight = null,
    neg = null;
  const d0 = new Date(T + 'T12:00:00');
  for (let i = 0; i < 45; i++) {
    const x = new Date(d0);
    x.setDate(x.getDate() + i);
    const k = isoD(x),
      b = C.balND(k);
    if (b < 0 && !neg) neg = { d: k, bal: b };
    const v = (b + spentCash) / (i + 1);
    if (v < safe) {
      safe = v;
      tight = { d: k, bal: b };
    }
  }
  let nextIn = null;
  if (tight)
    for (let i = 1; i < 60 && !nextIn; i++) {
      const x = new Date(tight.d + 'T12:00:00');
      x.setDate(x.getDate() + i);
      const k = isoD(x);
      const e = (C.ev[k] || []).find(e => e.amt > 0 && e.cat !== 'Resgate');
      if (e) nextIn = { d: k, desc: e.desc };
    }
  const max = +S.cfg.dailyMax || 0,
    budget = max > 0 ? Math.min(max, safe) : safe;
  return {
    T,
    start,
    inn,
    bills,
    boxOut,
    spentCash,
    spentCard,
    spent,
    now,
    safe,
    tight,
    neg,
    nextIn,
    max,
    budget,
    left: budget - spent,
    endBal: C.bal(dayOf(C.tM, 31)),
  };
}
function capacity() {
  let s = 0;
  for (let i = 0; i < 6; i++) s += monthSum(addM(C.tM, i)).econ;
  return s / 6;
}
