// Stran pesmi: tonaliteta, posnetki, akordi in tvoje stvari
import { S, dev, song, mine, vids, piano, put, putOn, remove, restore, hideVid, addVids, cats, CATS, esc, yid, onChange, sets, ease, like, markAs } from './store.js';
import { KEYS, ORDER, shift } from './theory.js';
import { $, ic, press, page, go, home, hook, sheet, shut, toast, docked, time } from './ui.js';
import { setKey, setSong, onLand } from './home.js';
import { Tube } from './player.js';
import { findFor, findOriginal, link } from './finder.js';
import { canSearch, info, signIn, prepare } from './tube.js';
import { listen } from './brain.js';
import { pattern } from './patterns.js';
import { renderChords, stopChords } from './chords.js';
import { recorder, hushRec } from './recorder.js';
import { pickSet } from './sets.js';
import { learn } from './ladder.js';
import { where, transcribe } from './learn.js';
import { sheets, lookup } from './sheets.js';
import { scores } from './scores.js';

let view = null, tab = 'posn', busy = '', note = '', shown = '', notes = -1; const fresh_ = () => scores().then(L => { const n = L.filter(x => x.mat).length; if (n !== notes) { notes = n; if (current() && visible()) draw(); } }).catch(() => {});
export const current = () => song(view);
export const KOPT = ORDER.map(k => `<option value="${k.i}">${k.full}</option>`).join('');
const tube = new Tube(Object.assign(document.createElement('div'), { className: 'tv' }), {
  start: () => controls(), state: () => controls(), fail: m => say(m),
  error: () => { say('Tega posnetka tukaj ni mogoče predvajati. Odpri ga v YouTubu.'); controls(); },
});
const fresh = v => { const s = current(); if (v?.n && s) put(s.id, { v: (s.v || []).map(x => (x.i === v.i ? { ...x, n: 0 } : x)) }); };

export function initSong() {
  const P = $('p-posn'); P.innerHTML = '<div id="p-tv"></div><div class="vkup" id="p-ctl" hidden></div><div id="p-ear"></div><div id="p-vl"></div><p class="m" id="p-s" role="status" style="margin-top:12px"></p><div class="row"><button class="b w" id="p-find">Poišči izvedbe</button><button class="b" id="p-add">Prilepi povezavo</button><a class="b" id="p-ytl" target="_blank" rel="noopener">YouTube</a></div>';
  $('p-tv').style.marginTop = '16px'; $('p-tv').append(tube.host);
  hook('pesem', { enter(a) { const o = typeof a === 'object' ? a : { id: a }; if (o?.tab) show(o.tab); open(o?.id || view || S.dev.cs); if (o?.play) listenTo(o.play === 'o'); else if (o?.band) { if (!$('p-akordi').querySelector('.takt.on')) $('p-akordi').querySelector('[data-a=play]')?.click(); } else if (o?.rec) $('m-r')?.scrollIntoView({ block: 'center' }); }, leave() { if (!docked()) quiet(); } });
  hook('kolo', { leave(to) { if (to !== 'pesmi' && to !== 'pesem') quiet(); } }); hook('pesmi', { leave(to) { if (to !== 'kolo' && to !== 'pesem') quiet(); } });
  onLand(() => { if (S.dev.cs && S.dev.cs !== view && page() === 'kolo') open(S.dev.cs, true); else draw(); });
  let t = 0; onChange(() => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { if (!visible()) return; if (!current() && song(S.dev.cs)) open(S.dev.cs, true); else draw(); }); });
  $('p-tabs').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { show(b.dataset.p); draw(true); } };
  $('p-fav').onclick = () => { if (current().fav) return put(view, { fav: 0 }); const was = current().on, id = view; like(id); toast('Med Všečkanimi.' + (was ? '' : ' Tudi na kolesu.'), () => { put(id, { fav: 0 }); if (!was) putOn(id, 0); }); }; $('p-izb').onclick = () => pickSet([view], () => draw(true));
  $('p-on').onclick = () => { const s = current(), on = !s.on; putOn(view, on ? 1 : 0); toast(on ? 'Na kolesu.' : 'Umaknjeno s kolesa. V zbirki ostane.', () => putOn(s.id, on ? 0 : 1)); };
  $('p-edit').onclick = edit; $('p-nau').onclick = () => go('uci', { id: view }); fresh_(); document.addEventListener('stran', fresh_);
  $('p-keys').onchange = e => { if (e.target.id === 'p-sel') setKey(+e.target.value); };
  $('p-keys').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) setKey(+b.dataset.k); else edit(); };
  $('p-doubt').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ok) { put(view, { k: +b.dataset.ok, ks: 'm', k2: null }); toast('Original potrjen: ' + KEYS[+b.dataset.ok].full); } else edit(); };
  P.onclick = clicks; $('p-find').onclick = find; $('p-add').onclick = paste;
  open(S.dev.cs, true);
}
export function show(t) { tab = t; if (tab !== 'akordi') stopChords(); }
// Zaigraj izvirnik ali najboljšo klavirsko izvedbo te pesmi
export function listenTo(orig) { show('posn'); draw(true); const L = vids(current()), v = L.find(x => !!x.o === !!orig) || L[0]; if (v && tube.id !== v.i) clicks({ target: $('p-vl').querySelector(`[data-play="${v.i}"]`) }); else if (v) tube.resume(); }
const visible = () => page() === 'pesem' || docked();
export function open(id, soft) {
  const s = song(id); $('pesem').classList.toggle('prazna', !s); if (!s) { quiet(true); view = null; return; }
  if (id !== view) { quiet(true); view = id; note = ''; busy = ''; shown = ''; $('p-ear').innerHTML = ''; }
  if (!soft && s.on && S.dev.cs !== id) setSong(id);
  draw(true); if (visible()) auto(s);
}
function quiet(full) { if (full) tube.close(); else tube.pause(); stopChords(); hushRec(); controls(); if (full) shown = ''; }
const say = (m, b = '') => { note = m; busy = b; const E = $('p-s'); if (E) E.textContent = m; $('p-find').disabled = !!b; };

