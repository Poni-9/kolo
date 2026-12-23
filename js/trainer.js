// Vadnica tehnik: leva roka, desna roka in barve akordov. Vidiš jih na klaviaturi in v notah, slišiš in primerjaš, v vsaki tonaliteti.
import { S, dev, song, esc } from './store.js';
import { KEYS, ORDER, moveChord, parseChord, chordParts, chordText, roman, scaleSet, noteName } from './theory.js';
import { pattern } from './patterns.js';
import { LEFT, RIGHT, COLORS, GROUPS, LEVEL, sk, grade, skill, morning } from './skills.js';
import { right, tune, chordsAt, shade, HOW } from './right.js';
import { Keyboard, Band, sequence, written } from './band.js';
import { staff } from './staff.js';
import { barsIn } from './chords.js';
import { setKey } from './home.js';
import { $, ic, toast, is, plural } from './ui.js';

const PROG = [['pop', 'I V vi IV', 'C G Am F'], ['stara', 'I vi IV V', 'C Am F G7'], ['jazz', 'ii V I vi', 'Dm7 G7 Cmaj7 Am7'], ['blues', '12-taktni blues', 'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7'], ['kanon', 'Pachelbel', 'C G Am Em F C F G'], ['narodna', 'I IV V I', 'C F G7 C']];
const PROGM = { pop: 'Am F C G', stara: 'Am F Dm E7', jazz: 'Bm7b5 E7 Am7 Am6', blues: 'Am7 Dm7 Am7 Am7 Dm7 Dm7 Am7 Am7 E7 Dm7 Am7 E7', kanon: 'Am E7 F C Dm Am Bm7b5 E7', narodna: 'Am Dm E7 Am' };
let host = null, cfg = {}, now = null, kb = null, page = -1, lit = [];
const band = new Band({
  notes: (m, r) => kb?.(m, r), stop: () => { sync(); for (const x of host?.querySelectorAll('.takt.on') || []) x.classList.remove('on'); glow(-1, 0); },
  bar: b => { for (const x of host.querySelectorAll('#v-pr .takt')) x.classList.toggle('on', +x.dataset.b === b); },
  beat: b => { const D = $('v-db'); if (D) [...D.children].forEach((x, i) => x.classList.toggle('on', i === b)); }, at: (b, q) => glow(b, q),
});
export const stopTrainer = () => band.stop();
export const tempoNow = () => now?.bpm;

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
export function trainer(E, c = {}) { cfg = c; host = E; if (c.g === 'l') { cfg.tec = calm('d', RIGHT, S.dev.tec); dev({ prog: 'mel', mut: '' }); } else if (c.g) dev({ spr: calm('l', LEFT.filter(x => c.g === 'd' || x.beats === 4), S.dev.spr), mut: '' }); draw(); }
function draw() {
  const x = (now = material()), { g, id, k, p } = x, S1 = skill(g + ':' + id), how = HOW[g + ':' + id], s = song(S.dev.cs), st = sk(S1.k), mute = x.right ? S.dev.mut || '' : '', live = band.playing;
  x.seq = sequence(x.B, x.m, p); x.w = written(p, x.seq); x.len = x.w[0]?.len || p.beats; x.bpm = Math.min(x.max, Math.max(x.min, S.dev.bpm?.[x.bk] || x.bpm));
  const pick2 = g === 'l' ? `<label class="grow">Čez<select class="f" id="v-g"><option value="mel">melodijo</option>${s?.ch ? `<option value="pesem">${esc(s.t)}</option>` : ''}${PROG.map(([i, n]) => `<option value="${i}">${n}</option>`).join('')}</select></label>` : `<label class="grow">V levi<select class="f" id="v-l">${LEFT.filter(q => g === 'd' || q.beats === 4).map(q => `<option value="${q.id}">${q.n}</option>`).join('')}</select></label>`;
  host.innerHTML = `<div class="vadnica">${cfg.g ? '' : `<div class="vkup tri" id="v-h">${Object.entries(GROUPS).map(([h, [n]]) => `<button data-h="${h}" aria-pressed="${h === g}">${n}</button>`).join('')}</div>`}
   <div class="row" style="flex-wrap:nowrap"><label class="grow">Tonaliteta<select class="f" id="v-k">${ORDER.map(y => `<option value="${y.i}">${y.full}</option>`).join('')}</select></label>${pick2}</div>
   ${g === 'b' ? `<div class="vkup dva2" id="v-ph"><button data-ph="a" aria-pressed="${S.dev.raw === id}">Navadno</button><button data-ph="b" aria-pressed="${S.dev.raw !== id}">Z barvo</button></div>` : ''}
   <div id="v-kb"></div><div class="pod"><div class="dobe" id="v-db">${'<i></i>'.repeat(x.len)}</div><button class="sw" role="switch" data-note aria-checked="${notes()}">Note</button></div><div id="v-nt"></div>
   <div class="igra"><button class="b w" id="v-go"></button><div><span class="m" id="v-bt"></span><input type="range" id="v-bpm" min="${x.min}" max="${x.max}" aria-label="Tempo"></div></div>
   ${x.right ? `<div class="vkup tri" id="v-m">${[['', 'Obe roki'], ['d', 'Samo leva'], ['l', 'Samo desna']].map(([m, n]) => `<button data-mu="${m}" aria-pressed="${m === mute}">${n}</button>`).join('')}</div>` : ''}
   ${mute ? `<p class="m" style="margin-top:8px">${mute === 'd' ? 'Aplikacija igra levo, desno igraš ti.' : 'Aplikacija igra desno, levo igraš ti.'}</p>` : ''}
   <div class="kart"><h3 class="naslov">${S1.n}${nivo(st.l)}</h3><p>${g === 'l' ? p.tip : how[0]}</p>${g === 'l' ? '' : `<p class="m">Kako vaditi: ${how[1][0].toLowerCase() + how[1].slice(1)}</p>`}${x.t ? `<p class="m">Melodija: ${x.t.n}.</p>` : ''}</div>
   ${cfg.rate === false ? '' : `<div class="ocena" id="v-o"><span>Kako gre?</span>${rates()}</div><p class="m" id="v-os" role="status">${st.b ? `Tvoj najhitrejši tempo: ${st.b}.` : ''}</p>`}
   <div class="takti" id="v-pr">${x.B.slice(0, 16).map((b, i) => `<div class="takt" data-b="${i}">${b.map(c => names(c, x.keys?.[i] ?? k)).join('')}</div>`).join('')}</div></div>
   ${cfg.g ? '' : `<div class="sek"><h2>${GROUPS[g][0]}</h2>${GROUPS[g][1].map(y => `<button class="vz" data-pt="${y.id}" aria-pressed="${y.id === id}"><span class="naslov"><b>${y.n}</b>${nivo(sk(g + ':' + y.id).l)}</span><span class="m">${g === 'l' ? y.mood : HOW[g + ':' + y.id][0]}</span></button>`).join('')}</div>`}`;
  $('v-k').value = g === 'b' ? k : key(); if ($('v-g')) $('v-g').value = x.src; if ($('v-l')) $('v-l').value = p.id; $('v-bpm').value = x.bpm; tempo(); keys(); page = -1; glow(0, 0, true); sync();
  host.onclick = click; host.onchange = change; host.oninput = e => { if (e.target.id !== 'v-bpm') return; now.bpm = +e.target.value; dev({ bpm: { ...S.dev.bpm, [now.bk]: now.bpm } }); band.swap({ bpm: now.bpm }); tempo(); };
  if (live) play();
}
export const rates = () => ['Še ne', 'Skoraj', 'Gre'].map((t, i) => `<button class="b" data-gr="${i}">${t}</button>`).join('');
const notes = () => !!(S.dev.note ?? is('wide'));
const tempo = () => { $('v-bt').textContent = `Tempo ${now.bpm}`; };
const sync = () => { const b = host && $('v-go'); if (b) b.innerHTML = band.playing ? ic('ustavi') + 'Ustavi' : ic('igraj') + 'Zaigraj'; };
// Na telefonu dobi vsaka roka svojo klaviaturo, drugje je ena sama
function keys() {
  const K = $('v-kb'), x = now, two = x.right && innerWidth < 700, lab = (m, r) => new Map([...m].map(([a, f]) => [a, r?.has(a) ? noteName(a, x.k) : f])); K.innerHTML = two ? '<p class="m rk">Desna</p><div></div><p class="m rk">Leva</p><div></div>' : '';
  if (two) { const [a, b] = K.querySelectorAll('div'), D = new Keyboard(a, 55, 91), L = new Keyboard(b, 28, 64); for (const y of [D, L]) y.scale(scaleSet(x.k), x.k); kb = (m, r) => { const n = lab(m, r); D.show(new Map([...n].filter(([v]) => r?.has(v))), r); L.show(new Map([...n].filter(([v]) => !r?.has(v)))); }; }
  else { const D = new Keyboard(K, 28, x.right ? 91 : 64); D.scale(scaleSet(x.k), x.k); kb = (m, r) => D.show(lab(m, r), r); }
}
// Note: po dva ali štirje takti, ki se listajo z igranjem; kar zveni, je obarvano
function glow(b, q, force) {
  const N = $('v-nt'); if (!N || !now) return; if (!notes()) { if (N.firstChild) N.innerHTML = ''; return; }
  const n = N.clientWidth > 620 ? 4 : 2, all = now.w.length, pg = b < 0 ? Math.max(0, page) : Math.floor(b / n);
  if (force || pg !== page) { page = pg; const from = pg * n, L = now.w.slice(from, from + n); N.innerHTML = staff(L.map((w, i) => ({ l: w.l, ...(now.right ? { r: now.right[from + i] || [] } : {}), cs: w.cs, at: w.at, ch: w.cs.map(c => esc(chordText(c, now.keys?.[from + i] ?? now.k))) })), { k: now.k, keys: now.keys?.slice(from, from + n), m: now.len, width: Math.round((N.clientWidth || 354) / (n > 2 ? 0.86 : 0.7)), first: !pg }) + (all > n ? `<p class="m" style="text-align:right">Takti ${from + 1}–${Math.min(all, from + n)} od ${all}</p>` : ''); lit = []; }
  if (b < 0) { for (const e of lit) e.classList.remove('on'); lit = []; return; }
  if (!band.playing) return; const on = []; for (const h of N.querySelectorAll('.notni>g')) { const G = [...h.querySelectorAll(`[data-b="${b - page * n}"]`)].filter(e => +e.dataset.q <= q + 0.06); if (G.length) on.push(G[G.length - 1]); }
  if (on.some((e, i) => e !== lit[i])) { for (const e of lit) e.classList.remove('on'); for (const e of on) e.classList.add('on'); lit = on; }
}

