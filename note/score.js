import { every } from './akordi.js';
// Iz tonov s časi v notni zapis: dobe in takti, ritem na mrežo, roki, tonaliteta, imena tonov, MusicXML in MIDI. Brez zunanjih knjižnic, zato gre preizkusiti po delih.
export const Q = 24; // delov na dobo: deljivo z 8, 6, 4 in 3
const med = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; }, mod = (a, n) => ((a % n) + n) % n;
export const lower = (L, x) => { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m] < x) a = m + 1; else b = m; } return a; };

// ---------- Udarci ----------
// Toni, ki se začnejo skoraj hkrati, so en udarec. Razložen akord (hitro navzgor, vsi toni zvenijo naprej) je tudi en udarec z oznako arp.
export function clusters(notes, gap = 0.045) {
  const N = [...notes].sort((a, b) => a.s - b.s || a.p - b.p), C = []; let i = 0;
  while (i < N.length) {
    let j = i + 1; while (j < N.length && N[j].p > N[j - 1].p && N[j].s - N[j - 1].s < 0.075 && N[j].s - N[i].s < 0.4) j++;
    const run = N.slice(i, j), last = run[run.length - 1].s, d = last - N[i].s; // vsaj trije toni, razpon večji od običajnega akorda, vsi držani čez zadnjega
    if (run.length > 2 && d > 0.05 && run.slice(1).filter((n, k) => n.s - run[k].s > 0.012).length > run.length * 0.6 && run.every(n => n.e > last + 0.08) && run[run.length - 1].p - run[0].p > 4 && (j >= N.length || N[j].s - last > 0.06)) { C.push({ t0: N[i].s, last, n: run, arp: 1 }); i = j; continue; }
    const c = { t0: N[i].s, last: N[i].s, n: [N[i]] }; for (j = i + 1; j < N.length && N[j].s - c.last < gap && N[j].s - c.t0 < gap * 2; j++) { c.n.push(N[j]); c.last = N[j].s; } C.push(c); i = j;
  }
  for (const c of C) { const w = c.n.map(n => n.v + 10), W = w.reduce((a, b) => a + b); c.t = c.arp ? c.t0 : c.n.reduce((a, n, k) => a + n.s * w[k], 0) / W; c.w = Math.max(...c.n.map(n => n.v)) + 12 * Math.min(4, c.n.length - 1) + (Math.min(...c.n.map(n => n.p)) < 50 ? 25 : 0); } return C;
}
// Predložki: zelo kratek ton tik pred sosednjim tonom, ki ni del hitrega teka
export function graces(N) {
  const L = [...N].sort((a, b) => a.s - b.s || a.p - b.p); L.forEach((g, i) => {
    let m = null; for (let j = i + 1; j < L.length && L[j].s - g.s < 0.105; j++) if (L[j].s - g.s > 0.022 && Math.abs(L[j].p - g.p) < 4 && L[j].p !== g.p) { m = L[j]; break; } if (!m || g.v > m.v + 14 || g.e - g.s > 0.32 || g.e > m.s + 0.16) return; const d = m.s - g.s;
    for (let j = i - 1; j >= 0 && g.s - L[j].s < d * 2.1; j--) if (Math.abs(L[j].p - g.p) < 5 && g.s - L[j].s > 0.012 && !L[j].gr) return; for (let j = L.indexOf(m) + 1; j < L.length && L[j].s - m.s < d * 1.7; j++) if (Math.abs(L[j].p - m.p) < 5 && L[j].s - m.s > 0.012) return; g.gr = m;
  }); return N;
}

// ---------- Dobe ----------
// Vsaka doba se prilepi na udarec, če je kateri dovolj blizu; med udarci ostane enakomerna. Na robovih se mreža podaljša čez vse tone.
export function snap(beats, C, end) {
  let B = [...beats]; if (B.length < 3) return null; const gap = i => med(B.slice(Math.max(0, i - 5), i + 6).map((t, j, L) => (j ? t - L[j - 1] : 0)).filter(Boolean)), t = C.map(c => c.t);
  const hit = B.map((b, i) => { const w = Math.min(0.1, 0.2 * gap(i)); let best = null, s = 0; for (let j = lower(t, b - w); j < C.length && t[j] <= b + w; j++) { const v = (C[j].w + (C[j].b || 0) * 90) * (1 - 0.6 * Math.abs(t[j] - b) / w); if (v > s) { s = v; best = t[j]; } } return best; });
  B = B.map((b, i) => { if (hit[i] != null) return hit[i]; let a = i - 1, z = i + 1; while (a >= 0 && hit[a] == null) a--; while (z < B.length && hit[z] == null) z++; return a >= 0 && z < B.length && z - a < 9 ? hit[a] + (hit[z] - hit[a]) * (b - B[a]) / (B[z] - B[a]) : b; });
  let pre = 0; const m0 = gap(3), m1 = gap(B.length - 3); while (B[0] > (C[0]?.t ?? 0) - 0.02) { B.unshift(B[0] - m0); pre++; } while (B[B.length - 1] < end + 0.1) B.push(B[B.length - 1] + m1); for (let i = 1; i < B.length; i++) if (B[i] - B[i - 1] < 0.05) B[i] = B[i - 1] + 0.05; return { B, pre };
}

