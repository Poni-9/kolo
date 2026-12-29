// Od tonov do dob in taktov v dveh korakih: najprej najboljša pot po tonih in zvoku, nato mreža nad dobami, ki vidi menjave akordov in bas
import { clusters, graces } from './score.js';
import { bars } from './takt.js';
import { beatFeats, NF } from './dobnik.js';

export function prepare(notes, nets, run, feats) {
  const N = notes.map((n, i) => ({ s: n[0], e: n[1], p: n[2], v: n[3], i })).sort((a, b) => a.s - b.s || a.p - b.p), X = feats(N), r = run(nets.roke, X, N.length), d = run(nets.dobe, X, N.length), m = nets.melodija ? run(nets.melodija, X, N.length) : null;
  N.forEach((n, i) => { n.r = r[i]; n.b = d[2 * i]; n.d = d[2 * i + 1]; n.mel = m ? +(m[i] > 0.5) : 0; }); return { N, first: new Map() };
}
const soft = a => { const m = Math.max(...a), e = a.map(x => Math.exp(x - m)), s = e.reduce((x, y) => x + y); return e.map(x => x / s); }, cl = (x, a, b) => Math.min(b, Math.max(a, x));
// Za vsako dobo verjetnost, da se tam začne takt, in za vso mrežo, ali je prava, dvakrat pregosta ali dvakrat preredka
export function look(N, B, nets, run) {
  const net = nets.takt, n = B.length - 1, X = beatFeats(N, B), { mu, sd } = net.w; for (let i = 0; i < n; i++) for (let j = 0; j < NF; j++) X[i * NF + j] = (X[i * NF + j] - mu[j]) / sd[j];
  const O = run(net, X, n, true), p = [], lev = [0, 0, 0]; for (let i = 0; i < n; i++) { p.push(1 / (1 + Math.exp(-O[i * 4]))); soft([O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3]]).forEach((x, k) => (lev[k] += Math.log(x + 1e-6) / n)); } return { p, lev: soft(lev.map(x => x * 4)) };
}
const close = B => [...B, 2 * B[B.length - 1] - B[B.length - 2]], twice = B => B.flatMap((b, i) => (i < B.length - 1 ? [b, (b + B[i + 1]) / 2] : [b]));
// Prve dobe: najboljša pot po dobah; v štiridobnem taktu je redko dovoljen tudi dvodobni
export function downs(p, q, { m = [4, 3], short = 3.4, odd = 3.9, wq = 0.57, three = -1.5 } = {}) {
  let best = null; const n = p.length, on = p.map((x, i) => Math.log(cl(x, 0.02, 0.98)) + (q ? wq * Math.log(cl(q[i], 0.03, 0.97)) : 0)), off = p.map((x, i) => Math.log(1 - cl(x, 0.02, 0.98)) + (q ? wq * Math.log(1 - cl(q[i], 0.03, 0.97)) : 0));
  for (const M of m) { let V = Array.from({ length: M }, (_, k) => (k ? off[0] : on[0])); const B = []; for (let i = 1; i < n; i++) { const W = [], b = []; for (let k = 0; k < M; k++) { let v = k ? V[k - 1] : V[M - 1], f = k ? k - 1 : M - 1; if (!k && M > 2) { if (V[1] - (M === 4 ? short : odd) > v) { v = V[1] - (M === 4 ? short : odd); f = 1; } if (M === 4 && V[2] - odd > v) { v = V[2] - odd; f = 2; } } W.push(v + (k ? off[i] : on[i])); b.push(f); } B.push(b); V = W; }
    const s = Math.max(...V) + (M === 4 ? 0 : three); if (!best || s > best.s) { let k = V.indexOf(Math.max(...V)); const D = []; for (let i = n - 1; i >= 0; i--) { if (!k) D.push(i); if (i) k = B[i - 1][k]; } best = { s, m: M, D: D.reverse() }; } }
  return best;
}
export function measures(cur, nets, run, set = {}) {
  const ed = set.ed || {}, gone = new Set(ed.d), notes = cur.N.filter(n => !gone.has(n.i)).map(n => ({ ...n, p: n.p + (ed.p?.[n.i] || 0), fix: ed.h?.[n.i] || n.h0 })), id = JSON.stringify(set.tap || 0); if (cur.G && !set.tap) return { notes, beats: cur.G.beats, downs: cur.G.downs, sure: true }; // uvožene note: dobe so že zapisane
  if (!cur.first.has(id)) {
    const C = clusters(graces(cur.N.map(n => ({ ...n }))).filter(n => !n.gr)), T = Math.ceil((cur.N[cur.N.length - 1].s + 1.5) * 50), A = cur.A; for (const c of C) { c.b = c.n.reduce((a, n) => a + n.b, 0) / c.n.length; c.d = c.n.reduce((a, n) => a + n.d, 0) / c.n.length; }
    const R = bars(C, T, A, set.tap ? { tap: set.tap, m: [4, 3, 2] } : {}); let B = R.beats, D = R.downs, sure = 1; if (B.length > 11 && !set.tap && nets.takt) {
      // Prava gostota dob, nato prve dobe
      let G = look(cur.N, close(B), nets, run); if (G.lev[2] > 0.6 || G.lev[1] > 0.6) { const Z = G.lev[2] > 0.6 ? [twice(B)] : [0, 1].map(o => B.filter((_, i) => i % 2 === o)); for (const z of Z) { if (z.length > 3 && (z[z.length - 1] - z[0]) / (z.length - 1) > 1.2) continue; const g = look(cur.N, close(z), nets, run); if (g.lev[0] > G.lev[0]) { G = g; B = z; } } }
      const q = A ? B.map(t => { const f = Math.round(t * 50); let d = 0; for (let i = -2; i < 3; i++) d = Math.max(d, A.d[f + i] || 0); return d; }) : null, X = downs(G.p, q, {}); D = X.D.map(i => B[i]); sure = X.D.reduce((a, i) => a + G.p[i], 0) / X.D.length;
    } cur.first.set(id, { beats: B, downs: D, sure });
  }
  const F = cur.first.get(id); return { notes, beats: F.beats, downs: F.downs, sure: F.sure > 0.5 };
}
