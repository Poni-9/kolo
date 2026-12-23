// Zvok: klik kolesa in pravi klavir (vzorci Salamander Grand Piano, naložijo se šele, ko so potrebni)
import { S } from './store.js';

const NAMES = { C1: 24, Fs1: 30, A1: 33, C2: 36, Ds2: 39, Fs2: 42, A2: 45, C3: 48, Ds3: 51, Fs3: 54, A3: 57, C4: 60, Ds4: 63, Fs4: 66, A4: 69, C5: 72, Ds5: 75, Fs5: 78, C6: 84 };
let ac = null, out = null, clicks = [], lastTick = 0, bank = null, loading = null;

function make() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.attack.value = 0.003; c.release.value = 0.2;
  out = ac.createGain(); out.gain.value = 0.9; out.connect(c).connect(ac.destination);
}
export function unlock() {
  try { make(); ready(); if (ac.state !== 'running') ac.resume(); } catch {}
  return ac;
}
export const context = () => ac;
export const output = () => out;
export const now = () => (ac ? ac.currentTime : 0);

// Suh lesen klik: šum in dva hitro dušena tona. Pripravi se v prostem času, da prvi dotik kolesa ne čaka.
function makeClick(v) {
  const sr = 48000, n = sr * 0.04, b = new AudioBuffer({ length: n, sampleRate: sr }), d = b.getChannelData(0), k = 1 + (v - 1.5) * 0.05;
  for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 900) * 0.5 + Math.sin(TAU * 1750 * k * t) * Math.exp(-t * 330) * 0.42 + Math.sin(TAU * 2900 * k * t) * Math.exp(-t * 520) * 0.25 + Math.sin(TAU * 310 * k * t) * Math.exp(-t * 190) * 0.4; }
  return b;
}
const TAU = Math.PI * 2, ready = () => { try { if (!clicks.length) clicks = [0, 1, 2, 3].map(makeClick); } catch {} };
// Odpiranje zvočne kartice traja tudi četrt sekunde, zato se zgodi pred prvim dotikom (zazveni pa šele po njem)
const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 6000 }) : setTimeout(f, 2000));
idle(() => { ready(); if (S.set.snd) idle(() => { try { make(); } catch {} }); });
let busy = []; // ure že razporejenih tikov: tudi obe kolesi skupaj ne tikneta gosteje kot na 24 ms
function click(speed, rate, when) {
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clicks[Math.floor(Math.random() * 4)]; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
  g.gain.value = Math.min(0.62, 0.26 + speed * 0.34); s.connect(g).connect(out); s.start(when); return s;
}
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
export function tick(speed, rate = 1) {
  if (!S.set.snd) return;
  const t = performance.now(), gap = t - lastTick; if (gap < 24) return; lastTick = t;
  if (gap > 55) buzz(gap > 160 ? 8 : 4);
  if (ac?.state === 'running') click(speed, rate, 0);
}
// Tiki vrtenja [[ms, hitrost]] gredo vnaprej na uro zvočne kartice, zato je ritem čist. Odštet je tudi zamik zvočnika, da se ujemajo s sliko.
export function ticks(L, t0, rate = 1) {
  if (!S.set.snd || !L.length) return null;
  let i = 0, id = 0, base = null; const sent = [];
  const more = () => {
    if (document.hidden) return;
    const t = performance.now();
    if (base == null && ac?.state === 'running') base = ac.currentTime - t / 1000 - Math.min(0.3, ac.outputLatency || ac.baseLatency || 0);
    busy = busy.filter(x => x > t - 60);
    for (; i < L.length && t0 + L[i][0] < t + 700; i++) {
      const at = t0 + L[i][0], gap = i ? L[i][0] - L[i - 1][0] : 1e3;
      if (base == null) { if (at < t) continue; break; } // zvok se šele prebuja
      const when = base + at / 1000; if (when < ac.currentTime || busy.some(x => Math.abs(x - at) < 24)) continue;
      busy.push(at); sent.push(click(L[i][1], rate, when)); if (gap > 55 && navigator.vibrate) sent.push(setTimeout(buzz, at - t, gap > 160 ? 8 : 4));
    }
    if (i < L.length) id = setTimeout(more, base == null ? 50 : 350);
  };
  more();
  return () => { clearTimeout(id); for (const x of sent) if (x.stop) try { x.stop(); } catch {} else clearTimeout(x); };
}

// ---------- Klavir ----------
export function piano() {
  if (bank) return Promise.resolve(bank);
  if (!unlock()) return Promise.reject(new Error('Ta brskalnik nima zvoka.'));
  return loading ||= Promise.all(Object.entries(NAMES).map(async ([n, m]) => {
    const r = await fetch(`piano/${n}.mp3`); if (!r.ok) throw new Error('Zvok klavirja se ni naložil.');
    const b = await ac.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0);
    let at = 0; while (at < d.length && Math.abs(d[at]) < 0.012) at++; // preskoči tišino, ki jo doda mp3
    return { m, b, at: Math.max(0, at / b.sampleRate - 0.002) };
  })).then(L => (bank = L.sort((a, b) => a.m - b.m))).catch(e => { loading = null; throw e; });
}
const ringing = new Set();
export function note(m, when = 0, dur = 1, vel = 0.7) {
  if (!ac || !bank) return;
  const s = bank.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a)), t = Math.max(ac.currentTime, when), src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  src.buffer = s.b; src.playbackRate.value = 2 ** ((m - s.m) / 12);
  f.type = 'lowpass'; f.frequency.value = 900 + 9000 * vel * vel;
  g.gain.setValueAtTime(vel * vel * 1.5, t); g.gain.setTargetAtTime(0, t + dur, 0.07);
  src.connect(f).connect(g).connect(out); src.start(t, s.at); src.stop(t + dur + 0.6);
  const x = { src, g }; ringing.add(x); src.onended = () => ringing.delete(x);
}
export const hush = () => { for (const { src, g } of ringing) try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ac.currentTime, 0.03); src.stop(ac.currentTime + 0.2); } catch {} ringing.clear(); };
export async function chord(notes, { roll = 0.025, dur = 1.6, vel = 0.5 } = {}) {
  try { await piano(); if (ac.state !== 'running') await ac.resume(); const t = ac.currentTime + 0.03; notes.forEach((m, i) => note(m, t + i * roll, dur, vel)); } catch {}
}
