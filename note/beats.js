// Dobe in prve dobe taktov iz zvoka. Mreža je Beat This! small (CPJKU, JKU Linz, MIT). Tu sta priprava zvoka (22,05 kHz, 50 slik na sekundo) in izbira vrhov.
const N = 1024, HOP = 441, BINS = 513, MELS = 128, CHUNK = 1500, EDGE = 6;
const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), rev = new Uint16Array(N), win = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N);
for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); let r = 0; for (let b = 0, x = i; b < 10; b++, x >>= 1) r = (r << 1) | (x & 1); rev[i] = r; }
function fft() { for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, k = N / s; for (let j = 0, t = 0; j < h; j++, t += k) { const c = cos[t], q = sin[t]; for (let a = j; a < N; a += s) { const b = a + h, x = re[b] * c + im[b] * q, y = im[b] * c - re[b] * q; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } } }
// 44,1 → 22,05 kHz z gladkim sitom
const FIR = (() => { const L = 47, h = new Float64Array(L), m = (L - 1) / 2; let s = 0; for (let i = 0; i < L; i++) { const x = i - m, w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (L - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (L - 1)); h[i] = (x ? Math.sin(Math.PI * x * 0.47) / (Math.PI * x) : 0.47) * w; s += h[i]; } return h.map(v => v / s); })();
export function half(x) { const y = new Float32Array(Math.ceil(x.length / 2)), L = FIR.length, m = (L - 1) / 2; for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0, k = 2 * i - m; j < L; j++, k++) if (k >= 0 && k < x.length) s += x[k] * FIR[j]; y[i] = s; } return y; }
export function spect(x, mel) {
  const T = 1 + Math.floor(x.length / HOP), out = new Float32Array(T * MELS), n = x.length, at = i => (i < 0 ? x[Math.min(n - 1, -i)] : i >= n ? x[Math.max(0, 2 * n - 2 - i)] : x[i]), A = [new Float64Array(BINS), new Float64Array(BINS)];
  for (let f = 0; f < T; f += 2) {
    const a = f * HOP - N / 2, b = a + HOP; for (let i = 0; i < N; i++) { const r = rev[i]; re[r] = at(a + i) * win[i]; im[r] = f + 1 < T ? at(b + i) * win[i] : 0; } fft();
    for (let k = 0; k < BINS; k++) { const j = (N - k) % N, p = re[k], q = im[k], c = re[j], d = im[j]; A[0][k] = Math.hypot(p + c, q - d) / 64; A[1][k] = Math.hypot(q + d, c - p) / 64; }
    for (let h = 0; h < 2 && f + h < T; h++) for (let m = 0; m < MELS; m++) { const [a, W] = mel[m]; let e = 0; for (let i = 0; i < W.length; i++) e += A[h][a + i] * W[i]; out[(f + h) * MELS + m] = Math.log1p(1000 * e); }
  }
  return { S: out, T };
}
export async function track(x44, { mel, run, tick = () => {} }) {
  const { S, T } = spect(half(x44), mel), step = CHUNK - 2 * EDGE, starts = []; for (let s = -EDGE; s < T - EDGE; s += step) starts.push(s); if (T > step) starts[starts.length - 1] = T - (CHUNK - EDGE);
  const B = new Float32Array(T).fill(-1000), D = new Float32Array(T).fill(-1000);
  for (let c = starts.length - 1; c >= 0; c--) { // prejšnji odsek ima na prekrivanju prednost
    const s = starts[c], left = Math.max(0, -s), a = Math.max(0, s), z = Math.min(T, s + CHUNK), right = Math.max(0, Math.min(EDGE, s + CHUNK - T)), n = left + (z - a) + right, I = new Float32Array(n * MELS); I.set(S.subarray(a * MELS, z * MELS), left * MELS);
    const r = await run(I, n); for (let i = EDGE; i < n - EDGE; i++) { const t = s + i; if (t >= 0 && t < T) { B[t] = r.beat[i]; D[t] = r.down[i]; } } await tick(1 - c / starts.length);
  }
  const peaks = L => { const P = []; for (let i = 0; i < T; i++) { if (L[i] <= 0) continue; let m = true; for (let j = Math.max(0, i - 3); j <= Math.min(T - 1, i + 3); j++) if (L[j] > L[i]) m = false; if (m) P.push(i); } const R = []; for (const p of P) { const w = R[R.length - 1]; if (w && p - w.b <= 1) { w.b = p; w.s += p; w.n++; } else R.push({ b: p, s: p, n: 1 }); } return R.map(r => r.s / r.n / 50); };
  const beats = peaks(B), downs = peaks(D).map(d => beats.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a), beats[0] ?? d)); return { beats, downs: [...new Set(downs)], B, D };
}
