/* Prumo — app.js
   Navegação entre as telas, cliques e inicialização do app. */

/* ---------- roteamento e eventos ---------- */
const VIEWS = {
  hoje: vHoje,
  mes: vMes,
  pagar: vFixos,
  metas: vMetas,
  dicas: vDicas,
  resumo: vResumo,
  ajustes: vAjustes,
};
const ALIAS = { cartoes: 'pagar', fixos: 'pagar', dividas: 'resumo' };
const route = () => {
  let h = location.hash.slice(1);
  h = ALIAS[h] || h;
  return VIEWS[h] ? h : 'hoje';
};
function render() {
  if (mode !== 'app') return;
  syncCats();
  C = compute();
  const r = route();
  document.querySelectorAll('#tabs a').forEach(a => {
    if (a.getAttribute('href') === '#' + r) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#gearBtn').toggleAttribute('aria-current', r === 'ajustes');
  applyTheme();
  $('#view').innerHTML = VIEWS[r]();
  if (r === 'mes') {
    drawChart();
    doSearch();
  }
}
window.addEventListener('hashchange', () => {
  render();
  scrollTo(0, 0);
});
const ro = new ResizeObserver(() => drawChart());
ro.observe(document.body);
document.addEventListener(
  'input',
  e => {
    const i = e.target;
    if (i.tagName !== 'INPUT' || i.inputMode !== 'decimal') return;
    const neg = i.value.includes('-'),
      d = i.value.replace(/\D/g, '').replace(/^0+/, '');
    i.value = d
      ? (neg ? '-' : '') +
        (+d / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : neg
        ? '-'
        : '';
    try {
      i.setSelectionRange(i.value.length, i.value.length);
    } catch (_) {}
  },
  true,
);
document.addEventListener('focusin', e => {
  const i = e.target;
  if (i.tagName === 'INPUT' && i.inputMode === 'decimal')
    setTimeout(() => {
      try {
        i.setSelectionRange(i.value.length, i.value.length);
      } catch (_) {}
    }, 0);
});
document.addEventListener(
  'toggle',
  e => {
    const d = e.target;
    if (!d.matches || !d.matches('details.sec')) return;
    SECS[d.dataset.sec] = d.open;
    try {
      localStorage.setItem(SK, JSON.stringify(SECS));
    } catch (_) {}
    if (d.open && d.dataset.sec === 'm-saldo') drawChart();
  },
  true,
);
$('#fab').onclick = () => C && txForm();
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'goalSel') {
    goalSel = e.target.value;
    render();
  }
  if (id === 'ofxFile' && e.target.files[0]) readOFX(e.target.files[0]);
  if (id === 'ofxDest' || id === 'ofxInv') ofxPreview();
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id && id.startsWith('s_')) {
    srch[id.slice(2)] = e.target.value;
    doSearch();
  }
});
$('#themeBtn').onclick = () => {
  const t = effT() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(TK, t);
  } catch (e) {}
  S.cfg.theme = t;
  applyTheme();
  setCfg({ theme: t });
};
applyTheme();
document.addEventListener('submit', e => {
  if (e.target.id === 'rules') {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setCfg({ dailyMax: money(f.dailyMax), savePct: +f.savePct || 0, projDaily: !!f.projDaily });
    flash('Regras salvas');
  }
  if (e.target.id === 'catsForm') {
    e.preventDefault();
    saveCats(e.target);
  }
  if (e.target.id === 'budgets') {
    e.preventDefault();
    const f = new FormData(e.target),
      b = {};
    for (const [k, v] of f) if (money(v) > 0) b[k] = money(v);
    setCfg({ budgets: b });
    flash('Limites salvos');
  }
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || !C) return;
  const a = el.dataset.a,
    id = el.dataset.id;
  if (el.tagName === 'A') e.preventDefault();
  const f = k => S[k].find(x => x.id === id);
  const ends = r => {
    const d = dayOf(C.tM, r.day);
    return d <= C.T ? C.tM : addM(C.tM, -1);
  };
  (
    ({
      add: () => txForm(),
      bank: () => bankForm(el.dataset.acc),
      edtx: () => txForm(f('tx')),
      deltx: () => del('tx', id),
      mprev: () => {
        mView = addM(mView, -1);
        render();
      },
      mnext: () => {
        mView = addM(mView, 1);
        render();
      },
      mnow: () => {
        mView = C.tM;
        render();
      },
      addcard: () => cardForm(),
      adjcard: () => adjForm(f('cards')),
      edcard: () => cardForm(f('cards')),
      delcard: () => del('cards', id),
      addrec: () =>
        recForm(
          null,
          el.dataset.p === 'in'
            ? { kind: 'in', cat: 'Salário', day: 5 }
            : el.dataset.p === 'sub'
              ? {
                  sub: true,
                  cat: 'Assinaturas',
                  pay: S.cards.length ? 'cartao' : 'pix',
                  cardId: S.cards[0]?.id,
                }
              : {},
        ),
      edrec: () => {
        const r = f('rec');
        r.boxId ? boxRecForm(r) : recForm(r);
      },
      delrec: () => del('rec', id),
      cancel: () => {
        const r = f('rec');
        const prev = { ...r };
        put('rec', { ...r, end: ends(r), planned: false });
        flash(r.desc + ' cancelado na previsão', () => put('rec', prev));
      },
      reactivate: () => {
        const r = { ...f('rec') };
        r.end = null;
        r.planned = false;
        put('rec', r);
      },
      addbox: () => boxForm(),
      addres: () => boxForm(null, 'reserva'),
      edbox: () => boxForm(f('goals')),
      delbox: () => del('goals', id),
      bsave: () => moveForm(f('goals'), false),
      btake: () => moveForm(f('goals'), true),
      adddebt: () => debtForm(null, el.dataset.p),
      eddebt: () => debtForm(f('debts')),
      deldebt: () => del('debts', id),
      paydebt: () => payDebt(f('debts')),
      import: importForm,
      more: () => {
        MORE[id] = !MORE[id];
        render();
      },
      alldays: () => {
        allDays = !allDays;
        render();
      },
      onbhide: () => setCfg({ onbHide: true }),
      sim: simForm,
      yprev: () => {
        yView = String(+(yView || C.tM.slice(0, 4)) - 1);
        render();
      },
      ynext: () => {
        yView = String(+(yView || C.tM.slice(0, 4)) + 1);
        render();
      },
      addacc: () => accForm(),
      edacc: () => accForm(f('accounts')),
      delacc: () => {
        closeModal();
        del('accounts', id);
      },
      catadd: () => {
        const l = el.parentElement.querySelector('.catl');
        l.insertAdjacentHTML(
          'beforeend',
          catRow(el.dataset.k, { n: '', c: PAL[l.children.length % PAL.length] }),
        );
        l.lastElementChild.querySelector('input:not([type=color])').focus();
      },
      catdel: () => el.closest('.catr').remove(),
      revclose: () => setCfg({ reviewSeen: addM(C.tM, -1) }),
      usedaily: () => {
        setCfg({ dailyMax: +el.dataset.v });
        flash('Gasto diário máximo atualizado');
      },
      exportar: exportar,
      importar: () => $('#impFile').click(),
      fazerbackup: () => {
        exportar();
      },
      syncagora: syncAgora,
      trocarsenha: trocarSenhaDados,
      novocodigo: novoCodigoRecuperacao,
      sair: sairDaConta,
      apagarconta: apagarConta,
    })[a] || (() => {})
  )();
});
init();

/* ---------- backup (importar arquivo) ---------- */
document.addEventListener('change', e => {
  if (e.target.id === 'impFile' && e.target.files[0]) {
    importar(e.target.files[0]);
    e.target.value = '';
  }
});

/* ---------- instalar como app (PWA) ---------- */
// No Chrome/Android, o navegador avisa quando o site pode ser instalado.
let pedidoInstalar = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  pedidoInstalar = e;
  const b = $('#instBtn');
  b.hidden = false;
  b.onclick = async () => {
    b.hidden = true;
    pedidoInstalar.prompt();
    try {
      await pedidoInstalar.userChoice;
    } catch (_) {}
    pedidoInstalar = null;
  };
});
window.addEventListener('appinstalled', () => {
  $('#instBtn').hidden = true;
});
if ('serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.register('sw.js').catch(() => {});
