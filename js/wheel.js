// Kolo: fizika potega in vrtenja, risanje. Plošča je slika, ki jo vrti grafična kartica, zato teče gladko tudi na šibki tablici.
import { mod } from './theory.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const EASE = 'cubic-bezier(.333333,1,.666667,1)'; // natanko 1 − (1 − x)³, zato se računani in vidni kot ujemata
const BACK = 620, turn = a => `rotate(${+a.toFixed(3)}deg)`;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// Žebljiček se nariše enkrat in nato samo odtisne
const pegs = new Map();
function peg(p, D) {
  const k = p.toFixed(2) + '/' + D.toFixed(2); if (pegs.has(k)) return pegs.get(k);
  const c = document.createElement('canvas'), s = Math.ceil((2 * p + 2) * D), g = c.getContext('2d'), m = p + 1; c.width = c.height = s; g.scale(s / (2 * p + 2), s / (2 * p + 2));
  const q = g.createRadialGradient(m - p * 0.4, m - p * 0.4, 0, m, m, p); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#b7babf'); q.addColorStop(1, '#54575c'); g.fillStyle = q; g.beginPath(); g.arc(m, m, p, 0, TAU); g.fill();
  pegs.set(k, c); return c;
}

export class Wheel {
  // o: side (0 kazalec desno, 1 levo), hub, look, tip (jeziček kazalca), onStart, onSpin(v), onPick(i), onTap(i), onTick(hitrost), onTicks([[ms, hitrost]], začetek) → preklic
  // Pot kolesa, nihanje jezička in vsi tiki se izračunajo ob izpustu. Naprej ju vrti grafični del naprave,
  // tike pa odda zvočna kartica, zato vrtenje ne zastane, tudi če ima program medtem drugo delo.
  constructor(el, o) {
    Object.assign(this, { side: 0, hub: 0.2, items: [], rot: 0, baked: 0, mode: 'rest', R: 0, flap: 0, fv: 0, push: 0, at: 0, cell: 0, dir: 1 }, o);
    this.el = el;
    el.innerHTML = '<div class="disc"><canvas></canvas><canvas class="hi"></canvas></div><i class="gloss"></i><i class="cap"></i>';
    this.disc = el.firstChild; [this.cv, this.hi] = this.disc.children;
    this.bind();
  }
  get w() { return 360 / (this.items.length || 1); }
  get spinning() { return this.mode === 'spin'; }
  get rot() { return this.anim ? this.angle(performance.now() - this.t0) : this.r; }
  set rot(a) { this.r = a; }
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
    if (!this.shownOnce) return; // prvič nariše set(), ko so polja znana
    this.draw(); if (this.mode === 'rest') this.light(this.at, true);
  }
  set(items, i = 0) {
    this.shownOnce = true; this.stop(); this.items = items; this.fit = new Map(); this.at = clamp(i, 0, Math.max(0, items.length - 1)); this.rot = -this.at * this.w; this.cell = this.cellAt();
    this.draw(); this.light(this.at, true);
  }

  // ---------- Risanje ----------
  draw() {
    if (!this.R) return;
    const { R, D, items, look } = this, n = items.length, g = this.cv.getContext('2d'), w = TAU / (n || 1), rim = clamp(R * 0.046, 9, 22), ri = R - rim, hub = R * this.hub, z = (this.zero + (this.anim ? this.baked : this.rot)) * RAD;
    if (!this.anim) { this.baked = this.rot; this.pose(); } // med vrtenjem se zamenja le slika, ne pa njena lega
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
    const p = clamp(rim * 0.2, 2, 4.5), P = n > 1 && peg(p, D);
    if (P) for (let i = 0; i < n; i++) { const a = z + (i + 0.5) * w; g.drawImage(P, (R - rim / 2) * Math.cos(a) - p - 1, (R - rim / 2) * Math.sin(a) - p - 1, 2 * p + 2, 2 * p + 2); }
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
  pose() { this.disc.style.transform = turn(this.rot - this.baked); }

  // ---------- Gibanje ----------
  cellAt(r = this.rot) { return Math.floor(r / this.w + 0.5); }
  edge() { return Math.min(0.34, 13 / (this.R * this.w * RAD)); }
  // Premik za en korak: javi prestop v drugo polje in koliko žebljiček potiska jeziček, dokler ne zdrsne mimo
  pass(r, d) {
    if (this.items.length < 2) return false;
    const c = this.cellAt(r), hit = c !== this.cell; if (hit) { this.dir = Math.sign(c - this.cell); this.cell = c; }
    const p = mod(r / this.w + 0.5, 1), e = this.edge();
    this.push = Math.abs(d) > this.w * 0.6 ? this.dir * (0.6 + Math.random() * 0.4) : this.dir > 0 && p < e ? p / e : this.dir < 0 && p > 1 - e ? -(1 - p) / e : 0;
    return hit;
  }
  tongue(ms) {
    if (this.push) { this.flap = this.push; this.fv = 0; return; }
    const s = ms / 1000; this.fv += (-this.flap * 1500 - this.fv * 34) * s; this.flap += this.fv * s; if (Math.abs(this.flap) < 0.01 && Math.abs(this.fv) < 0.3) this.flap = this.fv = 0;
  }
  // Med vlečenjem jeziček spremlja prst
  follow() {
    if (this.raf) return; let last = performance.now();
    const f = t => { this.tongue(clamp(t - last, 1, 34)); last = t; this.tip.style.transform = turn(-24 * this.flap); this.raf = this.mode === 'drag' || this.flap ? requestAnimationFrame(f) : 0; };
    this.raf = requestAnimationFrame(f);
  }
  // Kot t milisekund po izpustu: zaviranje, nato odboj nazaj, če žebljička ni bilo mogoče preskočiti
  angle(t) {
    if (t < this.T) return this.a + (this.b - this.a) * (1 - (1 - Math.max(0, t) / this.T) ** 3);
    if (this.c == null) return this.b;
    const s = t - this.T; return s >= BACK ? this.c : this.c + (this.b - this.c) * Math.exp(-0.0065 * s) * Math.cos(0.01 * s);
  }
  ride(mode, to, T, done) {
    const from = this.r, all = T + (this.c == null ? 0 : BACK), F = [{ transform: turn(from - this.baked), easing: EASE, offset: 0 }, { transform: turn(to - this.baked), offset: T / all }], tips = [], L = [], step = 1000 / 60; let odd = false;
    Object.assign(this, { mode, a: from, b: to, T, done, t0: performance.now() });
    for (let t = T + 20; t < all + 1; t += 20) F.push({ transform: turn(this.angle(t) - this.baked), offset: Math.min(1, t / all) });
    // Jeziček in tiki: isti račun kot med vlečenjem, le da se odvije vnaprej
    cancelAnimationFrame(this.raf); this.raf = 0; tips.push([0, this.flap]);
    for (let t = step, was = from; t < all || this.flap; t += step) {
      const r = this.angle(t), c = this.cell; if (t >= all) this.push = 0;
      else if (this.pass(r, r - was)) L.push([t - step * clamp((r - (Math.max(c, this.cell) - 0.5) * this.w) / (r - was), 0, 1), Math.abs(r - was) / step]);
      const fast = Math.abs(r - was) > this.w * 0.6 && (odd = !odd); was = r; this.tongue(step); if (fast) continue; // pri veliki hitrosti zadošča vsaka druga lega
      const n = tips.length; if (n > 1 && tips[n - 1][1] === this.flap && tips[n - 2][1] === this.flap) tips[n - 1][0] = t; else tips.push([t, this.flap]);
    }
    const end = Math.max(all, tips[tips.length - 1][0]); this.tips = tips; this.push = 0;
    this.anim = this.disc.animate(F, { duration: all, fill: 'forwards' }); this.wave = this.tip.animate(tips.map(([t, f]) => ({ transform: `rotate(${Math.round(-240 * f) / 10}deg)`, offset: t / end })), end);
    this.tip.style.transform = ''; this.anim.startTime = this.wave.startTime = this.t0; this.anim.onfinish = () => this.rest(); this.mute = this.onTicks?.(L, this.t0);
  }
  // Ustavi na mestu, kjer kolo ta hip je (prijem med vrtenjem)
  stop() {
    clearTimeout(this.later); this.done = null;
    if (this.anim) {
      const t = performance.now() - this.t0, i = this.tips.findIndex(x => x[0] > t), [p, q] = i > 0 ? [this.tips[i - 1], this.tips[i]] : [[0, 0], [1, 0]];
      this.r = this.angle(t); this.cell = this.cellAt(this.r); this.flap = p[1] + (q[1] - p[1]) * clamp((t - p[0]) / (q[0] - p[0]), 0, 1); this.fv = 0; this.free(); this.pose(); this.mute?.();
    }
    this.wave?.cancel(); this.wave = null; this.mode = 'rest';
  }
  free() { const A = this.anim; this.anim = null; A.onfinish = null; A.cancel(); }
  rest() {
    const d = this.done; clearTimeout(this.later); if (this.anim) { this.free(); this.flap = this.fv = 0; }
    this.r = this.c ?? this.b; this.c = this.done = null; this.mode = 'rest'; this.at = this.under(); this.cell = this.cellAt(); this.draw(); this.light(this.at); d?.(this.at);
  }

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
    if (calm()) { this.b = end * d; swap?.(); this.done = done; this.rest(); return; }
    this.ride('spin', end * d, 3 * (end - q0) / s, done); if (swap) this.later = setTimeout(swap, this.T * 0.05);
  }
  glide(i, done) {
    this.stop(); this.c = null;
    const to = this.r + mod(-i * this.w - this.r + 180, 360) - 180, far = Math.abs(to - this.r);
    if (calm() || far < 0.05) { this.b = to; this.done = done; this.rest(); return; }
    if (this.under() !== i) this.dim();
    this.ride('glide', to, clamp(far * 9, 220, 700), done);
  }

  // ---------- Prst, miška, tipke ----------
  bind() {
    const el = this.el; let D = null;
    const pos = e => { const b = el.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { a: Math.atan2(y, x) / RAD, r: Math.hypot(x, y) }; };
    el.addEventListener('pointerdown', e => {
      if (D || e.button || !this.items.length) return;
      const p = pos(e); if (p.r > this.R + 4) return;
      const was = this.spinning; this.onStart?.(); this.stop(); this.c = null; this.mode = 'drag'; this.follow();
      try { el.setPointerCapture(e.pointerId); } catch {}
      D = { id: e.pointerId, a: p.a, a0: p.a, r: p.r, sum: 0, t0: e.timeStamp, was, q: [[e.timeStamp, 0]] }; el.classList.add('held');
    });
    el.addEventListener('pointermove', e => {
      if (!D || e.pointerId !== D.id) return;
      const p = pos(e); if (p.r < Math.min(24, this.R * 0.12)) { D.a = p.a; return; }
      const d = mod(p.a - D.a + 180, 360) - 180; if (!d) return;
      D.a = p.a; D.sum += d; D.q.push([e.timeStamp, D.sum]); while (D.q.length > 2 && e.timeStamp - D.q[0][0] > 90) D.q.shift();
      if (Math.abs(D.sum) * RAD * this.R > 5) { if (!D.moved) { D.moved = true; this.dim(); } this.r += d; this.pose(); if (this.pass(this.r, d)) this.onTick?.(Math.abs(d) / 16); }
    });
    const up = e => {
      if (!D || e.pointerId !== D.id) return;
      const { q, sum, moved, a0, was, t0 } = D, l = q[q.length - 1]; D = null; el.classList.remove('held');
      const v = e.timeStamp - l[0] > 80 ? 0 : (l[1] - q[0][1]) / Math.max(8, l[0] - q[0][0]), px = Math.abs(v) * RAD * this.R;
      this.mode = 'rest'; this.push = 0;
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
      font(size); const wide = g.measureText(t).width; if (wide > room) font(size = Math.max(min, Math.floor(size * room / wide * 2) / 2)); // širina raste z velikostjo, zato zadošča eno merjenje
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
    const w = g.measureText(k.n).width; g.font = `600 ${f * 0.5}px "Kolo Ozka",sans-serif`; g.globalAlpha = 0.72; g.fillText(k.mode, x + w + f * 0.18, f * 0.13); g.globalAlpha = 1;
  },
});
