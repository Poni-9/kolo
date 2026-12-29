// Vadnica: en sam predvajalnik za vse, česar se učiš. Del za delom: desna, leva, obe, v tempu. Pokaže, da ti frazo poiskati na uho, počaka na vsak ton ali igra s tabo.
import { S, dev } from './store.js';
import { noteName, chordText, chordLabel } from './theory.js';
import { ribbon } from './trak.js';
import { piano, note, hush, unlock, context, now, output } from './sound.js';
import { Fall } from './fall.js';
import { Listener } from './listen.js';
import { split, between } from './material.js';
import { fingers } from './fingers.js';
import { ic, toast, alone, sheet, shut, time } from './ui.js';

export const STEPS = [['r', 'Desna', 1], ['l', 'Leva', 2], ['o', 'Obe', 4], ['o', 'V tempu', 8]], FULL = 15;
const MODES = [['poglej', 'Pokaži'], ['uho', 'Na uho'], ['cakaj', 'Počakaj'], ['zraven', 'Skupaj']];
// Risar not teče v ozadju in se zažene šele, ko prvič pogledaš note
let W = null, ids = 0; const jobs = new Map();
export function engrave(M, a, z, width, scale) { if (!W) { W = new Worker('app/note-delavec.js', { type: 'module' }); W.onmessage = ({ data: d }) => { const j = jobs.get(d.id); if (!j) return; jobs.delete(d.id); d.t === 'list' ? j[0](d.svg) : j[1](new Error('Not ni bilo mogoče narisati.')); }; W.onerror = e => { e.preventDefault(); for (const j of jobs.values()) j[1](new Error('Risar not se ni naložil.')); jobs.clear(); W = null; }; } const id = ++ids; return new Promise((ok, no) => { jobs.set(id, [ok, no]); W.postMessage({ t: 'list', id, mat: { notes: (M.raw || M.notes).map(n => n.slice(0, 4)), bars: M.bars, k: M.k, tri: M.tri, ch: (M.ch || []).map(([q, c]) => [q, chordLabel(c, M.k)]).filter((x, i, L) => !i || x[1] !== L[i - 1][1]) }, a, z, width, scale }); }); }

export class Lesson {
  constructor(host, cb = {}) {
    Object.assign(this, { E: host, cb, on: false, mode: 'poglej', pos: 0, rate: 0.6, M: null, P: [], D: [], part: 0, step: 0, bad: new Set(), L: [], err: 0 }); host.classList.add('ucna');
    host.innerHTML = `<div class="deli" data-deli role="group" aria-label="Deli"></div><div class="oder"></div><p class="rece" data-s role="status"></p><div class="ukazi"><div class="vkup koraki" data-koraki></div><div class="vkup" data-nacin></div><div class="vrsta"><div class="hitro"></div><button class="b w" data-u="igraj"></button><button class="b k" data-u="gre">Gre</button></div></div>`;
    this.q = s => host.querySelector(s); this.stage(this.q('.oder'), this.q('[data-nacin]'));
    host.addEventListener('click', this.tap = e => this.click(e)); document.addEventListener('tiho', this.shy = e => { if (e.detail !== this && e.detail !== this.tube && this.on) this.stop(); });
  }
  // Oder: note, padajoči toni in tipke; vadnica po izvedbi ima tu posnetek (watch.js)
  stage(E, N) {
    E.innerHTML = `<div class="trak" data-trak role="img" hidden></div><div class="partit" data-list hidden></div><div class="padec"><div data-pad></div><button class="ic" data-u="note" aria-label="Pokaži note" aria-pressed="false">${ic('nota')}</button></div>`; N.innerHTML = MODES.map(([m, t]) => `<button data-m="${m}">${t}</button>`).join(''); this.fall = new Fall(this.q('[data-pad]'), { key: (m, v) => this.touch(m, v) });
    this.ear = new Listener({ hit: m => { this.flash.set(m, performance.now()); }, miss: m => this.miss(m), next: () => this.next(), key: (m, v) => { if (v) this.keys.set(m, 'r'); else this.keys.delete(m); } }); this.flash = new Map(); this.keys = new Map();
  }
  close() { this.stop(); this.fall?.close(); this.E.removeEventListener('click', this.tap); document.removeEventListener('tiho', this.shy); if (this.url) URL.revokeObjectURL(this.url); this.url = ''; this.dead = true; }

