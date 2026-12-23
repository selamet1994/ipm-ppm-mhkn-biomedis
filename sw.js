/* Service worker PWA Biomedis MHKN v2 (2026-12-23).
   Navigasi + manifest + pwa-install.js: network-first (cache:no-cache)
   agar versi baru tidak tertahan cache lama; cache hanya cadangan offline.
   Ikon/aset statis lain: stale-while-revalidate.
   Naikkan angka versi CACHE_NAME setiap deploy yang mengubah shell.
   © 2026 Selamet Efendi MHKN. */
const CACHE_NAME = 'biomedis-mhkn-pwa-v2-20261223';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg',
  './icon-192.png', './icon-512.png', './pwa-install.js'];
const NETWORK_FIRST = ['/manifest.webmanifest', '/pwa-install.js'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      // cache:'reload' melewati HTTP cache agar shell yang ter-precache
      // adalah versi terbaru, bukan salinan lama GitHub Pages.
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Lintas origin (backend Apps Script, font) dan cek versi: jangan disentuh.
  if (url.origin !== self.location.origin || url.searchParams.has('cekversi')) return;

  const networkFirst = req.mode === 'navigate' ||
    NETWORK_FIRST.some(p => url.pathname.endsWith(p));
  if (networkFirst) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(r => {
        if (r.ok) {
          const copy = r.clone();
          const key = req.mode === 'navigate' ? './index.html' : req;
          caches.open(CACHE_NAME).then(c => c.put(key, copy));
        }
        return r;
      }).catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req))
    );
    return;
  }

  // Aset statis (ikon): sajikan cache, perbarui di latar belakang.
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(r => {
        if (r.ok) {
          const copy = r.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return r;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
