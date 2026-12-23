// Strani, spodnji list, sporočila. Nazaj od kjerkoli vedno pelje na prvo stran, zato je v zgodovini največ en korak.
import { S, dev, esc } from './store.js';

export const $ = id => document.getElementById(id);
export const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const press = (el, on) => el.setAttribute('aria-pressed', !!on);
const B = document.body, PAGES = ['kolo', 'poslusaj', 'dodaj', 'pesmi', 'vaja', 'nastavitve', 'pesem', 'uci'];
export const page = () => B.dataset.page;
export const alone = who => document.dispatchEvent(new CustomEvent('tiho', { detail: who })); // naenkrat igra ena stvar: kdor začne, utiša druge
const hooks = {}; export const hook = (p, h) => { hooks[p] = { ...hooks[p], ...h }; };
let away = false, wait = 0; // away: zunaj prve strani; wait: naš korak nazaj je naročen, a še ni končan

// ---------- Oblika zaslona ----------
const Q = { wide: '(min-width:1000px) and (min-height:540px)', tall: '(min-width:700px) and (max-width:999.98px) and (min-height:980px)', low: '(orientation:landscape) and (max-height:539.98px) and (min-width:560px)' };
const M = Object.fromEntries(Object.entries(Q).map(([k, q]) => [k, matchMedia(q)]));
export const is = k => M[k].matches;
export const docked = (p = page()) => B.classList.contains('dok') && (p === 'kolo' || (p === 'pesmi' && is('wide')));
export function shape() {
  for (const k in M) B.classList.toggle(k, M[k].matches);
  B.classList.toggle('dok', (is('wide') || is('tall')) && !!S.dev.panel && !B.classList.contains('solo'));
  if (page() === 'pesem' && docked('kolo')) home(); else freeze();
}
for (const k in M) M[k].addEventListener('change', shape);
// Skrite strani niso dosegljive s tipkovnico in bralniki zaslona
function freeze() { const p = page(), sheet = !$('sheet').hidden; for (const x of PAGES) $(x).inert = sheet || !(x === p || (x === 'pesem' && docked()) || $(x).classList.contains('mini')); $('nav').inert = sheet; }

// ---------- Prehodi ----------
let arg0; // s čim je bila stran nazadnje odprta
function show(p, arg) {
  arg0 = arg;
  const was = page();
  if (was !== p) { hooks[was]?.leave?.(p); B.dataset.page = p; }
  for (const x of PAGES) if (x !== 'kolo') $(x).classList.toggle('on', x === p);
  for (const b of document.querySelectorAll('#nav [data-go]')) b.dataset.go === ({ pesem: 'pesmi', uci: 'vaja' }[p] || p) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  freeze(); hooks[p]?.enter?.(arg, was);
  if (was !== p && p !== 'kolo') $(p).querySelector('h1')?.focus({ preventScroll: true }); document.dispatchEvent(new CustomEvent('stran'));
}
// Tudi če se več dotikov obdela naenkrat, je naročen največ en korak nazaj, zato aplikacija nikoli ne uide iz sebe
const push = () => { if (!history.state?.kolo) history.pushState({ kolo: 1 }, ''); };
const step = () => { if (away) return; away = true; if (!wait) push(); };
const settled = () => { clearTimeout(wait); wait = 0; if (away) push(); };
const unstep = () => { if (!away) return; away = false; if (!wait) { wait = setTimeout(settled, 1500); history.back(); } };
export function go(p, arg) {
  shut(true); if (B.classList.contains('solo')) solo(false, true);
  if (p === 'kolo') return home();
  if (p === 'pesem' && docked()) { hooks.pesem?.enter(arg, page()); return; }
  if (p === 'pesem' && docked('kolo')) { home(); hooks.pesem?.enter(arg, 'kolo'); return; } // na tablici je pesem vedno ob kolesih
  step(); if (page() !== p || arg !== undefined) { if (p !== 'pesmi') $(p).scrollTop = 0; show(p, arg); } else $(p).scrollTo({ top: 0, behavior: 'smooth' });
}
// Na drugo stran iste aplikacije: najprej nazaj na prvo, da Nazaj od tam pelje na kolo
export function outside(url) { if (!away && !wait) return location.assign(url); home(); let t = 0; const f = () => { removeEventListener('popstate', f); clearTimeout(t); setTimeout(() => location.assign(url), 0); }; t = setTimeout(f, 600); addEventListener('popstate', f); }
export const replay = () => { if (page() !== 'kolo') hooks[page()]?.enter?.(arg0, 'kolo'); };
export function home() { shut(true); solo(false, true); if (page() !== 'kolo') show('kolo'); unstep(); }
addEventListener('popstate', () => { if (wait) return settled(); away = false; shut(true); solo(false, true); if (page() !== 'kolo') show('kolo'); });
if (history.state?.kolo) { away = true; unstep(); }

