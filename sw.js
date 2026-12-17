const CACHE_NAME = 'rallypoint-v4';
const urlsToCache = ['/', '/index.html', '/style.css', '/platoons.html', '/support.html', '/partners.html', '/rules.html', '/about.html', '/og-image.jpg', '/favicon.ico', '/favicon-32.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(urlsToCache))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
