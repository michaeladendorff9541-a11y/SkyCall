const CACHE_NAME = 'skycall-shell-v12';
const APP_BASE = new URL('./', self.registration.scope).pathname;
const APP_INDEX = `${APP_BASE}index.html`;
const APP_SHELL = [
  APP_BASE,
  APP_INDEX,
  `${APP_BASE}manifest.webmanifest`,
  `${APP_BASE}icons/icon-512.png`,
  `${APP_BASE}audio/skycall-intro-birds.ogg`,
  `${APP_BASE}startup-watchdog.js`,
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


self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: 'You have a new update.' };
  }
  const title = typeof payload.title === 'string' ? payload.title : 'SkyCall';
  const body = typeof payload.body === 'string' ? payload.body : 'You have a new update.';
  const requestedPath = typeof payload.url === 'string' && payload.url.startsWith('/') && !payload.url.startsWith('//')
    ? payload.url : APP_BASE;
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: `${APP_BASE}icons/icon-512.png`,
    badge: `${APP_BASE}icons/icon-512.png`,
    tag: typeof payload.tag === 'string' ? payload.tag : 'skycall-update',
    renotify: false,
    data: { path: requestedPath }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const requestedPath = event.notification.data?.path;
  const safePath = typeof requestedPath === 'string' && requestedPath.startsWith('/') && !requestedPath.startsWith('//')
    ? requestedPath : APP_BASE;
  const targetUrl = new URL(safePath, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        if ('navigate' in client) await client.navigate(targetUrl);
        return client.focus();
      }
    }
    return self.clients.openWindow(targetUrl);
  }));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
