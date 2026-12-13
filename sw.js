// Restrict both cache cleanup and routing to this application's own deployment path.
const base = new URL(self.registration.scope);
const prefix = 'coffee-journal:' + base.pathname + ':';
const cacheName = prefix + 'd7e79e2a2212812d';
const home = new URL('index.html', base).href;
const assets = ['index.html', 'manifest.webmanifest', 'icons/icon-192.png',
  'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/maskable-512.png',
  'icons/icon.svg'].map(file => new URL(file, base).href);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== base.origin) return;
  url.search = '';
  url.hash = '';
  const target = url.href === base.href ? home : url.href;
  if (!assets.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(target);
    if (request.mode !== 'navigate' && saved) return saved;
    try {
      const response = await fetch(request, {cache:'no-cache'});
      if (response.ok && !response.redirected) return response;
      return saved || response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
