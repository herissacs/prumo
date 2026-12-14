/* Meu termômetro — formularios.js
   Janelas (modal), avisos (toast) e os formulários de lançamento, fixos, cartões e conferência com o banco. */

/* ---------- interface ---------- */
let undoFn = null,
  tt = null;
function flash(msg, undo) {
  $('#tmsg').textContent = msg;
  undoFn = undo || null;
  $('#tundo').hidden = !undo;
  $('#toast').hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => ($('#toast').hidden = true), 5000);
}
$('#tundo').onclick = () => {
  undoFn && undoFn();
  $('#toast').hidden = true;
};
const opts = (arr, sel) => arr.map(v => `<option${v === sel ? ' selected' : ''}>${esc(v)}</option>`).join('');
const seg = (name, map, sel) =>
  `<div class="seg">${Object.entries(map)
    .map(
      ([k, v]) =>
        `<label><input type="radio" name="${name}" value="${k}"${k === sel ? ' checked' : ''}><span>${esc(v)}</span></label>`,
    )
    .join('')}</div>`;
let onSub = null;
function modal(title, body, fn, submit = 'Salvar') {
  const f = $('#mform');
  f.innerHTML = `<h2>${esc(title)}</h2>${body}<div class="row"><button type="submit">${esc(submit)}</button><button type="button" class="ghost" data-close>Cancelar</button></div>`;
  onSub = fn;
  $('#modal').hidden = false;
  setTimeout(() => {
    const i = f.querySelector('input:not([type=radio]):not([type=hidden]),select');
    i && i.focus();
  }, 30);
  f.oninput = f.onchange = () => syncForm(f);
  syncForm(f);
}
function closeModal() {
  $('#modal').hidden = true;
  onSub = null;
}
function syncForm(f) {
  const pay = f.querySelector('[name=pay]:checked'),
    kind = f.querySelector('[name=kind]:checked'),
    k = kind ? kind.value : 'out';
  f.querySelectorAll('[data-card]').forEach(e => (e.hidden = !pay || pay.value !== 'cartao' || k !== 'out'));
  const cat = f.querySelector('[name=cat]');
  if (cat && kind && k !== 'box' && cat.dataset.k !== k) {
    const list = k === 'in' ? CAT_IN : CAT_OUT;
    const keep = list.includes(cat.value) ? cat.value : list[0];
    cat.innerHTML = opts(list, keep);
    cat.dataset.k = k;
  }
  f.querySelectorAll('[data-out]').forEach(e => (e.hidden = !!kind && k !== 'out'));
  f.querySelectorAll('[data-nocard]').forEach(
    e => (e.hidden = !!pay && pay.value === 'cartao' && k === 'out'),
  );
  f.querySelectorAll('[data-box]').forEach(e => (e.hidden = k !== 'box'));
  f.querySelectorAll('[data-nobox]').forEach(e => (e.hidden = k === 'box'));
  f.querySelectorAll('[data-show]').forEach(e => {
    const [n, vs] = e.dataset.show.split('=');
    const el = f.querySelector(`select[name=${n}]`);
    const v = el ? el.value : f.querySelector(`[name=${n}]:checked`)?.value;
    e.hidden = !vs.split('|').includes(v);
  });
  const rh0 = f.querySelector('#resHint');
  if (rh0) {
    const m = f.querySelector('[name=rmode]:checked')?.value || 'salario',
      mo = +f.querySelector('[name=rmonths]')?.value || 0;
    const v =
      m === 'valor'
        ? money(f.querySelector('[name=rval]')?.value)
        : m === 'salario'
          ? money(f.querySelector('[name=rsal]')?.value) * mo
          : fixedCost() * mo;
    rh0.innerHTML =
      m === 'custo'
        ? `Seu custo do mês é ${esc(R(fixedCost()))} (contas fixas e assinaturas${+S.cfg.dailyMax ? ' + gasto diário × 30' : ''}). Reserva: <b>${esc(R(v))}</b>`
        : `Sua reserva: <b>${esc(R(v))}</b>`;
  }
  const modo = f.querySelector('[name=modo]:checked'),
    parc = !!(pay && pay.value === 'cartao' && kind && kind.value === 'out' && modo && modo.value === 'parc');
  f.querySelectorAll('[data-parc]').forEach(e => (e.hidden = !parc));
  f.querySelectorAll('[data-repwrap]').forEach(e => (e.hidden = parc));
  const rp = f.querySelector('[name=rep]:checked');
  f.querySelectorAll('[data-repn]').forEach(e => (e.hidden = !rp || rp.value !== 'times'));
  const amt = money(f.querySelector('[name=amount]')?.value),
    n = Math.max(1, +f.querySelector('[name=inst]')?.value || 1);
  const h = f.querySelector('#fatHint'),
    cs = f.querySelector('[name=cardId]'),
    dt = f.querySelector('[name=date]');
  const c = cs && S.cards.find(x => x.id === cs.value);
  if (h && c && dt && dt.value) {
    const M = dueYM(c, dt.value);
    h.innerHTML =
      parc && n > 1
        ? `<b>${n}x de ${esc(R(amt / n))}</b> · faturas de ${esc(ms2(M))} a ${esc(ms2(addM(M, n - 1)))} (vence dia ${c.dueDay})`
        : `Entra na fatura de ${esc(mName(M))} (vence ${esc(fDate(dayOf(M, c.dueDay)))}). Para informar o que já tem numa fatura, use "Ajustar faturas" na aba Cartões.`;
  }
  const rh = f.querySelector('#repHint'),
    st = f.querySelector('[name=start]')?.value || (dt && dt.value ? ym(dt.value) : ''),
    rn = Math.max(1, +f.querySelector('[name=repN]')?.value || 1);
  if (rh && rp && st)
    rh.textContent =
      rp.value === 'times'
        ? `Repete de ${ms2(st)} a ${ms2(addM(st, rn - 1))} (${rn} ${rn > 1 ? 'meses' : 'mês'})${amt ? ' · total ' + R(amt * rn) : ''}`
        : rp.value === 'monthly'
          ? `Repete todo mês a partir de ${ms2(st)}. Fica na aba Fixos.`
          : '';
  if (f.querySelector('#simOut')) simulate(f);
}
const ms2 = M => mShort(M) + '/' + M.slice(2, 4);
const repBlock = (
  sel,
  n,
  allowNone,
) => `<div data-repwrap>${seg('rep', allowNone ? { none: 'Não repete', monthly: 'Todo mês', times: 'Por X meses' } : { monthly: 'Todo mês', times: 'Por X meses' }, sel)}
  <label data-repn style="margin-top:8px">Quantos meses<input type="number" name="repN" min="2" max="120" value="${n || 3}"></label><p id="repHint" class="mute" style="margin:6px 0 0;font-size:14px"></p></div>`;
