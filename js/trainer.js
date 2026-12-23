// Vadnica tehnik: leva roka, desna roka in barve akordov. Vidiš jih na klaviaturi in v notah, slišiš in primerjaš, v vsaki tonaliteti.
import { S, dev, dirty, song, esc } from './store.js';
import { KEYS, ORDER, moveChord, parseChord, chordParts, roman } from './theory.js';
import { pattern } from './patterns.js';
import { LEFT, RIGHT, COLORS, GROUPS, LEVEL, sk, grade, skill, morning } from './skills.js';
import { right, tune, chordsAt, shade, HOW } from './right.js';
import { sequence, written } from './band.js';
import { fromSkill } from './material.js';
import { Lesson } from './lesson.js';
import { barsIn } from './chords.js';
import { setKey } from './home.js';
import { $, plural } from './ui.js';

const PROG = [['pop', 'I V vi IV', 'C G Am F'], ['stara', 'I vi IV V', 'C Am F G7'], ['jazz', 'ii V I vi', 'Dm7 G7 Cmaj7 Am7'], ['blues', '12-taktni blues', 'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7'], ['kanon', 'Pachelbel', 'C G Am Em F C F G'], ['narodna', 'I IV V I', 'C F G7 C']];
const PROGM = { pop: 'Am F C G', stara: 'Am F Dm E7', jazz: 'Bm7b5 E7 Am7 Am6', blues: 'Am7 Dm7 Am7 Am7 Dm7 Dm7 Am7 Am7 E7 Dm7 Am7 E7', kanon: 'Am E7 F C Dm Am Bm7b5 E7', narodna: 'Am Dm E7 Am' };
let host = null, cfg = {}, now = null, L = null, LE = null;
export const stopTrainer = () => L?.stop();
export const lessonNow = () => L;

// ---------- Kaj se igra ----------
const key = () => cfg.k ?? S.dev.ck; // vodena vaja ima svojo tonaliteto, da nova tehnika ne začne v fis-molu
export const hand = () => cfg.g || (GROUPS[S.dev.hnd] ? S.dev.hnd : 'l');
const has = (L, id, or) => (L.some(x => x.id === id) ? id : or);
export const chosen = g => (cfg.g === g && cfg.id) || (g === 'l' ? pattern(S.dev.pat || 'kvinta').id : g === 'd' ? has(RIGHT, S.dev.tec, 'sama') : has(COLORS, S.dev.bar, 'obrati'));
// Melodija glede na takt in značaj: tehnike za dolge tone rabijo pesem, ki jih ima
const air = (p, tec) => tune(p.beats === 3 ? 'milost' : p.swing || p.id === 'ragtime' || ['polnila', 'teki', 'predlozki'].includes(tec) ? 'svetniki' : 'oda');
function material() {
  const g = hand(), id = chosen(g), k = key(), s = song(S.dev.cs);
  if (g === 'b') { const p = pattern(S.dev.spr || 'kvinta'), q = p.beats === 4 ? p : pattern('kvinta'), x = shade(id, S.dev.raw !== id, k); return { g, id, k: x.k, p: q, B: x.chords, m: 4, right: x.right, keys: x.key, bk: 'b:' + id, bpm: 84, min: 40, max: 160 }; }
  if (g === 'd') { const p = pattern(S.dev.spr || 'kvinta'), t = air(p, id); return { g, id, k, p, B: chordsAt(t.c, k), m: t.m, right: right(t, id, k), t, bk: 'd:' + id, bpm: Math.round(t.bpm * 0.8), min: 40, max: 180 }; }
  const p = pattern(id), src = S.dev.prog || 'mel', base = { g, id, k, p, bk: id, bpm: p.bpm, min: p.min, max: p.max };
  if (src === 'pesem' && s?.ch) return { ...base, src, B: barsIn(s.ch, k), m: s.ch.m };
  if (PROG.some(x => x[0] === src)) return { ...base, src, B: (KEYS[k].mol ? PROGM[src] : PROG.find(x => x[0] === src)[2]).split(' ').map(x => [moveChord(parseChord(x), KEYS[k].mol ? 21 : 0, k)]), m: 4 };
  const tec = cfg.tec || has(RIGHT, S.dev.tec, 'sama'), t = air(p, tec); return { ...base, src: 'mel', B: chordsAt(t.c, k), m: t.m, right: right(t, tec, k), t };
}

