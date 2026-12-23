// Prstni red: majhna mreža, naučena na 106 posnetkih pianistov (PianoVAM), nato izbira, ki je v roki izvedljiva
import { load, run, feats } from '../note/gru.js';

let net = null; const ready = () => (net ||= fetch('note/m1/prsti.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => load(b).prsti).catch(e => { net = null; throw e; }));
// Za takte a do z vpiše prste tja, kjer jih še ni. Leva roka se bere zrcalno čez D, zato je mreža ena sama.
export async function fingers(M, a, z) {
  const o = M.bars[a][0], e = M.bars[z - 1][0] + M.bars[z - 1][1]; if (!M.notes.some(n => !n[5] && n[0] >= o - 0.02 && n[0] < e)) return false; const N = await ready(), b = 60 / (M.bpm || 90);
  for (const h of ['r', 'l']) {
    const A = M.notes.filter(n => n[3] === h && n[0] > o - 8 && n[0] < e + 4), L = A.map(n => ({ s: n[0] * b, e: (n[0] + n[1]) * b, p: h === 'l' ? 124 - n[2] : n[2], v: n[4] * 127, n })).sort((x, y) => x.s - y.s || x.p - y.p); if (!L.length) continue; const O = run(N, feats(L), L.length, true);
    for (let i = 0; i < L.length;) {
      let j = i + 1; while (j < L.length && L[j].s - L[i].s < 0.03) j++; const G = L.slice(i, j), k = Math.min(5, G.length); if (G.length <= 5) { let best = null; const go = (x, from, s, F) => { if (x === k) { if (!best || s > best.s) best = { s, F }; return; } for (let f = from; f <= 5 - (k - 1 - x); f++) go(x + 1, f + 1, s + O[(i + x) * 5 + f - 1] - (x && (G[x].p - G[x - 1].p) > 3 + 3 * (f - F[x - 1]) ? 3 : 0), [...F, f]); }; go(0, 1, 0, []); G.forEach((g, x) => { if (!g.n[5] && best) g.n[5] = best.F[x]; }); } i = j;
    }
  }
  return true;
}
