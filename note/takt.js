// Dobe in takti: najboljša pot po možnih dobah (kazalec po taktu, kot pri Böcku in Krebsu, a po dobah namesto po slikah, zato je stokrat hitrejša).
// Združi mrežo, ki posluša zvok (b, d: verjetnost dobe in prve dobe, 50 na sekundo), in mrežo, ki bere tone (C[i].b, C[i].d). Tempo se spreminja počasi, zato posamezna napaka ne podre takta.
const FPS = 50;
export const OPT = { lo: 42, hi: 190, tight: 45, mid: 84, wide: 0.7, pw: 0.25, wn: 1, wa: 0.35, wd: 1, wda: 0.5, miss: -1.1, dist: 0.25, short: 6, odd: 8, three: -2 };
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
// C: udarci z b in d; T: število slik; A = { b, d } iz zvoka ali null; tap: prve dobe, ki jih je človek natapkal
export function bars(C, T, A = null, o = {}) {
  o = { ...OPT, ...o }; const P0 = Math.round(60 * FPS / o.hi), P1 = Math.round(60 * FPS / o.lo), nP = P1 - P0 + 1, w = 3;
  const reach = Array.from({ length: nP }, () => []); for (let i = 0; i < nP; i++) { let s = 0; const R = []; for (let j = 0; j < nP; j++) { const v = -o.tight * Math.abs(Math.log((P0 + j) / (P0 + i))); s += Math.exp(v); if (v > -9) R.push([j, v]); } for (const [j, v] of R) reach[j].push([i, v - Math.log(s)]); }
  const tempo = Float64Array.from({ length: nP }, (_, j) => -0.5 * (Math.log2(60 * FPS / (P0 + j) / o.mid) / o.wide) ** 2 * o.pw);
  // Vsota kazni za udarce med dobama in najboljši udarec ob vsaki sliki
  const no = new Float64Array(T + 2), on = new Float64Array(T).fill(o.miss), dn = new Float64Array(T), up = new Float64Array(T), near = new Float64Array(T).fill(1e9);
  for (const c of C) { const t = Math.round(c.t * FPS), b = cl(c.b ?? 0.4, 0.02, 0.98), q = cl((c.d ?? 0.1) / Math.max(b, 0.05), 0.03, 0.97); if (t < 0 || t >= T) continue; no[t + 1] += o.wn * Math.log(1 - b); for (let i = -w; i <= w; i++) if (t + i >= 0 && t + i < T) { const v = o.wn * Math.log(b) - o.dist * Math.abs(i) * Math.min(1, b * 1.5); if (v > on[t + i] || near[t + i] > 1e8) { on[t + i] = Math.max(o.miss * 2, v); near[t + i] = i; dn[t + i] = o.wd * Math.log(q); up[t + i] = o.wd * Math.log(1 - q); } } }
  for (let t = 0; t < T; t++) { if (near[t] > 1e8) { dn[t] = o.wd * -1.6; up[t] = o.wd * -0.25; } if (A) { let b = 0, d = 0; for (let i = -1; i < 2; i++) { b = Math.max(b, A.b[t + i] || 0); d = Math.max(d, A.d[t + i] || 0); } b = cl(b, 0.02, 0.98); on[t] += o.wa * Math.log(b / (1 - b)); const q = cl(d / Math.max(b, 0.05), 0.03, 0.97); dn[t] += o.wda * Math.log(q); up[t] += o.wda * Math.log(1 - q); } }
  if (o.tap?.length) { for (const x of o.tap) { const t = Math.round(x * FPS); for (let i = -12; i <= 12; i++) if (t + i >= 0 && t + i < T) { up[t + i] -= 6; if (Math.abs(i) < 9) { dn[t + i] += 9 - Math.abs(i) * 0.5; on[t + i] += 4; } } } const a = Math.round(o.tap[0] * FPS), z = Math.round(o.tap[o.tap.length - 1] * FPS); for (let t = Math.max(0, a - 12); t < Math.min(T, z + 12); t++) if (!o.tap.some(x => Math.abs(x * FPS - t) < 13)) dn[t] -= 9; }
  for (let t = 0; t <= T; t++) no[t + 1] += no[t]; const sum = (a, b) => (b > a ? no[Math.min(T, b)] - no[Math.max(0, a)] : 0);
  let best = null; for (const M of o.m || [4, 3]) {
    const S = M * nP, V = new Float32Array(T * S).fill(-1e9), B = new Int32Array(T * S), val = new Float64Array(nP * M), from = new Int32Array(nP * M);
    const prev = k => (k ? [[k - 1, 0]] : M === 4 ? [[3, 0], [1, -o.short], [2, -o.odd]] : M === 3 ? [[2, 0], [1, -o.odd]] : [[M - 1, 0]]);
    for (let t = 0; t < T; t++) for (let k = 0; k < M; k++) {
      const obs = on[t] + (k ? up[t] : dn[t]), row = t * S + k * nP, start = t < P1 + 5 ? sum(0, t - w) - 3 - (t / FPS) * 0.3 : -1e9; let any = false;
      for (let i = 0; i < nP; i++) { const u = t - P0 - i; let v = -1e9, f = -1; if (u >= 0) { const s = sum(u + w + 1, t - w); for (const [p, c] of prev(k)) { const x = V[u * S + p * nP + i] + c; if (x > v) { v = x; f = p; } } v += s; } val[i] = v; from[i] = f; if (v > -1e8) any = true; }
      for (let j = 0; j < nP; j++) { let v = start, f = -1; if (any) for (const [i, l] of reach[j]) { const x = val[i] + l; if (x > v) { v = x; f = from[i] * nP + i; } } V[row + j] = v + obs + tempo[j]; B[row + j] = f; }
    }
    let z = -1, top = -1e9; for (let t = Math.max(0, T - P1); t < T; t++) for (let k = 0; k < M; k++) for (let i = 0; i < nP; i++) if (t + P0 + i >= T) { const v = V[t * S + k * nP + i] + sum(t + w + 1, T); if (v > top) { top = v; z = t * S + k * nP + i; } }
    const score = top + (M === 3 ? o.three : M === 2 ? o.three : 0); if (z >= 0 && (!best || score > best.score)) { const beats = [], downs = []; let t = Math.floor(z / S), r = z % S; for (;;) { const k = Math.floor(r / nP); beats.push(t / FPS); if (!k) downs.push(t / FPS); const f = B[t * S + r]; if (f < 0) break; t -= P0 + (f % nP); r = f; } best = { score, m: M, beats: beats.reverse(), downs: downs.reverse(), all: { ...best?.all, [M]: score } }; } else if (best) best.all[M] = score;
  }
  return best;
}
export const sig = x => 1 / (1 + Math.exp(-x));
