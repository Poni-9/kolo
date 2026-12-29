// Stran z notami: izbira posnetka, prepis, notni list s predvajanjem in popravki
import { KEYS, ORDER, TWIN, chordLabel, mod } from '../js/theory.js';
import { ribbon } from '../js/trak.js';
import { read, KNOWN } from './uvoz.js';
import { recs, rec, putRec, killRec, all, get, put, kill, TEST } from './shramba.js';
import { decode, RATE, Piano } from './zvok.js';

const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`, time = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`, num = (x, d = 0) => x.toFixed(d).replace('.', ',');
const WORKER = new URL('note-delavec.js?v=' + VERSION, import.meta.url), CACHE = 'kolo-note-1', MB = 50, SPEED = 'kolo-note-hitrost';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const view = v => { document.body.dataset.v = v; for (const x of ['zac', 'dela', 'note']) $(x).hidden = x !== v; $(v).querySelector('h1').focus({ preventScroll: true }); };
let tt = 0; function toast(t, undo) { clearTimeout(tt); const T = $('toast'); T.innerHTML = `<span>${esc(t)}</span>${undo ? '<button>Razveljavi</button>' : ''}`; T.hidden = false; if (undo) T.lastChild.onclick = () => { T.hidden = true; undo(); }; tt = setTimeout(() => (T.hidden = true), undo ? 7000 : 3500); }
let last = null; function sheet(h, f) { last = document.activeElement; $('sheet').innerHTML = h; $('sheet').hidden = $('shade').hidden = false; for (const x of ['zac', 'dela', 'note']) $(x).inert = true; f($('sheet')); $('sheet').scrollTop = 0; $('sheet').querySelector('[data-x]').focus(); }
const shut = () => { if ($('sheet').hidden) return; $('sheet').hidden = $('shade').hidden = true; for (const x of ['zac', 'dela', 'note']) $(x).inert = false; last?.focus?.(); }; $('shade').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
const head = t => `<div class="sh-h"><h2 id="sh-t">${t}</h2><button class="ic" data-x aria-label="Zapri">${ic('x')}</button></div>`;

