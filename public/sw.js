const pagesCache = 'kyambridge-pages-1';
const assetsCache = 'kyambridge-assets-1';
const offlinePages = ['/attendance/take', '/fees/collect', '/offline'];
const pageTimeout = 4000;

async function storePage(path, response) {
  const html = await response.clone().text();
  const assets = await caches.open(assetsCache);
  const wanted = [...new Set(html.match(/\/(?:_next\/static|brand)\/[^"'\\\s)]+/g) ?? [])];
  await Promise.all(
    wanted.map(async (url) => {
      if (await assets.match(url)) return;
      const asset = await fetch(url);
      if (asset.ok) await assets.put(url, asset);
    }),
  );
  await (await caches.open(pagesCache)).put(path, response);
}

async function fetchPage(path) {
  const response = await fetch(path, { credentials: 'same-origin' });
  if (response.ok && !response.redirected) await storePage(path, response);
}

async function assetFirst(request) {
  const cache = await caches.open(assetsCache);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(event, path) {
  const saved = await (await caches.open(pagesCache)).match(path);
  try {
    const response = await fetch(event.request, saved ? { signal: AbortSignal.timeout(pageTimeout) } : {});
    if (response.ok && !response.redirected) event.waitUntil(storePage(path, response.clone()));
    return response.status >= 500 && saved ? saved : response;
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
}

async function anyPage(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const fallback = await (await caches.open(pagesCache)).match('/offline');
    if (fallback) return fallback;
    throw error;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all(offlinePages.map(fetchPage)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== pagesCache && name !== assetsCache).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/brand/')) event.respondWith(assetFirst(request));
  else if (request.mode === 'navigate') {
    event.respondWith(offlinePages.includes(url.pathname) ? networkFirst(event, url.pathname) : anyPage(request));
  }
});
