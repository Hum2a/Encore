/**
 * Recovery + safe shell worker.
 *
 * Previous encore-shell-v1 was cache-first for index.html forever. After deploys,
 * browsers kept stale HTML that pointed at deleted hashed /assets/*.js; Cloudflare
 * SPA fallback then returned text/html for those URLs → white screen MIME error.
 *
 * This worker:
 * - Purges every Cache Storage entry on activate (including encore-shell-v1)
 * - Serves navigations network-first (never long-lived HTML)
 * - Never returns HTML for script/style/worker/asset requests
 * - Rejects network responses that are HTML under /assets/* (SPA fallback poison)
 * - Falls back to a cached shell only for document navigations when offline
 */
const CACHE = 'encore-shell-v4';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.ico',
  '/favicon-32.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(
        clients.map((client) => {
          if ('navigate' in client) return client.navigate(client.url);
          return undefined;
        }),
      );
    })(),
  );
});

function isNavigationRequest(request) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

function isAssetOrModuleRequest(request, url) {
  if (url.pathname.startsWith('/assets/')) return true;
  const dest = request.destination;
  return dest === 'script' || dest === 'style' || dest === 'worker' || dest === 'audioworklet';
}

function assetUnavailable() {
  return new Response('Asset unavailable', {
    status: 404,
    statusText: 'Not Found',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Hashed build output and module scripts: network only. Never HTML fallback.
  if (isAssetOrModuleRequest(request, url)) {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(request);
          const ct = res.headers.get('content-type') || '';
          if (!res.ok || ct.includes('text/html')) {
            return assetUnavailable();
          }
          return res;
        } catch {
          return assetUnavailable();
        }
      })(),
    );
    return;
  }

  // HTML navigations: network-first, update shell cache, offline document fallback only.
  if (isNavigationRequest(request)) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            const cache = await caches.open(CACHE);
            void cache.put('/index.html', fresh.clone());
            void cache.put('/', fresh.clone());
          }
          return fresh;
        } catch {
          return (
            (await caches.match(request)) || (await caches.match('/index.html')) || Response.error()
          );
        }
      })(),
    );
    return;
  }

  // Other same-origin GETs (manifest, icons): stale-while-revalidate-ish.
  event.respondWith(
    caches.match(request).then(async (cached) => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) {
          const cache = await caches.open(CACHE);
          void cache.put(request, fresh.clone());
        }
        return fresh;
      } catch {
        return cached || Response.error();
      }
    }),
  );
});
