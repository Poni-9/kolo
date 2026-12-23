// Desna roka in barve akordov: ista melodija v desetih tehnikah, isti akordi prej in potem.
// Melodije so ljudske ali starejše od sto let, zato so proste.
import { mod, KEYS, parseChord, moveChord, intervals } from './theory.js';

// Zapis melodije: takti so ločeni s črto, ton je stopnja/dobe (brez dob ena), r je pavza, 0 in manj je pod toniko
const TUNE = {
  oda: { n: 'Oda radosti', m: 4, bpm: 100, c: 'C|G7|Am|C G|C|G/B|Am|G C', b: '3 3 4 5|5 4 3 2|1 1 2 3|3/1.5 2/.5 2/2|3 3 4 5|5 4 3 2|1 1 2 3|2/1.5 1/.5 1/2' },
  svetniki: { n: 'When the Saints', m: 4, bpm: 132, c: 'C|C|C|C|C|C|C|G7|G7|C|C7|F|Fm|C|G7|C', b: 'r 1 3 4|5/4|r 1 3 4|5/4|r 1 3 4|5/2 3/2|1/2 3/2|2/4|r 3 3 2|1/3 1|3/2 5 5|5 4/3|r/2 3 4|5/2 3/2|1/2 2/2|1/4' },
  milost: { n: 'Amazing Grace', m: 3, bpm: 84, c: 'C|C|C|F|C|C|Am|G7|G7|C|C7|F|C|Am|G7|C', b: 'r/2 -2|1/2 3/.5 1/.5|3/2 2|1/2 -1|-2/2 -2|1/2 3/.5 1/.5|3/2 2|5/3|r/2 3|5/2 3/.5 1/.5|3/2 2|1/2 -1|-2/2 -2|1/2 3/.5 1/.5|3/2 2|1/3' },
};
export const TUNES = Object.entries(TUNE).map(([id, t]) => ({ id, ...t, c: t.c.split('|'), b: t.b.split('|').map(b => { let at = 0; return b.split(' ').map(x => { const [d, l] = x.split('/'), len = l ? +l : 1, r = [at, d === 'r' ? null : +d, len]; at += len; return r; }).filter(x => x[1] != null); }) }));
export const tune = id => TUNES.find(t => t.id === id);

const steps = k => (KEYS[k].mol ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]);
const home = k => 65 + mod(KEYS[k].pc - 5, 12); // tonika melodije med F4 in E5
export const tone = (d, k) => home(k) + 12 * Math.floor((d - 1) / 7) + steps(k)[mod(d - 1, 7)];
const has = (c, m) => intervals(c.q).some(x => mod(c.r + x - m, 12) === 0);
export const chordsAt = (list, k) => list.map(b => b.split(' ').map(x => moveChord(parseChord(x), 0, k)));
// Prvi akordni ton na želeni razdalji pod melodijo, sicer ton lestvice
const under = (e, L, d) => { const n = has(e.c, e.m) && L.find(x => has(e.c, e.m - x)); return n ? e.m - n : tone(e.g + d, e.k); };
const inner = (e, count, from = 3, to = 11) => { const out = []; for (let n = from; n <= to && out.length < count; n++) if (has(e.c, e.m - n) && (!out.length || n - out[out.length - 1] > 2)) out.push(n); return out.map(n => e.m - n); };
const one = (e, v = 0.8) => [e.t, e.m, e.d * 0.95, v];
const low = e => home(e.k) < 72; // nizka melodija gre pri debelejših tehnikah oktavo višje
const lift = (e, on) => (on ? { ...e, m: e.m + 12, g: e.g + 7 } : e);

