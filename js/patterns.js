// Leva roka: vsak vzorec za akord in takt vrne note [doba, višina MIDI, trajanje v dobah, jakost, prst]
// lv: težavnost od 1 do 5; v: kako se vzorec imenuje v nalogi
import { mod, voicing, lowNote, intervals } from './theory.js';

const third = c => intervals(c.q)[1] ?? 4, fifth = c => intervals(c.q)[2] ?? 7;
const minor = c => third(c) === 3;
// Brez zapisane septime: v molu mala septima, v duru seksta, ker ta v tonaliteto vedno sodi
const seventh = c => intervals(c.q).find(x => x === 10 || x === 11) ?? (minor(c) ? 10 : 9);
const bass = c => (c.b >= 0 ? c.b : c.r);
const chordAt = (t, c, len = 0.5, vel = 0.5, mid = 54) => { const v = voicing(c, mid, 3), f = v.length === 3 ? [4, 2, 1] : [5, 3, 2, 1]; return v.map((m, i) => [t, m, len, vel, f[i]]); };
const under = (r, c, d) => { const x = r + d; return x > 45 ? x - 12 : x; };
// Ton, ki pelje v naslednji bas po polstopnji
const lead = (from, next) => { const n = lowNote(bass(next), 31), t = Math.abs(n - from) > 7 ? (n > from ? n - 12 : n + 12) : n; return (t >= from ? t - 1 : t + 1); };

