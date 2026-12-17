/* Prumo — sw.js (service worker)
   Guarda os arquivos do app no aparelho para ele abrir rápido e funcionar sem internet.
   Sempre que mudar algum arquivo do app, aumente o número da VERSAO abaixo:
   assim os aparelhos baixam a versão nova. */

const VERSAO = 'v8';
const CACHE = 'prumo-' + VERSAO;
const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/estilo.css',
  'js/vendor/supabase.js',
  'js/cripto.js',
  'js/nuvem.js',
  'js/utilitarios.js',
  'js/icones.js',
  'js/armazenamento.js',
  'js/calculos.js',
  'js/formularios.js',
  'js/telas.js',
  'js/caixinhas.js',
  'js/dividas.js',
  'js/busca-e-graficos.js',
  'js/importar-ofx.js',
  'js/revisao.js',
  'js/tema.js',
  'js/resumo.js',
  'js/simulador.js',
  'js/app.js',
  'icones/icone-192.png',
  'icones/icone-512.png',
];

// Na instalação, baixa todos os arquivos do app.
self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(ARQUIVOS))
      .then(() => self.skipWaiting()),
  );
});

// Ao ativar, apaga versões antigas.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks =>
        Promise.all(ks.filter(k => k.startsWith('prumo-') && k !== CACHE).map(k => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

// Busca primeiro na internet (para pegar atualizações) e usa a cópia guardada se estiver sem conexão.
self.addEventListener('fetch', e => {
  // Só cuida dos arquivos do próprio site; login e dados (Supabase) vão direto para a internet.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r.ok && new URL(e.request.url).origin === location.origin) {
          const copia = r.clone();
          caches.open(CACHE).then(c => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))),
  );
});
