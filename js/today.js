// Danes: vodena vaja. Ogrevanje, pesem, ena nova tehnika in kolo; vsak dan drugače, vedno na tvoji stopnji.
import { S, dev, setup, dirty, song, mine, markAs, step, stage, fits, esc } from './store.js';
import { STAGES, STEPS, LEVEL, sk, skill, morning, nextSkill, nextSong, progress, setStage, keysNow } from './skills.js';
import { KEYS } from './theory.js';
import { trainer, stopTrainer, nivo, rates } from './trainer.js';
import { card, act, rated, guide, near } from './ladder.js';
import { hearing, hushEar } from './hearing.js';
import { drill, stopDrill } from './drill.js';
import { resume, lessonFor, mount, release, where } from './learn.js';
import { piano, note, unlock, now } from './sound.js';
import { $, ic, go, home, page, sheet, toast, time, plural } from './ui.js';

const PLAN = { 10: [['pesem', 7], ['vesc', 3]], 20: [['ogrej', 3], ['pesem', 9], ['vesc', 5], ['kolo', 3]], 30: [['ogrej', 4], ['pesem', 14], ['vesc', 8], ['kolo', 4]] };
const WARM = [['odmev', 'Odmev'], ['igraj', 'Akordi na zahtevo'], ['akord', 'Posluh']];
let E = null, clock = 0;
const D = () => S.dev.dn, B = () => D().b[D().i], done = () => D()?.i >= D()?.b.length;

// Tonaliteta dneva: tista, ki jo igraš najmanj. Čisto nova tehnika pa se začne v lahki.
const seldom = L => { const n = k => S.log.filter(x => x[2] === k.i).length + (S.uc.ak[k.i]?.n || 0) * 0.5 + Math.random() * 0.4; return L.map(k => [n(k), k.i]).sort((a, b) => a[0] - b[0])[0][1]; };
// Pesem, ki ima v vadnici tudi melodijo, je za začetek lažja, zato ima malo prednosti
const song1 = skip => nextSong(skip, s => (lessonFor(s, 0)?.free ? 1.5 : 0));
const keyFor = id => seldom(sk(id).l < 2 ? KEYS.filter(k => !k.mol && k.acc < 2) : keysNow());
function make(min = S.set.min || 20) {
  const id = song1(), known = mine().filter(s => step(s) > 0).length, L = PLAN[min] || PLAN[20], b = [];
  for (const [k, m] of L) {
    if (k === 'kolo' && known < 3) { const p = b.find(x => x.k === 'pesem'); if (p) p.m += m; continue; }
    if (k === 'pesem' && !id) continue;
    b.push({ k, m, t: 0, ...(k === 'ogrej' ? { w: S.uc.ses.length % 3, key: seldom(keysNow()) } : k === 'pesem' ? { id } : k === 'vesc' ? (id => ({ id, key: keyFor(id) }))(nextSkill()) : {}) });
  }
  dev({ dn: { d: morning(), min, i: -1, b, res: [], no: [] } });
}
const inKey = k => (k == null ? '' : `, v ${KEYS[k].full}u`);
function title(x) {
  if (x.k === 'ogrej') return ['Ogrevanje', WARM[x.w][1] + (x.w === 1 ? inKey(x.key) : '')];
  if (x.k === 'vesc') return [skill(x.id).n, (sk(x.id).l ? LEVEL[sk(x.id).l].toLowerCase() : 'novo') + inKey(x.key)];
  if (x.k === 'kolo') return ['Kolo', 'pesmi, ki jih že igraš, vsakič v drugi tonaliteti'];
  const s = song(x.id), l = s ? step(s) : 0; return s ? [s.t, l > 7 ? 'v prstih' : lessonFor(s, l)?.free ? where(s) : `${l + 1}. korak: ${STEPS[l]}`] : ['Pesem', ''];
}