// ---------- Ritem: vsaka doba dobi najpreprostejšo delitev, ki še pojasni začetke ----------
// Cene delitev in dovoljen odmik so poiskane na 26 pravih izvedbah z notami (ASAP) in 74 pop pesmih: na mestu je 89 % oziroma 98 % tonov
const DVO = [[1, 0], [2, 0.03], [4, 0.53], [3, 0.21], [6, 4.75], [8, 8.2]], TRO = [[1, 0], [3, 0.95], [6, 2.4], [2, 3], [4, 1.5], [12, 3]], TURN = 3.4;
const same = d => 2.4 + Math.max(0, Math.abs(d) - 0.055) * 150; // dva udarca na istem mestu: v redu le, če sta skoraj hkrati

export function rhythm(C, B, tri = false) {
  const per = B.map(() => []); for (const c of C) { let i = Math.max(0, Math.min(B.length - 2, lower(B, c.t + 1e-6) - 1)); per[i].push({ c, f: (c.t - B[i]) / (B[i + 1] - B[i]) }); }
  const DIV = tri ? TRO : DVO, odd = d => (tri ? d % 3 !== 0 : d % 3 === 0); let old = null, z = -9;
  for (let i = 0; i < B.length - 1; i++) {
    const L = per[i], T = B[i + 1] - B[i], sd = Math.max(0.062, 0.0475 / T), opt = DIV.map(([d, lam]) => { let cost = lam; const at = []; let last = -1, lt = 0; for (const { f, c } of L) { let g = Math.round(f * d); const e = (f - g / d) / sd; cost += Math.min(20, e * e) * (0.5 + 0.5 * Math.min(1, c.w / 90)); if (g === last) cost += same(c.t - lt); last = g; lt = c.t; at.push(g * Q / d); } return { d, cost, at }; }), a = L[0]?.c.t;
    old = opt.map(o => { if (!old) return { ...o, sum: o.cost, from: null }; let b = null; for (const p of old) { const s = p.sum + (odd(p.d) !== odd(o.d) && p.d > 1 && o.d > 1 ? TURN : 0) + (p.at[p.at.length - 1] === Q && o.at[0] === 0 ? same(a - z) : 0); if (!b || s < b.s) b = { s, p }; } return { ...o, sum: b.s + o.cost, from: b.p }; }); if (L.length) z = L[L.length - 1].c.t;
  }
  let x = old.reduce((a, b) => (b.sum < a.sum ? b : a)); const way = []; while (x) { way.unshift(x); x = x.from; }
  const tern = new Set(); let two = 0, three = 0; way.forEach((o, i) => { per[i].forEach(({ c }, j) => { c.q = i * Q + o.at[j]; }); const f = o.at.filter(a => a % Q); if (!f.length) return; const third = f.some(a => a % 8 === 0) && f.every(a => a % 4 === 0), half = f.some(a => a % 12 === 0 || a % 6 === 0) && f.every(a => a % 3 === 0 && a % 8); if (third) three++; else if (half) two++; if (!tri && f.some(a => a % 6 && a % 3)) tern.add(i); });
  const M = new Map(); for (const c of C) { const e = M.get(c.q) || M.set(c.q, { q: c.q, n: [], arp: 0 }).get(c.q); e.n.push(...c.n); if (c.arp) e.arp = 1; } return { E: [...M.values()].sort((a, b) => a.q - b.q).map(e => ({ ...e, n: one(e.n) })), tern, two, three };
}
const one = L => { const m = new Map(); for (const n of L) if (!m.has(n.p) || m.get(n.p).v < n.v) m.set(n.p, n); return [...m.values()].sort((a, b) => a.p - b.p); };

