// Aplikacija se odpre takoj iz shrambe naprave in dela brez interneta. Nova različica se pripravi v ozadju.
const V = '3.2.0', C = 'kolo-' + V, SOUND = 'kolo-zvok-1';
const FILES = ['./', 'app/ostalo.js?v=' + V, 'manifest.webmanifest', 'icons/icon-192.png', ...['text', 'text2', 'narrow', 'narrow2', 'wide'].map(f => `font/${f}.woff2`)];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C); await c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
  // Tik po objavi lahko strežnik za hip pošlje še staro datoteko: taka namestitev ne velja in se ponovi kasneje
  for (const f of FILES.slice(0, 2)) if (!(await (await c.match(f)).text()).includes(V)) { await caches.delete(C); throw new Error('Mešana različica: ' + f); }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kolo-') && k !== C && k !== SOUND) await caches.delete(k); // samo svoje: na istem naslovu živijo tudi druge aplikacije
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'zamenjaj') self.skipWaiting(); if (e.data === 'razlicica') e.source?.postMessage({ razlicica: V }); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), home = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(home)) return;
  if (u.pathname.startsWith(home + 'piano/')) return e.respondWith(caches.open(SOUND).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; })));
  e.respondWith(caches.match(e.request.mode === 'navigate' ? home : e.request, { cacheName: C, ignoreSearch: true }).then(r => r || fetch(e.request)));
});
