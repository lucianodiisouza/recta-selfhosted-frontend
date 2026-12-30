// Service-worker security tests (node scripts/test-service-worker.mjs).
// Loads public/sw.js in a vm with mocked SW globals and asserts the
// allowlist invariant: authenticated/API requests are never intercepted
// (no respondWith) and never cached; only scope static assets and the
// navigation shell are cached.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ORIGIN = 'https://host.example';
const SCOPE = `${ORIGIN}/recta/`;

function loadWorker() {
  const listeners = {};
  const stores = new Map(); // cacheName -> Map(url -> response)
  const putCalls = [];
  const makeCache = (name) => ({
    add: async (url) => { stores.get(name).set(String(url), { status: 200 }); },
    put: async (req, res) => {
      const key = typeof req === 'string' ? req : req.url;
      putCalls.push(key);
      stores.get(name).set(key, res);
    },
    match: async (req) => stores.get(name).get(typeof req === 'string' ? req : req.url),
  });
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return makeCache(name);
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req) => {
      for (const store of stores.values()) {
        const hit = store.get(typeof req === 'string' ? req : req.url);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  const self = {
    registration: { scope: SCOPE },
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  const fetchMock = async (req) => ({
    status: 200,
    type: 'basic',
    headers: { get: (h) => (h === 'content-type' ? 'text/html' : null) },
    clone() { return this; },
    url: typeof req === 'string' ? req : req.url,
  });
  const sandbox = { self, caches, fetch: fetchMock, URL, console };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), sandbox);
  return { listeners, stores, putCalls };
}

const req = (url, opts = {}) => ({
  url,
  method: opts.method || 'GET',
  mode: opts.mode || 'cors',
  headers: { get: (h) => (h.toLowerCase() === 'authorization' ? opts.auth || null : null) },
});

async function fireFetch(listeners, request) {
  let responded = null;
  listeners.fetch({ request, respondWith: (p) => { responded = p; } });
  if (responded) await responded;
  // let background cache.put settle
  await new Promise((r) => setTimeout(r, 0));
  return responded !== null;
}

const { listeners, stores, putCalls } = loadWorker();

// Authenticated API under the subpath scope: never intercepted.
assert.equal(await fireFetch(listeners, req(`${SCOPE}api/transactions`, { auth: 'Bearer x' })), false);
// API without visible auth header (cookie/other): still never intercepted.
assert.equal(await fireFetch(listeners, req(`${SCOPE}api/accounts`)), false);
// Origin-root API (base mismatch case): never intercepted.
assert.equal(await fireFetch(listeners, req(`${ORIGIN}/api/transactions`)), false);
// Any authorized request, even asset-looking: never intercepted.
assert.equal(await fireFetch(listeners, req(`${SCOPE}assets/app.js`, { auth: 'Bearer x' })), false);
// Non-GET and cross-origin: untouched.
assert.equal(await fireFetch(listeners, req(`${SCOPE}assets/app.js`, { method: 'POST' })), false);
assert.equal(await fireFetch(listeners, req('https://other.example/assets/app.js')), false);
// Unknown same-origin JSON/extensionless: network only, not cached.
assert.equal(await fireFetch(listeners, req(`${SCOPE}data.json`)), false);
assert.equal(await fireFetch(listeners, req(`${SCOPE}users/me`)), false);
// Static asset inside scope: intercepted and cached.
assert.equal(await fireFetch(listeners, req(`${SCOPE}assets/app-abc.js`)), true);
assert.ok(putCalls.some((u) => u.endsWith('/recta/assets/app-abc.js')));
// Static-looking asset outside scope (another app on the origin): untouched.
assert.equal(await fireFetch(listeners, req(`${ORIGIN}/other/assets/app.js`)), false);
// Navigation inside scope: intercepted; only the shell URL is cached.
assert.equal(await fireFetch(listeners, req(`${SCOPE}dashboard`, { mode: 'navigate' })), true);
assert.ok(putCalls.every((u) => !u.includes('/api/')), 'no API URL may be cached');

// Activate purges legacy caches (incl. API responses cached by old worker).
stores.set('recta-0.7.0-beta', new Map([[`${SCOPE}api/transactions`, {}]]));
let activation;
listeners.activate({ waitUntil: (p) => { activation = p; } });
await activation;
assert.equal(stores.has('recta-0.7.0-beta'), false);

// CLEAR_CACHES message drops everything (logout/401 path).
let cleared;
listeners.message({ data: { type: 'CLEAR_CACHES' }, waitUntil: (p) => { cleared = p; } });
await cleared;
assert.equal(stores.size, 0);

console.log('service worker security checks passed');
