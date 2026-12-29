// Pesmi: celotna zbirka, kaj je na kolesu, iskanje in urejanje več pesmi hkrati
import { S, song, songs, mine, cats, norm, esc, markAs, putOn, remove, restore, onChange, sets, setOf, easy, setup } from './store.js';
import { KEYS } from './theory.js';
import { $, ic, hook, page, go, home, sheet, shut, toast, songsN, docked } from './ui.js';
import { WHY } from './songpage.js';
import { editSet, pickSet } from './sets.js';
import { papers, noted } from './papers.js';
import { scores } from './scores.js';

let cat = '', q = '', editing = false, sel = new Set(), sig = '', own = false;
const az = new Intl.Collator('sl', { numeric: true }).compare;
const BASE = [['#on', 'Na kolesu', s => s.on], ['#all', 'Vse', () => true], ['#u', 'Učim se', s => s.st === 'u'], ['#z', 'Znam', s => s.st === 'z'], ['#fav', 'Všečkane', s => s.fav], ['#lah', 'Lahki bengerji', easy]];
const mineSets = () => sets().map(z => ['i:' + z.id, z.n, s => z.s.includes(s.id)]);
const TAG = { u: 'Učim se', z: 'Znam' };
function shown() {
  const f = [...BASE, ...mineSets()].find(b => b[0] === cat)?.[2] || (s => s.c === cat), L = songs().filter(s => (q ? true : f(s))).map(s => [s, norm(s.t), norm(s.b)]);
  if (!q) return L.sort((a, b) => (cat === '#lah' ? (b[0].hit || 7) - (a[0].hit || 7) : 0) || az(a[0].t, b[0].t)).map(x => x[0]); // lahki bengerji: najbolj znani najprej
  const W = q.split(' '); return L.filter(([, t, b]) => W.every(w => t.includes(w) || b.includes(w))).sort((a, b) => b[1].startsWith(q) - a[1].startsWith(q) || !!b[0].on - !!a[0].on || az(a[0].t, b[0].t)).map(x => x[0]);
}
const row = s => `<div class="li" data-id="${esc(s.id)}"><button class="t" role="checkbox" aria-checked="${editing ? sel.has(s.id) : !!s.on}" data-on><span class="ck">${ic('kljukica')}</span><span><b>${esc(s.t)}${s.st ? `<span class="tag">${TAG[s.st]}</span>` : ''}</b><span class="m">${esc(s.b)}</span></span></button>${cat === '#fav' && !editing ? `<button class="b nt" data-note aria-label="Note: ${esc(s.t)}">${noted(s) ? 'PDF' : 'Note'}</button>` : `<span class="kk">${s.k >= 0 ? KEYS[s.k].n : ''}</span>`}<button class="ic" data-go="pesem" data-id="${esc(s.id)}" aria-label="Odpri ${esc(s.t)}">${ic('desno')}</button></div>`;
export function draw(force) {
  if (page() !== 'pesmi' && !force) return; const all = songs(), M = mine();
  if (!cat || (cat === '#on' && !M.length)) cat = M.length ? '#on' : '#all';
  const cnt = ([k, n, f]) => [k, n, all.filter(f).length], B = BASE.map(cnt).filter(([k, , n]) => n || k === '#all'), at = B.findIndex(b => b[0] === '#all') + 1, C = [...B.slice(0, at), ...B.filter((b, i) => i >= at && b[0] === '#fav'), ...mineSets().map(cnt), ...B.filter((b, i) => i >= at && b[0] === '#lah'), ...B.filter((b, i) => i >= at && !['#fav', '#lah'].includes(b[0])), ...cats(all).map(([c, n]) => [c, c, n])]; if (!C.some(c => c[0] === cat)) cat = '#all';
  const X = $('l-c').scrollLeft; $('l-c').innerHTML = C.map(([k, n, c]) => `<button data-c="${esc(k)}" aria-pressed="${!q && k === cat}">${esc(n)}<small>${c}</small></button>`).join('') + `<button data-novi>${ic('plus')}Nov izbor</button>`; $('l-c').scrollLeft = X;
  const L = shown(), k = L.map(s => s.id + (s.on || '') + (s.st || '') + s.k + s.t + s.b).join('|') + (cat === '#fav') + editing + [...sel].join(); head(L);
  if (k !== sig || force === true) { sig = k; $('l-list').innerHTML = L.length ? `<div class="${docked() ? '' : 'dva'}">${L.map(row).join('')}</div>` : q ? `<div class="kart"><p>»${esc($('l-q').value.trim())}« ni v zbirki.</p><div class="row"><button class="b w" data-new>Dodaj to pesem</button></div></div>` : '<p class="m" style="padding:22px 0">Tu še ni pesmi.</p>'; }
}
// Všečkane in tvoji izbori gredo na kolo celi, pri zbirkah pa samo tiste, ki si jih označil
const whole = () => cat === '#fav' || cat.startsWith('i:'), token = () => (cat[0] === '#' ? cat.slice(1) : cat.startsWith('i:') ? cat : 'c:' + cat), counted = L => (q || ['#on', '#all'].includes(cat) ? `Na kolesu: ${mine().length}` : `Na kolesu: ${L.filter(s => s.on).length} od ${L.length}`);
function head(L) {
  const on = L.filter(s => s.on).length, all = L.length && on === L.length, group = !q && !editing && !['#on', '#all'].includes(cat); $('l-n').textContent = counted(L); $('l-edit').textContent = editing ? 'Končano' : 'Uredi'; $('l-edit').setAttribute('aria-pressed', editing);
  $('l-all').hidden = !L.length || (cat === '#on' && !q && !editing); $('l-all').textContent = editing ? (sel.size === L.length ? 'Odznači' : 'Izberi vse') : all ? 'Umakni vse' : `Daj na kolo vseh ${L.length}`;
  $('l-se').hidden = !cat.startsWith('i:'); $('l-so').textContent = whole() || all ? 'Na kolo samo te' : `Na kolo samo teh ${on}`; $('l-set').hidden = !group || !(whole() ? L.length : on);
  $('l-bar').hidden = !editing; $('l-sel').textContent = songsN(sel.size); for (const b of $('l-bar').querySelectorAll('button')) b.disabled = !sel.size;
}
export function initList() {
  hook('pesmi', { enter() { draw(); scores().then(() => { if (cat === '#fav') draw(true); }).catch(() => {}); }, leave() { if (editing) { editing = false; sel.clear(); sig = ''; } } });
  let t = 0; onChange(() => { if (own) { own = false; return; } cancelAnimationFrame(t); t = requestAnimationFrame(() => draw()); });
  $('l-q').oninput = () => { clearTimeout(initList.t); initList.t = setTimeout(() => { q = norm($('l-q').value); draw(); $('pesmi').scrollTop = 0; }, 90); };
  $('l-so').onclick = () => { const n = [...$('l-c').querySelectorAll('[data-c]')].find(b => b.dataset.c === cat)?.firstChild.textContent || ''; if (whole()) for (const s of shown()) if (!s.on) putOn(s.id); setup({ f: [token()] }); home(); toast(`Na kolesu je zdaj samo: ${n}.`, () => setup({ f: [] }), 'Vse moje'); };
  $('l-se').onclick = () => editSet(cat.slice(2), [], k => { if (k === '') cat = ''; draw(); });
  $('l-c').onclick = e => { if (e.target.closest('[data-novi]')) return editSet(null, [], k => { cat = 'i:' + k; draw(); }); const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; q = ''; $('l-q').value = ''; sel.clear(); draw(); $('pesmi').scrollTop = 0; };
  $('l-edit').onclick = () => { editing = !editing; sel.clear(); draw(); };
  $('l-all').onclick = () => {
    const L = shown(); if (editing) { if (sel.size === L.length) sel.clear(); else for (const s of L) sel.add(s.id); draw(); return; }
    const on = L.every(s => s.on) ? 0 : 1, ch = L.filter(s => !!s.on !== !!on).map(s => s.id); for (const id of ch) putOn(id, on);
    toast(on ? `Na kolo: ${songsN(ch.length)}.` : `S kolesa: ${songsN(ch.length)}.`, () => { for (const id of ch) putOn(id, on ? 0 : 1); });
  };
  $('l-list').onclick = e => {
    if (e.target.closest('[data-new]')) return go('dodaj', { text: $('l-q').value.trim(), run: true });
    const nt = e.target.closest('[data-note]'); if (nt) return papers(nt.closest('.li').dataset.id); const b = e.target.closest('[data-on]'); if (!b) return; const id = b.closest('.li').dataset.id;
    if (editing) { sel.has(id) ? sel.delete(id) : sel.add(id); b.setAttribute('aria-checked', sel.has(id)); head(shown()); return; }
    const on = !song(id).on; own = cat !== '#on' || !!q; putOn(id, on ? 1 : 0); b.setAttribute('aria-checked', on); if (own) { sig = ''; head(shown()); const c = $('l-c').querySelector('[data-c="#on"] small'); if (c) c.textContent = mine().length; else draw(); } else toast('Umaknjeno s kolesa. V zbirki ostane.', () => putOn(id));
  };
  $('l-bar').onclick = e => {
    const w = e.target.closest('[data-bulk]')?.dataset.bulk; if (!w || !sel.size) return; const I = [...sel], n = I.length;
    if (w === 'izb') return pickSet(I, () => { editing = false; sel.clear(); draw(); });
    if (w !== 'del') { const same = I.every(id => song(id).st === w), U = I.map(id => markAs(id, same ? '' : w)); editing = false; sel.clear(); draw(); toast(`${same ? 'Brez oznake' : TAG[w]}: ${songsN(n)}.`, () => { for (const u of U) u(); }); return; }
    sheet(`Odstrani ${songsN(n)}`, `<p class="m">Kadarkoli jih lahko vrneš v Nastavitvah.</p><div class="why" style="margin-top:14px">${WHY.map(([k, t, m]) => `<button class="b" data-why="${k}"><span>${t.replace('Pesem mi ni', 'Niso mi').replace('Ni dobra', 'Niso dobre').replace('Jo že', 'Že')}<span class="m">${m}</span></span></button>`).join('')}</div>`, { click(b) {
      if (!b?.dataset.why) return; const U = I.map(id => remove(id, b.dataset.why)); shut(); editing = false; sel.clear(); draw(); toast(`Odstranjeno: ${songsN(n)}.`, () => { for (const u of U) u(); });
    } });
  };
}
