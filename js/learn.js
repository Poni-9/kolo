// Vadnica: za vsako pesem in vsak posnetek pokaže stopnje od najlažje do »točno po posnetku« in vodi skozi njih. Ista je na svoji strani in sredi današnje vaje.
import { S, dev, dirty, song, songs, piano, put, same, esc, step, stage } from './store.js';
import { KEYS, ORDER, chordEn } from './theory.js';
import { PATTERNS, pattern } from './patterns.js';
import { LEFT, sk, climb } from './skills.js';
import { chart, listen } from './brain.js';
import { TUNES2 } from '../data/melodije.js';
import { fromChords, fromTune, fromScore, easier, into, fitsMeter, DESNA } from './material.js';
import { Lesson, STEPS, FULL } from './lesson.js';
import { Watch } from './watch.js';
import { scores, scoresOf, assign, audioOf } from './scores.js';
import { $, ic, page, go, hook, sheet, shut, toast, outside } from './ui.js';

const kinds = {}; let L = null, now = null, cur = null, guest = null; // now: { s: pesem, n: prepis, v: stopnja, k: tonaliteta }; guest: vaja, ki je vadnico vzela k sebi
const PR = () => (S.uc.vd ||= {}), own = () => (S.dev.vz ||= {}), here = () => page() === 'uci' || !!guest?.isConnected;
// Vzorec leve roke za to pesem: izbran pri tej pesmi, sicer najtežji, ki že gre, in sodi v takt
const best = (m, id) => { const F = LEFT.filter(p => fitsMeter(p, m)), w = own()[id]; if (w && F.some(p => p.id === w)) return w; const K = F.filter(p => sk('l:' + p.id).l > 1); return (K.pop() || F.find(p => p.id === 'balada') || F[0] || PATTERNS[0]).id; };

