// Recta service worker: cache ONLY the static app shell.
//
// Security invariant: authenticated/API traffic is never intercepted and
// never written to Cache Storage. The previous worker denylisted a few
// '/app/...' paths while the real API lives under '<scope>api/...' (or
// '/api/...' at the origin root), so authenticated GET responses fell
// through to the network-first branch and were cached on disk.
//
// Strategy is an allowlist instead:
//   - requests with an Authorization header: untouched (network only)
//   - API paths (scope-relative or origin-root): untouched
//   - cross-origin / non-GET: untouched
//   - same-origin static assets inside the SW scope: cache-first
//   - navigations inside the scope: network-first, shell fallback offline
//   - everything else: untouched (network only, never cached)
const CACHE_NAME = 'recta-v3';
const SCOPE_URL = new URL(self.registration.scope);
const SCOPE_PATH = SCOPE_URL.pathname.endsWith('/')
  ? SCOPE_URL.pathname
  : `${SCOPE_URL.pathname}/`;
const INDEX_URL = new URL('index.html', SCOPE_URL).href;
const STATIC_ASSET_RE = /\.(?:js|css|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|eot|webmanifest)$/i;

const isApiPath = (pathname) =>
  pathname === '/api' ||
  pathname.startsWith('/api/') ||
  pathname === `${SCOPE_PATH}api` ||
  pathname.startsWith(`${SCOPE_PATH}api/`);

const hasAuthorization = (request) => {
  try {
    return Boolean(request.headers && request.headers.get('authorization'));
  } catch {
    return true; // fail closed: treat unreadable headers as authenticated
  }
};

const isCacheableStaticAsset = (request, url) =>
  url.origin === self.location.origin &&
  url.pathname.startsWith(SCOPE_PATH) &&
  !isApiPath(url.pathname) &&
  STATIC_ASSET_RE.test(url.pathname) &&
  !hasAuthorization(request);

const isCacheableResponse = (response) =>
  response &&
  response.status === 200 &&
  response.type === 'basic' &&
  !response.headers.get('set-cookie');

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.add(INDEX_URL))
      .catch(() => undefined)
  );
  self.skipWaiting();
});

// Activate: drop every cache from older workers. This is what purges API
// responses cached by the previous denylist worker after an upgrade.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// The page clears Cache Storage itself on logout/401; this message lets it
// also ask the worker (e.g. from another tab) to drop everything.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept authenticated or API traffic: no respondWith means the
  // browser goes straight to the network and nothing is cached.
  if (hasAuthorization(request) || isApiPath(url.pathname)) return;
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && url.pathname.startsWith(SCOPE_PATH)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (
            isCacheableResponse(response) &&
            (response.headers.get('content-type') || '').includes('text/html')
          ) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(INDEX_URL, copy))
              .catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(INDEX_URL))
    );
    return;
  }

  if (isCacheableStaticAsset(request, url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (isCacheableResponse(response)) {
              const copy = response.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined);
            }
            return response;
          })
      )
    );
  }
  // Everything else: untouched, network only, never cached.
});
