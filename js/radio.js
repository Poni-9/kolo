// Poslušaj: neprekinjene klavirske izvedbe. Všeček da pesem na kolo, "Ni zame" uči izbor.
import { S, dev, dirty, song, songs, mine, sugs, piano, vids, put, putOn, like, unlike, remove, hideVid, addVids, mix, esc, sets, inSet, ease, stage } from './store.js';
import { KEYS } from './theory.js';
import { $, ic, hook, page, toast, sheet, shut, go, time } from './ui.js';
import { Tube } from './player.js';
import { ready, moreSongs, fromPianists, findFor, news, pianists, follow, findPianist, fromVideos } from './finder.js';
import { best } from './rank.js';
import { canSearch, sync, playlist, prepare, signed, search } from './tube.js';
import { identify } from './brain.js';
import { connect, WHY } from './songpage.js';
import { papers, noted } from './papers.js';

const ST = [
  ['zame', 'Zame', null, ''], ['nove', 'Nove izvedbe', null, ''], ['lahke', 'Lahki bengerji', null, 'lahki in lepi bengerji za začetek: par akordov, spevna melodija, ki jo pozna vsak'], ['moje', 'Moje pesmi', null, ''], ['fav', 'Všečkane', null, ''],
  ['rock', 'Rock', ['Rock'], 'rock in metal himne'], ['pop', 'Pop', ['Pop'], 'veliki pop hiti vseh časov'], ['filmi', 'Filmi', ['Filmske', 'Disney'], 'filmska glasba, serije in mjuzikli'], ['jazz', 'Jazz in boogie', ['Jazz'], 'jazz standardi, swing, boogie-woogie, stride in blues'],
  ['slo', 'Slovenske', ['Slovenske'], 'slovenske pesmi, ki jih v Sloveniji zapoje vsak: popevke, narodnozabavne in slovenski rock'], ['balkan', 'Balkan', null, 'največji hiti iz nekdanje Jugoslavije, ki jih zapoje vsa miza'], ['osem', '80. leta', null, 'največji hiti osemdesetih'],
  ['vecne', 'Večne', ['Večne'], 'evergreeni, ki jih pozna vsaka generacija'], ['bozic', 'Božične', ['Božične'], 'božične pesmi z energijo'], ['klasika', 'Klasika', ['Klasika'], 'klasične teme, ki jih pozna vsak in so primerne za improvizacijo'], ['lastna', 'Po želji', null, ''],
];
const R = { q: [], i: -1, busy: false, fails: 0, wait: {}, on: false, tries: 0 };
// Postaje: stalne in tvoji izbori. own: pesmi tvojega sklopa; inside: ali pesem sodi na postajo
const stations = () => [...ST.slice(0, 5), ...sets().map(z => ['i:' + z.id, z.n, null, '']), ...ST.slice(5)];
const st = () => stations().find(x => x[0] === S.dev.st) || ST[0];
const own = x => (x[0] === 'moje' ? mine() : x[0] === 'fav' ? songs().filter(s => s.fav) : x[0].startsWith('i:') ? inSet(x[0].slice(2)) : null);
const inside = (x, s) => (x[0] === 'lahke' ? ease(s) <= stage() : x[2] ? x[2].includes(s.c) : x[0] === 'zame');
const now = () => song(R.q[R.i]?.id), clipOn = () => (S.dev.clip ? { at: 0.3, s: 32 } : null);
const say = t => { if ($('r-s')) $('r-s').textContent = t; };
const tube = new Tube(document.createElement('div'), {
  start() { R.fails = 0; clearTimeout(R.stall); say(note); note = ''; }, end: () => next(), clip: k => { const c = $('r-cut'); if (c) c.style.transform = `scaleX(${k})`; }, fail: m => say(m),
  error() { // posnetek je umaknjen ali ne dovoli vgradnje: druga izvedba, sicer naslednja pesem
    const s = now(); if (++R.fails > 7) { say('YouTube posnetkov trenutno ne predvaja. Poskusi čez nekaj časa.'); return; }
    const L = s ? piano(s) : [], k = L.findIndex(v => v.i === R.q[R.i].v); if (s && L[k + 1]) { R.q[R.i].v = L[k + 1].i; play(); } else next();
  },
});
let note = '';

