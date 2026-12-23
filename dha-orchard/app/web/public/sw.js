// Service worker: the app opens fast and the plan image is kept on the device.
// Data from the server is never cached here; it always comes live.
const CACHE = "orchard-v3";
// one copy of each file: an older version of the same file (another ?v=) goes away
const keep = (req, r) => caches.open(CACHE).then((ca) => ca.delete(req, { ignoreSearch: true }).then(() => ca.put(req, r))).catch(() => {});
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const isPage = e.request.mode === "navigate";
  if (isPage) {
    // the page: network first, so an update shows at once; the cached copy when offline
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) keep(e.request, r.clone()); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  // only the build files (a new name for each version) are cache first; images, video and data are network first
  if (!u.pathname.startsWith("/assets/")) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok && !e.request.headers.has("range")) keep(e.request, r.clone()); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then((ca) => ca.put(e.request, c)); }
    return r;
  })));
});
