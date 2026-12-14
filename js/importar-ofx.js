/* Meu termômetro — importar-ofx.js
   Importação de extrato no formato OFX, com sugestão de categorias. */

/* ---------- importar OFX ---------- */
let ofx = null;
const GUESS = [
  [
    /netflix|spotify|prime video|amazon prime|disney|hbo|\bmax\b|youtube|deezer|globoplay|apple\.com|icloud|google (one|storage)|chatgpt|openai|claude|anthropic/i,
    'Assinaturas',
  ],
  [
    /uber|\b99\b|99app|99 ?pop|cabify|posto|shell|ipiranga|petrobras|combust|estaciona|sem parar|veloe|conectcar|metr[oô]|trensurb|onibus|ônibus|passagem/i,
    'Transporte',
  ],
  [/ifood|rappi|z[eé] delivery|delivery|aiqfome/i, 'Delivery'],
  [
    /shopee|shein|aliexpress|mercado ?livre|mercadolivre|magalu|magazine|americanas|amazon|renner|riachuelo|c&a|\bcea\b|zara|centauro|netshoes/i,
    'Compras',
  ],
  [
    /mercado|supermerc|carrefour|zaffari|atacad|assai|asun|nacional|hortifruti|padaria|a[çc]ougue|bistek|big\b/i,
    'Mercado',
  ],
  [
    /farm[aá]cia|drogaria|panvel|raia|drogasil|pague menos|hospital|cl[ií]nica|laborat|unimed|odonto/i,
    'Saúde',
  ],
  [
    /aluguel|condom[ií]nio|iptu|ceee|cemig|enel|light|copel|celesc|equatorial|energia|sabesp|corsan|dmae|vivo|claro|\btim\b|\boi\b|internet/i,
    'Moradia',
  ],
  [
    /cinema|ingresso|sympla|eventim|bar |restaurante|lanchonete|burger|pizza|steam|playstation|xbox|nintendo/i,
    'Lazer',
  ],
  [/escola|curso|faculdade|udemy|alura|livraria|livro/i, 'Educação'],
  [/sal[aá]rio|folha|proventos|pagto sal/i, 'Salário'],
];
function guessCat(desc, inn) {
  for (const [re, c] of GUESS)
    if (re.test(desc)) {
      if (inn) return c === 'Salário' ? 'Salário' : 'Outros';
      if (c !== 'Salário') return c;
    }
  return inn ? 'Outros' : 'Outros';
}
function parseOFX(txt) {
  const out = [],
    g = (b, tag) => {
      const r = new RegExp('<' + tag + '>([^<\\r\\n]*)', 'i').exec(b);
      return r ? r[1].trim() : '';
    };
  const blocks = txt.split(/<STMTTRN>/i).slice(1);
  for (const b0 of blocks) {
    const b = b0.split(/<\/STMTTRN>/i)[0];
    const dt = g(b, 'DTPOSTED'),
      amt = parseFloat(g(b, 'TRNAMT').replace(',', '.'));
    if (dt.length < 8 || !isFinite(amt) || !amt) continue;
    const desc = (g(b, 'MEMO') || g(b, 'NAME') || 'Lançamento importado')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
    out.push({
      date: dt.slice(0, 4) + '-' + dt.slice(4, 6) + '-' + dt.slice(6, 8),
      amt,
      desc,
      fit: g(b, 'FITID'),
    });
  }
  return out;
}
function importForm() {
  ofx = null;
  modal(
    'Importar extrato (OFX)',
    `<p class="mute" style="margin:0">No app ou site do banco, exporte o extrato ou a fatura no formato <b>OFX</b> e escolha o arquivo aqui. Você revisa tudo antes de importar.</p>
  <label>Arquivo OFX<input type="file" id="ofxFile" accept=".ofx,.OFX"></label>
  <label>Esses lançamentos são de<select name="dest" id="ofxDest">${optsV([...ACCS().map(a => ['acc:' + a.id, (ACCS().length > 1 ? 'Conta ' + a.name : 'Conta') + ' (Pix, débito, transferências)']), ...S.cards.map(c => [c.id, 'Fatura do cartão ' + c.name])], 'acc:' + defAcc())}</select></label>
  <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="ofxInv" style="width:24px;min-height:24px"> Inverter sinais (use se os gastos aparecerem como entradas)</label>
  <div id="ofxPrev"></div>`,
    fd => {
      if (!ofx || !ofx.length) {
        flash('Escolha um arquivo OFX');
        return false;
      }
      const dest = $('#ofxDest').value,
        card = S.cards.find(c => c.id === dest),
        inv = $('#ofxInv').checked,
        list = [];
      ofx.forEach((r, i) => {
        if (!fd['u' + i]) return;
        const a = inv ? -r.amt : r.amt,
          inn = a > 0;
        list.push({
          id: uid(),
          kind: card ? 'out' : inn ? 'in' : 'out',
          amount: Math.abs(a),
          date: r.date,
          desc: r.desc,
          cat: fd['c' + i] || 'Outros',
          pay: card ? 'cartao' : 'pix',
          cardId: card ? card.id : '',
          acc: card ? '' : dest.slice(4),
          inst: 1,
          fit: r.fit ? dest + ':' + r.fit : '',
          at: Date.now(),
        });
      });
      if (!list.length) {
        flash('Nenhum lançamento marcado');
        return false;
      }
      putMany('tx', list);
      flash(`${list.length} ${list.length > 1 ? 'lançamentos importados' : 'lançamento importado'}`);
    },
    'Importar',
  );
}
function ofxPreview() {
  const el = $('#ofxPrev');
  if (!el) return;
  if (!ofx) {
    el.innerHTML = '';
    return;
  }
  if (!ofx.length) {
    el.innerHTML = '<p class="neg">Não encontrei lançamentos nesse arquivo. Confira se é um OFX.</p>';
    return;
  }
  const dest = $('#ofxDest').value,
    card = S.cards.find(c => c.id === dest),
    inv = $('#ofxInv').checked;
  const seen = new Set(S.tx.map(t => t.fit).filter(Boolean));
  let nOn = 0;
  const rows = ofx
    .map((r, i) => {
      const a = inv ? -r.amt : r.amt,
        inn = a > 0,
        dup = r.fit && seen.has(dest + ':' + r.fit),
        fat = /pagamento (de )?fatura|pgto fatura|pag fatura|pagamento recebido|pagamento cart/i.test(r.desc);
      const on = !dup && !(card && inn) && !fat;
      if (on) nOn++;
      const cat = card && inn ? 'Outros' : guessCat(r.desc, inn && !card);
      return `<div class="orow${dup ? ' dup' : ''}"><input type="checkbox" name="u${i}" aria-label="Importar ${esc(r.desc)}"${on ? ' checked' : ''}${dup ? ' disabled' : ''}><span><b>${esc(r.desc)}</b><br><small class="mute">${fDate(r.date)}${dup ? ' · já importado' : card && inn ? ' · pagamento ou estorno' : fat ? ' · parece pagamento de fatura' : ''}</small></span>
    <span class="ov ${inn && !card ? 'pos' : ''}">${inn && !card ? '+' : '−'}${esc(R(Math.abs(a)))}</span><select name="c${i}" aria-label="Categoria">${opts(inn && !card ? CAT_IN : CAT_OUT, cat)}</select></div>`;
    })
    .join('');
  el.innerHTML = `<p style="margin:4px 0"><b>${ofx.length}</b> lançamentos encontrados · <b>${nOn}</b> marcados</p><p class="mute" style="font-size:13px;margin:0 0 8px">Pagamentos de fatura vêm desmarcados, porque o app já desconta as faturas no vencimento. Confira as categorias sugeridas.</p><div class="olist">${rows}</div>`;
}
function readOFX(file) {
  const rd = enc =>
    new Promise(res => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ''));
      fr.onerror = () => res('');
      fr.readAsText(file, enc);
    });
  rd('utf-8')
    .then(t => (t.includes('\uFFFD') ? rd('ISO-8859-1') : t))
    .then(t => {
      ofx = parseOFX(t);
      ofxPreview();
    });
}
