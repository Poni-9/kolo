// Akordi pesmi: v katerikoli tonaliteti, s stopnjami, zvokom in spremljavo leve roke
import { S, dev, song, put, esc } from './store.js';
import { KEYS, moveChord, parseChord, parseChordSl, chordParts, chordText, chordEn, roman, triads, voicing, scaleSet, parseKey } from './theory.js';
import { PATTERNS, pattern } from './patterns.js';
import { Keyboard, Band, sequence } from './band.js';
import { chord as strum, unlock } from './sound.js';
import { chart } from './brain.js';
import { $, ic, sheet, shut, toast } from './ui.js';

const loc = k => `${KEYS[k].n}-${KEYS[k].mol ? 'molu' : 'duru'}`;
const cell = (c, k, i) => { const p = chordParts(c, k); return `<button class="ak" data-i="${i}" aria-label="${esc(chordText(c, k))}"><b>${esc(p.root)}${p.q ? `<i>${esc(p.q)}</i>` : ''}${p.bass ? `<i>/${esc(p.bass)}</i>` : ''}</b><small>${roman(c, k)}</small></button>`; };
let host = null, sig = '', list = [], keyb = null, now = null, wait = '';
const band = new Band({ notes: m => keyb?.show(m), stop: () => { sync(); mark(-1); }, bar: b => mark(b) });
const mark = b => { if (!host) return; for (const e of host.querySelectorAll('.takt.on')) e.classList.remove('on'); if (b >= 0) host.querySelector(`.takt[data-b="${b}"]`)?.classList.add('on'); };
export const stopChords = () => band.stop();
// Vsi takti pesmi v dani tonaliteti: [[akord, …], …]
export const barsIn = (ch, k) => ch.p.flatMap(p => p.c.map(b => b.split(' ').map(parseChord).filter(Boolean).map(c => moveChord(c, ch.k, k))));
const pat = () => pattern(S.dev.pat || 'kvinta');