// ---------- Začetek ----------
async function start() {
  view('zac'); let R = [], N = []; try { [R, N] = await Promise.all([recs(), all()]); } catch (e) { $('z-s').textContent = e.message; } const M = new Map(N.map(n => [n.rid, n])), alone = N.filter(n => !R.some(r => r.id === n.rid)).sort((a, b) => b.at - a.at), row = (id, t, m, b) => `<div class="li"><span><b>${esc(t)}</b><span class="m">${esc(m)}</span></span><button class="b" data-o="${id}">${b}</button></div>`, day = t => new Date(t).toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' });
  $('z-l').innerHTML = (R.length ? '<h2>Tvoji posnetki</h2>' + R.map(r => row(r.id, r.n, `${day(r.id)}, ${time(r.d)}`, M.has(r.id) ? 'Odpri note' : 'Napiši note')).join('') : '') + (alone.length ? '<h2>Shranjene note</h2>' + alone.map(n => row(n.id, n.t, day(n.at), 'Odpri note')).join('') : '');
  $('z-l').onclick = e => { const b = e.target.closest('[data-o]'); if (b) choose(+b.dataset.o); };
}
async function choose(id) { const n = await get(id).catch(() => null); if (n) return show(n); const r = await rec(id).catch(() => null); if (r && KNOWN.test('.' + r.x)) { try { await bring(new File([r.b], r.n + '.' + r.x), r); await killRec(id); return; } catch (e) { await killRec(id).catch(() => {}); await start(); $('z-s').textContent = e.message; return; } } if (r) return work(r); $('z-s').textContent = 'Tega posnetka ni več na tej napravi.'; start(); }
// Note, ki so že napisane (MIDI, MusicXML): brez poslušanja, akorde doda aplikacija
async function bring(f, m = {}) {
  const U = await read(f), id = m.id || Date.now(), plain = f.name.replace(/\.[^.]+$/, '').slice(0, 80); if (U.notes.length < 4) throw new Error('V tej datoteki je premalo tonov.');
  const x = { id, rid: id, s: m.s || '', vid: m.vid || '', t: (m.id && m.n) || U.name || plain || 'Note', by: m.by || U.by || '', a: 0, d: U.dur, at: Date.now(), v: 1, set: {}, notes: U.notes, pedal: U.pedal, A: null, U: { hand: U.hand, G: U.G, k: U.k, f: U.f || 0, harm: U.harm, src: U.src, divs: U.divs } }; await put(x); navigator.storage?.persist?.().catch(() => {}); show(x);
}
$('z-f').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('z-s').textContent = 'Odpiram datoteko …';
  if (KNOWN.test(f.name) || /midi|musicxml|\/xml/.test(f.type)) { try { await bring(f); $('z-s').textContent = ''; } catch (x) { $('z-s').textContent = x.message; } return; }
  try { const x = await decode(f), r = { id: Date.now(), s: '', n: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Zvok', k: 0, d: x.length / RATE, b: new Blob([f], { type: f.type || 'audio/mpeg' }), dat: 1 }; if (r.d < 3) throw new Error('Zvok je prekratek.'); if (r.d > 900) throw new Error('Zvok je daljši od 15 minut. Izberi krajšega.'); await putRec(r); $('z-s').textContent = ''; work(r, x); } catch (x) { $('z-s').textContent = x.message; }
};

// ---------- Izsek in prepis ----------
let W = null; // { r, x, a, b, w: delavec }
const au = $('zvok'); let url = ''; const setAudio = b => { URL.revokeObjectURL(url); url = b ? URL.createObjectURL(b) : ''; if (url) au.src = url; else au.removeAttribute('src'); au.preservesPitch = true; };
async function work(r, x) {
  view('dela'); stopWork(); $('d-t').textContent = r.n; $('d-s').textContent = ''; $('d-go').disabled = true; $('d-raz').textContent = 'Odpiram zvok …'; setAudio(r.b); W = { r, x: null, a: 0, b: r.d }; const me = W;
  try { x ||= await decode(r.b); } catch (e) { $('d-raz').textContent = ''; $('d-s').textContent = e.message; return; } if (W !== me) return; W.x = x; W.b = x.length / RATE; if (!r.d) putRec(Object.assign(r, { d: W.b })).catch(() => {}); $('d-go').disabled = false; wave(); place();
  const have = await caches.open(CACHE).then(c => c.keys()).then(k => k.length > 3).catch(() => false), v = store.get(SPEED); W.info = `${have ? '' : `Prvič se prenese še približno ${MB} MB, potem dela brez interneta. `}${v ? '' : 'Prepis traja približno toliko kot posnetek, na starejših napravah dlje. '}Dela samo pri klavirju: petje, bobni in drugi inštrumenti zapis pokvarijo.`; place();
}
function wave() {
  const c = $('d-c'), w = c.width = c.clientWidth * devicePixelRatio, h = c.height = c.clientHeight * devicePixelRatio, g = c.getContext('2d'), x = W.x, n = Math.floor(w / (3 * devicePixelRatio)), P = []; for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * x.length / n), z = Math.floor((i + 1) * x.length / n); j < z; j += 16) m = Math.max(m, Math.abs(x[j])); P.push(m); } const top = Math.max(...P, 0.01); g.fillStyle = '#8f8c84'; P.forEach((p, i) => { const y = Math.max(2, p / top * h * 0.84); g.fillRect(i * 3 * devicePixelRatio, (h - y) / 2, 2 * devicePixelRatio, y); });
}
function place() {
  const d = W.x.length / RATE, p = t => t / d * 100 + '%', L = W.b - W.a, v = store.get(SPEED); $('d-a').style.left = p(W.a); $('d-b').style.left = p(W.b); $('d-in').style.left = p(W.a); $('d-in').style.right = 100 - W.b / d * 100 + '%';
  for (const [b, t] of [['d-a', W.a], ['d-b', W.b]]) { $(b).setAttribute('aria-valuemin', 0); $(b).setAttribute('aria-valuemax', Math.round(d)); $(b).setAttribute('aria-valuenow', Math.round(t)); $(b).setAttribute('aria-valuetext', time(t)); }
  $('d-raz').textContent = L > d - 0.3 ? `Ves posnetek, ${time(d)}` : `Od ${time(W.a)} do ${time(W.b)}`; $('d-s').textContent = (v ? `Prepis bo trajal približno ${mins(L * v)}. ` : '') + (W.info || '');
}
const mins = s => (s < 50 ? Math.max(5, Math.round(s / 5) * 5) + ' sekund' : s < 90 ? 'minuto' : `${Math.round(s / 60)} min`);
for (const [id, k] of [['d-a', 'a'], ['d-b', 'b']]) {
  const E = $(id), set = t => { const d = W.x.length / RATE; if (k === 'a') W.a = Math.max(0, Math.min(t, W.b - 3)); else W.b = Math.min(d, Math.max(t, W.a + 3)); place(); }; E.onpointerdown = e => { if (!W?.x) return; E.setPointerCapture(e.pointerId); E.onpointermove = m => { const r = $('d-val').getBoundingClientRect(); set((m.clientX - r.left) / r.width * W.x.length / RATE); }; }; E.onpointerup = E.onpointercancel = () => (E.onpointermove = null); E.onkeydown = e => { const s = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]; if (s && W?.x) { e.preventDefault(); set(W[k] + s); } };
}
$('d-play').onclick = () => { if (au.paused) { au.currentTime = W.a; au.playbackRate = 1; au.play().catch(() => {}); } else au.pause(); };
const kaz = () => { if (document.body.dataset.v !== 'dela' || !W?.x) return; $('d-kaz').style.opacity = au.paused ? 0 : 1; $('d-kaz').style.left = au.currentTime / (W.x.length / RATE) * 100 + '%'; if (!au.paused && au.currentTime >= W.b) au.pause(); $('d-play').innerHTML = ic(au.paused ? 'igraj' : 'premor'); $('d-play').setAttribute('aria-label', au.paused ? 'Predvajaj izsek' : 'Ustavi'); };
au.addEventListener('play', () => { const f = () => { kaz(); if (!au.paused) requestAnimationFrame(f); }; f(); }); au.addEventListener('pause', kaz);
function stopWork() { W?.w?.terminate(); W?.lock?.release?.().catch(() => {}); if (W) W.w = W.lock = null; $('dela').classList.remove('tece'); $('d-pr').hidden = true; $('d-s').hidden = false; }
$('d-stop').onclick = () => { stopWork(); place(); };
$('d-go').onclick = async () => {
  au.pause(); const me = W, w = (W.w = new Worker(WORKER, { type: 'module' })), t0 = performance.now(); $('dela').classList.add('tece'); $('d-pr').hidden = false; $('d-s').hidden = true; const bar = p => { $('d-pr').querySelector('i').style.width = p * 100 + '%'; $('d-pr').querySelector('.mer').setAttribute('aria-valuenow', Math.round(p * 100)); }; bar(0); $('d-kaj').textContent = 'Pripravljam …'; $('d-cas').textContent = 'Stran naj ostane odprta.';
  navigator.wakeLock?.request('screen').then(l => (W === me && W.w ? (W.lock = l) : l.release())).catch(() => {}); const fail = m => { stopWork(); place(); $('d-s').textContent = m; };
  w.onerror = e => { e.preventDefault(); fail('Prepis se je ustavil. Morda je zmanjkalo pomnilnika, poskusi s krajšim izsekom.'); };
  let toni = false; w.onmessage = async ({ data: m }) => {
    if (W !== me) return; const L = W.b - W.a;
    if (m.t === 'prenos') { if (toni) return void ($('d-kaj').textContent = 'Iščem dobe in takte …'); bar(m.p); $('d-kaj').textContent = `Nalagam mrežo za prepoznavanje tonov, ${Math.round(m.p * 100)} %`; }
    else if (m.t === 'prepis') { bar(m.p); toni = m.p >= 0.94; $('d-kaj').textContent = toni ? 'Iščem dobe in takte …' : `Prepisujem, ${Math.round(m.p * 100)} %`; if (m.p > 0.06 && m.s) $('d-cas').textContent = `Še približno ${mins(m.s / m.p * (1 - m.p))}. Stran naj ostane odprta.`; }
    else if (m.t === 'napaka') fail(m.m);
    else if (m.t === 'prepisano') { const s = (performance.now() - t0) / 1000; store.set(SPEED, +(s / L).toFixed(3)); const n = { id: W.r.id, rid: W.r.id, s: W.r.s || '', vid: W.r.vid || '', t: W.r.n, by: W.r.by || '', a: W.a, d: L, at: Date.now(), v: 1, set: {}, ...m.r }; stopWork(); navigator.storage?.persist?.().catch(() => {}); try { await put(n); } catch (e) { toast(e.message); } show(n); }
  };
  const x = W.x.slice(Math.floor(W.a * RATE), Math.ceil(W.b * RATE)); w.postMessage({ t: 'prepis', x, threads: (h => (h > 11 ? Math.min(12, h - 4) : h > 4 ? 4 : h))(navigator.hardwareConcurrency || 2) }, [x.buffer]);
};