// Samo kolo: vse ostalo izgine
export function solo(on, quiet) {
  if (B.classList.contains('solo') === on) return;
  B.classList.toggle('solo', on); $('samo').innerHTML = ic(on ? 'manj' : 'samo'); $('samo').setAttribute('aria-label', on ? 'Pokaži vse' : 'Samo kolo');
  if (on) { alone('kolo'); step(); document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }
  else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (!quiet) unstep(); }
  shape();
}

// ---------- Spodnji list ----------
let closed = null, opener = null;
export function sheet(title, html, { click, change, close } = {}) {
  const E = $('sheet'); if (E.hidden) opener = document.activeElement; else closed?.();
  step(); closed = close; E.innerHTML = `<div class="sh-h"><h2 id="sh-t" tabindex="-1">${esc(title)}</h2><button class="ic" data-shut aria-label="Zapri">${ic('x')}</button></div>${html}`;
  E.onclick = e => { if (e.target.closest('[data-shut]')) return shut(); click?.(e.target.closest('button,a'), e); }; E.onchange = e => change?.(e.target, e);
  E.hidden = false; E.scrollTop = 0; $('shade').classList.add('on'); freeze(); $('sh-t').focus({ preventScroll: true });
}
export function shut(quiet) {
  if ($('sheet').hidden) return; $('sheet').hidden = true; $('sheet').innerHTML = ''; $('shade').classList.remove('on'); const f = closed; closed = null; f?.(); freeze();
  if (!quiet) { if (page() === 'kolo' && !B.classList.contains('solo')) unstep(); opener?.focus?.({ preventScroll: true }); }
}
$('shade').onclick = () => shut();
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sheet').hidden) shut(); else if (page() !== 'kolo' || B.classList.contains('solo')) home(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, b.dataset.id); });

// ---------- Sporočila ----------
let timer = 0;
export function toast(text, act, label = 'Razveljavi') {
  const T = $('toast'); T.innerHTML = `<span>${esc(text)}</span>`;
  if (act) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { T.hidden = true; act(); }; T.append(b); }
  T.hidden = true; T.offsetWidth; T.hidden = false; clearTimeout(timer); timer = setTimeout(() => { T.hidden = true; }, act ? 7000 : 3400);
}
export const plural = (n, a, b, c, d) => (n % 100 === 1 ? a : n % 100 === 2 ? b : n % 100 === 3 || n % 100 === 4 ? c : d);
export const songsN = n => n + ' ' + plural(n, 'pesem', 'pesmi', 'pesmi', 'pesmi');
export const time = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

// Zaslon ostane prižgan, dokler igraš; po 20 minutah brez dotika ga spusti
let lock = null, touched = Date.now();
async function wake() {
  const want = S.set.wake && !document.hidden && ['kolo', 'pesem', 'vaja', 'uci'].includes(page()) && Date.now() - touched < 12e5;
  if (want && !lock && navigator.wakeLock) try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
  if (!want && lock) { lock.release().catch(() => {}); lock = null; }
}
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = Date.now(); if (!lock) wake(); }, { passive: true });
document.addEventListener('visibilitychange', wake); setInterval(wake, 3e4);
