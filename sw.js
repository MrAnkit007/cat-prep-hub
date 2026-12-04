// CAT Prep Hub — service worker. App-shell caching for offline use.
// Versioned cache: bump CACHE when the shell changes, old caches are deleted.
// Only same-origin static files are cached. Supabase (supabase.co) and any
// auth/API request is NEVER cached and always goes to the network, so
// login/signup/magic link and sync keep working — offline the app falls
// back to its existing localStorage mode. js/config.js is also network-only
// (it is generated at build time from Vercel env vars and may be rotated).
var CACHE = 'cat-prep-hub-v8';
var SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/math.js',
  'js/data.js',
  'js/feedback.js',
  'js/icons.js',
  'js/mascot.js',
  'js/storage.js',
  'js/supabase.js',
  'js/tutor.js',
  'assets/kuki.svg',
  'assets/icon-192.png',
  'assets/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // Only same-origin GET requests, never auth/API/config.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('js/config.js') !== -1) return;
  if (e.request.mode === 'navigate') {
    // App shell for navigations: network first, cached index when offline.
    e.respondWith(
      fetch(e.request).then(function (r) {
        var copy = r.clone();
        caches.open(CACHE).then(function (c) { c.put('index.html', copy); });
        return r;
      }).catch(function () { return caches.match('index.html'); })
    );
    return;
  }
  // Static assets: cache first, network fills the cache.
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (r) {
        if (r.ok) {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return r;
      });
    })
  );
});
