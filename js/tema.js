/* Prumo — tema.js
   Modo claro e escuro. */

/* ---------- tema e instalação ---------- */
const TK = 'prumo-tema';
const prefT = () => {
  let t = S.cfg.theme;
  if (!t)
    try {
      t = localStorage.getItem(TK);
    } catch (e) {}
  return t === 'light' || t === 'dark' ? t : 'auto';
};
const effT = () => {
  const t = prefT();
  if (t !== 'auto') return t;
  const v = document.documentElement.getAttribute('data-theme');
  if (v === 'dark' || v === 'light') return v;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};
function applyTheme() {
  const r = document.documentElement,
    e = effT();
  if (r.getAttribute('data-mode') !== e) r.setAttribute('data-mode', e);
  r.style.colorScheme = e;
  const b = $('#themeBtn');
  if (b) {
    b.innerHTML =
      e === 'dark' ? ic('sol') + '<span>Modo claro</span>' : ic('lua') + '<span>Modo escuro</span>';
    b.setAttribute('aria-pressed', String(e === 'dark'));
  }
}
try {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
} catch (e) {}
new MutationObserver(() => {
  if (prefT() === 'auto') applyTheme();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
