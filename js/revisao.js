/* Meu termômetro — revisao.js
   Revisão do mês anterior, com sugestão de gasto diário. */

/* ---------- revisão do mês ---------- */
function reviewCard(M, closable) {
  const s = monthSum(M);
  if (!(s.inn || s.out)) return '';
  const p = monthSum(addM(M, -1)),
    tgt = +S.cfg.savePct || 0,
    sp = C.spend[M] || {},
    prevs = [1, 2, 3].map(i => C.spend[addM(M, -i)]).filter(Boolean);
  const cats = Object.keys(sp)
    .map(c => {
      const avg = prevs.length ? prevs.reduce((a, m) => a + (m[c] || 0), 0) / prevs.length : 0;
      return { c, v: sp[c], avg };
    })
    .sort((a, b) => b.v - a.v);
  const up = cats.filter(x => x.avg > 0 && x.v - x.avg > 20).sort((a, b) => b.v - b.avg - (a.v - a.avg))[0];
  const saved = S.goals.reduce(
    (a, g) => a + (C.box[g.id] || []).filter(e => ym(e.d) === M).reduce((x, e) => x + e.v, 0),
    0,
  );
  const tips = [];
  if (s.pct != null)
    tips.push(
      s.pct >= tgt
        ? ['good', `Você economizou <b>${s.pct.toFixed(0)}%</b> da renda, acima da sua meta de ${tgt}%.`]
        : [
            'warn',
            `Você economizou <b>${s.pct.toFixed(0)}%</b> da renda; a meta é ${tgt}%. Faltaram ${R((s.inn * tgt) / 100 - s.econ)}.`,
          ],
    );
  if (s.pct != null && p.pct != null)
    tips.push([
      '',
      `Em relação a ${mName(addM(M, -1))}, a economia ${s.pct >= p.pct ? 'subiu' : 'caiu'} ${Math.abs(s.pct - p.pct).toFixed(0)} pontos (era ${p.pct.toFixed(0)}%).`,
    ]);
  if (up)
    tips.push([
      'warn',
      `<b>${esc(up.c)}</b> foi o gasto que mais passou da média: ${R(up.v)} contra ${R(up.avg)} nos meses anteriores.`,
    ]);
  if (saved > 0) tips.push(['good', `Você guardou <b>${R(saved)}</b> nas caixinhas.`]);
  const N = closable ? C.tM : addM(M, 1),
    n = monthSum(N),
    allowed = n.inn * (1 - tgt / 100) - (n.out - n.metas),
    perDay = allowed / dim(N);
  const sug =
    n.inn > 0
      ? perDay > 0
        ? `<div class="tip">Para ${mName(N)}: com as contas já previstas e a meta de ${tgt}%, sobram cerca de <b>${R(allowed)}</b> para o dia a dia, ou <b>${R(perDay)}/dia</b>.${closable ? ` <button class="sm" style="margin-top:8px" data-a="usedaily" data-v="${Math.floor(perDay * 100) / 100}">Usar como gasto diário máximo</button>` : ''}</div>`
        : `<div class="tip warn">Para ${mName(N)}: as contas previstas já passam do que dá para gastar mantendo ${tgt}% de economia. Vale rever fixos e assinaturas na aba Dicas.</div>`
      : '';
  return `<div class="card review"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Revisão de ${mName(M)}</h3>${closable ? '<button class="sm ghost" data-a="revclose">Fechar</button>' : ''}</div>
  <div class="sum" style="margin:14px 0"><div>Entradas<b class="pos">${R(s.inn)}</b></div><div>Saídas<b>${R(s.out)}</b></div><div class="${s.econ < 0 ? 'bad' : 'hl'}">Economia<b>${s.pct == null ? '—' : s.pct.toFixed(0) + '%'}</b></div></div>
  ${
    cats.length
      ? `<p style="margin:0 0 8px"><b>Onde mais foi dinheiro:</b> ${cats
          .slice(0, 3)
          .map(x => `${esc(x.c)} ${esc(R(x.v))}`)
          .join(' · ')}</p>`
      : ''
  }
  ${tips.map(([k, t]) => `<div class="tip ${k}">${t}</div>`).join('')}${sug}</div>`;
}
