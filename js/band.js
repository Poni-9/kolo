// Klaviatura na zaslonu in spremljava, ki v zanki igra vzorec leve roke čez akorde
import { mod, noteName } from './theory.js';
import { events, swung } from './patterns.js';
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
  // notes: Map višina → napis (prst ali ime tona); right: toni desne roke, v svojem odtenku
  show(notes, right) {
    for (const [m, g] of this.lit) if (!notes.has(m)) { g.classList.remove('on', 'de'); g.lastChild.textContent = this.base?.get(m) || ''; this.lit.delete(m); }
    for (const [m, t] of notes) { const g = this.g.get(m); if (!g) continue; if (!this.lit.has(m)) { g.classList.add('on'); this.lit.set(m, g); } g.classList.toggle('de', !!right?.has(m)); const x = g.lastChild; if (x.textContent !== String(t)) x.textContent = t; }
  }
  // Tiho označi tone lestvice
  scale(set, k) { this.base = new Map(); for (const [m, g] of this.g) { const on = set.includes(mod(m, 12)); if (on) this.base.set(m, noteName(m, k)); g.classList.toggle('sc', on); if (!this.lit.has(m)) g.lastChild.textContent = this.base.get(m) || ''; } }
  names(notes, k) { this.show(new Map(notes.map(m => [m, noteName(m, k)]))); }
}

// Takti pesmi v zaporedje akordov z dolžino. Slog določi dobe: četrtinska pesem kot valček dobi tri.
export function sequence(bars, meter, p) {
  const len = p.beats > 2 ? p.beats : meter === 2 ? 2 : 4;
  return bars.flatMap((ch, bar) => { const each = Math.max(1, Math.floor(len / ch.length)); return ch.slice(0, len).map((c, i, L) => ({ c, bar, first: !i, len: i === L.length - 1 ? len - each * i : each })); });
}
// Isto, kar zaigra leva roka, po taktih za notni zapis
export function written(p, seq) {
  const chords = seq.map(x => x.c), B = [];
  seq.forEach((x, i) => { const b = (B[x.bar] ||= { l: [], cs: [], at: [], len: 0 }); b.cs.push(x.c); b.at.push(b.len); for (let o = 0; o < x.len; o += p.beats) for (const e of events(p, chords, i, true)) if (e.t + o < x.len - 0.01) b.l.push([b.len + o + e.t, e.m, e.d, e.v, e.f]); b.len += x.len; });
  return Array.from(B, b => b || { l: [], cs: [], at: [], len: 0 });
}
export class Band {
  constructor(on = {}) { this.on = on; this.playing = false; }
  // right: note desne roke po taktih; mute: katera roka molči, ker jo igraš sam
  async start({ pattern, seq, bpm, count = false, right = null, mute = '' }) {
    alone(this);
    this.stop(); const run = (this.run = {}); unlock();
    await piano(); if (this.run !== run) return;
    try { await context().resume(); } catch {} if (this.run !== run) return;
    Object.assign(this, { p: pattern, seq, bpm, right, mute, playing: true, n: 0, queue: [], marks: [], live: [], since: 0 });
    this.next = now() + 0.12;
    if (count) { const b = 60 / bpm; for (let i = 0; i < Math.max(3, pattern.beats); i++) click(this.next + i * b, i === 0); this.next += Math.max(3, pattern.beats) * b; }
    this.fill(); this.timer = setInterval(() => this.fill(), 60);
    const loop = () => { if (this.run !== run) return; this.paint(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  swap(o) { Object.assign(this, o); if (o.seq) this.n %= o.seq.length; }
  fill() {
    while (this.playing && this.next < now() + 0.25) {
      const b = 60 / this.bpm, i = this.n % this.seq.length, x = this.seq[i], t0 = this.next, chords = this.seq.map(y => y.c);
      this.marks.push([t0, x.bar, i]); const put = (e, h) => { const t = t0 + e.t * b, d = e.d * b; if (h !== this.mute) note(e.m, t, d, e.v); this.queue.push({ ...e, h, at: t, end: t + Math.max(0.12, d * 0.92) }); };
      if (x.first && this.right) for (const [t, m, d, v, gr] of this.right[x.bar] || []) put({ t: gr ? Math.max(0, t - 0.12) : swung(t, this.p.swing), m, d, v, f: '' }, 'd');
      for (let o = 0; o < x.len; o += this.p.beats) for (const e of events(this.p, chords, i)) { if (e.t + o >= x.len - 0.01) continue; put({ ...e, t: e.t + o, d: Math.min(e.d, x.len - e.t - o + 0.05) }, 'l'); }
      this.next += x.len * b; this.n++;
    }
    this.queue.sort((a, b) => a.at - b.at);
  }
  paint() {
    const t = now(); let mark = null;
    while (this.marks.length && this.marks[0][0] <= t) { mark = this.marks.shift(); this.since = mark[0]; this.pos = mark[2]; this.off = 0; for (let i = mark[2]; i > 0 && !this.seq[i].first; i--) this.off += this.seq[i - 1].len; }
    if (mark) this.on.bar?.(mark[1], mark[2]);
    while (this.queue.length && this.queue[0].at <= t) this.live.push(this.queue.shift());
    this.live = this.live.filter(e => e.end > t);
    const m = new Map(), r = new Set(); for (const e of this.live) { m.set(e.m, e.f); if (e.h === 'd') r.add(e.m); } this.on.notes?.(m, r);
    if (this.since) this.on.at?.(this.seq[this.pos]?.bar, (t - this.since) * this.bpm / 60 + (this.off || 0));
    if (this.since) this.on.beat?.(Math.floor((t - this.since) * this.bpm / 60 + (this.off || 0)));
  }
  stop() { const was = this.playing; this.run = null; this.playing = false; clearInterval(this.timer); if (was) { hush(); this.on.notes?.(new Map()); this.on.stop?.(); } }
}
function click(t, strong) {
  const ac = context(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = strong ? 1760 : 1180;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.4 : 0.25, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(output()); o.start(t); o.stop(t + 0.08);
}
