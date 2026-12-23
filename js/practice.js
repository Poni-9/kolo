// Vaja: Danes (vodena vaja), tehnika, posluh, posnetki in napredek
import { S, dev, song, songs, mine, put, esc, step } from './store.js';
import { KEYS, FIFTHS, color, chordParts } from './theory.js';
import { Keyboard } from './band.js';
import { unlock } from './sound.js';
import { setKey } from './home.js';
import { recorder, mic, stopRec, hushRec } from './recorder.js';
import { Ear, chroma, SIZE } from './ear.js';
import { hearing, hushEar } from './hearing.js';
import { drill, stopDrill } from './drill.js';
import { trainer, stopTrainer, play, nivo } from './trainer.js';
import { today, leaveToday, initToday, running } from './today.js';
import { learning, where } from './learn.js';
import { ALL, GROUPS, LEVEL, STAGES, progress as path, sk } from './skills.js';
import { $, ic, hook, toast, go, plural, alone } from './ui.js';

const EARS = [['odmev', 'Odmev'], ['akord', 'En akord'], ['niz', 'Štirje akordi'], ['igraj', 'Akordi na zahtevo'], ['ton', 'Kateri dur je to']];
let tab = 'pot', kb = null;
export function initPractice() {
  hook('vaja', {
    enter(a) {
      alone('vaja'); const g = a?.p ? 'l' : a?.d ? 'd' : a?.b ? 'b' : '';
      if (g) { dev({ hnd: g, ...(g === 'l' ? { pat: a.p } : g === 'd' ? { tec: a.d } : { bar: a.b, raw: '' }), ...(a.over ? { prog: a.over } : {}) }); tab = 'roka'; } else if (a?.tab) tab = a.tab; else if (running()) tab = 'pot';
      draw(); if (g) play();
    },
    leave() { rest(); },
  });
  $('v-tabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v !== tab) { rest(); tab = b.dataset.v; draw(); $('vaja').scrollTop = 0; } };
  $('v-sluh').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; rest(); dev({ us: b.dataset.m }); draw(); });
  initToday();
}
function rest() { leaveToday(); stopTrainer(); earOff(); stopRec(); hushRec(); hushEar(); stopDrill(); }
function draw() {
  rest(); for (const b of $('v-tabs').children) { const on = b.dataset.v === tab; b.setAttribute('aria-selected', on); const V = $('v-' + b.dataset.v); V.hidden = !on; if (!on) V.innerHTML = ''; } // naenkrat je v strani samo ena vaja, zato se oznake ne podvajajo
  ({ pot: () => today($('v-pot')), roka: () => trainer($('v-roka'), {}), sluh: ears, posn: () => recorder($('v-posn'), ''), nap: progress })[tab]();
}
function ears() {
  const m = EARS.some(x => x[0] === S.dev.us) ? S.dev.us : 'odmev'; $('v-sluh').innerHTML = `<div class="chips">${EARS.map(([k, n]) => `<button data-m="${k}" aria-pressed="${k === m}">${n}</button>`).join('')}</div><div id="s-x"></div>`;
  $('v-sluh').querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); const X = $('s-x'); m === 'ton' ? ton(X) : m === 'igraj' ? drill(X, S.dev.ck) : hearing(X, m);
}