// ---------- Notni list ----------
let n = null, M = null, w = null, EL = new Map(), BAR = [], id = 0, sel = null, src = 'zvok', speed = 1, loop = 0, from = 0, tap = null, pages = 0; const piano = new Piano(), list = $('list'), now = () => (src === 'zvok' ? au.currentTime - n.a : piano.now), playing = () => (src === 'zvok' ? !au.paused : piano.on), SIZES = [34, 40, 48];
const send = (t, m = {}) => w.postMessage({ t, ...m });
async function show(x) {
  stopWork(); n = x; n.set ||= {}; view('note'); sel = tap = null; loop = 0; speed = 1; src = 'zvok'; $('ton').hidden = $('n-hint').hidden = $('n-pdf').hidden = $('ak').hidden = true; list.innerHTML = '<p style="padding:24px;color:#444">Pišem note …</p>'; title(); const r = await rec(n.rid).catch(() => null); setAudio(r?.b); n.has = !!r; if (!r) src = 'klavir'; piano.t = 0; bar();
  if (!w) { w = new Worker(WORKER, { type: 'module' }); w.onmessage = e => got(e.data); w.onerror = e => { e.preventDefault(); list.innerHTML = '<p style="padding:24px;color:#444">Not ni bilo mogoče narisati. Osveži stran in poskusi znova.</p>'; w = null; }; } send('odpri', { notes: n.notes, pedal: n.pedal, A: n.A, dur: n.d, U: n.U }); write();
}
const title = () => { $('n-t').textContent = n.t; $('n-b').textContent = M && M.of === n.id ? `${(M.sh && TWIN[key()]) || KEYS[key()].full}, ${meter()}, ♩${M.tri ? '.' : ''} = ${Math.round(M.tempo)}` : ''; };
const key = () => { const k = M.keys[0][1]; return (k > 11 ? 12 : 0) + (((k + (n.set.shift || 0)) % 12) + 12) % 12; }, meter = () => (M.tri ? `${M.usual * 3}/8` : `${M.usual}/4`);
const write = () => send('zapis', { set: n.set, title: n.t, by: n.by }), save = () => put(n).catch(e => toast(e.message));
function draw() { id++; pages = 0; const W = list.clientWidth; send('risi', { width: W, height: Math.max(700, list.clientHeight * 1.4), scale: SIZES[n.set.vel ?? (W > 900 ? 2 : 1)] , id }); }
function got(m) {
  if (m.t === 'napaka' && m.at === 'izvoz') { $('n-pdf').disabled = false; $('n-pdf').textContent = 'PDF'; toast(m.m); return; } if (m.t === 'napaka') { list.innerHTML = `<p style="padding:24px;color:#444">${esc(m.m)}</p>`; return; }
  if (m.t === 'zapisano') { M = { ...m.r, of: n.id }; n.mat = m.r.mat; save(); $('n-pdf').hidden = false; chordsOf(); if (M.fresh !== n.id) { M.fresh = n.id; rec(n.rid).then(r => { if (r?.dat && r.k !== n.mat.k) putRec({ ...r, k: n.mat.k }); }).catch(() => {}); } M.by = new Map(M.notes.map(x => [x[0], x])); piano.load(M.notes.map(x => ({ s: x[1], e: x[2], p: x[3], v: x[4] })), n.pedal, n.set.shift || 0); title(); if (!M.sure && !n.set.tap && !n.set.m && !n.set.ok) hint(); else $('n-hint').hidden = true; draw(); }
  else if (m.t === 'strani') { if (m.id !== id) return; pages = m.n; const top = list.scrollTop; EL = new Map(); BAR = []; list.innerHTML = '<div id="takt" style="opacity:0"></div>' + Array.from({ length: m.n }, (_, i) => `<div class="str caka" data-i="${i}" style="min-height:${list.clientHeight}px"></div>`).join(''); list.scrollTop = top; paint(); send('stran', { i: 0, id }); }
  else if (m.t === 'stran') { if (m.id !== id) return; const E = list.querySelector(`[data-i="${m.i}"]`); E.innerHTML = m.svg; E.classList.remove('caka'); E.style.minHeight = ''; for (const g of E.querySelectorAll('g.note')) { const k = parseInt(g.id.slice(1)); if (!EL.has(k)) EL.set(k, []); EL.get(k).push(g); } for (const g of E.querySelectorAll('g.measure')) BAR.push(g); if (m.i + 1 < pages) send('stran', { i: m.i + 1, id }); if (sel != null) mark(); follow(true); }
  else if (m.t === 'izvoz') give(m);
}
// Akord, ki zveni zdaj, je vedno na vrhu, ob njem naslednji
let CH = [], ci = -2; function chordsOf() { const m = n.mat, d = n.set.shift || 0, k = key(), at = q => { const i = Math.min(m.sec.length - 2, Math.floor(q)); return m.sec[i] + (m.sec[i + 1] - m.sec[i]) * (q - i); }; CH = m.ch.map(([q, c]) => [at(q), chordLabel({ r: mod(c.r + d, 12), q: c.q, b: c.b < 0 ? -1 : mod(c.b + d, 12) }, k, M.sh)]); ci = -2; $('ak').hidden = !CH.length; }
function chordNow(t) { let i = -1; while (CH[i + 1] && CH[i + 1][0] <= t + 0.06) i++; if (i < 0 && CH[0]?.[0] - t < 1.5) i = 0; if (i === ci) return; ci = i; ribbon($('ak'), CH.map(c => c[1]), i); }
let rt = 0, rw = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (document.body.dataset.v === 'note' && M && list.clientWidth !== rw) { rw = list.clientWidth; draw(); } }, 250); }).observe(list);
function hint() { const H = $('n-hint'); H.innerHTML = `<span>Tempo na posnetku niha, zato takti morda niso prav razdeljeni.</span><button class="b" data-tap>Natapkaj takte</button><button class="ic" data-ok aria-label="Skrij">${ic('x')}</button>`; H.hidden = false; H.onclick = e => { if (e.target.closest('[data-tap]')) tapping(); else if (e.target.closest('[data-ok]')) { H.hidden = true; n.set.ok = 1; save(); } }; }

