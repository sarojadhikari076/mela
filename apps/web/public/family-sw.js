// The family's pages' service worker (doc 22, P2d; decision 952), so the gift table opens at a
// hall with no signal. It is registered only by the gift table, and only for the family's own
// pages (`/<language>/f/`), so the rest of the storefront never runs through it.
//
// It caches the pages' own HTML and built files, and **never the API**: the family's booking, its
// money and its gifts live only in the API's answers and, for the table's unsent gifts, in the
// table's sealed IndexedDB vault. The API is reached through this site's own `/v1` proxy, so it is
// same-origin and is excluded by path, as the door app's worker excludes it.
//
// Each build has a cache of its own, named from the address the page registers this worker at,
// and `activate` deletes every other `family-` cache, so an old build's files never pile up.
const PARAMS = new URL(self.location.href).searchParams;
const BUILD = PARAMS.get('build') ?? 'unnamed';
const PAGE = PARAMS.get('page') ?? '';
const CACHE = `family-${BUILD}`;
const API_PREFIX = '/v1/';
const BUILT_PREFIX = '/_next/static/';
/** How long a page waits for the network before the cache answers (decision 1063). */
const NETWORK_WAIT_MS = 3000;
const BUILT_FILE = /\/_next\/static\/[^"'\s\\)]+/g;

/**
 * The gift table's page and the built files it loads, so it opens with no signal from the first
 * visit. A file that won't fetch is skipped rather than failing the whole install.
 */
async function precache() {
  if (!PAGE.startsWith('/')) {
    return;
  }

  const cache = await caches.open(CACHE);

  await cache.add(PAGE);

  const page = await cache.match(PAGE);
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
        Promise.all(
          names
            .filter((name) => name.startsWith('family-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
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

  // Pages: the network first, so updates arrive, then the cache with no signal. A weak signal at
  // a gate answers late rather than not at all, so the network gets three seconds before the
  // cache answers, and still refreshes the cache when it does come (decision 1063).
  const network = fetch(request).then((response) => {
    if (response.ok && request.mode === 'navigate') {
      const copy = response.clone();

      void caches.open(CACHE).then((cache) => cache.put(request, copy));
    }

    return response;
  });

  event.respondWith(
    Promise.race([
      network,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('slow')), NETWORK_WAIT_MS);
      }),
    ]).catch(async () => {
      const cached = await caches.match(request);

      if (cached) {
        event.waitUntil(network.catch(() => undefined));

        return cached;
      }

      return network.catch(() => Response.error());
    }),
  );
});