export const PATTERNS = [
  { id: 'stride', n: 'Stride', v: 'stride', lv: 3, beats: 4, bpm: 112, min: 60, max: 260, swing: 0.1, mood: 'poskočno, kot v ragtime klubu', tip: 'Bas na 1 in 3, akord na 2 in 4. Najprej vadi samo skok od basa do akorda brez gledanja, šele potem hitrost.',
    bar(c) { const r = lowNote(bass(c), 31), q = under(r, c, fifth(c)); return [[0, r, 0.9, 0.78, 5], ...chordAt(1, c, 0.45), [2, q, 0.9, 0.7, 5], ...chordAt(3, c, 0.45)]; } },
  { id: 'decime', n: 'Stride z decimami', v: 'stride z decimami', lv: 5, beats: 4, bpm: 92, min: 50, max: 180, swing: 0.1, mood: 'poln zvok, velika roka', tip: 'Na 1 zveni osnovni ton skupaj s terco oktavo višje. Če je roka premajhna, ton razvleci od spodaj navzgor.',
    bar(c) { const r = lowNote(bass(c), 31), q = under(r, c, fifth(c)); return [[0, r, 0.95, 0.76, 5], [0.06, r + 12 + third(c), 0.9, 0.66, 1], ...chordAt(1, c, 0.45, 0.46), [2, q, 0.95, 0.7, 5], [2.06, q + 12, 0.9, 0.5, 1], ...chordAt(3, c, 0.45, 0.46)]; } },
  { id: 'ragtime', n: 'Ragtime', v: 'ragtime', lv: 5, beats: 4, bpm: 132, min: 70, max: 220, swing: 0, mood: 'oktave v basu, brez swinga', tip: 'Bas v oktavah, akordi kratki. Osminke so ravne, desna roka poudarja med dobami.',
    bar(c) { const r = lowNote(bass(c), 28), q = under(r, c, fifth(c)), o = (t, x) => [[t, x, 0.8, 0.72, 5], [t, x + 12, 0.8, 0.62, 1]]; return [...o(0, r), ...chordAt(1, c, 0.35, 0.52), ...o(2, q), ...chordAt(3, c, 0.35, 0.52)]; } },
  { id: 'boogie', n: 'Boogie-woogie', v: 'boogie', lv: 4, beats: 4, bpm: 132, min: 60, max: 190, swing: 0.17, mood: 'žene naprej, za rock in blues', tip: 'Osem osmink v swingu: osnovni ton, terca, kvinta, seksta, septima in nazaj. Zapestje mora ostati mehko.',
    bar(c) { const r = lowNote(bass(c), 33), s = minor(c) ? [0, 3, 5, 7, 10, 7, 5, 3] : [0, 4, 7, 9, 10, 9, 7, 4], f = [5, 3, 2, 1, 1, 1, 2, 3]; return s.map((x, i) => [i / 2, r + x, 0.42, i % 2 ? 0.56 : 0.72, f[i]]); } },
  { id: 'walking', n: 'Hodeči bas', v: 'hodeči bas', lv: 4, beats: 4, bpm: 126, min: 60, max: 240, swing: 0.17, mood: 'jazz, desna roka lahko akorde', tip: 'En ton na dobo. Zadnji ton v taktu je polton od naslednjega basa, zato akord sam zdrsne v naslednjega.',
    bar(c, next) { const r = lowNote(c.r, 31), a = r + third(c), b = r + fifth(c); return [[0, r, 0.92, 0.72, 5], [1, a, 0.92, 0.62, 3], [2, b, 0.92, 0.66, 2], [3, lead(b, next), 0.92, 0.6, 1]]; } },
  { id: 'gospel', n: 'Gospel', v: 'gospel', lv: 4, beats: 4, bpm: 76, min: 44, max: 130, swing: 0.17, mood: 'počasi, a z veliko močjo', tip: 'Oktava na 1, akordi se odzivajo med dobami. Pred menjavo akorda se v basu sprehodi navzgor ali navzdol.',
    bar(c, next) { const r = lowNote(bass(c), 28), n = lowNote(bass(next), 28), a = lead(r, next), o = (t, x, l, v) => [[t, x, l, v, 5], [t, x + 12, l, v - 0.08, 1]]; const walk = n === r ? [...o(3, under(r, c, fifth(c)), 0.6, 0.6), ...o(3.5, under(r, c, fifth(c)) + 2, 0.45, 0.6)] : [...o(3, a + (n > r ? -1 : 1), 0.6, 0.6), ...o(3.5, a, 0.45, 0.64)]; return [...o(0, r, 1.3, 0.8), ...chordAt(1.5, c, 0.4, 0.5), ...chordAt(2, c, 0.8, 0.56), ...walk]; } },
  { id: 'balada', n: 'Razložena balada', v: 'razložena balada', lv: 2, beats: 4, bpm: 72, min: 40, max: 120, swing: 0, mood: 'široko, za velik refren', tip: 'Osnovni ton, kvinta, oktava, decima in nazaj. Pedal menjaj ob vsakem akordu, palec naj poje.',
    bar(c) { const r = lowNote(bass(c), 33), q = fifth(c), s = [0, q, 12, 12 + third(c), 12 + q, 12 + third(c), 12, q], f = [5, 3, 2, 1, 1, 1, 2, 3]; return s.map((x, i) => [i / 2, r + x, i ? 0.9 : 2, i ? 0.44 + (i === 3 ? 0.12 : 0) : 0.66, f[i]]); } },
  { id: 'oktave', n: 'Oktave v osminkah', v: 'oktave', lv: 2, beats: 4, bpm: 120, min: 70, max: 180, swing: 0, mood: 'pop in rock, čista energija', tip: 'Mezinec drži dobo, palec odgovarja oktavo višje. Poudari 2 in 4, da zaživi.',
    bar(c) { const r = lowNote(bass(c), 28); return Array.from({ length: 8 }, (_, i) => [i / 2, r + (i % 2 ? 12 : 0), 0.44, i === 2 || i === 6 ? 0.78 : i % 2 ? 0.5 : 0.66, i % 2 ? 1 : 5]); } },
  { id: 'valcek', n: 'Valček', v: 'valček', lv: 2, beats: 3, bpm: 168, min: 80, max: 230, swing: 0, mood: 'tri dobe, bas in dva akorda', tip: 'Bas na 1, lahka akorda na 2 in 3. Drugo dobo malce prehiti, pa dobiš dunajski občutek.',
    bar(c, next, again) { const r = lowNote(bass(c), 31), q = under(r, c, fifth(c)); return [[0, again % 2 ? q : r, 0.95, 0.76, 5], ...chordAt(1, c, 0.4, 0.5), ...chordAt(2, c, 0.4, 0.44)]; } },
  { id: 'polka', n: 'Polka', v: 'polka', lv: 2, beats: 2, bpm: 116, min: 70, max: 150, swing: 0, mood: 'narodnozabavno, bas in akord', tip: 'Bas, akord, kvinta, akord, kot basi pri harmoniki. Akordi naj bodo kratki in odsekani.',
    bar(c) { const r = lowNote(bass(c), 31), q = under(r, c, fifth(c)); return [[0, r, 0.42, 0.78, 5], ...chordAt(0.5, c, 0.22, 0.52), [1, q, 0.42, 0.7, 5], ...chordAt(1.5, c, 0.22, 0.52)]; } },
  { id: 'lofi', n: 'Mehke septime', v: 'mehke septime', lv: 3, beats: 4, bpm: 78, min: 50, max: 110, swing: 0.14, mood: 'počasen groove, jazz in R&B', tip: 'Osnovni ton, potem septima in decima skupaj. Pusti prostor: tišina je del ritma.',
    bar(c) { const r = lowNote(c.r, 33), s = seventh(c), t = 12 + third(c); return [[0, r, 1.4, 0.7, 5], [1, r + s, 1.4, 0.48, 2], [1, r + t, 1.4, 0.48, 1], [2.5, r, 0.4, 0.55, 5], [3, r + s, 0.9, 0.44, 2], [3, r + t, 0.9, 0.44, 1]]; } },
  { id: 'kvinta', n: 'Bas in kvinta', v: 'bas in kvinta', lv: 1, beats: 4, bpm: 84, min: 40, max: 180, swing: 0, mood: 'najmanj, kar drži pesem', tip: 'Osnovni ton na 1, kvinta na 3. Roka ima mir, zato vso pozornost nameni melodiji.',
    bar(c) { const r = lowNote(bass(c), 33), q = under(r, c, fifth(c)); return [[0, r, 1.9, 0.74, 5], [2, q, 1.9, 0.6, q < r ? 5 : 2]]; } },
  { id: 'osem', n: 'Kvinta in oktava', v: 'kvinta in oktava', lv: 1, beats: 4, bpm: 88, min: 40, max: 160, swing: 0, mood: 'mirno, za kitice', tip: 'Osnovni ton, kvinta, oktava, kvinta, en ton na dobo. Potuje naj zapestje, prsti naj se ne iztegujejo.',
    bar(c) { const r = lowNote(bass(c), 33), q = fifth(c); return [[0, r, 1.6, 0.7, 5], [1, r + q, 0.95, 0.5, 2], [2, r + 12, 0.95, 0.56, 1], [3, r + q, 0.95, 0.5, 2]]; } },
  { id: 'tresilo', n: 'Latino 3+3+2', v: '3+3+2', lv: 3, beats: 4, bpm: 96, min: 60, max: 150, swing: 0, mood: 'ritem pesmi Despacito', tip: 'Bas na 1, na »in« za 2 in na 4. V osminkah štej 123 123 12, noga pa naj tolče ravne dobe.',
    bar(c) { const r = lowNote(bass(c), 31), q = fifth(c); return [[0, r, 1.3, 0.78, 5], [1.5, r + q, 1.3, 0.6, 2], [3, r + 12, 0.9, 0.68, 1]]; } },
];
export const pattern = id => PATTERNS.find(p => p.id === id) || PATTERNS[0];

// Swing: vse med dobama se premakne nazaj, 0.17 je triolski občutek
export const swung = (t, s) => { const f = mod(t, 1); return f > 0.4 && f < 0.7 ? t + s : t; };
const alike = (a, b) => a.r === b.r && a.q === b.q && a.b === b.b;
// raw: natančno na dobe, kot se zapiše v note; sicer s swingom, kot se igra
export function events(p, chords, i, raw) {
  let again = 0; while (again < i && alike(chords[i], chords[i - again - 1])) again++; // kolikokrat zapored je že isti akord
  return p.bar(chords[i], chords[(i + 1) % chords.length], again).map(([t, m, d, v, f]) => ({ t: raw ? t : swung(t, p.swing), m, d, v, f }));
}
