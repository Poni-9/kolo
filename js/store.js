// Shramba: pesmi, nastavitve, prenos iz stare različice in združevanje naprav. Vse ostane na napravi.
import LIB, { EASE, HIT } from '../data/songs.js';

const TEST = new URLSearchParams(location.search).has('preizkus'); // ločena shramba, ki se ne dotakne pravih podatkov
const KEY = TEST ? 'kolo2-preizkus' : 'kolo2', SPARE = KEY + '-rezerva', OLD = 'kolo-pesmi';
export const CATS = ['Božične', 'Disney', 'Filmske', 'Slovenske', 'Rock', 'Pop', 'Večne', 'Jazz', 'Klasika'];

const SET = { keys: null, both: 0, norep: 1, snd: 1, chord: 1, task: 1, min: 20, auto: 0, wake: 1, scan: 1, f: [], u: 0 };
const DEV = { cs: null, ck: 0, tk: null, bag: [], kbag: [], gkey: '', gm: '', ykey: '', st: 'zame', clip: 0, panel: 1, scanAt: 0, scanMsg: '', use: {}, seen: {} };
// uc: učenje. vd: opravljeni deli v vadnici; st: stopnja 1–5; sk: veščine; ses: opravljene vaje; ak: hitrost akordov po tonalitetah; no: pesmi, ki jih na poti ne želiš
const UC = () => ({ st: 1, u: 0, sk: {}, ses: [], ak: {}, no: [], vd: {} });
const fresh = () => ({ v: 2, s: {}, set: { ...SET }, uc: UC(), zb: [], log: [], bad: [], ps: [], yt: { pl: '', since: 0, done: [], last: '' }, dev: { ...DEV } });
const whole = o => ({ ...fresh(), ...o, uc: { ...UC(), ...o.uc }, set: { ...SET, ...o.set }, dev: { ...DEV, ...o.dev }, yt: { ...fresh().yt, ...o.yt } });

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[đ]/g, 'd').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const bare = t => norm(String(t ?? '').replace(/\(.*?\)|\[.*?\]/g, '')) || norm(t);
const plain = /^[\x20-\x7e]*$/; // navadni naslovi gredo po hitri poti, izid je enak
export const slug = s => (plain.test(s) ? s.toLowerCase().replace(/&/g, ' and ').replace(/['`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() : norm(s)).replace(/ /g, '-').slice(0, 44);
// Knjižnica: najprej le naslovi in tonalitete, izvajalci in posnetki se pridružijo takoj za kolesoma
export const base = new Map(LIB.map(([t, c, k, id], n) => { id ||= slug(t); return [id, { id, t, b: '', c: CATS[c], k, ks: '', n, e: +EASE[n], hit: +HIT[n] }]; }));
export function attach(L, CH = {}) {
  for (const [id, b, ks, k2, p, o] of L) { const s = base.get(id); if (s) Object.assign(s, { b, ks, p, o }, k2 == null ? {} : { k2 }); }
  for (const id in CH) { const s = base.get(id), [h, ...P] = CH[id].split(';'), [k, m, bpm] = h.split(' ').map(Number); if (s) s.ch = { k, m, bpm, src: 'z', sure: 1, tip: '', p: P.map(x => { const i = x.indexOf(':'); return { n: x.slice(0, i), c: x.slice(i + 1).split('|') }; }) }; }
  memo.clear();
}
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const yid = u => { u = String(u ?? '').trim(); const m = u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})(?![\w-])/) || u.match(/^([\w-]{11})$/); return m ? m[1] : ''; };

