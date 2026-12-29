// Aplikacija se odpre takoj iz shrambe naprave in dela brez interneta. Nova različica se pripravi v ozadju.
const V = '4.1.0', C = 'kolo-' + V, SOUND = 'kolo-zvok-1', NOTE = 'kolo-note-1';
const FILES = ['./', 'app/ostalo.js?v=' + V, 'note.html', 'app/note.js?v=' + V, 'app/note-delavec.js?v=' + V, 'app/poslusa.js', 'app/uho.js', 'manifest.webmanifest', 'icons/icon-192.png', ...['text', 'text2', 'narrow', 'narrow2', 'wide'].map(f => `font/${f}.woff2`)];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C); await c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
  // Tik po objavi lahko strežnik za hip pošlje še staro datoteko: taka namestitev ne velja in se ponovi kasneje
  for (const f of FILES.filter(f => /^\.\/$|^note\.html|^app\/(ostalo|note|poslusa)/.test(f))) if (!(await (await c.match(f)).text()).includes(V)) { await caches.delete(C); throw new Error('Mešana različica: ' + f); }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kolo-') && ![C, SOUND, NOTE].includes(k)) await caches.delete(k); // samo svoje: na istem naslovu živijo tudi druge aplikacije
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'zamenjaj') self.skipWaiting(); if (e.data === 'razlicica') e.source?.postMessage({ razlicica: V }); });

// Prepis v note računa z več jedri hkrati, to pa brskalnik dovoli samo strani, ki je ločena od drugih
const alone = async r => { r = await r; const h = new Headers(r.headers); for (const [k, v] of [['Opener-Policy', 'same-origin'], ['Embedder-Policy', 'require-corp'], ['Resource-Policy', 'same-origin']]) h.set('Cross-Origin-' + k, v); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
// Zvok klavirja in mreže za prepis se shranijo ob prvi uporabi in ostanejo tudi po nadgradnji
const keep = async (name, req) => { const c = await caches.open(name), h = await c.match(req, { ignoreSearch: true }); if (h) return h; const r = await fetch(req); if (r.status === 200) c.put(req, r.clone()).catch(() => {}); return r; };

// Deljenje iz drugih aplikacij: besedilo in povezave gredo v Dodaj, zvočna datoteka postane posnetek in se odpre pri notah
async function shared(req) {
  const f = await req.formData(), z = f.getAll('zvok').find(x => x?.size), q = new URLSearchParams(); if (!z) { for (const k of ['title', 'text', 'url']) if (f.get(k)) q.set(k, f.get(k)); return Response.redirect('./?' + q, 303); }
  const id = Date.now(), r = { id, s: '', n: z.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Zvok', k: 0, d: 0, b: new Blob([z], { type: z.type }), dat: 1 }, x = z.name.match(/\.(midi?|kar|musicxml|xml|mxl)$/i)?.[1].toLowerCase() || (/midi/.test(z.type) ? 'mid' : /musicxml/.test(z.type) ? 'musicxml' : ''); if (x) r.x = x;
  await new Promise((ok, no) => { const o = indexedDB.open('kolo-posnetki', 1); o.onupgradeneeded = () => o.result.createObjectStore('r', { keyPath: 'id' }); o.onerror = () => no(o.error); o.onsuccess = () => { const d = o.result, t = d.transaction('r', 'readwrite'); t.objectStore('r').put(r); t.oncomplete = () => { d.close(); ok(); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
  return Response.redirect('./note.html#r=' + id, 303);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), home = new URL('./', self.location).pathname; if (e.request.method === 'POST' && u.pathname === home + 'deli') return e.respondWith(shared(e.request).catch(() => Response.redirect('./', 303)));
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(home)) return;
  const f = u.pathname.slice(home.length), nav = e.request.mode === 'navigate'; if (f.startsWith('piano/')) return e.respondWith(keep(SOUND, e.request)); if (/^note\/.+\/./.test(f)) return e.respondWith(alone(keep(NOTE, e.request)));
  const r = caches.match(nav ? (f === 'note.html' ? home + 'note.html' : home) : e.request, { cacheName: C, ignoreSearch: true }).then(r => r || fetch(e.request)); e.respondWith(/^(note\.html|app\/note)/.test(f) ? alone(r) : r);
});
