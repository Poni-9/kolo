// Pot: stopnje, veščine, koraki pesmi in naloga ob izidu kolesa. Najprej lahke in lepe pesmi, nato vse težje.
import { S, dev, song, songs, mine, put, dirty, pick, ease, stage, step } from './store.js';
import { PATTERNS } from './patterns.js';
import { KEYS } from './theory.js';

export const LEFT = [...PATTERNS].sort((a, b) => a.lv - b.lv);
// Desna roka in barve akordov: oznaka, ime, kako se reče v nalogi, na kateri stopnji pride. Razlaga in zvok sta v right.js.
const row = ([id, n, v, lv]) => ({ id, n, v, lv });
export const RIGHT = [['sama', 'Melodija sama', 'samo melodija', 1], ['terce', 'Terce', 'v tercah', 2], ['oktave', 'Oktave', 'v oktavah', 2], ['sekste', 'Sekste', 'v sekstah', 3], ['akordi', 'Akord pod melodijo', 'z akordi', 3], ['predlozki', 'Predložki', 's predložki', 3], ['polnila', 'Polnila', 's polnili', 4], ['sinkope', 'Sinkope', 'sinkopirana', 4], ['teki', 'Pentatonski teki', 's teki', 4], ['polni', 'Oktava s polnim akordom', 'v polnih akordih', 5]].map(row);
export const COLORS = [['obrati', 'Najbližji obrati', 'najbližje obrate', 1], ['sus', 'Zadržani akordi', 'sus akorde', 2], ['nona', 'Dodana nona', 'add9 akorde', 2], ['stopnice', 'Bas po stopnicah', 'bas po stopnicah', 2], ['septime', 'Septakordi', 'septakorde', 3], ['stranske', 'Stranske dominante', 'stranske dominante', 3], ['mol4', 'Molova četrta stopnja', 'molovo četrto stopnjo', 3], ['dvepet', 'Dva, pet, ena', 'zaporedje II V I', 4], ['zmanjsani', 'Zmanjšani prehodi', 'zmanjšane prehode', 4], ['dvig', 'Dvig za pol tona', 'dvig za pol tona na koncu', 5]].map(row);
export const GROUPS = { l: ['Leva roka', LEFT], d: ['Desna roka', RIGHT], b: ['Barve akordov', COLORS] };
export const ALL = Object.entries(GROUPS).flatMap(([g, [, L]]) => L.map(x => ({ ...x, g, k: g + ':' + x.id })));
export const skill = k => ALL.find(x => x.k === k);
export const LEVEL = ['Še ne', 'Učim se', 'Počasi gre', 'Gre', 'Znam', 'V prstih'];
// Stopnje: ime, kaj obsega, koliko pesmi moraš znati za naprej
export const STAGES = [['Lepo in preprosto', 'Par akordov, melodija in miren bas.', 6], ['Polnejši zvok', 'Oktave, terce in razložena leva roka.', 5], ['Močna leva roka', 'Stride, sinkope in bogatejši akordi.', 5], ['Swing in gospel', 'Boogie, hodeči bas, polnila in teki.', 5], ['Veliki zvok', 'Ragtime, decime in polni akordi.', 5]];

