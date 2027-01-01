const CACHE_NAME = 'skycall-shell-v11';
const APP_BASE = new URL('./', self.registration.scope).pathname;
const APP_INDEX = `${APP_BASE}index.html`;
const APP_SHELL = [
  APP_BASE,
  APP_INDEX,
  `${APP_BASE}manifest.webmanifest`,
  `${APP_BASE}icons/icon-512.png`,
  `${APP_BASE}audio/skycall-intro-birds.ogg`,
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  // On updates, wait until the user chooses to install the new version.
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(APP_INDEX, copy));
      return response;
    }).catch(() => caches.match(APP_INDEX)));
    return;
  }

  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && (url.pathname.startsWith(`${APP_BASE}assets/`) || url.pathname.startsWith(`${APP_BASE}icons/`))) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
