// Ocena posnetkov: išče žive klavirske izvedbe z energijo in levo roko, ne vadnic
import { norm } from './store.js';

const LIVE = /improv|by ear|na posluh|jazz|stride|ragtime|gospel|boogie|blues|swing|street|public|station|airport|\blive\b|spontan|reharm|honky|insane|epic|crazy|wild|on fire|never heard|solo piano|piano solo|\bbar\b|arrangement|priredba/i;
const LESSON = /tutorial|lesson|how to play|learn (to|how)|\beasy\b|beginner|intermediate|synthesia|karaoke|\bmidi\b|\bkids\b|children|lullaby|\bsleep|relaxing|study music|\d ?hours?\b|\d ?hrs?\b|playlist|compilation|medley|mashup|slowed|sped up|reaction|music box|\d-?bit|with lyrics|lyrics?\b|backing track|accompaniment|play ?along|note in akordi|\bnoty\b|\bnotalar\b|cifra|kolay|facile|f[aá]cil|einfach|anf[aä]nger|roblox|minecraft|piano tiles|hitpiano|magic tiles|cat piano|\$\d+ piano|trailer|nightcore|teach|step by step|chords? (and|&)/i;
const OTHER = /violin|cello|guitar|\bdrum|flute|\bsax|ukulele|orchestr|choir|trumpet|harmonika|accordion|kalimba|\bharp\b|marimba|otamatone|\bbass cover|string quartet|instrumental version|remix/i;
const PIANO = /piano|pianist|klavir|pianino|\bkeys\b|keyboard|steinway|yamaha|grand|boogie|stride|ragtime/i;

export function match(title, song) {
  const T = ' ' + norm(title) + ' ', names = [String(song.t).replace(/\(.*?\)/g, ' '), ...[...String(song.t).matchAll(/\((.*?)\)/g)].map(m => m[1])];
  let best = 0;
  for (const n of names) { const W = norm(n).split(' ').filter(Boolean), K = W.filter(w => w.length > 2), L = K.length ? K : W; if (L.length) best = Math.max(best, L.filter(w => T.includes(' ' + w + ' ') || (w.length > 4 && T.includes(w.slice(0, -1)))).length / L.length * (K.length || W.length > 1 ? 1 : 0.9)); }
  return best;
}
// v: {t naslov, c kanal, d trajanje v s, w ogledi, l všečki}
export function rate(v, song) {
  const t = String(v.t), c = String(v.c);
  if (song && match(t, song) < 0.6) return -1;
  // "Piano Man" še ni klavirska priredba, če jo poje Billy Joel: naslov pesmi in izvirni izvajalec ne štejeta
  const own = song ? norm(song.t) : '', about = own ? norm(t).replace(own, ' ') : norm(t);
  if (song?.b && norm(song.b).length > 3 && norm(c).replace(/ (topic|vevo|official|tv|channel)$/, '') === norm(song.b)) return -1;
  if (!PIANO.test(about + ' ' + c) || v.d && (v.d < 24 || v.d > 900)) return -1;
  let s = Math.log10((v.w || 0) + 10) * 0.85;
  if (LIVE.test(t)) s += 1.3;
  if (LESSON.test(t)) s -= 2.6;
  if (/sheet|noten|partitur|\bnotes\b/i.test(t)) s -= 0.5;
  if (OTHER.test(t)) s -= 1.6;
  if (v.d) s += v.d < 45 ? -0.7 : v.d < 75 ? -0.2 : v.d <= 330 ? 0.3 : v.d <= 480 ? 0 : -0.8;
  if (v.l && v.w > 200) s += Math.min(0.8, v.l / v.w * 14);
  if (/#shorts?\b/i.test(t)) s -= 0.3;
  if (/piano|pianist|klavir/i.test(v.c) && !/tutorial|easy|sheet/i.test(v.c)) s += 0.2;
  return s;
}
// Izvirni posnetek pesmi, da se spomniš melodije
export function original(list, song) {
  const by = norm(song.b), W = by.split(' ').filter(w => w.length > 2), COVER = /cover|piano|karaoke|tutorial|instrumental|reaction|remix|lesson|guitar|drum|bass|\bai\b|slowed|nightcore|parody|tribute|8d/i;
  return list.map(v => {
    const T = norm(v.t), C = norm(v.c); if (match(v.t, song) < 0.6 || COVER.test(v.t.replace(new RegExp(song.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')) || v.d > 960) return null;
    const who = W.length ? W.filter(w => C.includes(w)).length / W.length : 0, told = W.length ? W.filter(w => T.includes(w)).length / W.length : 0;
    return { ...v, s: Math.log10((v.w || 0) + 10) + who * 2.5 + told * 1.2 + (/official|uradni|audio/.test(T) ? 0.8 : 0) + (/topic$|vevo$/.test(C) ? 0.8 : 0) - (/\blive\b|v zivo/.test(T) ? 0.6 : 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s)[0] || null;
}
// Najboljše izvedbe, največ dve z istega kanala
export function best(list, song, n = 4) {
  const seen = {}, out = [];
  for (const v of list.map(v => ({ ...v, s: rate(v, song) })).filter(v => v.s > 1.6).sort((a, b) => b.s - a.s)) { if ((seen[v.c] = (seen[v.c] || 0) + 1) > 2) continue; out.push(v); if (out.length === n) break; }
  return out;
}
