// Web/PWA cache only; Capacitor native builds deliberately skip service-worker registration.
const CACHE_PREFIX = 'skycall-shell-';
const CACHE_NAME = 'skycall-shell-v15';
const APP_BASE = new URL('./', self.registration.scope).pathname;
const APP_INDEX = `${APP_BASE}index.html`;
const APP_SHELL = [
  APP_BASE,
  APP_INDEX,
  `${APP_BASE}manifest.webmanifest`,
  `${APP_BASE}icons/icon-512.svg`,
  `${APP_BASE}icons/apple-touch-icon.png`,
  `${APP_BASE}audio/skycall-intro-birds.ogg`,
  `${APP_BASE}startup-watchdog.js`,
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key)));
    } catch (error) {
      console.warn('SkyCall could not clean up an old app cache:', error);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(error => {
      console.warn('SkyCall cache storage is unavailable; using the network:', error);
      return null;
    });

    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request);
        if (response.ok && cache) {
          await cache.put(APP_INDEX, response.clone()).catch(error => {
            console.warn('SkyCall could not cache the app page:', error);
          });
        }
        return response;
      } catch {
        const fallback = cache ? await cache.match(APP_INDEX).catch(() => null) : null;
        if (fallback) return fallback;
        throw new Error('SkyCall is offline and no cached app page is available.');
      }
    }

    const cached = cache ? await cache.match(request).catch(() => null) : null;
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && cache && (
      url.pathname.startsWith(`${APP_BASE}assets/`) ||
      url.pathname.startsWith(`${APP_BASE}icons/`)
    )) {
      await cache.put(request, response.clone()).catch(error => {
        console.warn('SkyCall could not cache an app asset:', error);
      });
    }
    return response;
  })());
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
    icon: `${APP_BASE}icons/apple-touch-icon.png`,
    badge: `${APP_BASE}icons/apple-touch-icon.png`,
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
