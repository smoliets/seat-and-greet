// Offline-Speicher (Service Worker). Bei jeder neuen Version VERSION erhöhen!
const VERSION = 'wsw-v39';
const CORE = ['./', './index.html', './rechtliches.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(VERSION);
      await c.addAll(CORE);
      // Skripte und Styles der aktuellen Version gleich mitspeichern (Namen stehen in index.html).
      const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
      const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await c.addAll(files);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Seiten: erst Netz (damit Updates ankommen), sonst Speicher.
// Dateien (Skripte, Bilder, Schrift): erst Speicher, sonst Netz – und dann merken.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // Spielseite als index.html merken, andere Seiten (z. B. rechtliches.html) unter ihrem eigenen Namen.
          const isGame = /\/(index\.html)?$/.test(new URL(req.url).pathname);
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(isGame ? './index.html' : req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
