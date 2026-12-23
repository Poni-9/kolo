// Kaj vprašati Gemini in kako razumeti odgovor. Vse gre v paketih, da brezplačni klici zadoščajo.
import { S, song, songs, mine, sugs, gone, cats, CATS, same, norm, stage, step } from './store.js';
import { parseKey, parseChord, KEYS } from './theory.js';
import { ask } from './gemini.js';
import { PATTERNS } from './patterns.js';

const str = { type: 'STRING' }, int = { type: 'INTEGER' }, yes = { type: 'BOOLEAN' };
const arr = items => ({ type: 'ARRAY', items }), obj = p => ({ type: 'OBJECT', properties: p, required: Object.keys(p), propertyOrdering: Object.keys(p) });
const rows = r => (Array.isArray(r) ? r : r?.songs || r?.items || []).filter(x => x && typeof x === 'object');

const WHO = 'Pomagaš slovenskemu pianistu, ki igra po posluhu in improvizira. Vzor mu je Dawson Hull (@hullnotes): močna leva roka, stride, polni akordi, znane melodije v vseh tonalitetah. Kar mu pišeš, naj bo v naravni slovenščini, spodobno in v drugi osebi ednine (tikaj ga).';
const TASTE = 'Dobra izvedba je živ pianist, ki pesem igra po svoje: improvizacija, bogata leva roka, stride, ragtime, boogie, jazz, gospel ali velika balada, z energijo in vau učinkom. Slabe so vadnice, Synthesia, karaoke, poenostavljene in otroške izvedbe, uspavanke in glasba za ozadje.';
const BANG = 'Hoče BENGERJE: komade, ki jih vsi prepoznajo v prvih treh sekundah, z močnim refrenom ali rifom, ob katerih ljudje v sobi dvignejo glavo in zapojejo zraven, in ki na klavirju z močno levo roko zvenijo hudo. Brez dolgočasnih, povprečnih in manj znanih pesmi. Balada samo, če je legendarna in ima velik vrhunec.';
const KEYQ = 'key: izvirna tonaliteta najbolj znanega posnetka v angleškem zapisu, npr. "Ab major" ali "F# minor". Če nisi prepričan, "".';
const LVLQ = 'lvl: 1 do 5, kako zahtevna je po posluhu, z melodijo v desni in preprosto levo (1: do pet akordov in spevna melodija, 3: več menjav ali hitrejši ritem, 5: virtuozna).';
const catq = () => 'cat: ena od: ' + [...new Set([...CATS, ...cats().map(c => c[0]).filter(c => c !== 'Moje')])].join(', ') + '.';

const line = L => L.map(s => s.t + (s.b ? ' (' + s.b + ')' : '')).join('; ');
function nope() {
  const G = gone(), of = w => G.filter(s => (s.del || 's') === w).slice(-40).map(s => s.t).join('; '), a = of('s'), k = of('k'), p = of('p');
  return (a ? `Niso mu všeč, ne predlagaj ne njih ne podobnih: ${a}.\n` : '') + (k ? `Po njegovem na klavirju ne delujejo, zato ne predlagaj pesmi z isto težavo: ${k}.\n` : '') + (p ? `Te že predobro pozna, podobne so v redu: ${p}.\n` : '');
}
const badv = () => (S.bad.length ? ` Te izvedbe mu niso bile všeč: ${S.bad.slice(-15).map(x => x.t + ' [' + x.c + ']').join('; ')}.` : '');
const liked = () => line([...mine()].sort((a, b) => (b.fav || 0) - (a.fav || 0) || (b.a || 0) - (a.a || 0)).slice(0, 40));