// ---------- Prenos iz prve različice (ključ "kolo-pesmi" ostane kot varnostna kopija) ----------
export function migrate(o, now = Date.now()) {
  const n = fresh(), rec = id => (n.s[id] ||= { u: now });
  const key = k => (Number.isInteger(k) && k >= 0 && k < 24 ? k : -1);
  for (const [id, x] of Object.entries(o.own || {})) if (x?.t) Object.assign(rec(id), { t: String(x.t), b: String(x.b || ''), c: String(x.c || 'Moje'), k: key(x.k), ks: x.ks || 'z', src: 'm' });
  if (o.sugv === 2) for (const [id, x] of Object.entries(o.sug || {})) if (x?.t && !n.s[id]) Object.assign(rec(id), { t: String(x.t), b: String(x.b || ''), c: String(x.c || 'Pop'), k: key(x.k), ks: x.ks || 'z', src: 'g' });
  for (const [id, x] of Object.entries(o.ed || {})) {
    if (!x || (!base.has(id) && !n.s[id])) continue;
    const r = rec(id);
    if (x.t) r.t = String(x.t);
    if (x.b != null) r.b = String(x.b);
    if (x.c) r.c = String(x.c);
    if (x.k != null) { r.k = key(x.k); r.ks = x.ks || 'm'; }
    if (x.fav) r.fav = 1;
    if (x.del) r.del = { s: 's', k: 'k', p: 'p' }[x.why] || 's';
  }
  for (const id of Array.isArray(o.on) ? o.on : []) if (base.has(id) || n.s[id]?.t) { const r = rec(id); r.on = 1; if (r.src === 'g') r.src = 'm'; }
  for (const [id, x] of Object.entries(o.vid || {})) {
    if (!x || (!base.has(id) && !n.s[id]?.t)) continue;
    const r = rec(id), L = (x.L || []).filter(v => yid(v?.i));
    if (L.length) r.v = L.map(v => ({ i: v.i, t: String(v.t || ''), c: String(v.c || ''), ...(v.o ? { o: 1 } : {}), ...(v.nw ? { n: 1 } : {}) }));
    if (x.hid?.length) r.hid = x.hid.filter(yid);
    if (yid(x.best)) r.best = x.best;
    if (key(x.k) >= 0 && (r.k ?? base.get(id)?.k ?? -1) < 0) { r.k = key(x.k); r.ks = 'z'; }
    if (x.at) r.at = x.at;
  }
  for (const id of o.heard || []) if (base.has(id) || n.s[id]?.t) rec(id).h = 1;
  n.set = { ...SET, keys: Array.isArray(o.keys) && o.keys.length ? o.keys.filter(k => key(k) >= 0) : null, both: +!!o.both, norep: +(o.norep !== false), snd: +(o.snd !== false), scan: o.auto === 0 ? 0 : o.auto || 1, u: now };
  n.bad = (o.bad || []).filter(x => x?.i).slice(-40);
  n.yt = { pl: o.ypl || '', since: o.ysince || 0, done: o.ydone || [], last: o.ylast || '' };
  n.dev = { ...DEV, cs: n.s[o.cs]?.on ? o.cs : null, ck: Math.max(0, key(o.ck)), bag: (o.bag || []).filter(i => n.s[i]?.on), gkey: o.gkey || '' };
  return n;
}

// ---------- Združevanje dveh naprav: nobena vnesena stvar se ne izgubi, ob sporu velja novejše ----------
const union = (a, b, k = x => x) => { const seen = new Set(); return [...(a || []), ...(b || [])].filter(x => x && !seen.has(k(x)) && seen.add(k(x))); };
export function merge(a, b) {
  const s = { ...a.s };
  for (const [id, y] of Object.entries(b.s || {})) {
    const x = s[id];
    if (!x) { s[id] = y; continue; }
    const [n, o] = (y.u || 0) > (x.u || 0) ? [y, x] : [x, y];
    const r = { ...o, ...n };
    if (n.v || o.v) r.v = union(n.v, o.v, v => v.i).slice(0, 14);
    if (n.hid || o.hid) r.hid = union(n.hid, o.hid);
    if (n.pl || o.pl) r.pl = Math.max(n.pl || 0, o.pl || 0);
    s[id] = r;
  }
  const ps = new Map(); for (const p of [...(a.ps || []), ...(b.ps || [])]) if (!ps.has(p.id) || (p.u || 0) > (ps.get(p.id).u || 0)) ps.set(p.id, p);
  const A = a.yt || {}, B = b.yt || {}, late = (x, y) => { const r = { ...x }; for (const k in y) if (!r[k] || (y[k].u || 0) > (r[k].u || 0)) r[k] = y[k]; return r; }, p = { ...UC(), ...a.uc }, q = { ...UC(), ...b.uc };
  const zb = new Map(); for (const z of [...(a.zb || []), ...(b.zb || [])]) if (!zb.has(z.id) || (z.u || 0) > (zb.get(z.id).u || 0)) zb.set(z.id, z);
  return { ...a, s, zb: [...zb.values()], uc: { st: (q.u || 0) > (p.u || 0) ? q.st : p.st, u: Math.max(p.u || 0, q.u || 0), no: union(p.no, q.no).slice(-80), sk: late(p.sk, q.sk), ak: late(p.ak, q.ak), vd: late(p.vd, q.vd), ses: union(p.ses, q.ses, x => x[0]).sort((x, y) => x[0] - y[0]).slice(-500) }, ps: [...ps.values()], set: (b.set?.u || 0) > (a.set?.u || 0) ? { ...SET, ...b.set } : a.set,
    log: union(a.log, b.log, x => x[0]).sort((x, y) => x[0] - y[0]).slice(-1000), bad: union(b.bad, a.bad, x => x.i).slice(-40),
    yt: { pl: A.pl || B.pl || '', since: Math.min(A.since || Infinity, B.since || Infinity) % Infinity || A.since || B.since || 0, done: union(B.done, A.done).slice(-1500), last: A.last || '' } };
}
export const shared = () => { const { s, set, uc, zb, log, bad, ps, yt } = S; return { kolo: 2, s, set, uc, zb, log, bad, ps, yt: { pl: yt.pl, since: yt.since, done: yt.done } }; };
export function absorb(j) {
  if (j?.kolo === 1 && Array.isArray(j.on)) { const m = migrate({ ...j, norep: S.set.norep, snd: S.set.snd }); m.set = { ...S.set, keys: m.set.keys, u: Date.now() }; j = { ...m, kolo: 2 }; }
  if (j?.kolo !== 2 || typeof j.s !== 'object' || !j.s) throw new Error('Podatki niso pravi.');
  S = whole(merge(S, j)); dirty();
}

