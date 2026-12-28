/**
 * OmniBoard Service Worker (sw.js)
 * Offline-first precaching and stale-while-revalidate caching for CDN & local ES6 modules.
 */

const CACHE_NAME = 'omniboard-cache-v1.1.81-calc';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/depth.css',
  './css/physics-studio.css?v=1.0.7',
  './js/main.js?v=3.2.41',
  './js/features/scientific-calculator.js?v=3.1.50',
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
  './js/features/physics-studio.js?v=1.0.38',
  './js/physics/lab-registry.js?v=1.0.38',
  './js/physics/physics-engine.js?v=1.0.38',
  './js/physics/core/vec2.js?v=1.0.37',
  './js/physics/core/integrators.js?v=1.0.37',
  './js/physics/core/recorder.js?v=1.0.37',
  './js/physics/core/base-simulation.js?v=1.0.37',
  './js/physics/renderers/scene-renderer.js?v=1.0.37',
  './js/physics/ui/physics-ui.js?v=1.0.38',
  './js/physics/presets/index.js?v=1.0.37',
  './js/physics/presets/waves.js?v=1.0.37',
  './js/physics/presets/charged.js?v=1.0.37',
  './js/physics/presets/push-pull.js?v=1.0.37',
  './js/physics/presets/electric-fields.js?v=1.0.37',
  './js/physics/presets/gas-particles.js?v=1.0.37',
  './js/physics/presets/thermodynamics.js?v=1.0.37',
  './js/physics/presets/circuits.js?v=1.0.37',
  './js/physics/presets/magnetic-effects.js?v=1.0.37',
  './js/physics/presets/sound-echo.js?v=1.0.37',
  './js/physics/presets/nuclear-radiation.js?v=1.0.37',
  './js/physics/presets/semiconductor.js?v=1.0.37',
  './js/physics/presets/pulley-systems.js?v=1.0.37',
  './js/physics/presets/pascal-hydraulics.js?v=1.0.37',
  './js/physics/presets/buoyancy.js?v=1.0.37',
  './js/physics/presets/geometric-optics.js?v=1.0.37',
  './js/physics/presets/young-double-slit.js?v=1.0.37',
  './js/physics/presets/total-internal-reflection.js?v=1.0.37',
  './js/physics/presets/rolling-bodies.js?v=1.0.37',
  './js/physics/presets/lever.js?v=1.0.37',
  './js/physics/presets/conical-pendulum.js?v=1.0.37',
  './js/physics/presets/banked-curve.js?v=1.0.37',
  './js/physics/presets/standing-waves.js?v=1.0.37',
  './js/physics/presets/doppler.js?v=1.0.37',
  './js/physics/presets/rc-circuit.js?v=1.0.37',
  './js/physics/presets/induction.js?v=1.0.37',
  './js/physics/presets/photoelectric.js?v=1.0.37',
  './js/physics/presets/prism.js?v=1.0.37',
  './js/physics/presets/kepler.js?v=1.0.37',
  './js/physics/presets/venturi.js?v=1.0.37',
  './js/physics/presets/radioactive-decay.js?v=1.0.37',
  './js/physics/v2/sim-host.js?v=1.0.36',
  './js/physics/v2/sim-runtime.js?v=1.0.36',
  './js/physics/v2/sims/index.js?v=1.0.36',
  './js/physics/v2/sims/projectile.js?v=1.0.36',
  './js/physics/v2/sims/free-fall.js?v=1.0.36',
  './js/physics/v2/sims/linear-motion.js?v=1.0.36',
  './js/physics/v2/sims/river-crossing.js?v=1.0.36',
  './js/physics/v2/sims/incline.js?v=1.0.36',
  './js/physics/v2/sims/atwood.js?v=1.0.36',
  './js/physics/v2/sims/collisions.js?v=1.0.36',
  './js/physics/v2/sims/circular.js?v=1.0.36',
  './js/physics/v2/sims/shm.js?v=1.0.36',
  './vendor/matter.min.js',
  './vendor/fabric.min.js?v=5.3.0',
  './vendor/dexie.min.js?v=3.2.4'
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