export function cat(x) {
  const n = norm(x), own = cats().map(c => c[0]).find(c => norm(c) === n) || CATS.find(c => norm(c) === n); if (own) return own;
  return /christ|bozic/.test(n) ? 'Božične' : /film|movie|musical|sound/.test(n) ? 'Filmske' : /slov|narod/.test(n) ? 'Slovenske' : /rock|metal/.test(n) ? 'Rock' : /jazz|swing|blues/.test(n) ? 'Jazz' : /klas|class/.test(n) ? 'Klasika' : /ever|vecn|oldie/.test(n) ? 'Večne' : 'Pop';
}
const clean = x => ({ t: String(x.title || '').trim().slice(0, 90), b: String(x.by || '').trim().slice(0, 70), c: cat(x.cat), k: parseKey(x.key), ks: parseKey(x.key) < 0 ? '' : 'g', ...(+x.lvl >= 1 && +x.lvl <= 5 ? { e: Math.round(+x.lvl) } : {}), ...(x.why ? { why: String(x.why).trim().replace(/\.$/, '').slice(0, 70) } : {}) });

// Novi bengerji za poslušanje: en klic, veliko pesmi
export async function suggest({ n = 20, wish = '' } = {}) {
  const r = await ask({
    text: `${WHO}\nIšče nove komade za svoj repertoar.\n${BANG}\n${wish ? `Tokrat hoče: ${wish}. To ima prednost pred vsem drugim.\n` : `Mešaj zvrsti, obdobja in jezike, vmes naj bo tudi kakšna slovenska ali balkanska. Igra na ${stage()}. stopnji od petih, zato naj ima vsaj polovica pesmi lvl največ ${Math.min(5, stage() + 1)}.\n`}Všeč so mu: ${liked() || 'znane, spevne pesmi'}.\n${nope()}Teh ne predlagaj, ker jih že ima: ${[...songs(), ...sugs()].map(s => s.t).join('; ')}.\nVrni ${n} različnih resničnih pesmi. by: izvajalec, po katerem je najbolj znana. ${catq()} ${KEYQ} ${LVLQ} why: največ 6 slovenskih besed, zakaj je to na klavirju benger.`,
    schema: arr(obj({ title: str, by: str, cat: str, key: str, lvl: int, why: str })),
  });
  return rows(r).filter(x => x.title).map(clean).filter((x, i, L) => !same(x.t, x.b, songs(), true) && !same(x.t, x.b, sugs(), true) && !same(x.t, x.b, gone(), true) && L.findIndex(y => norm(y.t) === norm(x.t)) === i);
}

// Želja iz polja Dodaj: naslovi, opis ali posnet glas
export async function wish(text, audio) {
  const r = await ask({
    parts: audio ? [{ inlineData: { mimeType: 'audio/wav', data: audio } }] : [],
    text: `${WHO}\nNa svoj seznam želi dodati pesmi. ${audio ? 'Željo je povedal na posnetku, v slovenščini, naslovi so lahko tuji.' : `Napisal je: """${text}"""`}\nČe je naštel naslove, vrni točno te pesmi v istem vrstnem redu in popravi tipkarske napake. Če je povedal količino in vrsto, vrni natanko toliko pesmi. Če je povedal samo vrsto, vrni 5. Največ 40.\nKjer izbiraš ti: ${BANG}\n${nope()}Pri opisnih željah ne ponavljaj teh, ker jih že ima: ${mine().map(s => s.t).join('; ') || '-'}.\nheard: njegova želja kot besedilo. by: izvajalec, po katerem je pesem najbolj znana. ${catq()} ${KEYQ} ${LVLQ} Če prosi za lahke ali enostavne, vrni samo take z lvl 1.`,
    schema: obj({ heard: str, songs: arr(obj({ title: str, by: str, cat: str, key: str, lvl: int })) }),
  });
  return { heard: String(r?.heard || ''), list: rows(r).filter(x => x.title).slice(0, 40).map(clean) };
}