// Vsaka tehnika dobi takt melodije in vrne note [doba, višina, trajanje, jakost, predložek]
const TECH = {
  sama: B => B.map(e => one(e)),
  terce: B => B.flatMap(e => [one(e), [e.t, under(e, e.s ? [3, 4, 5] : [], -2), e.d * 0.95, 0.56]]),
  sekste: B => B.map(e => lift(e, home(e.k) < 69)).flatMap(e => [one(e), [e.t, under(e, e.s ? [8, 9, 7] : [], -5), e.d * 0.95, 0.56]]),
  oktave: B => B.map(e => lift(e, low(e))).flatMap(e => [one(e, 0.82), [e.t, e.m - 12, e.d * 0.95, 0.66]]),
  akordi: B => B.flatMap(e => [one(e, 0.84), ...(e.s ? inner(e, 2).map(m => [e.t, m, e.d * 0.9, 0.48]) : [])]),
  predlozki: B => B.flatMap(e => [...(e.s ? [[e.t, e.m - 1, 0.1, 0.5, 1]] : []), one(e, 0.82)]),
  polnila: B => B.flatMap(e => { if (e.d < 2) return [one(e)]; const L = []; for (let n = 3; n < 15 && L.length < 3; n++) if (has(e.c, e.m + n)) L.push(e.m + n); const up = [L[0], L[1], L[2], L[1]], out = [[e.t, e.m, 1.4, 0.82]]; for (let t = 1, i = 0; t < e.d - 0.01; t += 0.5, i++) out.push([e.t + t, up[i % 4], 0.45, 0.46]); return out; }),
  sinkope: B => { const L = B.map(e => ({ ...e })); L.forEach((e, i) => { const p = L[i - 1]; if (p && e.t % 2 === 0 && p.t + p.d === e.t && p.d >= 1) { p.d -= 0.5; e.t -= 0.5; e.d += 0.5; } }); return L.map(e => one(e)); },
  teki: B => B.flatMap(e => { if (e.d < 2 || e.next == null) return [one(e)]; const P = KEYS[e.k].mol ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], L = []; for (let m = e.next - 1; L.length < 4; m--) if (P.includes(mod(m - KEYS[e.k].pc, 12))) L.unshift(m); return [[e.t, e.m, e.d - 1.05, 0.82], ...L.map((m, i) => [e.t + e.d - 1 + i / 4, m, 0.24, 0.5 + i * 0.06])]; }),
  polni: B => B.map(e => lift(e, low(e))).flatMap(e => [one(e, 0.86), [e.t, e.m - 12, e.d * 0.95, 0.66], ...(e.s ? inner(e, 2, 3, 9).map(m => [e.t, m, e.d * 0.9, 0.5]) : [])]),
};
// Melodija v dani tonaliteti in tehniki, po taktih
export function right(T, id, k) {
  const C = chordsAt(T.c, k), all = T.b.map((b, i) => b.map(([t, g, d]) => ({ t, g, d, k, m: tone(g, k), c: C[i][Math.min(C[i].length - 1, Math.floor(t / (T.m / C[i].length)))], s: T.m === 3 ? t === 0 : t % 2 === 0 }))), flat = all.flat();
  flat.forEach((e, i) => { e.next = flat[i + 1]?.m; }); return all.map(b => TECH[id]?.(b) || TECH.sama(b));
}

// Barve: a so navadni akordi, b isti z barvo; root: v prvi različici desna skače po osnovnih legah; up: od katerega takta naprej je pol tona višje
export const SHADES = {
  obrati: { a: 'C|F|G|C|Am|F|G|C', b: 'C|F|G|C|Am|F|G|C', root: 1 },
  sus: { a: 'C|G|Am|F|C|F|G|C', b: 'Csus4 C|Gsus4 G|Am|F|C|F|Gsus4 G|C' },
  nona: { a: 'C|G|Am|F|C|G|F|F', b: 'Cadd9|G|Am7|Fadd9|Cadd9|G|Fadd9|Fadd9' },
  stopnice: { a: 'C|G|Am|G|F|C|Dm|G', b: 'C|G/B|Am|C/G|F|C/E|Dm7|G' },
  septime: { a: 'C|Am|Dm|G|C|Am|Dm|G', b: 'Cmaj7|Am7|Dm7|G7|Cmaj7|Am7|Dm7|G7' },
  stranske: { a: 'C|Am|Dm|G|C|F|G|C', b: 'C E7|Am A7|Dm D7|G G7|C C7|F|G7|C' },
  mol4: { a: 'C|F|C|G|C|F|G|C', b: 'C|F Fm|C|G|C|F Fm|G|C' },
  dvepet: { a: 'C|C|F|G|C|C|G|C', b: 'C|Gm7 C7|F|Dm7 G7|C|Em7 A7|Dm7 G7|C' },
  zmanjsani: { a: 'C|Dm|G|Am|F|C|G7|C', b: 'C C#dim7|Dm|G G#dim7|Am|F F#dim7|C/G|G7|C' },
  dvig: { a: 'C|F|G|C|C|F|G|C', b: 'C|F|G|Ab7|Db|Gb|Ab7|Db', up: 3 },
};
// Najbližji obrat v eni roki: vsi toni akorda znotraj oktave
function close(c, mid) {
  const iv = [...new Set(intervals(c.q).slice(0, 4).map(x => x % 12))].sort((a, b) => a - b); let best = null, far = 1e9;
  for (let i = 0; i < iv.length; i++) for (const o of [48, 60, 72]) { const v = iv.map((x, j) => o + c.r + x + (j < i ? 12 : 0)).sort((a, b) => a - b), d = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - mid); if (d < far) { far = d; best = v; } }
  return best;
}
// Barve se vadijo v duru; iz mola gre v dur z istim osnovnim tonom
export function shade(id, on, k) {
  k %= 12; const S = SHADES[id], C = chordsAt((on ? S.b : S.a).split('|'), k); let last = 66;
  return { k, chords: C, key: C.map((_, i) => (on && S.up && i >= S.up ? (k + 1) % 12 : k)), right: C.map(L => L.flatMap((c, i) => {
    const len = 4 / L.length, v = S.root && !on ? intervals(c.q).slice(0, 3).map(x => 60 + c.r + x) : close(c, last); if (!(S.root && !on)) last = Math.min(70, Math.max(63, v.reduce((a, b) => a + b, 0) / v.length));
    return v.map((m, j) => [i * len, m, len * 0.94, j === v.length - 1 ? 0.6 : 0.46]);
  })) };
}

