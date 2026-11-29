// AEGIS — Service Worker v31
// App-shell & font caching with offline fallback and strict API/Auth bypass
const CACHE_NAME = 'aegis-v31';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './idb-store.js',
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

const GOOGLE_FONTS_CSS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&display=swap';

const CDN_ASSETS = [
  GOOGLE_FONTS_CSS,
  'https://unpkg.com/lucide@latest'
];

const BYPASS_HOSTS = [
  'maps.google.com',
  'www.google.com',
  'challenges.cloudflare.com'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      // Pre-cache Google Fonts CSS + woff2 font files and Lucide icons cleanly
      await Promise.allSettled(
        CDN_ASSETS.map(async (url) => {
          try {
            const res = await fetch(url);
            if (res && (res.ok || res.type === 'opaque')) {
              await cache.put(url, res.clone());
              if (url === GOOGLE_FONTS_CSS && res.ok) {
                const cssText = await res.text();
                const fontUrls = [...cssText.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)]
                  .map((m) => m[1]);
                await Promise.allSettled(
                  fontUrls.map((fontUrl) =>
                    fetch(fontUrl)
                      .then((fontRes) => {
                        if (fontRes && (fontRes.ok || fontRes.type === 'opaque')) {
                          return cache.put(fontUrl, fontRes);
                        }
                      })
                      .catch(() => {})
                  )
                );
              }
              return;
            }
          } catch {
            // Fallback to no-cors if cross-origin headers reject CORS fetch
          }
          await fetch(url, { mode: 'no-cors' })
            .then((res) => { if (res) return cache.put(url, res); })
            .catch(() => {});
        })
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