// ---------- Vrsta ----------
const heardFor = 40 * 864e5;
function pool() {
  const x = st(), used = new Set(R.q.map(y => y.id)), ok = s => !used.has(s.id) && piano(s).length;
  if (x[0] === 'nove') return news().filter(y => !used.has(y.id)).map(y => ({ id: y.id, v: y.v }));
  if (own(x)) return mix(own(x).filter(ok)).map(s => ({ id: s.id }));
  const old = Date.now() - heardFor, new_ = s => !(s.h > 1 ? s.h > old : s.h), G = sugs().filter(s => new_(s) && !used.has(s.id) && !s.nov && (s.sg === tag() || inside(x, s))), L = songs().filter(s => !s.on && ok(s) && inside(x, s));
  // Kar imaš na kolesu, pove, kaj ti je blizu; ogledi povedo, kaj je benger
  const taste = {}; for (const s of mine()) taste[s.c] = (taste[s.c] || 0) + 1; const M = mine().length + 12;
  const heat = s => Math.log10((piano(s)[0]?.w || 3e4) + 1e3) * 0.75 + (taste[s.c] || 0) / M * 1.6 + (s.c === 'Klasika' || (s.c === 'Božične' && !xmas()) ? -1.5 : 0) + Math.random() * 2.4;
  const F = vary(L.filter(new_).map(s => [heat(s), s]).sort((a, b) => b[0] - a[0]).map(y => y[1])).map(s => ({ id: s.id })), A = vary(mix(G)).map(s => ({ id: s.id })), out = [];
  // Vmeša nove predloge med pesmi iz zbirke
  while (F.length || A.length) { if (A.length) out.push(A.shift()); if (F.length) out.push(F.shift()); if (F.length && !A.length) out.push(F.shift()); }
  return out;
}
// Raznolikost: ista zvrst ali isti pianist ne prideta dvakrat zapored, če se da
function vary(L) { L = [...L]; const out = [], who = s => piano(s)[0]?.c || s.id; let a = null, b = null; while (L.length) { let i = L.slice(0, 40).findIndex(s => s.c !== a?.c && s.c !== b?.c && who(s) !== (a && who(a))); if (i < 0) i = L.slice(0, 40).findIndex(s => s.c !== a?.c); if (i < 0) i = 0; const [x] = L.splice(i, 1); out.push(x); b = a; a = x; if (out.length > 60) return out.concat(L); } return out; }
const xmas = () => { const d = new Date(), m = d.getMonth(); return m === 11 || (m === 10 && d.getDate() > 20) || (m === 0 && d.getDate() < 7); };
const tag = () => (st()[0] === 'lastna' ? 'w:' + (S.dev.wish || '') : st()[0]);
const ahead = () => R.q.length - 1 - R.i;
function fill() {
  if (ahead() < 6) { const P = pool().slice(0, 14); R.q.push(...P); }
  if (ahead() < 6 || (['zame', 'lahke', 'balkan', 'osem', 'lastna'].includes(st()[0]) && sugs().filter(s => !s.h && s.sg === tag()).length < 4)) more();
}
// Dopolni zalogo: najprej nastopi pianistov (poceni), nato nove želje od Gemini
async function more() {
  const x = st(), t = tag(); if (R.busy || own(x) || x[0] === 'nove' || !navigator.onLine || R.wait[t] > Date.now() || !canSearch()) return; R.busy = true; let got = [], code = '';
  try {
    if (x[0] === 'zame' && (R.turn = !R.turn)) got = await fromPianists();
    if (!got.length && S.dev.gkey) { const wish = x[0] === 'lastna' ? S.dev.wish : x[3]; got = (await moreSongs(t, wish, 20)).map(id => ({ id })); }
    if (!got.length && x[0] === 'lastna' && !S.dev.gkey) got = await byWish(S.dev.wish);
  } catch (e) { code = e.code; if (page() === 'poslusaj') { if (e.code === 'link') show(!now()); else if (ahead() < 2) say(e.message); } }
  R.busy = false; if (!got.length && code !== 'link') R.wait[t] = Date.now() + (code === 'net' ? 3e4 : 9e5); if (tag() !== t) return fill();
  const used = new Set(R.q.map(y => y.id)); R.q.push(...got.filter(y => !used.has(y.id) && !song(y.id)?.on)); if (R.hold) { R.hold = false; next(); } else { soon(); queue(); }
}
async function byWish(q) { const L = best(await search(q + ' piano cover', 50), null, 20); return L.length ? fromVideos(L, tag()) : []; }
// Naslednjima dvema poišče izvedbo vnaprej, da ni čakanja
async function soon() { for (const x of R.q.slice(R.i + 1, R.i + 3)) if (!piano(song(x.id)).length) try { if (!(await ready(x.id))) { R.q = R.q.filter((y, j) => y !== x || j <= R.i); } } catch { break; } }

