/* Prumo — icones.js
   Ícones de contorno (desenhados para 24×24) usados nas abas, seções e botões. */

const ICO = {
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  cartao: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/>',
  porquinho:
    '<path d="M4.5 12a7 5.8 0 0 1 7-5.8h2.2a7 5.8 0 0 1 5.6 3.3h1.2v4h-1.4a6.4 6.4 0 0 1-2.1 2.4V19h-2.8v-1.4H10V19H7.2v-2.3A5.7 5.7 0 0 1 4.5 12z"/><path d="M4.5 11.5c-1 0-1.8-.7-1.8-1.6"/><path d="M10 6.4V4.8h3v1.4"/><circle cx="15.8" cy="10.6" r=".4" fill="currentColor"/>',
  lampada:
    '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.9 10.6c.6.6.9 1.3.9 2.1V16h6v-.3c0-.8.3-1.5.9-2.1A6 6 0 0 0 12 3z"/>',
  grafico: '<path d="M3.5 20.5h17M6.5 20.5v-6M11.5 20.5v-11M16.5 20.5v-8"/>',
  ajustes:
    '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  banco: '<path d="M3 9.5 12 4l9 5.5M5 10v7.5M9.7 10v7.5M14.3 10v7.5M19 10v7.5M3 20.5h18"/>',
  sacola: '<path d="M5 8h14l-1.2 12.5H6.2L5 8z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
  enviar: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 14.5v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  baixar: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 14.5v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  lista:
    '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r=".9"/><circle cx="4.8" cy="12" r=".9"/><circle cx="4.8" cy="17.5" r=".9"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  conferido: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.6 2.6 4.8-5.3"/>',
  linhas: '<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>',
  curva: '<path d="M3.5 16.5 8.5 11l4 3.5 8-8.5"/><path d="M3.5 20.5h17"/>',
  pizza: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12h8.5"/>',
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  camadas:
    '<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8 12 3.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
  bandeira: '<path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11"/>',
  alta: '<path d="m3.5 17 6-6 4 4 7-7"/><path d="M15 8h5.5v5.5"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  carteira:
    '<path d="M19.5 8.5V6.5a2 2 0 0 0-2-2h-12a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h14V8.5H5.5a2 2 0 0 1-2-2"/><circle cx="16" cy="14" r=".9" fill="currentColor"/>',
  etiqueta:
    '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.5 8.5-8.7 8.7-8.5-8.5z"/><circle cx="8" cy="8" r="1.3"/>',
  medidor: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 3.5-5.5"/>',
  alerta:
    '<path d="M12 3.5 21.5 20h-19L12 3.5z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".5" fill="currentColor"/>',
  repetir:
    '<path d="M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/>',
  moedas:
    '<ellipse cx="12" cy="6.5" rx="7.5" ry="2.8"/><path d="M4.5 6.5v5.2c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6.5M4.5 11.7v5.3c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-5.3"/>',
  setas: '<path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5M20 16H5M8.5 12.5 5 16l3.5 3.5"/>',
  escudo:
    '<path d="M12 3 19.5 6v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6L12 3z"/><path d="m9 12 2 2 4-4.5"/>',
  cofre: '<path d="M4 9.5h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9zM3 6h18v3.5H3z"/><path d="M10 13h4"/>',
};
/* ícone em SVG; o texto ao lado já diz o que é, então fica escondido para leitores de tela */
const ic = (n, cls = '') =>
  ICO[n]
    ? `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICO[n]}</svg>`
    : '';

/* ícone de cada seção recolhível, pelo id dela */
const SEC_IC = {
  'h-hoje': 'lista',
  'h-prox': 'relogio',
  'h-banco': 'conferido',
  'm-dias': 'linhas',
  'm-saldo': 'curva',
  'm-cat': 'pizza',
  'm-busca': 'busca',
  'p-contas': 'calendario',
  'p-sub': 'repetir',
  'p-in': 'moedas',
  'p-box': 'porquinho',
  'p-cartoes': 'cartao',
  'p-parc': 'camadas',
  'c-linha': 'bandeira',
  'c-eco': 'alta',
  'd-alert': 'alerta',
  'd-ass': 'repetir',
  'r-pat': 'moedas',
  'r-evo': 'curva',
  'r-ano': 'calendario',
  'r-div': 'setas',
  'a-conta': 'pessoa',
  'a-backup': 'baixar',
  'a-contas': 'carteira',
  'a-regras': 'ajustes',
  'a-cats': 'etiqueta',
  'a-lim': 'medidor',
};
/* ícone de cada tipo de caixinha */
const BOX_IC = { meta: 'bandeira', reserva: 'escudo', poupanca: 'porquinho', invest: 'alta' };

/* abas e botões fixos do topo */
(() => {
  const TAB_IC = {
    hoje: 'sol',
    mes: 'calendario',
    pagar: 'cartao',
    metas: 'porquinho',
    dicas: 'lampada',
    resumo: 'grafico',
  };
  document.querySelectorAll('#tabs a').forEach(a => {
    const n = TAB_IC[a.getAttribute('href').slice(1)];
    if (n) a.innerHTML = ic(n) + `<span>${a.textContent}</span>`;
  });
  const g = document.getElementById('gearBtn');
  if (g) g.innerHTML = ic('ajustes') + '<span>Ajustes</span>';
})();
