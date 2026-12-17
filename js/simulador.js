/* Prumo — simulador.js
   Simulador "Posso comprar?". */

/* ---------- simulador ---------- */
function simForm() {
  modal(
    'Posso comprar?',
    `<label>O que você quer comprar<input name="desc" placeholder="Ex.: tênis, passagem"></label>
  <div class="two"><label>Valor total (R$)<input name="amount" inputmode="decimal" required placeholder="0,00"></label><label>Data da compra<input type="date" name="date" value="${C.T}"></label></div>
  <label>Categoria<select name="cat">${opts(CAT_OUT, CAT_OUT.includes('Compras') ? 'Compras' : CAT_OUT[0])}</select></label>
  ${seg('spay', S.cards.length ? { conta: 'À vista na conta', cartao: 'No cartão' } : { conta: 'À vista na conta' }, 'conta')}
  <div data-show="spay=conta">${accSel('acc', defAcc())}</div>
  ${S.cards.length ? `<div data-show="spay=cartao" class="two"><label>Cartão<select name="cardId">${S.cards.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label><label>Parcelas<input type="number" name="inst" min="1" max="24" value="1"></label></div>` : ''}
  <div id="simOut"></div>`,
    fd => {
      const t = simTx(fd);
      if (!t) {
        flash('Informe o valor');
        return false;
      }
      put('tx', { ...t, id: uid(), at: Date.now() });
      flash('Compra lançada');
    },
    'Lançar a compra',
  );
}
function simTx(fd) {
  const amt = money(fd.amount);
  if (!(amt > 0)) return null;
  const card = fd.spay === 'cartao';
  return {
    kind: 'out',
    amount: amt,
    date: fd.date || C.T,
    desc: (fd.desc || '').trim() || 'Compra',
    cat: fd.cat || 'Compras',
    pay: card ? 'cartao' : 'pix',
    cardId: card ? fd.cardId : '',
    acc: card ? '' : fd.acc,
    inst: card ? Math.max(1, +fd.inst || 1) : 1,
    boxId: '',
  };
}
const SIM_DIAS = 60;
function simMeasure(until, from) {
  const I = todayInfo();
  let minB = Infinity,
    minD = null,
    safe = Infinity;
  const d0 = new Date((from || C.T) + 'T12:00:00');
  for (let i = 0; ; i++) {
    const x = new Date(d0);
    x.setDate(x.getDate() + i);
    const k = isoD(x);
    if (i >= SIM_DIAS && (!until || k > until)) break;
    const b = C.balND(k);
    if (b < minB) {
      minB = b;
      minD = k;
    }
    if (i < 45) safe = Math.min(safe, b / (i + 1));
  }
  return { safe, minB, minD, neg: I.neg, end: C.bal(dayOf(C.tM, 31)), cap: capacity() };
}
/* roda fn com a compra simulada incluída nos cálculos */
function simRun(t, fn) {
  const keep = C;
  S.tx.push({ ...t, id: '__sim', at: Date.now() });
  try {
    C = compute();
    return fn();
  } finally {
    S.tx.pop();
    C = keep;
  }
}
function simWith(t, until, from) {
  return { a: simMeasure(until, from), b: simRun(t, () => simMeasure(until, from)) };
}
const plus = (d, n) => {
  const x = new Date(d + 'T12:00:00');
  x.setDate(x.getDate() + n);
  return isoD(x);
};
/* a maior saída entre a compra e o dia do saldo mais baixo (sem contar a própria compra) */
function simCulpado(from, to) {
  let best = null;
  for (let d = from < C.T ? C.T : from; d <= to; d = plus(d, 1))
    for (const e of C.ev[d] || [])
      if (e.amt < 0 && e.src !== 'tr' && !(e.ref && e.ref.id === '__sim') && (!best || e.amt < best.amt))
        best = { ...e, d };
  return best;
}
/* maior valor (com a mesma forma de pagamento) que mantém o saldo positivo */
function simMaxHoje(t) {
  if (!(simWith({ ...t, amount: 1 }).b.minB >= 0)) return 0;
  let lo = 1,
    hi = t.amount;
  for (let i = 0; i < 16 && hi - lo > 1; i++) {
    const m = (lo + hi) / 2;
    if (simWith({ ...t, amount: m }).b.minB >= 0) lo = m;
    else hi = m;
  }
  return Math.floor(lo);
}
/* primeiro dia (com entrada de dinheiro) a partir do qual dá para comprar à vista e o saldo não fica negativo */
function simQuando(t) {
  const acc = t.acc || defAcc(),
    fim = plus(C.T, 180);
  for (let d = plus(t.date, 1); d <= fim; d = plus(d, 1)) {
    if (!(C.ev[d] || []).some(e => e.amt > 0 && e.src !== 'tr' && e.cat !== 'Resgate')) continue;
    const r = simRun({ ...t, pay: 'pix', cardId: '', acc, inst: 1, date: d }, () =>
      simMeasure(plus(d, SIM_DIAS), d),
    );
    if (r.minB >= 0) return d;
  }
  return null;
}
/* meses em que a sobra deixa de cobrir o planejado para as caixinhas */
function simMetas(t) {
  const open = S.goals.filter(g => g.deadline && tgtOf(g) > 0).map(g => goalPlan(g));
  if (!open.length) return [];
  const meses = [...Array(12)].map((_, i) => addM(C.tM, i));
  const antes = meses.map(M => monthSum(M).econ),
    depois = simRun(t, () => meses.map(M => monthSum(M).econ));
  const out = [];
  meses.forEach((M, i) => {
    const plano = open.reduce((a, P) => a + (P.plan[M] || 0), 0);
    if (plano > 0 && depois[i] < antes[i] - 0.5 && depois[i] < plano)
      out.push({ M, plano, antes: antes[i], depois: depois[i], cabia: antes[i] >= plano });
  });
  return out;
}
function simulate(f) {
  const out = f.querySelector('#simOut');
  if (!out) return;
  const fd = Object.fromEntries(new FormData(f));
  const t = simTx(fd);
  if (!t) {
    out.innerHTML = '';
    return;
  }
  const { a, b } = simWith(t);
  const cardName = id => esc((S.cards.find(c => c.id === id) || {}).name || 'cartão');
  const nao = b.minB < 0,
    aperta = !nao && (b.safe < a.safe * 0.6 || (+S.cfg.dailyMax && b.safe < +S.cfg.dailyMax));
  const v = nao
    ? ['warn', 'Não recomendo agora']
    : aperta
      ? ['', 'Cabe, mas aperta']
      : ['good', 'Pode comprar'];
  const porque = [],
    quando = [];
  if (nao) {
    if (a.minB < 0) {
      const c = simCulpado(C.T, a.minD);
      porque.push(
        `Mesmo sem essa compra, seu saldo já fica negativo em ${fDate(a.minD)} (<b class="neg">${esc(R(a.minB))}</b>).` +
          (c
            ? ` Nesse período sai <b>${esc(c.desc || c.cat)}</b> (${esc(R(-c.amt))}, dia ${fDate(c.d)}).`
            : ''),
      );
      porque.push(
        `Faltam <b>${esc(R(-a.minB))}</b> só para não ficar no vermelho, antes de pensar na compra.`,
      );
    } else {
      const c = simRun(t, () => simCulpado(t.date, b.minD));
      porque.push(
        `Com a compra, o saldo fica em <b class="neg">${esc(R(b.minB))}</b> em ${fDate(b.minD)}.` +
          (c
            ? ` Nesse período sai <b>${esc(c.desc || c.cat)}</b> (${esc(R(-c.amt))}, dia ${fDate(c.d)}).`
            : ''),
      );
      porque.push(`Faltam <b>${esc(R(-b.minB))}</b> para a compra caber sem deixar a conta no vermelho.`);
      const max = simMaxHoje(t);
      if (max > 0)
        quando.push(
          `<b>Hoje cabe até ${esc(R(max))}</b>${t.pay === 'cartao' ? ` no ${cardName(t.cardId)}${t.inst > 1 ? ` em ${t.inst}x` : ''}` : ' à vista'}.`,
        );
    }
    const q = simQuando(t);
    quando.push(
      q
        ? `<b>À vista a partir de ${fDate(q)}</b>: com o dinheiro que entra nesse dia, o saldo não fica negativo depois da compra.`
        : 'À vista, não cabe nos próximos 6 meses.',
    );
    if (a.minB >= 0 && S.cards.length) {
      const cid = t.pay === 'cartao' ? t.cardId : S.cards[0].id;
      for (let n = Math.max(2, t.inst + 1); n <= 12; n++) {
        const r = simWith({ ...t, pay: 'cartao', cardId: cid, acc: '', inst: n });
        if (r.b.minB >= 0) {
          quando.push(
            `<b>Parcelando em ${n}x</b> no ${cardName(cid)} (${esc(R(t.amount / n))}/mês), dá para comprar já.`,
          );
          break;
        }
      }
    }
  } else {
    porque.push(
      `Depois da compra, o saldo mais baixo dos próximos ${SIM_DIAS} dias seria <b>${esc(R(b.minB))}</b>, em ${fDate(b.minD)}.`,
    );
    if (aperta)
      porque.push(
        `O quanto você pode gastar por dia cai de ${esc(R(Math.max(0, a.safe)))} para <b>${esc(R(Math.max(0, b.safe)))}</b>.`,
      );
  }
  const metas = a.minB >= 0 ? simMetas(t) : [];
  metas
    .slice(0, 2)
    .forEach(m =>
      porque.push(
        `Metas em ${ms2(m.M)}: a sobra prevista ${m.cabia ? 'cobria' : 'já não cobria'} os ${esc(R(m.plano))} planejados para as caixinhas e cai para <b>${esc(R(m.depois))}</b>${m.cabia ? '. Para não atrasar, a meta precisa de ajuste' : ''}.`,
      ),
    );
  const ln = (l, x, y) => `<div class="sl"><span>${l}</span><span>${x} → <b>${y}</b></span></div>`;
  const lista = (tit, xs) =>
    xs.length
      ? `<p class="simt">${tit}</p><ul class="simu">${xs.map(x => `<li>${x}</li>`).join('')}</ul>`
      : '';
  out.innerHTML = `<div class="tip ${v[0]}"><b>${v[1]}.</b></div>
  ${lista(nao ? 'Por que não' : 'Por quê', porque)}${lista('Quando dá', quando)}
  <p class="simt">Antes → depois da compra</p>
  ${ln('Pode gastar por dia', esc(R(Math.max(0, a.safe))), esc(R(Math.max(0, b.safe))))}${ln('Saldo mais baixo (60 dias)', esc(R(a.minB)), esc(R(b.minB)))}${ln('Saldo no fim do mês', esc(R(a.end)), esc(R(b.end)))}${ln('Sobra média por mês', esc(R(a.cap)), esc(R(b.cap)))}`;
}