// ---------- Stopnje pesmi ----------
export function variants(s, N = s ? scoresOf(s.id) : []) {
  const V = [], T = s && TUNES2[s.id], m = s?.ch?.m || 4;
  if (T) { const p = best(T.m, s.id), tune = o => k => fromTune(s.id, s.t, T, k, o); V.push({ v: 'mel1', n: 'Melodija in bas', make: tune({ left: 'bas' }) }, { v: 'mel2', n: 'Z levo roko: ' + pattern(p).n.toLowerCase(), left: 1, make: tune({ left: p }) }, { v: 'mel3', n: 'Polna desna', left: 1, make: tune({ left: p, thick: 1 }) }); }
  for (const x of N) if (x.mat) { const a = N.length > 1 ? `, posnetek ${N.indexOf(x) + 1}` : ''; for (const [l, n] of [[1, 'Melodija in bas'], [2, 'Brez okraskov'], [3, 'Točno po posnetku']]) V.push({ v: `pos${l}:${x.id}`, n: n + a, rec: x, make: k => { const M = fromScore(x); return { ...into(easier(M, l), k), lv: l, moved: k !== M.k }; } }); }
  if (s?.ch && !T) { const p = best(m, s.id), ch = (left, right) => k => fromChords({ ch: s.ch, id: s.id, t: s.t, k: s.k }, k, { left, right }); V.push({ v: 'spr1', n: 'Bas in akordi', make: ch('bas', 'drzi') }, { v: 'spr2', n: 'Akord na dobo', make: ch('bas', 'dobe') }); if (LEFT.some(q => fitsMeter(q, m))) V.push({ v: 'spr3', n: 'Z levo roko: ' + pattern(p).n.toLowerCase(), left: 1, make: ch(p, own()[s.id + ':d'] || 'drzi') }); }
  // Izvedba pianista z YouTuba: brez not, frazo za frazo na uho
  const v = s && video(s); if (v) V.push({ v: 'vid:' + v.i, n: 'Po izvedbi', vid: v, make: () => ({ id: `${s.id}:vid:${v.i}`, song: s.id, vid: { ...v }, ear: s.ear?.[v.i], k: s.k >= 0 ? s.k : 0 }) });
  return V;
}
const video = s => { const L = piano(s); return L.find(v => v.i === own()[s.id + ':v']) || L[0]; };
const id = v => (now.n && !now.s ? 'n' + now.n.id : now.s.id) + '|' + v;
export const finished = key => !!PR()[key]?.z;
// Kdor že zna igrati, začne pri najpopolnejši stopnji: točno po posnetku, po izvedbi pianista, cela melodija z levo roko. Lažje so na izbiro.
const RICH = ['pos3', 'vid', 'mel3', 'mel2', 'spr3'], rich = (V, key) => RICH.map(p => V.find(x => x.v.startsWith(p) && !finished(key(x.v)))).find(Boolean) || V.find(x => !finished(key(x.v)));
// Kaj iz vadnice sodi h koraku pesmi. free: melodija je znana, zato vadnica vodi del za delom in korake šteje sama
export function lessonFor(s, l, key) {
  const W = variants(s), f = (...P) => P.map(v => W.find(x => x.v === v || (v.endsWith(':') && x.v.startsWith(v)))?.v).find(Boolean), full = f('mel1', 'pos1:'); if (full && l < 4) return { v: full, free: 1 };
  const v = [f('vid:'), f('spr1'), f('spr1'), f('spr1'), f('mel2', 'pos2:', 'spr3'), f('mel3', 'pos3:'), f('mel2', 'pos1:', 'spr3', 'spr1'), null][l]; return v ? { v, ...(l === 0 ? { step: 0 } : l === 2 ? { step: 1 } : l === 3 ? { part: 99 } : l === 6 ? { key } : {}) } : null;
}
// Kje si pri tej pesmi, z besedo: na gumbu pri pesmi in v načrtu dneva
export function where(s) { const V = variants(s), x = rich(V, v => s.id + '|' + v); if (!V.length) return ''; if (!x) return 'vse stopnje gredo'; const r = PR()[s.id + '|' + x.v], k = r?.p?.filter(b => b === FULL).length || 0; return r?.n > 1 && r.p.some(Boolean) ? `${x.n}: ${k} od ${r.n} delov` : x.n; }
export const resume = () => { const d = S.dev.vd; return d && (d.s ? song(d.s) && !song(d.s).del : d.n) ? d : null; };
export const learning = () => [...new Set(Object.keys(PR()).map(k => k.split('|')[0]))].map(song).filter(s => s && !s.del && where(s) !== 'vse stopnje gredo').sort((a, b) => (b.lt || 0) - (a.lt || 0));

// ---------- Stran ----------
export function initLearn() {
  hook('uci', { enter(a) { release(); open(a || resume() || { id: S.dev.cs }); }, leave() { L?.stop(); } });
  $('u-m').onclick = e => { const b = e.target.closest('[data-v]'); if (b) pick(b.dataset.v); }; $('u-n').onclick = () => cur && settings(); $('u-k').onchange = e => { now.k = +e.target.value; now.set = 1; load(); };
  $('u-0').onclick = e => { const b = e.target.closest('[data-a]'), s = now?.s; if (!b) return; const a = b.dataset.a; if (a === 'akordi') go('pesem', { id: s.id, tab: 'akordi' }); else if (a === 'posn') go('pesem', { id: s.id, tab: 'posn', play: 1 }); else if (a === 'note') transcribe(); else if (a === 'pesmi') go('pesmi'); else if (a === 'gemini') write(); };
  scores().catch(() => {});
}
// Vadnica sredi vodene vaje: njeni deli se preselijo tja in ob koncu nazaj
export function mount(host, a) { release(); kinds.vid?.shut(); guest = host; host.innerHTML = '<div class="uvrh"></div>'; host.firstChild.append($('u-m'), $('u-kl'), $('u-n')); host.append($('u-x'), $('u-0')); return open(a); }
export function release() { if (!guest) return; L?.stop(); kinds.vid?.shut(); guest = null; $('uci').querySelector('.top').append($('u-kl'), $('u-n')); $('uci').querySelector('.in').append($('u-m'), $('u-x'), $('u-0')); }
// Prepis v note je na svoji strani, ker rabi več jeder procesorja
export const transcribe = r => outside('note.html' + (new URLSearchParams(location.search).has('preizkus') ? '?preizkus' : '') + (+r ? '#r=' + r : ''));

