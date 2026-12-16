const CACHE_NAME = 'rallypoint-v2';
const urlsToCache = ['/', '/index.html', '/style.css', '/platoons.html', '/support.html', '/partners.html', '/rules.html', '/about.html'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(urlsToCache))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
