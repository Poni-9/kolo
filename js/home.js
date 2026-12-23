// Prva stran: dve kolesi, izid in to, kaj je na njiju
import { S, dev, setup, song, mine, wheel, cats, esc, mix, pick, fits, onChange, putOn, songs, flush, dirty, put, sets, setOf, easy } from './store.js';
import { KEYS, ORDER, color, shift, voicing, mod } from './theory.js';
import { Wheel, songLook, keyLook } from './wheel.js';
import { taskNow, taskText } from './skills.js';
import { unlock, tick, ticks, chord, piano } from './sound.js';
import { $, ic, press, page, go, sheet, toast, hook, solo, shape, is, docked, plural, alone } from './ui.js';

const seen = new Set(); export const onLand = f => seen.add(f); // stran pesmi se osveži ob izidu
const keys = () => { const L = ORDER.filter(k => !S.set.keys || S.set.keys.includes(k.i)); return L.length ? L : ORDER; };
const idle = () => !W1.spinning && !W2.spinning;
let max = 32, sigA = '', sigB = '', last = null;

const W1 = new Wheel($('w1'), { tip: $('pl'), hub: 0.2, look: songLook, onStart: start, onSpin: v => spinSong(v), onPick: i => landSong(W1.items[i].id), onTap: () => go('pesem', S.dev.cs), onTick: v => tick(v), onTicks: (L, t) => ticks(L, t) });
const W2 = new Wheel($('w2'), { tip: $('pr'), side: 1, hub: 0.4, look: keyLook(i => color(i)), onStart: start, onSpin: v => spinKey(v), onPick: i => landKey(W2.items[i].i, true), onTap: () => play(), onTick: v => tick(v, 0.76), onTicks: (L, t) => ticks(L, t, 0.76) });

function start() { unlock(); alone('kolo'); if (S.set.chord && S.set.snd) setTimeout(() => piano().catch(() => {}), 500); settle(); autoReset(); $('stage').classList.remove('zmaga'); }
// Vreča: nič se ne ponovi, dokler ni bilo vse na vrsti
function draw(P, bagName, id, now) {
  let bag = S.dev[bagName].filter(x => P.some(p => id(p) === x)), C = S.set.norep ? P.filter(p => !bag.includes(id(p))) : P;
  if (!C.length) { bag = []; C = P; }
  if (C.length > 1) C = C.filter(p => id(p) !== now);
  const x = pick(C); return [x, [...bag, id(x)]];
}
export function spinSong(v, alone) {
  const P = wheel(); if (!P.length) return;
  const [s, bag] = draw(P, 'bag', x => x.id, S.dev.cs); let i = W1.items.findIndex(x => x.id === s.id), swap = null;
  if (P.length > max || i < 0) { const L = mix(P.filter(x => x.id !== s.id)).slice(0, W1.items.length - 1); i = Math.floor(Math.random() * (L.length + 1)); L.splice(i, 0, s); swap = () => { W1.items = L; W1.fit = new Map(); W1.draw(); rare(L); }; }
  $('izid').classList.add('vrti');
  W1.spin(i, v, () => { dev({ bag }); landSong(s.id); }, swap);
  if (S.set.both && !alone && !W2.spinning) spinKey(-v * (0.85 + Math.random() * 0.3), true);
}
export function spinKey(v, alone) {
  const L = W2.items, [k, bag] = draw(L, 'kbag', x => x.i, S.dev.ck); $('izid').classList.add('vrti');
  W2.spin(L.indexOf(k), v, () => {
    const full = S.set.norep && bag.length === L.length && L.length > 5; dev({ kbag: bag }); landKey(k.i);
    if (full) setTimeout(() => toast(`Vseh ${L.length} tonalitet je bilo na vrsti. Krog je sklenjen.`), 900);
  });
}
function landSong(id) { dev({ cs: id, tk: null }); landed(); }
function landKey(k, manual) { setKey(k, true); landed(); $('stage').classList.remove('zmaga'); $('stage').offsetWidth; $('stage').classList.add('zmaga'); if (S.set.chord && S.set.snd) play(); }
const play = () => { const K = KEYS[S.dev.ck], v = voicing({ r: K.pc, q: K.mol ? 'm' : '', b: -1 }, 60, 3); chord([36 + K.pc, ...v], { roll: 0.05, dur: 1.9, vel: 0.5 }); };
function landed() { result(); if (idle()) { $('izid').classList.remove('vrti'); last = { t: Date.now(), s: S.dev.cs, k: S.dev.ck }; clearTimeout(landed.t); landed.t = setTimeout(settle, 25e3); } for (const f of seen) f(); autoReset(); }
// V dnevnik gre samo, kar si res igral: izid, ki je zdržal vsaj 25 sekund
function settle() { if (last && Date.now() - last.t > 24e3 && last.s) { S.log = [...S.log, [last.t, last.s, last.k]].slice(-1000); put(last.s, { pl: (S.s[last.s]?.pl || 0) + 1 }, true); } last = null; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { settle(); flush(); } });

