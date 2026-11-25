// ResqLink India — Service Worker v17
// Offline-first strategy: Cache → Network → Fallback
const CACHE_NAME = 'resqindia-v17';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './logo.svg',
  './offline.html'
];

// CDN assets cached with best-effort (opaque responses via no-cors)
const CDN_ASSETS = [
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&display=swap',
  'https://unpkg.com/lucide@latest'
];

// Hostnames to NEVER intercept (let pass through to network)
const BYPASS_HOSTS = [
  'maps.google.com',
  'www.google.com'
];

// ── Install: Pre-cache all critical assets ──────────────────────────────────
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache core local assets (must succeed for install to complete)
      await cache.addAll(CORE_ASSETS);

      // Cache CDN assets best-effort — opaque responses are fine for offline fallback
      await Promise.allSettled(
        CDN_ASSETS.map(url =>
          fetch(url, { mode: 'no-cors' })
            .then(res => {
              // Accept opaque responses from CDNs (status 0 = no-cors success)
              if (res) cache.put(url, res);
            })
            .catch(() => { /* CDN offline during install — will cache on first online load */ })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: Delete stale old caches ──────────────────────────────────────
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: Stale-while-revalidate for app assets, passthrough for APIs ───────
self.addEventListener('fetch', (e) => {
  // Only handle GET requests
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Bypass: pass API/external calls directly to network (no caching interference)
  if (url.pathname.startsWith('/api/') || BYPASS_HOSTS.includes(url.hostname)) return;

  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      // ── Cache HIT: serve immediately, revalidate in background ──
      if (cachedResponse) {
        fetch(e.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then(cache => cache.put(e.request, networkResponse));
            }
          })
          .catch(() => { /* Offline — stale cache serves fine */ });
        return cachedResponse;
      }

      // ── Cache MISS: fetch from network, cache on success ──
      return fetch(e.request)
        .then((networkResponse) => {
          // Cache valid same-origin or opaque CDN responses
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // ── Fully offline and not cached — serve offline fallback page ──
          if (e.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./offline.html');
          }
          // For other asset misses (icons, fonts), return empty response
          return new Response('', { status: 408, statusText: 'Offline' });
        });
    })
  );
});