// ---------- Nalaganje in shranjevanje ----------
// Pred sklopom Všečkane je všeček samo dal pesem na kolo: kar si slišal v Poslušaj in je na kolesu, je bilo všečkano
function hearts(n) { if (!n.dev.srca) { for (const r of Object.values(n.s)) if (r.h && r.on && r.fav == null) { r.fav = 1; r.lk = 1; } n.dev.srca = 1; } return n; }
function load() {
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const j = read(KEY);
  if (j?.v === 2) return hearts(whole(j));
  const spare = read(SPARE);
  if (spare?.v === 2) return hearts(whole(spare));
  const old = TEST ? null : read(OLD);
  return hearts(old ? migrate(old) : fresh());
}
export let S = load();
const subs = new Set();
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
let memo = new Map(), timer = 0, told = 0, failed = () => {};
export const onFail = f => { failed = f; };
export function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = 0;
  try {
    const t = JSON.stringify(S); localStorage.setItem(KEY, t);
    const day = new Date().toDateString();
    if (S.dev.kept !== day) { S.dev.kept = day; localStorage.setItem(SPARE, t); }
  } catch { failed(); }
}
export function dirty(quiet) {
  memo.clear();
  timer ||= setTimeout(flush, 250);
  if (!quiet && !told) { told = 1; queueMicrotask(() => { told = 0; for (const f of subs) f(); }); }
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = load(); clearTimeout(timer); timer = 0; memo.clear(); for (const f of subs) f(); } });