// Kateri skladbi pripadajo posnetki (všečki, kanali pianistov)
export async function identify(V) {
  const r = await ask({
    fast: true,
    text: `YouTube posnetki, po en v vrstici: številka | naslov | kanal\n${V.map((v, i) => `${i} | ${v.t} | ${v.c}`).join('\n')}\n\nZa vsakega vrni: n (številka), song (true, če je to izvedba ene same prepoznavne pesmi ali skladbe; false za govor, vadnice, mešanice več pesmi, potopise in reklame), title (samo naslov pesmi, brez izvajalca in besed kot "piano cover"), by (izvirni izvajalec ali skladatelj, ne pianist), cat, key, hit (0–10, kako znana in udarna je pesem), lvl. ${catq()} ${KEYQ} ${LVLQ}`,
    schema: arr(obj({ n: int, song: yes, title: str, by: str, cat: str, key: str, hit: int, lvl: int })),
  });
  return rows(r).filter(x => x.song && x.title && V[x.n]).map(x => ({ ...clean(x), hit: +x.hit || 0, v: V[x.n] }));
}

// Izbor najboljših izvedb za več pesmi v enem klicu
export async function choose(batch) {
  const r = await ask({
    fast: true,
    text: `${WHO} ${TASTE}${badv()}\nPri vsaki pesmi izberi največ 3 najboljše klavirske izvedbe med zadetki. Zadetek mora biti res ta pesem. Če ni dobrega, vrni prazen seznam.\n${batch.map((b, i) => `\nPESEM ${i}: ${b.s.t}${b.s.b ? ' (' + b.s.b + ')' : ''}\n${b.L.map(v => `${v.i} | ${v.t} | ${v.c} | ${v.d ? Math.round(v.d / 6) / 10 + ' min' : ''} | ${v.w || 0} ogledov`).join('\n')}`).join('\n')}`,
    schema: arr(obj({ n: int, ids: arr(str) })),
  });
  return batch.map((b, i) => { const x = rows(r).find(y => +y.n === i); return (x?.ids || []).map(id => b.L.find(v => v.i === id)).filter(Boolean).slice(0, 3); });
}

// Izvirne tonalitete za več pesmi hkrati, kot drugo mnenje k zaznanim
export async function keysOf(L) {
  const r = await ask({
    text: `Za vsako pesem napiši tonaliteto najbolj znanega studijskega posnetka (zveneča višina, ne prijemi s kapodastrom ali poenostavljene note). key v angleškem zapisu, npr. "Ab major" ali "F# minor". sure: true samo, če jo res poznaš.\n${L.map((s, i) => `${i} | ${s.t} | ${s.b}`).join('\n')}`,
    schema: arr(obj({ n: int, key: str, sure: yes })),
  });
  return rows(r).map(x => ({ s: L[x.n], k: parseKey(x.key), sure: !!x.sure })).filter(x => x.s && x.k >= 0);
}

// Akordi pesmi v izvirni tonaliteti; aplikacija jih sama prenese v katerokoli
export async function chart(s) {
  const r = await ask({
    text: `${WHO}\nNapiši akorde pesmi "${s.t}"${s.b ? ` (${s.b})` : ''} v izvirni tonaliteti${s.k >= 0 && s.ks === 'm' ? `, ki je ${KEYS[s.k].n} ${KEYS[s.k].mol ? 'mol' : 'dur'} (slovenski zapis)` : ''}.\nsure: false, če pesmi ne poznaš dovolj dobro. key v angleškem zapisu. beats: dobe v taktu (2, 3 ali 4). bpm: tempo. parts: največ 5 različnih delov (Uvod, Kitica, Predrefren, Refren, Most), vsak del ima bars: en niz na takt, akordi v angleškem zapisu (B je H, Bb je B), več akordov v taktu loči s presledkom, npr. ["C","G/B","Am F"]. Največ 16 taktov na del. first: prvi ton melodije, angleško. tip: en slovenski stavek, kako jo na klavirju narediti udarno. Besedila pesmi ne navajaj.`,
    schema: obj({ sure: yes, key: str, beats: int, bpm: int, first: str, tip: str, parts: arr(obj({ name: str, bars: arr(str) })) }),
  });
  const k = parseKey(r?.key), parts = (Array.isArray(r?.parts) ? r.parts : []).slice(0, 6).map(p => ({ n: String(p.name || 'Del').slice(0, 24), c: (p.bars || []).slice(0, 32).map(b => String(b).split(/[\s|]+/).filter(x => parseChord(x)).join(' ')).filter(Boolean) })).filter(p => p.c.length);
  if (k < 0 || !parts.length) throw new Error('Gemini te pesmi ne pozna dovolj dobro. Akorde lahko vpišeš sam.');
  return { k, m: [2, 3, 4].includes(+r.beats) ? +r.beats : 4, bpm: Math.min(240, Math.max(40, +r.bpm || 100)), p: parts, tip: String(r.tip || '').slice(0, 220), sure: r.sure ? 1 : 0, src: 'g' };
}

