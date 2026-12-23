// Klaviatura na zaslonu in spremljava, ki v zanki igra vzorec leve roke čez akorde
import { mod, noteName } from './theory.js';
import { events } from './patterns.js';
import { piano, note, hush, unlock, context, now, output } from './sound.js';
import { alone } from './ui.js';

const BLACK = new Set([1, 3, 6, 8, 10]);
export class Keyboard {
  constructor(el, lo = 28, hi = 64) {
    this.el = el; this.lo = lo; this.hi = hi; this.lit = new Map();
    const W = []; for (let m = lo; m <= hi; m++) if (!BLACK.has(m % 12)) W.push(m);
    const w = 20, H = 92, x = new Map(W.map((m, i) => [m, i * w]));
    let a = '', b = '';
    for (const m of W) a += `<g data-m="${m}"><rect x="${x.get(m) + 0.5}" y="0" width="${w - 1}" height="${H}" rx="2"/><circle cx="${x.get(m) + w / 2}" cy="${H - 14}" r="8"/><text x="${x.get(m) + w / 2}" y="${H - 14}"></text></g>`;
    for (let m = lo; m <= hi; m++) if (BLACK.has(m % 12)) { const X = (x.get(m - 1) ?? -w) + w - 6; b += `<g class="t" data-m="${m}"><rect x="${X}" y="0" width="12" height="56" rx="1.5"/><circle cx="${X + 6}" cy="45" r="6.5"/><text x="${X + 6}" y="45"></text></g>`; }
    el.innerHTML = `<svg viewBox="0 0 ${W.length * w} ${H}" role="img" aria-label="Klaviatura" class="klav">${a}${b}</svg>`;
    this.g = new Map([...el.querySelectorAll('g')].map(g => [+g.dataset.m, g]));
  }
  // notes: Map višina → napis (prst ali ime tona)
  show(notes) {
    for (const [m, g] of this.lit) if (!notes.has(m)) { g.classList.remove('on'); this.lit.delete(m); }
    for (const [m, t] of notes) { const g = this.g.get(m); if (!g) continue; if (!this.lit.has(m)) { g.classList.add('on'); this.lit.set(m, g); } const x = g.lastChild; if (x.textContent !== String(t)) x.textContent = t; }
  }
  // Tiho označi tone lestvice
  scale(set, k) { for (const [m, g] of this.g) { const on = set.includes(mod(m, 12)); g.classList.toggle('sc', on); if (!this.lit.has(m)) g.lastChild.textContent = on ? noteName(m, k) : ''; } }
  names(notes, k) { this.show(new Map(notes.map(m => [m, noteName(m, k)]))); }
}

// Takti pesmi v zaporedje akordov z dolžino. Slog določi dobe: četrtinska pesem kot valček dobi tri.
export function sequence(bars, meter, p) {
  const len = p.beats > 2 ? p.beats : meter === 2 ? 2 : 4;
  return bars.flatMap((ch, bar) => { const each = Math.max(1, Math.floor(len / ch.length)); return ch.slice(0, len).map((c, i, L) => ({ c, bar, first: !i, len: i === L.length - 1 ? len - each * i : each })); });
}
export class Band {
  constructor(on = {}) { this.on = on; this.playing = false; }
  async start({ pattern, seq, bpm, count = false }) {
    alone(this);
    this.stop(); const run = (this.run = {}); unlock();
    await piano(); if (this.run !== run) return;
    try { await context().resume(); } catch {} if (this.run !== run) return;
    Object.assign(this, { p: pattern, seq, bpm, playing: true, n: 0, queue: [], marks: [], live: [], since: 0 });
    this.next = now() + 0.12;
    if (count) { const b = 60 / bpm; for (let i = 0; i < Math.max(3, pattern.beats); i++) click(this.next + i * b, i === 0); this.next += Math.max(3, pattern.beats) * b; }
    this.fill(); this.timer = setInterval(() => this.fill(), 60);
    const loop = () => { if (this.run !== run) return; this.paint(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  swap(o) { Object.assign(this, o); if (o.seq) this.n %= o.seq.length; }
  fill() {
    while (this.playing && this.next < now() + 0.25) {
      const b = 60 / this.bpm, i = this.n % this.seq.length, x = this.seq[i], t0 = this.next, chords = this.seq.map(y => y.c);
      this.marks.push([t0, x.bar, i]);
      for (let o = 0; o < x.len; o += this.p.beats) for (const e of events(this.p, chords, i)) { if (e.t + o >= x.len - 0.01) continue; const t = t0 + (e.t + o) * b, d = Math.min(e.d, x.len - e.t - o + 0.05); note(e.m, t, d * b, e.v); this.queue.push({ ...e, at: t, end: t + Math.max(0.12, d * b * 0.92) }); }
      this.next += x.len * b; this.n++;
    }
    this.queue.sort((a, b) => a.at - b.at);
  }
  paint() {
    const t = now(); let mark = null;
    while (this.marks.length && this.marks[0][0] <= t) { mark = this.marks.shift(); this.since = mark[0]; }
    if (mark) this.on.bar?.(mark[1], mark[2]);
    while (this.queue.length && this.queue[0].at <= t) this.live.push(this.queue.shift());
    this.live = this.live.filter(e => e.end > t);
    const m = new Map(); for (const e of this.live) m.set(e.m, e.f); this.on.notes?.(m);
    if (this.since) this.on.beat?.(Math.min(this.p.beats - 1, Math.floor((t - this.since) * this.bpm / 60)));
  }
  stop() { const was = this.playing; this.run = null; this.playing = false; clearInterval(this.timer); if (was) { hush(); this.on.notes?.(new Map()); this.on.stop?.(); } }
}
function click(t, strong) {
  const ac = context(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = strong ? 1760 : 1180;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.4 : 0.25, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(output()); o.start(t); o.stop(t + 0.08);
}
