// Vaja: leva roka, zaznava tonalitete, posnetki in napredek
import { S, dev, song, mine, put, esc } from './store.js';
import { KEYS, ORDER, FIFTHS, color, moveChord, parseChord, chordParts, roman, scaleSet } from './theory.js';
import { PATTERNS, pattern } from './patterns.js';
import { Keyboard, Band, sequence } from './band.js';
import { barsIn } from './chords.js';
import { unlock, context } from './sound.js';
import { setKey } from './home.js';
import { recorder, mic, recording, stopRec } from './recorder.js';
import { Ear, chroma, SIZE } from './ear.js';
import { hearing, hushEar } from './hearing.js';
import { $, ic, hook, toast, go, plural, alone } from './ui.js';

const PROG = [['pop', 'I V vi IV', 'C G Am F'], ['stara', 'I vi IV V', 'C Am F G7'], ['jazz', 'ii V I vi', 'Dm7 G7 Cmaj7 Am7'], ['blues', '12-taktni blues', 'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7'], ['kanon', 'Pachelbel', 'C G Am Em F C F G'], ['narodna', 'I IV V I', 'C F G7 C']];
const PROGM = { pop: 'Am F C G', stara: 'Am F Dm E7', jazz: 'Bm7b5 E7 Am7 Am6', blues: 'Am7 Dm7 Am7 Am7 Dm7 Dm7 Am7 Am7 E7 Dm7 Am7 E7', kanon: 'Am E7 F C Dm Am Bm7b5 E7', narodna: 'Am Dm E7 Am' };
let tab = 'roka', kb = null;
const band = new Band({ notes: m => kb?.show(m), bar: (b, i) => { for (const x of document.querySelectorAll('#v-pr .takt')) x.classList.toggle('on', +x.dataset.b === b); }, beat: b => { const D = $('v-db'); if (D) [...D.children].forEach((x, i) => x.classList.toggle('on', i === b)); }, stop: () => sync() });

