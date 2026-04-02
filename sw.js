const CACHE_NAME = 'hong-kong-2026-shell-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './scripts/app.js',
  './scripts/config.js',
  './scripts/utils.js',
  './data/hong-kong-2026.js',
  './services/storage.js',
  './services/rates.js',
  './services/map.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);
  const isSameOrigin = requestUrl.origin === self.location.origin;

  if (!isSameOrigin) return;
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        const isAppShellAsset =
          APP_SHELL.includes(requestUrl.pathname) ||
          requestUrl.pathname === '/' ||
          requestUrl.pathname.endsWith('.html') ||
          requestUrl.pathname.endsWith('.js') ||
          requestUrl.pathname.endsWith('.css') ||
          requestUrl.pathname.endsWith('.svg') ||
          requestUrl.pathname.endsWith('.webmanifest');

        if (!isAppShellAsset) return networkResponse;

        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        return networkResponse;
      });
    })
  );
});
