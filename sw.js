/**
 * OmniBoard Service Worker (sw.js)
 * Offline-first precaching and stale-while-revalidate caching for CDN & local ES6 modules.
 */

const CACHE_NAME = 'omniboard-cache-v3.2.0-camera';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/depth.css',
  './js/main.js',
  './js/core/state.js',
  './js/core/history.js',
  './js/canvas/board-manager.js',
  './js/canvas/grid-renderer.js',
  './js/canvas/custom-objects.js',
  './js/inking/ink-engine.js',
  './js/ui/toolbar.js',
  './js/ui/context-menu.js',
  './js/ui/minimap.js',
  './js/ui/debug-hud.js',
  'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/dexie/3.2.4/dexie.min.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) => {
          const isSameOrigin = url.startsWith('./') || url.startsWith('/');
          const req = isSameOrigin ? new Request(url, { cache: 'reload' }) : url;
          return cache.add(req).catch((err) => {
            console.warn('[OmniBoard SW] Precache skipped for:', url, err);
          });
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isSameOrigin = url.origin === self.location.origin;

  // Never route live camera traffic through the cache: the MJPEG response is an
  // endless stream, and frame publishing is a POST that must reach the server.
  if (
    url.pathname.startsWith('/live.') ||
    url.pathname === '/publish' ||
    url.pathname === '/camera-status'
  ) {
    return;
  }

  if (isSameOrigin) {
    // Network-first for local app modules/HTML/CSS so updates always take effect immediately when online.
    // `no-store` bypasses the browser's heuristic HTTP cache (important on plain static servers).
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cloned = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, cloned);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const validCached =
        cachedResponse &&
        !(cachedResponse.type === 'opaque' && event.request.mode !== 'no-cors')
          ? cachedResponse
          : null;

      const networkFetch = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cloned = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, cloned);
            });
          }
          return networkResponse;
        })
        .catch(() => validCached);

      return validCached || networkFetch;
    })
  );
});