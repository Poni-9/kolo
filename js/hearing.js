// Posluh: zaslišiš akord ali zaporedje in uganeš stopnje, ali pa kratko melodijo zaigraš nazaj
import { S, dev, pick, stage } from './store.js';
import { keysNow } from './skills.js';
import { KEYS, voicing, roman, chordText, triads, scaleSet, noteName } from './theory.js';
import { tone } from './right.js';
import { Keyboard } from './band.js';
import { piano, note, unlock, context, now, hush } from './sound.js';
import { ic, toast, plural } from './ui.js';

// Zaporedja, ki jih največkrat srečaš; pesmi so primeri, kjer nosijo refren ali kitico
const RUNS = [[[0, 4, 5, 3], 'Let It Be, Don\'t Stop Believin\''], [[5, 3, 0, 4], 'refren pesmi Africa, Despacito'], [[0, 5, 3, 4], 'Stand by Me, kitica pesmi Perfect'], [[0, 5, 1, 4], 'Blue Moon, I Got Rhythm'], [[1, 4, 0, 5], 'ii V I, osnova jazza'], [[0, 3, 0, 4], 'The Lion Sleeps Tonight'], [[0, 3, 4, 3], 'Wild Thing'], [[5, 4, 3, 4], 'All Along the Watchtower, konec Stairway to Heaven'], [[0, 2, 3, 4], 'kitica pesmi Crocodile Rock'], [[3, 4, 2, 5], 'refren Never Gonna Give You Up'], [[0, 4, 5, 2], 'začetek Pachelblovega kanona'], [[0, 3, 4, 0], 'veliko narodnozabavnih in otroških pesmi']];
let beats = [], mode = 'akord', q = null, said = [], E = null, timer = 0, lock = false;
const deg = () => triads(q.k).slice(0, 6);
const st = () => (S.dev.ear ||= { run: 0, top: 0, ok: 0, n: 0 });

export function hearing(host, m = 'akord') { hushEar(); E = host; mode = m; q = null; said = []; m === 'odmev' ? echo() : draw(); }
export const hushEar = () => { clearTimeout(timer); for (const t of beats) clearTimeout(t); beats = []; lock = false; hush(); };
function draw(msg = '') {
  const s = st();
  E.innerHTML = `<div class="sl"><div>
   <div class="meri" style="padding-top:20px"><p class="m">${q ? (mode === 'akord' ? `Najprej tonika v ${KEYS[q.k].n}-${KEYS[q.k].mol ? 'molu' : 'duru'}, nato akord. Katera stopnja je?` : 'Najprej tonika, nato štirje akordi. Vpiši jih po vrsti.') : 'Zaslišiš toniko in nato akord. Ugani stopnjo, kot jo iščeš po klaviaturi.'}</p>
   <div class="slis">${q ? q.a.map((d, i) => { const x = said[i], c = deg()[d]; return `<b class="${x == null ? '' : x === d ? 'da' : 'ne'}">${x == null ? '?' : roman(c, q.k).replace('7', '')}</b>`; }).join('') : '<b>?</b>'}</div><p class="m" role="status" style="min-height:44px">${msg}</p></div></div><div>
   ${q ? `<div class="vkup" style="grid-template-columns:repeat(3,1fr)">${deg().map((c, i) => `<button class="stop" data-d="${i}"><span>${roman(c, q.k).replace('7', '')}</span></button>`).join('')}</div>` : ''}
   <div class="row" style="justify-content:center"><button class="b ${q && said.length < q.a.length ? '' : 'w'}" data-a="new">${ic('igraj')}${q ? 'Naslednji' : 'Začni'}</button>${q ? `<button class="b" data-a="again">${ic('osvezi')}Še enkrat</button>` : ''}</div>
   <p class="m" style="text-align:center;margin-top:16px">${s.n ? `Niz ${s.run}, rekord ${s.top}. Skupaj ${Math.round(s.ok / s.n * 100)} % pravilnih od ${s.n}.` : 'Tonaliteta je vsakič druga, tako kot na kolesu.'}</p></div></div>`;
  E.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.a === 'new') ask(); else if (d.a === 'again') play(); else if (d.d) answer(+d.d); };
}
async function ask() {
  const L = KEYS.filter(k => (!S.set.keys || S.set.keys.includes(k.i)) && (mode === 'akord' || !k.mol)), k = pick(L.length ? L : KEYS.slice(0, 12)).i;
  if (mode === 'niz') { const r = pick(RUNS.filter(x => x !== q?.r)); q = { k, a: r[0], r }; } else { let d; do d = Math.floor(Math.random() * 6); while (q && q.a.length === 1 && d === q.a[0] && Math.random() < 0.8); q = { k, a: [d] }; }
  said = []; draw(); await play();
}
async function play() {
  try { unlock(); await piano(); await context().resume(); } catch (e) { toast(e.message); return; } hushEar();
  const T = triads(q.k); let t = now() + 0.08; const hit = (c, len, v = 0.6) => { const b = 36 + c.r, V = voicing({ ...c, q: c.q === '7' ? '' : c.q }, 62, 3); for (const m of [b, ...V]) note(m, t, len, m === b ? v * 0.95 : v * 0.86); t += len; };
  hit(T[0], 1.1, 0.55); t += 0.35; for (const d of q.a) hit(T[d], mode === 'akord' ? 1.9 : 1.05, 0.68);
}
function answer(d) {
  if (!q || said.length >= q.a.length || lock) return; const i = said.length, ok = d === q.a[i], s = st(), T = triads(q.k), V = T[d];
  s.n++; if (ok) { s.ok++; s.run++; s.top = Math.max(s.top, s.run); } else s.run = 0; dev({ ear: s });
  if (!ok) { hushEar(); const t = now() + 0.03; for (const m of [36 + V.r, ...voicing({ ...V, q: V.q === '7' ? '' : V.q }, 62, 3)]) note(m, t, 0.8, 0.5); }
  said.push(ok ? d : -1); const done = said.length === q.a.length, name = x => `${roman(T[x], q.k).replace('7', '')} (${chordText({ ...T[x], q: T[x].q === '7' ? '' : T[x].q }, q.k)})`;
  draw(!done ? '' : mode === 'akord' ? (ok ? `Prav, ${name(d)}.` : `Bil je ${name(q.a[0])}, ti si izbral ${name(d)}.`) : `${q.a.map(name).join(', ')}. Tako gre: ${q.r[1]}.`);
  if (done && ok && mode === 'akord') { lock = true; timer = setTimeout(() => { lock = false; if (E.isConnected && !E.hidden && q) ask(); }, 1500); }
}

