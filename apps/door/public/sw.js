// The door app's service worker. It caches the app's own pages and built files, and never the
// API: tickets, scans and the session live only in the app's encrypted IndexedDB (doc 07).
//
// The API is reached through this app's own `/v1` proxy, so it is same-origin and has to be
// excluded by path. A cached API answer would put attendee names in plain Cache Storage, and
// with no signal it would be replayed as if the server had just said it, which is how a phone
// would keep working past the 12-hour offline limit.
//
// Raise VERSION whenever what may be cached changes: `activate` deletes every other cache.
const VERSION = 'door-v2';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
const API_PREFIX = '/v1/';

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

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith(API_PREFIX)
  ) {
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