export const HOW = {
  'd:sama': ['Preden dodajaš, naj melodija poje. Fraze veži, na koncu fraze zadihaj.', 'Zapoj jo na glas, nato jo zaigraj tako, kot si jo zapel.'],
  'd:terce': ['Pod vsakim tonom melodije zveni ton terco nižje. Zgornji naj bo glasnejši.', 'Najprej igraj samo spodnji glas, nato oba skupaj.'],
  'd:oktave': ['Melodija v palcu in mezincu hkrati. Refren takoj zveni večji.', 'Zapestje naj bo prožno. Če boli, igraj počasneje in krajše.'],
  'd:sekste': ['Kot terce, le širše in topleje. V baladah zveni kot dvoglasno petje.', 'Drži isto razdaljo v roki in premikaj celo roko.'],
  'd:akordi': ['Na težke dobe pod melodijo dodaj dva tona akorda. Melodija ostane na vrhu.', 'Mezinec naj igra glasno, palec in kazalec tiho.'],
  'd:predlozki': ['Tik pred tonom zdrsni s poltona pod njim. Tako klavir zveni kot glas.', 'S črne tipke zdrsni z istim prstom, z bele uporabi sosednjega.'],
  'd:polnila': ['Ko melodija drži dolg ton, ga zapolni z razloženim akordom. Ko spet poje, se umakni.', 'Prešteješ dobe dolgega tona in vanje vstaviš osminke.'],
  'd:sinkope': ['Ton, ki bi prišel na tretjo dobo, pride pol dobe prej. Pesem dobi zagon.', 'Leva naj bo trda kot ura. Tolci z nogo in poj zraven.'],
  'd:teki': ['Na koncu fraze steci po petih tonih v naslednji ton. Pet tonov, ki se nikoli ne tepejo.', 'Najprej tek posebej, počasi, nato samo zadnje tri tone pred ciljem.'],
  'd:polni': ['Oktava in akord v njej, za zadnji refren. Uporabi redko, da ohrani moč.', 'Najprej prazna oktava, nato dodaj en notranji ton in šele potem drugega.'],
  'b:obrati': ['Roka ne skače: vsak naslednji akord je tisti obrat, ki je najbližje. Skupni ton ostane na mestu.', 'Pri vsaki menjavi povej, kateri ton ostane.'],
  'b:sus': ['Kvarta namesto terce zadrži napetost, nato jo spusti. Najbolje na peti stopnji pred refrenom.', 'Poslušaj, kako en sam ton zdrsne za stopnico navzdol.'],
  'b:nona': ['Akordu dodaj deveto stopnjo. Sodobna balada, brez jazzovskega okusa.', 'Desna naj nono drži na vrhu ali jo skrije ob terco.'],
  'b:stopnice': ['Bas gre po stopnicah navzdol, akordi zgoraj ostanejo. Vsak drugi akord je v obratu.', 'Najprej igraj samo bas in ga poj.'],
  'b:septime': ['Vsakemu akordu dodaj septimo. Zvok postane mehkejši in malo jazzovski.', 'Osnovni ton pusti levi, desna naj igra le terco, kvinto in septimo.'],
  'b:stranske': ['Pred vsak akord postavi njegovo dominanto. Zdi se, da pesem ves čas nekam pelje.', 'Vprašaj se: kateri septakord je kvinto višje od cilja?'],
  'b:mol4': ['Četrta stopnja iz dura zdrsne v mol, nato domov. Najbolj ganljiv premik v popu.', 'Spremeni se en sam ton, terca se zniža za polton.'],
  'b:dvepet': ['Do cilja pridi čez njegovo drugo in peto stopnjo. Osnova jazza, uporabna povsod.', 'Vadi samo zaporedje II, V, I, vsak dan v drugem duru.'],
  'b:zmanjsani': ['Med dva sosednja akorda vstavi zmanjšanega. Bas hodi po poltonih.', 'Zmanjšani akord so same male terce, zato obstajajo le trije.'],
  'b:dvig': ['Zadnji refren pol tona višje. Pred njim zaigraj dominanto nove tonalitete.', 'Najprej refren odigraj v novi tonaliteti, šele nato vadi prehod.'],
};
