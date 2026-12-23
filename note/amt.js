// Prepis klavirja v note: iz zvoka (mono, 44,1 kHz) naredi seznam tonov z začetkom, koncem in jakostjo, ter pedal.
// Mreža je Transkun V2 (Yujia Yan in Zhiyao Duan, MIT), izvoz ONNX: Ossia (MIT). Tu so priprava zvoka, iskanje najboljše poti in spajanje odsekov.
export const RATE = 44100;
const WIN = 4096, HOP = 1024, BINS = WIN / 2 + 1, MELS = 229, WINS = 6, SYM = 90, EPS = 1e-5, LOGE = Math.log(EPS), FRAME = HOP / RATE;

// ---------- FFT z dvema realnima signaloma hkrati ----------
const cos = new Float64Array(WIN / 2), sin = new Float64Array(WIN / 2), rev = new Uint16Array(WIN), re = new Float64Array(WIN), im = new Float64Array(WIN);
for (let i = 0; i < WIN / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / WIN); sin[i] = Math.sin(2 * Math.PI * i / WIN); }
for (let i = 0; i < WIN; i++) { let r = 0; for (let b = 0, x = i; b < 12; b++, x >>= 1) r = (r << 1) | (x & 1); rev[i] = r; }
function fft() {
  for (let i = 0; i < WIN; i += 2) { const a = re[i], b = re[i + 1], c = im[i], d = im[i + 1]; re[i] = a + b; re[i + 1] = a - b; im[i] = c + d; im[i + 1] = c - d; }
  for (let s = 4; s <= WIN; s <<= 1) { const h = s >> 1, k = WIN / s; for (let j = 0, t = 0; j < h; j++, t += k) { const c = cos[t], q = sin[t]; for (let a = j; a < WIN; a += s) { const b = a + h, x = re[b] * c + im[b] * q, y = im[b] * c - re[b] * q; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
}
// Zapakirane tabele: dolžini, imena tonov, meje filtrov, okna in uteži (glej orodja/tabele)
export function unpack(b) {
  const [n1, n2] = new Int32Array(b, 0, 2); let p = 8; const I = n => { const a = new Int32Array(b, p, n); p += n * 4; return a; }, F = n => { const a = new Float32Array(b, p, n); p += n * 4; return a; }, sym = Array.from(I(SYM)), h1 = I(MELS * 2), h2 = I(256), win = F(WINS * WIN), v1 = F(n1), v2 = F(n2), cut = (h, v) => { let o = 0; return Array.from({ length: h.length / 2 }, (_, m) => { const w = Float64Array.from(v.subarray(o, o + h[2 * m + 1])); o += w.length; return [h[2 * m], w]; }); };
  return { sym, win, mel: cut(h1, v1), beat: cut(h2, v2) };
}

// Odsek zvoka → slike [1, T, 229, 6]
export function features(x, T, tab) {
  const n = x.length, pad = WIN / 2, at = i => (i >= 0 && i < n ? x[i] : 0); let s = 0, q = 0; const N = T * WIN;
  for (let f = 0; f < T; f++) for (let i = 0, o = f * HOP - pad; i < WIN; i++) { const v = at(o + i); s += v; q += v * v; }
  const mean = s / N, sd = Math.sqrt(Math.max(0, (q - s * s / N) / (N - 1))) + 1e-8, out = new Float32Array(T * MELS * WINS), P = [new Float64Array(BINS), new Float64Array(BINS)], fr = new Float64Array(WIN);
  for (let f = 0; f < T; f++) {
    for (let i = 0, o = f * HOP - pad; i < WIN; i++) fr[i] = (at(o + i) - mean) / sd;
    for (let w = 0; w < WINS; w += 2) {
      const A = w * WIN, B = A + WIN; for (let i = 0; i < WIN; i++) { const r = rev[i], v = fr[i]; re[r] = v * tab.win[A + i]; im[r] = v * tab.win[B + i]; } fft();
      for (let k = 0; k < BINS; k++) { const j = (WIN - k) % WIN, a = re[k], b = im[k], c = re[j], d = im[j], xr = (a + c) / 2, xi = (b - d) / 2, yr = (b + d) / 2, yi = (c - a) / 2; P[0][k] = (xr * xr + xi * xi) / WIN; P[1][k] = (yr * yr + yi * yi) / WIN; }
      for (let h = 0; h < 2; h++) { const p = P[h]; for (let m = 0; m < MELS; m++) { const [a, W] = tab.mel[m]; let e = 0; for (let i = 0; i < W.length; i++) e += p[a + i] * W[i]; out[(f * MELS + m) * WINS + w + h] = (Math.log(e + EPS) - LOGE) / -LOGE; } }
    }
  }
  return out;
}

// Najboljša pot za en ton: S[konec, začetek] je ocena, da ton zveni od začetka do konca
function path(S, T, o, start, bias) {
  const q = new Float64Array(T), ptr = new Int32Array(T).fill(-1), g = j => S[o + j * T + j]; const last = g(T - 1); q[T - 1] = last > 0 ? last : 0;
  for (let b = T - 2; b >= 0; b--) { let best = q[b + 1], sel = -1; for (let e = b + 1, i = o + e * T + b; e < T; e++, i += T) { const v = q[e] + S[i] + bias; if (v > best) { best = v; sel = e; } } ptr[b] = sel; const d = g(b); q[b] = best + (d > 0 ? d : 0); }
  const R = []; let j = start; while (j < T - 1) { if (g(j) > 0) R.push([j, j]); if (ptr[j] < 0) j++; else { R.push([j, ptr[j]]); j = ptr[j]; } } if (last > 0) R.push([T - 1, T - 1]); return R;
}
const middle = l => (Math.abs(l) < 1e-3 ? 0.5 + l / 12 : 1 / (1 - Math.exp(-l)) - 1 / l); // povprečje zvezne Bernoullijeve porazdelitve

// Odsek mora ostati 16 s, ker je mreža učena na tej dolžini (pri 8 s izgubi petino tonov). Ocene se računajo po nekaj tipk hkrati, da tabela ne zasede 170 MB.
const KEYS = 10;
export async function transcribe(x, { tab, main, rate, heads, seg = 16, step = 14, bias = 0, tick = () => {} }) {
  const lead = Math.ceil((seg - step) * RATE), size = Math.ceil(seg * RATE), hop = Math.ceil(step * RATE / HOP) * HOP, T = Math.ceil(size / HOP) + 1, lastFrame = Math.round(size / HOP), n = x.length + 2 * lead;
  let start = Array(SYM).fill(Math.floor((seg - step) * RATE / HOP)); const by = new Map(), total = Math.ceil(n / hop); let done = 0;
  for (let i = 0; i < n; i += hop) {
    const part = new Float32Array(size), a = i - lead, from = Math.max(0, a), to = Math.min(x.length, a + size); if (to > from) part.set(x.subarray(from, to), from - a); const t0 = i / RATE - (seg - step), next = Array(SYM).fill(0);
    let loud = 0; for (let j = 0; j < size; j += 16) loud = Math.max(loud, Math.abs(part[j]));
    if (loud > 1e-5) {
      const ctx = await main(features(part, T, tab), T), P = [], attr = [], D = ctx.length / (SYM * T);
      for (let c = 0; c < SYM; c += KEYS) { const S = await rate(ctx.subarray(c * T * D, (c + KEYS) * T * D), KEYS, T); for (let k = c; k < c + KEYS; k++) for (const [b, e] of path(S, T, (k - c) * T * T, start[k], bias)) { P.push([k, b, e]); const A = (k * T + b) * D, B = (k * T + e) * D, r = new Float32Array(3 * D); for (let d = 0; d < D; d++) { const u = ctx[A + d], v = ctx[B + d]; r[d] = u; r[D + d] = v; r[2 * D + d] = u * v; } attr.push(r); } }
      if (P.length) {
        const flat = new Float32Array(P.length * 3 * D); attr.forEach((r, j) => flat.set(r, j * 3 * D)); const { vel, of } = await heads(flat, P.length); let sym = -1, end = 0; const E = [];
        P.forEach(([k, b, e], j) => {
          if (k !== sym) { sym = k; end = 0; } let v = 0; for (let h = 1; h < 128; h++) if (vel[j * 128 + h] > vel[j * 128 + v]) v = h; const sh = l => Math.max(-0.5, Math.min(0.5, (middle(l) - 0.5) / 0.99));
          let s = (b + sh(of[j * 4])) * FRAME, z = (e + sh(of[j * 4 + 1])) * FRAME; const on = b > 0 || of[j * 4 + 2] > 0, off = e < lastFrame || of[j * 4 + 3] > 0; s = Math.max(s, end); z = Math.max(z, s + 1e-8); end = z; if (off) next[k] = e;
          E.push({ p: tab.sym[k], s: Math.max(0, s + t0), e: Math.max(0, z + t0), v, on, off });
        });
        E.sort((p, q) => p.s - q.s || p.e - q.e || p.p - q.p);
        for (const e of E) { e.e = Math.max(e.e, e.s); const L = by.get(e.p) || by.set(e.p, []).get(e.p), w = L[L.length - 1]; if (w && e.s < w.e) { if (e.on) L[L.length - 1] = e; else { w.off = e.off; w.e = Math.max(e.e, w.e); } continue; } if (e.on) L.push(e); }
      }
    }
    start = next.map(k => Math.max(0, k - hop / HOP)); await tick(++done / total);
  }
  const all = []; for (const L of by.values()) { if (L.length) L[L.length - 1].off = true; let w = null; for (const e of L) { if (!e.off) continue; if (w && w.e > e.s) w.e = e.s; w = e; all.push(e); } }
  const ok = all.filter(e => e.s < e.e).sort((p, q) => p.s - q.s || p.e - q.e || p.p - q.p); return { notes: ok.filter(e => e.p > 0).map(e => ({ s: e.s, e: e.e, p: e.p, v: e.v })), pedal: ok.filter(e => e.p === -64).map(e => [e.s, e.e]) };
}
