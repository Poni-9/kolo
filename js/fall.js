// Toni padajo na tipke: kar se dotakne klaviature, zaigraš. Desna roka ima barvo tonalitete, leva barvo slonove kosti.
import { mod, noteName, chordText } from './theory.js';

const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0], white = m => !BLACK[mod(m, 12)];
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };
export class Fall {
  constructor(el, { key } = {}) {
    this.c = Object.assign(document.createElement('canvas'), { className: 'pada' }); this.c.setAttribute('role', 'img'); el.replaceChildren(this.c); this.g = this.c.getContext('2d'); this.held = new Map(); this.M = null; this.pos = 0; this.st = {};
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(this.c);
    // Tipke so žive: z dotikom se da vaditi tudi brez klavirja
    const at = e => { const r = this.c.getBoundingClientRect(); return this.hit(e.clientX - r.left, e.clientY - r.top); }, up = e => { const m = this.held.get(e.pointerId); if (m == null) return; this.held.delete(e.pointerId); key?.(m, 0); this.paint(); };
    this.c.onpointerdown = e => { const m = at(e); if (m == null) return; e.preventDefault(); this.c.setPointerCapture(e.pointerId); this.held.set(e.pointerId, m); key?.(m, 1); this.paint(); }; this.c.onpointerup = this.c.onpointercancel = up;
  }
  // Obseg: vsi toni izbranega dela, vsaj dve oktavi
  load({ notes, bars, k, ch, bpm }, { range = notes, fingers = true } = {}) {
    const P = (range.length ? range : notes).map(n => n[2]); let lo = Math.min(...P, 60), hi = Math.max(...P, 64); while (hi - lo < 23) { if (lo > 36) lo--; if (hi < 96) hi++; if (lo <= 36 && hi >= 96) break; } while (!white(lo) || ![0, 5].includes(mod(lo, 12))) lo--; while (!white(hi) || ![4, 11].includes(mod(hi, 12))) hi++; if (P.length && Math.min(...P) - lo > 6) lo += mod(lo, 12) === 0 ? 5 : 7; if (P.length && hi - Math.max(...P) > 6) hi -= mod(hi, 12) === 11 ? 7 : 5;
    Object.assign(this, { M: { notes, bars, k, ch: ch || [] }, lo, hi, fingers, span: Math.min(8, Math.max(3, 2.9 * bpm / 60)) }); this.W = []; for (let m = lo; m <= hi; m++) if (white(m)) this.W.push(m); this.ix = new Map(this.W.map((m, i) => [m, i])); this.size();
    this.c.setAttribute('aria-label', `Klaviatura od ${noteName(lo, k)} do ${noteName(hi, k)} s toni, ki padajo nanjo`);
  }
  size() { const r = devicePixelRatio || 1, w = this.c.clientWidth, h = this.c.clientHeight; if (!w || !h) return; if (this.c.width !== Math.round(w * r) || this.c.height !== Math.round(h * r)) { this.c.width = Math.round(w * r); this.c.height = Math.round(h * r); } this.g.setTransform(r, 0, 0, r, 0, 0); this.w = w; this.h = h; const s = getComputedStyle(this.c); this.col = { r: s.getPropertyValue('--k').trim() || '#9db8ff', l: '#f1eee6', bad: '#d3221a' }; this.paint(); }
  key(m) { const w = this.w / this.W.length; if (white(m)) return [this.ix.get(m) * w, w]; const i = this.ix.get(m - 1) ?? -1; return [(i + 1) * w - w * 0.31, w * 0.62]; }
  hit(x, y) { if (!this.M || y < this.top) return null; const b = this.top + (this.h - this.top) * 0.6; if (y < b) for (let m = this.lo; m <= this.hi; m++) if (!white(m)) { const [a, w] = this.key(m); if (x >= a - 2 && x <= a + w + 2) return m; } return this.W[Math.min(this.W.length - 1, Math.floor(x / (this.w / this.W.length)))]; }
  // st: { on: Map, want: Map(ton → roka), bad: Set, dim: roka, ki je ne vadiš, only: toni, ki so že najdeni; pri drugih vidiš samo ritem }
  draw(pos, st = {}) { this.pos = pos; this.st = st; this.paint(); }
  paint() {
    const g = this.g, M = this.M; if (!M || !this.w) return; const { w, h, lo, hi } = this, S = this.st, kh = Math.max(66, Math.min(128, h * 0.27, w / this.W.length * 5.6)), top = (this.top = h - kh), ppb = top / this.span, y = q => top - (q - this.pos) * ppb, end = this.pos + this.span, ww = w / this.W.length;
    g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, w, top); g.lineWidth = 1; for (const m of this.W) if (mod(m, 12) === 0 || mod(m, 12) === 5) { g.strokeStyle = mod(m, 12) ? '#ffffff0d' : '#ffffff1c'; const x = Math.round(this.ix.get(m) * ww) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, top); g.stroke(); }
    g.font = '600 12px Kolo,sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; M.bars.forEach(([q, m], i) => { if (q > end || q + m < this.pos) return; for (let j = 0; j < m; j++) { const Y = Math.round(y(q + j)) + 0.5; if (Y > top || Y < 0) continue; g.strokeStyle = j ? '#ffffff10' : '#ffffff45'; g.beginPath(); g.moveTo(0, Y); g.lineTo(w, Y); g.stroke(); } });
    const L = M.notes.filter(n => n[0] < end && n[0] + Math.max(n[1], 0.1) > this.pos - 0.02).sort((a, b) => white(b[2]) - white(a[2]));
    const blind = new Set(); for (const n of L) {
      const [q, d, m, hand, , f] = n; if (m < lo || m > hi) continue; if (S.only && !S.only.has(n)) { if (S.dim === hand || blind.has(q)) continue; blind.add(q); const a = Math.min(top, y(q)), H = Math.max(7, a - Math.max(-20, y(q + d)) - 3); g.globalAlpha = 0.16; g.fillStyle = this.col[hand]; round(g, 5, a - H - 1, w - 10, H, 5); g.fill(); continue; }
      const [x, kw] = this.key(m), a = Math.min(top, y(q)), b = Math.max(-20, y(q + d)), H = Math.max(9, a - b - 2), dim = S.dim === hand, now = q <= this.pos + 0.02; g.globalAlpha = dim ? 0.26 : 1; g.fillStyle = this.col[hand]; round(g, x + 1.5, a - H - 1, kw - 3, H, 5); g.fill(); if (!white(m)) { g.fillStyle = '#0000004d'; g.fill(); }
      if (f && this.fingers && !dim && kw > 10 && H > 15 && !(now && a - 6 > top - 1 && H < 18)) { g.fillStyle = '#0b0b0c'; g.font = `700 ${Math.min(15, kw * 0.78)}px Kolo,sans-serif`; g.textAlign = 'center'; g.fillText(f, x + kw / 2, Math.min(a, top) - 5); }
    } g.globalAlpha = 1; g.font = '600 13px Kolo,sans-serif'; g.textAlign = 'left';
    if (!S.only) for (const [q, c] of M.ch) { if (q > end || q < this.pos - 0.6) continue; const Y = y(q) - 5, t = chordText(c, M.k), W = g.measureText(t).width; if (Y > top) continue; g.fillStyle = '#0b0c0dcc'; g.fillRect(4, Y - 13, W + 6, 17); g.fillStyle = '#f1eee6'; g.fillText(t, 7, Y); }
    // Klaviatura
    const glow = m => (S.bad?.has(m) ? this.col.bad : S.on?.get(m) ? this.col[S.on.get(m)] : [...this.held.values()].includes(m) ? '#8f8c84' : ''); g.fillStyle = '#000'; g.fillRect(0, top, w, kh);
    for (const m of this.W) { const [x] = this.key(m), c = glow(m), want = S.want?.get(m); g.fillStyle = c || '#dcd8ce'; round(g, x + 0.6, top + 1, ww - 1.2, kh - 3, 3); g.fill(); if (want && !c) { g.fillStyle = this.col[want]; g.globalAlpha = want === 'l' ? 1 : 0.75; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = want === 'l' ? '#8a6d2f' : '#1b2a55'; round(g, x + 2.4, top + 3, ww - 4.8, kh - 7, 3); g.stroke(); } if (S.bad?.has(m)) this.cross(x + ww / 2, top + kh * 0.8, Math.min(9, ww * 0.3)); else if (mod(m, 12) === 0 && ww > 9) { g.fillStyle = '#5a5852'; g.font = `600 ${Math.min(12, ww * 0.72)}px Kolo,sans-serif`; g.textAlign = 'center'; g.fillText('C' + (Math.floor(m / 12) - 1), x + ww / 2, h - 7); } }
    for (let m = lo; m <= hi; m++) if (!white(m)) { const [x, kw] = this.key(m), c = glow(m), want = S.want?.get(m); g.fillStyle = c || '#17181a'; round(g, x, top, kw, kh * 0.62, 3); g.fill(); if (want && !c) { g.fillStyle = this.col[want]; round(g, x + 1, top, kw - 2, kh * 0.61, 3); g.fill(); g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke(); } else if (c) { g.lineWidth = 1.5; g.strokeStyle = '#0008'; g.stroke(); if (S.bad?.has(m)) this.cross(x + kw / 2, top + kh * 0.44, Math.min(7, kw * 0.32)); } }
    g.fillStyle = '#ffffff30'; g.fillRect(0, top - 1, w, 1.5);
  }
  cross(x, y, r) { const g = this.g; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
  close() { this.ro.disconnect(); }
}
