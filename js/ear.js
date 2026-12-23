// Posluh aplikacije: iz zvoka izračuna, kateri toni zvenijo, in oceni tonaliteto
const N = 16384, HALF = N / 2;
const cos = new Float32Array(HALF), sin = new Float32Array(HALF), win = new Float32Array(N), rev = new Uint16Array(N);
for (let i = 0; i < HALF; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)); let r = 0; for (let b = 0, x = i; b < 14; b++, x >>= 1) r = (r << 1) | (x & 1); rev[i] = r; }
const re = new Float32Array(N), im = new Float32Array(N), mag = new Float32Array(HALF);
function fft() {
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0, t = 0; j < h; j++, t += k) { const a = i + j, b = a + h, x = re[b] * cos[t] + im[b] * sin[t], y = im[b] * cos[t] - re[b] * sin[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
export const SIZE = N;
// Ena slika zvoka → moč dvanajstih tonov (ali null, če je tiho)
export function chroma(x, sr, quiet = 0.003) {
  let e = 0; for (let i = 0; i < N; i++) e += x[i] * x[i]; e = Math.sqrt(e / N); if (e < quiet) return null;
  for (let i = 0; i < N; i++) { const r = rev[i]; re[r] = x[i] * win[i]; im[r] = 0; } fft();
  const lo = Math.floor(60 * N / sr), hi = Math.ceil(2100 * N / sr); let top = 0; for (let i = lo - 1; i <= hi + 1; i++) { mag[i] = Math.hypot(re[i], im[i]); if (mag[i] > top) top = mag[i]; }
  const c = new Float32Array(12), floor = top * 0.012;
  for (let i = lo; i <= hi; i++) {
    const b = mag[i]; if (b < floor || b < mag[i - 1] || b <= mag[i + 1]) continue;
    const a = mag[i - 1], d = mag[i + 1], q = 0.5 * (a - d) / (a - 2 * b + d || 1), f = (i + q) * sr / N, m = Math.sqrt(b) * (f < 110 ? 0.6 : f > 1000 ? 0.6 : 1);
    for (let h = 1, w = 1; h <= 5; h++, w *= 0.55) { const g = f / h; if (g < 55) break; const p = 69 + 12 * Math.log2(g / 440), r = Math.round(p), dev = p - r; c[((r % 12) + 12) % 12] += m * w * Math.exp(-dev * dev * 14); }
  }
  let s = 0; for (const v of c) s += v; if (!s) return null; for (let i = 0; i < 12; i++) c[i] /= s; return c;
}
// Kako pogosti so toni v duru in molu (Albrecht in Shanahan 2013, omiljeno)
const DUR = [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.080, 0.008, 0.081], MOL = [0.220, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052];
const std = a => { const m = a.reduce((x, y) => x + y) / 12, d = a.map(x => x - m), n = Math.hypot(...d) || 1; return d.map(x => x / n); };
const D = std(DUR.map(Math.sqrt)), M = std(MOL.map(Math.sqrt));
export function keysFrom(sum) {
  const c = std(Array.from(sum, x => Math.sqrt(Math.max(0, x)))), out = [];
  for (let k = 0; k < 12; k++) { let a = 0, b = 0; for (let i = 0; i < 12; i++) { a += c[(i + k) % 12] * D[i]; b += c[(i + k) % 12] * M[i]; } out.push([k, a], [k + 12, b]); }
  return out.sort((x, y) => y[1] - x[1]);
}
// Kako trozvok na klavirju res zveni, z alikvoti vred (izmerjeno na vzorcih klavirja): dur in mol od osnovnega tona navzgor
const CH = [[1, 0.165, 0.226, 0.184, 0.606, 0.271, 0.171, 0.675, 0.196, 0.231, 0.198, 0.242], [1, 0.179, 0.263, 0.575, 0.302, 0.286, 0.183, 0.704, 0.247, 0.189, 0.287, 0.212]].map(a => std(a.map(Math.sqrt)));
// Ali zveni ta trozvok? s: podobnost, g: prednost pred najboljšim od drugih triindvajsetih
export function sounds(sum, r, mol) {
  const c = std(Array.from(sum, x => Math.sqrt(Math.max(0, x)))); let s = 0, o = -1;
  for (let k = 0; k < 24; k++) { const T = CH[k > 11 ? 1 : 0]; let v = 0; for (let i = 0; i < 12; i++) v += c[(i + k) % 12] * T[i]; if (k === r + (mol ? 12 : 0)) s = v; else if (v > o) o = v; }
  return { s, g: s - o, ok: s >= 0.4 && s - o >= -0.04 };
}
export class Ear {
  constructor() { this.reset(); }
  reset() { this.sum = new Float32Array(12); this.n = 0; this.last = null; }
  add(c) { if (!c) return; this.n++; this.last = c; for (let i = 0; i < 12; i++) this.sum[i] += c[i]; }
  // k: tonaliteta, sure: 0–1, alt: druga možnost
  guess() { if (this.n < 4) return null; const R = keysFrom(this.sum), gap = R[0][1] - R[1][1]; return { k: R[0][0], alt: R[1][0], sure: Math.max(0, Math.min(1, gap / 0.09)) * Math.min(1, this.n / 25) * Math.min(1, Math.max(0, (R[0][1] - 0.45) / 0.3)), fit: R[0][1] }; }
}
