/* Meu termômetro — simulador.js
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
function simMeasure() {
  const I = todayInfo();
  let minB = Infinity,
    minD = null,
    safe = Infinity;
  const d0 = new Date(C.T + 'T12:00:00');
  for (let i = 0; i < 60; i++) {
    const x = new Date(d0);
    x.setDate(x.getDate() + i);
    const k = isoD(x),
      b = C.balND(k);
    if (b < minB) {
      minB = b;
      minD = k;
    }
    if (i < 45) safe = Math.min(safe, b / (i + 1));
  }
  return { safe, minB, minD, neg: I.neg, end: C.bal(dayOf(C.tM, 31)), cap: capacity() };
}
function simWith(t) {
  const keep = C;
  const a = simMeasure();
  S.tx.push({ ...t, id: '__sim', at: Date.now() });
  C = compute();
  const b = simMeasure();
  S.tx.pop();
  C = keep;
  return { a, b };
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
  let alt = '';
  if (b.minB < 0 && S.cards.length) {
    const cid = t.pay === 'cartao' ? t.cardId : S.cards[0].id;
    for (let n = Math.max(2, t.inst + 1); n <= 12; n++) {
      const r = simWith({ ...t, pay: 'cartao', cardId: cid, acc: '', inst: n });
      if (r.b.minB >= 0) {
        alt = `Parcelando em <b>${n}x</b> no ${esc(S.cards.find(c => c.id === cid).name)} (${esc(R(t.amount / n))}/mês) o saldo não fica negativo.`;
        break;
      }
    }
  }
  const v =
    b.minB < 0
      ? ['warn', 'Não recomendo agora', `Seu saldo ficaria negativo em ${fDate(b.minD)} (${R(b.minB)}).`]
      : b.safe < a.safe * 0.6 || (+S.cfg.dailyMax && b.safe < +S.cfg.dailyMax)
        ? ['', 'Cabe, mas aperta', `O quanto você pode gastar por dia cai bastante.`]
        : ['good', 'Pode comprar', 'O saldo continua positivo nos próximos 60 dias.'];
  const ln = (l, x, y) => `<div class="sl"><span>${l}</span><span>${x} → <b>${y}</b></span></div>`;
  out.innerHTML = `<div class="tip ${v[0]}"><b>${v[1]}.</b> ${v[2]}${alt ? '<br>' + alt : ''}</div>
  ${ln('Pode gastar por dia', esc(R(Math.max(0, a.safe))), esc(R(Math.max(0, b.safe))))}${ln('Saldo mais baixo (60 dias)', esc(R(a.minB)), esc(R(b.minB)))}${ln('Saldo no fim do mês', esc(R(a.end)), esc(R(b.end)))}${ln('Sobra média por mês', esc(R(a.cap)), esc(R(b.cap)))}`;
}
