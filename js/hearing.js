// Posluh: zaslišiš akord ali zaporedje v tonaliteti in uganeš stopnje
import { S, dev, pick } from './store.js';
import { KEYS, voicing, roman, chordText, triads } from './theory.js';
import { piano, note, unlock, context, now, hush } from './sound.js';
import { ic, toast, plural } from './ui.js';

// Zaporedja, ki jih največkrat srečaš; pesmi so primeri, kjer nosijo refren ali kitico
const RUNS = [[[0, 4, 5, 3], 'Let It Be, Don\'t Stop Believin\''], [[5, 3, 0, 4], 'refren pesmi Africa, Despacito'], [[0, 5, 3, 4], 'Stand by Me, kitica pesmi Perfect'], [[0, 5, 1, 4], 'Blue Moon, I Got Rhythm'], [[1, 4, 0, 5], 'ii V I, osnova jazza'], [[0, 3, 0, 4], 'The Lion Sleeps Tonight'], [[0, 3, 4, 3], 'Wild Thing'], [[5, 4, 3, 4], 'All Along the Watchtower, konec Stairway to Heaven'], [[0, 2, 3, 4], 'kitica pesmi Crocodile Rock'], [[3, 4, 2, 5], 'refren Never Gonna Give You Up'], [[0, 4, 5, 2], 'začetek Pachelblovega kanona'], [[0, 3, 4, 0], 'veliko narodnozabavnih in otroških pesmi']];
let mode = 'akord', q = null, said = [], E = null, timer = 0, lock = false;
const deg = () => triads(q.k).slice(0, 6);
const st = () => (S.dev.ear ||= { run: 0, top: 0, ok: 0, n: 0 });

export function hearing(host) { E = host; q = null; said = []; draw(); }
export const hushEar = () => { clearTimeout(timer); hush(); };
function draw(msg = '') {
  const s = st();
  E.innerHTML = `<div class="sl"><div><div class="chips wrap" style="margin-inline:0;padding-inline:0"><button data-m="akord" aria-pressed="${mode === 'akord'}">En akord</button><button data-m="niz" aria-pressed="${mode === 'niz'}">Zaporedje štirih</button></div>
   <div class="meri" style="padding-top:20px"><p class="m">${q ? (mode === 'akord' ? `Najprej tonika v ${KEYS[q.k].n}-${KEYS[q.k].mol ? 'molu' : 'duru'}, nato akord. Katera stopnja je?` : 'Najprej tonika, nato štirje akordi. Vpiši jih po vrsti.') : 'Zaslišiš toniko in nato akord. Ugani stopnjo, kot jo iščeš po klaviaturi.'}</p>
   <div class="slis">${q ? q.a.map((d, i) => { const x = said[i], c = deg()[d]; return `<b class="${x == null ? '' : x === d ? 'da' : 'ne'}">${x == null ? '?' : roman(c, q.k).replace('7', '')}</b>`; }).join('') : '<b>?</b>'}</div><p class="m" role="status" style="min-height:44px">${msg}</p></div></div><div>
   ${q ? `<div class="vkup" style="grid-template-columns:repeat(3,1fr)">${deg().map((c, i) => `<button class="stop" data-d="${i}"><span>${roman(c, q.k).replace('7', '')}</span></button>`).join('')}</div>` : ''}
   <div class="row" style="justify-content:center"><button class="b ${q && said.length < q.a.length ? '' : 'w'}" data-a="new">${ic('igraj')}${q ? 'Naslednji' : 'Začni'}</button>${q ? `<button class="b" data-a="again">${ic('osvezi')}Še enkrat</button>` : ''}</div>
   <p class="m" style="text-align:center;margin-top:16px">${s.n ? `Niz ${s.run}, rekord ${s.top}. Skupaj ${Math.round(s.ok / s.n * 100)} % pravilnih od ${s.n}.` : 'Tonaliteta je vsakič druga, tako kot na kolesu.'}</p></div></div>`;
  E.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.m) { mode = d.m; q = null; said = []; hushEar(); draw(); } else if (d.a === 'new') ask(); else if (d.a === 'again') play(); else if (d.d) answer(+d.d); };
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