function draw(full) {
  const s = current(); if (!s || (!visible() && !full)) return;
  const k = S.dev.ck, o = s.k;
  $('p-t').textContent = s.t; $('p-b').textContent = s.b || ''; press($('p-fav'), s.fav); press($('p-izb'), sets().some(z => z.s.includes(s.id))); press($('p-on'), s.on); $('p-on').setAttribute('aria-label', s.on ? 'Je na kolesu, umakni' : 'Daj na kolo');
  $('p-keys').innerHTML = `<label class="tipka i1"><span>Igraj v</span><b>${KEYS[k].full}</b><small>${o >= 0 ? shift(o, k) : 'izberi ali zavrti kolo'}</small>${ic('dol')}<select id="p-sel" aria-label="Igraj v tonaliteti">${KOPT}</select></label>`
    + (o >= 0 ? `<button class="tipka" data-k="${o}" aria-label="Original ${KEYS[o].full}, igraj v njem"><span>Original</span><b>${KEYS[o].full}</b><small>${o === k ? 'v njem igraš' : 'dotakni se za original'}</small></button>` : '<button class="tipka"><span>Original</span><b>Ni znan</b><small>dotakni se in ga vpiši</small></button>');
  $('p-sel').value = k;
  const D = $('p-doubt'); D.innerHTML = s.k2 != null && s.k2 >= 0 && s.k2 !== o && s.ks !== 'm' ? `<p class="m">${s.kg ? `Iz posnetka je zaznan ${KEYS[o].full}, Gemini pravi ${KEYS[s.k2].full}. Kateri drži?` : 'Zaznava iz posnetka ni enotna. Kateri drži?'}</p><div class="row"><button class="b" data-ok="${o}">${KEYS[o].full}</button><button class="b" data-ok="${s.k2}">${KEYS[s.k2].full}</button></div>`
    : o >= 0 && (s.ks === 'z' || s.ks === 'g') ? `<div class="row"><span class="m grow">${s.ks === 'z' ? 'Original je zaznan samodejno, preveri po posluhu.' : 'Original je povedal Gemini, preveri po posluhu.'}</span><button class="b" data-ok="${o}">Drži</button><button class="b" data-fix>Popravi</button></div>`
      : s.ks === 't' ? '<p class="m">Običajna tonaliteta, enega samega originala ni.</p>' : '';
  if (s.my != null && s.my >= 0 && s.my !== k) D.innerHTML += `<div class="row"><span class="m grow">Poješ v ${KEYS[s.my].full}u.</span><button class="b" data-sing>Igraj v njem</button></div>`;
  D.querySelector('[data-sing]')?.addEventListener('click', e => { e.stopPropagation(); setKey(s.my); });
  $('p-nau').innerHTML = `${ic('vaja')}<span>Nauči se<small>${esc(where(s) || 'iz akordov ali posnetka')}</small></span>${ic('desno')}`;
  for (const b of $('p-tabs').children) b.setAttribute('aria-selected', b.dataset.p === tab);
  for (const x of ['posn', 'akordi', 'uci', 'moje']) $('p-' + x).hidden = tab !== x;
  if (tab === 'posn') videos(s); else if (tab === 'akordi') renderChords($('p-akordi'), s, k); else if (tab === 'uci') learn($('p-uci'), s, full); else own(s, full);
}