export function initPractice() {
  hook('vaja', { enter(a) { alone('vaja'); if (a?.p) { dev({ pat: a.p }); tab = 'roka'; } else if (a?.tab) tab = a.tab; draw(); if (a?.p) start(); }, leave() { band.stop(); earOff(); stopRec(); hushEar(); } });
  $('v-tabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v !== tab) { band.stop(); earOff(); stopRec(); hushEar(); tab = b.dataset.v; draw(); } };
}
function draw() { for (const b of $('v-tabs').children) { const on = b.dataset.v === tab; b.setAttribute('aria-selected', on); $('v-' + b.dataset.v).hidden = !on; } ({ roka: hand, sluh: () => hearing($('v-sluh')), ton: ton, posn: () => recorder($('v-posn'), ''), nap: progress })[tab](); }

// ---------- Leva roka ----------
const cur = () => pattern(S.dev.pat || S.dev.cst || 'stride');
function bars() { const k = S.dev.ck, s = song(S.dev.cs); if (S.dev.prog === 'pesem' && s?.ch) return { b: barsIn(s.ch, k), m: s.ch.m }; const id = PROG.some(p => p[0] === S.dev.prog) ? S.dev.prog : 'pop', src = KEYS[k].mol ? PROGM[id] : PROG.find(p => p[0] === id)[2]; return { b: src.split(' ').map(x => [moveChord(parseChord(x), KEYS[k].mol ? 21 : 0, k)]), m: 4 }; }
function hand() {
  const p = cur(), k = S.dev.ck, s = song(S.dev.cs), B = bars().b.slice(0, 16), E = $('v-roka'), live = band.playing;
  E.innerHTML = `<div><div class="row" style="flex-wrap:nowrap"><label class="grow">Tonaliteta<select class="f" id="v-k">${ORDER.map(x => `<option value="${x.i}">${x.full}</option>`).join('')}</select></label><label class="grow">Akordi<select class="f" id="v-g">${s?.ch ? `<option value="pesem">${esc(s.t)}</option>` : ''}${PROG.map(([i, n]) => `<option value="${i}">${n}</option>`).join('')}</select></label></div>
   <div id="v-kb"></div><div class="dobe" id="v-db">${'<i></i>'.repeat(p.beats)}</div>
   <div class="igra"><button class="b w" id="v-go"></button><div><span class="m" id="v-bt"></span><input type="range" id="v-bpm" min="${p.min}" max="${p.max}" aria-label="Tempo"></div></div>
   <div class="kart"><h3>${p.n}</h3><p>${p.tip}</p></div>
   <div class="takti" id="v-pr">${B.map((b, i) => `<div class="takt" data-b="${i}">${b.map(c => { const q = chordParts(c, k); return `<span class="ak"><b>${esc(q.root)}<i>${esc(q.q)}${q.bass ? '/' + esc(q.bass) : ''}</i></b><small>${roman(c, k)}</small></span>`; }).join('')}</div>`).join('')}</div></div>
   <div class="sek"><h2>Vzorci</h2>${PATTERNS.map(x => `<button class="vz" data-pt="${x.id}" aria-pressed="${x.id === p.id}"><b>${x.n}</b><span class="m">${x.mood}</span></button>`).join('')}</div>`;
  $('v-k').value = k; $('v-g').value = S.dev.prog === 'pesem' && !s?.ch ? 'pop' : S.dev.prog || 'pop'; $('v-bpm').value = S.dev.bpm?.[p.id] || p.bpm; bpm();
  kb = new Keyboard($('v-kb'), 28, 64); kb.scale(scaleSet(k), k); sync();
  $('v-go').onclick = () => (band.playing ? band.stop() : start());
  $('v-k').onchange = e => { setKey(+e.target.value); again(); }; $('v-g').onchange = e => { dev({ prog: e.target.value }); again(); };
  $('v-bpm').oninput = e => { dev({ bpm: { ...S.dev.bpm, [p.id]: +e.target.value } }); band.swap({ bpm: +e.target.value }); bpm(); };
  E.onclick = e => { const b = e.target.closest('[data-pt]'); if (!b) return; dev({ pat: b.dataset.pt }); $('vaja').scrollTo({ top: 0, behavior: 'smooth' }); hand(); start(); };
  if (live) start();
}
const again = () => { const on = band.playing; hand(); if (on) start(); };
const bpm = () => { $('v-bt').textContent = `Tempo ${$('v-bpm').value}`; };
const sync = () => { const b = $('v-go'); if (b) b.innerHTML = band.playing ? ic('ustavi') + 'Ustavi' : ic('igraj') + 'Zaigraj'; };
async function start() { const p = cur(), x = bars(), b = $('v-go'); if (b && !band.playing) b.textContent = 'Nalagam …'; try { await band.start({ pattern: p, seq: sequence(x.b, x.m, p), bpm: S.dev.bpm?.[p.id] || p.bpm }); } catch (e) { toast(e.message); } sync(); }

// ---------- Kateri dur je to ----------
let E1 = null, ear = new Ear();
function ton() {
  $('v-ton').innerHTML = `<div class="meri"><p class="m" id="t-h">Zaigraj ali zavrti glasbo, telefon posluša in pove tonaliteto.</p><b id="t-k">?</b><div class="bar"><i id="t-b"></i></div><p class="m" id="t-s" role="status">&nbsp;</p></div><div id="t-kb"></div><div class="row" style="justify-content:center"><button class="b w" id="t-go">${ic('mik')}<span>Poslušaj</span></button><button class="b" id="t-r" hidden>Znova</button></div><div id="t-u" class="row" style="justify-content:center"></div>
   <div class="kart"><p class="m">Dovolj je pol minute glasbe. Na posnetkih z znano tonaliteto je zadel v 8 od 10 primerov, sicer je največkrat pokazal sorodno (npr. a-mol namesto C-dura), zato na koncu odloči uho.</p></div>`;
  kb = new Keyboard($('t-kb'), 48, 71); $('t-go').onclick = () => (E1 ? earOff() : earOn()); $('t-r').onclick = () => { ear.reset(); $('t-k').textContent = '?'; $('t-b').style.transform = 'scaleX(0)'; $('t-u').innerHTML = ''; };
  $('t-u').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; const k = +b.dataset.k, s = song(S.dev.cs); if (b.dataset.u === 'orig') { put(s.id, { k, ks: 'm', k2: null }); toast(`Original pesmi ${s.t}: ${KEYS[k].full}`); } else { setKey(k); toast('Igraš v ' + KEYS[k].full + 'u.'); } };
}
async function earOn() {
  const b = $('t-go'); b.disabled = true; try {
    const st = await mic(), ac = unlock(); await ac.resume(); const src = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = SIZE; src.connect(an); ear.reset(); const x = new Float32Array(SIZE); let quiet = 0;
    E1 = { st, src, t: setInterval(() => {
      an.getFloatTimeDomainData(x); const c = chroma(x, ac.sampleRate); ear.add(c); if (!$('t-k')) return; if (!c) { if (++quiet > 6) $('t-s').textContent = 'Nič ne slišim. Približaj telefon.'; return; } quiet = 0;
      const top = [...c].map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 4).filter(p => p[0] > 0.1), g = ear.guess(), m = new Map(); for (const [, i] of top) for (const o of [48, 60]) m.set(o + i, nameOf(i, g?.k ?? 0)); kb.show(m);
      if (g) { $('t-k').textContent = KEYS[g.k].full; $('t-k').style.color = color(g.k); $('t-b').style.transform = `scaleX(${g.sure.toFixed(2)})`; $('t-s').textContent = g.sure > 0.6 ? 'Precej gotovo.' : `Še poslušam. Lahko je tudi ${KEYS[g.alt].full}.`; if (ear.n % 5 === 0) use(g); }
    }, 200) }; b.lastChild.textContent = 'Ustavi'; $('t-r').hidden = false; $('t-h').textContent = 'Poslušam …';
  } catch (e) { $('t-s').textContent = e.message; } b.disabled = false;
}
const nameOf = (pc, k) => chordParts({ r: pc, q: '', b: -1 }, k).root;
function use(g) { const s = song(S.dev.cs); $('t-u').innerHTML = `<button class="b" data-u="igraj" data-k="${g.k}">Igraj v ${KEYS[g.k].full}</button>${s ? `<button class="b" data-u="orig" data-k="${g.k}">To je original: ${esc(s.t)}</button>` : ''}`; }
function earOff() { if (!E1) return; clearInterval(E1.t); for (const t of E1.st.getTracks()) t.stop(); E1.src.disconnect(); E1 = null; const g = ear.guess(); if ($('t-go')) { $('t-go').lastChild.textContent = 'Poslušaj'; $('t-h').textContent = g ? 'Slišal sem' : 'Zaigraj ali zavrti glasbo, telefon posluša in pove tonaliteto.'; if (g) use(g); kb?.show(new Map()); } }

