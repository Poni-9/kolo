// Akordi na zahtevo: aplikacija pokaže stopnjo, ti zaigraš akord na svojem klavirju, ona pa posluša (mikrofon ali MIDI) in meri čas
import { S, dirty, stage, mix } from './store.js';
import { KEYS, triads, roman, chordText, voicing, mod } from './theory.js';
import { Keyboard } from './band.js';
import { mic } from './recorder.js';
import { unlock } from './sound.js';
import { chroma, sounds, SIZE } from './ear.js';
import { ic, toast } from './ui.js';

const ROUND = 10; let E = null, G = null, src = null, midi = null, timer = 0;
const comma = n => n.toFixed(1).replace('.', ',');
// Stopnje, ki jih že rabiš: na prvi stopnji I, IV, V in vi, naprej še ii in iii
const pool = k => triads(k).filter((_, i) => (stage() < 2 ? [0, 3, 4, 5] : [0, 1, 2, 3, 4, 5]).includes(i) && !(KEYS[k].mol && i === 1)).map(c => ({ ...c, q: c.q === '7' ? '' : c.q }));
export function drill(host, k = S.dev.ck) { stopDrill(); E = host; G = { k, i: -1, L: [], t: [] }; draw(); }
export function stopDrill() { clearInterval(timer); timer = 0; if (src) { src.node?.disconnect(); for (const t of src.st?.getTracks() || []) t.stop(); src = null; } if (midi) for (const p of midi.inputs.values()) p.onmidimessage = null; midi = null; G = null; }
function draw(msg = '') {
  const c = G.L[G.i], K = KEYS[G.k], old = S.uc.ak[G.k];
  E.innerHTML = c ? `<div class="meri"><p class="m">Zaigraj v ${K.n}-${K.mol ? 'molu' : 'duru'}</p><b>${roman(c, G.k)}</b><p class="akd">${chordText(c, G.k)}</p><p class="m" role="status" data-s>${msg}</p><div class="pike">${G.L.map((_, i) => `<i class="${i < G.i ? 'je' : i === G.i ? 'zdaj' : ''}"></i>`).join('')}</div></div><div data-kb></div><div class="row" style="justify-content:center"><button class="b" data-a="hint">Pokaži</button><button class="b" data-a="skip">Naprej</button></div>`
    : G.t.length ? `<div class="meri"><b>${comma(avg())} s</b><p>na akord v ${K.n}-${K.mol ? 'molu' : 'duru'}${G.was ? (avg() < G.was - 0.05 ? `, prej ${comma(G.was)} s` : `, tvoj povprečni čas je ${comma(G.was)} s`) : ''}.</p></div><div class="row" style="justify-content:center"><button class="b w" data-a="go">Še enkrat</button></div>`
      : `<div class="meri"><b>${K.n}-${K.mol ? 'mol' : 'dur'}</b><p class="m">Deset akordov po stopnjah. ${old ? `Zadnjič si rabil ${comma(old.s)} s na akord.` : 'Igraj, kakor ti pride pod roko, vsi obrati štejejo.'}</p></div><div class="row" style="justify-content:center"><button class="b w" data-a="mic">${ic('mik')}Poslušaj me</button>${navigator.requestMIDIAccess ? '<button class="b" data-a="midi">MIDI klaviatura</button>' : ''}<button class="b" data-a="go">Brez poslušanja</button></div>`;
  E.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a || !G) return; if (a === 'hint') hint(); else if (a === 'skip') step(false); else if (a === 'go') begin(); else { const b = e.target.closest('button'); b.disabled = true; try { await (a === 'mic' ? listen() : plug()); if (G) begin(); } catch (x) { toast(x.message); b.disabled = false; } } };
}
const avg = () => G.t.reduce((a, b) => a + b, 0) / G.t.length;
function begin() { const P = pool(G.k), L = []; while (L.length < ROUND) for (const c of mix(P)) if (L.length < ROUND && c.r !== L[L.length - 1]?.r) L.push(c); Object.assign(G, { L, i: -1, t: [], was: S.uc.ak[G.k]?.s }); step(false); }
function step(hit) {
  if (hit) { G.t.push((performance.now() - G.at) / 1000); navigator.vibrate?.(10); } G.i++; G.at = performance.now(); G.sum = []; G.ok = 0; clearTimeout(G.help);
  if (G.i >= G.L.length) { const n = G.t.length; if (n > 4) { const o = S.uc.ak[G.k]; S.uc.ak[G.k] = { s: o ? o.s * 0.5 + avg() * 0.5 : avg(), n: (o?.n || 0) + 1, u: Date.now() }; dirty(true); } G.i = -1; G.L = []; if (!n) G.t = []; draw(); return; }
  draw(hit ? 'Prav.' : src || midi ? 'Poslušam …' : 'Ko zveni, pojdi naprej.'); if (src || midi) G.help = setTimeout(() => G && hint(), 7000);
}
function hint() { const c = G?.L[G.i], H = E?.querySelector('[data-kb]'); if (!c || H.firstChild) return; const kb = new Keyboard(H, 48, 76); kb.names(voicing(c, 62, 3), G.k); }
async function listen() {
  const st = await mic(), ac = unlock(); await ac.resume(); if (!G) { for (const t of st.getTracks()) t.stop(); return; } const node = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = SIZE; node.connect(an); src = { st, node }; const x = new Float32Array(SIZE);
  timer = setInterval(() => {
    const c = G?.L[G.i]; if (!c) return; an.getFloatTimeDomainData(x); const v = chroma(x, ac.sampleRate); if (!v) { G.sum = []; G.ok = 0; return; }
    G.sum = [...G.sum, v].slice(-3); const a = new Float32Array(12); for (const y of G.sum) for (let i = 0; i < 12; i++) a[i] += y[i]; const m = sounds(a, c.r, c.q === 'm'); G.ok = m.ok ? G.ok + 1 : 0; if (G.ok > 1) step(true);
  }, 110);
}
async function plug() {
  let m; try { m = await navigator.requestMIDIAccess(); } catch { throw new Error('Brskalnik ni dovolil MIDI.'); } if (!m.inputs.size) throw new Error('MIDI klaviature ne najdem. Priključi jo in poskusi znova.'); midi = m; const held = new Set();
  for (const p of m.inputs.values()) p.onmidimessage = e => { const [s, n, v] = e.data, on = (s & 240) === 144 && v > 0; if (on) held.add(n); else if ((s & 240) === 128 || (s & 240) === 144) held.delete(n); const c = G?.L[G.i]; if (!on || !c) return; const want = [0, c.q === 'm' ? 3 : 4, 7].map(i => mod(c.r + i, 12)), pcs = new Set([...held].map(i => i % 12)); if (pcs.size === 3 && want.every(i => pcs.has(i))) step(true); };
}
