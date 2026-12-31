/* Keeps the reader page itself for offline use. The book lives in the browser's own storage, never here. */
const KEEP = "reader-2", FILES = ["./", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(KEEP).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^reader-/.test(x) && x !== KEEP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (/\/book\.[a-z0-9.]+$/.test(u.pathname)) return;   // the locked book: straight from the network
  if (e.request.method !== "GET" || (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith((async () => {
    const c = await caches.open(KEEP), old = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok || r.type === "opaque") c.put(e.request, r.clone()); return r; });
    if (old) { e.waitUntil(fresh.catch(() => {})); return old; }   // open at once; an update shows the next time
    return fresh;
  })());
});
