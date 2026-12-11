const cacheName = 'gymlog-shell-0.3.0-11';
const shell = ['./','./app.css','./app.js','./domain.js','./journal.js','./catalog.js','./view.js',
  './manifest.webmanifest','./hero.jpg','./icon-192.png','./icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('gymlog-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./', { cacheName })));
    return;
  }
  event.respondWith(caches.match(request, { cacheName }).then(response => response || fetch(request)));
});