// ---------- Kateri dur je to ----------
let E1 = null; const ear = new Ear();
function ton(X) {
  X.innerHTML = `<div class="meri"><p class="m" id="t-h">Zaigraj ali zavrti glasbo, telefon posluša in pove tonaliteto.</p><b id="t-k">?</b><div class="bar"><i id="t-b"></i></div><p class="m" id="t-s" role="status">&nbsp;</p></div><div id="t-kb"></div><div class="row" style="justify-content:center"><button class="b w" id="t-go">${ic('mik')}<span>Poslušaj</span></button><button class="b" id="t-r" hidden>Znova</button></div><div id="t-u" class="row" style="justify-content:center"></div>
   <div class="kart"><p class="m">Dovolj je pol minute glasbe. Na posnetkih z znano tonaliteto je zadel v 8 od 10 primerov, sicer je največkrat pokazal sorodno (npr. a-mol namesto C-dura), zato na koncu odloči uho.</p></div>`;
  kb = new Keyboard($('t-kb'), 48, 71); $('t-go').onclick = () => (E1 ? earOff() : earOn()); $('t-r').onclick = () => { ear.reset(); $('t-k').textContent = '?'; $('t-b').style.transform = 'scaleX(0)'; $('t-u').innerHTML = ''; };
  $('t-u').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; const k = +b.dataset.k, s = song(S.dev.cs); if (b.dataset.u === 'orig') { put(s.id, { k, ks: 'm', k2: null }); toast(`Original pesmi ${s.t}: ${KEYS[k].full}`); } else { setKey(k); toast('Igraš v ' + KEYS[k].full + 'u.'); } };
}
async function earOn() {
  const b = $('t-go'); b.disabled = true; try {
    const st = await mic(), ac = unlock(); await ac.resume(); if (!b.isConnected) { for (const t of st.getTracks()) t.stop(); return; } const src = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = SIZE; src.connect(an); ear.reset(); const x = new Float32Array(SIZE); let quiet = 0;
    E1 = { st, src, t: setInterval(() => {
      an.getFloatTimeDomainData(x); const c = chroma(x, ac.sampleRate); ear.add(c); if (!$('t-k')) return; if (!c) { if (++quiet > 6) $('t-s').textContent = 'Nič ne slišim. Približaj telefon.'; return; } quiet = 0;
      const top = [...c].map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 4).filter(p => p[0] > 0.1), g = ear.guess(), m = new Map(); for (const [, i] of top) for (const o of [48, 60]) m.set(o + i, nameOf(i, g?.k ?? 0)); kb.show(m);
      if (g) { $('t-k').textContent = KEYS[g.k].full; $('t-k').style.color = color(g.k); $('t-b').style.transform = `scaleX(${g.sure.toFixed(2)})`; $('t-s').textContent = g.sure > 0.6 ? 'Precej gotovo.' : `Še poslušam. Lahko je tudi ${KEYS[g.alt].full}.`; if (ear.n % 5 === 0) use(g); }
    }, 200) }; b.lastChild.textContent = 'Ustavi'; $('t-r').hidden = false; $('t-h').textContent = 'Poslušam …';
  } catch (e) { if ($('t-s')) $('t-s').textContent = e.message; } b.disabled = false;
}
const nameOf = (pc, k) => chordParts({ r: pc, q: '', b: -1 }, k).root;
function use(g) { const s = song(S.dev.cs); $('t-u').innerHTML = `<button class="b" data-u="igraj" data-k="${g.k}">Igraj v ${KEYS[g.k].full}u</button>${s ? `<button class="b" data-u="orig" data-k="${g.k}">To je original: ${esc(s.t)}</button>` : ''}`; }
function earOff() { if (!E1) return; clearInterval(E1.t); for (const t of E1.st.getTracks()) t.stop(); E1.src.disconnect(); E1 = null; const g = ear.guess(); if ($('t-go')) { $('t-go').lastChild.textContent = 'Poslušaj'; $('t-h').textContent = g ? 'Slišal sem' : 'Zaigraj ali zavrti glasbo, telefon posluša in pove tonaliteto.'; if (g) use(g); kb?.show(new Map()); } }