// ---------- Posnetki ----------
function videos(s) {
  const L = vids(s), key = s.id + L.map(v => v.i + (v.n || '')).join() + s.best + tube.id; $('p-ytl').href = link(s); $('p-s').textContent = note; $('p-find').disabled = !!busy;
  if (!tube.p) { const v = L[0]; tube.host.hidden = !v; if (v && tube.host.dataset.i !== v.i) { tube.host.dataset.i = v.i; tube.host.innerHTML = `<img src="https://i.ytimg.com/vi/${v.i}/hqdefault.jpg" alt=""><button class="go" data-play="${v.i}" aria-label="Predvajaj ${esc(v.t)}">${ic('igraj')}</button>`; } if (!v) tube.host.dataset.i = ''; }
  if (key === shown) return; shown = key;
  $('p-vl').innerHTML = L.map(v => `<div class="li vi"><button class="t ${tube.id === v.i ? 'on' : ''}" data-play="${v.i}"><img src="https://i.ytimg.com/vi/${v.i}/mqdefault.jpg" alt="" loading="lazy" width="116" height="65"><span><b>${esc(v.t || 'YouTube posnetek')}</b><span class="m">${v.n ? '<span class="nw">Novo.</span> ' : ''}${v.o ? 'Izvirnik. ' : ''}${esc(v.c)}${v.d ? ', ' + time(v.d) : ''}</span></span></button><button class="ic st" data-best="${v.i}" aria-pressed="${v.i === s.best}" aria-label="Najboljša izvedba">${ic('zvezda')}</button><button class="ic" data-hide="${v.i}" aria-label="Odstrani posnetek">${ic('x')}</button></div>`).join('') || '<p class="m" style="margin-top:14px">Za to pesem še ni posnetka.</p>';
  controls();
}
function clicks(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, s = current(); if (!s) return;
  if (d.play) { const v = vids(s).find(x => x.i === d.play), l = s.lp?.[d.play]; note = ''; tube.host.hidden = false; tube.host.dataset.i = ''; tube.play(d.play, { loop: l ? [l[0], l[1]] : null, speed: l?.[2] || 1 }); mark = null; shown = ''; stopChords(); fresh(v); draw(); if (!docked()) tube.host.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); ear(v); }
  else if (d.best) put(s.id, { best: s.best === d.best ? '' : d.best });
  else if (d.hide) { const un = hideVid(s.id, d.hide); if (tube.id === d.hide) tube.close(); shown = ''; draw(); toast('Posnetek odstranjen.', () => { un(); shown = ''; draw(); }); }
  else if (d.c) control(d.c);
  else if (d.ear) hear(); else if (d.vaja) go('vaja', { p: d.vaja }); else if (d.note) papers(d.note); else if (d.vad) go('uci', { id: s.id, v: 'vid', video: d.vad }); else if ('dat' in d) transcribe();
}
// Zanka in hitrost: prvi dotik označi začetek, drugi konec, tretji jo izklopi
let mark = null;
function controls() {
  const C = $('p-ctl'); if (!C) return; C.hidden = !tube.id || !tube.ready; if (C.hidden) return;
  const on = tube.a != null && tube.b != null;
  C.innerHTML = `<button data-c="back">5 s nazaj</button><button data-c="loop" aria-pressed="${on || mark != null}">${on ? time(tube.a) + '–' + time(tube.b) : mark != null ? 'Konec zanke' : 'Zanka'}</button><button data-c="speed" aria-pressed="${tube.speed !== 1}">Hitrost ${String(tube.speed).replace('.', ',')}×</button><button data-c="fwd">5 s naprej</button>`;
}
function control(c) {
  const s = current(), keep = () => { const lp = { ...s.lp }; if (tube.a != null || tube.speed !== 1) lp[tube.id] = [tube.a, tube.b, tube.speed]; else delete lp[tube.id]; put(s.id, { lp }, true); };
  if (c === 'back') tube.skip(-5); else if (c === 'fwd') tube.skip(5);
  else if (c === 'speed') { const R = [1, 0.75, 0.5]; tube.rate(R[(R.indexOf(tube.speed) + 1) % 3]); keep(); }
  else if (tube.a != null) { tube.loop(null, null); mark = null; keep(); }
  else if (mark == null) mark = tube.time();
  else { const e = tube.time(); if (Math.abs(e - mark) < 1) { toast('Zanka mora trajati vsaj sekundo.'); return; } tube.loop(Math.min(mark, e), Math.max(mark, e)); mark = null; keep(); }
  controls();
}
// Gemini posluša izvedbo
function ear(v) {
  const s = current(), a = s.ear?.[v.i], N = `<button class="b" data-vad="${v.i}">${ic('vaja')}Nauči se po tej izvedbi</button><button class="b" data-note="${v.i}">${ic('nota')}Note te izvedbe</button>`; if (v.o) { $('p-ear').innerHTML = ''; return; }
  $('p-ear').innerHTML = a ? `<div class="kart"><h3>${esc(a.style ? a.style[0].toUpperCase() + a.style.slice(1) : 'Leva roka')}</h3><p>${esc(a.left)}</p>${a.right ? `<p class="m">${esc(a.right)}</p>` : ''}${a.try ? `<p>${esc(a.try)}</p>` : ''}<div class="row">${a.p ? `<button class="b k" data-vaja="${a.p}">Vadi: ${esc(pattern(a.p).n)}</button>` : ''}<span class="m">Opisal Gemini, preveri z ušesi.</span></div></div><div class="row">${N}</div><div id="p-sh"></div>` : `<div class="row">${N}<button class="b" data-ear="1">${ic('val')}Kaj dela leva roka?</button></div><div id="p-sh"></div>`;
}
async function hear() {
  const s = current(), v = vids(s).find(x => x.i === tube.id); if (!v) return; const E = $('p-ear'), B = E.querySelector('button'); B.disabled = true; B.lastChild.textContent = 'Gemini posluša …';
  try { const a = await listen(v, s); put(s.id, { ear: { ...song(s.id).ear, [v.i]: a } }, true); if (view === s.id && tube.id === v.i) ear(v); } catch (e) { if (view === s.id) { say(e.message); ear(v); } }
}
// Točne note te izvedbe: najprej tiste, ki jih je objavil pianist; iz datoteke pa jih napiše aplikacija
async function papers(i) {
  const s = current(), v = vids(s).find(x => x.i === i), can = canSearch(); let L = [], why = can ? '' : 'Ko je YouTube povezan, pogledam v opis posnetka.'; $('p-sh').innerHTML = '<p class="m" role="status" style="margin-top:12px">Gledam v opis posnetka …</p>';
  if (can) try { L = await sheets(i); why = L.length ? '' : 'V opisu tega posnetka ni povezave do not.'; } catch (e) { why = e.message; } const E = $('p-sh'); if (!E || view !== s.id) return;
  E.innerHTML = `<div class="kart"><h3>${L.length ? 'Note, ki jih je objavil pianist' : 'Note te izvedbe'}</h3>${why ? `<p class="m">${esc(why)}</p>` : ''}<div class="row">${L.map(x => `<a class="b w" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${ic('ven')}${esc(x.h)}</a>`).join('')}<a class="b" href="${esc(lookup(v, s))}" target="_blank" rel="noopener noreferrer">Poišči na spletu</a></div><p class="m" style="margin-top:12px">Zvoka z YouTuba aplikacija ne sme jemati. Če imaš izvedbo kot zvočno datoteko, pa napiše note sama, ton za tonom.</p><div class="row"><button class="b" data-dat>Izberi datoteko</button></div></div>`;
}
async function find() {
  const s = current(), ask = () => connect('Potem aplikacija sama najde najboljše klavirske izvedbe te pesmi.', find); if (!canSearch()) return ask(); say('Iščem najboljše izvedbe …', 'find'); shown = '';
  try { const n = await findFor(s.id, { ai: true, fresh: true }), o = await findOriginal(s.id).catch(() => 0); if (view === s.id) say(n || o ? `Novih posnetkov: ${n + o}. Najboljšega označi z zvezdico.` : 'Boljših od teh nisem našel.'); } catch (e) { if (view === s.id) { say(e.code === 'link' ? '' : e.message); if (e.code === 'link') ask(); } }
  if (view === s.id) { shown = ''; draw(); }
}
// Ko odpreš pesem brez posnetkov, jih poišče sama
async function auto(s) {
  if (!s.on || busy || !canSearch() || !navigator.onLine) return; const week = Date.now() - 6048e5;
  if (!piano(s).length && !((s.at || 0) > week)) { say('Iščem izvedbe …', 'auto'); try { await findFor(s.id, { ai: true }); } catch {} if (view === s.id) say(''); }
  if (!vids(song(s.id)).some(v => v.o) && !((s.ot || 0) > week * 1)) { try { await findOriginal(s.id); } catch {} }
  if (view === s.id) { shown = ''; draw(); }
}
export function connect(why, then) { sheet('Poveži YouTube', `<p>${esc(why)}</p><p class="m" style="margin-top:8px">Prijaviš se s svojim Google računom, enkrat na uro uporabe.</p><div class="row"><button class="b w" data-yt>Poveži YouTube</button><button class="b" data-go="nastavitve" data-id="yt">Raje brez prijave</button></div><p class="m" id="cn-s" role="status" style="margin-top:10px"></p>`, { async click(b) { if (!b?.dataset || !('yt' in b.dataset)) return; try { await signIn(); shut(); toast('YouTube je povezan.'); then?.(); } catch (e) { const E = $('cn-s'); if (E) E.textContent = e.message; } } }); prepare().catch(() => {}); }
function paste() {
  const s = current(); sheet('Dodaj posnetek', '<label>YouTube povezava<input class="f" id="pa-u" inputmode="url" placeholder="https://youtu.be/…"></label><div class="row"><button class="b w" data-ok>Dodaj</button></div><p class="m" id="pa-s" role="status" style="margin-top:10px"></p>', { async click(b) {
    if (!b?.dataset || !('ok' in b.dataset)) return; const i = yid($('pa-u').value); if (!i) { $('pa-s').textContent = 'To ni povezava do YouTube posnetka.'; return; }
    b.disabled = true; const v = await info(i); if (v === null) { $('pa-s').textContent = 'Tega posnetka ni ali je zaseben.'; b.disabled = false; return; }
    put(s.id, { hid: (s.hid || []).filter(x => x !== i) }); addVids(s.id, [v || { i, t: 'Moj posnetek', c: '' }]); put(s.id, { best: i }); shut(); shown = ''; draw(); toast('Dodano na prvo mesto.');
  } }); setTimeout(() => $('pa-u')?.focus(), 60);
}