// ---------- Videz ----------
export const nivo = l => `<i class="nivo" style="--n:${l}" role="img" aria-label="${LEVEL[l]}"></i>`;
const names = (c, k) => { const q = chordParts(c, k); return `<span class="ak"><b>${esc(q.root)}<i>${esc(q.q)}${q.bass ? '/' + esc(q.bass) : ''}</i></b><small>${roman(c, k)}</small></span>`; };
// V vodeni vaji je nova samo ena stvar: druga roka igra tisto, kar že znaš, sicer najpreprostejše
const calm = (g, L, id) => (sk(g + ':' + id).l > 2 ? id : L.filter(x => sk(g + ':' + x.id).l > 2).pop()?.id || L[0].id);
export function trainer(E, c = {}) { cfg = c; host = E; if (c.g === 'l') { cfg.tec = calm('d', RIGHT, S.dev.tec); dev({ prog: 'mel' }); } else if (c.g) dev({ spr: calm('l', LEFT.filter(x => c.g === 'd' || x.beats === 4), S.dev.spr) }); draw(); }
function draw() {
  const x = (now = material()), { g, id, k, p } = x, S1 = skill(g + ':' + id), how = HOW[g + ':' + id], s = song(S.dev.cs), st = sk(S1.k), live = L?.on;
  x.seq = sequence(x.B, x.m, p); x.w = written(p, x.seq); x.len = x.w[0]?.len || p.beats; x.bpm = Math.min(x.max, Math.max(x.min, x.bpm));
  const pick2 = g === 'l' ? `<label class="grow">Čez<select class="f" id="v-g"><option value="mel">melodijo</option>${s?.ch ? `<option value="pesem">${esc(s.t)}</option>` : ''}${PROG.map(([i, n]) => `<option value="${i}">${n}</option>`).join('')}</select></label>` : `<label class="grow">V levi<select class="f" id="v-l">${LEFT.filter(q => g === 'd' || q.beats === 4).map(q => `<option value="${q.id}">${q.n}</option>`).join('')}</select></label>`;
  host.innerHTML = `<div class="vadnica">${cfg.g ? '' : `<div class="vkup tri" id="v-h">${Object.entries(GROUPS).map(([h, [n]]) => `<button data-h="${h}" aria-pressed="${h === g}">${n}</button>`).join('')}</div>`}
   ${cfg.done ? '' : `<div class="row" style="flex-wrap:nowrap"><label class="grow">Tonaliteta<select class="f" id="v-k">${ORDER.map(y => `<option value="${y.i}">${y.full}</option>`).join('')}</select></label>${pick2}</div>`}
   ${g === 'b' ? `<div class="vkup dva2" id="v-ph"><button data-ph="a" aria-pressed="${S.dev.raw === id}">Navadno</button><button data-ph="b" aria-pressed="${S.dev.raw !== id}">Z barvo</button></div>` : ''}
   <div id="v-le"></div>
   <div class="kart"><h3 class="naslov">${S1.n}${nivo(st.l)}</h3><p>${g === 'l' ? p.tip : how[0]}</p>${g === 'l' ? '' : `<p class="m">Kako vaditi: ${how[1][0].toLowerCase() + how[1].slice(1)}</p>`}${x.t ? `<p class="m">Melodija: ${x.t.n}.</p>` : ''}</div>
   ${cfg.rate === false ? '' : `<div class="ocena" id="v-o"><span>Kako gre?</span>${rates()}</div><p class="m" id="v-os" role="status">${st.b ? `Tvoj najhitrejši tempo: ${st.b}.` : ''}</p>`}
   <div class="takti" id="v-pr">${x.B.slice(0, 16).map((b, i) => `<div class="takt" data-b="${i}">${b.map(c => names(c, x.keys?.[i] ?? k)).join('')}</div>`).join('')}</div></div>
   ${cfg.g ? '' : `<div class="sek"><h2>${GROUPS[g][0]}</h2>${GROUPS[g][1].map(y => `<button class="vz" data-pt="${y.id}" aria-pressed="${y.id === id}"><span class="naslov"><b>${y.n}</b>${nivo(sk(g + ':' + y.id).l)}</span><span class="m">${g === 'l' ? y.mood : HOW[g + ':' + y.id][0]}</span></button>`).join('')}</div>`}`;
  if ($('v-k')) $('v-k').value = g === 'b' ? k : key(); if ($('v-g')) $('v-g').value = x.src; if ($('v-l')) $('v-l').value = p.id; const M = fromSkill(x, x.w), pr = S.uc.vd?.['t|' + x.bk];
  if (!L || L.dead) { LE = document.createElement('div'); L = new Lesson(LE, { save: P => { (S.uc.vd ||= {})['t|' + now.bk] = { p: P, u: Date.now() }; dirty(true); } }); } $('v-le').append(LE); L.open(M, pr?.p || [], L.M?.id === M.id ? {} : { mode: L.hears ? 'poglej' : L.mode });
  host.onclick = click; host.onchange = change; if (live) play();
}
export const rates = () => ['Še ne', 'Skoraj', 'Gre'].map((t, i) => `<button class="b" data-gr="${i}">${t}</button>`).join('');

// ---------- Dotiki ----------
export const play = () => L?.start();
function click(e) {
  const b = e.target.closest('button'); if (!b || LE.contains(b)) return; const d = b.dataset;
  if (d.h) { L.stop(); dev({ hnd: d.h }); draw(); }
  else if (d.pt) { const g = hand(); dev(g === 'l' ? { pat: d.pt } : g === 'd' ? { tec: d.pt } : { bar: d.pt, raw: '' }); $('vaja').scrollTo({ top: 0, behavior: 'smooth' }); L.stop(); draw(); play(); }
  else if (d.ph) { dev({ raw: d.ph === 'a' ? now.id : '' }); draw(); }
  else if (d.gr) rate(+d.gr);
}
function change(e) { const t = e.target; if (t.id === 'v-k') cfg.k != null ? (cfg.k = +t.value) : setKey(+t.value); else if (t.id === 'v-g') dev({ prog: t.value }); else if (t.id === 'v-l') dev({ spr: t.value }); else return; draw(); $(t.id)?.focus({ preventScroll: true }); }
export const when = d => { const n = Math.round((d - morning()) / 864e5); return n < 1 ? 'danes' : n === 1 ? 'jutri' : `čez ${n} ${plural(n, 'dan', 'dneva', 'dni', 'dni')}`; };
function rate(g) {
  const k = now.g + ':' + now.id, was = sk(k).l, x = grade(k, g, Math.round(now.bpm * L.rate)); if (cfg.done) { L.stop(); return cfg.done(g, was, x.l); }
  const y = $('vaja').scrollTop; draw(); $('vaja').scrollTop = y; $('v-os').textContent = `${LEVEL[x.l]}. Na vrsti spet ${when(x.d)}.` + (g === 0 ? ' Znižaj tempo za petino.' : g === 2 && x.l === was && was < 5 ? ' Naslednjo stopnjo dobiš, ko gre tudi jutri.' : '');
}