export function setKey(k, fromWheel) {
  dev({ ck: +k }); document.documentElement.style.setProperty('--k', color(+k));
  if (!fromWheel) { build(); const i = W2.items.findIndex(x => x.i === +k); if (i >= 0 && W2.at !== i) W2.glide(i); landed(); }
}
export function setSong(id) { if (!song(id)?.on) return; dev({ cs: id }); build(true); landed(); }

function result() {
  const s = song(S.dev.cs), k = S.dev.ck, o = s ? s.k : -1; $('iz-t').textContent = s ? s.t : ''; $('iz-t').className = s?.t.length > 22 ? 'dolg' : ''; $('iz-k').textContent = KEYS[k].full;
  $('iz-o').textContent = (s ? (o >= 0 ? `original ${KEYS[o].full}${o === k ? ', enako' : ', ' + shift(o, k)}` : 'original še ni znan') : '');
  $('iz-n').textContent = S.set.task && s ? taskText(taskNow(s)) : '';
  $('izid').disabled = !s; if (idle()) $('glas').textContent = s ? `${s.t}, ${KEYS[k].full}` : KEYS[k].full;
}

// ---------- Kaj je na kolesih ----------
export function build(force) {
  const P = wheel(), L = keys(), a = P.map(s => s.id + s.t).join() + max, b = L.map(k => k.i).join();
  $('prazno').hidden = P.length > 0; $('izid').hidden = !P.length; $('w1').hidden = false; if (build.n !== !P.length) { build.n = !P.length; layout(); }
  if ((a !== sigA || force) && W1.mode === 'rest') {
    sigA = a; if (P.length && !P.some(s => s.id === S.dev.cs)) dev({ cs: pick(P).id });
    // Vrstni red je premešan, a stalen, da se kolo ob dodajanju ne prestavi celo
    let N = [...P].sort((x, y) => hash(x.id) - hash(y.id)); const cur = N.find(s => s.id === S.dev.cs);
    if (N.length > max) { N = N.filter(s => s !== cur).slice(0, max - 1); N.splice(Math.floor(max / 2), 0, cur); }
    W1.set(N, Math.max(0, N.indexOf(cur))); rare(N);
  }
  if (b !== sigB && W2.mode === 'rest') { sigB = b; if (!L.some(k => k.i === S.dev.ck)) { const now = S.dev.ck; dev({ ck: L[0].i }); if (now !== L[0].i) document.documentElement.style.setProperty('--k', color(L[0].i)); } W2.set(L, L.findIndex(k => k.i === S.dev.ck)); }
  const f = S.set.f, M = mine().length, on = f.length && P.every(s => fits(s, f)) ? (f.length === 1 ? name(f[0]) : f.length + ' izbori') : 'Vse moje';
  $('izbor').innerHTML = `<b>${esc(on)}</b><small>${P.length || ''}</small>${ic('dol')}`; $('izbor').setAttribute('aria-label', `Na kolesu: ${on}, ${P.length}. Spremeni`); $('izbor').hidden = !M;
  result(); empty();
}
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
const name = t => ({ lah: 'Lahki bengerji', st: 'Zame igralne', u: 'Učim se', z: 'Znam', fav: 'Všečkane' })[t] || (t[0] === 'i' ? setOf(t.slice(2))?.n : t.slice(2)) || '';
function empty() { if ($('prazno').hidden || $('zacni').childElementCount) return; $('zacni').innerHTML = [['Lahki bengerji', songs().filter(easy).length], ...cats().filter(c => c[1] > 5).slice(0, 4)].map(([c, n]) => `<button class="b" data-start="${esc(c)}">${esc(c)} (${n})</button>`).join('') + '<button class="b w" data-go="pesmi">Izberi sam</button>'; }
$('zacni').onclick = e => { const c = e.target.closest('[data-start]')?.dataset.start; if (!c) return; for (const s of songs()) if (s.c === c || (c === 'Lahki bengerji' && easy(s))) putOn(s.id); };