// ---------- Roki ----------
// Mreža pove verjetnost za vsak ton (n.r), tu se izbere najboljši rez vsakega akorda: razpon, ki ga roka zmore, in čim manj skokov
export const W = { net: 1, span: 1.6, wide: 5, move: 0.05, lo: 0.03, hi: 0.1, over: 0.06, many: 6, lc: 62, rc: 58 };
export function hands(E, w = W) {
  let beam = [{ s: 0, l: [48, 48, -9], r: [70, 70, -9], cut: null, up: null }];
  for (const e of E) {
    const P = e.n.map(n => n.p), N = P.length, t = e.n[0].s, next = [], pr = [0]; for (const n of e.n) { const r = Math.min(0.995, Math.max(0.005, n.r ?? 0.5)); pr.push(pr[pr.length - 1] - Math.log((1 - r) / r)); }
    const cost = (H, h) => { if (!H.length) return 0; const a = H[0], b = H[H.length - 1], d = b - a, c = (a + b) / 2, dt = Math.max(0.05, t - h[2]); let k = d > 12 ? (d - 12) * w.span : 0; if (d > 16) k += w.wide; if (H.length > 5) k += w.many; const jump = Math.max(0, Math.max(h[1], b) - Math.min(h[0], a) - 9); return k + jump * w.move * Math.min(3, 0.6 / dt) + Math.abs(c - (h[0] + h[1]) / 2) * 0.03; };
    for (const b of beam) for (let c = 0; c <= N; c++) {
      const L = P.slice(0, c), R = P.slice(c); let k = cost(L, b.l) + cost(R, b.r) + w.net * pr[c]; for (const p of L) k += Math.max(0, p - w.lc) * w.lo; for (const p of R) k += Math.max(0, w.rc - p) * w.hi;
      if (!L.length && t - b.l[2] < 1.2) k += Math.max(0, (b.l[0] + b.l[1]) / 2 - R[0] + 2) * w.over; if (!R.length && t - b.r[2] < 1.2) k += Math.max(0, L[L.length - 1] - (b.r[0] + b.r[1]) / 2 + 2) * w.over;
      next.push({ s: b.s + k, l: L.length ? [L[0], L[L.length - 1], t] : b.l, r: R.length ? [R[0], R[R.length - 1], t] : b.r, cut: c, up: b });
    }
    next.sort((a, b) => a.s - b.s); const seen = new Set(); beam = []; for (const x of next) { const key = x.l.slice(0, 2) + '|' + x.r.slice(0, 2); if (!seen.has(key)) { seen.add(key); beam.push(x); if (beam.length > 23) break; } }
  }
  let x = beam[0]; for (let i = E.length - 1; i >= 0; i--) { E[i].n.forEach((n, j) => { n.h = j < x.cut ? 'l' : 'r'; }); x = x.up; } return E;
}

// ---------- Tonaliteta in imena ----------
// Pogostost tonov v duru in molu (logaritem), izmerjena na 909 pop pesmih in 157 skladbah s pravimi notami; predznake zadene v 98 % oziroma 96 %
const DUR = [-1.606, -5.487, -2.027, -5.143, -1.962, -2.375, -4.688, -1.607, -4.627, -2.109, -4.625, -2.612], MOL = [-1.643, -4.574, -2.425, -1.939, -4.544, -2.119, -4.583, -1.71, -2.525, -4.148, -2.089, -3.803];
const weigh = (h, n) => { h[n.p % 12] += Math.min(1.5, n.e - n.s) * (0.4 + n.v / 127); }, fit = h => { const s = h.reduce((a, b) => a + b) || 1; return Array.from({ length: 24 }, (_, k) => { const T = k > 11 ? MOL : DUR; let v = 0; for (let i = 0; i < 12; i++) v += h[(i + k) % 12] * T[i]; return v / s; }); };
export function keyOf(notes) { const h = Array(12).fill(0); for (const n of notes) weigh(h, n); const f = fit(h), k = f.indexOf(Math.max(...f)); return modeOf(notes, k > 11 ? (k + 3) % 12 : k); }
// Predznaki so znani: dur ali vzporedni mol? Odločijo bas na koncu in začetku, vodilni ton in kaj je najpogosteje v basu (69 od 72 skladb; samo po pogostosti tonov 52)
export function modeOf(notes, dur) {
  if (!notes.length) return dur; const mol = (dur + 9) % 12, h = Array(12).fill(0), b = Array(12).fill(0), S = [...notes].sort((x, y) => x.s - y.s), low = L => L.reduce((x, y) => (y.p < x.p ? y : x)).p % 12, on = p => (p === mol) - (p === dur); for (const n of notes) weigh(h, n);
  for (let i = 0; i < S.length;) { let j = i, l = S[i]; while (j < S.length && S[j].s - S[i].s < 0.05) { if (S[j].p < l.p) l = S[j]; j++; } if (l.p < 60) b[l.p % 12] += Math.min(1.5, l.e - l.s); i = j; }
  const t = S[S.length - 1].s, up = h[(mol + 11) % 12], v = 2 * on(low(S.filter(n => n.s > t - 0.6))) + 0.8 * on(low(S.filter(n => n.s < S[0].s + 2))) + 8 * (up / (up + h[(mol + 10) % 12] + 1e-6) - 0.17) + 4 * (b[mol] - b[dur]) / (b.reduce((x, y) => x + y) || 1); return v > 0 ? 12 + mol : dur;
}
// Pesem se lahko prestavi: tonaliteta po taktih z visoko ceno za spremembo. Vrne [[takt, tonaliteta], …]
export function keysOf(groups, cost = 5) {
  const n = groups.length; if (!n) return [[0, 0]]; const F = groups.map(g => { const h = Array(12).fill(0); for (const x of g) weigh(h, x); return g.length ? fit(h) : Array(24).fill(0); }), B = []; let V = F[0];
  for (let i = 1; i < n; i++) { let m = 0; for (let k = 1; k < 24; k++) if (V[k] > V[m]) m = k; const b = []; V = F[i].map((f, k) => { const go = V[m] - cost > V[k]; b.push(go ? m : k); return f + (go ? V[m] - cost : V[k]); }); B.push(b); }
  let k = V.indexOf(Math.max(...V)); const P = [k]; for (let i = n - 2; i >= 0; i--) { k = B[i][k]; P.unshift(k); } const R = []; P.forEach((x, i) => { if (!i || x !== P[i - 1]) R.push([i, x]); });
  // Vsak del dobi še dur ali mol glede na vse svoje tone; sprememba med vzporednima (isti predznaki) ni sprememba
  const Z = []; R.forEach(([i], j) => { const x = keyOf(groups.slice(i, R[j + 1]?.[0] ?? n).flat()), w = Z[Z.length - 1]; if (!w || signs(w[1]) !== signs(x)) Z.push([i, x]); }); return Z.length < 2 ? [[0, keyOf(groups.flat())]] : Z;
}
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]; // duri: predznaki od C naprej; H ima 5 višajev, Des 5 nižajev, Fis/Ges 6
export const signs = k => FIFTHS[k > 11 ? (k + 3) % 12 : k];
const LET = 'CDEFGAB', PURE = [0, 2, 4, 5, 7, 9, 11], LINE = [0, 2, 4, -1, 1, 3, 5]; // mesto črke na kvintnem traku
export function spell(p, f, mol, up, not = '') { // f: predznaki; izbere ime, ki je na kvintnem traku najbližje tonaliteti
  let best = null; for (let l = 0; l < 7; l++) for (let a = -2; a < 3; a++) { if (mod(PURE[l] + a, 12) !== p % 12 || LET[l] === not) continue; const pos = LINE[l] + 7 * a - f, c = mol ? 4.5 : 2.6, d = Math.abs(pos - c) + (Math.abs(a) > 1 ? 4 : 0) - (up != null && a ? (up === a > 0 ? 0.8 : 0) : 0); if (!best || d < best.d) best = { d, l, a }; } return { step: LET[best.l], alter: best.a, oct: Math.floor((p - best.a) / 12) - 1 };
}

