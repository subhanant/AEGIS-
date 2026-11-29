// AEGIS — Service Worker v27
// App-shell caching with strict network-only API & Auth bypass
const CACHE_NAME = 'aegis-v28';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './app-config.js',
  './manifest.json',
  './logo.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './offline.html'
];

const CDN_ASSETS = [
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&display=swap',
  'https://unpkg.com/lucide@latest'
];

const BYPASS_HOSTS = [
  'maps.google.com',
  'www.google.com'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(
        CDN_ASSETS.map((url) =>
          fetch(url, { mode: 'no-cors' })
            .then((res) => { if (res) cache.put(url, res); })
            .catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  // Never cache mutating requests (login, signup, logout, SOS alerts)
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);
  // Never cache any API or authentication endpoints
  if (url.pathname.includes('/api/') || BYPASS_HOSTS.includes(url.hostname)) {
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(e.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(e.request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(e.request)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          if (e.request.headers.get('accept')?.includes('text/html') || e.request.mode === 'navigate') {
            return caches.match('./offline.html');
          }
          return new Response('', { status: 408, statusText: 'Offline' });
        });
    })
  );
});