// ---------- Predvajanje ----------
async function play() {
  const x = R.q[R.i], s = now(); if (!x || !s) return; const run = (R.run = {}); show(); queue();
  if (!piano(s).length) { say('Iščem izvedbo …'); let ok = false; try { ok = await ready(s.id); } catch (e) { note = e.message; } if (R.run !== run) return; if (!ok) return next(); }
  const L = piano(song(s.id)), v = L.find(y => y.i === x.v) || L[0]; x.v = v.i; show(); queue(); say(''); $('r-tv').classList.toggle('clip', !!S.dev.clip);
  if (R.on) { tube.play(v.i, { clip: clipOn() }); clearTimeout(R.stall); R.stall = setTimeout(() => { if (R.on && tube.state < 1 && tube.time() < 0.3) say('Dotakni se posnetka, da se začne.'); }, 7000); } // med oglasom čas teče, takrat ni treba storiti ničesar
  put(s.id, { h: Date.now(), ...(v.n ? { v: (song(s.id).v || []).map(y => (y.i === v.i ? { ...y, n: 0 } : y)) } : {}) }, true); soon();
}
export function next() {
  fill(); if (ahead() > 0) { R.hold = false; R.i++; R.tries = 0; play(); return; }
  if (R.busy) { R.hold = true; say('Iščem nove izvedbe …'); return; }
  // Vse je že bilo na vrsti: začne znova z najdlje neslišanimi
  const x = st(), all = (x[0] === 'nove' ? [] : own(x) || [...songs().filter(s => !s.on), ...sugs()].filter(s => inside(x, s) || s.sg === tag())).filter(s => piano(s).length && s.id !== R.q[R.i]?.id).sort((a, b) => (a.h || 0) - (b.h || 0)).slice(0, 20);
  if (all.length && R.tries++ < 2) { R.q = [...R.q.slice(-30), ...mix(all).map(s => ({ id: s.id }))]; R.i = R.q.length - all.length; play(); return; } R.tries = 0; tube.pause(); R.q = R.q.slice(0, R.i + 1); show(true); queue();
}
const prev = () => { if (R.i > 0) { R.i--; play(); } };
function restart() { R.q = []; R.i = -1; R.fails = 0; R.hold = false; say(''); $('r-own').hidden = st()[0] !== 'lastna'; if (st()[0] === 'lastna' && !S.dev.wish) { tube.pause(); show(true); queue(); $('r-q').focus(); return; } next(); }