// Sozvok: dva tona pol tona narazen ne smeta stati na isti črti (B in H postaneta Ais in H ali B in Ces)
export function spellAll(P, f, mol, up) { const N = P.map(p => spell(p, f, mol, up)), far = x => Math.abs(LINE[LET.indexOf(x.step)] + 7 * x.alter - f - (mol ? 4.5 : 2.6)) + (Math.abs(x.alter) > 1 ? 4 : 0); for (let i = 1; i < N.length; i++) if (N[i].step === N[i - 1].step && N[i].oct === N[i - 1].oct && P[i] !== P[i - 1]) { const a = spell(P[i], f, mol, up, N[i].step), b = spell(P[i - 1], f, mol, up, N[i].step), free = i < 2 || b.step !== N[i - 2].step || b.oct !== N[i - 2].oct; if (free && far(b) + far(N[i]) < far(a) + far(N[i - 1])) N[i - 1] = b; else N[i] = a; } return N; }

// ---------- Trajanja: dvodelna doba je četrtinka (24), tridelna je četrtinka s piko (24 = tri osminke) ----------
const T2 = [[96, 'whole', 0], [72, 'half', 1], [48, 'half', 0], [36, 'quarter', 1], [24, 'quarter', 0], [18, 'eighth', 1], [12, 'eighth', 0], [6, '16th', 0], [3, '32nd', 0]], TRI = [[16, 'quarter', 0], [8, 'eighth', 0], [4, '16th', 0], [2, '32nd', 0], [1, '64th', 0]];
const T3 = [[96, 'whole', 1], [48, 'half', 1], [24, 'quarter', 1], [16, 'quarter', 0], [12, 'eighth', 1], [8, 'eighth', 0], [6, '16th', 1], [4, '16th', 0], [2, '32nd', 0], [1, '64th', 0]]; // duola sta dve osminki s piko, zato oznaka ni potrebna
const fit2 = (p, v, bar) => (v === 96 ? p === 0 && bar === 96 : v === 72 ? p % Q === 0 && (bar === 72 ? p === 0 : p % 96 === 0 || p % 96 === 24) : v === 48 ? p % Q === 0 && p + 48 <= bar : v === 36 ? p % 48 === 0 || p % 48 === 12 || (bar === 72 && p % Q === 0) : v === 24 ? p % 12 === 0 && (p % 24 === 0 || p % 48 === 12 || bar === 72) : v === 18 ? p % Q === 0 || p % Q === 6 : v === 12 ? p % 12 === 0 || p % Q === 6 : v === 6 ? p % 6 === 0 : p % 3 === 0);
const fit3 = (p, v) => (v === 96 ? p === 0 : v === 48 || v === 24 ? p % Q === 0 : v === 16 ? p % 8 === 0 && p % Q < 16 : v === 12 ? p % 12 === 0 : v === 8 ? p % 4 === 0 && p % Q < 20 : v === 6 ? p % 6 === 0 : v === 4 ? p % 4 === 0 : p % v === 0);
function split(p, len, bar, odd, b0, tri) { // odd: dobe s triolami
  const out = []; while (len > 0) {
    const i = Math.floor(p / Q), left = (i + 1) * Q - p;
    if (odd.has(b0 + i) && !(p % Q === 0 && len >= Q)) { const v = TRI.find(x => x[0] <= Math.min(len, left) && p % Math.min(x[0], 8) === 0) || TRI[TRI.length - 1], d = Math.min(v[0], len, left); out.push([p, d, v[1], 0, 3]); p += d; len -= d; continue; }
    let lim = len; for (let j = i + 1; j * Q < p + len; j++) if (odd.has(b0 + j) && p + len < (j + 1) * Q) { lim = j * Q - p; break; } // do dobe z drugo delitvijo ne seže čez mejo
    const L = tri ? T3 : T2, v = L.find(x => x[0] <= lim && (tri ? fit3(p, x[0]) && (x[0] <= left || p % Q === 0) : fit2(p, x[0], bar))) || L[L.length - 1], d = Math.min(v[0], len); out.push([p, d, v[1], v[2], 0]); p += d; len -= d;
  } return out;
}

