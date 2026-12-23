// Kolo: fizika potega in vrtenja, risanje. Plošča je slika, ki jo vrti grafična kartica, zato teče gladko tudi na šibki tablici.
import { mod } from './theory.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// Ena zanka za vsa kolesa
const live = new Set();
let raf = 0;
const frame = t => { for (const w of live) if (!w.step(t)) live.delete(w); raf = live.size ? requestAnimationFrame(frame) : 0; };
const run = w => { live.add(w); raf ||= requestAnimationFrame(frame); };

export class Wheel {
  // o: side (0 kazalec desno, 1 levo), hub, look, onStart, onSpin(v), onPick(i), onTap(i), onTick(hitrost), onFlap(kot)
  constructor(el, o) {
    Object.assign(this, { side: 0, hub: 0.2, items: [], rot: 0, baked: 0, mode: 'rest', R: 0, flap: 0, fv: 0, at: 0, cell: 0, dir: 1, last: 0 }, o);
    this.el = el;
    el.innerHTML = '<div class="disc"><canvas></canvas><canvas class="hi"></canvas></div><i class="gloss"></i><i class="cap"></i>';
    this.disc = el.firstChild; [this.cv, this.hi] = this.disc.children;
    this.bind();
  }
  get w() { return 360 / (this.items.length || 1); }
  get spinning() { return this.mode === 'spin' || this.mode === 'back'; }
  get zero() { return this.side ? 180 : 0; }
  under() { return mod(Math.round(-this.rot / this.w), this.items.length || 1); }

  size(R) {
    if (R === this.R) return;
    this.R = R; this.fit = new Map();
    const S = Math.ceil(2 * R), D = Math.min(devicePixelRatio || 1, 2.25, 2300 / S);
    this.D = D;
    for (const e of [this.el, this.cv]) { e.style.width = e.style.height = S + 'px'; }
    this.cv.width = this.cv.height = Math.round(S * D);
    this.el.style.setProperty('--hub', 2 * R * this.hub + 'px');
    this.draw(); if (this.mode === 'rest') this.light(this.at, true);
  }
  set(items, i = 0) {
    this.stop(); this.items = items; this.fit = new Map(); this.at = clamp(i, 0, Math.max(0, items.length - 1)); this.rot = -this.at * this.w; this.cell = this.cellAt();
    this.draw(); this.light(this.at, true);
  }