// Tonalitete za ogrevanje in odmev: najprej do dveh predznakov, nato do štirih, od tretje stopnje vse
export const keysNow = () => { const top = [0, 2, 4, 6, 6, 6][stage()], E = KEYS.filter(k => k.acc <= top), L = E.filter(k => !S.set.keys || S.set.keys.includes(k.i)); return L.length ? L : E; };
// Dan se začne ob štirih zjutraj, da pozna vaja šteje k istemu dnevu
export function morning(n = 0) { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setHours(4, 0, 0, 0); d.setDate(d.getDate() + n); return +d; }
const REST = [0, 1, 1, 3, 8, 21]; // čez koliko dni pride veščina spet na vrsto
export const sk = k => S.uc.sk[k] || { l: 0, d: 0, n: 0 };
// g: 0 še ne, 1 skoraj, 2 gre. V enem dnevu napreduje samo za eno stopnjo, ker šteje, kar gre tudi jutri.
export function grade(k, g, bpm) {
  const x = { ...sk(k) }, l = x.l, up = g === 2 && !(x.up >= morning()); x.n++;
  x.l = g === 2 ? Math.min(5, Math.max(1, l) + (up ? 1 : 0)) : g === 1 ? Math.max(1, l) : Math.max(1, l - 1);
  if (up) x.up = Date.now(); if (g === 2 && bpm) x.b = Math.max(x.b || 0, Math.round(bpm));
  x.d = morning(g === 2 ? REST[x.l] : 1); x.u = Date.now(); S.uc.sk[k] = x; dirty(); return x;
}

// ---------- Napredovanje ----------
export const learned = (n = stage()) => songs().filter(s => step(s) > 3 && ease(s) >= n).length;
export function progress() { const n = stage(), T = ALL.filter(x => x.lv === n), got = T.filter(x => sk(x.k).l > 2).length, need = Math.ceil(T.length * 0.6), p = STAGES[n - 1][2]; return { n, songs: Math.min(p, learned()), need: p, got: Math.min(need, got), skills: need, done: n < 5 && learned() >= p && got >= need }; }
// skip: stopnja je prelahka, zato njene veščine veljajo za znane in pridejo le na ponovitev
export function setStage(n, skip) { const u = Date.now(); if (skip) for (const x of ALL) if (x.lv < n && sk(x.k).l < 4) S.uc.sk[x.k] = { ...sk(x.k), l: 4, d: morning(3 + Math.floor(Math.random() * 14)), u }; S.uc.st = Math.min(5, Math.max(1, n)); S.uc.u = u; dirty(); }

// Naslednja veščina: dve vaji za novo, tretja za ponovitev; največ tri se učiš hkrati in iste ne dobiš dvakrat zapored.
// Ko vse na tvoji stopnji že gre, pokuka na naslednjo, da ne vadiš istih, dokler zbiraš pesmi.
const reach = () => { const n = stage(); return Math.min(5, n + ALL.every(x => x.lv > n || sk(x.k).l > 2)); };
export function nextSkill(skip = []) {
  const now = Date.now(), n = S.uc.ses.length, last = S.uc.ses[n - 1]?.[2] || [], top = reach(), l = x => sk(x.k).l, soon = (a, b) => sk(a.k).d - sk(b.k).d, A = ALL.filter(x => x.lv <= top && !skip.includes(x.k) && !last.includes(x.k));
  const due = A.filter(x => l(x) && sk(x.k).d <= now).sort(soon), learn = due.filter(x => l(x) < 3), old = due.filter(x => l(x) > 2), open = ALL.filter(x => l(x) && l(x) < 3).length;
  const did = g => A.filter(x => x.g === g && l(x)).length - (g === 'l' ? 0.5 : 0), fresh = A.filter(x => !l(x)).sort((a, b) => a.lv - b.lv || did(a.g) - did(b.g))[0];
  return ((n % 3 === 2 && old[0]) || (open < 2 && fresh) || learn[0] || (open < 3 && fresh) || old[0] || [...A].sort(soon)[0]).k;
}
// Naslednja pesem: izmenjujeta se največ dve, ki se ju učiš. Nova je lahka in znana, tvoje s kolesa imajo prednost.
export function nextSong(skip = [], bonus = () => 0) {
  const L = songs().filter(s => step(s) < 4 && !skip.includes(s.id)), open = L.filter(s => s.lt).sort((a, b) => a.lt - b.lt);
  if (open.length > 1 || (open.length && step(open[0]) < 2)) return open[0].id;
  const no = new Set(S.uc.no), n = stage(), xmas = [11, 0].includes(new Date().getMonth()) && new Date().getDate() < 28, C = L.filter(s => !no.has(s.id) && ease(s) <= n && (s.on || s.c !== 'Božične' || xmas));
  const even = n > 1 && songs().filter(s => s.lt).length % 2; // od druge stopnje naprej se lažje in nove težavnosti menjujejo
  const score = s => bonus(s) + (even && ease(s) === n ? 4 : 0) + (s.on ? 4 : 0) + (s.fav ? 3 : 0) + (s.st === 'u' ? 2 : 0) + (s.hit || 6) - (n - ease(s)) * 0.8; return (C.sort((a, b) => score(b) - score(a))[0] || L.filter(s => s.on).sort((a, b) => ease(a) - ease(b))[0])?.id || null;
}

