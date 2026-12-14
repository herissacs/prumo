/* Meu termômetro — telas.js
   Seções recolhíveis e as telas Hoje, Mês, A pagar e Dicas. */

/* ---------- seções recolhíveis ---------- */
const SK = 'termometro-secoes';
let SECS = {};
try {
  SECS = JSON.parse(localStorage.getItem(SK) || '{}');
} catch (e) {}
const sec = (id, title, body, o = {}) =>
  `<details class="sec${o.full ? ' full' : ''}" data-sec="${id}"${(SECS[id] ?? o.open) ? ' open' : ''}><summary><span class="st">${title}</span>${o.meta != null ? `<span class="sm2">${o.meta}</span>` : ''}<span class="chev" aria-hidden="true"></span></summary><div class="sb">${body}</div></details>`;
let MORE = {},
  allDays = false;
const listMore = (id, arr, n = 3) =>
  !arr.length
    ? ''
    : `<ul class="list">${(MORE[id] ? arr : arr.slice(0, n)).join('')}</ul>${arr.length > n ? `<button class="sm ghost" data-a="more" data-id="${id}" style="margin-top:8px">${MORE[id] ? 'Ver menos' : 'Ver mais ' + (arr.length - n)}</button>` : ''}`;
/* ---------- telas ---------- */
function vHoje() {
  const I = todayInfo();
  const empty = !S.tx.length && !S.rec.length && !S.cards.length && !S.cfg.anchor;
  const T = C.T,
    d = new Date();
  const up = [];
  for (let i = 1; i <= 10; i++) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    const k = x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
    for (const e of C.ev[k] || []) if (e.src !== 'tx' && e.src !== 'tr') up.push([k, e]);
  }
  const in10 = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 10),
    k10 = in10.getFullYear() + '-' + pad(in10.getMonth() + 1) + '-' + pad(in10.getDate());
  for (const x of S.debts)
    if (x.due && x.due <= k10 && dRem(x) > 0)
      up.push([
        x.due < T ? T : x.due,
        {
          desc:
            (x.dir === 'in' ? 'A receber de ' : 'A pagar a ') + x.person + (x.due < T ? ' (atrasado)' : ''),
          amt: x.dir === 'in' ? dRem(x) : -dRem(x),
          src: 'debt',
        },
      ]);
  up.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const boxTot = S.goals.reduce((a, g) => a + C.boxBal(g), 0),
    prevM = addM(C.tM, -1);
  const showRev = +T.slice(8) <= 10 && S.cfg.reviewSeen !== prevM;
  const todays = [
    ...new Set([
      ...(C.ev[T] || []).filter(e => e.src === 'tx' || e.src === 'tr').map(e => e.ref),
      ...(C.cardTx[T] || []),
    ]),
  ];
  const steps = [
    [!!S.cfg.anchor, '<a href="#" data-a="bank">Informe o saldo atual do banco</a>'],
    [
      S.rec.some(r => r.kind === 'in'),
      '<span><a href="#pagar">Cadastre suas receitas fixas</a> (salário, extras)</span>',
    ],
    [S.rec.some(r => r.kind === 'out'), '<a href="#pagar">Cadastre contas fixas e assinaturas</a>'],
    [S.cards.length > 0, '<a href="#pagar">Cadastre seus cartões</a>'],
    [
      +S.cfg.dailyMax > 0,
      '<span><a href="#ajustes">Defina seu gasto diário máximo</a> (opcional, em Ajustes)</span>',
    ],
  ];
  const pct = I.budget > 0 ? Math.min(100, (I.spent / I.budget) * 100) : 100,
    col = I.left < 0 ? 'var(--pk)' : pct > 70 ? '#f59e0b' : 'var(--te)';
  const tightTxt =
    I.tight && I.tight.d !== T
      ? `Mais apertado em ${fDate(I.tight.d)} (saldo previsto ${R(I.tight.bal)})${I.nextIn ? `; depois entra ${esc(I.nextIn.desc)} em ${fDate(I.nextIn.d)}` : ''}.`
      : 'O limite de hoje vem do saldo que você tem agora.';
  const hero = `<div class="hero"><div class="wrap"><div>
  <p class="lbl">${esc(d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
  <div class="hgrid"><div>
  <p class="lbl" style="margin-top:14px">Saldo de hoje</p>
  <div class="hnum ${I.now < 0 ? 'neg' : ''}" style="color:${I.now < 0 ? 'var(--pk)' : 'var(--ink)'}">${R(I.now)}</div>
  <div class="flow"><span>Começou o dia<b>${R(I.start)}</b></span>${I.inn ? `<span>Entradas<b class="pos">+${R(I.inn)}</b></span>` : ''}<span>Contas de hoje<b class="${I.bills ? 'neg' : ''}">−${R(I.bills)}</b></span><span>Gastos de hoje<b class="${I.spentCash ? 'neg' : ''}">−${R(I.spentCash)}</b></span>${I.boxOut ? `<span>Guardado<b>−${R(I.boxOut)}</b></span>` : ''}${I.spentCard ? `<span>No cartão (vai para a fatura)<b>${R(I.spentCard)}</b></span>` : ''}</div>
  ${
    ACCS().length > 1
      ? `<div class="accs">${ACCS()
          .map(a => {
            const v = C.balA(a.id, T);
            return `<button class="accb" data-a="bank" data-acc="${esc(a.id)}" style="--cc:${esc(a.color || '#6d5efc')}" aria-label="Conferir saldo ${esc(a.name)}"><span>${esc(a.name)}</span><b class="${v < 0 ? 'neg' : ''}">${R(v)}</b><small>conferir</small></button>`;
          })
          .join('')}</div>`
      : ''
  }
  </div><div>
  <div class="safe ${I.left < 0 ? 'over' : ''}">
   <div class="row" style="justify-content:space-between;align-items:baseline"><span class="lbl">${I.budget < 0 ? 'Sem espaço para gastos' : 'Pode gastar hoje'}</span><b class="snum ${I.left < 0 ? 'neg' : 'pos'}">${I.budget < 0 ? R(I.budget) : I.left >= 0 ? R(I.left) : 'passou ' + R(-I.left)}</b></div>
   <div class="meterbar" role="img" aria-label="Gasto de hoje: ${Math.round(pct)}% do limite"><i style="width:${I.budget > 0 ? pct : 100}%;background:${col}"></i></div>
   <p style="margin:0;font-size:14px;color:var(--mute)">${I.budget < 0 ? `<b class="neg">Seu saldo previsto fica negativo em ${fDate(I.neg ? I.neg.d : I.tight.d)} (${R(I.neg ? I.neg.bal : I.tight.bal)}).</b> Vale adiar gastos ou rever as contas desse período.` : `Limite de <b>${R(I.budget)}/dia</b>${I.max && I.max <= I.safe ? ' (seu gasto diário máximo)' : ''}, calculado para o saldo não ficar negativo nos próximos 45 dias. ${tightTxt}`}</p>${I.neg && I.budget >= 0 ? `<p style="margin:6px 0 0;font-size:14px"><b class="neg">Atenção: com o que já foi gasto, o saldo previsto fica negativo em ${fDate(I.neg.d)} (${R(I.neg.bal)}).</b></p>` : ''}</div>
  <div class="chips">${S.goals.length ? `<div class="chip">Guardado em caixinhas<b>${R(boxTot)}</b></div>` : ''}<div class="chip">Previsto no fim do mês<b>${R(I.endBal)}</b></div></div>
  <div class="row"><button data-a="add">+ Lançar gasto</button><button class="ghost" data-a="bank">Conferir saldo do banco</button><button class="ghost" data-a="sim">Posso comprar?</button><button class="ghost" data-a="import">Importar extrato</button></div></div></div></div></div></div>`;
  const onb = !S.cfg.onbHide && steps.slice(0, 4).some(x => !x[0]);
  const upHtml = up.map(
    ([k, e]) =>
      `<li class="item"><span>${esc(e.desc)}<br><small>${fDate(k)} · ${esc(e.src === 'fat' ? 'fatura' : e.src === 'debt' ? 'dívida (não entra no saldo)' : 'fixo')}</small></span><b class="${e.amt < 0 ? 'neg' : 'pos'}">${R(e.amt)}</b></li>`,
  );
  const chk = (S.cfg.checks || [])
    .slice(0, 5)
    .map(
      c =>
        `<li class="item"><span>${fDate(c.date)}${c.acc && ACCS().length > 1 ? ' · ' + esc(accName(c.acc)) : ''}<br><small>previsto ${R(c.prev)}</small></span><b>${R(c.real)} <small class="${c.real - c.prev < 0 ? 'neg' : 'pos'}">(${c.real - c.prev >= 0 ? '+' : ''}${R(c.real - c.prev)})</small></b></li>`,
    );
  return (
    hero +
    `<section><div class="wrap cols">
  ${showRev ? `<div class="full">${reviewCard(prevM, true)}</div>` : ''}
  ${S.tx.length + S.rec.length >= 5 && (!S.cfg.lastBackup || (Date.now() - new Date(S.cfg.lastBackup + 'T12:00:00')) / 864e5 > 30) ? `<div class="tip full" style="margin:0;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>${S.cfg.lastBackup ? 'Faz mais de 30 dias do seu último backup.' : 'Você ainda não fez backup.'} Seus dados ficam só neste navegador.</span><button class="sm" data-a="exportar">Baixar backup</button></div>` : ''}
  ${onb ? `<div class="card full"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Comece por aqui</h3><button class="sm ghost" data-a="onbhide">Esconder</button></div><ol class="steps" style="margin-top:12px">${steps.map(s => `<li class="${s[0] ? 'ok' : ''}">${s[1]}</li>`).join('')}</ol></div>` : ''}
  ${sec(
    'h-hoje',
    'Lançamentos de hoje',
    todays.length
      ? listMore(
          'h-hoje',
          todays.map(t => txItem(t)),
        )
      : '<p class="mute" style="margin:0">Nada lançado hoje. Use o botão + para registrar um gasto.</p>',
    { open: true, meta: todays.length || '' },
  )}
  ${sec('h-prox', 'Próximos 10 dias', up.length ? listMore('h-prox', upHtml) : '<p class="mute" style="margin:0">Nenhuma conta fixa ou fatura prevista.</p>', { open: true, meta: up.length || '' })}
  ${chk.length ? sec('h-banco', 'Conferências com o banco', `<ul class="list">${chk.join('')}</ul>`, { open: false }) : ''}
  </div></section>`
  );
}
function txItem(t, showDate) {
  const c = S.cards.find(x => x.id === t.cardId),
    bx = t.boxId && S.goals.find(g => g.id === t.boxId);
  return `<li class="item"><span>${esc(t.desc)}<br><small>${showDate ? fDate(t.date) + ' ' + t.date.slice(0, 4) + ' · ' : ''}${tag(t.cat)}${t.kind === 'tr' ? esc(accName(accOf(t))) + ' → ' + esc(accName(t.toAcc)) : bx ? 'caixinha ' + esc(bx.name) : t.pay === 'cartao' && c ? esc(c.name) + (t.inst > 1 ? ' · ' + t.inst + 'x' : '') : esc(PAY[t.pay] || '') + (ACCS().length > 1 ? ' · ' + esc(accName(accOf(t))) : '')}</small></span><b class="${t.boxId || t.kind === 'tr' ? '' : t.kind === 'in' ? 'pos' : 'neg'}">${t.kind === 'tr' ? '' : t.kind === 'in' ? '+' : '−'}${R(t.amount)}</b>
  <span class="acts"><button class="sm ghost" data-a="edtx" data-id="${esc(t.id)}">Editar</button><button class="sm ghost" data-a="deltx" data-id="${esc(t.id)}">Excluir</button></span></li>`;
}
function vMes() {
  const M = mView,
    s = monthSum(M),
    T = C.T;
  // Valores sem "R$" para caber no celular; sem a coluna Diário quando não há gasto diário previsto.
  const noD = !s.daily,
    tight = !noD && innerWidth < 460,
    N2 = v =>
      tight
        ? Math.round(v).toLocaleString('pt-BR')
        : (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rows = [];
  let hidden = 0;
  for (let i = 1; i <= dim(M); i++) {
    const d = dayOf(M, i),
      es = C.ev[d] || [],
      esn = es.filter(e => e.src !== 'tr'),
      inn = esn.filter(e => e.amt > 0).reduce((a, e) => a + e.amt, 0),
      out = esn.filter(e => e.amt < 0).reduce((a, e) => a - e.amt, 0),
      dl = C.daily(d),
      cards = C.cardTx[d] || [],
      b = C.bal(d);
    const trs = [...new Set(es.filter(e => e.src === 'tr').map(e => e.ref))];
    const items = [
      ...trs.map(t => txItem(t)),
      ...es
        .filter(e => e.src !== 'tx' && e.src !== 'tr')
        .map(
          e =>
            `<li class="item"><span>${esc(e.desc)}<br><small>${e.src === 'fat' ? 'fatura do cartão' : 'fixo · edite em A pagar'}</small></span><b class="${e.amt < 0 ? 'neg' : 'pos'}">${R(e.amt)}</b></li>`,
        ),
      ...es.filter(e => e.src === 'tx').map(e => txItem(e.ref)),
      ...cards.map(t => txItem(t)),
    ];
    if (!allDays && !es.length && !cards.length && d !== T) {
      hidden++;
      continue;
    }
    rows.push(`<details class="${d === T ? 'today' : d < T ? 'past' : ''}"${d === T ? ' open' : ''}><summary><span>${i}</span><span class="pos">${inn ? N2(inn) : ''}</span><span class="neg">${out ? N2(out) : ''}</span>${noD ? '' : `<span class="mute">${dl ? N2(dl) : ''}</span>`}<span class="${b < 0 ? 'neg' : ''}" style="font-weight:700">${N2(b)}</span></summary>
    <div class="dd">${items.length ? `<ul class="list">${items.join('')}</ul>` : '<p class="mute">Sem lançamentos.</p>'}${d > T && dl ? `<p class="mute">Previsão de gasto diário: ${R(dl)}</p>` : ''}</div></details>`);
  }
  return `<section><div class="wrap">
  <div class="mnav"><button class="ghost" data-a="mprev" aria-label="Mês anterior">‹</button><h2 style="text-align:center">${mName(M)}</h2><button class="ghost" data-a="mnext" aria-label="Próximo mês">›</button></div>
  ${M !== C.tM ? `<div class="row" style="justify-content:center;margin:-6px 0 14px"><button class="sm" data-a="mnow">Voltar para ${mName(C.tM)}</button></div>` : ''}
  <div class="sum"><div>Entradas<b class="pos">${R(s.inn)}</b></div><div>Saídas<b>${R(s.out + s.daily)}</b>${s.daily ? `<small>inclui ${R(s.daily)} de gasto diário previsto</small>` : ''}</div><div class="${s.perf < 0 ? 'bad' : 'hl'}">Economia<b>${s.pct == null ? '—' : s.pct.toFixed(0) + '%'}</b><small>sobra ${R(s.perf)} · meta ${S.cfg.savePct || 0}%</small></div><div>Saldo no fim<b class="${s.end < 0 ? 'neg' : ''}">${R(s.end)}</b></div></div>
  <div class="row" style="justify-content:flex-end;margin:-4px 0 16px"><button class="sm ghost" data-a="import">Importar extrato (OFX)</button></div>
  <div class="cols">
  ${sec('m-dias', 'Dia a dia', `<p class="mute" style="margin:0 0 6px;font-size:13px">Valores em R$${tight ? ', arredondados para caber na tela' : ''}</p><div class="days${noD ? ' nod' : ''}"><div class="dhead"><span>Dia</span><span>Entrada</span><span>Saída</span>${noD ? '' : '<span>Diário</span>'}<span>Saldo</span></div>${rows.join('')}</div>${hidden || allDays ? `<button class="sm ghost" data-a="alldays" style="margin-top:10px">${allDays ? 'Mostrar só dias com movimento' : 'Ver todos os dias (' + hidden + ' sem movimento)'}</button>` : ''}`, { open: true })}
  <div class="stack">
  ${sec('m-saldo', 'Saldo ao longo do mês', '<svg id="chart" width="100%" height="200" role="img" aria-label="Gráfico do saldo ao longo do mês"></svg>', { open: false })}
  ${sec('m-cat', 'Gastos por categoria', catChart(M), { open: false, meta: R(Object.values(C.spend[M] || {}).reduce((a, v) => a + v, 0)) })}
  ${sec('m-busca', 'Buscar lançamentos', searchCard(), { open: false })}
  </div></div>
  </div></section>`;
}
function drawChart() {
  const svg = $('#chart');
  if (!svg) return;
  const W = svg.clientWidth || 600,
    H = 200,
    M = mView,
    n = dim(M);
  const v = [];
  for (let i = 1; i <= n; i++) v.push(C.bal(dayOf(M, i)));
  let lo = Math.min(0, ...v),
    hi = Math.max(0, ...v);
  if (hi === lo) hi = lo + 1;
  const L = 8,
    Rr = 8,
    Tp = 24,
    B = 24,
    x = i => L + ((W - L - Rr) * i) / (n - 1),
    y = b => Tp + (H - Tp - B) * (1 - (b - lo) / (hi - lo));
  const ti = +C.T.slice(8),
    isCur = M === C.tM;
  const pts = v.map((b, i) => x(i).toFixed(1) + ',' + y(b).toFixed(1));
  const mi = v.indexOf(Math.min(...v)),
    mx = v.indexOf(Math.max(...v));
  svg.innerHTML = `<line x1="${L}" x2="${W - Rr}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)" stroke-width="2"/>
  <polyline points="${pts.join(' ')}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  ${isCur ? `<line x1="${x(ti - 1)}" x2="${x(ti - 1)}" y1="${Tp - 6}" y2="${H - B}" stroke="var(--mute)" stroke-dasharray="4 4" stroke-width="2"/><text x="${x(ti - 1)}" y="${H - 6}" text-anchor="middle">hoje</text>` : ''}
  <circle cx="${x(mx)}" cy="${y(v[mx])}" r="5" fill="var(--te)"/><text x="${Math.min(W - 60, Math.max(40, x(mx)))}" y="${y(v[mx]) - 10}" text-anchor="middle">${esc(R(v[mx]))}</text>
  ${mi !== mx ? `<circle cx="${x(mi)}" cy="${y(v[mi])}" r="5" fill="var(--pk)"/><text x="${Math.min(W - 60, Math.max(40, x(mi)))}" y="${Math.min(H - 28, y(v[mi]) + 20)}" text-anchor="middle">${esc(R(v[mi]))}</text>` : ''}
  ${!isCur ? `<text x="${L}" y="${H - 6}">dia 1</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end">dia ${n}</text>` : ''}`;
}
function vCartoes() {
  const cards = S.cards.map(c => {
    const I = cardInfo(c),
      col = CC[(c.color | 0) % CC.length],
      max = Math.max(1, ...I.next.map(x => x.v)),
      lim = +c.limit || 0;
    return `<div class="cc" style="background:${col}"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(c.name)}</h3><span>fecha dia ${c.closeDay} · vence dia ${c.dueDay}</span></div>
    ${I.closed ? `<div>Fatura fechada · vence ${fDate(I.due)}<div class="big">${R(I.cur)}</div></div><div>Fatura aberta · fecha ${fDate(I.oClose)} · vence ${fDate(I.oDue)}<div class="big" style="font-size:24px">${R(I.open)}</div></div>` : `<div>Fatura aberta · fecha ${fDate(I.oClose)} · vence ${fDate(I.oDue)}<div class="big">${R(I.open)}</div></div>`}
    ${lim ? `<div>Limite usado: ${R(I.used)} de ${R(lim)} · livre ${R(lim - I.used)}<div class="meter"><i style="width:${Math.min(100, (I.used / lim) * 100)}%"></i></div></div>` : `<div>Comprometido nas próximas faturas: ${R(I.used)}</div>`}
    <details class="ccd"><summary>Previsão e o que entra na fatura</summary><div style="display:grid;gap:12px;margin-top:10px"><div><b>Previsão das faturas (R$)</b><div class="mini">${I.next.map(x => `<div><span>${x.v ? esc(Math.round(x.v).toLocaleString('pt-BR')) : '—'}</span><i style="height:${(x.v / max) * 60}px"></i><span>${mShort(x.M)}</span></div>`).join('')}</div></div>
    <div><b>O que entra na fatura ${I.closed ? 'aberta' : ''} de ${mName(I.O)} (${I.oItems.length})</b><ul class="list">${I.oItems.map(e => `<li class="item" style="border-color:rgb(255 255 255/.25)"><span>${esc(e.desc)}<br><small style="color:inherit;opacity:.8">${e.date ? 'compra em ' + fDate(e.date) : 'valor informado no ajuste'}</small></span><b>${R(e.amt)}</b></li>`).join('') || '<li>Nada ainda.</li>'}</ul></div></div></details>
    <div class="row"><button class="sm" style="background:#fff;color:#2d2433" data-a="adjcard" data-id="${esc(c.id)}">Ajustar faturas</button><button class="sm" style="background:#2d2433;color:#fff" data-a="edcard" data-id="${esc(c.id)}">Editar</button><button class="sm" style="background:transparent;color:#2d2433;box-shadow:inset 0 0 0 1px #2d2433" data-a="delcard" data-id="${esc(c.id)}">Excluir</button></div></div>`;
  });
  const parc = S.tx
    .filter(t => t.pay === 'cartao' && t.inst > 1)
    .map(t => {
      const c = S.cards.find(x => x.id === t.cardId);
      if (!c) return '';
      const d0 = dueYM(c, t.date);
      let paid = 0;
      for (let i = 0; i < t.inst; i++) if (dayOf(addM(d0, i), c.dueDay) < C.T) paid++;
      return paid < t.inst
        ? `<li class="item"><span>${esc(t.desc)}<br><small>${esc(c.name)} · ${paid}/${t.inst} pagas · termina em ${mName(addM(d0, t.inst - 1))}</small></span><b>${R(t.amount / t.inst)}/mês</b></li>`
        : '';
    })
    .join('');
  const tot = S.cards.reduce((a, c) => a + cardInfo(c).cur, 0);
  return [
    sec(
      'p-cartoes',
      'Cartões',
      `${S.cards.length ? `<div class="grid">${cards.join('')}</div>` : '<p style="margin:0">Nenhum cartão ainda. Cadastre com o dia de fechamento e de vencimento: as compras no cartão (inclusive parceladas) viram previsão de fatura e saem do saldo no vencimento.</p>'}<button class="sm" data-a="addcard" style="margin-top:14px">+ Novo cartão</button>`,
      { open: true, full: true, meta: S.cards.length ? 'próximas faturas ' + R(tot) : '' },
    ),
    parc ? sec('p-parc', 'Parcelamentos em andamento', `<ul class="list">${parc}</ul>`, { open: false }) : '',
  ];
}
function vFixos() {
  const g = (id, title, list, preset, open) =>
    sec(
      id,
      title,
      `${
        list.length
          ? `<ul class="list">${list
              .map(r => {
                const c = S.cards.find(x => x.id === r.cardId),
                  on = !r.end || r.end >= C.tM;
                return `<li class="item" style="${on ? '' : 'opacity:.6'}"><span>${esc(r.desc)}<br><small>${tag(r.cat)}dia ${r.day} · ${r.pay === 'cartao' && c ? esc(c.name) : esc(PAY[r.pay])}${r.end && r.planned ? (on ? ' · até ' + ms2(r.end) : ' · terminou em ' + ms2(r.end)) : on ? '' : ' · cancelado em ' + mName(r.end)}</small></span><b class="${r.kind === 'in' ? 'pos' : 'neg'}">${R(r.amount)}</b>
  <span class="acts"><button class="sm ghost" data-a="edrec" data-id="${esc(r.id)}">Editar</button>${r.kind === 'out' ? `<button class="sm ghost" data-a="${on ? 'cancel' : 'reactivate'}" data-id="${esc(r.id)}">${on ? 'Cancelar' : 'Reativar'}</button>` : ''}<button class="sm ghost" data-a="delrec" data-id="${esc(r.id)}">Excluir</button></span></li>`;
              })
              .join('')}</ul>`
          : '<p class="mute" style="margin:0">Nada cadastrado.</p>'
      }${preset ? `<button class="sm" data-a="addrec" data-p="${preset}" style="margin-top:10px">+ Adicionar</button>` : ''}`,
      { open, meta: R(tot(list)) },
    );
  const tot = l => l.filter(r => !r.end || r.end >= C.tM).reduce((a, r) => a + r.amount, 0);
  const inn = S.rec.filter(r => r.kind === 'in' && !r.boxId),
    cont = S.rec.filter(r => r.kind === 'out' && !r.sub && !r.boxId),
    sub = S.rec.filter(r => r.kind === 'out' && r.sub && !r.boxId),
    bxr = S.rec.filter(r => r.boxId);
  return `<section><div class="wrap"><h2>Contas a pagar</h2>
  <div class="sum"><div>Contas e assinaturas<b>${R(tot(cont) + tot(sub))}</b></div><div>Faturas deste mês<b>${R(S.cards.reduce((a, c) => a + cardInfo(c).cur, 0))}</b></div><div class="${tot(inn) - tot(cont) - tot(sub) < 0 ? 'bad' : 'hl'}">Sobra fixa<b>${R(tot(inn) - tot(cont) - tot(sub))}</b><small>receitas ${R(tot(inn))} menos fixos</small></div></div>
  <div class="cols">${vCartoes().join('')}${g('p-contas', 'Contas fixas', cont, 'out', true)}${g('p-sub', 'Assinaturas', sub, 'sub', false)}${g('p-in', 'Receitas fixas', inn, 'in', false)}${bxr.length ? g('p-box', 'Guardar nas caixinhas', bxr, '', false) : ''}</div>
  <p class="mute" style="font-size:14px">Fixos se repetem todo mês ou pelo número de meses escolhido. "Cancelar" mantém o histórico e para de projetar daqui pra frente.</p></div></section>`;
}
function vDicas() {
  const T = C.tM,
    sp = C.spend[T] || {},
    bud = S.cfg.budgets || {},
    day = +C.T.slice(8),
    n = dim(T),
    cap = capacity();
  const prev = [1, 2, 3].map(i => C.spend[addM(T, -i)]).filter(Boolean);
  const alerts = [];
  for (const c of CAT_OUT) {
    const s = sp[c] || 0,
      b = +bud[c] || 0,
      avg = prev.length ? prev.reduce((a, m) => a + (m[c] || 0), 0) / prev.length : 0,
      pace = (s / day) * n;
    if (b && s > b)
      alerts.push(['warn', `<b>${esc(c)}</b> já passou do limite: ${R(s)} de ${R(b)} (${R(s - b)} acima).`]);
    else if (b && pace > b * 1.05 && day < n)
      alerts.push([
        '',
        `<b>${esc(c)}</b>: no ritmo atual você fecha o mês em ~${R(pace)}, acima do limite de ${R(b)}.`,
      ]);
    if (avg > 0 && s > avg * 1.2 && s - avg > 20)
      alerts.push([
        'warn',
        `<b>${esc(c)}</b> está ${((s / avg - 1) * 100).toFixed(0)}% acima da sua média dos últimos meses (${R(s)} contra ${R(avg)}).`,
      ]);
  }
  const subs = S.rec.filter(
    r => r.kind === 'out' && (!r.end || r.end >= T) && (r.sub || r.cat === 'Assinaturas'),
  );
  const subTot = subs.reduce((a, r) => a + r.amount, 0);
  const gl = S.goals.filter(g => tgtOf(g) > C.boxBal(g));
  const g = gl.find(x => x.id === goalSel) || gl[0];
  const gRem = g ? tgtOf(g) - C.boxBal(g) : 0;
  const impact = r => {
    if (!g) return '';
    const rem = gRem;
    if (cap <= 0) return `<small>Cortando, sobram ${R(r.amount)}/mês para "${esc(g.name)}".</small>`;
    const a = Math.ceil(rem / cap),
      b = Math.ceil(rem / (cap + r.amount));
    return a - b > 0
      ? `<small class="pos">Chega em "${esc(g.name)}" ${a - b} ${a - b > 1 ? 'meses' : 'mês'} antes</small>`
      : `<small>Adianta "${esc(g.name)}" em ${(rem / cap - rem / (cap + r.amount)).toFixed(1).replace('.', ',')} mês</small>`;
  };
  const rv = reviewCard(addM(T, -1), false);
  const subsBody = `<p class="big" style="font-size:30px;margin:0 0 8px">${R(subTot)}<small class="mute" style="font-size:16px"> /mês · ${R(subTot * 12)} no ano</small></p>
  ${gl.length > 1 ? `<label>Calcular impacto na meta<select id="goalSel">${gl.map(x => `<option value="${esc(x.id)}"${x === g ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
  ${
    subs.length
      ? `<ul class="list">${subs
          .sort((a, b) => b.amount - a.amount)
          .map(
            r =>
              `<li class="item"><span>${esc(r.desc)}<br><small>${R(r.amount * 12)} por ano</small><br>${impact(r)}</span><b class="neg">${R(r.amount)}</b><span class="acts"><button class="sm" data-a="cancel" data-id="${esc(r.id)}">Cancelar no app</button></span></li>`,
          )
          .join('')}</ul>`
      : '<p class="mute" style="margin:0">Marque contas como "assinatura" em A pagar para elas aparecerem aqui.</p>'
  }`;
  const altBody = `${alerts.length ? alerts.map(([k, t]) => `<div class="tip ${k}">${t}</div>`).join('') : `<div class="tip good">Nenhuma categoria fora do normal em ${mName(T)}. ${Object.keys(bud).length ? '' : 'Defina limites por categoria em Ajustes para receber alertas.'}</div>`}
  <p style="margin:12px 0 0"><b>Impacto nas metas:</b> ${g ? `sobra média prevista de <b>${R(cap)}/mês</b>. Nesse ritmo, "${esc(g.name)}" fica pronta em ${cap > 0 ? `<b>${Math.ceil(gRem / cap)} meses</b>` : '<b class="neg">nunca: a sobra está negativa</b>'}.` : '<span class="mute">crie uma caixinha com objetivo para ver quanto cada corte adianta.</span>'}</p>`;
  return `<section><div class="wrap"><h2>Dicas do que cortar</h2><div class="cols">
  ${rv ? `<div class="full">${rv}</div>` : ''}
  ${sec('d-alert', 'Gastos acima do normal', altBody, { open: true, meta: alerts.length ? alerts.length + ' ' + (alerts.length > 1 ? 'alertas' : 'alerta') : 'tudo certo' })}
  ${sec('d-ass', 'Assinaturas ativas', subsBody, { open: true, meta: R(subTot) + '/mês' })}
  </div></div></section>`;
}