  // ---------- Risanje ----------
  draw() {
    if (!this.R) return;
    const { R, D, items, look } = this, n = items.length, g = this.cv.getContext('2d'), w = TAU / (n || 1), rim = clamp(R * 0.046, 9, 22), ri = R - rim, hub = R * this.hub, z = (this.zero + this.rot) * RAD;
    this.baked = this.rot; this.pose();
    g.setTransform(D, 0, 0, D, R * D, R * D); g.clearRect(-R, -R, 2 * R, 2 * R);
    const wedge = (r, a, b) => { g.beginPath(); if (n < 2) g.arc(0, 0, r, 0, TAU); else { g.moveTo(0, 0); g.arc(0, 0, r, a, b); g.closePath(); } };
    if (!n) { wedge(ri, 0, TAU); g.fillStyle = '#121314'; g.fill(); }
    items.forEach((x, i) => { wedge(ri, z + (i - 0.5) * w, z + (i + 0.5) * w); g.fillStyle = look.fill(x, i, n); g.fill(); });
    const G = g.createRadialGradient(0, 0, hub, 0, 0, ri);
    G.addColorStop(0, 'rgba(0,0,0,.42)'); G.addColorStop(0.4, 'rgba(0,0,0,.1)'); G.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = G; g.beginPath(); g.arc(0, 0, ri, 0, TAU); g.fill();
    if (n > 1) { g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < n; i++) { const a = z + (i + 0.5) * w; g.moveTo(hub * Math.cos(a), hub * Math.sin(a)); g.lineTo(ri * Math.cos(a), ri * Math.sin(a)); } g.stroke(); }
    items.forEach((x, i) => { g.save(); g.rotate(z + i * w - (this.side ? Math.PI : 0)); look.text(g, x, false, this.box(ri, w, hub), this); g.restore(); });
    g.lineWidth = rim; g.strokeStyle = '#0a0a0b'; g.beginPath(); g.arc(0, 0, R - rim / 2, 0, TAU); g.stroke();
    g.lineWidth = 1; g.strokeStyle = '#43464b'; g.beginPath(); g.arc(0, 0, R - 0.6, 0, TAU); g.stroke();
    g.strokeStyle = '#2a2c2f'; g.beginPath(); g.arc(0, 0, ri, 0, TAU); g.stroke();
    // Uglaševalni žebljički na mejah polj
    const p = clamp(rim * 0.2, 2, 4.5);
    if (n > 1) for (let i = 0; i < n; i++) {
      const a = z + (i + 0.5) * w, x = (R - rim / 2) * Math.cos(a), y = (R - rim / 2) * Math.sin(a), q = g.createRadialGradient(x - p * 0.4, y - p * 0.4, 0, x, y, p);
      q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#b7babf'); q.addColorStop(1, '#54575c'); g.fillStyle = q; g.beginPath(); g.arc(x, y, p, 0, TAU); g.fill();
    }
  }
  box(ri, w, hub) { return { ri, hub, w, h: Math.min(ri * w, ri) }; }
  // Osvetli izžrebano polje
  light(i, now) {
    const { R, D, items, look, hi } = this, n = items.length;
    if (!R || !n) { hi.style.opacity = 0; return; }
    const w = TAU / n, rim = clamp(R * 0.046, 9, 22), ri = R - rim, hub = R * this.hub, H = Math.ceil(n < 3 ? 2 * R : 2 * R * Math.sin(w / 2) + 4), W = Math.ceil(n < 3 ? 2 * R : R), ox = n < 3 ? R : 0;
    hi.width = Math.round(W * D); hi.height = Math.round(H * D);
    hi.style.cssText = `width:${W}px;height:${H}px;left:${R - ox}px;top:${R - H / 2}px;transform-origin:${ox}px 50%;transform:rotate(${this.zero + i * this.w + this.baked}deg);opacity:${hi.style.opacity || 0}`;
    const g = hi.getContext('2d'); g.setTransform(D, 0, 0, D, ox * D, H * D / 2);
    g.beginPath(); if (n < 2) g.arc(0, 0, ri, 0, TAU); else { g.moveTo(0, 0); g.arc(0, 0, ri, -w / 2, w / 2); g.closePath(); }
    g.save(); g.clip();
    const f = look.lit(items[i]), G = g.createRadialGradient(0, 0, hub, 0, 0, ri);
    g.fillStyle = f; g.fill(); G.addColorStop(0, 'rgba(0,0,0,.2)'); G.addColorStop(0.45, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fill();
    if (this.side) g.rotate(Math.PI);
    look.text(g, items[i], true, this.box(ri, w, hub), this); g.restore();
    if (now) hi.style.transition = 'none';
    hi.offsetWidth; hi.style.transition = ''; hi.style.opacity = 1;
  }
  dim() { this.hi.style.opacity = 0; }
  pose() { this.disc.style.transform = `rotate(${this.rot - this.baked}deg)`; }

  // ---------- Gibanje ----------
  cellAt() { return Math.floor(this.rot / this.w + 0.5); }
  move(r, dt = 16) {
    const v = (r - this.rot) / Math.max(4, dt); // °/ms
    this.rot = r; this.pose();
    if (this.items.length < 2) return;
    const c = this.cellAt();
    if (c !== this.cell) { this.dir = Math.sign(c - this.cell); this.cell = c; this.onTick?.(Math.abs(v)); }
    // Žebljiček potiska jeziček kazalca, dokler ne zdrsne mimo
    const p = mod(r / this.w + 0.5, 1), e = this.edge(), fast = Math.abs(v) * dt > this.w * 0.6;
    this.push = fast ? this.dir * (0.6 + Math.random() * 0.4) : this.dir > 0 && p < e ? p / e : this.dir < 0 && p > 1 - e ? -(1 - p) / e : 0;
  }
  edge() { return Math.min(0.34, 13 / (this.R * this.w * RAD)); }
  tongue(dt) {
    if (this.push) { this.flap = this.push; this.fv = 0; }
    else { const s = Math.min(dt, 34) / 1000; this.fv += (-this.flap * 1500 - this.fv * 34) * s; this.flap += this.fv * s; if (Math.abs(this.flap) < 0.01 && Math.abs(this.fv) < 0.3) this.flap = this.fv = 0; }
    if (this.flap !== this.shown) { this.shown = this.flap; this.onFlap?.(-24 * this.flap); }
    return this.flap !== 0;
  }
  stop() { this.mode = 'rest'; this.done = null; this.swap = null; this.push = 0; }
  step(t) {
    const dt = clamp(t - this.last, 1, 60); this.last = t;
    const { mode } = this;
    if (mode === 'spin' || mode === 'glide') {
      const x = clamp((t - this.t0) / this.T, 0, 1);
      this.move(this.a + (this.b - this.a) * (1 - (1 - x) ** 3), dt);
      if (this.swap && x > 0.05) { this.swap(); this.swap = null; }
      if (x >= 1) { if (this.c != null) { this.mode = 'back'; this.t0 = t; this.a = this.rot; } else this.rest(); }
    } else if (mode === 'back') {
      // Žebljička ni bilo mogoče preskočiti: kolo se odbije nazaj in zaniha
      const s = (t - this.t0) / 1000;
      this.move(this.c + (this.a - this.c) * Math.exp(-6.5 * s) * Math.cos(10 * s), dt);
      if (s > 0.62) { this.rot = this.c; this.c = null; this.rest(); }
    } else if (mode === 'rest') this.push = 0;
    const f = this.tongue(dt);
    return f || this.mode !== 'rest';
  }
  rest() { const d = this.done; this.stop(); this.at = this.under(); this.cell = this.cellAt(); this.draw(); this.light(this.at); d?.(this.at); }

  // Zavrti do polja i. Začetna hitrost je hitrost prsta (°/ms), zato preide iz potega brez skoka.
  spin(i, v, done, swap) {
    const n = this.items.length; if (!n) return;
    const d = v < 0 ? -1 : 1, s = clamp(Math.abs(v), 0.36, 2.6), T = 2700 + 1450 * s, w = this.w, e = this.edge(), q0 = this.rot * d;
    const tense = n > 2 && Math.random() < 0.3, centre = -i * w * d;
    // Prostor za ustavitev: ko je jeziček že prost in pred naslednjim žebljičkom
    const goal = centre + w * (tense ? 0.5 + e * 0.6 : n < 2 ? 0 : -0.5 + e + 0.05 + Math.random() * (0.9 - e));
    const k = Math.max(Math.round((q0 + s * T / 3 - goal) / 360), Math.ceil((q0 + 300 - goal) / 360)), end = goal + k * 360;
    this.stop(); this.dim();
    this.c = tense ? (centre + k * 360 + w * (0.44 - Math.random() * 0.12)) * d : null;
    if (calm()) { this.rot = this.c ?? end * d; this.c = null; swap?.(); this.done = done; this.rest(); return; }
    this.mode = 'spin'; this.a = this.rot; this.b = end * d; this.T = 3 * (end - q0) / s; this.t0 = this.last = performance.now(); this.done = done; this.swap = swap; this.dir = d;
    run(this);
  }
  glide(i, done) {
    const w = this.w, to = this.rot + mod(-i * w - this.rot + 180, 360) - 180;
    this.stop(); this.c = null; this.done = done;
    if (calm() || Math.abs(to - this.rot) < 0.05) { this.rot = to; this.rest(); return; }
    if (this.under() !== i) this.dim();
    this.mode = 'glide'; this.a = this.rot; this.b = to; this.T = clamp(Math.abs(to - this.rot) * 9, 220, 700); this.t0 = this.last = performance.now(); this.dir = Math.sign(to - this.rot);
    run(this);
  }

  // ---------- Prst, miška, tipke ----------
  bind() {
    const el = this.el; let D = null;
    const pos = e => { const b = el.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { a: Math.atan2(y, x) / RAD, r: Math.hypot(x, y) }; };
    el.addEventListener('pointerdown', e => {
      if (D || e.button || !this.items.length) return;
      const p = pos(e); if (p.r > this.R + 4) return;
      const was = this.spinning; this.onStart?.(); this.stop(); this.c = null; this.mode = 'drag'; this.last = performance.now(); run(this);
      try { el.setPointerCapture(e.pointerId); } catch {}
      D = { id: e.pointerId, a: p.a, a0: p.a, r: p.r, sum: 0, t0: e.timeStamp, was, q: [[e.timeStamp, 0]] }; el.classList.add('held');
    });
    el.addEventListener('pointermove', e => {
      if (!D || e.pointerId !== D.id) return;
      const p = pos(e); if (p.r < Math.min(24, this.R * 0.12)) { D.a = p.a; return; }
      const d = mod(p.a - D.a + 180, 360) - 180; if (!d) return;
      D.a = p.a; D.sum += d; D.q.push([e.timeStamp, D.sum]); while (D.q.length > 2 && e.timeStamp - D.q[0][0] > 90) D.q.shift();
      if (Math.abs(D.sum) * RAD * this.R > 5) { if (!D.moved) { D.moved = true; this.dim(); } this.move(this.rot + d, 16); }
    });
    const up = e => {
      if (!D || e.pointerId !== D.id) return;
      const { q, sum, moved, a0, was, t0 } = D, l = q[q.length - 1]; D = null; el.classList.remove('held');
      const v = e.timeStamp - l[0] > 80 ? 0 : (l[1] - q[0][1]) / Math.max(8, l[0] - q[0][0]), px = Math.abs(v) * RAD * this.R;
      this.mode = 'rest';
      if (e.type !== 'pointercancel' && moved && px > 0.3 && Math.abs(v) > 0.05 && Math.abs(sum) * RAD * this.R > 14) { this.onSpin?.(this.boost(v)); return; }
      // Dotik polja ga izbere, dotik izžrebanega ga odpre
      const tap = !moved && !was && e.type === 'pointerup' && e.timeStamp - t0 < 500, i = tap ? mod(Math.round((a0 - this.zero - this.rot) / this.w), this.items.length) : this.under();
      if (tap && i === this.at) { this.onTap?.(i); return; }
      this.glide(i, () => (moved || tap || was) && this.onPick?.(i));
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', e => {
      if (!this.items.length || this.mode === 'drag') return;
      const s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!this.spinning) { this.onStart?.(); this.onSpin?.(1.1 + Math.random()); } }
      else if (s && !this.spinning) { e.preventDefault(); e.stopPropagation(); const i = mod(this.at + s, this.items.length); this.glide(i, () => this.onPick?.(i)); }
    });
  }
  // Velik krog ima pri istem prstu manjšo kotno hitrost: preračuna v občutek običajnega kolesa
  boost(v) { return v * clamp(this.R / 210, 1, 1.8); }
}