// ---------- Moje ----------
let ownKey = '';
function own(s, full) {
  const key = s.id + s.st + s.my + s.c; if (!full && key === ownKey) return; ownKey = key;
  const E = $('p-moje'); E.innerHTML = `<div class="sek"><h2>Kako ti gre</h2><div class="vkup" style="grid-template-columns:1fr 1fr"><button data-st="u" aria-pressed="${s.st === 'u'}">Učim se</button><button data-st="z" aria-pressed="${s.st === 'z'}">Znam</button></div></div>
   <div class="sek"><label>Poješ v<select class="f" id="m-my"><option value="-1">Ni nastavljeno</option>${KOPT}</select></label></div>
   <div class="sek"><label>Opombe<textarea class="f" id="m-n" rows="3" placeholder="Uvod, ideja za levo roko, konec …"></textarea></label></div>
   <div class="sek"><h2>Moji posnetki</h2><div id="m-r"></div></div>
   <div class="row" style="margin-top:30px"><button class="b bad" id="m-x">Odstrani pesem</button></div>`;
  $('m-my').value = s.my ?? -1; $('m-n').value = s.note || '';
  $('m-my').onchange = e => put(s.id, { my: +e.target.value }); $('m-n').onchange = e => put(s.id, { note: e.target.value }, true); $('m-n').oninput = e => { clearTimeout(own.t); own.t = setTimeout(() => put(s.id, { note: e.target.value }, true), 500); };
  E.querySelector('.vkup').onclick = e => { const b = e.target.closest('[data-st]'); if (b) markAs(s.id, song(s.id).st === b.dataset.st ? '' : b.dataset.st); };
  $('m-x').onclick = () => drop(s.id); recorder($('m-r'), s.id);
}
export const WHY = [['s', 'Pesem mi ni všeč', 'Take in podobnih ne predlaga več'], ['k', 'Ni dobra za klavir', 'Takih, ki na klavirju ne delujejo, ne predlaga'], ['p', 'Jo že predobro znam', 'Podobne so še vedno v redu']];
export function drop(id, then) {
  const s = song(id); sheet('Odstrani pesem', `<p class="m">${esc(s.t)}. Kadarkoli jo lahko vrneš v Nastavitvah.</p><div class="why" style="margin-top:14px">${WHY.map(([w, t, m]) => `<button class="b" data-why="${w}"><span>${t}<span class="m">${m}</span></span></button>`).join('')}</div>`, { click(b) {
    if (!b?.dataset.why) return; const un = remove(id, b.dataset.why); shut(); if (view === id) { quiet(true); view = null; if (page() === 'pesem') home(); else if (S.dev.cs) open(S.dev.cs, true); } then?.(); toast('Odstranjeno: ' + s.t, () => { un(); });
  } });
}
function edit() {
  const s = current(); if (!s) return; const C = [...new Set([...CATS, ...cats().map(c => c[0]), 'Moje'])];
  sheet('Uredi pesem', `<form id="e-f" style="display:grid;gap:14px;margin-top:8px"><label>Naslov<input class="f" id="e-t" required value="${esc(s.t)}"></label><label>Izvajalec<input class="f" id="e-b" value="${esc(s.b)}"></label><label>Original<select class="f" id="e-k"><option value="-1">Ni znan</option>${KOPT}</select></label><label>Težavnost<select class="f" id="e-e">${['1, lahka', '2', '3, srednja', '4', '5, virtuozna'].map((t, i) => `<option value="${i + 1}">${t}</option>`).join('')}</select></label><label>Zbirka<input class="f" id="e-c" list="e-l" value="${esc(s.c)}"><datalist id="e-l">${C.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label><div class="row sb" style="margin-top:4px"><button class="b w">Shrani</button><button class="b bad" type="button" data-x>Odstrani pesem</button></div></form>`, { click(b) { if (b?.dataset && 'x' in b.dataset) drop(s.id); } });
  $('e-k').value = s.k; $('e-e').value = ease(s); $('e-f').onsubmit = e => { e.preventDefault(); const k = +$('e-k').value, o = { t: $('e-t').value.trim() || s.t, b: $('e-b').value.trim(), c: $('e-c').value.trim() || 'Moje' }; if (+$('e-e').value !== ease(s)) o.e = +$('e-e').value; if (k !== s.k) Object.assign(o, { k, ks: k < 0 ? '' : 'm', k2: null }); put(s.id, o); shut(); toast('Shranjeno.'); };
}