// ---------- Koraki pesmi: s prvimi štirimi jo znaš, z drugimi štirimi je tvoja ----------
export const STEPS = ['melodija na uho', 'bas in akordi', 'obe roki skupaj', 'cela brez ustavljanja', 'nova leva roka', 'bogatejša desna', 'nova tonaliteta', 'tvoja verzija'];
export function climb(id, g, to) { const l = step(song(id)), n = to ?? (g === 2 ? Math.min(8, l + 1) : l); put(id, { lv: n, lt: Date.now(), st: n > 3 ? 'z' : 'u', ...(song(id).on ? {} : { on: 1, a: Date.now() }) }); return n; }

// ---------- Naloga ob izidu ----------
const within = (g, a, b) => ALL.filter(x => x.g === g && sk(x.k).l >= a && sk(x.k).l <= b);
const some = (g, fresh) => { const N = within(g, 1, 2), K = within(g, 3, 5), P = fresh && N.length ? N : K.length ? K : ALL.filter(x => x.g === g && x.lv === 1), F = P.filter(x => x.id !== S.dev.tk?.[g]); return pick(F.length ? F : P); };
export function newTask(s) {
  const l = step(s); if (l < 4) return { s: s.id, c: l };
  // Nova je samo ena stvar: če se učiš levo, je desna znana, in obratno
  const L = within('l', 1, 2).length, R = within('d', 1, 2).length, left = L && (!R || Math.random() < 0.55); let a = some('l', left); if (s.ch?.m === 3 && a.beats !== 3 && stage() > 1 && Math.random() < 0.7) a = skill('l:valcek');
  const C = within('b', 2, 5).filter(x => x.id !== 'obrati'), b = C.length && Math.random() < 0.3 ? pick(C) : null; return { s: s.id, l: a.id, ...(b ? { b: b.id } : { d: some('d', !left && R).id }) };
}
export function taskText(t) {
  if (!t) return ''; if (t.c != null) return `${t.c + 1}. korak: ${STEPS[t.c]}`;
  return `Naloga: leva ${skill('l:' + t.l)?.v}` + (t.b ? `, dodaj ${skill('b:' + t.b)?.v}` : `, desna ${skill('d:' + t.d)?.v}`);
}
// Tehnika iz naloge je takoj izbrana tudi v vadnici in pri spremljavi
const give = n => dev({ tk: n, ...(n.l ? { pat: n.l } : {}), ...(n.d ? { tec: n.d } : {}), ...(n.b ? { bar: n.b, raw: '' } : {}) });
export function otherTask(s) { let n; for (let i = 0; i < 12; i++) { n = newTask(s); if (JSON.stringify(n) !== JSON.stringify(S.dev.tk)) break; } give(n); return n; }
// Naloga za pesem, ki je zdaj na kolesu. Dokler se je še učiš, je naloga njen naslednji korak.
export function taskNow(s, fresh) {
  if (!s) return null; const t = S.dev.tk, l = step(s);
  if (fresh || t?.s !== s.id || (t.c != null) !== (l < 4)) { const n = newTask(s); give(n); return n; }
  if (t.c != null && t.c !== l) dev({ tk: { ...t, c: l } }); return S.dev.tk;
}