  // ---------- Kaj se učim ----------
  cut() { return split(this.M); }
  pace(step) { return step < 3 ? 0.6 : 1; } // najprej počasi, nazadnje v pravem tempu
  open(M, P = [], { part, step, mode, rate } = {}) {
    const same = this.M?.id === M.id && this.M?.lv === M.lv, was = this.on; this.stop(); this.M = M; this.D = this.cut(); this.P = this.D.map((_, i) => P[i] || 0); this.whole = P[this.D.length] || 0; if (mode) this.mode = mode;
    const next = this.missing(); this.part = part != null ? Math.min(part, this.D.length > 1 ? this.D.length : 0) : (same && this.part < this.D.length ? this.part : next[0]); this.step = step ?? (same ? this.step : this.part === next[0] ? next[1] : this.first(this.part)); this.rate = rate ?? (same ? this.rate : this.pace(this.step)); this.seg(); if (was && same) this.start();
  }
  // Ponovljen del je znan, ko je znan prvi
  bits(i) { if (i >= this.D.length) return this.whole | 3; const d = this.D[i], n = this.has(i); return this.P[i] | (d.same >= 0 ? this.P[d.same] : 0) | (d.left >= 0 ? this.P[d.left] & 2 : 0) | (n.r && this.M.focus !== 'l' ? 0 : 1) | (n.l && this.M.focus !== 'r' ? 0 : 2) | (n.r && n.l ? 0 : 4); }
  has(i) { const d = this.D[i]; return (d.n ||= (N => ({ r: N.some(n => n[3] === 'r'), l: N.some(n => n[3] === 'l') }))(between(this.M, d.a, d.z).notes)); }
  first(i) { const b = this.bits(i), k = STEPS.findIndex(s => !(b & s[2])); return k < 0 ? 3 : k; }
  missing() { for (let i = 0; i < this.D.length; i++) if (this.D[i].same < 0 && this.bits(i) !== FULL) return [i, this.first(i)]; return this.D.length > 1 ? [this.D.length, this.whole & 4 ? 3 : 2] : [0, 3]; }
  get all() { return this.part >= this.D.length; }
  seg() {
    const M = this.M, d = this.all ? { a: 0, z: M.bars.length } : this.D[this.part], s = between(M, d.a, d.z), h = STEPS[this.step][0]; this.S = { ...s, ...d }; this.L = s.notes; this.hand = h; this.mine = s.notes.filter(n => h === 'o' || n[3] === h); this.pos = s.o; this.err = 0; this.W = null;
    this.names(); const show = { ...M, notes: s.notes }; this.fall.load(show, { range: this.mine.length ? this.mine : s.notes, fingers: S.dev.prs !== 0 }); fingers(M, d.a, d.z).then(ok => ok && !this.dead && this.S.a === d.a && this.fall.paint()).catch(() => {}); this.ui(); this.draw(); this.score();
  }
  go(part, step) { const on = this.on; this.stop(); this.part = Math.max(0, Math.min(this.D.length, part)); this.step = step ?? this.first(this.part); this.rate = this.pace(this.step); this.seg(); if (on) this.start(); this.cb.move?.(this.part, this.step); }

