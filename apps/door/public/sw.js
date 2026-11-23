// The door app's service worker. It caches the app's own pages and built files, and never the
// API: tickets, scans and the session live only in the app's encrypted IndexedDB (doc 07).
//
// The API is reached through this app's own `/v1` proxy, so it is same-origin and has to be
// excluded by path. A cached API answer would put attendee names in plain Cache Storage, and
// with no signal it would be replayed as if the server had just said it, which is how a phone
// would keep working past the 12-hour offline limit.
//
// Each build has a cache of its own, named from the address `service-worker.tsx` registers this
// worker at. A new build is a new address, so the worker updates, and `activate` deletes every
// other cache: an old build's files never pile up.
const BUILD = new URL(self.location.href).searchParams.get('build') ?? 'unnamed';
const CACHE = `door-${BUILD}`;
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
const API_PREFIX = '/v1/';
const BUILT_PREFIX = '/_next/static/';
/** How long a page waits for the network before the cache answers (decision 1063). */
const NETWORK_WAIT_MS = 3000;
const BUILT_FILE = /\/_next\/static\/[^"'\s\\)]+/g;

/**
 * The shell, and the built files its page loads, so the app opens with no signal from the first
 * visit and not only after the worker has seen a reload. A file the page names that won't fetch
 * is skipped rather than failing the whole install.
 */
async function precache() {
  const cache = await caches.open(CACHE);

  await cache.addAll(SHELL);

  const page = await cache.match('/');
  const files = new Set(((await page?.text()) ?? '').match(BUILT_FILE) ?? []);

  await Promise.allSettled([...files].map((file) => cache.add(file)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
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
  if (url.pathname.startsWith(BUILT_PREFIX)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();

            void caches.open(CACHE).then((cache) => cache.put(request, copy));

            return response;
          }),
      ),
    );
    return;
  }

  // Pages and everything else: the network first, so updates arrive, then the cache with no signal.
  // A weak signal at a gate answers late rather than not at all, so the network gets three seconds
  // before the cache answers, and still refreshes the cache when it does come (decision 1063).
  const network = fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();

      void caches.open(CACHE).then((cache) => cache.put(request, copy));
    }

    return response;
  });
  const cached = () =>
    caches
      .match(request)
      .then((found) => found ?? (request.mode === 'navigate' ? caches.match('/') : undefined));

  event.respondWith(
    Promise.race([
      network,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('slow')), NETWORK_WAIT_MS);
      }),
    ]).catch(async () => {
      const found = await cached();

      if (found) {
        event.waitUntil(network.catch(() => undefined));

        return found;
      }

      // Nothing kept to show: the network's answer, however late, or the browser's error.
      return network.catch(() => Response.error());
    }),
  );
});
