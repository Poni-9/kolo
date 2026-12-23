// Majhni dvosmerni mreži nad toni: ena loči roki, druga pove, kateri toni so na dobi in na prvi dobi. Uteži so v polovični natančnosti.
const half = h => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
export function load(buf) {
  const v = new DataView(buf), n = v.getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {}; let p = 4 + n + (n & 1);
  for (const [name, spec] of Object.entries(J)) { const w = {}; for (const [k, shape] of spec.w) { const c = shape.reduce((a, b) => a * b), a = new Float32Array(c); for (let i = 0; i < c; i++, p += 2) a[i] = half(v.getUint16(p, true)); w[k] = a; } out[name] = { ...spec, w }; }
  return out;
}
const sg = x => 1 / (1 + Math.exp(-x));
function layer(w, id, X, n, F, H, back) {
  const s = `g.weight_ih_l${id}${back ? '_reverse' : ''}`, A = w[s], B = w[s.replace('ih', 'hh')], a = w[s.replace('weight', 'bias')], b = w[s.replace('weight_ih', 'bias_hh')], out = new Float32Array(n * H), h = new Float64Array(H), g = new Float64Array(3 * H), u = new Float64Array(3 * H);
  for (let q = 0; q < n; q++) {
    const t = back ? n - 1 - q : q, o = t * F;
    for (let i = 0; i < 3 * H; i++) { let x = a[i], y = b[i]; for (let j = 0, k = i * F; j < F; j++, k++) x += A[k] * X[o + j]; for (let j = 0, k = i * H; j < H; j++, k++) y += B[k] * h[j]; g[i] = x; u[i] = y; }
    for (let i = 0; i < H; i++) { const r = sg(g[i] + u[i]), z = sg(g[H + i] + u[H + i]), c = Math.tanh(g[2 * H + i] + r * u[2 * H + i]); h[i] = (1 - z) * c + z * h[i]; out[t * H + i] = h[i]; }
  }
  return out;
}
export function run(net, X, n, raw) {
  const { H, L, O, w } = net; let F = X.length / n, x = X;
  for (let l = 0; l < L; l++) { const a = layer(w, l, x, n, F, H, false), b = layer(w, l, x, n, F, H, true), y = new Float32Array(n * 2 * H); for (let t = 0; t < n; t++) { y.set(a.subarray(t * H, t * H + H), t * 2 * H); y.set(b.subarray(t * H, t * H + H), t * 2 * H + H); } x = y; F = 2 * H; }
  const out = new Float32Array(n * O), W = w['o.weight'], b = w['o.bias']; for (let t = 0; t < n; t++) for (let o = 0; o < O; o++) { let s = b[o]; for (let j = 0; j < F; j++) s += W[o * F + j] * x[t * F + j]; out[t * O + o] = raw ? s : sg(s); } return out;
}
// Lastnosti tona: višina, črna tipka, razmik do sosedov, jakost, trajanje in skok
const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0], lg = x => Math.log1p(20 * Math.min(4, Math.max(0, x))) / 4;
export function feats(N) { // N mora biti urejen po začetku, nato po višini
  const n = N.length, X = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const a = N[i], p = N[i - 1], z = N[i + 1]; X.set([(a.p - 60) / 20, BLACK[a.p % 12], lg(p ? a.s - p.s : 4), lg(z ? z.s - a.s : 4), a.v / 64 - 1, lg(a.e - a.s), p ? (a.p - p.p) / 20 : 0, z ? (z.p - a.p) / 20 : 0], i * 8); } return X;
}