// ---------- Prikaz ----------
function show(empty) {
  const s = now(), x = st(), v = s && !empty ? piano(s).find(y => y.i === R.q[R.i]?.v) || piano(s)[0] : null; for (const b of ['r-no', 'r-like', 'r-alt', 'r-uci', 'r-not']) $(b).disabled = !s || empty; $('r-prev').disabled = R.i < 1; $('r-next').disabled = !!empty && !s;
  $('r-link').hidden = canSearch() || !(empty || R.i > 12);
  if (!s || empty) {
    $('r-t').textContent = x[0] === 'nove' ? 'Novih izvedb še ni' : x[0] === 'moje' ? 'Na kolesu še ni posnetkov' : x[0] === 'fav' ? 'Všečkanih še ni' : own(x) ? 'V tem izboru ni posnetkov' : x[0] === 'lastna' && !S.dev.wish ? 'Kaj bi poslušal?' : 'Tu je zmanjkalo pesmi';
    $('r-b').textContent = x[0] === 'nove' ? 'Aplikacija vsak dan preveri, ali je za tvoje pesmi kaj boljšega. Kar najde, bo tukaj.' : own(x) ? 'Srček pesem doda med Všečkane, v Pesmih pa narediš svoje izbore.' : x[0] === 'lastna' && !S.dev.wish ? 'Napiši slog, obdobje ali izvajalca.' : canSearch() ? 'Izberi drugo postajo ali poskusi čez nekaj minut.' : 'Za nove izvedbe poveži YouTube v Nastavitvah.'; return;
  }
  $('r-t').textContent = s.t; $('r-b').innerHTML = `${esc(s.b)}${s.k >= 0 ? `${s.b ? ', original' : 'Original'} ${KEYS[s.k].full}` : ''}${v ? `<br>Igra ${esc(v.c.trim())}` : ''}${s.why ? `<br>${esc(s.why)}` : ''}`; for (const b of ['r-like', 'm-like']) { $(b).setAttribute('aria-pressed', !!s.fav); $(b).setAttribute('aria-label', s.fav ? 'Med Všečkanimi, umakni' : 'Všeč mi je, daj na kolo'); }
}
function queue() {
  const L = R.q.slice(R.i + 1, R.i + 8); $('r-q-list').innerHTML = L.map((x, i) => { const s = song(x.id), v = s && (piano(s).find(y => y.i === x.v) || piano(s)[0]); return s ? `<div class="li vi"><button class="t" data-j="${R.i + 1 + i}">${v ? `<img src="https://i.ytimg.com/vi/${v.i}/mqdefault.jpg" alt="" loading="lazy" width="116" height="65">` : '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">'}<span><b>${esc(s.t)}</b><span class="m">${esc(v ? v.c.trim() : s.b)}${v?.d ? ', ' + time(v.d) : ''}</span></span></button></div>` : ''; }).join('') || '<p class="m" style="padding:10px 0">Vrsta je prazna.</p>';
}
function chips() { const N = news().length, F = songs().some(s => s.fav); $('r-st').innerHTML = stations().filter(x => (x[0] !== 'nove' || N || S.dev.st === 'nove') && (x[0] !== 'fav' || F || S.dev.st === 'fav')).map(x => `<button data-st="${x[0]}" aria-pressed="${x[0] === st()[0]}">${esc(x[1])}${x[0] === 'nove' && N ? `<small>${N}</small>` : ''}</button>`).join(''); $('r-st').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }

export function initRadio() {
  $('r-tv').append(tube.host); $('r-tv').insertAdjacentHTML('beforeend', '<div class="cut" id="r-cw" hidden><i id="r-cut" style="transform:scaleX(0)"></i></div>');
  const clip = () => { $('r-clip').setAttribute('aria-checked', !!S.dev.clip); $('r-cw').hidden = !S.dev.clip; };
  hook('poslusaj', { enter() { small(false); R.on = true; chips(); clip(); $('r-own').hidden = st()[0] !== 'lastna'; $('r-q').value = S.dev.wish || ''; prepare().catch(() => {}); if (now()) { show(); queue(); if (tube.id && tube.id === R.q[R.i].v) { if (!tube.playing) tube.resume(); } else play(); } else restart(); }, leave(to) { if (tube.playing && !['vaja', 'uci'].includes(to)) small(true); else off(); } });
  document.addEventListener('tiho', e => { if (e.detail !== tube && mini()) off(); });
  $('m-like').onclick = () => { const s = now(); $('r-like').click(); const x = s && song(s.id); if (x) toast((x.fav ? 'Na kolesu in med Všečkanimi: ' : x.on ? 'Umaknjeno iz Všečkanih: ' : 'Umaknjeno s kolesa: ') + s.t); }; $('m-next').onclick = next; $('m-off').onclick = off; $('r-bg').onclick = background; const here = s => (piano(s).find(y => y.i === R.q[R.i].v) || piano(s)[0])?.i; $('r-uci').onclick = () => { const s = now(); if (!s) return; if (!s.on) { putOn(s.id, 1); toast('Na kolesu: ' + s.t); } const v = here(s), n = noted(s, v); go('uci', { id: s.id, video: v, v: n ? 'pos3:' + n.id : 'vid' }); }; $('r-not').onclick = () => { const s = now(); if (!s) return; if (!s.fav && !s.on) { putOn(s.id, 1); toast('Na kolesu: ' + s.t); } papers(s.id, here(s)); };
  $('r-st').onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; dev({ st: b.dataset.st }); chips(); restart(); };
  $('r-own').onsubmit = e => { e.preventDefault(); const q = $('r-q').value.trim(); if (!q) return; if (!canSearch() && !S.dev.gkey) return connect('Za izbor po želji aplikacija išče po YouTubu.'); dev({ wish: q }); R.wait[tag()] = 0; $('r-q').blur(); restart(); };
  $('r-clip').onclick = () => { dev({ clip: S.dev.clip ? 0 : 1 }); clip(); if (S.dev.clip) { toast('Od vsake pesmi slišiš pol minute iz sredine.'); if (now() && tube.id) play(); } else tube.whole(); };
  $('r-next').onclick = next; $('r-prev').onclick = prev; $('r-q-list').onclick = e => { const b = e.target.closest('[data-j]'); if (b) { R.i = +b.dataset.j; play(); $('poslusaj').scrollTo({ top: 0, behavior: 'smooth' }); } };
  $('r-like').onclick = () => {
    const s = now(), v = piano(s).find(y => y.i === R.q[R.i].v) || piano(s)[0]; if (!s) return;
    if (s.fav) say(unlike(s.id) ? 'Umaknjeno s kolesa in iz Všečkanih.' : 'Umaknjeno iz Všečkanih, na kolesu ostane.'); else { like(s.id, v?.i); if (v?.h && !pianists().some(p => p.id === v.h)) follow(v.h, v.c); if (S.dev.clip) { tube.whole(); $('r-cw').hidden = true; } say('Na kolesu in med Všečkanimi.'); navigator.vibrate?.(12); } show(); if (!$('r-st').querySelector('[data-st=fav]') === songs().some(x => x.fav)) chips();
  };
  $('r-alt').onclick = async () => {
    const x = R.q[R.i], s = now(), L = piano(s), k = L.findIndex(v => v.i === x.v); if (L.length > 1 && !(k === L.length - 1 && canSearch() && !x.more)) { x.v = L[(k + 1) % L.length].i; play(); return; }
    if (!canSearch()) { if (L.length > 1) { x.v = L[0].i; play(); } else connect('Druge izvedbe te pesmi poišče aplikacija na YouTubu.'); return; } x.more = 1; say('Iščem drugo izvedbo …'); $('r-alt').disabled = true;
    try { const n = await findFor(s.id, { ai: true }); if (now()?.id !== s.id) return; if (n) { x.v = piano(song(s.id)).find(v => !L.some(y => y.i === v.i))?.i || L[0].i; play(); } else say('Boljše izvedbe nisem našel.'); } catch (e) { e.code === 'link' ? connect('Druge izvedbe te pesmi poišče aplikacija na YouTubu.') : say(e.message); } $('r-alt').disabled = false;
  };
  $('r-no').onclick = no; $('r-pi').onclick = pianistSheet; $('r-link').onclick = () => connect('Potem ti predvaja vedno nove izvedbe pianistov in pesmi po tvojem okusu.', () => { show(!now()); fill(); });
}
// ---------- Glasba naprej ----------
// Drugje v aplikaciji: posnetek se skrči v kot in igra naprej, dokler ne začne igrati kaj drugega
const mini = () => $('poslusaj').classList.contains('mini');
function small(on) { $('poslusaj').classList.toggle('mini', on); document.body.classList.toggle('mali', on); }
function off() { small(false); if (page() !== 'poslusaj') { R.on = false; $('poslusaj').inert = true; } tube.pause(); clearTimeout(R.stall); }
// Pri zaklenjenem zaslonu sme predvajati samo YouTube sam, zato vrsta potuje na seznam v YouTube Music
function background() {
  const p = playlist(), tell = t => { const E = $('bg-s'); if (E) E.textContent = t; };
  sheet('V ozadju', `<p>Pri zaklenjenem zaslonu in v drugih aplikacijah sme YouTubove posnetke predvajati samo YouTube. YouTube Music to dela, če imaš Premium.</p><p style="margin-top:10px">Tja ti pošljem pesmi, ki so tu na vrsti. Kar tam všečkaš, pride na kolo.</p><div class="row"><button class="b w" data-send>Pošlji vrsto</button><a class="b" id="bg-o" target="_blank" rel="noopener" ${p ? `href="${p}"` : 'hidden'}>Odpri v YouTube Music</a></div><p class="m" id="bg-s" role="status" style="margin-top:12px">${esc(S.yt.last || '')}</p>`, { async click(b) {
    if (!b?.dataset || !('send' in b.dataset)) return; b.disabled = true;
    const L = R.q.slice(Math.max(0, R.i), R.i + 17).map(x => { const s = song(x.id); return s && (piano(s).find(v => v.i === x.v) || piano(s)[0])?.i; }).filter(Boolean);
    await sync(tell, { identify, refill: () => fromPianists(), queue: L }); show(!now()); b.disabled = false; const O = $('bg-o'), q = playlist(); if (O && q) { O.href = q; O.hidden = false; O.classList.add('w'); b.classList.remove('w'); }
  } }); prepare().catch(() => {});
}
function no() {
  const s = now(), x = R.q[R.i]; if (!s) return; const v = piano(s).find(y => y.i === x.v) || piano(s)[0];
  sheet('Kaj te moti?', `<div class="why" style="margin-top:8px"><button class="b" data-w="v"><span>Slaba izvedba<span class="m">Pesem ostane, zaigra jo drug pianist</span></span></button>${WHY.map(([w, t, m]) => `<button class="b" data-w="${w}"><span>${t}<span class="m">${m}</span></span></button>`).join('')}</div>`, { click(b) {
    const w = b?.dataset.w; if (!w) return; shut();
    if (w !== 'v') { const un = remove(s.id, w); R.q = R.q.filter((y, j) => y.id !== s.id || j < R.i); R.i--; next(); toast('Odstranjeno: ' + s.t, un); return; }
    const un = hideVid(s.id, v.i, true), L = piano(song(s.id)); toast('Izvedba odstranjena.', un); if (L.length) { x.v = L[0].i; play(); note = 'Ista pesem, drug pianist.'; return; }
    next(); if (!canSearch()) return; findFor(s.id, { ai: true }).then(n => { if (n) { R.q.splice(R.i + 1, 0, { id: s.id }); queue(); say('Druga izvedba je naslednja na vrsti.'); } }).catch(() => {});
  } });
}
function pianistSheet() {
  const body = () => pianists().map(p => `<button class="opt sw" role="switch" aria-checked="${!!p.on}" data-p="${esc(p.id)}"><span>${esc(p.n)}</span></button>`).join('');
  sheet('Pianisti', `<p class="m">Od tu prihajajo nove izvedbe. Kdor ti je všeč, se doda sam, ko ga všečkaš.</p><form id="pi-f" class="row"><input class="f grow" id="pi-q" style="width:auto" placeholder="Povezava ali @ime kanala" aria-label="Dodaj pianista"><button class="b w">Dodaj</button></form><p class="m" id="pi-s" role="status" style="margin-top:8px"></p><div class="bd">${body()}</div>`, { click(b) { const id = b?.dataset.p; if (!id) return; const p = pianists().find(x => x.id === id); follow(id, p.n, p.on ? 0 : 1); b.setAttribute('aria-checked', !p.on); } });
  $('pi-f').onsubmit = async e => { e.preventDefault(); const q = $('pi-q').value.trim(); if (!q) return; if (!canSearch()) { $('pi-s').textContent = 'Najprej poveži YouTube v Nastavitvah.'; return; } $('pi-s').textContent = 'Iščem …'; try { const n = await findPianist(q); $('pi-s').textContent = 'Dodan: ' + n; $('pi-q').value = ''; $('sheet').querySelector('.bd').innerHTML = body(); } catch (x) { $('pi-s').textContent = x.message; } };
}
export const radioState = () => ({ ...R, v: tube.id, st: st()[0] });