$('#mform').onsubmit = e => {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(e.target));
  const r = onSub && onSub(fd);
  if (r !== false) closeModal();
};
$('#modal').onclick = e => {
  if (e.target.id === 'modal' || e.target.dataset.close != null) closeModal();
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
});
const cardSel = sel =>
  S.cards.length
    ? `<label data-card>Cartão<select name="cardId">${S.cards.map(c => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`
    : `<p data-card class="mute">Cadastre um cartão na aba Cartões primeiro.</p>`;

function txForm(t) {
  t = t || { kind: 'out', pay: 'pix', date: C.T, cat: 'Mercado', inst: 1 };
  const k0 = t.kind === 'tr' ? 'tr' : t.boxId ? 'box' : t.kind,
    dir0 = t.boxId && t.kind === 'in' ? 'take' : 'save';
  modal(
    t.id ? 'Editar lançamento' : 'Novo lançamento',
    `
  ${seg('kind', ACCS().length > 1 ? { out: 'Gasto', in: 'Receita', box: 'Caixinha', tr: 'Transferir' } : { out: 'Gasto', in: 'Receita', box: 'Caixinha' }, k0)}
  <div data-show="kind=tr" class="two">${accSel('from', accOf(t), 'De')}${accSel('to', t.toAcc || (ACCS().find(a => a.id !== accOf(t)) || {}).id, 'Para')}</div>
  <div data-box style="display:grid;gap:12px">${S.goals.length ? `${seg('dir', { save: 'Guardar', take: 'Resgatar' }, dir0)}<label>Caixinha<select name="boxId">${S.goals.map(g => `<option value="${esc(g.id)}"${g.id === t.boxId ? ' selected' : ''}>${esc(g.name)} · ${esc(R(C.boxBal(g)))}</option>`).join('')}</select></label>` : '<p class="mute" style="margin:0">Crie uma caixinha na aba Caixinhas primeiro.</p>'}</div>
  <div class="two"><label>Valor (R$)<input name="amount" inputmode="decimal" required value="${t.amount != null ? esc(mv(t.amount)) : ''}" placeholder="0,00"></label>
  <label>Data<input type="date" name="date" required value="${esc(t.date)}"></label></div>
  <label>Descrição<input name="desc" value="${esc(t.desc || '')}" placeholder="Ex.: mercado, Uber, almoço"></label>
  <label data-show="kind=out|in">Categoria<select name="cat"></select></label>
  <div data-out>${seg('pay', PAY, t.pay)}</div>
  <div data-show="kind=out|in|box"><div data-nocard>${accSel('acc', accOf(t))}</div></div>
  ${cardSel(t.cardId)}
  <div data-out><div data-card>${seg('modo', { avista: 'À vista', parc: 'Parcelado' }, t.inst > 1 ? 'parc' : 'avista')}</div></div>
  <label data-parc>Número de parcelas<input type="number" name="inst" min="2" max="48" value="${t.inst > 1 ? t.inst : 2}"></label>
  <p data-card id="fatHint" class="mute" style="margin:0;font-size:14px"></p>
  ${t.id ? '' : `<div data-show="kind=out|in|box">${repBlock('none', 3, true)}</div>`}`,
    fd => {
      const amt = money(fd.amount);
      if (!(amt > 0)) {
        flash('Informe um valor maior que zero');
        return false;
      }
      if (fd.kind === 'tr') {
        if (fd.from === fd.to) {
          flash('Escolha contas diferentes');
          return false;
        }
        put('tx', {
          ...(t.id ? t : {}),
          id: t.id || uid(),
          kind: 'tr',
          amount: amt,
          date: fd.date,
          desc: fd.desc.trim() || 'Transferência',
          cat: 'Transferência',
          pay: 'pix',
          cardId: '',
          boxId: '',
          inst: 1,
          acc: fd.from,
          toAcc: fd.to,
          at: t.at || Date.now(),
        });
        return;
      }
      if (fd.kind === 'box') {
        const g = S.goals.find(x => x.id === fd.boxId);
        if (!g) {
          flash('Crie uma caixinha primeiro');
          return false;
        }
        const save = fd.dir !== 'take',
          base = {
            kind: save ? 'out' : 'in',
            amount: amt,
            desc: fd.desc.trim() || (save ? 'Guardar em ' : 'Resgate de ') + g.name,
            cat: save ? 'Caixinha' : 'Resgate',
            pay: 'pix',
            cardId: '',
            boxId: g.id,
            acc: fd.acc,
          };
        if (!t.id && fd.rep && fd.rep !== 'none') {
          const start = ym(fd.date),
            n = Math.max(2, +fd.repN || 2);
          put('rec', {
            id: uid(),
            ...base,
            day: +fd.date.slice(8),
            start,
            sub: false,
            ...(fd.rep === 'times' ? { end: addM(start, n - 1), planned: true } : {}),
          });
          flash('Programado (veja em Fixos)');
          return;
        }
        put('tx', {
          ...(t.id ? t : {}),
          id: t.id || uid(),
          ...base,
          date: fd.date,
          inst: 1,
          at: t.at || Date.now(),
        });
        return;
      }
      if (!fd.desc.trim()) {
        flash('Escreva uma descrição');
        return false;
      }
      const pay = fd.kind === 'in' ? 'pix' : fd.pay,
        parc = pay === 'cartao' && fd.modo === 'parc';
      if (!t.id && !parc && fd.rep && fd.rep !== 'none') {
        const start = ym(fd.date),
          n = Math.max(2, +fd.repN || 2);
        put('rec', {
          id: uid(),
          kind: fd.kind,
          amount: amt,
          day: +fd.date.slice(8),
          desc: fd.desc.trim(),
          cat: fd.cat,
          start,
          pay,
          cardId: pay === 'cartao' ? fd.cardId || '' : '',
          acc: pay === 'cartao' ? '' : fd.acc,
          sub: false,
          ...(fd.rep === 'times' ? { end: addM(start, n - 1), planned: true } : {}),
        });
        flash(
          fd.rep === 'times' ? `Lançado por ${n} meses (veja em Fixos)` : 'Lançado todo mês (veja em Fixos)',
        );
        return;
      }
      put('tx', {
        ...(t.id ? t : {}),
        boxId: '',
        toAcc: '',
        id: t.id || uid(),
        kind: fd.kind,
        amount: amt,
        date: fd.date,
        desc: fd.desc.trim(),
        cat: fd.cat,
        pay,
        acc: pay === 'cartao' ? '' : fd.acc,
        cardId: pay === 'cartao' ? fd.cardId || '' : '',
        inst: parc ? Math.max(2, +fd.inst || 2) : 1,
        at: t.at || Date.now(),
      });
    },
  );
  const c = $('#mform [name=cat]');
  c.dataset.k = '';
  syncForm($('#mform'));
  if (t.cat) {
    c.value = t.cat;
  }
}
function recForm(r, preset) {
  r = r || { kind: 'out', pay: 'pix', day: 5, cat: 'Contas', sub: false, start: C.tM, ...preset };
  modal(
    r.id ? 'Editar fixo' : 'Novo fixo',
    `
  ${seg('kind', { out: 'Conta / assinatura', in: 'Receita' }, r.kind)}
  <div class="two"><label>Valor por mês (R$)<input name="amount" inputmode="decimal" required value="${r.amount != null ? esc(mv(r.amount)) : ''}" placeholder="0,00"></label>
  <label>Dia do mês<input type="number" name="day" min="1" max="31" required value="${r.day}"></label></div>
  <label>Descrição<input name="desc" required value="${esc(r.desc || '')}" placeholder="Ex.: salário, aluguel, Netflix"></label>
  <div class="two"><label>Categoria<select name="cat"></select></label><label>Começa em<input type="month" name="start" required value="${esc(r.start || C.tM)}"></label></div>
  <div data-out>${seg('pay', PAY, r.pay)}</div>
  <div data-nocard>${accSel('acc', accOf(r))}</div>
  ${cardSel(r.cardId)}
  ${repBlock(
    r.end && r.planned ? 'times' : 'monthly',
    r.end && r.planned
      ? (() => {
          let k = 1;
          for (let M = r.start; M < r.end; M = addM(M, 1)) k++;
          return k;
        })()
      : 3,
    false,
  )}
  <label data-out style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="sub" style="width:24px;min-height:24px"${r.sub ? ' checked' : ''}> É uma assinatura (aparece nas dicas de cancelamento)</label>`,
    fd => {
      const amt = money(fd.amount);
      if (!(amt > 0)) {
        flash('Informe um valor maior que zero');
        return false;
      }
      const pay = fd.kind === 'in' ? 'pix' : fd.pay;
      const lim =
        fd.rep === 'times'
          ? { end: addM(fd.start, Math.max(2, +fd.repN || 2) - 1), planned: true }
          : r.end && !r.planned
            ? { end: r.end, planned: false }
            : { end: null, planned: false };
      put('rec', {
        ...r,
        ...lim,
        id: r.id || uid(),
        kind: fd.kind,
        amount: amt,
        day: Math.min(31, Math.max(1, +fd.day || 1)),
        desc: fd.desc.trim(),
        cat: fd.cat,
        start: fd.start,
        pay,
        cardId: pay === 'cartao' ? fd.cardId || '' : '',
        acc: pay === 'cartao' ? '' : fd.acc,
        sub: fd.kind === 'out' && !!fd.sub,
      });
    },
  );
  const c = $('#mform [name=cat]');
  c.dataset.k = '';
  syncForm($('#mform'));
  if (r.cat) c.value = r.cat;
}
function cardForm(c) {
  c = c || { closeDay: 1, dueDay: 10, limit: '' };
  modal(
    c.id ? 'Editar cartão' : 'Novo cartão',
    `
  <label>Nome do cartão<input name="name" required value="${esc(c.name || '')}" placeholder="Ex.: Nubank"></label>
  <div class="two"><label>Dia de fechamento<input type="number" name="closeDay" min="1" max="31" required value="${c.closeDay}"></label>
  <label>Dia de vencimento<input type="number" name="dueDay" min="1" max="31" required value="${c.dueDay}"></label></div>
  <label>Limite (R$)<input name="limit" inputmode="decimal" value="${c.limit !== '' && c.limit != null ? esc(mv(c.limit)) : ''}" placeholder="0,00"></label>
  ${accSel('payAcc', accOf({ acc: c.payAcc }), 'Fatura paga pela conta')}`,
    fd =>
      put('cards', {
        ...c,
        payAcc: fd.payAcc,
        id: c.id || uid(),
        name: fd.name.trim(),
        closeDay: +fd.closeDay,
        dueDay: +fd.dueDay,
        limit: money(fd.limit),
        color: c.color ?? S.cards.length % CC.length,
      }),
  );
}
function bankForm(acc0) {
  const T = C.T,
    id0 = acc0 || defAcc();
  const billsOf = id =>
    (C.ev[T] || []).filter(e => e.src !== 'tx' && e.src !== 'tr' && e.amt < 0 && accOf(e) === id);
  modal(
    'Conferir saldo do banco',
    `${
      ACCS().length > 1
        ? `<label>Conta<select name="acc" id="bankAcc">${ACCS()
            .map(
              a =>
                `<option value="${esc(a.id)}"${a.id === id0 ? ' selected' : ''}>${esc(a.name)} · previsto ${esc(R(C.balA(a.id, T)))}</option>`,
            )
            .join('')}</select></label>`
        : `<input type="hidden" name="acc" value="${esc(id0)}"><p class="mute" style="margin:0">Pelo app, seu saldo hoje deveria estar em <b>${R(C.bal(T))}</b>.</p>`
    }
  <label>Saldo real agora no banco (R$)<input name="bal" inputmode="decimal" required placeholder="0,00"></label>
  ${ACCS()
    .map(a => {
      const b = billsOf(a.id),
        bt = b.reduce((x, e) => x - e.amt, 0);
      return b.length
        ? `<label data-show="acc=${esc(a.id)}" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="paid_${esc(a.id)}" style="width:24px;min-height:24px"> As contas de hoje já saíram desta conta (${esc(b.map(e => e.desc).join(', '))}: ${esc(R(bt))})</label>`
        : '';
    })
    .join('')}
  <p class="mute" style="margin:0;font-size:14px">Os gastos que você lançar depois desta conferência saem desse saldo.</p>`,
    fd => {
      const id = fd.acc || defAcc(),
        b = money(fd.bal),
        prev = C.balA(id, T),
        hasB = billsOf(id).length > 0;
      const anchors = {
        ...(C.anchors || {}),
        [id]: { date: T, balance: b, at: Date.now(), billsIncl: !!fd['paid_' + id] || !hasB },
      };
      setCfg({
        anchors,
        anchor: null,
        checks: [{ date: T, real: b, prev, acc: id }, ...(S.cfg.checks || [])].slice(0, 12),
      });
      flash('Saldo de ' + accName(id) + ' atualizado: ' + R(b));
    },
    'Conferir e ajustar',
  );
  const sel = $('#bankAcc');
  if (sel) {
    sel.setAttribute('name', 'acc');
  }
}