// ---------- Predvajanje ----------
let lit = new Set(), lastBar = -1, moved = 0; const barAt = t => { let a = 0, z = M.bars.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (M.bars[m][0] <= t + 0.03) a = m; else z = m - 1; } return a; }, len = () => Math.max(n.d, 1);
function bar() { $('g-src').textContent = src === 'zvok' ? 'Posnetek' : 'Klavir'; $('g-src').classList.toggle('on', src !== 'zvok'); $('g-v').textContent = num(speed, speed % 1 ? (speed * 10 % 1 ? 2 : 1) : 0) + '×'; $('g-v').classList.toggle('on', speed !== 1); $('g-p').innerHTML = ic(playing() ? 'premor' : 'igraj'); $('g-p').setAttribute('aria-label', playing() ? 'Ustavi' : 'Predvajaj'); $('g-z').setAttribute('aria-pressed', !!loop); $('g-z').innerHTML = loop ? `<span>${loop} ${loop === 1 ? 'takt' : loop === 2 ? 'takta' : 'takti'}</span>` : ic('zanka'); $('g-z').setAttribute('aria-label', loop ? `Zanka, ${loop} takti` : 'Zanka'); }
async function play() { if (playing()) return pause(); unselect(); let t = now(); if (t > len() - 0.4 || t < 0) t = 0; if (loop) { from = barAt(t); t = M.bars[from][0]; } try { if (src === 'zvok') { piano.pause(); au.currentTime = Math.max(0, n.a + t); au.playbackRate = speed; await au.play(); } else { au.pause(); await piano.play(t, speed); } } catch (e) { toast(e.name === 'NotAllowedError' ? 'Dotakni se še enkrat za predvajanje.' : 'Zvoka ni mogoče predvajati.'); } bar(); tick(); }
function pause() { au.pause(); piano.pause(); bar(); }
function seek(t) { t = Math.max(0, Math.min(len(), t)); if (src === 'zvok') au.currentTime = n.a + t; else piano.seek(t); if (loop && M) from = barAt(t); if (!playing()) paint(); }
let raf = 0; function tick() { cancelAnimationFrame(raf); if (document.body.dataset.v !== 'note') return pause(); paint(); if (playing()) raf = requestAnimationFrame(tick); else bar(); }
function paint() {
  if (!M) return; let t = now(); if (playing()) { const end = loop ? M.bars[from + loop]?.[0] ?? M.end : len(); if (t >= end - 0.01) { if (loop) { seek(M.bars[from][0]); t = M.bars[from][0]; } else { pause(); t = len(); } } } $('g-c').textContent = time(t); if (document.activeElement !== $('g-t') || playing()) $('g-t').value = t / len() * 1000; $('g-t').setAttribute('aria-valuetext', time(t));
  const on = new Set(); for (const x of M.notes) if (x[1] <= t + 0.02 && Math.max(x[2], x[1] + 0.12) > t) on.add(x[0]); for (const i of lit) if (!on.has(i)) for (const g of EL.get(i) || []) g.classList.remove('zdaj', 'r', 'l'); for (const i of on) if (!lit.has(i)) for (const g of EL.get(i) || []) g.classList.add('zdaj', M.by.get(i)[5] ? 'r' : 'l'); lit = on; chordNow(t); follow();
}
function follow(force) {
  if (!M) return; const i = barAt(now()), g = BAR[i]; if (!g) return; if (i === lastBar && !force) return; lastBar = i; const L = list.getBoundingClientRect(), r = g.getBoundingClientRect(), T = $('takt'); if (!T) return; T.style.cssText = `left:${r.left - L.left}px;top:${r.top - L.top + list.scrollTop - 4}px;width:${r.width}px;height:${r.height + 8}px;opacity:1`;
  if (playing() && performance.now() - moved > 2500) { const y = r.top - L.top; if (y < 8 || y + r.height > L.height * 0.72) list.scrollTo({ top: list.scrollTop + y - Math.min(60, L.height * 0.08), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
}
for (const e of ['wheel', 'touchmove']) list.addEventListener(e, () => (moved = performance.now()), { passive: true });
$('g-p').onclick = play; $('g-t').oninput = e => seek(e.target.value / 1000 * len()); $('g-v').onclick = () => { speed = { 1: 0.75, 0.75: 0.5, 0.5: 1 }[speed]; if (src === 'zvok') au.playbackRate = speed; else if (piano.on) piano.play(piano.now, speed); else piano.v = speed; bar(); };
$('g-z').onclick = () => { loop = { 0: 1, 1: 2, 2: 4, 4: 0 }[loop]; if (loop && M) from = barAt(now()); bar(); }; $('g-src').onclick = async () => { if (!n.has) return toast('Posnetka ni več na napravi, zato igra klavir.'); const t = now(), p = playing(); pause(); src = src === 'zvok' ? 'klavir' : 'zvok'; if (src === 'zvok') au.currentTime = n.a + t; else piano.t = t; bar(); if (p) play(); }; au.addEventListener('ended', () => document.body.dataset.v === 'note' && bar());
addEventListener('keydown', e => { if (document.body.dataset.v !== 'note' || !$('sheet').hidden || /INPUT|SELECT|BUTTON|A/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); play(); } else if (e.key === 'ArrowLeft') seek(M.bars[Math.max(0, barAt(now()) - 1)][0]); else if (e.key === 'ArrowRight') seek(M.bars[Math.min(M.bars.length - 1, barAt(now()) + 1)][0]); });

// ---------- Popravki tonov ----------
const NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'], FLAT = { 1: 'Des', 3: 'Es', 6: 'Ges', 8: 'As' }, pitch = p => { const flat = [1, 3, 5, 6, 8, 10].includes(key() % 12) && key() < 12 || key() > 11 && [0, 2, 3, 5, 7, 10].includes(key() - 12); return (flat && FLAT[p % 12]) || NAMES[p % 12]; };
list.onclick = e => { if (!M || tap) return; const g = e.target.closest('g.note'), b = e.target.closest('g.measure'); if (g) { const i = parseInt(g.id.slice(1)), x = M.by.get(i); if (!x) return; seek(x[1]); if (!playing()) { sel = i; mark(); tone(); } } else { unselect(); if (b) { const i = BAR.indexOf(b); if (i >= 0) seek(M.bars[i][0]); } } };
function mark() { for (const g of list.querySelectorAll('.izb')) g.classList.remove('izb'); for (const g of EL.get(sel) || []) g.classList.add('izb'); }
function unselect() { if (sel == null) return; sel = null; mark(); $('ton').hidden = true; }
function tone() { const x = M.by.get(sel), T = $('ton'); if (!x) return unselect(); T.innerHTML = `<b>${pitch(x[3] + (n.set.shift || 0))}</b><button class="b" data-h>V ${x[5] ? 'levo' : 'desno'} roko</button><button class="b" data-p="-1">Nižje</button><button class="b" data-p="1">Višje</button><button class="ic" data-d aria-label="Izbriši ton">${ic('kos')}</button><button class="ic" data-q aria-label="Zapri">${ic('x')}</button>`; T.hidden = false; T.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('q' in b.dataset) return unselect(); const i = sel; if ('h' in b.dataset) edit(E => { (E.h ||= {})[i] = x[5] ? 'l' : 'r'; }); else if (b.dataset.p) edit(E => { (E.p ||= {})[i] = (E.p[i] || 0) + +b.dataset.p; }); else { edit(E => { (E.d ||= []).push(i); }, 'Ton je izbrisan.'); unselect(); } }; }
function edit(f, msg) { const old = structuredClone(n.set); n.set.ed ||= {}; f(n.set.ed); change(old, msg); }
function change(old, msg) { save(); write(); if (msg) toast(msg, () => { n.set = old; save(); write(); }); }

// ---------- Popravi zapis ----------
// Nazaj v aplikacijo: če si prišel od tam, korak nazaj, da v zgodovini ne nastajajo nove strani
const HOME = './' + (TEST ? '?preizkus' : ''), came = document.referrer && new URL(document.referrer).pathname.replace(/index\.html$/, '') === new URL('./', location.href).pathname; for (const a of document.querySelectorAll('a[href="./"]')) { a.href = HOME; a.onclick = e => { if (came) { e.preventDefault(); history.back(); } }; }
const lesson = () => { pause(); let ok = came; if (ok) try { localStorage.setItem('kolo-uci', Date.now() + '|' + n.id); } catch { ok = false; } ok ? history.back() : location.replace(HOME + (TEST ? '&' : '?') + 'uci=' + n.id); };
$('n-set').onclick = () => { if (!M) return; pause(); unselect(); settings(); };
function settings() {
  const s = n.set, k = key(), mol = k > 11, K = KEYS.map((x, i) => [i, x.full]).filter(([i]) => (i > 11) === mol), base = M.keys[0][1], T = s.m ? (s.tri ? s.m * 3 + '/8' : s.m + '/4') : '', b = (g, L, on) => `<div class="vkup" data-g="${g}">${L.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(v) === String(on)}">${t}</button>`).join('')}</div>`, h = s.half || 1, bpm = M.tempo / h;
  sheet(head('Popravi zapis') + `<h3>Takt</h3>${b('m', [['', 'Samo'], ['3/4', '3/4'], ['4/4', '4/4'], ['6/8', '6/8'], ['12/8', '12/8']], T)}<h3>Prva doba v taktu</h3><div class="vkup" data-g="o"><button data-v="-1">Dobo prej</button><button data-v="1">Dobo kasneje</button></div><h3>Tempo zapisa</h3>${b('half', [[0.5, Math.round(bpm / 2)], [1, Math.round(bpm)], [2, Math.round(bpm * 2)]], h)}<p class="m" style="margin-top:6px">Zveni enako, le da so note pol daljše ali pol krajše.</p><div class="row"><button class="b grow" data-tap>${s.tap ? 'Natapkaj takte znova' : 'Natapkaj takte'}</button>${s.tap ? '<button class="b" data-notap>Brez tapkanja</button>' : ''}</div>
  <h3>Zapiši v tonaliteti</h3><select class="f" id="s-k" aria-label="Zapiši v tonaliteti">${K.map(([i, t]) => `<option value="${i}"${i === k ? ' selected' : ''}>${t}${i === base ? ', kot na posnetku' : ''}</option>`).join('')}</select><h3>Predznaki na posnetku</h3><select class="f" id="s-b" aria-label="Predznaki na posnetku"><option value="">Samodejno: ${KEYS[M.keys[0][1]].full}</option>${ORDER.map(x => `<option value="${x.i}"${s.k === x.i ? ' selected' : ''}>${x.full}</option>`).join('')}</select>
  <h3>Velikost</h3>${b('vel', [[0, 'Male'], [1, 'Srednje'], [2, 'Velike']], s.vel ?? (list.clientWidth > 900 ? 2 : 1))}<div style="margin-top:14px"><button class="sw" role="switch" id="s-c" aria-checked="${!s.brez}"><span>Akordi nad notami</span></button><button class="sw" role="switch" id="s-p" aria-checked="${!!s.ped}"><span>Oznake za pedal</span></button></div>${s.ed ? '<div class="row"><button class="b" data-raw>Zavrzi popravke tonov</button></div>' : ''}`, E => {
    E.onclick = e => { const x = e.target.closest('button'); if (!x) return; const g = x.parentElement.dataset.g, v = x.dataset.v; if ('x' in x.dataset) return shut(); if ('tap' in x.dataset) { shut(); return tapping(); } const old = structuredClone(n.set);
      if ('notap' in x.dataset) delete n.set.tap; else if ('raw' in x.dataset) delete n.set.ed; else if (x.id === 's-p') n.set.ped = n.set.ped ? 0 : 1; else if (x.id === 's-c') n.set.brez = n.set.brez ? 0 : 1; else if (g === 'm') { const [a, c] = v.split('/'); if (!v) { delete n.set.m; delete n.set.tri; } else { n.set.m = c === '8' ? a / 3 : +a; n.set.tri = c === '8'; } } else if (g === 'o') n.set.o = (n.set.o || 0) + +v; else if (g === 'half') n.set.half = +v; else if (g === 'vel') { n.set.vel = +v; save(); draw(); for (const y of x.parentElement.children) y.setAttribute('aria-pressed', y === x); return; } else return;
      change(old); shut(); };
    $('s-k').onchange = e => { const d = (((+e.target.value - base) % 12) + 12) % 12; n.set.shift = d > 6 ? d - 12 : d; change(); shut(); }; $('s-b').onchange = e => { if (e.target.value === '') delete n.set.k; else n.set.k = +e.target.value; change(); shut(); };
  });
}
// Človek pove, kje je ena: ob posnetku se dotakne na vsako prvo dobo
function tapping() {
  if (!n.has) return toast('Za tapkanje je potreben posnetek, ki ga na napravi ni več.'); pause(); unselect(); src = 'zvok'; speed = 1; loop = 0; au.playbackRate = 1; tap = []; const T = $('ton'); $('n-hint').hidden = true; T.hidden = false; T.innerHTML = '<div id="tap" class="grow"><span id="tp-s">Predvajaj in se dotakni na vsako prvo dobo v taktu.</span><button class="b w" id="tp-b">Predvajaj</button><div class="row sb" style="margin:0"><button class="b" id="tp-x">Prekliči</button><button class="b" id="tp-k" disabled>Končaj</button></div></div>';
  const end = () => { pause(); tap = null; T.hidden = true; T.innerHTML = ''; }; $('tp-x').onclick = end; $('tp-b').onpointerdown = e => { e.preventDefault(); hit(); }; $('tp-b').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hit(); } };
  const hit = async () => { if (!playing()) { tap = []; seek(0); $('tp-b').textContent = 'Ena'; await play(); return; } tap.push(+(now() - 0.03).toFixed(3)); $('tp-s').textContent = `Taktov: ${tap.length}. Ko končaš, se preostali poravnajo sami.`; $('tp-k').disabled = tap.length < 3; };
  $('tp-k').onclick = () => { const L = tap; end(); const old = structuredClone(n.set); delete n.set.m; delete n.set.o; delete n.set.half; n.set.tap = L; change(old, `Takti so poravnani na ${L.length} dotikov.`); }; bar();
}

// ---------- Shrani ----------
$('n-out').onclick = () => { if (!M) return; pause(); unselect(); const row = (e, t, m, c = '') => `<button class="vr" data-e="${e}"${c}><span class="grow"><b>${t}</b>${m ? `<span class="m">${m}</span>` : ''}</span></button>`; sheet(head('Shrani') + row('pdf', 'PDF', 'A4, akord nad vsakim taktom') + row('xml', 'MusicXML', 'za MuseScore in druge programe za note') + row('midi', 'MIDI', 'točno tako, kot je bilo zaigrano') + row('ime', 'Naslov in izvajalec', 'izpišeta se na vrhu PDF-ja') + row('uci', 'Vadi po delih', 'desna, leva, obe, v tempu') + row('brisi', 'Izbriši te note', 'posnetek ostane', ' style="color:var(--bad)"'), E => { E.onclick = async e => { const x = e.target.closest('button'); if (!x) return; shut(); const k = x.dataset.e; if (k === 'pdf') print_(); else if (k === 'xml' || k === 'midi') send('izvoz', { kind: k }); else if (k === 'ime') naming(); else if (k === 'uci') lesson(); else if (k === 'brisi') { const o = n; await kill(o.id).catch(() => {}); pause(); await start(); toast('Note so izbrisane.', async () => { await put(o); show(o); }); } }; }); };
function naming() { sheet(head('Naslov in izvajalec') + `<form id="s-i"><h3>Naslov</h3><input class="f p" id="s-t" maxlength="90" value="${esc(n.t)}"><h3>Izvajalec</h3><input class="f p" id="s-by" maxlength="90" placeholder="Kdo igra na posnetku" value="${esc(n.by)}"><div class="row"><button class="b w grow">Shrani</button></div></form>`, E => { E.onclick = e => { if (e.target.closest('[data-x]')) shut(); }; $('s-i').onsubmit = e => { e.preventDefault(); n.t = $('s-t').value.trim() || n.t; n.by = $('s-by').value.trim(); save(); title(); write(); shut(); }; }); }
const NAME = () => n.t.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Note', touch = () => matchMedia('(pointer:coarse)').matches;
$('n-pdf').onclick = () => { if (M) { pause(); unselect(); print_(); } };
function print_() { const B = $('n-pdf'); if (B.disabled) return; B.disabled = true; B.textContent = 'Pišem …'; send('izvoz', { kind: 'pdf' }); }
function give({ kind, data, n: pages_ }) {
  if (kind === 'pdf') { $('n-pdf').disabled = false; $('n-pdf').textContent = 'PDF'; } const T = { pdf: ['pdf', 'application/pdf'], midi: ['mid', 'audio/midi'], xml: ['musicxml', 'application/vnd.recordare.musicxml+xml'] }[kind], f = new File([data], `${NAME()}.${T[0]}`, { type: T[1] }), can = touch() && navigator.canShare?.({ files: [f] }); if (!can) return down(f);
  // Na telefonu izbereš: shrani na napravo ali pošlji v drugo aplikacijo
  sheet(head(kind === 'pdf' ? 'PDF je pripravljen' : f.name) + `<p class="m">${esc(f.name)}${pages_ ? `, ${pages_} ${pages_ === 1 ? 'stran' : 'strani'}` : ''}</p><div class="row"><button class="b w grow" data-s>Shrani na napravo</button><button class="b grow" data-d>Pošlji ali odpri v …</button></div>`, E => { E.onclick = e => { const x = e.target.closest('button'); if (!x) return; if ('s' in x.dataset) down(f); else if ('d' in x.dataset) navigator.share({ files: [f] }).catch(e => e.name !== 'AbortError' && down(f)); shut(); }; });
}
function down(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); toast('Shranjeno: ' + f.name); }

// Odpre se s posnetkom (#r=…) ali z izbiro
const go = () => { const r = new URLSearchParams(location.hash.slice(1)).get('r'); if (r) choose(+r); else start(); }; addEventListener('hashchange', go); addEventListener('pagehide', () => { au.pause(); piano.pause(); }); if (TEST) globalThis.NOTE = { get n() { return n; }, get M() { return M; }, get EL() { return EL; }, get BAR() { return BAR; }, piano, au, show, put, get, putRec, now, W: () => W };
navigator.serviceWorker?.register('sw.js').catch(() => {}); go();
