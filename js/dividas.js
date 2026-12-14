/* Meu termômetro — dividas.js
   Dívidas: quem me deve e quem eu devo, com pagamentos parciais. */

/* ---------- dívidas ---------- */
const dRem = d => Math.max(0, (+d.amount || 0) - (d.pays || []).reduce((a, p) => a + p.v, 0));
function debtForm(d, dir) {
  d = d || { dir: dir || 'in', date: C.T, due: '', pays: [] };
  modal(
    d.id ? 'Editar' : 'Novo registro',
    `${seg('ddir', { in: 'Alguém me deve', out: 'Eu devo' }, d.dir)}
  <label>Pessoa<input name="person" required value="${esc(d.person || '')}" placeholder="Nome"></label>
  <div class="two"><label>Valor total (R$)<input name="amount" inputmode="decimal" required value="${d.amount ? esc(mv(d.amount)) : ''}" placeholder="0,00"></label><label>Desde<input type="date" name="date" value="${esc(d.date || C.T)}"></label></div>
  <label>Do que se trata (opcional)<input name="desc" value="${esc(d.desc || '')}" placeholder="Ex.: ingresso do show, empréstimo"></label>
  <label>Data prevista para acertar (opcional)<input type="date" name="due" value="${esc(d.due || '')}"></label>
  <p class="mute" style="margin:0;font-size:14px">Sem data prevista, fica como "sem data" até você marcar o pagamento.</p>`,
    fd => {
      const a = money(fd.amount);
      if (!(a > 0)) {
        flash('Informe o valor');
        return false;
      }
      put('debts', {
        ...d,
        id: d.id || uid(),
        dir: fd.ddir || 'in',
        person: fd.person.trim(),
        amount: a,
        date: fd.date || C.T,
        desc: fd.desc.trim(),
        due: fd.due || '',
        pays: d.pays || [],
      });
    },
  );
}
function payDebt(d) {
  const rem = dRem(d),
    inn = d.dir === 'in';
  modal(
    inn ? 'Recebi de ' + d.person : 'Paguei a ' + d.person,
    `<p class="mute" style="margin:0">Em aberto: <b>${R(rem)}</b>. Pode ser um valor parcial.</p>
  <div class="two"><label>Valor (R$)<input name="amount" inputmode="decimal" required value="${esc(mv(rem))}"></label><label>Data<input type="date" name="date" value="${C.T}"></label></div>
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="mov" checked style="width:24px;min-height:24px"> ${inn ? 'Lançar como receita no saldo' : 'Lançar como gasto no saldo'}</label>
  ${accSel('acc', defAcc())}`,
    fd => {
      const a = money(fd.amount);
      if (!(a > 0)) return false;
      const tid = fd.mov ? uid() : '';
      put('debts', { ...d, pays: [...(d.pays || []), { d: fd.date || C.T, v: a, tx: tid }] });
      if (fd.mov)
        put('tx', {
          id: tid,
          kind: inn ? 'in' : 'out',
          amount: a,
          date: fd.date || C.T,
          desc: (inn ? 'Recebido de ' : 'Pago a ') + d.person + (d.desc ? ' · ' + d.desc : ''),
          cat: inn ? 'Reembolso' : 'Outros',
          pay: 'pix',
          cardId: '',
          inst: 1,
          debtId: d.id,
          acc: fd.acc,
          at: Date.now(),
        });
      flash(a >= rem - 0.005 ? (inn ? 'Tudo recebido!' : 'Dívida quitada!') : 'Pagamento parcial registrado');
    },
    inn ? 'Registrar recebimento' : 'Registrar pagamento',
  );
}
function debtItem(d) {
  const rem = dRem(d),
    paid = d.amount - rem,
    inn = d.dir === 'in',
    late = d.due && d.due < C.T && rem > 0;
  return `<li class="item"><span><b>${esc(d.person)}</b>${d.desc ? ' · ' + esc(d.desc) : ''}<br><small>desde ${fDate(d.date)} · ${d.due ? (late ? `<span class="neg">atrasado desde ${fDate(d.due)}</span>` : 'previsto para ' + fDate(d.due)) : 'sem data prevista'}${paid > 0.005 && rem > 0 ? ` · ${inn ? 'recebido' : 'pago'} ${R(paid)} de ${R(d.amount)}` : ''}</small>
  ${paid > 0.005 && rem > 0 ? `<span class="prog" style="display:block;height:6px;margin-top:6px"><i style="width:${(paid / d.amount) * 100}%"></i></span>` : ''}</span><b class="${inn ? 'pos' : 'neg'}">${R(rem || d.amount)}</b>
  <span class="acts">${rem > 0 ? `<button class="sm" data-a="paydebt" data-id="${esc(d.id)}">${inn ? 'Recebi' : 'Paguei'}</button>` : ''}<button class="sm ghost" data-a="eddebt" data-id="${esc(d.id)}">Editar</button><button class="sm ghost" data-a="deldebt" data-id="${esc(d.id)}">Excluir</button></span></li>`;
}
function vDividas() {
  const open = S.debts.filter(d => dRem(d) > 0.005),
    done = S.debts.filter(d => dRem(d) <= 0.005);
  const srt = l =>
    l.sort((a, b) =>
      (a.due || '9999') < (b.due || '9999')
        ? -1
        : (a.due || '9999') > (b.due || '9999')
          ? 1
          : a.date < b.date
            ? -1
            : 1,
    );
  const mi = srt(open.filter(d => d.dir === 'in')),
    mo = srt(open.filter(d => d.dir === 'out'));
  const ti = mi.reduce((a, d) => a + dRem(d), 0),
    to = mo.reduce((a, d) => a + dRem(d), 0),
    net = ti - to;
  const col = (t, l, dir, empty) =>
    `<div><div class="row" style="justify-content:space-between"><b>${t}</b><button class="sm" data-a="adddebt" data-p="${dir}">+ Adicionar</button></div>${l.length ? `<ul class="list">${l.map(debtItem).join('')}</ul>` : `<p class="mute">${empty}</p>`}</div>`;
  return `<div class="sum"><div>Te devem<b class="pos">${R(ti)}</b></div><div>Você deve<b class="${to ? 'neg' : ''}">${R(to)}</b></div><div class="${net < 0 ? 'bad' : 'hl'}">Saldo entre vocês<b>${R(net)}</b></div></div>
  <div class="grid">${col('Me devem', mi, 'in', 'Ninguém te deve nada registrado.')}${col('Eu devo', mo, 'out', 'Nenhuma dívida registrada.')}</div>
  ${done.length ? `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Acertadas (${done.length})</summary><ul class="list">${done.map(debtItem).join('')}</ul></details>` : ''}
  <p class="mute" style="font-size:14px;margin-bottom:0">Valores a receber não entram na previsão do saldo até você marcar que recebeu. Com data prevista, aparecem em "Próximos 10 dias" na aba Hoje.</p>`;
  return `<section><div class="wrap"><h2>Dívidas</h2>
  <div class="sum"><div>Te devem<b class="pos">${R(ti)}</b></div><div>Você deve<b class="${to ? 'neg' : ''}">${R(to)}</b></div><div class="${net < 0 ? 'bad' : 'hl'}">Saldo entre vocês<b>${R(net)}</b></div></div>
  <div class="grid">${col('Me devem', mi, 'in', 'Ninguém te deve nada registrado.')}${col('Eu devo', mo, 'out', 'Nenhuma dívida registrada.')}</div>
  ${done.length ? `<details class="card" style="margin-top:16px"><summary style="cursor:pointer;font-weight:600">Acertadas (${done.length})</summary><ul class="list">${done.map(debtItem).join('')}</ul></details>` : ''}
  <p class="mute" style="font-size:14px">Valores a receber não entram na previsão do saldo até você marcar que recebeu. Quando tiver data prevista, aparecem em "Próximos 10 dias" na aba Hoje.</p></div></section>`;
}
