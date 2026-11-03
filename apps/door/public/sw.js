// The door app's service worker. It caches the app itself, never the API, so tickets and scans
// only ever live in the app's encrypted IndexedDB. See doc 07.
const VERSION = 'door-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== VERSION).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Built files never change under the same name, so the cached copy is always right.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();

            void caches.open(VERSION).then((cache) => cache.put(request, copy));

            return response;
          }),
      ),
    );
    return;
  }

  // Pages and everything else: the network first, so updates arrive, then the cache with no signal.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();

          void caches.open(VERSION).then((cache) => cache.put(request, copy));
        }

        return response;
      })
      .catch(() =>
        caches
          .match(request)
          .then((cached) => cached ?? (request.mode === 'navigate' ? caches.match('/') : undefined))
          .then((cached) => cached ?? Response.error()),
      ),
  );
});