// ---------- Napredek ----------
function ring(n) {
  const max = Math.max(1, ...n), P = (r, a) => [(r * Math.cos(a)).toFixed(1), (r * Math.sin(a)).toFixed(1)], W = Math.PI / 6;
  return (r0, r1, mol) => FIFTHS.map((pc, i) => { const k = mol ? ((pc + 9) % 12) + 12 : pc, a = i * W - Math.PI / 2 - W / 2, b = a + W, m = (a + b) / 2, v = n[k] / max; return `<path d="M${P(r0, a)}L${P(r1, a)}A${r1} ${r1} 0 0 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 0 0 ${P(r0, a)}Z" fill="${n[k] ? color(k, 0.34 + 0.48 * v, 0.05 + 0.1 * v) : '#17181a'}" stroke="#000" stroke-width="2.5"><title>${KEYS[k].full}: ${n[k]}×</title></path><text class="${mol ? 'mol' : ''}" x="${P((r0 + r1) / 2, m)[0]}" y="${P((r0 + r1) / 2, m)[1]}" fill="${n[k] && v > 0.45 ? '#0b0b0c' : '#d6d3ca'}">${KEYS[k].n}</text>`; }).join('');
}
// Zadnjih pet tednov: vsak kvadrat je dan, svetlejši pomeni več minut
function days() {
  const D = new Map(), day = t => { const d = new Date(t); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return +d; }; for (const [t, m] of S.uc.ses) D.set(day(t), (D.get(day(t)) || 0) + m); if (!D.size) return '';
  const now = new Date(day(Date.now())), back = (now.getDay() + 6) % 7, L = []; for (let i = back + 28; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); const m = D.get(+d) || 0; L.push(`<i style="--v:${m ? Math.min(1, 0.35 + m / 45).toFixed(2) : 0}" title="${d.toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' })}: ${m} min"></i>`); }
  const w = S.uc.ses.filter(x => x[0] > Date.now() - 6048e5), min = w.reduce((a, x) => a + x[1], 0); return `<div class="sek"><h2>Dnevi vaje</h2><p class="m">${w.length ? `Zadnjih 7 dni: ${w.length} ${plural(w.length, 'vaja', 'vaji', 'vaje', 'vaj')}, ${min} min.` : 'Zadnjih 7 dni brez vaje.'}</p><div class="dnevi" role="img" aria-label="Dnevi vaje v zadnjih petih tednih">${L.join('')}</div></div>`;
}
function progress() {
  const L = S.log, n = Array(24).fill(0); for (const [, , k] of L) n[k]++; const week = L.filter(x => x[0] > Date.now() - 6048e5), P = path(), know = songs().filter(s => step(s) > 3), R = ring(n);
  const few = KEYS.filter(k => !S.set.keys || S.set.keys.includes(k.i)).sort((a, b) => n[a.i] - n[b.i]).slice(0, 3), top = [...mine()].filter(s => s.pl).sort((a, b) => b.pl - a.pl).slice(0, 5), dn = new Set(week.map(x => new Date(x[0]).toDateString())).size, V = learning().slice(0, 8), seen = ALL.filter(x => sk(x.k).l);
  $('v-nap').innerHTML = `<div class="kart"><h3>${P.n}. stopnja: ${STAGES[P.n - 1][0]}</h3><p>${know.length ? `Znaš ${know.length} ${plural(know.length, 'pesem', 'pesmi', 'pesmi', 'pesmi')}: ${know.slice(0, 6).map(s => esc(s.t)).join(', ')}${know.length > 6 ? ' …' : '.'}` : 'Ko pri kakšni pesmi prideš čez prve štiri korake, šteje, da jo znaš.'}</p><div class="row"><button class="b" id="n-pot">Današnja vaja</button></div></div>${days()}${V.length ? `<div class="sek"><h2>Vadnice</h2>${V.map(s => `<button class="vz" data-ucis="${esc(s.id)}"><b>${esc(s.t)}</b><span class="m">${esc(where(s))}</span></button>`).join('')}</div>` : ''}
   <div class="sek"><h2>Tehnike</h2>${seen.length ? '' : '<p class="m">Nobene še nisi vadil. Ocena po vaji pokaže, kako trdna je.</p>'}${Object.entries(GROUPS).map(([g, [name, X]]) => `<h3 class="podn">${name}</h3><div class="tehnike">${X.map(x => { const l = sk(g + ':' + x.id).l; return `<button data-tt="${g}:${x.id}" aria-label="${x.n}: ${LEVEL[l]}" class="${x.lv > P.n && !l ? 'dalec' : ''}"><span>${x.n}</span>${nivo(l)}</button>`; }).join('')}</div>`).join('')}</div>
   <div class="sek"><h2>Tonalitete</h2>${L.length ? `<svg class="krog" viewBox="-152 -152 304 304" role="img" aria-label="Kolikokrat si igral v posamezni tonaliteti">${R(100, 150, false)}${R(56, 98, true)}<text y="-7" fill="#f1eee6" style="font-size:26px">${L.length}</text><text y="15" fill="#aaa79f" style="font:500 11px Kolo">${plural(L.length, 'igranje', 'igranji', 'igranja', 'igranj')}</text></svg>
    <p class="m" style="text-align:center;margin-top:10px">Kvintni krog: zunaj dur, znotraj njegov vzporedni mol.</p>
    <div class="kart"><p>Zadnjih 7 dni: ${week.length} ${plural(week.length, 'igranje', 'igranji', 'igranja', 'igranj')} v ${dn} ${plural(dn, 'dnevu', 'dneh', 'dneh', 'dneh')}.</p><p>Najmanj igraš: ${few.map(k => k.full).join(', ')}.</p><div class="row"><button class="b" id="n-few">Zavrti v ${few[0].full}u</button></div></div>
    ${top.length ? `<h3 class="podn">Največkrat odigrane</h3>${top.map(s => `<button class="vz" data-go="pesem" data-id="${esc(s.id)}"><b>${esc(s.t)}</b><span class="m">${s.pl}×</span></button>`).join('')}` : ''}`
    : '<p class="m">Zavrti kolo in zaigraj. Šteje vsak izid, pri katerem ostaneš vsaj 25 sekund. Tu boš videl, katere tonalitete igraš in katerim se izogibaš.</p><div class="row"><button class="b w" data-go="kolo">Na kolo</button></div>'}</div>`;
  $('n-few')?.addEventListener('click', () => { setKey(few[0].i); go('kolo'); }); $('n-pot').onclick = () => { tab = 'pot'; draw(); $('vaja').scrollTop = 0; };
  $('v-nap').onclick = e => { const u = e.target.closest('[data-ucis]'); if (u) return go('uci', { id: u.dataset.ucis }); const b = e.target.closest('[data-tt]'); if (!b) return; const [g, id] = b.dataset.tt.split(':'); go('vaja', { [g === 'l' ? 'p' : g]: id }); };
}