// Gemini posluša izvedbo: kaj počneta roki, v celoti in po odsekih. Odseki dajo vadnici po izvedbi smiselne fraze.
const secs = x => { const m = String(x ?? '').match(/^(?:(\d+):)?(\d+):(\d\d)/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : /^\d+(\.\d+)?s?$/.test(String(x)) ? parseFloat(x) : -1; };
export async function listen(v, s) {
  const to = Math.min(v.d || 300, 360), r = await ask({
    parts: [{ fileData: { fileUri: 'https://www.youtube.com/watch?v=' + v.i }, videoMetadata: { startOffset: '0s', endOffset: Math.floor(to) + 's' } }], config: { mediaResolution: 'MEDIA_RESOLUTION_LOW' }, wait: 150000,
    text: `${WHO}\nTo je klavirska izvedba "${v.t}"${s ? ` (pesem ${s.t})` : ''}. Pianist, ki igra po posluhu, se jo hoče naučiti. Opiši samo, kar res slišiš in vidiš. Če ne slišiš klavirja, to povej v left.\nstyle: slog v 2 do 4 slovenskih besedah. pattern: najbližji vzorec leve roke: ${PATTERNS.map(p => p.id).join(', ')} ali drugo. left: v dveh ali treh kratkih slovenskih stavkih, kaj igra leva roka (kje je bas, kje akordi, razpon, ritem). right: en stavek o desni roki. practice: en stavek, kako to vaditi po korakih. energy: 1 do 5.\nparts: odseki izvedbe po vrsti (uvod, kitica, refren, most, konec), največ 14, vsak vsaj 6 sekund. at: začetek odseka kot M:SS. name: kratko slovensko ime. left in right: v enem kratkem slovenskem stavku, kaj v tem odseku igra leva in kaj desna roka. chords: akordi odseka po vrsti, kot zvenijo v tej izvedbi, v angleškem zapisu, ločeni s presledkom, največ 12; če nisi prepričan, "".`,
    schema: obj({ style: str, pattern: str, left: str, right: str, practice: str, energy: int, parts: arr(obj({ at: str, name: str, left: str, right: str, chords: str })) }),
  });
  if (!r?.left) throw new Error('Gemini te izvedbe ni mogel poslušati.');
  const d = (Array.isArray(r.parts) ? r.parts : []).map(p => [secs(p.at), String(p.name || 'Del').slice(0, 24), String(p.left || '').slice(0, 200), String(p.right || '').slice(0, 200), String(p.chords || '').split(/[\s,|]+/).filter(parseChord).slice(0, 12).join(' ')]).filter(p => p[0] >= 0 && p[0] < to - 3).sort((a, b) => a[0] - b[0]).filter((p, i, L) => !i || p[0] - L[i - 1][0] > 2).slice(0, 14); if (d.length && d[0][0] > 4) d.unshift([0, 'Začetek', '', '', '']); else if (d.length) d[0][0] = 0;
  return { style: String(r.style || '').slice(0, 60), p: PATTERNS.some(p => p.id === r.pattern) ? r.pattern : '', left: String(r.left).slice(0, 500), right: String(r.right || '').slice(0, 240), try: String(r.practice || '').slice(0, 300), e: Math.min(5, Math.max(1, +r.energy || 3)), d: d.length > 1 ? d : [] };
}
// Zamisel za lastno priredbo: po delih pesmi, na stopnji, ki jo pianist že zmore
export async function arrange(s) {
  const r = await ask({ text: `${WHO}\nPredlagaj mu, kako naj pesem "${s.t}"${s.b ? ` (${s.b})` : ''} na klavirju naredi po svoje. Igra na ${stage()}. stopnji od petih (1: par akordov in miren bas, 3: stride in bogatejši akordi, 5: virtuozno), zato naj bo izvedljivo.\nparts: štirje ali pet delov po vrsti (npr. Uvod, Kitica, Refren, Vrhunec, Konec). Pri vsakem idea: en kratek konkreten stavek, kaj naredi leva ali desna roka, brez splošnih nasvetov. Besedila pesmi ne navajaj.`, schema: obj({ parts: arr(obj({ name: str, idea: str })) }) });
  const L = rows(r?.parts || r).filter(p => p.name && p.idea).slice(0, 5).map(p => [String(p.name).slice(0, 24), String(p.idea).slice(0, 220)]); if (!L.length) throw new Error('Gemini tokrat ni imel dobre ideje. Poskusi še enkrat.'); return L;
}
// Učitelj: posluša njegov posnetek. Meritve dobi že narejene, da številk ne ugiba.
export async function critique(data, s, f, r) {
  const at = x => { x = Math.round(x); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); }, l = s ? step(s) : 0;
  const m = [f.bpm ? `tempo ${f.bpm}` : '', f.stops.length ? `ustavi se pri ${f.stops.slice(0, 5).map(x => at(x[0])).join(', ')}` : 'nikjer se ne ustavi', Math.abs(f.drift) > 0.05 ? `proti koncu ${f.drift > 0 ? 'pospeši' : 'upočasni'}` : '', f.dyn != null ? `razpon glasnosti ${Math.round(f.dyn)} dB` : ''].filter(Boolean).join('; ');
  const x = await ask({ parts: [{ inlineData: { mimeType: 'audio/wav', data } }], wait: 120000,
    text: `${WHO}\nTo je njegov lastni posnetek${s ? ` pesmi "${s.t}"${s.b ? ` (${s.b})` : ''}` : ''}, posnet s telefonom ob klavirju. Igra na ${stage()}. stopnji od petih${s ? `, pri tej pesmi je opravil ${l} korakov od osmih (1 melodija, 2 bas in akordi, 3 obe roki, 4 cela brez ustavljanja, naprej bogatenje)` : ''}. Izmerjeno je že: ${m}. Teh številk ne ponavljaj in jim ne ugovarjaj.\nPovej, česar meritve ne vidijo: ali melodija izstopa nad akordi, kako zveni leva roka, ali se refren loči od kitice, ali kje zveni napačen ton. Bodi neposreden in iskren, brez olepševanja in splošnih pohval. Če česa ne slišiš zanesljivo, tega ne trdi. Če to ni klavir, to povej v fix.\ngood: en kratek stavek, kaj že drži. fix: ena stvar, ki bi izvedbo najbolj izboljšala. how: v enem ali dveh stavkih, kako naj jo vadi naslednjih pet minut, primerno njegovi stopnji. at: sekunda, kjer se to najbolj sliši, ali -1.`,
    schema: obj({ good: str, fix: str, how: str, at: int }) });
  if (!x?.fix) throw new Error('Gemini posnetka ni mogel oceniti. Poskusi še enkrat.'); const t = +x.at;
  return { good: String(x.good || '').slice(0, 240), fix: String(x.fix).slice(0, 300), how: String(x.how || '').slice(0, 400), at: t >= 0 && t < r.d ? Math.round(t) : -1 };
}
export { TASTE };
