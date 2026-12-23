// Aplikacija posluša tvoje igranje: MIDI klaviatura pove natančno, pri mikrofonu tone prepozna majhna mreža v ozadju
import { mic } from './recorder.js';

const N = 43844, RATE = 22050, FPS = 86.13, SOON = 0.07, LAST = 48;
// Pravila so uglašena na 15 posnetkih čez mikrofon, kjer je znano, kaj in kdaj je zaigrano: prav, prezgodaj, tuji toni in napačne tipke (meritve so v README)
const G = { edge: 4, start: 0.4, hit: 0.1, near: 0.8, octave: 0.4, all: 0.7, again: 0.45, dead: 0.12, low: 44, lift: 0.7, bad: 0.8, more: 0.3, echo: 0.5 };
export class Listener {
  constructor(cb) { this.cb = cb; this.kind = ''; this.want = new Map(); this.got = new Set(); this.since = 0; this.near = 0; }
  // Kateri toni so na vrsti; since: odkar šteje (konec prejšnjega udarca)
  expect(want, fresh) { this.want = want; this.got = new Set(); this.near = 0; if (fresh) this.since = this.now + (fresh === true ? 0 : fresh); }
  get now() { return this.ac?.currentTime || 0; }
  // Natančen vhod: MIDI ali dotik tipke
  press(m, v = 0.7) { if (!this.want.size) return; if (this.want.has(m)) { this.got.add(m); this.cb.hit?.(m, v); this.done(1); } else this.cb.miss?.(m); }
  done(exact, at) { const L = [...this.want.keys()], miss = L.filter(m => !this.got.has(m)).length; if (!L.length) return; if (!miss || (!exact && miss === 1 && L.length > 3 && ++this.near > 1)) { this.since = (at ?? this.now) + SOON; const w = this.want; this.want = new Map(); this.prev = w; this.cb.next?.(w); } }
  async midi() {
    if (!navigator.requestMIDIAccess) throw new Error('Ta brskalnik ne pozna MIDI.'); let m; try { m = await navigator.requestMIDIAccess(); } catch { throw new Error('Brskalnik ni dovolil MIDI.'); } if (!m.inputs.size) throw new Error('MIDI klaviature ne najdem. Priključi jo in poskusi znova.');
    this.stop(); this.kind = 'midi'; this.m = m; for (const p of m.inputs.values()) p.onmidimessage = e => { const [s, n, v] = e.data; if ((s & 240) === 144 && v > 0) { this.cb.key?.(n, v / 127); this.press(n, v / 127); } else if ((s & 240) === 128 || (s & 240) === 144) this.cb.key?.(n, 0); };
  }
  async mic() {
    const st = await mic(); this.stop(); this.kind = 'mik'; this.st = st; const my = (this.run = {});
    try {
      this.ac = new AudioContext({ sampleRate: RATE }); await this.ac.audioWorklet.addModule('app/uho.js'); const s = this.ac.createMediaStreamSource(st), w = new AudioWorkletNode(this.ac, 'uho'); s.connect(w); this.buf = new Float32Array(N); this.lvl = []; this.hf = new Float32Array(LAST + 8).fill(-20); this.back = 0; this.busy = true; await this.ac.resume();
      w.port.onmessage = e => { if (this.run !== my) return; const x = e.data; this.buf.copyWithin(0, x.length); this.buf.set(x, N - x.length); let q = 0; for (const v of x) q += v * v; this.bright(x); this.lvl.push(Math.sqrt(q / x.length)); if (this.lvl.length > 200) this.lvl.shift(); this.end = this.now; this.ask(); };
      await new Promise((ok, no) => { const W = (this.w = new Worker('app/poslusa.js')); W.onmessage = e => { const d = e.data; if (d.t === 'pripravljen') { this.busy = false; ok(); } else if (d.t === 'napaka') no(new Error('Poslušanje se ni zagnalo.')); else this.hear(d); }; W.onerror = e => { e.preventDefault(); no(new Error('Poslušanje se ni zagnalo.')); }; W.postMessage({ t: 'zacni' }); }); if (this.run !== my) return this.stop(); this.since = this.now;
    } catch (e) { this.stop(); throw e; }
  }
  // Udarec kladivca: skok visokih tonov v dobrih 10 ms dolgih rezinah, enako gostih kot okna mreže
  bright(x) { const H = this.hf, k = x.length >> 8; H.copyWithin(0, k); for (let j = 0; j < k; j++) { let e = 0; for (let i = j * 256; i < (j + 1) * 256; i++) { const d = x[i] - this.back; this.back = x[i]; e += d * d; } H[H.length - k + j] = Math.log(e / 256 + 1e-9); } }
  // Tišine ne pošilja, ker bi mreža v šumu slišala tone, ki jih ni
  ask() { if (this.busy || !this.want.size) return; const L = this.lvl, F = [...L].sort((a, b) => a - b)[Math.floor(L.length * 0.1)] || 0, loud = Math.max(...L.slice(-7)); this.cb.level?.(Math.min(1, loud * 12)); if (loud < Math.max(0.0025, Math.min(0.02, F * 2.2))) return; this.busy = true; const H = this.hf; this.snap = Float32Array.from({ length: LAST }, (_, i) => H[i + 8] - Math.min(H[i + 6], H[i + 5], H[i + 4], H[i + 3], H[i + 2])); const x = this.buf.slice(); this.w.postMessage({ t: 'x', x, at: this.end }, [x.buffer]); }
  // Najmočnejši začetek vsakega tona po zadnjem priznanem udarcu. Rep prejšnjega udarca in zadnji hip okna, kjer mreža še ugiba, ne štejeta.
  hear({ on, no, n, at }) {
    this.busy = false; if (!this.run || !this.want.size) return; const W = [...this.want.keys()], z = n - G.edge, from = Math.max(0, n - Math.ceil((at - this.since) * FPS)), when = f => at - (n - f) / FPS; if (from >= z - 1) return;
    const V = new Float32Array(140), T = new Float32Array(140), need = new Float32Array(140).fill(9), hit = f => { let v = 0; for (let i = Math.max(0, LAST - n + f - 4); i < Math.min(LAST, LAST - n + f + 7); i++) v = Math.max(v, this.snap[i]); return Math.min(1.5, v); };
    for (let m = 21; m < 109; m++) { let i = from, f = from; while (i + 1 < z && on[(i + 1) * 88 + m - 21] <= on[i * 88 + m - 21]) i++; for (; i < z; i++) { const v = on[i * 88 + m - 21]; if (v > V[m]) { V[m] = v; f = i; } } T[m] = when(f); need[m] = G.start - G.hit * hit(f); } // ob udarcu kladivca zadošča šibkejši znak
    let loud = 0, last = 0; for (let m = 21; m < 109; m++) if (!this.want.has(m) && !W.some(w => [12, 19, 24, 28, 31, -12].includes(m - w))) loud = Math.max(loud, V[m]);
    for (const m of W) {
      if (m < 21 || m > 108) { this.got.add(m); continue; } if (this.got.has(m)) continue; let v = V[m], q = need[m], t = T[m]; const up = m + 12, deep = m < G.low;
      if (deep && !this.want.has(up) && V[up] > v && V[up] >= V[up - 1] && V[up] >= V[up + 1]) { v = V[up] * G.lift; q = need[up]; t = T[up]; } // telefon basov skoraj ne sliši, zato šteje tudi njihova oktava
      if (this.prev?.has(m) && t < this.since + 0.33) q = deep && t < this.since + G.dead ? 9 : Math.max(q, G.again); if (v <= q || v < loud * G.all) continue;
      if ([[-12, G.octave], [-4, G.near], [-3, G.near], [-2, G.near], [-1, 1], [1, 1], [2, G.near], [3, G.near], [4, G.near], [12, G.octave]].some(([d, k]) => { const x = m + d; return !this.want.has(x) && x > 20 && x < 109 && !(d === 12 && deep) && v < V[x] * k; })) continue;
      this.got.add(m); last = Math.max(last, t); this.cb.hit?.(m, v);
    }
    // Tuj ton šteje kot napaka le, če je izrazit, ni alikvot pravega in ni odmev prejšnjega udarca
    const ring = m => { let v = 0, a = Math.max(from, n - 10); for (let i = a; i < n; i++) v += no[i * 88 + m - 21]; return v / (n - a); };
    for (let m = 28; m < 100; m++) { if (this.want.has(m) || V[m] < G.bad || V[m] < need[m] + G.more || V[m - 1] > V[m] || V[m + 1] > V[m] || this.old?.has(m) || ring(m) < 0.4 || (this.prev?.has(m) && T[m] < this.since - SOON + G.echo) || W.some(w => [12, 19, 24, 28, 31, 36].includes(Math.abs(w - m)))) continue; (this.old ||= new Map()).set(m, 1); setTimeout(() => this.old?.delete(m), 700); this.cb.miss?.(m); }
    this.done(0, last || at);
  }
  stop() { this.run = null; this.kind = ''; this.w?.terminate(); this.w = null; for (const t of this.st?.getTracks() || []) t.stop(); this.st = null; this.ac?.close().catch(() => {}); this.ac = null; if (this.m) for (const p of this.m.inputs.values()) p.onmidimessage = null; this.m = null; this.want = new Map(); }
}
