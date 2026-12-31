// İnternet varken hep yeni sürüm, yokken son kaydedilen sürüm açılır. Kayıtlar burada tutulmaz.
const AD = 'defter-1', DOSYA = ['./', 'index.html', 'depo.js', 'hesap.js', 'app.js', 'manifest.webmanifest', 'ikon-192.png'];
self.addEventListener('install', o => { o.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', o => { o.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('defter-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', o => {
  if (o.request.method !== 'GET' || new URL(o.request.url).origin !== location.origin) return;
  o.respondWith(fetch(o.request).then(c => { if (c.ok) { const k = c.clone(); o.waitUntil(caches.open(AD).then(x => x.put(o.request, k))); } return c; }).catch(async () => (await caches.match(o.request, { ignoreSearch: true })) || Response.error()));
});
