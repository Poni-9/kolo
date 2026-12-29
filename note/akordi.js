// Akordi iz prepisanih tonov: kateri sozvok najbolje razloži, kar zveni na vsaki dobi. Menjava je najcenejša na začetku takta, zato okrasni toni ne delajo novih akordov.
import { mod } from '../js/theory.js';

const K = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['7', [0, 4, 7, 10], 0.1], ['maj7', [0, 4, 7, 11], 0.12], ['m7', [0, 3, 7, 10], 0.1], ['sus4', [0, 5, 7], 0.12], ['sus2', [0, 2, 7], 0.14], ['dim', [0, 3, 6], 0.2], ['m7b5', [0, 3, 6, 10], 0.2], ['aug', [0, 4, 8], 0.3], ['6', [0, 4, 7, 9], 0.24]];
export const W = { bas: 0.42, prvi: 0.06, terca: 0.15, tuj: 0.62, manjka: 0.08, sus: 0.3, takt: 0.12, pol: 0.3, doba: 0.8, mel: 0.15, lestvica: 0.08 }; // uglašeno na 60 pesmih zbirke POP909
// Isti toni, preprostejše ime: C6 brez kvinte je Am/C, Des sus4 z Ges v basu je Ges sus2, C6 z A v basu je Am7
const tidy = (c, five = true) => { const d = c.b < 0 ? -1 : mod(c.b - c.r, 12); if (c.q === '6' && !five) { const r = mod(c.r + 9, 12), b = c.b < 0 ? c.r : c.b; return { r, q: 'm', b: b === r ? -1 : b }; } return c.q === 'sus4' && d === 5 ? { r: c.b, q: 'sus2', b: -1 } : c.q === 'sus2' && d === 7 ? { r: c.b, q: 'sus4', b: -1 } : c.q === '6' && d === 9 ? { r: c.b, q: 'm7', b: -1 } : c; };
// Akord nad vsakim taktom, tudi če se ne spremeni: ch in rezultat sta [[doba, akord], …]
export function every(ch, bars, empty = () => false) { const out = []; let j = -1, i = 0; for (const [b, m] of bars) { while (ch[j + 1] && ch[j + 1][0] <= b + 0.01) j++; if (j >= 0 && !empty(i)) out.push([b, ch[j][1]]); i++; for (let k = j + 1; ch[k] && ch[k][0] < b + m - 0.01; k++) out.push(ch[k]); } return out; }
// notes: [doba, dolžina, višina, roka, jakost, prst, melodija, kako dolgo zveni], bars: [[prva doba, dob]] → [[doba, { r, q, b }], …]
export function chords(notes, bars, key = -1, w = W) {
  const z = bars[bars.length - 1], n = z[0] + z[1], C = Array.from({ length: n }, () => new Float64Array(12)), B = Array.from({ length: n }, () => [999, 0]), S = [], from = [], at = new Map(bars.flatMap(([q, m]) => Array.from({ length: m }, (_, i) => [q + i, i ? (m % 2 === 0 && i === m / 2 ? w.pol : w.doba) : w.takt]))), scale = key < 0 ? null : new Set((key > 11 ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11]).map(x => mod(x + key, 12)));
  for (const [q, d, p, , v, , mel, ring] of notes) for (let b = Math.max(0, Math.floor(q + 0.05)), e = Math.min(q + Math.max(d, Math.min(ring || d, 2)), n); b < e; b++) { const l = Math.min(b + 1, e) - Math.max(b, q); if (l < 0.04) continue; C[b][p % 12] += Math.sqrt(l) * (0.6 + v / 200) * (mel ? w.mel : 1); if (p < B[b][0] && l > 0.12 && p < 62) B[b] = [p, l]; }
  const J = []; for (let r = 0; r < 12; r++) for (const [q, t, c] of K) J.push({ r, q, c, sus: q[0] === 's', t: new Set(t.map(x => (x + r) % 12)), n: t.length, s: scale && t.some(x => !scale.has((x + r) % 12)) ? w.lestvica : 0 });
  const first = new Int8Array(n).fill(-1); for (const [q, m] of bars) { const l = B[q]?.[0] < 999 ? B[q][0] % 12 : -1; for (let i = 0; i < m; i++) first[q + i] = l; }
  let D = null; for (let b = 0; b < n; b++) {
    const c = C[b], sum = c.reduce((a, x) => a + x, 0) || 1, low = B[b][0] < 999 ? B[b][0] % 12 : -1, E = J.map(j => { let s = 0; for (let p = 0; p < 12; p++) s += j.t.has(p) ? c[p] : -w.tuj * c[p]; s /= sum; for (const p of j.t) if (c[p] < sum * 0.03) s -= j.sus ? w.sus : w.manjka; return s + (low === j.r ? w.bas : j.t.has(low) ? w.terca : 0) + (first[b] === j.r ? w.prvi : 0) - j.c - j.s; });
    if (!D) { D = E; from.push(null); continue; } let m = 0; D.forEach((x, i) => { if (x > D[m]) m = i; }); const f = new Int16Array(J.length), N = E.map((e, i) => { const stay = D[i], move = D[m] - (at.get(b) ?? 1); f[i] = stay >= move ? i : m; return e + Math.max(stay, move); }); D = N; from.push(f);
  }
  const five = (r, a, z) => { let s = 0, f = 0; for (let b = a; b < z; b++) { for (const x of C[b]) s += x; f += C[b][(r + 7) % 12]; } return f > s * 0.05; };
  let i = D.indexOf(Math.max(...D)); const P = Array(n); for (let b = n - 1; b >= 0; b--) { P[b] = i; if (from[b]) i = from[b][i]; }
  const out = []; for (let b = 0; b < n;) {
    let e = b, a = b; const L = new Map(); while (e < n && P[e] === P[b]) { if (B[e][0] < 999) L.set(B[e][0] % 12, (L.get(B[e][0] % 12) || 0) + B[e][1]); e++; } while (a < e && !C[a].some(x => x)) a++; // pavza pred prvim tonom še nima akorda
    if (a < e) { const j = J[P[b]], lo = [...L].sort((a, c) => c[1] - a[1])[0]?.[0] ?? -1; out.push([b ? b : a, tidy({ r: j.r, q: j.q, b: lo >= 0 && lo !== j.r && j.t.has(lo) && (L.get(j.r) || 0) < L.get(lo) * 0.5 ? lo : -1 }, five(j.r, b, e))]); } b = e;
  }
  return out;
}