// ---------- Od tonov do taktov ----------
// Udarci z znanim mestom E: [{ q, arp, n: [{ p, h, end (konec v 24-inah), len (koliko sekund je tipka pritisnjena), pre }] }], bars: [{ b, m }] → takti z zapisanimi dolžinami za obe roki
export function engrave(E, bars, { tri = false, tern = new Set(), keys = [[0, 0]] } = {}) {
  const at = q => { let a = 0, z = bars.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (bars[m].b * Q <= q) a = m; else z = m - 1; } return a; }, out = bars.map(b => ({ ...b, r: [], l: [] }));
  for (const h of ['r', 'l']) {
    const L = E.map(e => ({ q: e.q, arp: e.arp, n: e.n.filter(n => n.h === h) })).filter(e => e.n.length);
    L.forEach((e, i) => {
      const bi = at(e.q), endBar = (bars[bi].b + bars[bi].m) * Q, stop = i + 1 < L.length ? L[i + 1].q : endBar, real = Math.max(...e.n.map(n => n.end)), key = Math.max(...e.n.map(n => n.len ?? 1)); let z = stop;
      if (stop - real > Q * 0.8 && real < e.q + (stop - e.q) * 0.62) z = Math.min(stop, Math.max(e.q + Q / 2, Math.ceil((real - 2) / Q) * Q)); if (tern.has(Math.floor(e.q / Q)) && z < (Math.floor(e.q / Q) + 1) * Q) z = stop;
      const stac = z - e.q <= Q && key < 0.13 && real - e.q < 0.45 * (z - e.q) ? 1 : 0; let p = e.q, tie = 0;
      while (p < z) { const b = at(p), o = bars[b].b * Q, bar = bars[b].m * Q, to = Math.min(z, o + bar), S = split(p - o, to - p, bar, tern, bars[b].b, tri); for (const [s, d, type, dot, tup] of S) { out[b][h].push({ p: s, d, type, dot, tup, n: e.n, tie, go: o + s + d < z ? 1 : 0, arp: tie ? 0 : e.arp && e.n.length > 2, st: tie ? 0 : stac }); tie = 1; } if (to <= p) break; p = to; }
    });
    out.forEach(b => { const L = b[h].sort((x, y) => x.p - y.p), F = [], bar = b.m * Q; let p = 0; for (const g of [...L, { p: bar }]) { if (g.p > p) for (const [s, d, type, dot, tup] of split(p, g.p - p, bar, tern, b.b, tri)) F.push({ p: s, d, type, dot, tup, n: [] }); if (g.n) F.push(g); p = Math.max(p, g.p + (g.d || 0)); } b[h] = F; });
    // Ključ se zamenja, kadar roka dlje časa igra daleč od svojega črtovja
    let clef = h === 'r' ? 'G' : 'F'; const mean = i => { const L = out.slice(i, i + 2).flatMap(b => b[h].flatMap(g => g.n)); return L.length ? L.reduce((a, n) => a + n.p, 0) / L.length : null; }; out.forEach((b, i) => { const m = mean(i); if (m != null) { if (clef === 'G' && m < (h === 'r' ? 53 : 58)) clef = 'F'; else if (clef === 'F' && m > (h === 'r' ? 58 : 66)) clef = 'G'; } b['c' + h] = clef; });
  }
  return { bars: out, keys, tri, at };
}
// beats, downs: dobe in prve dobe v sekundah. set: { half: 2 | 0.5, m: dob v taktu, o: premik prve dobe, k: tonaliteta, tri: tridelna doba }
export function score({ notes, beats, downs, pedal = [] }, set = {}) {
  const N = graces(notes.map((n, i) => ({ ...n, i: n.i ?? i, gr: null }))), C = clusters(N.filter(n => !n.gr)); if (!C.length) return null; const end = Math.max(...N.map(n => n.s));
  let G = beats; const D = new Set(downs.map(d => G.reduce((a, b, i) => (Math.abs(b - d) < Math.abs(G[a] - d) ? i : a), 0))); let first = [...D].sort((a, b) => a - b);
  if (set.half === 2) { G = G.flatMap((b, i) => (i < G.length - 1 ? [b, (b + G[i + 1]) / 2] : [b])); first = first.map(i => i * 2); } else if (set.half === 0.5) { const o = first.filter(i => i % 2).length > first.length / 2 ? 1 : 0; G = G.filter((_, i) => i % 2 === o); first = [...new Set(first.map(i => (i - o) / 2).filter(Number.isInteger))]; }
  const s0 = snap(G, C, end + 1); if (!s0) return null; const B = s0.B; first = first.map(i => i + s0.pre);
  // Takti: iz prepoznanih prvih dob, ali enakomerno, če je število dob določeno ročno
  const gaps = first.slice(1).map((f, i) => f - first[i]), usual = set.m || med(gaps) || 4; if (set.o) first = first.map(i => i + set.o); const nB = B.length - 1;
  if (set.m || !first.length || set.half === 2 || set.half === 0.5) { const vote = Array(usual).fill(0); for (const f of first) vote[mod(f, usual)]++; const o = vote.indexOf(Math.max(...vote)); first = []; for (let i = o; i < nB; i += usual) first.push(i); }
  first = first.filter(i => i >= 0 && i < nB); while (first[0] > 0) first.unshift(first[0] - usual); while (first[first.length - 1] + usual < nB) first.push(first[first.length - 1] + usual);
  let R = rhythm(C, B), tri = set.tri ?? (R.three > 7 && R.three > 1.9 * R.two); if (tri) R = rhythm(C, B, true); const E = R.E; hands(E); for (const e of E) for (const n of e.n) if (n.fix) n.h = n.fix;
  const qa = E[0].q, qz = E[E.length - 1].q, bars = first.map((b, i) => ({ b, m: (first[i + 1] ?? b + usual) - b })).filter(x => (x.b + x.m) * Q > qa && x.b * Q <= qz); if (!bars.length) return null;
  const time = q => { const i = Math.max(0, Math.min(nB - 1, Math.floor(q / Q))); return B[i] + (B[i + 1] - B[i]) * (q - i * Q) / Q; }, toQ = t => { const i = Math.max(0, Math.min(nB - 1, lower(B, t) - 1)); return (i + (t - B[i]) / (B[i + 1] - B[i])) * Q; };
  const P = [...pedal].sort((a, b) => a[0] - b[0]), sound = n => { const p = P.find(x => x[0] < n.e + 0.05 && x[1] > n.e); return p ? Math.max(n.e, Math.min(p[1], n.s + 9)) : n.e; }; for (const e of E) for (const n of e.n) { n.q = e.q; n.end = toQ(sound(n)); n.len = n.e - n.s; }
  for (const n of N) if (n.gr) { let m = n.gr; while (m.gr) m = m.gr; n.h = m.h; n.q = m.q; (m.pre ||= []).push(n); }
  const S = engrave(E, bars, { tri, tern: R.tern }), inBar = bars.map(() => []); for (const e of E) inBar[S.at(e.q)].push(...e.n); S.keys = set.k != null ? [[0, set.k]] : keysOf(inBar); const beat = med(B.slice(1).map((b, i) => b - B[i]));
  return { ...S, usual, B, N, time, pedal: P.map(([a, z]) => [toQ(a), toQ(z)]), tempo: 60 / beat, start: time(bars[0].b * Q) };
}

