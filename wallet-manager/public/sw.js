/* LKR Wallet Manager - offline app-shell service worker */
/* Paths are derived from the registration scope so the app works under a sub-path
   such as https://<user>.github.io/wallet-manager/ as well as at the domain root. */
const BASE = new URL(self.registration.scope).pathname; // e.g. '/wallet-manager/' or '/'
const INDEX_URL = `${BASE}index.html`;
const CACHE = 'lkr-wallet-v2';
const APP_SHELL = [
  BASE,
  INDEX_URL,
  `${BASE}manifest.webmanifest`,
  `${BASE}favicon.svg`,
  `${BASE}icon.svg`
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache Google API calls - they must be live and authorised.
  if (url.hostname.includes('googleapis.com') || url.hostname.includes('accounts.google.com')) {
    return;
  }

  // Only handle same-origin requests; leave everything else to the network.
  if (url.origin !== self.location.origin) return;

  // Ignore requests outside the app's scope (e.g. GitHub Pages root).
  if (!url.pathname.startsWith(BASE)) return;

  // Navigations: network first, fall back to cached shell (SPA offline support).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(INDEX_URL, copy));
          return response;
        })
        .catch(() => caches.match(INDEX_URL).then((cached) => cached || caches.match(BASE)))
    );
    return;
  }

  // Static assets: cache first.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && url.origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