// ---------- Odmev: kratka melodija, ki jo zaigraš nazaj ----------
// Dolžina se prilagaja: štiri zadete zapored jo podaljšajo, dve zgrešeni skrajšata
let M = null;
const ec = () => (S.dev.odm ||= { n: 2 + Math.min(3, stage()), up: 0, dn: 0, all: 0, ok: 0 });
function motif() {
  const k = pick(keysNow()).i, n = ec().n, D = [pick([1, 3, 5])]; let turn = 0;
  while (D.length < n) { const p = D[D.length - 1], leap = Math.random() < 0.12 + stage() * 0.05, d = (leap ? pick([2, 3, 4]) : 1) * (Math.random() < 0.5 ? 1 : -1), x = p + d; if (x < -1 || x > 9 || (D.length > 1 && x === D[D.length - 2] && turn++ < 3 && Math.random() < 0.6)) continue; D.push(x); }
  if (Math.random() < 0.6) D[n - 1] = [1, 3, 5, 8].reduce((a, b) => (Math.abs(b - D[n - 1]) < Math.abs(a - D[n - 1]) ? b : a)); if (D[n - 1] === D[n - 2]) D[n - 1] = D[n - 2] > 3 ? D[n - 2] - 1 : D[n - 2] + 1;
  return { k, N: D.map(d => tone(d, k)) };
}
function echo(open) {
  const s = ec(); E.innerHTML = `<div class="meri" style="padding-top:16px"><p class="m">${M ? `${KEYS[M.k].full}, ${M.N.length} ${M.N.length < 5 ? 'toni' : 'tonov'}. Najprej tonika, nato melodija.` : 'Zaslišiš toniko in kratko melodijo. Zaigraj jo nazaj na svojem klavirju, nato preveri.'}</p><div class="slis">${(M?.N || [0, 0, 0]).map(m => `<b>${open ? noteName(m, M.k) : '?'}</b>`).join('')}</div></div><div data-kb></div>
   <div class="row" style="justify-content:center">${!M ? `<button class="b w" data-a="new">${ic('igraj')}Začni</button>` : open ? '<button class="b" data-a="ne">Ni šlo</button><button class="b w" data-a="da">Zadel</button>' : `<button class="b" data-a="again">${ic('osvezi')}Še enkrat</button><button class="b w" data-a="open">Preveri</button>`}</div><p class="m" style="text-align:center;margin-top:14px">${s.all ? `Zadetih ${s.ok} od ${s.all}. Dolžina: ${s.n} ${s.n < 5 ? 'toni' : 'tonov'}.` : ''}</p>`;
  if (open) { const K = new Keyboard(E.querySelector('[data-kb]'), 60, 88); K.scale(scaleSet(M.k), M.k); sing(M, K); }
  E.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; if (a === 'again') return sing(M); if (a === 'open') return echo(true);
    if (a === 'da' || a === 'ne') { s.all++; if (a === 'da') { s.ok++; s.dn = 0; if (++s.up > 3) { s.n = Math.min(8, s.n + 1); s.up = 0; } } else { s.up = 0; if (++s.dn > 1) { s.n = Math.max(3, s.n - 1); s.dn = 0; } } dev({ odm: s }); }
    M = motif(); echo(); sing(M); };
}
async function sing(m, K) {
  try { unlock(); await piano(); await context().resume(); } catch (e) { toast(e.message); return; } if (M !== m) return; hushEar(); let t = now() + 0.08; const b = K ? 0.42 : 0.62;
  if (!K) { const T = triads(m.k)[0]; for (const x of [36 + T.r, ...voicing(T, 60, 3)]) note(x, t, 1, 0.45); t += 1.35; } const t0 = now();
  m.N.forEach((x, i) => { note(x, t + i * b, b * 1.1, 0.72); if (K) beats.push(setTimeout(() => K.show(new Map([[x, noteName(x, m.k)]])), (t - t0 + i * b) * 1000)); }); if (K) beats.push(setTimeout(() => K.show(new Map([...new Set(m.N)].map(x => [x, noteName(x, m.k)]))), (t - t0 + m.N.length * b) * 1000));
}
