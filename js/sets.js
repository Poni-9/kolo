// Izbori: svoji sklopi pesmi. Narediš jih iz Pesmi, s strani pesmi ali s kolesa; na kolo daš samo tistega, ki ga hočeš igrati.
import { S, song, songs, mine, sets, setOf, saveSet, toSet, dropSet, setup, norm, esc } from './store.js';
import { $, ic, sheet, shut, toast, songsN, home } from './ui.js';

const az = new Intl.Collator('sl', { numeric: true }).compare;
// Nov izbor ali urejanje: ime in kljukice; L so pesmi, ki so že izbrane
export function editSet(id, L = [], then) {
  const z = setOf(id), sel = new Set(z ? z.s : L); let q = '';
  const list = () => { const n = norm(q), A = (n ? songs() : [...new Set([...[...sel].map(song), ...mine()])]).filter(s => s && !s.del && (!n || norm(s.t + ' ' + s.b).includes(n))).sort((a, b) => sel.has(b.id) - sel.has(a.id) || az(a.t, b.t)).slice(0, 120); return A.map(s => `<div class="li"><button class="t" role="checkbox" aria-checked="${sel.has(s.id)}" data-s="${esc(s.id)}"><span class="ck">${ic('kljukica')}</span><span><b>${esc(s.t)}</b><span class="m">${esc(s.b)}</span></span></button></div>`).join('') || '<p class="m" style="padding:14px 0">Take pesmi ni v zbirki.</p>'; };
  sheet(z ? 'Uredi izbor' : 'Nov izbor', `<form id="iz-f"><label>Ime<input class="f" id="iz-i" maxlength="40" value="${esc(z?.n || '')}" placeholder="npr. Za veselico" enterkeyhint="done"></label></form><div class="find" style="margin-top:12px"><svg class="i"><use href="#i-isci"/></svg><input class="f" id="iz-q" type="search" placeholder="Išči po vsej zbirki" aria-label="Išči pesem"></div><div id="iz-l">${list()}</div><div class="row sb iz-b"><button class="b w" data-ok></button>${z ? '<button class="b bad" data-x>Izbriši izbor</button>' : ''}</div>`, { click(b) {
    if (!b?.dataset) return; const d = b.dataset;
    if (d.s) { sel.has(d.s) ? sel.delete(d.s) : sel.add(d.s); b.setAttribute('aria-checked', sel.has(d.s)); count(); }
    else if ('x' in d) { const un = dropSet(id); shut(); toast('Izbor je izbrisan. Pesmi ostanejo.', un); then?.(''); }
    else if ('ok' in d) save();
  } });
  const count = () => { const b = $('sheet').querySelector('[data-ok]'); b.textContent = `Shrani (${sel.size})`; b.disabled = !sel.size; }, save = () => {
    const n = $('iz-i').value.trim() || `Izbor ${sets().length + 1}`; if (!sel.size) return; if (sets().some(y => y.id !== id && norm(y.n) === norm(n))) { toast('Izbor s tem imenom že imaš.'); return; }
    const k = saveSet(id, n, [...sel]); shut(); toast(`${n}: ${songsN(sel.size)}.`, z ? null : () => only(k), 'Samo ta na kolo'); then?.(k);
  };
  count(); $('iz-f').onsubmit = e => { e.preventDefault(); $('iz-i').blur(); if (z) save(); }; $('iz-q').oninput = e => { q = e.target.value; $('iz-l').innerHTML = list(); }; if (!z) setTimeout(() => $('iz-i')?.focus(), 60);
}
export function only(id) { setup({ f: ['i:' + id] }); home(); toast(`Na kolesu je zdaj samo: ${setOf(id)?.n}.`, () => setup({ f: [] }), 'Vse moje'); }
// Dodaj izbrane pesmi v enega od izborov
export function pickSet(L, then) {
  const body = () => sets().map(z => { const all = L.every(x => z.s.includes(x)); return `<button class="opt sw" role="switch" aria-checked="${all}" data-z="${z.id}"><span>${esc(z.n)}<span class="m">${songsN(z.s.length)}</span></span></button>`; }).join('');
  if (!sets().length) return editSet(null, L, then); const s = L.length === 1 && song(L[0]);
  sheet('V izbor', `<p class="m">${s ? esc(s.t) : songsN(L.length)}</p><div class="bd">${body()}</div><div class="row"><button class="b" data-new>${ic('plus')}Nov izbor</button></div>`, { click(b) {
    if (!b?.dataset) return; if ('new' in b.dataset) return editSet(null, L, then); const z = b.dataset.z; if (!z) return; const on = b.getAttribute('aria-checked') !== 'true'; toSet(z, L, on); $('sheet').querySelector('.bd').innerHTML = body(); then?.(z);
  } });
}
document.addEventListener('izbor', e => editSet(e.detail || null)); // s kolesa
