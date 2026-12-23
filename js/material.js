// Gradivo za vadnico: vse, kar se da igrati, v enem samem zapisu, da se vsake stvari učiš enako.
// { id, t, sub, k, m, bpm, tri, bars: [[prva doba, dob], …], notes: [[doba, dolžina, višina, 'r' | 'l', jakost, prst, melodija], …] po vrsti, ch: [[doba, akord], …], sec: [[takt, ime dela], …], audio: { rid, a, s: [sekunda vsake dobe] } }
import { mod, intervals, voicing, lowNote, parseChord, moveChord } from './theory.js';
import { pattern, events, swung } from './patterns.js';
import { tone } from './right.js';

const root = c => (c.b >= 0 ? c.b : c.r), order = L => L.sort((a, b) => a[0] - b[0] || a[2] - b[2]), sum = L => L.reduce((a, b) => a + b, 0);
export const move = (M, d) => (d ? { ...M, k: (M.k > 11 ? 12 : 0) + mod(M.k + d, 12), notes: M.notes.map(n => { const x = [...n]; x[2] += d; return x; }), ch: M.ch?.map(([q, c]) => [q, { ...c, r: mod(c.r + d, 12), b: c.b < 0 ? -1 : mod(c.b + d, 12) }]) } : M);
// Najkrajša pot v drugo tonaliteto: največ šest poltonov
export const into = (M, k) => { const d = mod(k - M.k, 12); return move(M, d > 6 ? d - 12 : d); };

// ---------- Akordi: bas in desna, od najlažjega naprej ----------
// Najbližji obrat glede na prejšnjega, da roka ne skače; prsti po legi
function grip(c, last) { const n = Math.min(4, intervals(c.q).length), v = voicing(c, last, n === 4 && !/7|6|9/.test(c.q) ? 3 : n), w = v.length; return v.map((m, i) => [m, w === 4 ? [1, 2, 3, 5][i] : w === 3 ? [1, v[1] - v[0] > 4 && v[2] - v[1] > 4 ? 3 : v[1] - v[0] > v[2] - v[1] ? 3 : 2, 5][i] : [1, 5][i]]); }
export const LEVA = { bas: 'Samo bas', oktava: 'Bas v oktavi' }, DESNA = { drzi: 'Držani akordi', dobe: 'Akord na dobo', sinkope: 'Sinkope', razlozeno: 'Razloženo' };
const RH = { drzi: l => [[0, l]], dobe: l => Array.from({ length: Math.round(l) }, (_, i) => [i, 0.95]), sinkope: l => (l < 3 ? [[0, 1.5], [1.5, 0.5]].filter(x => x[0] < l) : [[0, 1.5], [1.5, 1], [2.5, 0.5], [3, l - 3]].filter(x => x[1] > 0.1)) };
// Vzorec leve roke, ki sodi v ta takt; v tridobnem je to valček
export const fitsMeter = (p, m) => p.beats === m || (m === 4 && p.beats === 2) || (m === 6 && p.beats === 3) || (m === 2 && p.beats === 2);
export function fromChords({ ch, id, t, k }, key, { left = 'bas', right = 'drzi', melody = null } = {}) {
  const m = ch.m, B = ch.p.flatMap(p => p.c.map(b => b.split(' ').map(parseChord).filter(Boolean).map(c => moveChord(c, ch.k, key)))), flat = [], bars = [], notes = [], C = [], sec = []; let n = 0; for (const p of ch.p) { sec.push([n, p.n]); n += p.c.length; }
  B.forEach((L, b) => { const each = m / L.length; bars.push([b * m, m]); L.forEach((c, i) => { const q = L.length === 3 && m === 4 ? [0, 2, 3][i] : each === Math.floor(each) ? i * each : Math.round(i * each), z = i + 1 < L.length ? (L.length === 3 && m === 4 ? [2, 3][i] : Math.round((i + 1) * each)) : m; if (z > q) flat.push({ c, q: b * m + q, l: z - q, bar: b }); C.push([b * m + q, c]); }); });
  let at = 65; const p = LEVA[left] ? null : pattern(left), all = flat.map(x => x.c);
  flat.forEach((x, i) => {
    if (!p) { const r = lowNote(root(x.c), 33); notes.push([x.q, x.l * 0.97, r, 'l', 0.7, left === 'oktava' ? 5 : r > 40 ? 3 : 5]); if (left === 'oktava') notes.push([x.q, x.l * 0.97, r + 12, 'l', 0.6, 1]); }
    else for (let o = 0; o < x.l; o += p.beats) for (const e of events(p, all, i, true)) if (e.t + o < x.l - 0.01) notes.push([x.q + o + e.t, Math.min(e.d, x.l - o - e.t), e.m, 'l', e.v, e.f]);
    if (!melody) { const g = grip(x.c, at); at = Math.min(68, Math.max(62, sum(g.map(v => v[0])) / g.length)); if (right === 'razlozeno') { const w = g.length === 3 ? [0, 1, 2, 1] : [0, 1, 2, 3]; for (let j = 0; j < x.l * 2; j++) { const [a, f] = g[w[j % 4]]; notes.push([x.q + j / 2, 0.5, a, 'r', j % 4 ? 0.5 : 0.62, f]); } } else for (const [o, l] of RH[right](x.l)) for (const [a, f] of g) notes.push([x.q + o, l * 0.97, a, 'r', o ? 0.52 : 0.62, f]); }
  });
  if (melody) for (const e of melody) notes.push(e);
  return { id: `${id}:${melody ? 'mel' : 'spr'}`, t, sub: melody ? 'Melodija in spremljava' : 'Spremljava iz akordov', k: key, m, bpm: ch.bpm, tri: false, bars, notes: order(notes), ch: C, sec };
}