// Že urejeno gradivo vadnice → isti zapis. notes: [doba, dolžina v dobah, višina, roka, …], bars: [[prva doba, dob], …]
export function fromLesson({ notes, bars, k, ch = [], tri = false }, a = 0, z = bars.length) {
  const o = bars[a][0], M = new Map(), T = new Set(); notes.forEach((n, i) => { const q = Math.round((n[0] - o) * Q); if (n[0] < o - 0.01 || (bars[z] && n[0] >= bars[z][0] - 0.01)) return; const e = M.get(q) || M.set(q, { q, n: [] }).get(q); e.n.push({ i, p: n[2], h: n[3], end: q + n[1] * Q }); if (!tri && q % 6 && q % 3) T.add(Math.floor(q / Q)); }); const E = [...M.values()].sort((x, y) => x.q - y.q); for (const e of E) e.n.sort((x, y) => x.p - y.p);
  return { ...engrave(E, bars.slice(a, z).map(([b, m]) => ({ b: b - o, m })), { tri, tern: T, keys: [[0, k]] }), usual: bars[a][1], pedal: [], tempo: 0, words: every(ch, bars.slice(a, z)).map(([q, t]) => [Math.round((q - o) * Q), t]) };
}

// ---------- MusicXML ----------
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'), CLEF = { G: '<sign>G</sign><line>2</line>', F: '<sign>F</sign><line>4</line>' };
export const PREFIX = 'n'; // id note v zapisu: n<številka tona>, vezani deli dobijo še -<takt>-<mesto>
const KIND = { '': 'major', m: 'minor', 7: 'dominant', maj7: 'major-seventh', m7: 'minor-seventh', sus4: 'suspended-fourth', sus2: 'suspended-second', dim: 'diminished', m7b5: 'half-diminished', aug: 'augmented', 6: 'major-sixth' };
// Akord za druge programe za note: s pravim pomenom, da ga znajo tudi prestaviti
const harmony = ({ r, q, b }, f, mol) => { const S = (p, n) => { const x = spell(60 + p, f, mol); return `<${n}><${n}-step>${x.step}</${n}-step>${x.alter ? `<${n}-alter>${x.alter}</${n}-alter>` : ''}</${n}>`; }; return `${S(r, 'root')}<kind text="${q}">${KIND[q] || 'other'}</kind>${b >= 0 ? S(b, 'bass') : ''}`; };
// Presledki za imenom: Verovio meri s svojo, ožjo pisavo, zato bi se sosednja akorda sicer dotaknila
const over = (t, c, at, out, f, mol) => `<harmony placement="above">${out && c ? harmony(c, f, mol) : `<root><root-step text="${esc(t)}${'\u00a0'.repeat(Math.round(t.length * 0.6))}">C</root-step></root><kind text="">none</kind>`}${at ? `<offset>${at}</offset>` : ''}<staff>1</staff></harmony>`;
// Akordi nad takte v že napisane note: W[takt] = [[odmik v delih, ime, akord], …]
export function above(src, W, out, k = 0) { const a = src.search(/<part[\s>]/), z = src.indexOf('</part>', a); let i = -1; return src.slice(0, a) + src.slice(a, z).replace(/<measure\b[^>]*>(?:\s*<attributes>[\s\S]*?<\/attributes>)?/g, m => { i++; return m + (W[i] || []).map(([at, t, c]) => over(t, c, at, out, signs(k), k > 11)).join(''); }) + src.slice(z); }
// out: zapis za druge programe; sicer za risanje, kjer akord nosi slovensko ime
// Predznaki pred notami: velja, kar je zapisano na začetku vrste, nato zadnji predznak na isti črti v tem taktu. Vezan ton ga ne ponovi.
const SIGN = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' }, ROW = 'FCGDAEB';
export const inKey = (step, f) => (f > 0 ? (ROW.indexOf(step) < f ? 1 : 0) : ROW.indexOf(step) > 6 + f ? -1 : 0);
export function reader(f) { // vrne funkcijo, ki za vsako noto po vrsti pove, kateri predznak mora biti pred njo
  let now = new Map(), before = new Map(); return { bar(g) { before = new Map([...now].filter(([k, a]) => a !== inKey(k[0], f))); now = new Map(); f = g; }, sign(step, oct, alter, tied) { const k = step + oct, a = now.get(k) ?? inKey(step, f), was = before.get(k); if (tied && a !== alter) return ''; now.set(k, alter); if (a !== alter) return `<accidental>${SIGN[alter]}</accidental>`; if (was != null && was !== alter && !tied) { before.delete(k); return `<accidental cautionary="yes" parentheses="yes">${SIGN[alter]}</accidental>`; } return ''; } };
}
export function xml(S, { title = '', by = '', shift = 0, pedal = false, out = false } = {}) {
  const X = [], names = new Map(), see = { r: reader(0), l: reader(0) }, prev = { r: null, l: null }; let f = 0, mol = false, sig = '', cl = { r: '', l: '' };
  S.bars.forEach((B, b) => {
    const kk = S.keys.find(k => k[0] === b), sg = B.m + (S.tri ? 't' : ''); let s = `<measure number="${b + 1}">`, a = ''; if (kk || !b) { const k0 = (kk || S.keys[0])[1], k = (k0 > 11 ? 12 : 0) + mod(k0 + shift, 12); f = signs(k); mol = k > 11; a += `<key><fifths>${f}</fifths><mode>${mol ? 'minor' : 'major'}</mode></key>`; }
    if (sg !== sig) { a += `<time><beats>${S.tri ? B.m * 3 : B.m}</beats><beat-type>${S.tri ? 8 : 4}</beat-type></time>`; sig = sg; } if (!b) a += '<staves>2</staves>'; for (const [h, n] of [['r', 1], ['l', 2]]) if (cl[h] !== B['c' + h]) { a += `<clef number="${n}">${CLEF[B['c' + h]]}</clef>`; cl[h] = B['c' + h]; }
    see.r.bar(f); see.l.bar(f); if (a) s += `<attributes>${b ? '' : `<divisions>${S.tri ? Q / 3 * 2 : Q}</divisions>`}${a}</attributes>`; if (!b && S.tempo) s += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit>${S.tri ? '<beat-unit-dot/>' : ''}<per-minute>${Math.round(S.tempo)}</per-minute></metronome></direction-type><staff>1</staff></direction>`;
    if (pedal) for (const [x, z] of S.pedal) for (const [q, t] of [[x, 'start'], [z, 'stop']]) if (S.at(q) === b && q >= B.b * Q) s += `<direction placement="below"><direction-type><pedal type="${t}" line="no" sign="yes"/></direction-type><offset>${Math.round(q - B.b * Q)}</offset><staff>2</staff></direction>`;
    for (const [q, t, c] of S.words || []) if (S.at(q) === b) s += over(t, c, Math.round(q - B.b * Q), out, f, mol);
    for (const h of ['r', 'l']) {
      const G = B[h], beam = beams(G, B.m, S.tri); if (h === 'l') s += `<backup><duration>${B.m * Q}</duration></backup>`; const v = h === 'r' ? 1 : 5, st = h === 'r' ? 1 : 2; let tup = null, sg = ''; const name = (n, tied, q) => { sg = see[h].sign(q.step, q.oct, q.alter, tied); return `<pitch><step>${q.step}</step>${q.alter ? `<alter>${q.alter}</alter>` : ''}<octave>${q.oct}</octave></pitch>`; };
      G.forEach((g, i) => {
        const beat = Math.floor(g.p / Q), nx = G[i + 1], open = g.tup && tup !== beat, close = g.tup && (!nx || Math.floor(nx.p / Q) !== beat || !nx.tup), dur = `<duration>${g.d}</duration>`; if (g.tup) tup = beat;
        const tail = `<voice>${v}</voice><type>${g.type}</type>${g.dot ? '<dot/>' : ''}`, tm = g.tup ? `<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>` : '', tn = (open ? '<tuplet type="start" bracket="yes"/>' : '') + (close ? '<tuplet type="stop"/>' : '');
        if (!g.n.length) { const full = g.d === B.m * Q; s += `<note><rest${full ? ' measure="yes"' : ''}/>${dur}<voice>${v}</voice>${full ? '' : `<type>${g.type}</type>${g.dot ? '<dot/>' : ''}`}${tm}<staff>${st}</staff>${tn ? `<notations>${tn}</notations>` : ''}</note>`; return; }
        if (!g.tie) for (const n of g.n) for (const x of n.pre || []) s += `<note id="${PREFIX}${x.i}"><grace slash="yes"/>${name(x, 0, spell(x.p + shift, f, mol, x.p < n.p))}<voice>${v}</voice><type>eighth</type>${sg}<staff>${st}</staff></note>`;
        const w = prev[h], top = g.n[g.n.length - 1].p + shift, A = g.tie ? g.n.map(n => names.get(n)) : spellAll(g.n.map(n => n.p + shift), f, mol, w == null || top === w ? null : top > w); g.n.forEach((n, j) => names.set(n, A[j]));
        g.n.forEach((n, j) => { const q = name(n, g.tie, A[j]); if (j === g.n.length - 1) prev[h] = n.p + shift; const nt = (g.tie ? '<tied type="stop"/>' : '') + (g.go ? '<tied type="start"/>' : '') + (j ? '' : tn) + (g.st && !j ? '<articulations><staccato/></articulations>' : '') + (g.arp ? '<arpeggiate/>' : '');
          s += `<note id="${PREFIX}${n.i}${g.tie ? `-${b}-${g.p}` : ''}">${j ? '<chord/>' : ''}${q}${dur}${g.tie ? '<tie type="stop"/>' : ''}${g.go ? '<tie type="start"/>' : ''}${tail}${sg}${tm}<staff>${st}</staff>${j ? '' : (beam[i] || []).map((t, z) => `<beam number="${z + 1}">${t}</beam>`).join('')}${nt ? `<notations>${nt}</notations>` : ''}</note>`; });
      });
    }
    X.push(s + '</measure>');
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><identification>${by ? `<creator type="arranger">${esc(by)}</creator>` : ''}<encoding><software>Kolo pesmi</software></encoding></identification><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${X.join('')}</part></score-partwise>`;
}
const flags = t => ({ eighth: 1, '16th': 2, '32nd': 3, '64th': 4 })[t] || 0;
function beams(G, m, tri) {
  const R = {}, pair = g => !tri && m % 2 === 0 && G.every(x => Math.floor(x.p / 48) !== Math.floor(g.p / 48) || (x.type === 'eighth' && !x.tup && !x.dot && x.n.length)), group = g => (pair(g) ? 'h' + Math.floor(g.p / 48) : 'b' + Math.floor(g.p / Q)); let run = [];
  const done = () => { if (run.length > 1) run.forEach((i, j) => { const n = flags(G[i].type), a = j ? flags(G[run[j - 1]].type) : 0, z = j + 1 < run.length ? flags(G[run[j + 1]].type) : 0; R[i] = Array.from({ length: n }, (_, l) => (a > l && z > l ? 'continue' : z > l ? 'begin' : a > l ? 'end' : j ? 'backward hook' : 'forward hook')); }); run = []; };
  G.forEach((g, i) => { if (!flags(g.type) || !g.n.length) return done(); if (run.length && group(G[run[0]]) !== group(g)) done(); run.push(i); }); done(); return R;
}
// ---------- MIDI: točno tako, kot je bilo zaigrano ----------
export function midi(notes, pedal = [], shift = 0) {
  const T = 480, ev = [], at = t => Math.round(Math.max(0, t) * T * 2); for (const n of notes) ev.push([at(n.s), 1, n.h === 'l' ? 145 : 144, n.p + shift, n.v], [Math.max(at(n.s) + 1, at(n.e)), 0, n.h === 'l' ? 129 : 128, n.p + shift, 0]); for (const [a, z] of pedal) for (const c of [176, 177]) ev.push([at(a), 2, c, 64, 127], [at(z), 2, c, 64, 0]); ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const D = [], vl = x => { const o = [x & 127]; while (x >>= 7) o.unshift((x & 127) | 128); D.push(...o); }; let t = 0; D.push(0, 255, 81, 3, 7, 161, 32); for (const e of ev) { vl(e[0] - t); t = e[0]; D.push(e[2], e[3], e[4]); } D.push(0, 255, 47, 0); const u = n => [n >> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]; return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, T >> 8, T & 255, 77, 84, 114, 107, ...u(D.length), ...D]);
}