const STEPS = [[0, 'Izklopljeno'], [1, '1 min'], [2, '2 min'], [3, '3 min'], [5, '5 min']];
const OPTS = [['both', 'Zavrti obe hkrati', 'Potegneš eno, zavrtita se obe'], ['norep', 'Brez ponavljanja', 'Vsaka pesem in tonaliteta pride na vrsto enkrat'], ['task', 'Naloga ob izidu', 'Naslednji korak pesmi, pri znanih pa vsakič druga tehnika'], ['chord', 'Zaigraj akord ob izidu', 'Takoj slišiš tonaliteto'], ['snd', 'Zvok in vibriranje', '']];
export function wheelSheet() {
  const body = () => {
    const M = mine(), f = S.set.f, n = t => M.filter(s => fits(s, [t])).length, T = ['fav', ...sets().map(z => 'i:' + z.id), 'lah', 'st', 'u', 'z', ...cats(M).map(c => 'c:' + c[0])].map(t => [t, n(t)]).filter(x => x[1]), K = S.set.keys;
    return `<h3>Pesmi</h3><div class="chips wrap"><button data-f="" aria-pressed="${!f.length}">Vse moje<small>${M.length}</small></button>${T.map(([t, n]) => `<button data-f="${esc(t)}" aria-pressed="${f.includes(t)}">${esc(name(t))}<small>${n}</small></button>`).join('')}<button data-iz>${ic('plus')}Nov izbor</button></div>
     <h3>Tonalitete</h3><div class="nk">${[...KEYS.slice(0, 12), ...KEYS.slice(12)].map(k => `<button class="${k.mol ? 'mol' : ''}" data-k="${k.i}" aria-pressed="${!K || K.includes(k.i)}" aria-label="${k.full}">${k.n}</button>`).join('')}</div>
     <div class="chips wrap"><button data-kp="all" aria-pressed="${!K}">Vse</button><button data-kp="dur">Samo dur</button><button data-kp="mol">Samo mol</button><button data-kp="easy">Do 3 predznakov</button><button data-kp="hard">4 in več</button></div>
     <h3>Samodejno vrti</h3><div class="chips wrap">${STEPS.map(([v, t]) => `<button data-auto="${v}" aria-pressed="${(S.set.auto || 0) === v}">${t}</button>`).join('')}</div>
     <div style="margin-top:18px">${OPTS.map(([k, t, m]) => `<button class="opt sw" role="switch" data-o="${k}" aria-checked="${!!S.set[k]}"><span>${t}${m ? `<span class="m">${m}</span>` : ''}</span></button>`).join('')}</div>`;
  };
  const again = () => { const y = $('sheet').scrollTop, E = $('sheet').querySelector('.bd'); E.innerHTML = body(); $('sheet').scrollTop = y; };
  sheet('Na kolesih', `<div class="bd">${body()}</div>`, { click(b) {
    if (!b) return; const d = b.dataset, sel = Object.entries(d)[0];
    if ('iz' in d) return document.dispatchEvent(new CustomEvent('izbor'));
    if ('f' in d) { const f = new Set(S.set.f); if (!d.f) f.clear(); else f.has(d.f) ? f.delete(d.f) : f.add(d.f); setup({ f: [...f] }); }
    else if (d.k) { const c = new Set(S.set.keys || KEYS.map(k => k.i)); c.has(+d.k) ? c.delete(+d.k) : c.add(+d.k); if (!c.size) return toast('Vsaj ena mora ostati.'); setup({ keys: c.size === 24 ? null : [...c] }); }
    else if (d.kp) { const L = KEYS.filter(k => d.kp === 'all' || (d.kp === 'dur' ? !k.mol : d.kp === 'mol' ? k.mol : d.kp === 'easy' ? k.acc < 4 : k.acc > 3)).map(k => k.i); setup({ keys: L.length === 24 ? null : L }); }
    else if (d.auto) { setup({ auto: +d.auto }); autoReset(); }
    else if (d.o) { setup({ [d.o]: +!S.set[d.o] }); if (d.o === 'task') { layout(); result(); } if (d.o === 'norep') dev({ bag: [], kbag: [] }); if (d.o === 'snd' || d.o === 'chord') unlock(); }
    else return;
    again(); $('sheet').querySelector(`[data-${sel[0]}="${CSS.escape(sel[1])}"]`)?.focus({ preventScroll: true });
  } });
}

