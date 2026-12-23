// Meritve posnetka brez umetne pameti: tempo in kako drži, ustavljanja, dinamika, tonaliteta
import { chroma, Ear, SIZE } from './ear.js';

const N = 1024, HOP = 256, BIG = 4096; // kratko okno za začetke tonov, dolgo za tihe tone v premorih
const cos = new Float32Array(BIG / 2), sin = new Float32Array(BIG / 2), re = new Float32Array(BIG), im = new Float32Array(BIG), WIN = {}, REV = {};
for (let i = 0; i < BIG / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / BIG); sin[i] = Math.sin(2 * Math.PI * i / BIG); }
for (const [n, bits] of [[N, 10], [BIG, 12]]) { WIN[n] = new Float32Array(n); REV[n] = new Uint16Array(n); for (let i = 0; i < n; i++) { WIN[n][i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); let r = 0; for (let b = 0, x = i; b < bits; b++, x >>= 1) r = (r << 1) | (x & 1); REV[n][i] = r; } }
function fft(n) { for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, k = BIG / s; for (let i = 0; i < n; i += s) for (let j = 0, t = 0; j < h; j++, t += k) { const a = i + j, b = a + h, x = re[b] * cos[t] + im[b] * sin[t], y = im[b] * cos[t] - re[b] * sin[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
const mid = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; }, part = (L, p) => { const S = [...L].sort((a, b) => a - b); return S[Math.min(S.length - 1, Math.floor(S.length * p))]; };

// x: zvok, sr: vzorcev na sekundo (najbolje okoli 22050). Vrne števila, ki jih je mogoče preveriti na uho.
export async function measure(x, sr, rest = () => {}) {
  const F = Math.floor((x.length - N) / HOP), fps = sr / HOP, E = new Float32Array(Math.max(1, F)), lo = Math.ceil(70 * N / sr), hi = Math.floor(5000 * N / sr); let last = new Float32Array(hi + 1), top = 0;
  for (let i = 0; i < x.length; i += 7) top = Math.max(top, Math.abs(x[i])); const gain = 1 / Math.max(1e-4, top);
  const win = WIN[N], rev = REV[N], look = f => { for (let i = 0; i < N; i++) { const r = rev[i]; re[r] = x[f * HOP + i] * win[i] * gain; im[r] = 0; } fft(N); };
  // Šum sobe: kako glasen je vsak del zvoka v najtišjih trenutkih. Kar je pod njim, ne šteje.
  const R = [], floor = new Float32Array(hi + 1); for (let q = 0; q < Math.min(F, 160); q++) { look(Math.floor(q * F / Math.min(F, 160))); const m = new Float32Array(hi + 1); for (let i = lo; i <= hi; i++) m[i] = Math.hypot(re[i], im[i]); R.push(m); }
  for (let i = lo; i <= hi && R.length; i++) floor[i] = 2.6 * part(R.map(m => m[i]), 0.12);
  // Kje se začenjajo toni: koliko moči na novo priteče v posameznih delih zvoka
  for (let f = 0; f < F; f++) {
    look(f); const m = new Float32Array(hi + 1); let e = 0;
    for (let i = lo; i <= hi; i++) { m[i] = Math.log1p(12 * Math.max(0, Math.hypot(re[i], im[i]) - floor[i])); const d = m[i] - last[i]; if (d > 0) e += d; } E[f] = e; last = m; if (f % 1500 === 1499) await rest();
  }
  if (F) E[0] = 0; const W = Math.round(fps * 0.5), G = new Float32Array(E.length); let sum = 0; for (let i = 0; i < E.length; i++) { sum += E[i] - (i >= 2 * W ? E[i - 2 * W] : 0); const c = Math.max(0, i - W); G[c] = Math.max(0, E[c] - sum / Math.min(i + 1, 2 * W)); }
  const peak = part(G, 0.98) || 1, on = []; for (let i = 2; i < G.length - 2; i++) if (G[i] > peak * 0.22 && G[i] >= G[i - 1] && G[i] > G[i + 1] && G[i] >= G[i - 2] && G[i] >= G[i + 2] && (!on.length || i / fps - on[on.length - 1] > 0.07)) on.push(i / fps);
  const dur = x.length / sr, out = { d: dur, n: on.length };
  // Tempo: razmik, pri katerem se udarci najbolj ponavljajo
  const ac = (a, b, L) => { let s = 0, p = 0, q = 0; for (let i = a; i + L < b; i++) { s += G[i] * G[i + L]; p += G[i] * G[i]; q += G[i + L] * G[i + L]; } return s / (Math.sqrt(p * q) || 1); };
  const whole = L => ac(0, G.length, L) + 0.5 * ac(0, G.length, 2 * L) + 0.25 * ac(0, G.length, 4 * L); let best = 0, score = -1;
  if (on.length > 12 && dur > 12) for (let bpm = 45; bpm < 210; bpm *= 1.012) { const L = Math.round(60 * fps / bpm), v = whole(L) * Math.exp(-0.5 * (Math.log2(bpm / 98) / 0.85) ** 2); if (v > score) { score = v; best = bpm; } }
  if (best) {
    const T = [], w = Math.round(fps * 9), h = Math.round(fps * 2.2); for (let a = Math.round(on[0] * fps); a + w < Math.min(G.length, (on[on.length - 1] + 0.5) * fps); a += h) { let v = -1, l = 0; const c = []; for (let L = Math.floor(60 * fps / (best * 1.3)); L <= Math.ceil(60 * fps / (best * 0.77)); L++) { const y = ac(a, a + w, L) + 0.6 * ac(a, a + w, 2 * L); c.push(y); if (y > v) { v = y; l = c.length - 1; } } if (l < 1 || l > c.length - 2 || v < 0.25) continue; const [p, q, r] = [c[l - 1], c[l], c[l + 1]], L = Math.floor(60 * fps / (best * 1.3)) + l + 0.5 * (p - r) / (p - 2 * q + r || 1); T.push(60 * fps / L); }
    if (T.length > 2) { const k = Math.max(1, Math.floor(T.length / 3)); out.bpm = mid(T); out.a = mid(T.slice(0, k)); out.z = mid(T.slice(-k)); out.sway = (part(T, 0.85) - part(T, 0.15)) / out.bpm; out.sure = Math.min(1, ac(0, G.length, Math.round(60 * fps / best)) / 0.35); }
  }
  // Ustavljanja: premor brez novega tona, daljši od treh dob in od premorov, kakršni so v pesmi običajni
  out.stops = []; const g = t => G[Math.round(t * fps)], hard = on.filter(t => g(t) > 0.28 * Math.max(...on.filter(u => Math.abs(u - t) < 5).map(g))), beat = 60 / (out.bpm || 90), least = Math.max(1.6, 3.2 * beat); // šibki začetki so odmev ali tihi toni, zato premor še enkrat pogleda od blizu
  if (hard.length > 5) { const soft = quiet(x, sr, dur), T = []; for (let i = 0; i < hard.length; i++) { if (i && hard[i] - hard[i - 1] > least) { T.push(...soft(hard[i - 1], hard[i])); await rest(); } T.push(hard[i]); }
    const I = T.slice(1).map((t, i) => t - T[i]), gap = Math.max(least, 1.5 * part(I, 0.9)); I.forEach((d, i) => { if (d > gap + (i > I.length - 3 ? 2 : 0)) out.stops.push([T[i], d]); }); }
  // Dinamika: razlika med tihimi in glasnimi deli v decibelih
  const S = Math.round(sr * 2), D = []; for (let a = Math.round((on[0] || 0) * sr); a + S < (on[on.length - 1] || dur) * sr; a += S / 2) { let e = 0; for (let i = a; i < a + S; i += 3) e += x[i] * x[i]; D.push(10 * Math.log10(e / (S / 3) + 1e-9)); } if (D.length > 4) out.dyn = part(D, 0.92) - part(D, 0.08);
  const ear = new Ear(); for (let a = 0, i = 0; a + SIZE < x.length; a += Math.round(sr * 0.6), i++) { ear.add(chroma(x.subarray(a, a + SIZE), sr, top * 0.02)); if (i % 40 === 39) await rest(); } const h = ear.guess(); if (h) { out.k = h.k; out.alt = h.alt; }
  return out;
}
// Tihi toni v premoru: del zvoka, ki se na novo dvigne nad šum in nad vse od zadnjega udarca, da odmev in utripanje strun ne štejeta
function quiet(x, sr, dur) {
  const lo = Math.ceil(120 * BIG / sr), hi = Math.floor(3000 * BIG / sr), win = WIN[BIG], rev = REV[BIG], look = at => { const a = Math.round(at * sr - BIG / 2), m = new Float32Array(hi + 1); for (let i = 0; i < BIG; i++) { const r = rev[i]; re[r] = (x[a + i] || 0) * win[i]; im[r] = 0; } fft(BIG); for (let i = lo; i <= hi; i++) m[i] = Math.hypot(re[i], im[i]); return m; };
  const R = Array.from({ length: 140 }, (_, q) => look(0.1 + q * (dur - 0.2) / 140)), floor = new Float32Array(hi + 1), power = m => { let s = 0; for (let i = lo; i <= hi; i++) s += m[i] * m[i]; return s; }, usual = part(R.map(power), 0.6) || 1; for (let i = lo; i <= hi; i++) floor[i] = 9 * part(R.map(m => m[i]), 0.12);
  return (a, z) => {
    const F = [], T = []; for (let t = a + 0.16; t < z - 0.17; t += 0.05) F.push([t, look(t)]); const most = new Float32Array(hi + 1); let was = 0;
    F.forEach(([t, m], f) => {
      let s = 0; if (f > 2) { const p = F[f - 3][1]; for (let i = lo + 1; i < hi; i++) { const v = m[i]; if (v < floor[i] || v < m[i - 1] || v < m[i + 1]) continue; const w = Math.max(p[i - 1], p[i], p[i + 1]); if (v > 1.6 * w && v > Math.max(most[i - 1], most[i], most[i + 1])) s += v * v - w * w; } }
      if (s / usual > 0.03 && t - was > 0.2) { T.push(t - 0.05); was = t; } if (f > 1) { const q = F[f - 2][1]; for (let i = lo; i <= hi; i++) if (q[i] > most[i]) most[i] = q[i]; }
    }); return T;
  };
}
