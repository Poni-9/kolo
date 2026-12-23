// Dodaj: naslovi, želja z besedami, glas ali YouTube povezave
import { S, song, songs, mine, gone, same, add, putOn, put, addVids, piano, esc, mix, onChange, norm, easy } from './store.js';
import { KEYS, ORDER } from './theory.js';
import { $, ic, hook, page, toast, songsN } from './ui.js';
import { wish } from './brain.js';
import { fromLinks, findFor } from './finder.js';
import { canSearch, info } from './tube.js';
import { yid } from './store.js';
import * as voice from './voice.js';
import { connect } from './songpage.js';
import { transcribe } from './learn.js';

const IDEAS = ['5 lahkih bengerjev', '5 rock bengerjev', '10 slovenskih popevk', '5 božičnih', '5 filmskih tem', '5 jazz standardov', '5 iz 80. let'];
let got = [], job = 0, busy = false;
const say = t => { $('d-s').textContent = t; $('d-link').hidden = true; };
const row = id => { const s = song(id); return s ? `<div class="li"><button class="t" role="checkbox" aria-checked="${!!s.on}" data-id="${esc(id)}"><span class="ck">${ic('kljukica')}</span><span><b>${esc(s.t)}</b><span class="m">${esc(s.b)}${piano(s).length ? '' : (s.b ? ', ' : '') + 'brez posnetka'}</span></span></button><span class="kk">${s.k >= 0 ? KEYS[s.k].n : ''}</span><button class="ic" data-go="pesem" data-id="${esc(id)}" aria-label="Odpri ${esc(s.t)}">${ic('desno')}</button></div>` : ''; };
const draw = () => { $('d-list').innerHTML = got.map(row).join(''); };