// ---------- Dotiki ----------
export async function play() { const b = $('v-go'), x = now; if (b && !band.playing) b.textContent = 'Nalagam …'; try { await band.start({ pattern: x.p, seq: x.seq, bpm: x.bpm, right: x.right || null, mute: x.right ? S.dev.mut || '' : '', count: !!(x.right && S.dev.mut) }); } catch (e) { toast(e.message); } sync(); }
function click(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'v-go') return band.playing ? band.stop() : play();
  if (d.h) { band.stop(); dev({ hnd: d.h }); draw(); }
  else if (d.pt) { const g = hand(); dev(g === 'l' ? { pat: d.pt } : g === 'd' ? { tec: d.pt } : { bar: d.pt, raw: '' }); $('vaja').scrollTo({ top: 0, behavior: 'smooth' }); draw(); if (!band.playing) play(); }
  else if (d.ph) { dev({ raw: d.ph === 'a' ? now.id : '' }); draw(); }
  else if ('mu' in d) { dev({ mut: d.mu }); draw(); }
  else if ('note' in d) { dev({ note: notes() ? 0 : 1 }); b.setAttribute('aria-checked', notes()); glow(0, 0, true); }
  else if (d.gr) rate(+d.gr);
}
function change(e) { const t = e.target; if (t.id === 'v-k') cfg.k != null ? (cfg.k = +t.value) : setKey(+t.value); else if (t.id === 'v-g') dev({ prog: t.value }); else if (t.id === 'v-l') dev({ spr: t.value }); else return; draw(); $(t.id)?.focus({ preventScroll: true }); }
export const when = d => { const n = Math.round((d - morning()) / 864e5); return n < 1 ? 'danes' : n === 1 ? 'jutri' : `čez ${n} ${plural(n, 'dan', 'dneva', 'dni', 'dni')}`; };
function rate(g) {
  const k = now.g + ':' + now.id, was = sk(k).l, x = grade(k, g, now.bpm); if (cfg.done) { band.stop(); return cfg.done(g, was, x.l); }
  const y = $('vaja').scrollTop; draw(); $('vaja').scrollTop = y; $('v-os').textContent = `${LEVEL[x.l]}. Na vrsti spet ${when(x.d)}.` + (g === 0 ? ' Znižaj tempo za petino.' : g === 2 && x.l === was && was < 5 ? ' Naslednjo stopnjo dobiš, ko gre tudi jutri.' : '');
}