async function open(a) {
  if (a.video && a.id) { own()[a.id + ':v'] = a.video; dirty(true); } const s = song(a.id || a.s), all = await scores().catch(() => []); if (!here()) return; const n = a.n ? all.find(x => x.id === +a.n) : null, z = s || (n?.s && song(n.s)) || null, N = z ? scoresOf(z.id) : n ? [n] : []; now = { a, s: z, n, N, k: a.key ?? null, set: a.key != null };
  const V = (now.V = variants(now.s, now.N)), w = S.dev.vd, back = w && (now.s ? w.s === now.s.id : w.n === n?.id) ? w.v : ''; $('u-t').textContent = now.s?.t || n?.t || 'Vadnica'; $('u-0').innerHTML = ''; $('u-x').hidden = !V.length; $('u-m').hidden = V.length < 2; $('u-n').hidden = !V.length;
  const ask = now.s && !now.s.ch && !TUNES2[now.s.id] && S.dev.gkey && navigator.onLine && !now.s.chx; if (!V.length) { L?.stop(); cur = null; $('u-kl').hidden = true; return ask ? write() : empty(); } if (ask) write(true);
  const from = (a.v && V.find(x => x.v === a.v || x.v.startsWith(a.v))) || (n && !a.v && V.find(x => x.rec === n && !finished(id(x.v)))), next = rich(V, id) || V[V.length - 1]; now.v = (from || V.find(x => x.v === back && !finished(id(x.v))) || next).v; load(a);
  // Prepis brez pesmi: če ga po naslovu prepozna, ponudi, da sodita skupaj
  if (n && !now.s && !n.no) { const g = same(n.t); if (g) { n.no = 1; toast(`Dodam k pesmi ${g.t}?`, () => tie(n, g.id), 'Dodaj'); } }
}
function empty(why = '') {
  const s = now.s, b = (a, t, w) => `<button class="b${w ? ' w' : ''}" data-a="${a}">${t}</button>`;
  $('u-0').innerHTML = s ? `<div class="kart"><h3>${why ? 'Vadnice še ni' : 'Za to pesem rabim akorde'}</h3><p class="m">${esc(why) || 'Iz njih sestavim vadnico: bas, akordi in leva roka, v vsaki tonaliteti. Še bolje je iz posnetka: takrat dobiš tudi melodijo, točno tako, kot je zaigrana.'}</p><div class="row">${S.dev.gkey ? b('gemini', 'Gemini naj jih napiše', 1) : b('akordi', 'Vpiši akorde', 1)}${b('note', 'Iz posnetka')}${b('posn', 'Poslušaj izvedbo')}</div>${S.dev.gkey ? '' : '<p class="m" style="margin-top:10px">Z Gemini ključem jih aplikacija napiše sama. Dodaš ga v Nastavitvah.</p>'}</div>` : `<div class="kart"><h3>Izberi pesem</h3><p class="m">Vsaka pesem z akordi ima svojo vadnico.</p><div class="row">${b('pesmi', 'Pesmi', 1)}${b('note', 'Iz posnetka')}</div></div>`;
}
// Vadnica se pripravi sama: Gemini napiše akorde, aplikacija iz njih sestavi stopnje
async function write(quiet) {
  const me = now, s = me.s; if (!quiet) $('u-0').innerHTML = '<div class="kart" role="status"><h3>Pripravljam vadnico</h3><p class="m">Gemini piše akorde te pesmi. Traja kakšnih deset sekund.</p></div>';
  try { const ch = await chart(s); put(s.id, { ch, ...(s.k < 0 ? { k: ch.k, ks: 'g' } : {}) }); if (now !== me || !here()) return; if (!quiet) return open(me.a); me.s = song(s.id); me.V = variants(me.s, me.N); chips(); toast('Akordi so pripravljeni.', () => pick('spr1'), 'Bas in akordi'); } catch (e) { put(s.id, { chx: e.code ? 0 : 1 }, true); if (now === me && here() && !quiet) empty(e.message); }
}
const chosen = () => now.V.find(x => x.v === now.v) || now.V[0];
// Tonaliteta: posnetek v svoji; pesem, ki se je še učiš, v originalu (na začetku raje v lahkem), znana v tisti s kolesa
const light = k => { if (stage() > 2 || KEYS[k].acc < 4) return k; const F = KEYS.filter(x => x.mol === KEYS[k].mol && x.acc < 2), d = (a, b) => Math.min((a - b + 12) % 12, (b - a + 12) % 12); return F.sort((a, b) => d(a.i, k) - d(b.i, k))[0].i; };
function base(x) { if (x.rec) return x.rec.mat.k; const s = now.s, o = s.k >= 0 ? s.k : s.ch?.k ?? 0; return step(s) > 3 && S.dev.cs === s.id && KEYS[S.dev.ck].mol === KEYS[o].mol ? S.dev.ck : light(o); }
function load(a = {}) {
  const x = chosen(), k = now.set ? now.k : base(x); now.k = k; now.v = x.v; cur = x; let M; try { M = x.make(k); } catch (e) { console.error(e); toast('Te stopnje ni bilo mogoče sestaviti.'); return; } if (M.notes && !M.notes.length) { toast('V tej stopnji ni tonov.'); return; }
  $('u-k').innerHTML = ORDER.filter(y => y.mol === KEYS[k].mol).map(y => `<option value="${y.i}"${y.i === k ? ' selected' : ''}>${y.full}</option>`).join(''); $('u-kb').textContent = KEYS[k].full;
  $('u-kl').hidden = !!x.vid; chips(); const T = x.vid ? 'vid' : 'les', r = PR()[id(x.v)], P = (kinds[T] ||= new (x.vid ? Watch : Lesson)($('u-x').appendChild(document.createElement('div')), { save, done, explain, audio: audioOf, move: keep, play: keep })); if (L && L !== P) L.stop(); L = P; for (const k in kinds) kinds[k].E.hidden = kinds[k] !== L;
  L.open(M, r?.p || [], { part: a.part, step: a.step, mode: a.mode, frame: r?.f }); keep(); if (a.play) L.start();
}
const chips = () => { $('u-m').hidden = now.V.length < 2; $('u-m').innerHTML = now.V.map(y => `<button data-v="${esc(y.v)}" aria-pressed="${y.v === now.v}">${finished(id(y.v)) ? ic('kljukica') : ''}${esc(y.n)}</button>`).join(''); $('u-m').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
};
const pick = v => { now.v = v; load(); };
const keep = () => { if (!now || !cur || !L?.M) return; const h = STEPS[L.step][1].toLowerCase(), n = L.D.length, w = `${cur.n}, ${L.all ? 'cela' : n > 1 ? `del ${L.part + 1} od ${n}` : h}${n > 1 ? ', ' + h : ''}`; dev({ vd: { s: now.s?.id || '', n: now.s ? 0 : now.n?.id || 0, v: now.v, w, t: now.s?.t || now.n?.t || '' } }); };