// ---------- Samodejno vrtenje, ko so roke na klaviaturi ----------
let due = 0, span = 0;
function autoReset() { span = (S.set.auto || 0) * 6e4; due = span ? Date.now() + span : 0; $('cas').hidden = !span; $('cas').firstChild.style.transform = 'scaleX(1)'; }
setInterval(() => {
  if (!due) return; if (document.hidden || page() !== 'kolo' || !$('sheet').hidden || !idle() || W1.mode === 'drag' || W2.mode === 'drag') { due = Math.max(due, Date.now() + 4000); return; }
  const left = due - Date.now(); $('cas').firstChild.style.transform = `scaleX(${Math.max(0, left / span)})`;
  if (left <= 0) { due = 0; spinSong(1 + Math.random() * 0.8, true); spinKey(-(0.9 + Math.random() * 0.8), true); }
}, 500);

// ---------- Postavitev: kolesi se srečata pri kazalcu ----------
export function layout() {
  const A = $('stage'), W = A.clientWidth, H = A.clientHeight; if (!W || !H) return;
  const low = is('low'), side = low ? 236 : 0, soloed = document.body.classList.contains('solo');
  // Prostor za izid je vedno enak, tudi za dolg naslov, zato se kolesi med pesmimi ne premikata
  const px = (id, k) => parseFloat(getComputedStyle($(id))[k]) || 0, T = $('iz-t'), was = T.className; T.className = 'dolg';
  const text = px('iz-t', 'lineHeight') * (W < 700 ? 2 : 1) + px('iz-t', 'marginBottom') + px('iz-k', 'lineHeight') + (S.set.task ? px('iz-n', 'lineHeight') * (W < 340 ? 2 : 1) + 4 : 0) + px('izid', 'paddingBottom') + 10; T.className = was;
  const top = low ? 8 : soloed ? 20 : 54, bot = low ? 8 : Math.max(96, wheel().length ? text : 170), h = H - top - bot, w = W - side, gap = 7, y = top + h / 2;
  let R1 = Math.max(90, Math.min(h / 2, w * 0.82, 560)), R2 = Math.min(R1 * 0.64, w * 0.6), x1, x2;
  const fit = (w - 16 - gap) / (2 * R1 + 2 * R2); if (fit > 0.86 && fit < 1) { R1 = Math.floor(R1 * fit); R2 = Math.floor(R2 * fit); } // če manjka malo, ju raje pokaže celi
  const all = 2 * R1 + 2 * R2 + gap;
  if (all <= w - 16) { x1 = (w - all) / 2 + R1; x2 = x1 + R1 + gap + R2; } else { const v = Math.min(low ? w - gap - 2 * R2 : w * 0.665, 2 * R1 + 8); x1 = v - R1; x2 = v + gap + R2; }
  const m = R1 < 210 ? 24 : 32; if (m !== max) { max = m; sigA = ''; }
  for (const [el, wh, x, R] of [[$('w1'), W1, x1, R1], [$('w2'), W2, x2, R2]]) { wh.size(Math.round(R)); el.style.left = x - Math.round(R) + 'px'; el.style.top = y - Math.round(R) + 'px'; }
  const p = Math.max(0.85, Math.min(1.7, R1 / 270)), P = $('ptr'); P.style.width = 80 * p + 'px'; P.style.height = 48 * p + 'px'; P.style.left = x1 + R1 + gap / 2 - 40 * p + 'px'; P.style.top = y - 24 * p + 'px';
  A.style.setProperty('--px', x1 + R1 + 'px'); A.style.setProperty('--py', y + 'px');
  // Posnetek v kotu je na telefonu nad izidom in pod kazalcem, da vidiš oboje
  document.body.style.setProperty('--dvig', !low && !soloed && W < 700 && bot < 170 && H - bot - 254 > y + 24 ? bot - 2 + 'px' : '12px');
}
const OZKA = '600 9px "Kolo Ozka"', FONTS = [OZKA, '700 9px "Kolo Siroka"'];
// Redki znaki (é, ü …) so v svoji datoteki, ki pride samo, kadar jih kakšen naslov rabi
function rare(L) { const t = L.map(s => s.t).join(''); if (!document.fonts.check(OZKA, t)) document.fonts.load(OZKA, t).then(F => F.length && again()).catch(() => {}); }
export async function initHome() {
  document.documentElement.style.setProperty('--k', color(S.dev.ck)); shape();
  // Pisavi prideta iz shrambe naprave, še preden steče program; samo čisto prvič kolesi raje pokaže takoj in napise zamenja, ko prispeta
  let drawn = false;
  if (!FONTS.every(f => document.fonts.check(f))) { const f = Promise.all(FONTS.map(f => document.fonts.load(f))).catch(() => {}); f.then(() => drawn && again()); await Promise.race([f, new Promise(ok => setTimeout(ok, 60))]); }
  layout(); build(true); drawn = true;
  let t = 0; new ResizeObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { layout(); build(); }); }).observe($('stage'));
  onChange(() => build()); autoReset();
  $('izid').onclick = () => { if (idle()) go('pesem', S.dev.cs); };
  $('izbor').onclick = wheelSheet; $('samo').onclick = () => solo(!document.body.classList.contains('solo'));
  $('plosca').onclick = () => { dev({ panel: S.dev.panel ? 0 : 1 }); shape(); };
  document.addEventListener('naloga', result);
  hook('kolo', { enter() { layout(); build(); autoReset(); } });
  // Pedal ali tipkovnica: preslednica in PageDown zavrtita pesem, PageUp tonaliteto
  addEventListener('keydown', e => {
    if (page() !== 'kolo' || !$('sheet').hidden || e.ctrlKey || e.metaKey || e.altKey || (e.target !== document.body && e.target.closest('button,input,select,textarea,a,.wheel') && !['PageDown', 'PageUp'].includes(e.key))) return;
    const a = [' ', 'Enter', 'PageDown', 'ArrowDown', 'ArrowRight'].includes(e.key), b = ['PageUp', 'ArrowUp', 'ArrowLeft'].includes(e.key); if (!a && !b || e.repeat) return;
    e.preventDefault(); const W = a ? W1 : W2; if (W.spinning) return; start(); a ? spinSong(1.1 + Math.random()) : spinKey(1.1 + Math.random());
  });
  for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, unlock, { passive: true });
}
function again() { layout(); for (const w of [W1, W2]) { w.fit = new Map(); if (w.mode === 'rest') { w.draw(); w.light(w.at, true); } } }
export const wheels = { W1, W2 };