// ---------- Napredek ----------
function progress() {
  const L = S.log, n = Array(24).fill(0); for (const [, , k] of L) n[k]++; const max = Math.max(1, ...n), week = L.filter(x => x[0] > Date.now() - 6048e5), P = (r, a) => [(r * Math.cos(a)).toFixed(1), (r * Math.sin(a)).toFixed(1)], W = Math.PI / 6;
  const ring = (r0, r1, mol) => FIFTHS.map((pc, i) => { const k = mol ? ((pc + 9) % 12) + 12 : pc, a = i * W - Math.PI / 2 - W / 2, b = a + W, m = (a + b) / 2, v = n[k] / max; return `<path d="M${P(r0, a)}L${P(r1, a)}A${r1} ${r1} 0 0 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 0 0 ${P(r0, a)}Z" fill="${n[k] ? color(k, 0.34 + 0.48 * v, 0.05 + 0.1 * v) : '#17181a'}" stroke="#000" stroke-width="2.5"><title>${KEYS[k].full}: ${n[k]}×</title></path><text class="${mol ? 'mol' : ''}" x="${P((r0 + r1) / 2, m)[0]}" y="${P((r0 + r1) / 2, m)[1]}" fill="${n[k] && v > 0.45 ? '#0b0b0c' : '#d6d3ca'}">${KEYS[k].n}</text>`; }).join('');
  const few = KEYS.filter(k => !S.set.keys || S.set.keys.includes(k.i)).sort((a, b) => n[a.i] - n[b.i]).slice(0, 3), top = [...mine()].filter(s => s.pl).sort((a, b) => b.pl - a.pl).slice(0, 5), days = new Set(week.map(x => new Date(x[0]).toDateString())).size;
  $('v-nap').innerHTML = L.length ? `<svg class="krog" viewBox="-152 -152 304 304" role="img" aria-label="Kolikokrat si igral v posamezni tonaliteti">${ring(100, 150, false)}${ring(56, 98, true)}<text y="-7" fill="#f1eee6" style="font-size:26px">${L.length}</text><text y="15" fill="#aaa79f" style="font:500 11px Kolo">${plural(L.length, 'igranje', 'igranji', 'igranja', 'igranj')}</text></svg>
    <p class="m" style="text-align:center;margin-top:10px">Kvintni krog: zunaj dur, znotraj njegov vzporedni mol.</p>
    <div class="kart"><p>Zadnjih 7 dni: ${week.length} ${plural(week.length, 'igranje', 'igranji', 'igranja', 'igranj')} v ${days} ${plural(days, 'dnevu', 'dneh', 'dneh', 'dneh')}.</p><p>Najmanj igraš: ${few.map(k => k.full).join(', ')}.</p><div class="row"><button class="b" id="n-few">Zavrti v ${few[0].full}</button></div></div>
    ${top.length ? `<div class="sek"><h2>Največkrat odigrane</h2>${top.map(s => `<button class="vz" data-go="pesem" data-id="${esc(s.id)}"><b>${esc(s.t)}</b><span class="m">${s.pl}×</span></button>`).join('')}</div>` : ''}`
    : '<div class="kart" style="margin-top:18px"><h3>Tu bo tvoj napredek</h3><p class="m">Zavrti kolo in zaigraj. Šteje vsak izid, pri katerem ostaneš vsaj 25 sekund. Videl boš, v katerih tonalitetah si močan in katerih se izogibaš.</p><div class="row"><button class="b w" data-go="kolo">Na kolo</button></div></div>';
  $('n-few')?.addEventListener('click', () => { setKey(few[0].i); go('kolo'); });
}
