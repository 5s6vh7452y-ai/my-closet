'use strict';

const home = new URL(self.registration.scope);
const CACHE_PREFIX = 'my-closet-shell:' + home.pathname + ':';
const CACHE = CACHE_PREFIX + 'v4';
const indexPath = new URL('index.html', home).pathname;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(home, {
      cache: 'reload',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html') ||
        !(await response.clone().text()).includes('name="my-closet-app"')) {
      throw new Error('Invalid My Closet page');
    }
    const cache = await caches.open(CACHE);
    await cache.put(home, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;

  const url = new URL(request.url);
  if (url.origin !== home.origin || (url.pathname !== home.pathname && url.pathname !== indexPath)) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request, { signal: AbortSignal.timeout(5000) });
      if (response.status < 500) return response;
      const cache = await caches.open(CACHE);
      return await cache.match(home) || response;
    } catch {
      const cache = await caches.open(CACHE);
      return await cache.match(home) || Response.error();
    }
  })());
});
