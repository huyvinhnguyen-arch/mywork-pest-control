// Service Worker v19 - Rentokil Field (Offline App Shell + 363 QR Images)
const SHELL_CACHE = 'rentokil-shell-v19';
const QR_CACHE = 'rentokil-qr-images-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './qr_catalog.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(SHELL_ASSETS.map((u) => cache.add(u)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== QR_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 1. Ảnh QR trong thư mục /QR/ -> Ưu tiên bộ nhớ Offline (Cache First)
  if (url.origin === self.location.origin && /\/QR\//i.test(decodeURIComponent(url.pathname))) {
    event.respondWith(
      caches.open(QR_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const net = await fetch(req);
          if (net && net.ok) cache.put(req, net.clone());
          return net;
        } catch (e) {
          return new Response('Offline', { status: 503 });
        }
      })
    );
    return;
  }

  // 2. Tài nguyên app cùng tên miền (index.html, qr_catalog.json...) -> Network First, lỗi mạng dùng Cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((net) => {
          if (net && net.ok) {
            const copy = net.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return net;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
  }
});
