// genretube service worker: makes the app installable and opens the last-seen pages when the server is out of reach.
// Network first for everything, so new catalog data and code show up at once; the cache is only a fallback.
// Video streams and /api/ answers are never cached here (they change, and media is large).
const CACHE = 'gt-shell-v1';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/creator-log') || r.headers.has('range')) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok && res.type === 'basic') { const c = res.clone(); caches.open(CACHE).then(cc => cc.put(r, c)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: u.pathname.endsWith('.html') }).then(m => m || caches.match('/home.html'))));
});
