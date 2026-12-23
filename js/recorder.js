// Posnemi se: posnetki ostanejo v shrambi te naprave (IndexedDB)
import { S, dev, song, esc } from './store.js';
import { KEYS } from './theory.js';
import { review } from './coach.js';
import { transcribe } from './learn.js';
import { scores } from './scores.js';
import { ic, toast, time, alone, go } from './ui.js';

let db = null;
const open = () => (db ||= new Promise((ok, no) => { const r = indexedDB.open(new URLSearchParams(location.search).has('preizkus') ? 'kolo-posnetki-preizkus' : 'kolo-posnetki', 1); r.onupgradeneeded = () => r.result.createObjectStore('r', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(new Error('Shramba za posnetke ni na voljo.')); }; }));
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('r', mode), q = f(t.objectStore('r')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(new Error('Posnetka ni bilo mogoče shraniti. Morda je zmanjkalo prostora.')); }); };
export const all = () => run('readonly', s => s.getAll()).then(L => L.sort((a, b) => b.id - a.id));
const save = x => run('readwrite', s => s.put(x)), kill = id => run('readwrite', s => s.delete(id));

let rec = null; export const recording = () => !!rec;
export const mic = () => { alone('mikrofon'); if (!navigator.mediaDevices?.getUserMedia) return Promise.reject(new Error('Ta brskalnik ne omogoča mikrofona.')); return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).catch(e => { throw new Error(e.name === 'NotAllowedError' ? 'Mikrofon ni dovoljen. Dovoli ga v nastavitvah strani.' : e.name === 'NotFoundError' ? 'Mikrofona ne najdem.' : 'Mikrofona ni mogoče vklopiti.'); }); };
const PAGES = new Set();
export const stopRec = () => rec?.stop();
export const hushRec = () => { for (const a of document.querySelectorAll('[data-a]>audio')) a.pause(); };
document.addEventListener('tiho', e => e.detail !== 'posnetek' && hushRec());

export function recorder(E, id) {
  E.innerHTML = `<div class="row" style="margin-top:8px"><button class="b" data-rec>${ic('snemaj')}<span>Posnemi se</span></button>${id ? '' : `<button class="b" data-note="nov">${ic('nota')}Note iz posnetka</button>`}<span class="m" data-t role="status"></span></div><div data-l></div>`;
  const B = E.querySelector('[data-rec]'), T = E.querySelector('[data-t]'), L = E.querySelector('[data-l]'); let last = [], open = 0, url = '';
  // Odprt posnetek: predvajalnik in učitelj
  const panel = (id, play) => {
    const old = url; for (const x of L.querySelectorAll('[data-a]')) x.innerHTML = ''; setTimeout(() => URL.revokeObjectURL(old), 3e3); open = id; const r = last.find(x => x.id === id), A = r && L.querySelector(`[data-a="${id}"]`); if (!A) { open = 0; return; }
    url = URL.createObjectURL(r.b); A.innerHTML = `<audio controls ${play ? 'autoplay ' : ''}src="${url}" style="width:100%;margin-top:8px"></audio><div class="row"><button class="b w" data-note="${id}">${ic('nota')}Napiši note</button></div><div class="ucit"></div>`; review(A.lastChild, r, save); scores().then(N => { const n = N.find(x => x.rid === id && x.mat), b = A.querySelector('[data-note]'); if (n && b) { b.parentNode.innerHTML = `<button class="b w" data-uci="${n.id}">${ic('vaja')}Nauči se</button><button class="b" data-note="${id}">${ic('nota')}Note</button>`; } }).catch(() => {});
  };
  const list = async () => {
    try { last = (await all()).filter(r => !id || r.s === id); } catch (e) { T.textContent = e.message; return; } if (!E.isConnected) return;
    L.innerHTML = last.map(r => `<div class="rec"><span><b>${esc(id ? KEYS[r.k].full : r.n)}</b><span class="m" style="display:block">${id ? '' : KEYS[r.k].full + ', '}${new Date(r.id).toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' })}, ${time(r.d)}</span></span><button class="ic" data-play="${r.id}" aria-label="Predvajaj posnetek">${ic('igraj')}</button><button class="ic" data-share="${r.id}" aria-label="Deli ali shrani">${ic('prenos')}</button><button class="ic" data-del="${r.id}" aria-label="Izbriši posnetek">${ic('kos')}</button></div><div data-a="${r.id}"></div>`).join('') || (id ? '' : '<div class="kart"><h3>Tu bodo tvoji posnetki</h3><p>Iz vsakega posnetka klavirja aplikacija napiše note, ton za tonom, in iz njih naredi vadnico: najprej melodijo in bas, na koncu točno tako, kot je zaigrano.</p><p class="m" style="margin-top:8px">Posnemi sebe ali izberi zvočno datoteko z naprave. Posnameš se lahko tudi pri vsaki pesmi, v razdelku Moje.</p></div>');
  };
  const show = () => { B.classList.toggle('bad', !!rec); B.querySelector('span').textContent = rec ? 'Ustavi' : 'Posnemi se'; if (!rec) T.textContent = ''; };
  const refresh = async id => { if (!E.isConnected) { PAGES.delete(refresh); return; } show(); await list(); if (id) panel(id); }; PAGES.add(refresh);
  E.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, r = last.find(x => String(x.id) === (d.play || d.share || d.del));
    if (d.note) return transcribe(d.note); if (d.uci) return go('uci', { n: d.uci });
    if ('rec' in d) {
      if (rec) return rec.stop(); B.disabled = true;
      try {
        const st = await mic(), type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => window.MediaRecorder?.isTypeSupported?.(t)); if (!window.MediaRecorder) throw new Error('Ta brskalnik ne zna snemati.');
        const m = new MediaRecorder(st, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 128000 }), P = [], t0 = Date.now(), meta = { id: t0, s: id || '', n: song(id || S.dev.cs)?.t || 'Posnetek', k: S.dev.ck };
        m.ondataavailable = x => x.data.size && P.push(x.data);
        m.onstop = async () => { clearInterval(rec?.t); rec = null; for (const t of st.getTracks()) t.stop(); const s = (Date.now() - t0) / 1000; if (s > 1 && P.length) { let id = 0; try { await save({ ...meta, d: s, b: new Blob(P, { type: m.mimeType }) }); id = t0; toast('Posnetek je shranjen.'); } catch (x) { toast(x.message); } for (const f of PAGES) f(id); } else for (const f of PAGES) f(); };
        m.start(1000); rec = m; rec.t = setInterval(() => { T.textContent = time((Date.now() - t0) / 1000); if (Date.now() - t0 > 18e5) m.stop(); }, 500);
      } catch (x) { T.textContent = x.message; } B.disabled = false; if (rec) show();
    } else if (d.play) { alone('posnetek'); const A = open === r.id && L.querySelector('audio'); if (A?.paused && !A.ended) A.play().catch(() => {}); else panel(A ? 0 : r.id, true); }
    else if (d.share) { const ext = /mp4/.test(r.b.type) ? 'm4a' : /ogg/.test(r.b.type) ? 'ogg' : 'webm', f = new File([r.b], `${r.n.replace(/[^\p{L}\p{N} _-]/gu, '')} ${KEYS[r.k].full}.${ext}`, { type: r.b.type }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } }
    else if (d.del) { await kill(r.id); list(); toast('Posnetek je izbrisan.', async () => { await save(r); list(); }); }
  };
  show(); list();
}
