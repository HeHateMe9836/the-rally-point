const CACHE_NAME = 'rallypoint-v48';
const OFFLINE_URL = '/offline.html';
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/videos.js',
  '/js/clips.js',
  '/lib/clip-fields.js',
  '/submit-clip.js',
  '/videos.html',
  '/guides.html',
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
  '/hero-logo.js',
  '/rally-point-tank-poster.jpg',
  '/404.html',
  '/offline.html',
  '/privacy.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/badge.js',
  '/badge.svg',
  '/badge.png',
  '/emblem.svg',
  '/assets/platoons/2nd-ranger-battalion.png',
  '/assets/platoons/6th-armoured-division.png',
  '/assets/platoons/hellbound-battalion.png',
  '/assets/platoons/marine-combat-reconnaissance.png',
  '/assets/platoons/the-504th-devils.png',
  '/assets/platoons/bad-company.png',
  '/assets/platoons/the-437-husky-squadron.png',
  '/support.html',
  '/partners.html',
  '/rules.html',
  '/about.html',
  '/suggestions.html',
  '/suggestions.js',
  '/lib/suggestion-fields.js',
  '/free-agents.html',
  '/free-agents.js',
  '/lib/free-agent-fields.js',
  '/hehateme.html',
  '/join-frontline-qr.svg',
  '/join-frontline-qr.png',
  '/sponsor.html',
  '/media-kit.html',
  '/platoon.html',
  '/player.html',
  '/lib/player-render.js',
  '/player-page.js',
  '/analytics.js',
  '/audience.js',
  '/platoon-page.js',
  '/stage2.js',
  '/lib/platoon-slug.js',
  '/lib/platoon-render.js',
  '/js/config.js',
  '/js/platoon-ribbon.js',
  '/lib/discord-invite.js',
  '/og-image.jpg',
  '/favicon.ico',
  '/favicon-32.png',
  '/fonts/AllertaStencil-Regular.ttf'
];

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true });
}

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
  if (url.pathname.startsWith('/_vercel/')) return;

  if (url.pathname.endsWith('/platoons.js') || url.pathname.endsWith('/partners.js')) {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      return response;
    }).catch(() => fromCache(request).then(cached => cached || new Response('', { status: 503, statusText: 'Offline' }))));
    return;
  }

  event.respondWith(fromCache(request).then(cached => {
    if (cached) return cached;
    return fetch(request).catch(() => {
      if (request.mode === 'navigate') {
        return fromCache(OFFLINE_URL).then(offline => offline || new Response('Offline', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }));
      }
      return new Response('', { status: 503, statusText: 'Offline' });
    });
  }));
});
