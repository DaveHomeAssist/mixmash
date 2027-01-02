/**
 * MixMash service worker (HUB-104)
 *
 * Strategy: network-first for every same-origin GET, with the cache as an
 * offline fallback. Fresh content therefore always wins while the player is
 * online — a cache-first worker on a static host is how a site gets stuck
 * serving a build nobody can flush.
 *
 * The precache list is the shell of each game (page + its own scripts/styles),
 * not the whole repo. Big binaries like the EMPIRES .wasm are cached lazily on
 * first successful fetch rather than force-installed.
 */

const VERSION = 'v116';
const CACHE = `mixmash-${VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './src/hub/style.css',
  './src/hub/app.js',
  './assets/previews/mixmash.webp',
  './assets/previews/foh.webp',
  './assets/previews/pitch.webp',
  './assets/previews/hockey-havoc.webp',
  './assets/previews/mars.webp',
  './assets/previews/garden.webp',
  './assets/previews/empires.webp',
  './assets/covers/mixmash.jpg',
  './assets/covers/foh.jpg',
  './assets/covers/pitch.jpg',
  './assets/covers/hockey-havoc.jpg',
  './assets/covers/mars.jpg',
  './assets/covers/garden.jpg',
  './assets/covers/empires.jpg',
  './404.html',
  './offline.html',
  './favicon.svg',
  './manifest.webmanifest',
  './assets/last-game.js',
  './src/kit/nav.js',
  './src/kit/pwa.js',
  './src/kit/save.js',
  './src/kit/input.js',
  './src/kit/lifecycle.js',
  './src/kit/stage.js',
  './src/kit/viewport.css',
  './play/',
  './play/index.html',
  './play/core.js',
  './play/stage-data.js',
  './play/fighter-data.js',
  './play/input-data.js',
  './play/mode-rules.js',
  './play/snapshot-data.js',
  './pitch/',
  './pitch/index.html',
  './hockey-havoc/',
  './hockey-havoc/index.html',
  './hockey-havoc/tailwind.css',
  './hockey-havoc/fonts/bungee-latin.woff2',
  './hockey-havoc/fonts/inter-latin.woff2',
  './mars/',
  './mars/index.html',
  './mars/styles.css',
  './mars/game.js',
  './mars/engine.mjs',
  './mars/render-contract.mjs',
  './mars/sprites.mjs',
  './mars/sprite-canvas.mjs',
  './mars/commissioned-art.mjs',
  './mars/assets/manifest.json',
  './mars/assets/mars-terrain.svg',
  './mars/assets/commissioned/index.json',
  './garden/',
  './garden/index.html',
  './empires/',
  './empires/index.html',
  './empires/assets/shell.js',
  './empires/assets/ui.js',
  './front-of-house/',
  './front-of-house/index.html',
  './front-of-house/styles.css',
  './front-of-house/game.js',
  './front-of-house/opening.mjs',
  './front-of-house/opening.css',
  './front-of-house/vendor/gsap/gsap.min.js',
  './front-of-house/version.mjs',
  './front-of-house/advisory.mjs',
  './front-of-house/prefs.mjs',
  './front-of-house/anticipate.mjs',
  './front-of-house/menu-art.mjs',
  './front-of-house/performers.mjs',
  './front-of-house/equipment-cards.mjs',
  './front-of-house/assets/equipment/lights.png',
  './front-of-house/assets/equipment/stage.png',
  './front-of-house/assets/equipment/delay.png',
  './front-of-house/assets/equipment/vip-deck.png',
  './front-of-house/assets/equipment/bus-compound.png',
  './front-of-house/assets/equipment/camp-zone.png',
  './front-of-house/assets/equipment/vendor-row.png',
  './front-of-house/assets/equipment/staff-zone.png',
  './front-of-house/assets/equipment/bar.png',
  './front-of-house/assets/equipment/bar-tent.png',
  './front-of-house/assets/equipment/food.png',
  './front-of-house/assets/equipment/trailer.png',
  './front-of-house/assets/equipment/restroom.png',
  './front-of-house/assets/equipment/restroom-block.png',
  './front-of-house/assets/equipment/gate.png',
  './front-of-house/assets/equipment/exit.png',
  './front-of-house/pa-models.mjs',
  './front-of-house/assets/equipment/pa-s.png',
  './front-of-house/assets/equipment/pa-m.png',
  './front-of-house/board.js',
  './front-of-house/board-adapter.mjs',
  './front-of-house/site-map.mjs',
  './front-of-house/site-map-geometry.mjs',
  './front-of-house/engine.mjs',
  './front-of-house/services.mjs',
  './front-of-house/concessions.mjs',
  './front-of-house/sanitation.mjs',
  './front-of-house/research.mjs',
  './front-of-house/ownership.mjs',
  './front-of-house/career-ledger.mjs',
  './front-of-house/ticketing.mjs',
  './front-of-house/held-run.mjs',
  './front-of-house/curfew.mjs',
  './front-of-house/seating.mjs',
  './front-of-house/room-profile.mjs',
  './front-of-house/stage-accounts.mjs',
  './front-of-house/service-crowd.mjs',
  './front-of-house/service-guests.mjs',
  './front-of-house/guest-flow.mjs',
  './front-of-house/data.mjs',
  './front-of-house/controls.mjs',
  './front-of-house/show-clock.mjs',
  './front-of-house/show-timeline.mjs',
  './front-of-house/festival-lineup.mjs',
  './front-of-house/festival-weekend.mjs',
  './front-of-house/festival-zones.mjs',
  // The Front of House sprites (about 920 KB) are not precached: like other large
  // binaries they are cached on first use, so only players of that game fetch them.
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll() is all-or-nothing; one 404 would abort the whole install, so
    // each entry is cached independently and failures are tolerated.
    await Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => (name === CACHE ? null : caches.delete(name))));
    await self.clients.claim();
  })());
});

function isCacheable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;   // never touch third-party traffic
  if (url.pathname.startsWith('/api/')) return;      // authority calls must not be cached

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (isCacheable(response)) {
        const cache = await caches.open(CACHE);
        const put = cache.put(request, response.clone());
        event.waitUntil(put);
      }
      return response;
    } catch (error) {
      // Only the current versioned cache: searching every cache can mix two deploys.
      const cache = await caches.open(CACHE);
      // A ?v= asset names one exact build (the EMPIRES engine files), so another
      // build's copy must never stand in for it. Everything else, such as a page
      // opened with options in its query, falls back to the cached path.
      const pinned = request.mode !== 'navigate' && url.searchParams.has('v');
      const cached = await cache.match(request, { ignoreSearch: !pinned });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const offline = await caches.match('./offline.html');
        if (offline) return offline;
      }
      throw error;
    }
  })());
});

// Lets a page force an update without a reload dance.
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