export function initAdd() {
  $('d-not').onclick = () => transcribe();
  $('d-mk').innerHTML = '<option value="-1">Ne vem</option>' + ORDER.map(k => `<option value="${k.i}">${k.full}</option>`).join('');
  $('d-ideas').innerHTML = IDEAS.map(t => `<button data-t="${t}">${t}</button>`).join('');
  hook('dodaj', { enter(a) { if (!busy && !a) { got = []; draw(); say(''); } if (a?.text) { $('d-q').value = a.text; if (a.run) run(); } else if (matchMedia('(pointer:fine)').matches) setTimeout(() => $('d-q').focus(), 60); }, leave() { voice.stop(); } });
  onChange(() => { if (page() === 'dodaj' && got.length) draw(); });
  $('d-form').onsubmit = e => { e.preventDefault(); run(); };
  $('d-q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); run(); } };
  $('d-ideas').onclick = e => { const b = e.target.closest('[data-t]'); if (b && !busy) { $('d-q').value = b.dataset.t; run(); } };
  $('d-list').onclick = e => { const b = e.target.closest('.t'); if (b) putOn(b.dataset.id, song(b.dataset.id).on ? 0 : 1); };
  $('d-mic').onclick = speak;
  $('d-mf').onsubmit = async e => {
    e.preventDefault(); const u = $('d-mu').value.trim(), i = yid(u); if (u && !i) { toast('To ni povezava do YouTube posnetka.'); return; }
    const t = $('d-mt').value.trim(), b = $('d-mb').value.trim(), k = +$('d-mk').value, h = same(t, b); const id = h ? h.id : add({ t, b, k, ks: k < 0 ? '' : 'm' }); putOn(id); if (h && k >= 0) put(id, { k, ks: 'm' });
    if (i) { const v = await info(i); if (v === null) toast('Pesem je dodana, posnetka pa ni ali je zaseben.'); else { addVids(id, [v || { i, t: 'Moj posnetek', c: '' }]); put(id, { best: i }); } } else if (canSearch() && !piano(song(id)).length) findFor(id).catch(() => {});
    e.target.reset(); got = [id, ...got.filter(x => x !== id)]; draw(); toast('Dodano na kolo: ' + t);
  };
}
// Želja brez Gemini: vrsta in količina iz domače zbirke
const KIND = [[/slovens|popevk|domač/, ['Slovenske']], [/bo[zž]i[cč]/, ['Božične']], [/disney|risan/, ['Disney']], [/film|serij/, ['Filmske']], [/rock|metal|rok\b/, ['Rock']], [/jazz|swing|d[zž]ez/, ['Jazz']], [/klasi[kč]/, ['Klasika']], [/ve[cč]n|star|evergreen|60|70|80/, ['Večne']], [/pop\b|nov/, ['Pop']]];
function local(q) {
  const k = KIND.find(([r]) => r.test(q.toLowerCase()))?.[1], n = Math.min(40, +(q.match(/\d+/)?.[0]) || 5); if (!k && !/bengerj|pesmi|pesem|komad|hit/i.test(q)) return null;
  const light = /lahk|enostavn|prepros/i.test(q); return mix(songs().filter(s => !s.on && (!light || easy(s)) && piano(s).length + (k?.[0] === 'Slovenske' ? 1 : 0) && (!k || k.includes(s.c)))).slice(0, n);
}
const DESC = /\d|\b(nekaj|par|kak[sš]n\w*|pesmi|komad\w*|bengerj\w*|popevk\w*|balad\w*|hit[eiov]*|glasb\w*|dodaj|daj|ho[cč]em|rad|podobn\w*|najbolj\w*)\b/i;
async function run(audio) {
  const q = $('d-q').value.trim(); if (busy) return; if (!q && !audio) { say('Napiši ali povej, kaj naj dodam.'); $('d-q').focus(); return; }
  busy = true; const me = ++job; got = []; draw(); $('d-go').disabled = true; $('d-mic').disabled = true; let fresh = [];
  try {
    if (!audio && /youtu\.?be/i.test(q)) {
      say('Gledam, kaj je na povezavi …'); for (const x of await fromLinks(q)) { const h = same(x.t, x.b) || same(x.t, x.b, gone()), id = h ? h.id : add({ t: x.t, b: x.b, c: x.c, k: x.k, ks: x.ks, ...(x.e ? { e: x.e } : {}) }); putOn(id); put(id, { hid: (song(id).hid || []).filter(i => i !== x.v.i) }); addVids(id, [x.v]); if (!x.v.o) put(id, { best: x.v.i }); got.push(id); }
    } else {
      const parts = q.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean), hits = audio ? [] : parts.map(p => { const [t, b] = p.split(/\s[-–—]\s/); return same(p) || (b && (same(t, b) || same(b, t))) || same(p, '', gone()); });
      if (hits.length && hits.every(Boolean)) got = [...new Set(hits.map(h => h.id))];
      else if (S.dev.gkey) {
        say('Gemini izbira pesmi …'); const { heard, list } = await wish(q, audio); if (audio && heard) $('d-q').value = heard;
        for (const x of list) { const h = same(x.t, x.b) || same(x.t, x.b, gone()), id = h ? h.id : add(x); if (!got.includes(id)) got.push(id); }
      } else if (!DESC.test(q)) for (const [i, p] of parts.entries()) { const [t, b = ''] = p.split(/\s[-–—]\s/); got.push(hits[i]?.id || add({ t: t.trim(), b: b.trim() })); }
      else { const L = local(q); if (!L?.length) throw new Error('Za take želje potrebujem Gemini ključ. Vpišeš ga v Nastavitvah.'); got = L.map(s => s.id); }
      got = [...new Set(got)]; for (const id of got) putOn(id);
    }
    if (!got.length) { say('Nič nisem našel. Povej še drugače.'); return; }
    $('d-q').value = ''; draw(); say(`Na kolesu: ${songsN(got.length)}. Česar nočeš, odkljukaj.`); fresh = got.filter(id => !piano(song(id)).length);
  } catch (e) { say(e.message); return; } finally { busy = false; $('d-go').disabled = false; $('d-mic').disabled = false; }
  if (fresh.length) find(fresh, me);
}
async function find(fresh, me) {
  const head = `Na kolesu: ${songsN(got.length)}. `, ask = () => { say(head + 'Izvedbe zanje poiščem, ko povežeš YouTube.'); $('d-link').hidden = false; $('d-link').onclick = () => connect('Aplikacija potem sama poišče najboljše klavirske izvedbe.', () => find(fresh, me)); };
  if (!canSearch()) return ask(); let n = 0;
  for (const [i, id] of fresh.entries()) {
    if (job !== me) return; if (!song(id)?.on || piano(song(id)).length) continue; say(`${head}Iščem izvedbe: ${i + 1} od ${fresh.length} …`);
    try { n += await findFor(id); } catch (e) { if (job === me) e.code === 'link' ? ask() : say(head + e.message); return; }
  }
  if (job === me) say(`${head}Najdenih izvedb: ${n}.`);
}
async function speak() {
  const b = $('d-mic').lastElementChild; if (voice.listening()) { voice.stop(); return; }
  if (S.dev.gkey) {
    try { b.textContent = 'Končano'; say('Poslušam …'); const a = await voice.record(s => { say(`Poslušam … ${Math.floor(s)} s`); }); b.textContent = 'Povej'; await run(a); } catch (e) { say(e.message); } b.textContent = 'Povej'; return;
  }
  if (!voice.speech) { say('Za narekovanje vpiši Gemini ključ v Nastavitvah ali uporabi mikrofon na tipkovnici.'); return; }
  const r = new voice.speech(); r.lang = 'sl-SI'; r.interimResults = true; b.textContent = 'Končano'; say('Poslušam …'); $('d-mic').onclick = () => r.stop();
  r.onresult = e => { $('d-q').value = [...e.results].map(x => x[0].transcript).join(''); }; r.onerror = e => say(e.error === 'not-allowed' ? 'Mikrofon ni dovoljen.' : 'Nisem te slišal. Poskusi znova.'); r.onend = () => { b.textContent = 'Povej'; $('d-mic').onclick = speak; if ($('d-q').value.trim()) run(); }; r.start();
}