// ---------- Napredek ----------
// Deli se naberejo do korakov pesmi: 1 melodija, 2 bas in akordi, 3 obe roki, 4 cela. Pri samih akordih melodije vadnica ne more šteti.
const WON = ['', 'Melodija gre.', 'Tudi leva gre.', 'Obe roki skupaj gresta.', 'Znaš jo. Na kolesu zdaj dobi nalogo.'];
function reached() { const l = step(now.s), all = b => L.D.every((_, i) => (L.bits(i) & b) === b), end = L.D.length > 1 ? L.whole & 12 : L.bits(0) & 8; return now.v.startsWith('spr') ? (l === 1 && all(4) ? 2 : l) : Math.max(l, end ? 4 : all(4) ? 3 : all(3) ? 2 : all(1) ? 1 : 0); }
function save(p, more) {
  PR()[id(now.v)] = { ...PR()[id(now.v)], p, ...more, n: L.D.length, u: Date.now() };
  if (now.s) { const l = step(now.s), to = reached(); climb(now.s.id, null, to); now.s = song(now.s.id); if (to > l) { toast(WON[to]); document.dispatchEvent(new CustomEvent('korak', { detail: { id: now.s.id, g: 2, l: to - 1, uci: 1 } })); } } dirty(true);
}
// Cela stopnja gre: naprej na težjo, pesem pa napreduje tudi na svoji poti
function done() {
  const k = id(now.v), i = now.V.indexOf(chosen()), n = now.V[i + 1]; PR()[k] = { ...PR()[k], z: Date.now(), u: Date.now() }; if (now.s) { const l = step(now.s), to = /^(mel|pos)2/.test(now.v) && l > 3 ? 5 : /^(mel|pos)3/.test(now.v) && l > 4 ? 6 : 0; if (to > l) { climb(now.s.id, null, to); now.s = song(now.s.id); } } dirty();
  $('u-m').querySelector('[aria-pressed=true]')?.insertAdjacentHTML('afterbegin', ic('kljukica')); toast(n ? `${chosen().n}: gre.` : 'Vse stopnje gredo. Zdaj na kolo.', n ? () => pick(n.v) : () => go('kolo'), n ? 'Naslednja stopnja' : 'Na kolo');
}
// Akordi iz prepisa v zapisu, kot ga ima vsaka pesem; po osem taktov skupaj
function chartFrom({ mat: m }) { const bars = m.bars.filter(b => b[1] === m.m); let last = m.ch[0]?.[1]; const C = bars.map(([q, n]) => { const L = m.ch.filter(x => x[0] > q - 0.01 && x[0] < q + n - 0.01), out = (L[0] && L[0][0] < q + 0.5 ? [] : [last]).concat(L.map(x => x[1])).filter(Boolean).slice(0, 4); last = L[L.length - 1]?.[1] || last; return out.map(chordEn).join(' '); }), p = []; for (let i = 0; i < C.length; i += 8) p.push({ n: `Takti ${i + 1}–${Math.min(C.length, i + 8)}`, c: C.slice(i, i + 8) }); return { k: m.k, m: m.m, bpm: Math.max(40, Math.min(240, Math.round(m.bpm))), p, tip: '', src: 'p' }; }
// Gemini posluša izvedbo in jo razdeli na odseke, za vsakega pove, kaj počneta roki
async function explain(b) {
  const s = now.s, v = cur.vid, me = now; b.disabled = true; b.lastChild.textContent = 'Gemini posluša, traja do pol minute …';
  try { const a = await listen(v, s); put(s.id, { ear: { ...song(s.id).ear, [v.i]: a } }, true); if (now === me && cur.vid === v && here()) { me.s = song(s.id); me.V = variants(me.s, me.N); load(); toast(a.d?.length > 1 ? 'Fraze zdaj sledijo delom pesmi.' : 'Opis je pripravljen.'); } } catch (e) { toast(e.message); if (b.isConnected) { b.disabled = false; b.lastChild.textContent = 'Razloži mi to izvedbo'; } }
}
// Prepis pripade pesmi: z njim gre tudi, kar je v vadnici že opravljeno
async function tie(n, sid) {
  const was = now?.s?.id || 'n' + n.id; try { await assign(n, sid); } catch { return toast('Tega ni bilo mogoče shraniti.'); } for (const l of [1, 2, 3]) { const a = `${was}|pos${l}:${n.id}`, b = `${sid || 'n' + n.id}|pos${l}:${n.id}`; if (a !== b && PR()[a]) { PR()[b] = { ...PR()[a], u: Date.now() }; delete PR()[a]; } }
  if (sid && !song(sid).ch && n.mat.ch?.length && [2, 3, 4].includes(n.mat.m)) put(sid, { ch: chartFrom(n), ...(song(sid).k < 0 ? { k: n.mat.k, ks: 'g' } : {}) });
  if (sid && !song(sid).on) climb(sid, null, step(song(sid))); dirty(); if (here()) open({ n: n.id, ...(sid ? { id: sid } : {}), v: 'pos' }); toast(sid ? `Zdaj je pri pesmi ${song(sid).t}.` : 'Zdaj ni pri nobeni pesmi.');
}
function settings() {
  const m = now.s?.ch?.m || TUNES2[now.s?.id]?.m || 4, p = cur.left ? best(m, now.s.id) : '', r = own()[now.s?.id + ':d'] || 'drzi', R = cur.rec, sw = (k, n, t, on) => `<button class="opt sw" role="switch" data-w="${k}" aria-checked="${on}"><span>${n}<span class="m">${t}</span></span></button>`, list = (i, t, O, v) => `<label style="display:block;margin-top:12px">${t}<select class="f" id="${i}">${O.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  sheet('Vadnica', `${cur.vid ? list('un-v', 'Izvedba', piano(now.s).map(x => [x.i, `${x.c.trim() || 'YouTube'}: ${x.t}`]), cur.vid.i) : ''}${cur.left ? list('un-l', 'Leva roka', LEFT.filter(x => fitsMeter(x, m)).map(x => [x.id, x.n]), p) : ''}${cur.v === 'spr3' ? list('un-d', 'Desna roka', Object.entries(DESNA), r) : ''}<div style="margin-top:12px"${cur.vid ? ' hidden' : ''}>${sw('prs', 'Prsti', 'številka na tonu pove, s katerim prstom', S.dev.prs !== 0)}${sw('met', 'Metronom', 'tolče tudi med igranjem', !!S.dev.met)}${R ? sw('ozv', 'Zvok posnetka', '»Pokaži« igra izvirni posnetek, sicer klavir', S.dev.ozv !== 0) : ''}</div>${R ? list('un-s', 'Posnetek je pri pesmi', [['', 'pri nobeni'], ...songs().filter(x => !x.del).sort((a, b) => a.t.localeCompare(b.t, 'sl')).map(x => [x.id, x.t])], R.s || '') : ''}<div class="row">${cur.vid ? '' : '<button class="b" data-ear>Kako naj te poslušam</button>'}<button class="b" data-znova>Začni to stopnjo znova</button>${R ? '<button class="b" data-list>Cel notni list in popravki</button>' : ''}</div>`, {
    click(b) { if (!b?.dataset) return; const d = b.dataset; if (d.w) { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); dev({ [d.w]: v ? 1 : 0 }); if (L.fall) L.fall.fingers = S.dev.prs !== 0; L.draw(); } else if ('ear' in d) { shut(); L.askEar(() => {}); } else if ('znova' in d) { const k = id(now.v), o = PR()[k]; delete PR()[k]; dirty(); shut(); load({ part: 0 }); toast('Začneš znova.', () => { if (o) PR()[k] = o; dirty(); load(); }); } else if ('list' in d) transcribe(R.id); },
    change(t) { if (t.id === 'un-s') { shut(); return tie(R, t.value); } if (t.id === 'un-l') own()[now.s.id] = t.value; else if (t.id === 'un-d') own()[now.s.id + ':d'] = t.value; else if (t.id === 'un-v') { own()[now.s.id + ':v'] = t.value; shut(); } else return; dirty(true); now.V = variants(now.s, now.N); load(); },
  });
}
export const lesson = () => L, chosenNow = () => ({ now, cur });
