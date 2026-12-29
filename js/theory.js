// Tonalitete, akordi in prenašanje. Slovenska imena: B je znižani H.
export const mod = (a, n) => ((a % n) + n) % n;

const SHARP = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'];
const FLAT = ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H'];
const PC = { c: 0, his: 0, cis: 1, des: 1, d: 2, dis: 3, es: 3, e: 4, fes: 4, eis: 5, f: 5, fis: 6, ges: 6, g: 7, gis: 8, as: 8, a: 9, ais: 10, b: 10, h: 11, ces: 11 };

// Številka tonalitete: 0–11 dur od C navzgor, 12–23 mol od c navzgor
export const KEYS = [
  ['C', 0, 'C D E F G A H'], ['Des', 5, 'Des Es F Ges As B C'], ['D', 2, 'D E Fis G A H Cis'], ['Es', 3, 'Es F G As B C D'],
  ['E', 4, 'E Fis Gis A H Cis Dis'], ['F', 1, 'F G A B C D E'], ['Ges', 6, 'Ges As B Ces Des Es F'], ['G', 1, 'G A H C D E Fis'],
  ['As', 4, 'As B C Des Es F G'], ['A', 3, 'A H Cis D E Fis Gis'], ['B', 2, 'B C D Es F G A'], ['H', 5, 'H Cis Dis E Fis Gis Ais'],
  ['c', 3, 'C D Es F G As B'], ['cis', 4, 'Cis Dis E Fis Gis A H'], ['d', 1, 'D E F G A B C'], ['es', 6, 'Es F Ges As B Ces Des'],
  ['e', 1, 'E Fis G A H C D'], ['f', 4, 'F G As B C Des Es'], ['fis', 3, 'Fis Gis A H Cis D E'], ['g', 2, 'G A B C D Es F'],
  ['gis', 5, 'Gis Ais H Cis Dis E Fis'], ['a', 0, 'A H C D E F G'], ['b', 5, 'B C Des Es F Ges As'], ['h', 2, 'H Cis D E Fis G A'],
].map(([n, acc, scale], i) => {
  const mol = i > 11, pc = i % 12, rel = mol ? (pc + 3) % 12 : pc;
  // Kvintni krog je barvni krog: sorodne tonalitete imajo sorodno barvo, dur in njegov vzporedni mol isto
  const hue = 25 + ((rel * 7) % 12) * 30;
  return { i, n, pc, mol, acc, hue, scale: scale.split(' '), full: n + (mol ? '-mol' : '-dur'), mode: mol ? 'mol' : 'dur' };
});
// Na kolesu sta dur in mol z istim osnovnim tonom soseda, kot bela in črna tipka
export const ORDER = KEYS.slice(0, 12).flatMap((k, i) => [k, KEYS[i + 12]]);
// Fis-dur ima lahko šest višajev namesto šestih nižajev: f je število predznakov v uvoženih notah
export const TWIN = { 6: 'Fis-dur', 15: 'dis-mol', 1: 'Cis-dur', 22: 'ais-mol', 11: 'Ces-dur', 20: 'as-mol' }, twin = (k, f) => (f > 5 && [6, 15, 1, 22].includes(k) ? 1 : f < -6 && [11, 20].includes(k) ? -1 : 0);
export const FIFTHS = Array.from({ length: 12 }, (_, i) => (i * 7) % 12);
export const color = (k, l = 0.8, c = 0.14) => `oklch(${l} ${c} ${KEYS[k].hue})`;