  // ---------- Videz ----------
  span(d) { return `takti ${d.a + 1}–${d.z}`; }
  tell(d) { return this.all ? 'Cela pesem od začetka do konca.' : d.same >= 0 ? `Isto kot del ${d.same + 1}. To že znaš, ko znaš tistega.` : (t => t[0].toUpperCase() + t.slice(1))(`${d.sec ? d.sec + ', ' : ''}${this.span(d)}.`) + (this.hand === 'l' && d.left >= 0 ? ` Leva je ista kot v delu ${d.left + 1}.` : ''); }
  ui() {
    const q = this.q, D = this.D, dot = i => { const b = this.bits(i), n = [1, 2, 4, 8].filter(x => b & x).length; return b === FULL ? ic('kljukica') : i < D.length ? `<i style="--n:${(n / 4).toFixed(2)}">${i + 1}</i>` : 'Vse'; }, d = D[this.part];
    q('[data-deli]').hidden = D.length < 2; q('[data-deli]').innerHTML = D.map((x, i) => `<button data-d="${i}" class="${x.same >= 0 ? 'isti' : ''}" aria-pressed="${i === this.part}" aria-label="Del ${i + 1}, ${this.span(x)}${x.same >= 0 ? `, isti kot del ${x.same + 1}` : ''}${this.bits(i) === FULL ? ', gre' : ''}">${dot(i)}</button>`).join('') + `<button data-d="${D.length}" class="vse" aria-pressed="${this.all}" aria-label="Vse skupaj">${dot(D.length)}</button>`; q('[data-deli] [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const b = this.bits(this.part), n = this.all ? { r: 1, l: 1 } : this.has(this.part); q('[data-koraki]').innerHTML = STEPS.map(([h, t, bit], i) => (h !== 'o' && (!n[h] || (this.M.focus && this.M.focus !== h))) || (i === 2 && !(n.r && n.l)) || (this.all && i < 2) ? '' : `<button data-k="${i}" aria-pressed="${i === this.step}">${b & bit ? ic('kljukica') : ''}<span>${t}</span></button>`).join('');
    for (const x of q('[data-nacin]').children) x.setAttribute('aria-pressed', x.dataset.m === this.mode); this.speed(); this.play_();
    if (!this.on) this.say(this.tell(d));
  }
  faster(up) { return Math.max(0.3, Math.min(1.2, Math.round((this.rate + (up ? 0.1 : -0.1)) * 10) / 10)); }
  // Levo od gumba: hitrost, pri iskanju na uho pa ponovitev in namig
  speed() { const E = this.q('.hitro'), m = this.mode, k = m === 'cakaj' ? 'c' : m === 'uho' && this.on ? 'u' : 't' + this.rate; if (E.dataset.k === k) return; E.dataset.k = k; E.innerHTML = k === 'c' ? '<span class="m">tvoj tempo</span>' : k === 'u' ? '<button data-u="ponovi">Ponovi</button><button data-u="namig">Namig</button>' : `<button data-u="manj" aria-label="Počasneje"${this.rate < 0.35 ? ' disabled' : ''}>−</button><span>${Math.round(this.rate * 100)} %</span><button data-u="vec" aria-label="Hitreje"${this.rate > 1.15 ? ' disabled' : ''}>+</button>`; }
  play_() { const b = this.q('[data-u=igraj]'); b.innerHTML = this.busy ? 'Nalagam …' : this.on ? ic('ustavi') + 'Ustavi' : ic('igraj') + 'Začni'; this.speed(); }
  say(t) { const s = this.q('[data-s]'); if (s.textContent !== t) s.textContent = t; }
  click(e) {
    const b = e.target.closest('button'); if (!b || !this.M) return; const d = b.dataset;
    if (d.d) this.go(+d.d); else if (d.k) this.go(this.part, +d.k); else if (d.m) this.setMode(d.m); else if (d.u === 'igraj') this.on || this.busy ? this.stop() : this.start(); else if (d.u === 'gre') this.good();
    else if (d.u === 'manj' || d.u === 'vec') { this.rate = this.faster(d.u === 'vec'); this.ui(); if (this.on) this.rebase(); }
    else if (d.u === 'ponovi') this.phrase(this.f, true); else if (d.u === 'namig') this.hint();
    else if (d.u === 'note') { dev({ note: this.notes ? 0 : 1 }); this.score(); }
  }
  get hears() { return this.mode === 'cakaj' || this.mode === 'uho'; }
  setMode(m) { const on = this.on, was = this.notes; this.stop(); this.mode = m; this.pos = this.S.o; this.ui(); this.draw(); if (this.notes !== was || m === 'uho' || this.q('[data-u=note]').hidden) this.score(); if (this.hears && !S.dev.slu) this.askEar(() => this.start()); else if (on || this.hears) this.start(); }
  askEar(then) { let k = ''; sheet('Kako naj te poslušam?', `<p class="m">Vadnica gre naprej, ko zaigraš pravi ton.</p>${[['mik', 'Klavir čez mikrofon', 'naprava naj bo blizu klavirja; prvič se prenese približno 15 MB'], ['midi', 'MIDI klaviatura', 'povezana s kablom ali prek Bluetootha, najbolj zanesljivo'], ['dotik', 'Tipke na zaslonu', 'kadar nisi za klavirjem']].map(([i, t, m]) => `<button class="opt" data-e="${i}" aria-pressed="${S.dev.slu === i}"><span>${t}<span class="m">${m}</span></span></button>`).join('')}`, { click: b => { if (b?.dataset.e) { k = b.dataset.e; dev({ slu: k }); shut(); } }, close: () => k && then() }); }
  // Prav gre: označi korak in ponudi naslednjega
  good() {
    const was = this.on, next = (p, k, t) => { this.go(p, k); this.say(t); if (was) this.start(); }, bit = STEPS[this.step][2], i = this.part; if (this.all) this.whole |= bit; else { const d = this.D[i], t = d.same >= 0 ? d.same : i; this.P[t] |= bit; } this.stop(); this.cb.save?.([...this.P, this.whole]); const b = this.bits(i);
    if (this.all && b === FULL) { this.ui(); this.say('Cela gre. Zdaj jo zavrti na kolesu v drugi tonaliteti.'); return this.cb.done?.(); }
    if (b !== FULL) { const k = STEPS.findIndex((s, j) => j > this.step && !(b & s[2])); const n = k < 0 ? this.first(i) : k; return next(i, n, `Naprej: ${STEPS[n][1].toLowerCase()}.`); }
    const [p, k] = this.missing(); next(p, k, p >= this.D.length ? 'Vsi deli gredo. Zdaj cela pesem.' : `Del ${i + 1} gre. Zdaj del ${p + 1}.`);
  }

  // ---------- Igranje ----------
  get beat() { return 60 / (this.M.bpm * this.rate); }
  audible(n) { return this.mode === 'poglej' || this.mode === 'uho' ? this.hand === 'o' || n[3] === this.hand : this.hand !== 'o' && n[3] !== this.hand; }
  async start() {
    if (!this.M || this.dead) return; this.stop(); alone(this); const run = (this.run = {}); this.busy = true; this.play_(); unlock();
    try { const need = [piano(), context()?.resume()]; if (this.hears && ['mik', 'midi'].includes(S.dev.slu) && this.ear.kind !== S.dev.slu) { this.say('Pripravljam poslušanje, prvič traja malo dlje …'); need.push(this.ear[S.dev.slu === 'mik' ? 'mic' : 'midi']()); } await Promise.all(need); } catch (e) { if (this.run === run) { this.busy = false; this.run = null; this.play_(); this.say(''); toast(e.message); if (this.hears) dev({ slu: '' }); } return; }
    if (this.run !== run) return; this.busy = false; this.on = true; this.err = 0; this.R = this.S; if (this.mode === 'cakaj') this.waiting(); else if (this.mode === 'uho') this.search(); else if (await this.original()) { if (this.run !== run) return; } else this.cue(this.S.o - (this.mode === 'zraven' ? this.count() : 0.4), true); this.play_(); const loop = () => { if (this.run !== run) return; this.tick(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); this.cb.play?.();
  }
  count() { const b = this.M.bars[this.S.a]; return Math.max(3, b[1]) - 0; }
  cue(p, first) { this.maps = [{ t: now() + 0.12, p }]; this.i = this.L.findIndex(n => n[0] >= p - 0.02); if (this.i < 0) this.i = this.L.length; this.k = Math.ceil(p - 0.001); clearInterval(this.timer); this.timer = setInterval(() => this.feed(), 60); this.feed(); }
  at(T) { let m = this.maps[0]; for (const x of this.maps) if (x.t <= T) m = x; return m.p + (T - m.t) / this.beat; }
  rebase() { if (this.hears) return; if (this.src) { this.src.playbackRate = this.rate; return; } const p = this.at(now()); hush(); this.cue(p); }
  // Toni gredo na uro zvočne kartice četrt sekunde vnaprej, zato ritem drži tudi pri zasedenem zaslonu
  feed() {
    if (!this.on || this.src || !this.maps) return; const T = now() + 0.26, m = this.maps[this.maps.length - 1], b = this.beat, t = q => m.t + (q - m.p) * b; let end = m.p + (T - m.t) / b; const stop = Math.min(end, this.R.e);
    for (; this.i < this.L.length && this.L[this.i][0] < stop; this.i++) { const n = this.L[this.i]; if (this.audible(n)) note(n[2], t(n[0]), Math.max(0.12, (n[7] || n[1]) * b), n[4] * (this.mode === 'zraven' ? 0.75 : 1)); }
    for (; this.k < stop; this.k++) { const lead = this.k < this.S.o; if (lead ? this.mode === 'zraven' : S.dev.met || (this.mode === 'zraven' && this.hand === 'o')) this.click_(t(this.k), this.M.bars.some(x => x[0] === this.k) || (lead && this.k === Math.ceil(m.p - 0.001))); }
    if (end >= this.R.e && this.mode !== 'uho' && this.maps.length < 3) { const p = this.S.o - (this.mode === 'zraven' ? this.count() : 1); this.maps.push({ t: t(this.S.e), p }); this.i = this.L.findIndex(n => n[0] >= p); this.k = Math.ceil(p - 0.001); }
  }
  click_(t, strong) { const ac = context(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = strong ? 1760 : 1180; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.34 : 0.2, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(output()); o.start(t); o.stop(t + 0.08); }
  tick() {
    if (this.mode === 'uho' && this.play1) { this.pos = this.at(now()); if (this.pos >= this.R.e) this.turn(); } else if (this.hears) { const w = this.W?.[this.j], to = w ? w.q : this.pos; this.pos += (to - this.pos) * 0.24; if (Math.abs(to - this.pos) < 0.004) this.pos = to; } else if (this.src) { const p = this.beatAt(this.src.currentTime - this.M.audio.a); if (p >= this.S.e - 0.02 || this.src.ended) { this.src.currentTime = this.M.audio.a + this.sec(this.S.o); this.src.play().catch(() => {}); } this.pos = p; }
    else { while (this.maps.length > 1 && this.maps[1].t <= now()) this.maps.shift(); this.pos = this.at(now()); } this.draw();
  }
  draw() {
    if (!this.M) return; const on = new Map(this.keys), t = performance.now(); let want = null, only = null; if (this.mode === 'uho' && this.on) only = this.found; if (this.hears && this.on) { if (!this.play1) want = this.W?.[this.j]?.want || new Map(); else want = new Map(); for (const [m, x] of this.flash) if (t - x < 260) on.set(m, want.get(m) || this.lastW?.get(m) || 'r'); else this.flash.delete(m); } else if (this.on) for (const n of this.L) { if (n[0] > this.pos + 0.02) break; if (n[0] + Math.max(0.14, n[1] * 0.94) > this.pos && (this.mode !== 'poglej' || this.audible(n))) on.set(n[2], n[3]); }
    if (only && !this.tip) want = null; this.chordNow(this.hears && this.on && !this.play1 ? this.W?.[this.j]?.q ?? this.pos : Math.max(this.pos, this.S.o)); this.fall.draw(this.pos, { on, want, only, bad: this.bad, dim: this.hand === 'o' ? '' : this.hand === 'r' ? 'l' : 'r' }); this.follow(on, want);
  }
  // Akord, ki je na vrsti zdaj, je vedno na vrhu, za njim naslednji
  names() { const C = []; for (const [q, c] of this.M.ch || []) { const t = chordLabel(c, this.M.k); if (C[C.length - 1]?.[1] !== t) C.push([q, t]); } this.C = C; this.ci = -2; this.q('[data-trak]').hidden = !C.length; }
  chordNow(p) { const C = this.C; if (!C?.length) return; let i = -1; while (C[i + 1] && C[i + 1][0] <= p + 0.06) i++; if (i < 0) i = 0; if (i !== this.ci) ribbon(this.q('[data-trak]'), C.map(c => c[1]), (this.ci = i)); }
  stop() { const was = this.on; this.run = null; this.on = this.busy = this.play1 = false; clearInterval(this.timer); clearTimeout(this.again); this.maps = null; if (this.src) { this.src.pause(); this.src = null; } if (was) hush(); this.ear.stop(); this.keys.clear(); this.bad.clear(); if (this.M && was) { this.pos = this.S.o; this.ui(); this.draw(); } else if (this.M) this.play_(); }

  // ---------- Izvirni posnetek ----------
  sec(q) { const s = this.M.audio.s, i = Math.max(0, Math.min(s.length - 2, Math.floor(q))); return s[i] + (s[i + 1] - s[i]) * (q - i); }
  beatAt(t) { const s = this.M.audio.s; let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= t) a = m; else b = m; } return a + (t - s[a]) / (s[a + 1] - s[a]); }
  async original() { if (this.mode !== 'poglej' || this.hand !== 'o' || !this.M.audio || S.dev.ozv === 0 || this.M.moved) return false; if (!this.url) { const b = await this.cb.audio?.(this.M.audio.rid).catch(() => null); if (!b) return false; this.url = URL.createObjectURL(b); } const a = (this.au ||= new Audio()); if (a.src !== this.url) a.src = this.url; a.preservesPitch = true; a.playbackRate = this.rate; a.currentTime = this.M.audio.a + this.sec(this.S.o); try { await a.play(); } catch { return false; } this.src = a; return true; }

  // ---------- Počaka na pravi ton ----------
  // Udarci: toni, ki pridejo hkrati, so na vrsti skupaj
  beats() { const G = []; for (const n of this.mine) { const w = G[G.length - 1]; if (w && n[0] - w.q < 0.045) { w.want.set(n[2], n[3]); w.n.push(n); } else G.push({ q: n[0], n: [n], want: new Map([[n[2], n[3]]]) }); } this.W = G; this.j = 0; }
  waiting() { this.beats(); const G = this.W; this.err = 0; this.pos = this.S.o - 0.6; this.ear.expect(new Map(G[0]?.want), true); this.say(S.dev.slu === 'dotik' ? 'Zaigraj označene tipke na zaslonu.' : 'Poslušam. Zaigraj označene tipke.'); }
  next() {
    if (!this.on || !this.hears || !this.W || this.play1) return; const w = this.W[this.j]; this.lastW = w.want; for (const m of w.want.keys()) this.flash.set(m, performance.now()); this.j++; this.bad.clear(); if (this.mode === 'uho') return this.hit(w);
    if (this.j < this.W.length) { this.ear.expect(new Map(this.W[this.j].want)); return; }
    this.end(); clearTimeout(this.again); this.again = setTimeout(() => { if (this.on && this.mode === 'cakaj') { this.waiting(); } }, 1600);
  }
  end() { const e = this.err, ok = e < 2; this.say(e ? `Do konca, ${e} ${e === 1 ? 'napaka' : e === 2 ? 'napaki' : e < 5 ? 'napake' : 'napak'}.${ok ? ' To že gre.' : ' Še enkrat.'}` : 'Brez napake. To že gre.'); this.q('[data-u=gre]').classList.toggle('zdaj', ok); }
  miss(m) { if (!this.on || !this.hears || this.play1 || this.bad.has(m) || !this.W?.[this.j] || this.W[this.j].want.has(m)) return; this.err++; this.bad.add(m); setTimeout(() => this.bad.delete(m), 650); if (this.mode === 'uho') return this.off(m); const w = [...(this.W?.[this.j]?.want.keys() || [])].map(x => noteName(x, this.M.k)); this.say(`Slišal sem ${noteName(m, this.M.k)}, na vrsti ${w.length > 1 ? 'so' : 'je'} ${w.join(', ')}.`); }
  touch(m, v) { if (v) { unlock(); piano().then(() => note(m, 0, 0.9, 0.62)).catch(() => {}); if (this.on && this.hears && !this.play1) this.ear.press(m); } }

  // ---------- Na uho: slišiš frazo, jo poiščeš, pokaže se šele, kar zadeneš ----------
  search() {
    this.beats(); this.found = new Set(); this.F = []; const B = this.M.bars, W = this.W; let a = 0, bar = this.S.a, from = this.S.o; if (!W.length) return this.stop();
    const at = q => { let i = W.findIndex(w => w.q >= q - 0.05); return i < 0 ? W.length : i; }, end = b => (b < this.S.z ? B[b][0] : this.S.e); while (bar < this.S.z) { let z = bar + 1; if (z < this.S.z && at(end(z + 1)) - a <= 10) z++; const i = at(end(z)); if (i > a) { this.F.push({ a, z: i, o: from, e: end(z) }); a = i; from = end(z); } bar = z; } this.phrase(0);
  }
  phrase(i, again) { this.f = i; const p = this.F[i]; if (!again) { this.j = p.a; this.fail = 0; this.tip = i ? 0 : 1; } this.play1 = true; this.ear.expect(new Map()); hush(); this.R = p; this.say(again ? 'Še enkrat.' : this.F.length > 1 ? `Poslušaj. Fraza ${i + 1} od ${this.F.length}.` : 'Poslušaj.'); this.cue(p.o - 0.35); }
  turn() { this.play1 = false; clearInterval(this.timer); this.maps = null; this.pos = this.W[this.j]?.q ?? this.pos; this.ear.expect(new Map(this.W[this.j]?.want), 0.2); this.say(this.tip && this.j === this.F[this.f].a ? 'Zdaj ti. Začneš na označeni tipki.' : 'Zdaj ti.'); }
  hit(w) { for (const n of w.n) this.found.add(n); this.fail = this.tip = 0; if (this.j < this.F[this.f].z) { this.say(''); return this.ear.expect(new Map(this.W[this.j].want)); } if (this.f + 1 < this.F.length) { this.say('Tako je.'); clearTimeout(this.again); const f = this.f + 1; this.again = setTimeout(() => this.on && this.mode === 'uho' && this.phrase(f), 900); return; } this.end(); clearTimeout(this.again); this.again = setTimeout(() => { if (!this.on || this.mode !== 'uho') return; const t = this.q('[data-s]').textContent; this.stop(); this.say(t); }, 900); }
  off(m) { const w = [...this.W[this.j].want.keys()], one = w.length < 2; this.fail++; if (this.fail > 2) return this.hint(); const c = one ? null : this.chord(); this.say(one ? (Math.abs(m - w[0]) % 12 === 0 ? 'Pravi ton, a v drugi oktavi.' : m < w[0] ? 'Višje.' : 'Nižje.') : this.fail > 1 && c ? `Akord je ${c}.` : 'Še ne.'); }
  chord() { const q = this.W[this.j].q; let c = null; for (const [p, x] of this.M.ch || []) if (p <= q + 0.05) c = x; return c && chordText(c, this.M.k); }
  hint() { if (!this.on || this.mode !== 'uho') return; if (this.play1) this.turn(); this.tip = 1; this.err++; this.say(`Tukaj ${this.W[this.j].want.size > 1 ? 'so' : 'je'} ${[...this.W[this.j].want.keys()].map(x => noteName(x, this.M.k)).join(', ')}.`); this.draw(); }

  // ---------- Note ----------
  get notes() { return S.dev.note === 1 && this.mode !== 'uho'; }
  score() {
    const B = this.q('[data-list]'), b = this.q('[data-u=note]'); b.hidden = this.mode === 'uho'; b.setAttribute('aria-pressed', this.notes); b.setAttribute('aria-label', this.notes ? 'Skrij note' : 'Pokaži note'); B.hidden = !this.notes; this.E.classList.toggle('z-notami', this.notes); if (!this.notes) { B.innerHTML = ''; this.NG = null; this.fall.size(); return; }
    const id = (this.sid = {}), M = this.M, { a, z } = this.S, w = B.clientWidth || 360; this.fall.size(); this.NG = null; if (!B.firstElementChild?.matches('svg')) B.innerHTML = '<p class="m">Pišem note …</p>'; B.setAttribute('aria-busy', 'true'); engrave(M, a, Math.min(z, a + 48), w, w > 640 ? 42 : 36).then(svg => { if (this.sid !== id || this.dead) return; B.innerHTML = svg; B.scrollTop = 0; B.removeAttribute('aria-busy'); this.NG = new Map(); for (const g of B.querySelectorAll('g.note')) { const k = parseInt(g.id.slice(1)); if (!this.NG.has(k)) this.NG.set(k, []); this.NG.get(k).push(g); } this.ng = new Set(); this.index = new Map(M.notes.map((n, i) => [n, i])); this.draw(); }).catch(e => { if (this.sid === id) { B.innerHTML = `<p class="m">${navigator.onLine ? e.message : 'Za prvi prikaz not je potreben internet, potem delajo tudi brez.'}</p>`; B.removeAttribute('aria-busy'); } });
  }
  follow() {
    if (!this.NG || !this.on) { if (this.ng?.size) { for (const i of this.ng) for (const g of this.NG?.get(i) || []) g.classList.remove('zdaj', 'r', 'l'); this.ng = new Set(); } return; }
    const now_ = new Set(), p = this.hears ? this.W?.[this.j]?.q ?? -9 : this.pos; for (const n of this.L) { if (n[0] > p + 0.02) break; if (this.hears ? Math.abs(n[0] - p) < 0.045 && this.mine.includes(n) : n[0] + Math.max(0.14, n[1] * 0.94) > p) now_.add(this.index.get(n)); }
    let top = null; for (const i of this.ng) if (!now_.has(i)) for (const g of this.NG.get(i) || []) g.classList.remove('zdaj', 'r', 'l'); for (const i of now_) if (!this.ng.has(i)) for (const g of this.NG.get(i) || []) { g.classList.add('zdaj', this.M.notes[i][3]); top ||= g; } this.ng = now_;
    if (top) { const B = this.q('[data-list]'), r = top.getBoundingClientRect(), b = B.getBoundingClientRect(); if (r.top < b.top + 6 || r.bottom > b.bottom - 14) { const s = top.closest('g.system')?.getBoundingClientRect() || r; B.scrollTop += s.top - b.top - 8; } }
  }
}
