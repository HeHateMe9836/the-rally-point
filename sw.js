const CACHE_NAME = 'rallypoint-v7';
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/videos.js',
  '/videos.html',
  '/platoons.html',
  '/platoons.js',
  '/directory.js',
  '/signup.html',
  '/signup.js',
  '/partners.js',
  '/partners-page.js',
  '/lib/platoon-fields.js',
  '/lib/partner-fields.js',
  '/client-post.js',
  '/rally-bot.js',
  '/motion.js',
  '/bullet-hole.svg',
  '/logo-mark.webp',
  '/404.html',
  '/badge.js',
  '/badge.svg',
  '/badge.png',
  '/emblem.svg',
  '/support.html',
  '/partners.html',
  '/rules.html',
  '/about.html',
  '/og-image.jpg',
  '/favicon.ico',
  '/favicon-32.png',
  '/fonts/AllertaStencil-Regular.ttf'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (url.pathname.endsWith('/platoons.js') || url.pathname.endsWith('/partners.js')) {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      return response;
    }).catch(() => caches.match(request)));
    return;
  }

  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