export function renderChords(E, s, k) {
  const ch = s.ch, key = s.id + '|' + k + '|' + (ch ? JSON.stringify(ch).length + ch.bpm + ch.k : '') + wait; if (host === E && sig === key) return;
  const moved = host === E && now?.id === s.id && now.k !== k && band.playing; if (!moved) band.stop();
  host = E; sig = key; now = { id: s.id, k }; list = []; let h = '', b = 0;
  if (ch) {
    for (const p of ch.p) h += `<div class="del"><h3>${esc(p.n)}</h3><div class="takti">${p.c.map(t => `<div class="takt" data-b="${b++}">${t.split(' ').map(parseChord).filter(Boolean).map(c => { const m = moveChord(c, ch.k, k); list.push(m); return cell(m, k, list.length - 1); }).join('')}</div>`).join('')}</div></div>`;
    h += `<div class="igra"><button class="b w" data-a="play"></button><select class="f" data-a="pat" aria-label="Vzorec leve roke">${PATTERNS.map(p => `<option value="${p.id}">${p.n}</option>`).join('')}</select><span class="m" data-bpm></span><input type="range" min="40" max="240" aria-label="Tempo" data-a="bpm"></div>`
      + (ch.tip ? `<div class="kart"><p>${esc(ch.tip)}</p></div>` : '') + `<div class="row"><span class="m grow">${ch.src === 'g' ? (ch.sure ? 'Akorde je napisal Gemini, preveri po posluhu.' : 'Gemini ni prepričan o teh akordih, preveri po posluhu.') : ch.src === 'z' ? 'Akordi iz zbirke, preveri po posluhu.' : ch.src === 'p' ? 'Akordi iz tvojega posnetka, preveri po posluhu.' : 'Tvoji akordi.'}${KEYS[ch.k].mol !== KEYS[k].mol ? ' Preneseni so v drug način, zato zvenijo drugače.' : ''}</span><button class="b" data-a="edit">Uredi</button></div>`;
  } else h += `<div class="kart"><h3>Akordi pesmi</h3><p class="m">Ko so zapisani, jih vidiš v vsaki tonaliteti, ki jo zavrtiš, in slišiš s poljubno levo roko.</p><div class="row"><button class="b w" data-a="ask" ${wait ? 'disabled' : ''}>${wait || 'Gemini naj jih napiše'}</button><button class="b" data-a="edit">Vpišem sam</button></div><p class="m" data-err role="status" style="margin-top:8px"></p></div>`;
  const T = triads(k); h += `<div class="del"><h3>Akordi v ${loc(k)}</h3><div class="ton">${T.map((c, i) => cell(c, k, 't' + i)).join('')}</div></div><div data-kb></div>`;
  E.innerHTML = h; keyb = new Keyboard(E.querySelector('[data-kb]'), 28, 72); keyb.scale(scaleSet(k), k);
  if (ch) { E.querySelector('[data-a=pat]').value = pat().id; const R = E.querySelector('[data-a=bpm]'); R.value = S.dev.tempo?.[s.id] || ch.bpm; tempo(); }
  if (moved) band.swap({ seq: sequence(barsIn(ch, k), ch.m, band.p) });
  sync();
  E.onclick = e => {
    const x = e.target.closest('[data-i]'), a = e.target.closest('button[data-a]')?.dataset.a;
    if (x) { const i = x.dataset.i, c = i[0] === 't' ? T[+i.slice(1)] : list[+i]; band.stop(); unlock(); const v = voicing(c, 62, 4), bass = 36 + (c.b >= 0 ? c.b : c.r); strum([bass, ...v]); keyb.names([bass, ...v], k); clearTimeout(E.t); E.t = setTimeout(() => !band.playing && keyb.show(new Map()), 1900); }
    else if (a === 'play') band.playing || band.loading ? band.stop() : start();
    else if (a === 'ask') write(s.id); else if (a === 'edit') edit(s.id);
  };
  E.onchange = e => { if (e.target.dataset.a === 'pat') { dev({ pat: e.target.value }); if (band.playing) start(); } };
  E.oninput = e => { if (e.target.dataset.a === 'bpm') { tempo(); band.swap({ bpm: +e.target.value }); dev({ tempo: { ...S.dev.tempo, [s.id]: +e.target.value } }); } };
}
const tempo = () => { const R = host.querySelector('[data-a=bpm]'); if (R) host.querySelector('[data-bpm]').textContent = `Tempo ${R.value}`; };
const sync = () => { const b = host?.querySelector('[data-a=play]'); if (b) b.innerHTML = band.playing ? ic('ustavi') + 'Ustavi' : ic('igraj') + 'Zaigraj'; };
async function start() {
  const s = song(now.id), p = pat(), b = host.querySelector('[data-a=play]'); b.textContent = 'Nalagam …';
  try { await band.start({ pattern: p, seq: sequence(barsIn(s.ch, now.k), s.ch.m, p), bpm: +host.querySelector('[data-a=bpm]').value, count: true }); } catch (e) { toast(e.message); }
  sync();
}
async function write(id) {
  wait = 'Gemini piše …'; const s = song(id); renderChords(host, s, now.k); let bad = '';
  try { const ch = await chart(s); put(id, { ch, ...(s.k < 0 ? { k: ch.k, ks: 'g' } : {}) }); } catch (e) { bad = e.message; }
  wait = ''; if (now.id === id && host) { sig = ''; renderChords(host, song(id), now.k); if (bad) host.querySelector('[data-err]').textContent = bad; }
}
// Zapis za urejanje: "Kitica: C G/H | Am F", imena so slovenska
const toText = ch => ch.p.map(p => p.n + ': ' + p.c.map(b => b.split(' ').map(parseChord).filter(Boolean).map(c => chordText(c, ch.k)).join(' ')).join(' | ')).join('\n');
export function fromText(t) {
  const bad = [], p = String(t).split('\n').map(x => x.trim()).filter(Boolean).map((x, i) => { const m = x.match(/^([^:|]{1,30}):\s*(.*)$/), body = m ? m[2] : x; return { n: m ? m[1].trim() : i ? 'Del ' + (i + 1) : 'Pesem', c: body.split('|').map(b => b.trim()).filter(Boolean).map(b => b.split(/\s+/).map(y => { const c = parseChordSl(y); if (!c) bad.push(y); return c && chordEn(c); }).filter(Boolean).join(' ')).filter(Boolean) }; }).filter(q => q.c.length);
  return { p, bad };
}
function edit(id) {
  const s = song(id), ch = s.ch, k0 = ch?.k ?? (s.k >= 0 ? s.k : now.k);
  sheet('Akordi: ' + s.t, `<p class="m">En del na vrstico, takte loči s pokončno črto. B je znižani H.</p><textarea class="f" id="ch-t" rows="8" spellcheck="false" autocapitalize="off" style="margin-top:10px;font-size:17px" placeholder="Kitica: C G/H | Am F | C G | F&#10;Refren: F C | G Am"></textarea><div class="row"><label class="grow">Zapisano v<select class="f" id="ch-k">${KEYS.map(k => `<option value="${k.i}">${k.full}</option>`).join('')}</select></label><label>Dobe<select class="f" id="ch-m"><option>4</option><option>3</option><option>2</option></select></label></div><p class="m" id="ch-s" role="status" style="margin-top:10px"></p><div class="row sb"><button class="b w" data-save>Shrani akorde</button>${ch ? '<button class="b bad" data-del>Izbriši</button>' : ''}</div>`, { click(b) {
    if (!b?.dataset) return; if ('del' in b.dataset) { put(id, { ch: null }); shut(); toast('Akordi so izbrisani.', () => put(id, { ch })); return; }
    if (!('save' in b.dataset)) return; const { p, bad } = fromText($('ch-t').value);
    if (bad.length) { $('ch-s').textContent = 'Ne razumem: ' + bad.slice(0, 5).join(', '); return; } if (!p.length) { $('ch-s').textContent = 'Vpiši vsaj en takt.'; return; }
    put(id, { ch: { k: +$('ch-k').value, m: +$('ch-m').value, bpm: ch?.bpm || 100, p, tip: ch?.tip || '', src: 'm' } }); shut(); toast('Akordi so shranjeni.');
  } });
  $('ch-t').value = ch ? toText(ch) : ''; $('ch-k').value = k0; $('ch-m').value = ch?.m || 4;
}