export function today(host) { E = host; if (!D() || (D().d !== morning() && (D().i < 0 || done() || Date.now() - (D().at || 0) > 36e5))) make(); draw(); }
// Med vajo je zgoraj samo to, kar igraš, in koliko časa je še; zavihki se umaknejo
const frame = t => { $('v-h1').textContent = t || 'Vaja'; $('v-tabs').hidden = !!t; $('d-t').hidden = $('d-n').hidden = !t; $('vaja').classList.toggle('tece', !!t); };
export function leaveToday() { frame(); release(); stopTrainer(); hushEar(); stopDrill(); }
function draw() {
  if (!E?.isConnected || E.hidden) return; leaveToday(); const d = D(), P = progress(), st = STAGES[P.n - 1];
  if (d.i >= 0 && !done()) return live();
  const week = S.uc.ses.filter(x => x[0] > Date.now() - 6048e5), ready = d.i < 0;
  const w = resume(); E.innerHTML = `${w ? `<button class="nadaljuj" data-uci>${ic('vaja')}<span><b>${esc(w.t)}</b>${esc(w.w)}</span>${ic('desno')}</button>` : ''}<div class="stopnja"><p class="m">${P.n}. stopnja od 5</p><h2>${st[0]}</h2><p>${st[1]}</p>${P.done ? `<div class="row"><button class="b k" data-up>Odpri ${P.n + 1}. stopnjo: ${STAGES[P.n][0]}</button></div>` : `<div class="pas"><i style="--p:${(P.songs / P.need).toFixed(3)}"></i></div><p class="m">Pesmi, ki jih znaš: ${P.songs} od ${P.need}. Tehnike, ki gredo: ${P.got} od ${P.skills}.</p>${ready && mine().length ? '<button class="lin" data-znam>Označi, katere že znaš</button>' : ''}`}</div>
   ${done() ? `<div class="kart"><h3>Končano${total() < 60 ? '' : ', ' + mins(total())}</h3>${d.res.length ? `<ul class="izidi">${d.res.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}<p class="m">Jutri dobiš drugo.</p><div class="row"><button class="b" data-more>Še 10 minut</button><button class="b" data-go="kolo">Na kolo</button></div></div>`
    : `<div class="row sb" style="margin-top:22px"><h2>Danes</h2><div class="chips" style="margin:0;padding:0">${[10, 20, 30].map(m => `<button data-min="${m}" aria-pressed="${d.min === m}">${m} min</button>`).join('')}</div></div>
   <ol class="nacrt">${d.b.map((x, i) => { const [a, b] = title(x), s = x.k === 'pesem' && song(x.id), fresh = s && !step(s) && !s.lt; return `<li><span class="st">${i + 1}</span>${s ? `<button class="grow" data-odpri="${esc(s.id)}">` : '<span class="grow">'}<b>${esc(a)}</b><span class="m">${fresh ? 'nova pesem, ' : ''}${esc(b)}</span>${s ? '</button>' : '</span>'}${fresh ? '<button class="b" data-swap>Druga</button>' : ''}<span class="m">${x.m} min</span></li>`; }).join('')}</ol>
   <div class="row"><button class="b w grow" data-start>Začni</button></div>`}
   <p class="m" style="margin-top:16px">${week.length ? `Zadnjih 7 dni: ${week.length} ${plural(week.length, 'vaja', 'vaji', 'vaje', 'vaj')}, ${mins(week.reduce((a, x) => a + x[1], 0) * 60)}.` : 'Ena nova stvar naenkrat, vse drugo že znaš. Po posluhu in akordih; note so zraven, kadar jih rabiš.'}</p>
   ${ready && P.n < 5 && !P.done ? `<details class="lahko"><summary>Je prelahko ali pretežko?</summary><div class="bd"><p class="m">Stopnja določi, katere pesmi in tehnike dobiš.</p>${STAGES.map((x, i) => `<button class="opt" data-st="${i + 1}" aria-pressed="${i + 1 === P.n}"><span>${i + 1}. ${x[0]}<span class="m">${x[1]}</span></span>${i + 1 === P.n ? ic('kljukica') : ''}</button>`).join('')}</div></details>` : ''}`;
  E.onclick = tap;
}
// Katere pesmi s kolesa že znaš: te gredo na kolo z nalogami, na pot pa samo tiste, ki jih še ne
function known() {
  const L = [...mine()].sort((a, b) => a.t.localeCompare(b.t, 'sl', { numeric: true }));
  sheet('Katere že znaš?', `<p class="m">Obkljukaj tiste, ki jih zaigraš od začetka do konca. Teh ti ne dam od začetka.</p>${L.map(s => `<div class="li"><button class="t" role="checkbox" aria-checked="${step(s) > 3}" data-s="${esc(s.id)}"><span class="ck">${ic('kljukica')}</span><span><b>${esc(s.t)}</b><span class="m">${esc(s.b)}</span></span></button></div>`).join('')}<div class="row iz-b"><button class="b w" data-shut>Končano</button></div>`, { click(b) { if (!b?.dataset.s) return; const on = step(song(b.dataset.s)) > 3; markAs(b.dataset.s, on ? '' : 'z'); b.setAttribute('aria-checked', !on); }, close() { make(D().min); draw(); } });
}
const mins = s => { const m = Math.max(1, Math.round(s / 60)); return `${m} ${plural(m, 'minuta', 'minuti', 'minute', 'minut')}`; }, total = () => D().b.reduce((a, x) => a + x.t, 0);
function tap(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('uci' in d) go('uci'); else if ('znam' in d) known();
  else if (d.odpri) go('pesem', { id: d.odpri, tab: 'posn' });
  else if (d.min) { setup({ min: +d.min }); make(+d.min); draw(); }
  else if ('start' in d) { D().i = 0; D().at = Date.now(); dirty(true); unlock(); piano().catch(() => {}); draw(); $('vaja').scrollTop = 0; }
  else if ('swap' in d) { const x = D().b.find(y => y.k === 'pesem'); S.uc.no = [...S.uc.no.filter(y => y !== x.id), x.id].slice(-80); const n = song1([x.id]); if (n) x.id = n; else toast('Drugih na tej stopnji ni.'); dirty(true); draw(); }
  else if ('up' in d) { setStage(progress().n + 1); make(); draw(); toast(`${stage()}. stopnja: ${STAGES[stage() - 1][0]}.`); }
  else if (d.st) { const was = stage(), n = +d.st; if (n === was) return; setStage(n, n > was); make(); draw(); toast(`${n}. stopnja: ${STAGES[n - 1][0]}.`); }
  else if ('more' in d) { make(10); D().i = 0; D().at = Date.now(); dirty(true); draw(); }
}

// ---------- Med vajo ----------
function live() {
  const d = D(), x = B(), i = d.i, [a, b] = title(x), s = x.k === 'pesem' && song(x.id);
  if (x.k === 'pesem' && !s) return next();
  frame(a); $('d-n').setAttribute('aria-label', i + 1 < d.b.length ? 'Naslednje' : 'Končaj vajo'); $('d-n').onclick = next;
  E.innerHTML = `<div class="glava"><div class="pas"><i id="d-p" style="--p:0"></i></div><p class="m">${i + 1} od ${d.b.length}${b ? ': ' + esc(b) : ''}</p></div><div id="d-x"></div><div class="row sb" style="margin-top:22px"><button class="b" data-stop>Končaj vajo</button><button class="b ${x.k === 'pesem' || x.k === 'vesc' ? '' : 'w'}" data-next>${i + 1 < d.b.length ? 'Naslednje' : 'Končano'}</button></div>`;
  const X = $('d-x');
  if (x.k === 'ogrej') { const w = WARM[x.w][0]; w === 'igraj' ? drill(X, x.key) : hearing(X, w); }
  else if (x.k === 'pesem') song_(X, s, Math.min(7, step(s)));
  else if (x.k === 'vesc') { const [g, id] = x.id.split(':'); trainer(X, { g, id, k: x.key, done(gr, was, l) { log(skill(x.id).n, LEVEL[l].toLowerCase()); toast(gr === 2 ? `${skill(x.id).n}: ${LEVEL[l].toLowerCase()}.` : gr ? 'Skoraj. Jutri spet pride na vrsto.' : 'Nič hudega. Jutri počasneje.'); next(); } }); }
  else X.innerHTML = `<p style="margin-top:12px">Zavrti kolo. Pesem zaigraj v tonaliteti, ki pade, z nalogo, ki piše spodaj. Ponavljaj, dokler je čas.</p><div class="row"><button class="b w" data-kolo>Na kolo</button></div>`;
  E.onclick = async e => {
    const q = e.target.closest('button'); if (!q) return; const z = q.dataset;
    if ('next' in z) next(); else if ('stop' in z) finish();
    else if ('kolo' in z) { if (!S.set.f.length && mine().some(y => !fits(y, ['st']))) { setup({ f: ['st'] }); toast('Na kolesu so samo pesmi, ki so zate že igralne.', () => setup({ f: [] }), 'Vse moje'); } home(); }
    else if (x.k === 'pesem' && z.do) { if (await act(q, x.id)) draw(); } else if (x.k === 'pesem' && z.gr) graded(+z.gr);
  };
  paint();
}
// Pesem dneva je kar vadnica. Kjer melodijo pozna, vodi sama; sicer pove, kaj je ta korak, in vpraša, kako gre.
function song_(X, s, l) {
  const a = lessonFor(s, l, near(s)), g = guide(s, l), more = g.a.filter(y => y[0] !== 'uci'); if (!a) { X.innerHTML = `<div class="kart">${card(s, l)}</div>`; return; }
  X.innerHTML = `<div class="vgost"></div>${a.free ? '' : `<p style="margin-top:16px">${g.t}</p><div class="ocena"><span>Kako gre cel korak?</span>${rates()}</div>`}<div class="row">${more.map(([k, n, v]) => `<button class="b" data-do="${k}"${v != null ? ` data-v="${v}"` : ''}>${n}</button>`).join('')}</div>`; mount(X.querySelector('.vgost'), { id: s.id, ...a });
}
// Izid dneva: pri vsaki stvari velja zadnja ocena
const log = (what, how) => { const d = D(); d.res = [...d.res.filter(r => !r.startsWith(what + ': ')), `${what}: ${how}`]; dirty(true); }, HOWS = ['še ne', 'skoraj', 'gre'];
// Dokler je čas, ostaneš pri pesmi: po »gre« pride naslednji korak, sicer isti, na manjšem kosu
function graded(g) { const x = B(), s = song(x.id), l = Math.min(7, step(s)), m = rated(x.id, g); log(`${s.t}, ${STEPS[l]}`, HOWS[g]); toast(m); if (x.t < x.m * 60 - 45 && l < 7) draw(); else next(); }
function next() { const d = D(); if (d.i + 1 >= d.b.length) return finish(); d.i++; dirty(true); draw(); if ($('vaja')) $('vaja').scrollTop = 0; }
function finish() { const d = D(), t = total(); if (t > 60) { S.uc.ses.push([Date.now(), Math.max(1, Math.round(t / 60)), d.b.filter(x => x.k === 'vesc').map(x => x.id)]); S.uc.ses = S.uc.ses.slice(-500); } d.i = d.b.length; dirty(); pill(); draw(); }
// Ocena s strani pesmi šteje tudi tukaj
document.addEventListener('korak', e => { const d = D(); if (!d || d.i < 0 || done() || B().k !== 'pesem' || B().id !== e.detail.id) return; log(`${song(B().id).t}, ${STEPS[e.detail.l]}`, HOWS[e.detail.g]); });

// Ura teče, dokler je aplikacija na zaslonu, tudi na kolesu in pri pesmi
function tick() {
  const d = D(); if (!d || d.i < 0 || done()) return pill(); const x = B(); if (document.hidden || x.t > x.m * 120) return; x.t++; if (x.t === x.m * 60) gong(); if (x.t % 15 === 0) dirty(true); // pozabljena vaja ne nabira minut
  d.at = Date.now(); paint(); pill();
}
function paint() { const x = B(), T = $('d-t'), P = $('d-p'); if (!P || !x) return; const left = x.m * 60 - x.t; T.textContent = left > 0 ? time(left) : 'Čas je za naprej'; P.style.setProperty('--p', Math.min(1, x.t / (x.m * 60)).toFixed(3)); }
// Med vajo teče čas na gumbu Vaja v meniju, zato na nobeni strani ni treba nič dodatnega
export const running = () => D()?.i >= 0 && !done();
function pill() { const N = $('nav').querySelector('[data-go=vaja] span'), on = running() && page() !== 'vaja', left = on ? B().m * 60 - B().t : 0, t = on ? (left > 0 ? time(left) : 'Naprej') : 'Vaja'; if (N.textContent !== t) N.textContent = t; N.parentNode.classList.toggle('tece', on); }
async function gong() { if (!S.set.snd) return; try { await piano(); const t = now() + 0.05; note(79, t, 0.5, 0.42); note(84, t + 0.22, 1.2, 0.42); } catch {} }
export function initToday() { clock ||= setInterval(tick, 1000); document.addEventListener('stran', pill); pill(); }
export const plan = () => D();
