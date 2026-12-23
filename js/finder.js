// Iskanje: izvedbe za pesem, dnevni pregled, novi predlogi in nastopi pianistov
import PIANISTS from '../data/pianists.js';
import { S, dev, dirty, song, songs, ids, mine, sugs, gone, vids, piano, addVids, put, same, slug, mix, norm, yid } from './store.js';
import { suggest, identify, choose, keysOf } from './brain.js';
import { search, details, uploads, canSearch, info } from './tube.js';
import { best, rate, original } from './rank.js';

const FOLK = /^(ljudska|slovenska ljudska|angle\w+ ljudska|tradicional\w*|traditional|neznan\w*|folk)$/i;
const words = s => s.t.replace(/\(.*?\)/g, ' ').trim() + (s.b && !FOLK.test(s.b) ? ' ' + s.b.split(/[,(]/)[0] : '');
export const link = s => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(words(s) + ' piano cover');
const tidy = (v, extra) => ({ i: v.i, t: v.t.slice(0, 110), c: v.c, ...(v.h ? { h: v.h } : {}), ...(v.d ? { d: v.d } : {}), ...(v.w ? { w: v.w } : {}), ...extra });

// Izvedbe za eno pesem. ai: med najboljšimi po oceni izbere Gemini.
export async function findFor(id, { max = 4, ai = false, fresh = false } = {}) {
  const s = song(id); if (!s) return 0;
  const L = await search(words(s) + ' piano cover', 50), have = new Set([...vids(s).map(v => v.i), ...(s.hid || [])]);
  let B = best(L.filter(v => !have.has(v.i)), s, ai ? 8 : max);
  if (ai && B.length > 1 && S.dev.gkey) try { const [p] = await choose([{ s, L: B }]); if (p.length) B = p; } catch {}
  const n = addVids(id, B.slice(0, max).map(v => tidy(v, fresh ? { n: 1 } : {}))); put(id, { at: Date.now() }); return n;
}
export async function findOriginal(id) {
  const s = song(id); if (!s || vids(s).some(v => v.o)) return 0;
  const o = original(await search(words(s), 15), s); put(id, { ot: Date.now() });
  return o ? addVids(id, [tidy(o, { o: 1 })]) : 0;
}

// ---------- Dnevni pregled: ali je za moje pesmi kaj boljšega ----------
let scanning = false;
export async function scan(n = 5) {
  if (scanning) return null; scanning = true;
  try {
    const L = [...mine()].sort((a, b) => (piano(a).length > 1) - (piano(b).length > 1) || (a.at || 0) - (b.at || 0)).slice(0, n), batch = [];
    if (!L.length) return { seen: 0, found: 0 };
    for (const s of L) {
      const all = await search(words(s) + ' piano cover', 50), old = piano(s), have = new Set([...vids(s).map(v => v.i), ...(s.hid || [])]);
      // Nova izvedba mora biti vsaj tako dobra kot najboljša, ki jo že imaš
      let bar = 0; if (old.length > 1) try { bar = Math.max(...(await details(old.slice(0, 8).map(v => ({ ...v })))).map(v => rate(v, null))) - 0.4; } catch {}
      batch.push({ s, L: best(all.filter(v => !have.has(v.i)), s, 6).filter(v => v.s >= bar) }); put(s.id, { at: Date.now() }, true);
    }
    const live = batch.filter(b => b.L.length); let picks = live.map(b => b.L.slice(0, 1));
    if (live.length && S.dev.gkey) try { picks = await choose(live); } catch {}
    let found = 0; live.forEach((b, i) => { found += addVids(b.s.id, picks[i].slice(0, 2).map(v => tidy(v, { n: 1, f: Date.now() }))); });
    dirty(); return { seen: L.length, found };
  } finally { scanning = false; }
}
export const news = () => mine().flatMap(s => piano(s).filter(v => v.n).map(v => ({ id: s.id, v: v.i, f: v.f || 0 }))).sort((a, b) => b.f - a.f);

// ---------- Drugo mnenje o tonalitetah ----------
export async function checkKeys(max = 45) {
  const L = [...mine(), ...songs().filter(s => !s.on)].filter(s => !s.kc && (s.k < 0 || s.ks === 'z')).slice(0, max); if (!L.length) return 0;
  const R = await keysOf(L), hit = new Map(R.map(r => [r.s.id, r]));
  for (const s of L) {
    const r = hit.get(s.id);
    if (!r) put(s.id, { kc: 1 }, true);
    else if (s.k < 0) put(s.id, { k: r.k, ks: 'g', kc: 1 }, true);
    else if (r.k === s.k || r.k === s.k2) put(s.id, { k: r.k, ks: 'w', k2: null, kc: 1 }, true); // zaznano iz posnetka in Gemini se strinjata
    else put(s.id, { kc: 1, ...(r.sure ? { k2: r.k, kg: 1 } : {}) }, true);
  }
  dirty(); return R.length;
}

// ---------- Novi predlogi ----------
const known = x => same(x.t, x.b, songs(), true) || same(x.t, x.b, sugs(), true);
const barred = x => same(x.t, x.b, gone(), true);
export const newId = x => 'm-' + (slug(x.t) || Date.now().toString(36)) + (x.b ? '-' + slug(x.b).slice(0, 14) : '');
function propose(x, extra) { const id = newId(x); if (song(id)) return id; put(id, { t: x.t, b: x.b, c: x.c, k: x.k, ks: x.ks, ...(x.why ? { why: x.why } : {}), src: 'g', a: Date.now(), ...extra }, true); return id; }
export async function moreSongs(tag, wish, n = 20) { const L = await suggest({ n, wish }); const ids = L.map(x => propose(x, { sg: tag })); dirty(); return ids; }
// Poskrbi, da ima predlog izvedbo; predloge brez dobrega klavirja preskoči
export async function ready(id) {
  const s = song(id); if (!s) return false; if (piano(s).length) return true; if (s.nov) return false;
  if (!canSearch()) return false;
  const n = await findFor(id, { max: 4 }); if (!n) put(id, { nov: 1 }, true); return n > 0;
}
// Stari predlogi, ki te niso prepričali, ne smejo večno zasedati prostora
export function tidyUp() {
  const old = Object.entries(S.s).filter(([, r]) => r.src === 'g' && !r.on && !r.del && r.h > 1).sort((a, b) => b[1].h - a[1].h).slice(250);
  for (const [id] of old) S.s[id] = { t: S.s[id].t, b: S.s[id].b, c: S.s[id].c, k: S.s[id].k, src: 'g', h: S.s[id].h, u: S.s[id].u };
  if (old.length) dirty(true);
}

// ---------- Pianisti: njihove najbolj gledane izvedbe ----------
export const pianists = () => { const own = new Map(S.ps.map(p => [p.id, p])); return [...PIANISTS.map(p => ({ id: p.id, n: p.n, on: 1, seed: 1, ...own.get(p.id) })), ...S.ps.filter(p => !PIANISTS.some(q => q.id === p.id))]; };
export function follow(id, n, on = 1) { const p = S.ps.find(x => x.id === id); if (p) Object.assign(p, { n: n || p.n, on, u: Date.now() }); else S.ps.push({ id, n, on, u: Date.now() }); dirty(); }
const watched = () => new Set([...(S.dev.heardV || []), ...ids().flatMap(id => { const x = song(id); return x ? [...(x.p || []).map(v => v[0]), ...(x.v || []).map(v => v.i), ...(x.hid || [])] : []; })]);
export const sawVideo = i => { const L = S.dev.heardV || []; if (!L.includes(i)) dev({ heardV: [...L, i].slice(-2500) }); };
const NOISE = /\b(piano|cover|solo|by|live|version|arrangement|performance|epic|insane|amazing|crazy|virtuosic|jazz|ragtime|boogie|woogie|hd|hq|official|video|music|improvisation|public|street|played|plays|sheet)\b/gi;
const guess = v => { // brez Gemini: ugani naslov iz naslova posnetka
  const t = v.t.replace(/[([{].*?[)\]}]/g, ' ').split(/[|:–—"“”„]|\s-\s/).map(x => x.replace(NOISE, ' ').replace(/[^\p{L}\p{N}\s'’&,.!?-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s,.&-]+|[\s,&-]+$/g, '')).filter(x => x.length > 1 && !norm(v.c).includes(norm(x)));
  return { t: (t[0] || v.t).slice(0, 80), b: (t[1] || '').slice(0, 60), c: 'Pop', k: -1, ks: '' };
};
// Vsak klic vzame naslednjo stran posnetkov dveh pianistov, ki ju že najdlje ni pregledal. Porabi le nekaj enot dnevne omejitve.
export async function fromPianists(n = 40) {
  if (!canSearch()) return [];
  const seen = watched(), order = pianists().filter(p => p.on && p.pg !== 'konec').sort((a, b) => (a.u2 || 0) - (b.u2 || 0)), take = [];
  for (const p of order.slice(0, 4)) {
    if (take.length >= n) break;
    const { L, page } = await uploads(p.id, p.pg || ''), D = (await details(L.filter(v => !seen.has(v.i)))).filter(v => rate(v, null) > 2.6);
    take.push(...D.map(v => ({ ...v, c: v.c || p.n })));
    const own = S.ps.find(x => x.id === p.id) || (S.ps.push({ id: p.id, n: p.n, on: 1, u: Date.now() }), S.ps[S.ps.length - 1]); Object.assign(own, { pg: page || 'konec', u2: Date.now() });
  }
  if (!take.length) { dirty(true); return []; }
  let R; try { if (!S.dev.gkey) throw 0; R = (await Promise.all([take.slice(0, 45), take.slice(45, 90)].filter(x => x.length).map(identify))).flat(); for (const v of take) if (!R.some(x => x.v.i === v.i)) sawVideo(v.i); } catch { R = take.slice(0, n).map(v => ({ ...guess(v), hit: 6, v })); }
  return store(R, 'zame');
}
function store(R, tag) {
  const out = [];
  for (const x of R) {
    sawVideo(x.v.i); if (x.hit < 5 || barred(x)) continue;
    const h = known(x), id = h ? h.id : propose(x, { sg: tag });
    addVids(id, [tidy(x.v, h?.on ? { n: 1, f: Date.now() } : {})]); out.push({ id, v: x.v.i });
  }
  dirty(); return out;
}
export const fromVideos = (L, tag) => store(L.map(v => ({ ...guess(v), hit: 6, v })), tag);
// Povezava do kanala, posnetka ali ime z @
export async function findPianist(text) {
  const { get } = await import('./tube.js'), t = String(text).trim(), vid = yid(t), uc = t.match(/UC[\w-]{22}/)?.[0], at = t.match(/@([\w.\-]+)/)?.[1];
  if (vid && /youtu/.test(t)) { const [v] = await details([{ i: vid, t: '', c: '' }]); if (!v?.h) throw new Error('Tega posnetka ne najdem.'); follow(v.h, v.c); return v.c; }
  const q = uc ? 'id=' + uc : 'forHandle=' + encodeURIComponent('@' + (at || t.replace(/\s+/g, ''))), j = await get('channels?part=snippet&' + q), c = j.items?.[0];
  if (!c) throw new Error('Tega kanala ne najdem. Prilepi povezavo do kanala ali njegovega posnetka.');
  follow(c.id, c.snippet.title); return c.snippet.title;
}

// Pesmi iz prilepljenih ali deljenih YouTube povezav
export async function fromLinks(text) {
  const I = [...new Set((String(text).match(/https?:\/\/\S+|[\w.]*youtu\S+/g) || []).map(yid).filter(Boolean))].slice(0, 20); if (!I.length) return [];
  const V = (await Promise.all(I.map(info))).filter(Boolean); if (!V.length) throw new Error('Teh posnetkov ne najdem ali so zasebni.');
  let R; try { if (!S.dev.gkey) throw 0; R = await identify(V); } catch { R = []; }
  return V.map(v => { const x = R.find(r => r.v.i === v.i) || { ...guess(v), v }; const T = v.t + ' ' + v.c; return { ...x, v: tidy(v, /piano|klavir|pianist/i.test(T) ? {} : { o: 1 }) }; });
}