// ---------- Pesmi ----------
export function song(id) {
  if (!id) return null;
  if (memo.has(id)) return memo.get(id);
  const b = base.get(id), r = S.s[id];
  let x = null;
  if (b || r?.t) { x = { t: '', b: '', c: 'Moje', k: -1, ks: '', ...b, ...r, id }; if (!x.t) x.t = b?.t || ''; }
  memo.set(id, x);
  return x;
}
const list = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };
export const ids = () => list('#ids', () => [...new Set([...base.keys(), ...Object.keys(S.s)])]);
export const songs = () => list('#songs', () => ids().map(song).filter(s => s && !s.del && s.src !== 'g'));
export const mine = () => list('#mine', () => songs().filter(s => s.on).sort((a, b) => (a.n ?? 1e4) - (b.n ?? 1e4) || (a.a || 0) - (b.a || 0)));
export const sugs = () => list('#sugs', () => ids().map(song).filter(s => s && !s.del && s.src === 'g'));
export const gone = () => list('#gone', () => ids().map(song).filter(s => s?.del));
export const cats = (L = songs()) => { const n = {}; for (const s of L) n[s.c] = (n[s.c] || 0) + 1; const i = c => (CATS.indexOf(c) + 1 || 99); return Object.keys(n).sort((a, b) => i(a) - i(b) || a.localeCompare(b, 'sl')).map(c => [c, n[c]]); };
// Težavnost pesmi od 1 do 5: iz zbirke ali od Gemini, sicer po akordih, sicer srednja
export function ease(s) {
  if (s.e) return s.e; if (!s.ch) return 3;
  const Q = new Set(s.ch.p.flatMap(p => p.c.flatMap(b => b.split(' ')))), odd = [...Q].filter(c => /[#b](?!m?$|m?7?$)|dim|aug|maj|9|11|13|b5/.test(c)).length; return Math.min(5, (Q.size < 6 ? 1 : Q.size < 9 ? 2 : Q.size < 13 ? 3 : 4) + (odd > 3 ? 1 : 0));
}
export const stage = () => S.uc.st || 1;
export const step = s => s.lv ?? (s.st === 'z' ? 4 : 0); // koliko korakov pesmi je opravljenih; štirje pomenijo, da jo znaš
// Oznaka in koraki gredo skupaj: »Znam« pomeni vsaj štiri korake, »Učim se« največ tri. Vrne razveljavitev.
export function markAs(id, st) { const s = song(id), l = step(s), old = { st: s.st || '', lv: s.lv ?? null }; put(id, { st, lv: st === 'z' ? Math.max(4, l) : st === 'u' ? Math.min(3, l) : l > 3 ? 0 : l }); return () => put(id, old); }
const TOK = { lah: s => ease(s) < 2 && (s.hit || 7) > 6, st: s => step(s) > 0 || ease(s) <= stage(), u: s => s.st === 'u', z: s => s.st === 'z', fav: s => !!s.fav };
export const easy = TOK.lah;
export const fits = (s, f) => !f.length || f.some(t => (TOK[t] ? TOK[t](s) : t.startsWith('i:') ? setOf(t.slice(2))?.s.includes(s.id) : t === 'c:' + s.c));
// ---------- Izbori: svoji sklopi pesmi, kot playliste ----------
export const sets = () => S.zb.filter(z => !z.x);
export const setOf = id => S.zb.find(z => z.id === id && !z.x);
export const inSet = id => { const z = setOf(id); return z ? z.s.map(song).filter(s => s && !s.del) : []; };
export function saveSet(id, n, L) { const z = setOf(id) || { id: Date.now().toString(36), s: [] }, i = S.zb.indexOf(z), y = { ...z, n: n.trim().slice(0, 40), s: [...new Set(L)], u: Date.now() }; if (i < 0) S.zb.push(y); else S.zb[i] = y; for (const s of y.s) if (!song(s)?.on) putOn(s); dirty(); return y.id; }
export function toSet(id, L, on = 1) { const z = setOf(id); if (z) saveSet(id, z.n, on ? [...z.s, ...L] : z.s.filter(x => !L.includes(x))); }
export function dropSet(id) { const i = S.zb.findIndex(z => z.id === id), z = S.zb[i], f = S.set.f; if (!z) return () => {}; S.zb[i] = { ...z, x: 1, u: Date.now() }; S.set.f = f.filter(t => t !== 'i:' + id); dirty(); return () => { S.zb[i] = { ...z, u: Date.now() }; S.set.f = f; dirty(); }; }
export const wheel = () => list('#wheel', () => { const L = mine().filter(s => fits(s, S.set.f)); return L.length ? L : mine(); });
export function put(id, patch, quiet) { S.s[id] = { ...S.s[id], ...patch, u: Date.now() }; dirty(quiet); }
export const setup = patch => { Object.assign(S.set, patch, { u: Date.now() }); dirty(); };
export const dev = patch => { Object.assign(S.dev, patch); dirty(true); };

const kin = (a, b) => { const W = x => norm(x).split(' ').filter(w => w.length > 3); const A = W(a), B = new Set(W(b)); return !A.length || !B.size || A.some(w => B.has(w)); };
// strict: že enak naslov šteje kot ista pesem (za predloge); sicer loči istoimenske pesmi različnih izvajalcev
const names = t => [bare(t), norm(t), ...[...String(t ?? '').matchAll(/\((.*?)\)/g)].map(m => norm(m[1])).filter(x => x.includes(' '))];
export function same(t, by = '', L = songs(), strict = false) {
  const n = bare(t), N = new Set(names(t)), hit = L.filter(s => names(s.t).some(x => N.has(x)));
  // Pri filmskih, božičnih in ljudskih je izvajalcev več, naslov pa en sam; drugje enak kratek naslov lahko pomeni drugo pesem
  const long = n.split(' ').filter(w => w.length > 2).length > 2, one = s => ['Disney', 'Filmske', 'Božične', 'Slovenske', 'Klasika', 'Moje'].includes(s.c);
  return hit.find(s => kin(s.b, by)) || (strict || long ? hit[0] : hit.find(one));
}
export function add({ t, b = '', c = 'Moje', k = -1, ks = '', ...rest }, on = 1) {
  let id = 'm-' + (slug(t) || Date.now().toString(36)) + (b ? '-' + slug(b).slice(0, 14) : '');
  if (S.s[id] && !S.s[id].del && S.s[id].src !== 'g') { put(id, { on }); return id; }
  put(id, { t, b, c, k, ks, src: 'm', a: Date.now(), del: '', on, ...rest });
  return id;
}
export function putOn(id, on = 1) { const r = S.s[id] || {}; put(id, { on, ...(on && r.src === 'g' ? { src: 'm', a: Date.now() } : {}), ...(on && r.del ? { del: '' } : {}), ...(on && !r.a ? { a: Date.now() } : {}) }); }
// Všeček: pesem gre na kolo in v sklop Všečkane. Ko ga vzameš nazaj, gre s kolesa samo, če jo je tja dal všeček (lk).
export function like(id, v) { const was = S.s[id]?.on; putOn(id, 1); put(id, { fav: 1, lk: was ? 0 : 1, ...(v ? { best: v } : {}) }); }
export function unlike(id) { const off = !!S.s[id]?.lk; if (off) putOn(id, 0); put(id, { fav: 0, lk: 0 }); return off; }
export function remove(id, why = 's') {
  const r = { ...S.s[id] }, cs = S.dev.cs;
  put(id, { del: why, on: 0 });
  S.dev.bag = S.dev.bag.filter(x => x !== id);
  if (cs === id) S.dev.cs = null;
  return () => { S.s[id] = { ...S.s[id], del: r.del || '', on: r.on || 0, src: r.src, u: Date.now() }; if (!r.src) delete S.s[id].src; dirty(); };
}
export const restore = (id, on = 0) => put(id, { del: '', on, ...(S.s[id]?.src === 'g' ? { src: 'm' } : {}) });

// ---------- Izvedbe ----------
export function vids(s) {
  if (!s) return [];
  return list('#v' + s.id, () => {
    const no = new Set(s.hid || []);
    const L = [...(s.v || []), ...(s.p || []).map(([i, t, c, d, w]) => ({ i, t, c, ...(d ? { d, w: w * 1000 } : {}) })), ...(s.o || []).map(([i, t, c]) => ({ i, t, c, o: 1 }))].filter(x => yid(x.i) && !no.has(x.i) && no.add(x.i));
    return L.sort((a, b) => (b.i === s.best) - (a.i === s.best) || (a.o || 0) - (b.o || 0));
  });
}
export const piano = s => vids(s).filter(v => !v.o);
export function addVids(id, L, front) {
  const s = song(id); if (!s) return 0;
  const have = new Set([...vids(s).map(v => v.i), ...(s.hid || [])]);
  const N = L.filter(v => yid(v.i) && !have.has(v.i) && have.add(v.i));
  if (N.length || front) { const v = [...N, ...(s.v || [])]; put(id, { v: v.slice(0, 14) }); }
  return N.length;
}
// Slaba izvedba: skrije se samo posnetek, pesem ostane
export function hideVid(id, i, bad) {
  const s = song(id), v = vids(s).find(x => x.i === i), old = { hid: s.hid || [], best: s.best || '' };
  put(id, { hid: [...new Set([...old.hid, i])], best: old.best === i ? '' : old.best });
  if (bad && v?.t) S.bad = [...S.bad.filter(x => x.i !== i), { i, t: v.t, c: v.c || '' }].slice(-40);
  dirty();
  return () => { put(id, old); S.bad = S.bad.filter(x => x.i !== i); dirty(); };
}