// ---------- Pesmi v javni lasti: cela melodija z akordi ----------
// Zapis kot v right.js: takti s črto, ton je stopnja/dobe, r je pavza; # in b pred stopnjo zvišata ali znižata za polton. Deli so ločeni s podpičjem: Ime:melodija@akordi
// Pod melodijo na težkih dobah še en ali dva tona akorda, v dosegu roke
function thick(mel, ch, key) { const B = ch.p.flatMap(p => p.c), at = q => { const b = Math.floor(q / ch.m + 0.001), L = B[b].split(' ').map(parseChord).filter(Boolean), r = q - b * ch.m, i = L.length === 3 && ch.m === 4 ? (r < 2 ? 0 : r < 3 ? 1 : 2) : Math.min(L.length - 1, Math.floor(r / (ch.m / L.length) + 0.001)); return moveChord(L[i], ch.k, key); }; return mel.flatMap(n => { if (n[1] < 0.9 || (n[0] % ch.m) % 2 > 0.01) return [n]; const c = at(n[0]), S = intervals(c.q).map(x => mod(c.r + x, 12)), out = []; for (let d = 3; d < 10 && out.length < 2; d++) if (S.includes(mod(n[2] - d, 12)) && (!out.length || d - out[out.length - 1] > 2)) out.push(d); return [n, ...out.map(d => [n[0], n[1], n[2] - d, 'r', 0.5, 0, 0])]; }); }
export function fromTune(id, t, T, key, o = {}) {
  const P = T.p.split(';').map(x => { const i = x.indexOf(':'), [b, c, l] = x.slice(i + 1).split('@').map(y => y.split('|')); return { n: x.slice(0, i), b, c, l }; }), ch = { k: T.mol ? 21 : 0, m: T.m, bpm: T.bpm, p: P.map(p => ({ n: p.n, c: p.c })) }, mel = [], low = [], own = P.every(p => p.l); let q = 0;
  const read = (B, out, h, v) => { let p = q; for (const b of B) for (const x of b.split(' ')) { const [, a, d, l] = x.match(/^([#b]?)(r|-?\d+)(?:\/([\d.]+))?$/), n = l ? +l : 1; if (d !== 'r') out.push([p, n * 0.97, tone(+d, key) + (a === '#' ? 1 : a === 'b' ? -1 : 0), h, v, 0, h === 'r' ? 1 : 0]); p += n; } return p; };
  for (const p of P) { if (own) read(p.l, low, 'l', 0.6); q = read(p.b, mel, 'r', 0.82); }
  // Oktava, v kateri melodija leži sredi klaviature, ne previsoko
  const up = 12 * Math.round((70 - sum(mel.map(n => n[2])) / mel.length) / 12); for (const n of [...mel, ...low]) n[2] += up;
  const M = fromChords({ ch, id, t, k: T.k }, key, { ...o, melody: o.thick ? thick(mel, ch, key) : mel }), F = own && o.left === 'bas' ? order([...mel, ...low]) : M.notes; return { ...M, notes: F, sub: 'Melodija in spremljava' };
}

// ---------- Tehnika: vzorec leve, melodija ali barve akordov (trainer.js) ----------
export function fromSkill(x, w) {
  const len = w[0]?.len || x.p.beats, notes = [], C = [], sw = x.p.swing || 0; w.forEach((b, i) => { b.cs.forEach((c, j) => C.push([i * len + b.at[j], c])); for (const [t, m, d, v, f] of b.l) notes.push([i * len + t, d, m, 'l', v, +f || 0]); for (const [t, m, d, v, gr] of x.right?.[i] || []) notes.push([Math.max(0, i * len + t - (gr ? 0.14 : 0)), d, m, 'r', v, 0, gr ? 0 : 1]); }); order(notes);
  return { id: 't:' + x.bk, t: '', k: x.k, m: len, bpm: x.bpm, tri: false, bars: w.map((_, i) => [i * len, len]), notes: sw ? notes.map(n => [swung(n[0], sw), ...n.slice(1)]) : notes, raw: sw ? notes : null, ch: C, sec: [], focus: x.g === 'l' ? 'l' : 'r' };
}

// ---------- Prepisan posnetek ----------
// Shranjeno v note/stran.js: x.mat = { k, bpm, tri, m, bars: [[doba, dob]], sec: [sekunda vsake dobe], notes: [[doba, dolžina, višina, 'r' | 'l', jakost 0–127, prst, melodija, kako dolgo zveni s pedalom]] }
export function fromScore(x) {
  const m = x.mat; return { id: 'n' + x.id, t: x.t, sub: 'Točno po posnetku', k: m.k, m: m.m, bpm: Math.round(m.bpm), tri: m.tri, bars: m.bars, notes: order(m.notes.map(n => [n[0], n[1], n[2], n[3], Math.min(1, 0.25 + n[4] / 150), n[5], n[6], n[7]])), ch: m.ch || [], sec: [], audio: { rid: x.rid, a: x.a, s: m.sec } };
}
// Lažja različica istega posnetka: 1 melodija in bas, 2 brez okraskov in notranjih glasov
export function easier(M, level) {
  if (level > 2) return M; const R = M.notes.filter(n => n[3] === 'r'), L = M.notes.filter(n => n[3] === 'l'), out = [], tops = new Map(); for (const n of R) { const q = Math.round(n[0] * 24), o = tops.get(q); if (!o || n[2] > o[2]) tops.set(q, n); }
  const T = [...tops.values()], hasMel = R.filter(n => n[6]).length > T.length * 0.25, top = T.filter(n => !hasMel || n[6] || !R.some(o => o[6] && Math.abs(o[0] - n[0]) < 2)), end = M.bars[M.bars.length - 1][0] + M.bars[M.bars.length - 1][1], hold = (A, h) => A.forEach((n, i) => { const z = A[i + 1]?.[0] ?? end; out.push([n[0], Math.min(level < 2 ? 4 : 99, Math.max(n[1], (z - n[0]) * 0.97)) > z - n[0] ? (z - n[0]) * 0.97 : Math.max(n[1], Math.min(z - n[0], 2) * 0.97), n[2], h, n[4], 0, n[6]]); });
  if (level < 2) {
    hold(top, 'r'); const B = []; // bas: najnižji ton vsake polovice takta, če se spremeni
    for (const [q, m] of M.bars) { const h = m === 4 ? 2 : m; for (let o = 0; o < m; o += h) { const W = L.filter(n => n[0] >= q + o - 0.01 && n[0] < q + o + h - 0.01); if (!W.length) continue; const n = W.reduce((a, b) => (b[2] < a[2] ? b : a)), w = B[B.length - 1]; if (w && w[2] % 12 === n[2] % 12 && o) continue; B.push([Math.max(q + o, Math.floor(n[0] * 2) / 2), n[1], n[2], 'l', n[4]]); } } hold(B, 'l');
  } else {
    const thin = (A, keep) => { const by = new Map(); for (const n of A) { const q = Math.round(n[0] * 24); (by.get(q) || by.set(q, []).get(q)).push(n); } return [...by.entries()].filter(([q]) => q % 6 === 0 || M.tri).flatMap(([, g]) => keep(g.sort((a, b) => a[2] - b[2]))); };
    out.push(...thin(R, g => (g.length > 2 ? [g[0], g[g.length - 1]] : g)), ...thin(L, g => (g.length > 2 ? [g[0], g[g.length - 1]] : g)).filter((n, i, A) => Math.round(n[0] * 24) % 12 === 0 || !A.some(o => o !== n && Math.abs(o[0] - n[0]) < 0.24)));
  }
  return { ...M, id: M.id, lv: level, sub: level < 2 ? 'Melodija in bas' : 'Brez okraskov', notes: order(out.map(n => [n[0], n[1], n[2], n[3], n[4], n[5] || 0, n[6]])) };
}

// ---------- Deli: kratki kosi, ponovitve se prepoznajo ----------
const print = (M, a, z, h) => { const o = M.bars[a][0], e = z < M.bars.length ? M.bars[z][0] : 1e9, S = new Set(); for (const n of M.notes) if (n[0] >= o - 0.02 && n[0] < e - 0.02 && (!h || n[3] === h)) S.add(Math.round((n[0] - o) * 12) + '.' + n[2]); return S; }, alike = (A, B) => { if (!A.size || !B.size) return 0; let s = 0; for (const x of A) if (B.has(x)) s++; return 2 * s / (A.size + B.size); };
export function split(M) {
  const n = M.bars.length, busy = M.notes.length / n, L = [], want = M.bpm ? (busy > 22 ? 2 : 4) : 4, cuts = new Set((M.sec || []).map(s => s[0])); let a = 0; if (n > 1 && M.notes[0] && M.notes[0][0] >= M.bars[1][0] - M.bars[0][1] * 0.5) a = -1; // predtakt gre k prvemu delu
  for (let i = Math.max(0, a + 1), s = 0; s < n;) { let z = Math.min(n, (s === 0 && a < 0 ? 1 : s) + want); for (let j = s + 1; j < z; j++) if (cuts.has(j)) { z = j; break; } if (n - z === 1 && !cuts.has(z)) z = n; L.push({ a: s, z }); s = z; i++; }
  L.forEach((p, i) => { p.i = i; p.F = print(M, p.a, p.z); p.G = print(M, p.a, p.z, 'l'); p.same = -1; p.left = -1; for (let j = 0; j < i; j++) { const o = L[j]; if (o.same >= 0 || o.z - o.a !== p.z - p.a) continue; if (alike(p.F, o.F) > 0.94) { p.same = j; break; } if (p.left < 0 && p.G.size > 1 && alike(p.G, o.G) > 0.94) p.left = j; } p.sec = (M.sec || []).filter(s => s[0] <= p.a).pop()?.[1] || ''; });
  return L.map(({ F, G, ...p }) => p);
}
export const between = (M, a, z) => { const o = M.bars[a][0], e = M.bars[z - 1][0] + M.bars[z - 1][1]; return { o, e, notes: M.notes.filter(n => n[0] >= o - 0.02 && n[0] < e - 0.02) }; };
