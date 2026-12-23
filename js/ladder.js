// Učenje pesmi po korakih: štirje, da jo znaš, in štirje, da je tvoja. Ista razlaga na strani pesmi in v vodeni vaji.
import { S, dev, song, put, piano, vids, ease, stage, step, esc } from './store.js';
import { KEYS, FIFTHS, mod } from './theory.js';
import { pattern } from './patterns.js';
import { STEPS, LEFT, RIGHT, sk, climb, taskNow, taskText, otherTask } from './skills.js';
import { rates } from './trainer.js';
import { setKey } from './home.js';
import { arrange } from './brain.js';
import { lessonFor } from './learn.js';
import { ic, go, toast } from './ui.js';

// Vzorec in tehnika za to pesem: s tvoje stopnje, prednost ima tisto, kar že gre; pri isti pesmi ostane isto
const steady = (L, g, s) => { const A = L.filter(x => x.lv <= Math.max(2, stage()) && x.lv > 1 && (g === 'd' || (s.ch?.m === 3) === (x.beats === 3))), K = A.filter(x => sk(g + ':' + x.id).l > 1), P = K.length ? K : A.length ? A : L; let h = 7; for (const c of s.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return P[h % P.length]; };
// Sosednja tonaliteta po kvintnem krogu, vsakič druga
export const near = s => { const k = s.k >= 0 ? s.k : S.dev.ck, i = FIFTHS.indexOf(k % 12), n = s.nk || 0, d = [1, -1, 2, -2, 3, -3, 6][n % 7]; return FIFTHS[mod(i + d, 12)] + (k > 11 ? 12 : 0); };
// Najbližja lahka tonaliteta, kadar ima original veliko predznakov
const easier = k => KEYS.filter(x => x.mol === KEYS[k].mol && x.acc < 2).sort((a, b) => far(a.i, k) - far(b.i, k))[0].i, far = (a, b) => Math.min(mod(a - b, 12), mod(b - a, 12));
const where = k => `${KEYS[k].n}-${KEYS[k].mol ? 'molu' : 'duru'}`;
export function guide(s, i) {
  const o = s.k >= 0 ? s.k : S.dev.ck, P = i === 4 ? steady(LEFT, 'l', s) : null, T = i === 5 ? steady(RIGHT, 'd', s) : null, K = i === 6 ? near(s) : o;
  // Katera stopnja vadnice pokaže ta korak
  const show = lessonFor(s, i, K) ? [['uci', ['Odpri vadnico', 'Vadnica: bas in akordi', 'Vadnica: samo leva', 'Vadnica: cela pesem', 'Vadnica: nova leva', 'Vadnica: polna desna', `Vadnica v ${KEYS[K].full}u`][i]]] : [];
  const light = i < 4 && stage() < 3 && s.k >= 0 && KEYS[o].acc > 3 ? [['dur', `Lažje v ${KEYS[easier(o)].full}u`, easier(o)]] : [];
  const orig = vids(s).some(v => v.o), G = [
    { t: `Zavrti ${orig ? 'izvirnik' : 'posnetek'}, nato melodijo z desno poišči na uho v ${where(o)}. Ena fraza, ustavi, zapoj, zaigraj.`, g: 'Kitica in refren z desno roko.', a: [...(orig ? [['orig', 'Izvirnik']] : []), ...(piano(s).length || !orig ? [['posn', orig ? 'Na klavirju' : 'Posnetek']] : []), ['dur', `Igraj v ${KEYS[o].full}u`]] },
    { t: 'Leva igra samo osnovni ton, desna akord. Menjavo najprej ujemi na uho, nato jo preveri v akordih.', g: 'Igraš zraven spremljave in ujameš vsako menjavo.', a: [['akordi', 'Akordi'], ['sprem', 'Spremljava']] },
    { t: 'Desna melodija, leva en bas na vsak akord. Počasi: najprej kitica, nato refren.', g: 'Kitica in refren z obema rokama.', a: [['akordi', 'Akordi'], ['posn', 'Posnetek']] },
    { t: 'Od začetka do konca. Če zgrešiš, igraj naprej in napako popravi šele po koncu.', g: 'Cela pesem v enem kosu.', a: [['snemaj', 'Posnemi se'], ['posn', 'Posnetek']] },
    { t: `V levi zdaj igraj: ${P?.v}. Najprej samo leva čez akorde, nato dodaj melodijo.`, g: 'Refren teče, ne da bi mislil na levo.', a: [['vaja', 'Vadi vzorec', P?.id], ['leva', 'Čez akorde pesmi', P?.id]] },
    { t: `Kitica ostane preprosta, refren zaigraj ${T?.v}.`, g: 'Refren zveni večji od kitice.', a: [['desna', 'Pokaži mi', T?.id]] },
    { t: `Zaigraj jo v ${where(K)}. Misli v stopnjah, ne v črkah.`, g: 'Cela pesem v novi tonaliteti.', a: [['dur', `Igraj v ${KEYS[K].full}u`, K], ['akordi', 'Akordi']] },
    { t: 'Miren uvod, preprosta kitica, velik refren, tih konec. Ena stvar naj bo taka, kot je ni na nobenem posnetku.', g: 'Posnetek, ki bi ga pokazal prijatelju.', a: [['snemaj', 'Posnemi se'], ['ideja', 'Daj mi idejo']] },
  ][i]; return { ...G, a: [...show, ...G.a, ...light] };
}
export const card = (s, i, rate = true) => { const x = guide(s, i); return `<p>${x.t}</p><p class="m">Cilj: ${x.g[0].toLowerCase() + x.g.slice(1)}</p>${i === 7 && s.idea ? `<div class="kart ideja">${s.idea.map(([d, t]) => `<p><b>${esc(d)}:</b> ${esc(t)}</p>`).join('')}<p class="m">Predlagal Gemini.</p></div>` : ''}<div class="row">${x.a.map(([a, n, v]) => `<button class="b" data-do="${a}"${v != null ? ` data-v="${v}"` : ''}>${n}</button>`).join('')}</div>${rate ? `<div class="ocena"><span>Kako gre?</span>${rates()}</div>` : ''}`; };
// Orodja korakov
export async function act(b, id) {
  const s = song(id), a = b.dataset.do, v = b.dataset.v; dev({ cs: id });
  if (a === 'uci') { const i = b.closest('.kor') ? open : Math.min(7, step(s)); go('uci', { id, ...lessonFor(s, i, near(s)) }); }
  else if (a === 'orig') go('pesem', { id, tab: 'posn', play: 'o' });
  else if (a === 'posn') { if (!piano(s).length) return go('pesem', { id, tab: 'posn' }); go('pesem', { id, tab: 'posn', play: 1 }); }
  else if (a === 'akordi') { if (s.k >= 0 && step(s) < 6) setKey(s.k); go('pesem', { id, tab: 'akordi' }); }
  else if (a === 'sprem' || a === 'leva') { dev({ pat: a === 'leva' ? v : 'kvinta' }); if (s.k >= 0) setKey(s.k); go('pesem', { id, tab: 'akordi', band: 1 }); }
  else if (a === 'vaja') go('vaja', { p: v }); else if (a === 'desna') go('vaja', { d: v }); else if (a === 'barva') go('vaja', { b: v });
  else if (a === 'dur') { const k = v != null ? +v : s.k >= 0 ? s.k : S.dev.ck; setKey(k); toast(`Igraš v ${KEYS[k].full}u.`); }
  else if (a === 'snemaj') go('pesem', { id, tab: 'moje', rec: 1 });
  else if (a === 'ideja') { b.disabled = true; b.textContent = 'Gemini razmišlja …'; try { put(id, { idea: await arrange(song(id)) }); return true; } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Daj mi idejo'; } }
}
export function rated(id, g) { const was = step(song(id)), n = climb(id, g); if (was === 6 && g === 2) put(id, { nk: (song(id).nk || 0) + 1 }); return n > was ? (n === 4 ? 'Znaš jo. Zdaj jo narediš po svoje.' : n > 7 ? 'V prstih. Kolo jo vrača z novimi nalogami.' : `Naprej: ${STEPS[n]}.`) : g === 1 ? 'Skoraj. Jutri še enkrat, malo počasneje.' : 'Vzemi manjši kos: eno frazo ali dva takta.'; }

// Zavihek Učenje na strani pesmi
let open = -1, shown = '', note = '';
export function learn(E, s, full) {
  const l = step(s); if (shown !== s.id || full) { if (shown !== s.id) note = ''; open = Math.min(l, 7); shown = s.id; }
  const row = i => { const on = i === open; return `<div class="kor ${i < l ? 'je' : i === l ? 'zdaj' : ''}"><button data-o="${i}" aria-expanded="${on}"><span class="st">${i < l ? ic('kljukica') : i + 1}</span><b>${STEPS[i][0].toUpperCase() + STEPS[i].slice(1)}</b></button>${on ? `<div class="v">${card(s, i)}${i !== l ? `<button class="b" data-tu="${i}">${i < l ? 'Vrni me na ta korak' : 'Sem že tukaj'}</button>` : ''}</div>` : ''}</div>`; };
  const t = l > 3 && S.dev.cs === s.id ? taskNow(s) : null; // naloga, ki jo je dalo kolo
  E.innerHTML = `${t ? `<div class="kart"><p>${taskText(t)}</p><div class="row"><button class="b" data-do="vaja" data-v="${t.l}">Pokaži levo</button><button class="b" data-do="${t.b ? 'barva' : 'desna'}" data-v="${t.b || t.d}">${t.b ? 'Pokaži akorde' : 'Pokaži desno'}</button><button class="b" data-druga>Druga naloga</button></div></div>` : ''}<p class="m" style="margin-top:14px">Težavnost ${ease(s)} od 5.${l > 7 ? ' V prstih: kolo jo vrača z novimi nalogami.' : l > 3 ? ' Znaš jo, zdaj jo delaš po svoje.' : ''}</p><p class="m" id="u-s" role="status">${esc(note)}</p><div class="sek kratek"><h2>Da jo znaš</h2>${[0, 1, 2, 3].map(row).join('')}</div><div class="sek kratek"><h2>Da je tvoja</h2>${[4, 5, 6, 7].map(row).join('')}</div>`;
  E.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.o) { open = open === +d.o ? -1 : +d.o; learn(E, song(s.id)); }
    else if ('druga' in d) { otherTask(s); document.dispatchEvent(new CustomEvent('naloga')); learn(E, song(s.id)); }
    else if (d.tu) { climb(s.id, null, +d.tu); note = ''; learn(E, song(s.id), true); } else if (d.do) { if (await act(b, s.id)) learn(E, song(s.id)); }
    else if (d.gr) { if (open !== step(song(s.id)) && open < step(song(s.id))) { note = 'Ta korak si že opravil.'; learn(E, song(s.id)); return; } if (open > step(song(s.id))) climb(s.id, null, open); const l = Math.min(7, step(song(s.id))); note = rated(s.id, +d.gr); learn(E, song(s.id), true); document.dispatchEvent(new CustomEvent('korak', { detail: { id: s.id, g: +d.gr, l } })); }
  };
}
