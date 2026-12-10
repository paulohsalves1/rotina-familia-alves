const CACHE_NAME = 'familia-alves-pwa-v2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Remove caches de versões antigas e assume o controle das abas abertas
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const sameOrigin = new URL(req.url).origin === self.location.origin;

  // Arquivos do próprio app (index.html, js, css): sempre busca a versão mais nova na rede,
  // ignorando o cache HTTP do navegador/WebView. Só usa cache se estiver sem internet.
  if (req.method === 'GET' && sameOrigin) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-store' })).catch(() => caches.match(req))
    );
    return;
  }

  // Demais requisições (Firebase, CDNs etc.): comportamento anterior
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});
