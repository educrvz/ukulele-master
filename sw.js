/* Ukulele Master service worker: makes the app installable and usable offline.
   Strategy: network first for our own files (so a deploy shows up on the next online visit without any version bump),
   falling back to the cache when offline or slow. Fonts are cache first. Everything is precached on install,
   so the app works offline even if it was opened only once. */
const CACHE = 'uke-master-shell-v15';
const SHELL = [
  'js/cantigas.js',
  ...Object.entries({sapo:[68,80], 'sapo-pe':[72,88], pombinha:[90,108], marcha:[88,116], samba:[108,144]}).flatMap(([id,speeds])=>
    ['art/'+id+'.webp', ...speeds.map(bpm=>'audio/'+id+'/guide-'+bpm+'.mp3')]),
  'js/borboletinha.js', 'audio/borboletinha/guide-90.mp3', 'audio/borboletinha/guide-120.mp3',
  'css/games.css', 'css/garden-neck.css', 'css/garden.css', 'js/garden-neck.js', 'js/garden.js', 'art/left-hand-hold.webp', 'art/upstroke.webp', 'art/thumb.webp', 'art/downstroke.webp', 'art/garden.webp', 'art/garden-phone.webp',
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/migrate.js', 'js/profile.js', 'js/sync.js', 'js/log.js', 'js/dsp.js', 'js/data.js', 'js/diagrams.js', 'js/audio.js', 'js/mic.js', 'js/ui.js', 'js/pwa.js',
  'js/song-catalog.js', 'js/v2-engine.js', 'js/v2-ui.js', 'js/song-goal.js', 'js/app.js',
  ...['edu', 'amanda', 'theo', 'nino', 'fe', 'max', 'elena', 'mathias', 'deia', 'augusto', 'julia', 'lucas'].map((n) => `avatars/${n}.svg`),
  ...['C4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D#5', 'F5', 'G5', 'A5', 'C6', 'body-tap', 'chuck'].map((n) => `audio/ukulele/${encodeURIComponent(n)}.mp3`),
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !fonts) return;

  if (fonts) {
    e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(req)) || fetch(req).then((res) => { c.put(req, res.clone()); return res; })));
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // The query string (?date=…, ?view=…) only changes what the page shows, never which file is served.
    const key = req.mode === 'navigate' ? 'index.html' : url.pathname;
    try {
      const res = await Promise.race([fetch(req, { cache: 'no-cache' }), timeout(3500)]);
      if (res && res.status === 200) cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = (await cache.match(key)) || (await cache.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      throw err;
    }
  })());
});
