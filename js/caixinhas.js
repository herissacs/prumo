/* Prumo — caixinhas.js
   Caixinhas (metas, reserva de emergência, poupança), linha do tempo das metas e a tela de Ajustes. */

/* ---------- caixinhas ---------- */
const BOX_T = {
  meta: 'Meta',
  reserva: 'Reserva de emergência',
  poupanca: 'Poupança',
  invest: 'Investimento',
};
function fixedCost() {
  return (
    S.rec
      .filter(r => r.kind === 'out' && !r.boxId && (!r.end || r.end >= C.tM) && (!r.start || r.start <= C.tM))
      .reduce((a, r) => a + r.amount, 0) +
    (+S.cfg.dailyMax || 0) * 30
  );
}
function incomeFixed() {
  return S.rec
    .filter(r => r.kind === 'in' && (!r.end || r.end >= C.tM) && (!r.start || r.start <= C.tM))
    .reduce((a, r) => a + r.amount, 0);
}
function tgtOf(g) {
  const r = g.res;
  if ((g.type || 'meta') === 'reserva' && r)
    return r.mode === 'valor'
      ? +r.base || 0
      : r.mode === 'salario'
        ? (+r.base || 0) * (+r.months || 0)
        : fixedCost() * (+r.months || 0);
  return +g.target || 0;
}
const bType = g => g.type || 'meta';
function boxForm(g, type) {
  g = g || {
    type: type || 'meta',
    saved: 0,
    deadline: type === 'meta' || !type ? addM(C.tM, 12) : '',
    res: { mode: 'salario', base: incomeFixed() || 0, months: 3 },
  };
  const r = g.res || { mode: 'salario', base: incomeFixed() || 0, months: 3 },
    t = bType(g);
  modal(
    g.id ? 'Editar caixinha' : 'Nova caixinha',
    `
  ${seg('btype', BOX_T, t)}
  <label>Nome<input name="name" required value="${esc(g.name || '')}" placeholder="Ex.: viagem, reserva, poupança"></label>
  <div data-show="btype=meta" style="display:grid;gap:12px"><div class="two"><label>Valor da meta (R$)<input name="mtarget" inputmode="decimal" value="${t === 'meta' && g.target ? esc(mv(g.target)) : ''}" placeholder="0,00"></label>
  <label>Prazo<input type="month" name="mdeadline" value="${esc(t === 'meta' ? g.deadline || addM(C.tM, 12) : addM(C.tM, 12))}"></label></div></div>
  <div data-show="btype=reserva" style="display:grid;gap:12px">
   <span class="mute" style="font-size:14px">Como calcular o valor da reserva</span>
   ${seg('rmode', { salario: 'Salário × meses', custo: 'Custo do mês × meses', valor: 'Valor que eu quero' }, r.mode)}
   <label data-show="rmode=salario">Seu salário (R$)<input name="rsal" inputmode="decimal" value="${r.mode === 'salario' && r.base ? esc(mv(r.base)) : incomeFixed() ? esc(mv(incomeFixed())) : ''}" placeholder="0,00"></label>
   <label data-show="rmode=valor">Valor da reserva (R$)<input name="rval" inputmode="decimal" value="${r.mode === 'valor' && r.base ? esc(mv(r.base)) : ''}" placeholder="0,00"></label>
   <label data-show="rmode=salario|custo">Quantos meses de reserva<input type="number" name="rmonths" min="1" max="36" value="${+r.months || 3}"></label>
   <p id="resHint" class="sug" style="margin:0"></p>
   <label>Quero completar até (opcional)<input type="month" name="rdeadline" value="${esc(t === 'reserva' ? g.deadline || '' : '')}"></label></div>
  <div data-show="btype=poupanca|invest" style="display:grid;gap:12px"><div class="two"><label>Objetivo (opcional)<input name="ptarget" inputmode="decimal" value="${(t === 'poupanca' || t === 'invest') && g.target ? esc(mv(g.target)) : ''}" placeholder="0,00"></label>
  <label>Prazo (opcional)<input type="month" name="pdeadline" value="${esc(t === 'poupanca' || t === 'invest' ? g.deadline || '' : '')}"></label></div></div>
  <label>Já tinha guardado antes (R$)<input name="saved" inputmode="decimal" value="${esc(mv(g.saved || 0))}" placeholder="0,00"></label>
  <p class="mute" style="margin:0;font-size:14px">O dinheiro guardado em caixinhas sai do saldo disponível para gastar.</p>`,
    fd => {
      const type = fd.btype || 'meta';
      let o = {
        ...g,
        id: g.id || uid(),
        type,
        name: fd.name.trim(),
        saved: money(fd.saved),
        planStart: g.planStart || addM(C.tM, 1),
        deps: g.deps || [],
      };
      if (type === 'meta') {
        const tg = money(fd.mtarget);
        if (!(tg > 0)) {
          flash('Informe o valor da meta');
          return false;
        }
        o = { ...o, target: tg, deadline: fd.mdeadline, res: null };
      } else if (type === 'reserva') {
        const mode = fd.rmode || 'salario';
        o = {
          ...o,
          target: 0,
          deadline: fd.rdeadline || '',
          res: {
            mode,
            base: mode === 'valor' ? money(fd.rval) : mode === 'salario' ? money(fd.rsal) : 0,
            months: +fd.rmonths || 3,
          },
        };
        if (!(tgtOf(o) > 0)) {
          flash('Preencha os valores da reserva');
          return false;
        }
      } else o = { ...o, target: money(fd.ptarget), deadline: fd.pdeadline || '', res: null };
      put('goals', o);
    },
  );
}
function moveForm(g, take) {
  const P = goalPlan(g),
    sug = !take && (P.plan[C.tM] || P.per);
  modal(
    (take ? 'Resgatar de ' : 'Guardar em ') + g.name,
    `<p class="mute" style="margin:0">Saldo da caixinha: <b>${R(P.saved)}</b>${sug ? ` · sugestão para manter em dia: <b>${R(sug)}</b>/mês` : ''}</p>
  <div class="two"><label>Valor (R$)<input name="amount" inputmode="decimal" required placeholder="0,00" value="${sug ? esc(mv(Math.round(sug * 100) / 100)) : ''}"></label><label>Data<input type="date" name="date" value="${C.T}"></label></div>
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="mov" checked style="width:24px;min-height:24px"> ${take ? 'Voltar esse valor para o saldo da conta' : 'Tirar esse valor do saldo da conta'}</label>
  ${accSel('acc', defAcc())}`,
    fd => {
      const a = money(fd.amount);
      if (!(a > 0)) return false;
      if (take && a > P.saved + 0.005) {
        flash('O valor é maior que o saldo da caixinha');
        return false;
      }
      if (fd.mov)
        put('tx', {
          id: uid(),
          kind: take ? 'in' : 'out',
          amount: a,
          date: fd.date || C.T,
          desc: (take ? 'Resgate de ' : 'Guardar em ') + g.name,
          cat: take ? 'Resgate' : 'Caixinha',
          pay: 'pix',
          cardId: '',
          inst: 1,
          boxId: g.id,
          acc: fd.acc,
          at: Date.now(),
        });
      else put('goals', { ...g, deps: [...(g.deps || []), { d: fd.date || C.T, v: take ? -a : a }] });
      flash(take ? 'Resgate registrado' : 'Valor guardado');
    },
    take ? 'Resgatar' : 'Guardar',
  );
}
function boxRecForm(r) {
  const g0 = S.goals.find(x => x.id === r.boxId);
  modal(
    'Guardar todo mês',
    `<label>Caixinha<select name="boxId">${S.goals.map(g => `<option value="${esc(g.id)}"${g.id === r.boxId ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
  <div class="two"><label>Valor por mês (R$)<input name="amount" inputmode="decimal" required value="${esc(mv(r.amount))}"></label><label>Dia do mês<input type="number" name="day" min="1" max="31" value="${r.day}"></label></div>
  <label>Começa em<input type="month" name="start" value="${esc(r.start || C.tM)}"></label>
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
  )}`,
    fd => {
      const a = money(fd.amount);
      if (!(a > 0)) return false;
      const g = S.goals.find(x => x.id === fd.boxId) || g0;
      const lim =
        fd.rep === 'times'
          ? { end: addM(fd.start, Math.max(2, +fd.repN || 2) - 1), planned: true }
          : { end: null, planned: false };
      put('rec', {
        ...r,
        ...lim,
        amount: a,
        day: Math.min(31, Math.max(1, +fd.day || 1)),
        start: fd.start,
        boxId: g.id,
        desc: 'Guardar em ' + g.name,
      });
    },
  );
}
function goalPlan(g) {
  const tM = C.tM,
    T = C.T,
    target = tgtOf(g),
    bal = C.boxBal(g),
    rem = Math.max(0, target - bal);
  const depThis = (C.box[g.id] || []).filter(e => ym(e.d) === tM && e.d <= T).reduce((a, e) => a + e.v, 0);
  let start = g.planStart || addM(tM, 1);
  if (start <= tM) start = depThis > 0 ? addM(tM, 1) : tM;
  const months = [];
  if (rem > 0 && g.deadline) for (let M = start; M <= g.deadline; M = addM(M, 1)) months.push(M);
  const per = months.length ? rem / months.length : 0,
    plan = {};
  months.forEach(M => (plan[M] = per));
  return {
    target,
    rem,
    saved: bal,
    depThis,
    per,
    months,
    plan,
    start,
    overdue: rem > 0 && !!g.deadline && !months.length,
    noPlan: !g.deadline || !target,
  };
}
function timeline() {
  const open = S.goals.filter(g => g.deadline && tgtOf(g) > 0).map(g => [g, goalPlan(g)]);
  if (!open.length) return '';
  const last = open
    .filter(([, P]) => P.months.length)
    .reduce((a, [, P]) => (P.months[P.months.length - 1] > a ? P.months[P.months.length - 1] : a), C.tM);
  const juntado = open.reduce((a, [, P]) => a + P.saved, 0),
    falta = open.reduce((a, [, P]) => a + P.rem, 0);
  const rows = [];
  let mx = 1;
  for (let M = C.tM; M <= last; M = addM(M, 1)) {
    const parts = open.filter(([, P]) => P.plan[M]).map(([g, P]) => [g.name, P.plan[M]]);
    const tot = parts.reduce((a, x) => a + x[1], 0);
    const dep = M === C.tM ? open.reduce((a, [, P]) => a + P.depThis, 0) : 0,
      sobra = monthSum(M).econ;
    const sug =
      M === C.tM
        ? open
            .filter(([g, P]) => P.depThis > 0 && (g.planStart || addM(C.tM, 1)) <= C.tM && P.rem > 0)
            .reduce((a, [, P]) => a + (P.rem + P.depThis) / (P.months.length + 1), 0)
        : 0;
    mx = Math.max(mx, tot, dep, sug);
    rows.push({ M, parts, tot, dep, sobra, sug });
  }
  return `<div class="card" style="margin-top:20px"><h3>Linha do tempo das metas</h3>
  <div class="sum" style="margin:4px 0 18px"><div>Juntado<b class="pos">${R(juntado)}</b></div><div>Falta juntar<b>${R(falta)}</b></div><div>Até<b>${last > C.tM ? ms2(last) : '—'}</b></div></div>
  <div class="tl">${rows
    .map(r => {
      const fits = r.tot <= r.sobra;
      return `<div class="tlr${r.M === C.tM ? ' cur' : ''}"><span class="tm">${ms2(r.M)}</span>
  <span class="tb"><span class="track"><i style="width:${(Math.max(r.tot, r.dep) / mx) * 100}%;background:${r.M === C.tM && !r.tot ? 'var(--te)' : fits ? 'var(--acc)' : 'var(--pk)'}"></i></span><small class="mute">${r.parts.length ? r.parts.map(x => esc(x[0]) + ' ' + esc(R(x[1]))).join(' · ') : r.M === C.tM && !r.dep ? 'mês atual: os aportes começam no mês que vem' : ''}${r.dep ? `${r.parts.length ? ' · ' : ''}<b class="pos">guardado ${esc(R(r.dep))}</b>${r.sug > r.dep + 0.5 ? ` de ${esc(R(r.sug))} sugeridos; os ${esc(R(r.sug - r.dep))} que faltaram foram divididos nos próximos meses` : r.sug && r.dep > r.sug + 0.5 ? `, ${esc(R(r.dep - r.sug))} a mais: os próximos meses ficaram menores` : ''}` : ''}</small></span>
  <span class="tv"><b>${r.tot ? R(r.tot) : r.dep ? R(r.dep) : '—'}</b>${r.tot ? `<small class="${fits ? 'pos' : 'neg'}">${fits ? 'cabe' : 'não cabe'} · sobra ${esc(R(r.sobra))}</small>` : ''}</span></div>`;
    })
    .join('')}</div>
  <p class="mute" style="font-size:13px;margin:12px 0 0">Inclui as caixinhas que têm valor e prazo. O que falta é dividido pelos meses até o prazo e recalculado quando você guarda um valor diferente. "Cabe" compara com a sobra prevista do mês.</p></div>`;
}
function boxCard(g) {
  const P = goalPlan(g),
    t = bType(g),
    pct = P.target ? Math.min(100, (P.saved / P.target) * 100) : 0,
    cap = capacity();
  const resTxt =
    t === 'reserva' && g.res
      ? `<p class="mute" style="margin:4px 0 0;font-size:14px">${g.res.mode === 'valor' ? 'Valor definido por você' : g.res.mode === 'salario' ? `${g.res.months} × salário de ${R(g.res.base)}` : `${g.res.months} × custo do mês (${R(fixedCost())})`}</p>`
      : '';
  return `<div class="card"><div class="row" style="justify-content:space-between"><span class="tag btag">${ic(BOX_IC[t] || 'porquinho')}${esc(BOX_T[t])}</span>${P.target ? `<b>${pct.toFixed(0)}%</b>` : ''}</div>
  <h3 style="margin:10px 0 4px">${esc(g.name)}</h3><div class="big" style="font-size:30px">${R(P.saved)}</div>
  ${P.target ? `<p style="margin:6px 0">de ${R(P.target)}${g.deadline ? ' · prazo ' + mName(g.deadline) : ''}</p><div class="prog"><i style="width:${pct}%"></i></div>` : '<p class="mute" style="margin:6px 0">Sem objetivo definido</p>'}${resTxt}
  ${P.target && P.rem <= 0 ? '<p><b class="pos">Objetivo atingido!</b></p>' : P.overdue ? `<p><b class="neg">O prazo passou e faltam ${R(P.rem)}.</b> Edite o prazo para recalcular.</p>` : P.months.length ? `<p class="sug">Sugestão: <b>${R(P.per)}/mês</b> de ${ms2(P.months[0])} a ${ms2(g.deadline)} (${P.months.length} ${P.months.length > 1 ? 'meses' : 'mês'})${P.depThis ? ` · neste mês você já guardou ${R(P.depThis)}` : ''}</p>${cap > 0 ? `<p style="margin:0">${P.per <= cap ? `<span class="pos">Cabe na sua sobra média prevista (${R(cap)}/mês).</span>` : `<span class="neg">Sua sobra média prevista é ${R(cap)}/mês: veja a aba Dicas.</span>`}</p>` : ''}` : P.target ? `<p class="mute">Faltam ${R(P.rem)}. Defina um prazo para ver quanto guardar por mês.</p>` : ''}
  <div class="row" style="margin-top:12px"><button class="sm" data-a="bsave" data-id="${esc(g.id)}">Guardar</button><button class="sm ghost" data-a="btake" data-id="${esc(g.id)}">Resgatar</button><button class="sm ghost" data-a="edbox" data-id="${esc(g.id)}">Editar</button><button class="sm ghost" data-a="delbox" data-id="${esc(g.id)}">Excluir</button></div></div>`;
}
function vMetas() {
  const Y = mView.slice(0, 4),
    tgt = +S.cfg.savePct || 0;
  const ms = [...Array(12)].map((_, i) => {
    const M = Y + '-' + pad(i + 1);
    return [M, monthSum(M)];
  });
  const mx = Math.max(tgt, 10, ...ms.map(([, s]) => Math.abs(s.pct || 0)));
  const tot = S.goals.reduce((a, g) => a + C.boxBal(g), 0),
    mes = S.goals.reduce((a, g) => a + goalPlan(g).depThis, 0);
  const res = S.goals.find(g => bType(g) === 'reserva');
  const sp = C.spend[C.tM] || {},
    bud = S.cfg.budgets || {};
  return `<section><div class="wrap"><div class="row" style="justify-content:space-between;margin-bottom:14px"><h2 style="margin:0">Caixinhas</h2><button data-a="addbox">${ic('mais')}Nova caixinha</button></div>
  <div class="sum"><div>Guardado em caixinhas<b class="pos">${R(tot)}</b></div><div>Guardado neste mês<b>${R(mes)}</b></div><div>Disponível na conta hoje<b>${R(C.bal(C.T))}</b></div></div>
  <div class="grid">${S.goals.map(boxCard).join('')}
  ${res ? '' : `<div class="card"><h3 class="ich">${ic('escudo')}Reserva de emergência</h3><p>Uma reserva cobre imprevistos sem mexer nas metas. O app calcula o valor pelo seu salário ou pelo custo do mês, vezes os meses que você escolher (o comum é de 3 a 6).</p><button data-a="addres">Criar minha reserva</button></div>`}
  ${S.goals.length ? '' : '<div class="card"><p>Crie caixinhas para metas com prazo (uma viagem), poupança ou investimentos. Tudo que você guarda nelas sai do saldo disponível, para você ver só o que pode gastar.</p></div>'}</div>
  <div class="cols" style="margin-top:20px">
  ${(() => {
    const t = timeline();
    return t ? sec('c-linha', 'Linha do tempo das metas', t, { open: false }) : '';
  })()}
  ${sec(
    'c-eco',
    'Economia em ' + Y,
    `<div class="bars">${ms.map(([M, s]) => `<div class="bar"><span>${mShort(M)}</span><span class="track"><i style="width:${s.pct == null ? 0 : Math.min(100, (Math.abs(s.pct) / mx) * 100)}%;background:${s.pct != null && s.pct < 0 ? 'var(--wine)' : s.pct >= tgt ? 'var(--moss)' : '#c7c2ff'}"></i><span class="tgt" style="left:${(tgt / mx) * 100}%"></span></span><b style="text-align:end">${s.pct == null ? '—' : s.pct.toFixed(0) + '%'}</b></div>`).join('')}</div>
  <p class="mute" style="font-size:13px;margin-bottom:0">Linha escura: sua meta de ${tgt}%. Economia = entradas − saídas, contando o que foi para as caixinhas como guardado.</p>`,
    { open: false },
  )}
  </div></div></section>`;
}
function vAjustes() {
  const tgt = +S.cfg.savePct || 0,
    sp = C.spend[C.tM] || {},
    bud = S.cfg.budgets || {};
  const lb = S.cfg.lastBackup;
  const backup = `<p style="margin:0 0 12px">Seus dados já ficam salvos na sua conta. O backup é uma cópia extra em arquivo, que você guarda onde quiser. Atenção: o arquivo <b>não é criptografado</b>, então guarde em um lugar seguro.</p>
  <p class="mute" style="margin:0 0 12px;font-size:14px">${lb ? 'Último backup: ' + fDate(lb) + ' ' + lb.slice(0, 4) : 'Você ainda não fez nenhum backup.'}</p>
  <div class="row"><button data-a="exportar">${ic('baixar')}Baixar backup</button><button class="ghost" data-a="importar">${ic('enviar')}Restaurar backup</button></div>
  <input type="file" id="impFile" accept=".json,application/json" hidden>
  `;
  return `<section><div class="wrap"><h2>Ajustes</h2><div class="cols">
  ${sec('a-conta', 'Sua conta', contaHtml(), { open: true, full: true, meta: esc((usuario && usuario.email) || '') })}
  ${sec('a-backup', 'Backup em arquivo', backup, { open: false, meta: lb ? 'último em ' + fDate(lb) : 'nenhum ainda' })}
  ${sec('a-contas', 'Contas', `<ul class="list">${(S.accounts.length ? ACCS() : []).map(a => `<li class="item"><span><span class="dot" style="background:${esc(a.color || '#6d5efc')}"></span><b>${esc(a.name)}</b>${a.def ? ' <small class="mute">principal</small>' : ''}<br><small>saldo hoje ${R(C.balA(a.id, C.T))}</small></span><span class="acts" style="grid-column:auto"><button class="sm ghost" data-a="edacc" data-id="${esc(a.id)}">Editar</button></span></li>`).join('') || '<li class="mute">Você está usando uma conta só. Cadastre suas contas (por exemplo Itaú e Nubank) para ver o saldo de cada uma e transferir entre elas.</li>'}</ul><button class="sm" data-a="addacc" style="margin-top:10px">+ Nova conta</button>`, { open: true })}
  ${sec(
    'a-regras',
    'Regras do dia a dia',
    `<form id="rules" style="display:grid;gap:12px">
  <div class="two"><label>Gasto diário máximo (R$)<input name="dailyMax" inputmode="decimal" value="${esc(mv(S.cfg.dailyMax || ''))}" placeholder="0,00"></label>
  <label>Meta de economia (% da renda)<input type="number" name="savePct" min="0" max="100" value="${tgt}"></label></div>
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="projDaily" style="width:24px;min-height:24px"${S.cfg.projDaily !== false ? ' checked' : ''}> Descontar o gasto diário nos dias futuros da previsão</label>
  <button type="submit">Salvar regras</button></form>`,
    { open: true },
  )}
  ${sec(
    'a-cats',
    'Categorias',
    `<form id="catsForm" style="display:grid;gap:14px">
  ${['out', 'in']
    .map(
      k =>
        `<div><b>${k === 'out' ? 'Gastos' : 'Receitas'}</b><div class="catl" data-k="${k}">${catList(k)
          .map(c => catRow(k, c))
          .join(
            '',
          )}</div><button type="button" class="sm ghost" data-a="catadd" data-k="${k}" style="margin-top:8px">+ Nova categoria</button></div>`,
    )
    .join('')}
  <button type="submit">Salvar categorias</button></form><p class="mute" style="font-size:13px;margin:10px 0 0">Ao renomear, os lançamentos antigos passam a usar o nome novo. Ao excluir, eles mantêm o nome antigo.</p>`,
    { open: false },
  )}
  ${sec(
    'a-lim',
    'Limite por categoria',
    `<p class="mute" style="margin:0 0 10px;font-size:14px">Gastos de ${mName(C.tM)}. Deixe em branco para não ter limite.</p><form id="budgets" style="display:grid;gap:8px">${CAT_OUT.map(
      c => {
        const s = sp[c] || 0,
          b = +bud[c] || 0;
        return `<div class="bar" style="grid-template-columns:minmax(0,1fr) 7em"><span><b>${esc(c)}</b> <small class="mute">gasto ${R(s)}</small>${b ? `<span class="prog" style="display:block;height:8px;margin-top:4px"><i style="width:${Math.min(100, (s / b) * 100)}%;background:${s > b ? 'var(--wine)' : 'var(--moss)'}"></i></span>` : ''}</span><input name="${esc(c)}" inputmode="decimal" aria-label="Limite ${esc(c)}" value="${b ? esc(mv(b)) : ''}" placeholder="livre"></div>`;
      },
    ).join('')}
  <button type="submit">Salvar limites</button></form>`,
    { open: false },
  )}
  </div></div></section>`;
}
