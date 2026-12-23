// Lastnosti vsake dobe za mrežo, ki pove, kje se takt začne: udarci na dobi, bas, menjava akorda, trajanja
const F = 14; export const NF = F;
export function beatFeats(N, B) { // N urejeni toni z n.b in n.d (verjetnosti iz mreže nad toni), B časi dob
  const n = B.length - 1, X = new Float32Array(n * F), C = Array.from({ length: n }, () => new Float32Array(12)), low = Array(n).fill(999), on = Array.from({ length: n }, () => []), half = new Float32Array(n), q = new Float32Array(n); let i = 0, vm = 0;
  for (const a of N) {
    while (i < n - 1 && a.s >= B[i + 1] - 0.125 * (B[i + 1] - B[i])) i++; const T = B[i + 1] - B[i], f = (a.s - B[i]) / T; vm += a.v; if (f < -0.13 || f > 1) continue;
    if (Math.abs(f) < 0.125) on[i].push(a); else if (Math.abs(f - 0.5) < 0.13) half[i]++; else q[i]++; if (a.p < low[i]) low[i] = a.p;
    for (let j = i; j < n && B[j] < a.e; j++) { const o = Math.min(a.e, B[j + 1]) - Math.max(a.s, B[j]); if (o > 0) C[j][a.p % 12] += Math.min(1, o / (B[j + 1] - B[j])) * (0.3 + a.v / 127); if (j > i + 8) break; }
  }
  vm /= N.length || 1; const cos = (a, b) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 12; k++) { x += a[k] * b[k]; y += a[k] * a[k]; z += b[k] * b[k]; } return y && z ? x / Math.sqrt(y * z) : 0; }, add = (a, b) => a.map((v, k) => v + (b?.[k] || 0));
  for (let j = 0; j < n; j++) {
    const L = on[j], T = B[j + 1] - B[j], mx = f => L.reduce((a, x) => Math.max(a, f(x)), 0), lo = L.reduce((a, x) => Math.min(a, x.p), 999);
    X.set([Math.min(4, L.length) / 4, L.length ? mx(x => x.v) / 127 : 0, lo < 999 ? (lo - 60) / 24 : 0, lo < 52 ? 1 : 0, Math.min(4, half[j]) / 4, Math.min(6, q[j]) / 6, Math.min(4, mx(x => (x.e - x.s) / T)) / 4, j ? 1 - cos(C[j - 1], C[j]) : 0, j > 1 && j < n - 1 ? 1 - cos(add(C[j - 2], C[j - 1]), add(C[j], C[j + 1])) : 0, j && low[j] < 999 && low[j - 1] < 999 && low[j] % 12 !== low[j - 1] % 12 ? 1 : 0,
      L.length ? L.reduce((a, x) => a + x.b, 0) / L.length : 0, L.length ? L.reduce((a, x) => a + x.d, 0) / L.length : 0, Math.log2(T / 0.7), L.length ? mx(x => x.v) / vm - 1 : -1], j * F);
  }
  return X;
}