// ---------- Videz obeh koles ----------
const IVORY = '#f1eee6', INK = '#0b0b0c';
export const songLook = {
  fill: (s, i, n) => (n % 2 && i === n - 1 && n > 1 ? '#2b2d31' : i % 2 ? '#17181a' : '#212326'),
  lit: () => IVORY,
  text(g, s, on, { ri, hub, h }, wheel) {
    const pad = Math.max(13, ri * 0.052), room = ri - hub - pad - 12;
    let f = wheel.fit.get(s.id);
    if (!f) {
      let size = clamp(h * 0.37, 13, 30), t = s.t.replace(/\s*\(.*?\)/g, '') || s.t; const min = Math.max(11.5, size * 0.66), font = x => { g.font = `600 ${x}px "Kolo Ozka",sans-serif`; };
      font(size); while (g.measureText(t).width > room && size > min) font(size -= 0.5);
      if (g.measureText(t).width > room) { while (t.length > 4 && g.measureText(t + '…').width > room) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
      wheel.fit.set(s.id, f = { size, t });
    }
    g.font = `600 ${f.size}px "Kolo Ozka",sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = on ? INK : '#e6e3da'; g.fillText(f.t, ri - pad, 1);
  },
};
export const keyLook = color => ({
  fill: k => (k.mol ? '#0f1011' : '#eae7df'),
  lit: k => color(k.i),
  text(g, k, on, { ri, h }) {
    const f = clamp(h * 0.52, 13, 46), x = -(ri - Math.max(11, ri * 0.062));
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = on || !k.mol ? INK : '#eae7df';
    g.font = `700 ${f}px "Kolo Siroka",sans-serif`; g.fillText(k.n, x, 1);
    const w = g.measureText(k.n).width; g.font = `500 ${f * 0.48}px Kolo,sans-serif`; g.globalAlpha = 0.72; g.fillText(k.mode, x + w + f * 0.18, f * 0.13); g.globalAlpha = 1;
  },
});
