// Aplikacija se odpre takoj iz shrambe naprave in dela brez interneta. Nova različica se pripravi v ozadju.
const V = '3.0.0', C = 'kolo-' + V, SOUND = 'kolo-zvok-1';
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'font/text.woff2', 'font/narrow.woff2', 'font/wide.woff2', 'data/songs.js', 'data/pianists.js', 'data/config.js',
  ...['addpage', 'app', 'band', 'brain', 'chords', 'ear', 'finder', 'gemini', 'hearing', 'home', 'list', 'patterns', 'player', 'practice', 'radio', 'rank', 'recorder', 'settings', 'songpage', 'sound', 'store', 'sync', 'theory', 'tube', 'ui', 'voice', 'wheel'].map(f => `js/${f}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kolo-') && k !== C && k !== SOUND) await caches.delete(k); // samo svoje: na istem naslovu živijo tudi druge aplikacije
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'zamenjaj') self.skipWaiting(); if (e.data === 'razlicica') e.source?.postMessage({ razlicica: V }); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), home = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(home)) return;
  if (u.pathname.startsWith(home + 'piano/')) return e.respondWith(caches.open(SOUND).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; })));
  e.respondWith(caches.open(C).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