// Razume slovenski ("As-dur", "fis-mol") in angleški zapis ("Ab major", "F#m"). Vrne −1, če ni tonaliteta.
export function parseKey(text) {
  const t = String(text ?? '').trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  let m = t.match(/^([a-h](?:is|es|s)?)[\s-]*(dur|mol)$/i);
  if (m) { const pc = PC[m[1].toLowerCase()]; return pc == null ? -1 : pc + (/mol/i.test(m[2]) ? 12 : 0); }
  m = t.match(/^([A-Ga-g])[\s-]*(#|b|sharp|flat)?[\s-]*(major|minor|maj|min|m)?$/i);
  if (!m) return -1;
  const min = m[3] === 'm' || /^min/i.test(m[3] || '');
  const acc = /^(#|sharp)$/i.test(m[2] || '') ? 1 : m[2] ? -1 : 0;
  return mod({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()] + acc, 12) + (min ? 12 : 0);
}

const flatKey = k => KEYS[k].scale.some(n => /^(Es|As|B|Des|Ges|Ces)$/.test(n));
export function noteName(pc, k = 0, sh = 0) {
  pc = mod(pc, 12); if (sh) return (sh > 0 ? SHARP : FLAT)[pc];
  const K = KEYS[k], own = K.scale.find(n => PC[n.toLowerCase()] === pc); if (own) return own;
  if (K.mol) return (mod(pc - K.pc, 12) === 1 ? FLAT : SHARP)[pc]; // v molu so zunanji toni zvišani (vodilni ton, dominante), le druga stopnja je znižana
  return (flatKey(k) || (k === 0 && pc === 10) ? FLAT : SHARP)[pc];
}

// ---------- Akordi ----------
const Q = q => String(q || '').trim()
  .replace(/^(?:maj|M)(?=7|9|11|13)/, 'maj').replace(/^(?:Δ|△)7?/, 'maj7').replace(/^(?:min|mi|-)/, 'm').replace(/^maj$/, '')
  .replace(/°|º|^o(?=7|$)/, 'dim').replace(/^(?:ø7?|m7-5|m7\(b5\))/, 'm7b5').replace(/^\+/, 'aug').replace(/^sus$/, 'sus4').replace(/[()\s]/g, '');
// Angleški zapis (tako ga vrača Gemini): B je naš H, Bb je naš B
export function parseChord(x) {
  const m = String(x ?? '').trim().replace(/♭/g, 'b').replace(/♯/g, '#').match(/^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/);
  if (!m) return null;
  const pc = (l, a) => mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0), 12);
  return { r: pc(m[1], m[2]), q: Q(m[3]), b: m[4] ? pc(m[4], m[5]) : -1 };
}
// Slovenski zapis (tako ga piše človek): B je znižani H; razume tudi Bb, C#, Eb
export function parseChordSl(x) {
  const R = '(Cis|Des|Dis|Es(?!us)|Eis|Fes|Fis|Ges|Gis|As(?!us)|Ais|Ces|His|[A-H])([#b]?)';
  const m = String(x ?? '').trim().replace(/♭/g, 'b').replace(/♯/g, '#').match(new RegExp(`^${R}((?!is|es)[^/]*)(?:/${R})?$`));
  if (!m) return null;
  const pc = (l, a) => (l === 'B' && a === 'b' ? 10 : mod(PC[l.toLowerCase()] + (a === '#' ? 1 : a === 'b' ? -1 : 0), 12));
  return { r: pc(m[1], m[2]), q: Q(m[3]), b: m[4] ? pc(m[4], m[5]) : -1 };
}
// Bas se piše po akordu, ne po tonaliteti: terca A-dura je Cis tudi v F-duru, zato A/Cis in ne A/Des
const LET = 'CDEFGAH', NAT = [0, 2, 4, 5, 7, 9, 11], TONE = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
function bassName(b, r, q, k, sh) {
  const root = noteName(r, k, sh), d = mod(b - r, 12), up = d === 3 || d === 4 ? 2 : d === 7 || (d === 6 && /dim|b5/.test(q)) || (d === 8 && /aug|#5/.test(q)) ? 4 : d === 10 || d === 11 || (d === 9 && /dim7/.test(q)) ? 6 : d === 9 ? 5 : d === 5 ? 3 : d === 2 ? 1 : -1; if (up < 0) return noteName(b, k, sh);
  const l = (LET.indexOf(root === 'B' ? 'H' : root[0]) + up) % 7, a = mod(b - NAT[l] + 6, 12) - 6, t = TONE[l]; if (Math.abs(a) > 1) return noteName(b, k, sh);
  return !a ? t : a > 0 ? t + 'is' : t === 'H' ? 'B' : t + (/[EA]/.test(t) ? 's' : 'es');
}
export const chordParts = (c, k, sh = 0) => ({ root: noteName(c.r, k, sh), q: c.q.replace(/dim7?/, x => (x === 'dim7' ? '°7' : '°')).replace('m7b5', 'ø').replace('aug', '+'), bass: c.b >= 0 ? bassName(c.b, c.r, c.q, k, sh) : '' });
export const chordText = (c, k) => { const p = chordParts(c, k); return p.root + p.q + (p.bass ? '/' + p.bass : ''); };
// Za branje med igranjem: »Ges sus2«, ne »Gessus2«. sh: note so zapisane z višaji (1) ali nižaji (−1), čeprav aplikacija to tonaliteto piše drugače
export const chordLabel = (c, k, sh = 0) => { const p = chordParts(c, k, sh); return p.root + (/s$/.test(p.root) && /^[a-ln-z]|^maj/.test(p.q) ? ' ' : '') + p.q + (p.bass ? '/' + p.bass : ''); };

export function intervals(q = '') {
  if (q === '5') return [0, 7];
  let t = /^m(?!aj)/.test(q) ? [0, 3, 7] : [0, 4, 7];
  if (/dim/.test(q)) t = [0, 3, 6];
  if (/aug|#5/.test(q)) t = [0, t[1], 8];
  if (/b5/.test(q)) t = [0, t[1], 6];
  if (/sus2/.test(q)) t = [0, 2, 7];
  if (/sus4/.test(q)) t = [0, 5, 7];
  const seventh = /7|9|11|13/.test(q.replace(/add\d+/g, '').replace(/[b#](5|9|11|13)/g, ''));
  if (/maj(7|9|11|13)/.test(q)) t.push(11);
  else if (/dim7/.test(q)) t.push(9);
  else if (seventh) t.push(10);
  if (/6/.test(q)) t.push(9);
  if (/b9/.test(q)) t.push(13); else if (/#9/.test(q)) t.push(15); else if (/9|13/.test(q)) t.push(14);
  if (/13/.test(q)) t.push(21);
  return t;
}
const isMin = q => /^m(?!aj)/.test(q) || /dim/.test(q);

// Prenos akorda iz ene tonalitete v drugo. Če se zamenja tudi način (dur v mol), se zamenjajo stopnje.
const UP = { 0: [0, 'm'], 2: [2, 'd'], 4: [3, ''], 5: [5, 'm'], 7: [7, null], 9: [8, ''], 11: [10, ''] };
const DOWN = { 0: [0, ''], 2: [2, 'm'], 3: [4, 'm'], 5: [5, ''], 7: [7, null], 8: [9, 'm'], 10: [10, null], 11: [11, null] };
export function moveChord(c, from, to) {
  const A = KEYS[from], B = KEYS[to], d = mod(c.r - A.pc, 12), bass = c.b >= 0 ? mod(c.b - A.pc, 12) : -1;
  if (A.mol === B.mol) return { r: mod(B.pc + d, 12), q: c.q, b: bass < 0 ? -1 : mod(B.pc + bass, 12) };
  const map = B.mol ? UP : DOWN, hit = map[d];
  const natural = B.mol ? { 0: 0, 2: 1, 4: 1, 5: 0, 7: 0, 9: 1, 11: 1 }[d] : { 0: 1, 2: 1, 3: 0, 5: 1, 7: 1, 8: 0, 10: 0 }[d];
  let r = d, q = c.q;
  if (hit) {
    r = hit[0];
    if (hit[1] !== null && natural === +isMin(c.q)) {
      const seven = /7|9|11|13/.test(c.q) && !/add/.test(c.q);
      q = hit[1] === 'd' ? (seven ? 'm7b5' : 'dim') : hit[1] === 'm' ? (seven ? 'm7' : 'm') : seven ? 'maj7' : '';
    }
    if (d === 7 && !B.mol && isMin(c.q)) q = /7/.test(c.q) ? '7' : '';
  }
  // Peta stopnja z vodilnim tonom v basu ga obdrži (G/H v C-duru ostane G/H tudi v c-molu)
  const lead = d === 7 && (B.mol ? bass === 11 && !isMin(c.q) : bass === 10 && isMin(c.q)), mb = bass < 0 ? -1 : mod(B.pc + (lead ? 11 : (map[bass] || [bass])[0]), 12);
  return { r: mod(B.pc + r, 12), q, b: mb };
}
const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const ROMANM = ['I', '♭II', 'II', 'III', '♯III', 'IV', '♯IV', 'V', 'VI', '♯VI', 'VII', '♯VII'];
export function roman(c, k) {
  const K = KEYS[k], s = (K.mol ? ROMANM : ROMAN)[mod(c.r - K.pc, 12)];
  return (isMin(c.q) ? s.replace(/[IV]+/, x => x.toLowerCase()) : s) + (/dim|b5/.test(c.q) ? '°' : '') + (/^(m)?7$/.test(c.q) ? '7' : '');
}
export const triads = k => { const K = KEYS[k]; return (K.mol ? [[0, 'm'], [2, 'dim'], [3, ''], [5, 'm'], [7, '7'], [8, ''], [10, '']] : [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, '7'], [9, 'm'], [11, 'dim']]).map(([d, q]) => ({ r: (K.pc + d) % 12, q, b: -1 })); };
export const scaleSet = k => { const K = KEYS[k]; return (K.mol ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(x => (x + K.pc) % 12); };

const semis = n => (n === 1 ? '1 polton' : n === 2 ? '2 poltona' : n < 5 ? n + ' poltone' : n + ' poltonov');
// Koliko je igrana tonaliteta oddaljena od originala
export function shift(orig, k) {
  if (orig < 0) return '';
  if (orig === k) return 'kot original';
  const d = mod(KEYS[k].pc - KEYS[orig].pc, 12);
  if (!d) return KEYS[k].mol ? 'v molu namesto v duru' : 'v duru namesto v molu';
  return d <= 6 ? semis(d) + ' višje' : semis(12 - d) + ' nižje';
}

// Najbližji obrat akorda okoli dane višine (MIDI), za levo roko ali spremljavo
export function voicing(c, center = 55, max = 4) {
  let iv = intervals(c.q);
  if (iv.length > 3 && max === 3) iv = iv.length > 3 && iv.includes(10) ? [iv[1], 7, 10].filter(x => iv.includes(x)) : iv.slice(0, 3);
  iv = iv.slice(0, max);
  const base = iv.map(x => c.r + x);
  let best = null, score = 1e9;
  for (let inv = 0; inv < base.length; inv++) {
    const n = base.map((x, i) => (i < inv ? x + 12 : x)).sort((a, b) => a - b);
    for (let o = 2; o < 7; o++) { const v = n.map(x => x + 12 * o), s = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - center); if (s < score) { score = s; best = v; } }
  }
  return best;
}
export const lowNote = (pc, lo = 31) => lo + mod(pc - lo, 12);
const EN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const chordEn = c => EN[c.r] + c.q + (c.b >= 0 ? '/' + EN[c.b] : '');
