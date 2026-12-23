// Branje zvoka in klavir, ki zaigra prepisane note
export const RATE = 44100;
// Vsak zvok, ki ga pozna brskalnik (tudi zvok iz videa), v en kanal s 44.100 vzorci na sekundo
export async function decode(blob) {
  const buf = await blob.arrayBuffer(); let a; try { a = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(buf); } catch { throw new Error('Tega zvoka brskalnik ne zna odpreti. Poskusi z datoteko MP3, M4A, WAV ali OGG.'); }
  const n = a.length, x = new Float32Array(n), c = a.numberOfChannels; for (let k = 0; k < c; k++) { const d = a.getChannelData(k); for (let i = 0; i < n; i++) x[i] += d[i] / c; } return x;
}
const NAMES = { C1: 24, Fs1: 30, A1: 33, C2: 36, Ds2: 39, Fs2: 42, A2: 45, C3: 48, Ds3: 51, Fs3: 54, A3: 57, C4: 60, Ds4: 63, Fs4: 66, A4: 69, C5: 72, Ds5: 75, Fs5: 78, C6: 84 };
// Predvajalnik not: ura teče od play(t, hitrost), toni gredo na uro zvočne kartice nekaj sekund vnaprej
export class Piano {
  constructor() { this.on = false; this.t = 0; this.v = 1; this.L = []; this.live = new Set(); }
  async ready() {
    this.ac ||= new AudioContext({ latencyHint: 'playback' }); if (this.ac.state !== 'running') await this.ac.resume(); if (this.bank) return; const g = this.ac.createDynamicsCompressor(); g.threshold.value = -14; g.ratio.value = 4; g.connect(this.ac.destination); this.out = g;
    this.bank = await Promise.all(Object.entries(NAMES).map(async ([n, m]) => { const r = await fetch(`piano/${n}.mp3`); if (!r.ok) throw new Error('Zvok klavirja se ni naložil.'); const b = await this.ac.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0); let at = 0; while (at < d.length && Math.abs(d[at]) < 0.012) at++; return { m, b, at: Math.max(0, at / b.sampleRate - 0.002) }; }));
  }
  get now() { return this.on ? this.t + (this.ac.currentTime - this.t0) * this.v : this.t; }
  load(notes, pedal, shift = 0) { const P = [...pedal].sort((a, b) => a[0] - b[0]); this.L = [...notes].sort((a, b) => a.s - b.s).map(n => { const p = P.find(x => x[0] < n.e && x[1] > n.e); return { s: n.s, d: Math.min(9, (p ? p[1] : n.e) - n.s), p: n.p + shift, v: n.v / 127 }; }); }
  async play(t = this.t, v = this.v) { await this.ready(); this.hush(); this.t = t; this.v = v; this.t0 = this.ac.currentTime + 0.06; this.on = true; this.i = this.L.findIndex(n => n.s >= t - 0.02); if (this.i < 0) this.i = this.L.length; clearInterval(this.k); this.k = setInterval(() => this.feed(), 200); this.feed(); }
  feed() { if (!this.on) return; const end = this.now + 1.2 * this.v; for (; this.i < this.L.length && this.L[this.i].s < end; this.i++) this.note(this.L[this.i]); }
  note({ s, d, p, v }) {
    const b = this.bank.reduce((x, y) => (Math.abs(y.m - p) < Math.abs(x.m - p) ? y : x)), ac = this.ac, t = Math.max(ac.currentTime, this.t0 + (s - this.t) / this.v), q = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), e = t + d / this.v; q.buffer = b.b; q.playbackRate.value = 2 ** ((p - b.m) / 12); f.type = 'lowpass'; f.frequency.value = 900 + 9000 * v * v;
    g.gain.setValueAtTime(0.12 + v * v * 1.3, t); g.gain.setTargetAtTime(0, e, 0.07); q.connect(f).connect(g).connect(this.out); q.start(t, b.at); q.stop(e + 0.6); const o = { q, g }; this.live.add(o); q.onended = () => this.live.delete(o);
  }
  hush() { for (const { q, g } of this.live) try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, this.ac.currentTime, 0.02); q.stop(this.ac.currentTime + 0.12); } catch {} this.live.clear(); }
  pause() { if (!this.on) return; this.t = this.now; this.on = false; clearInterval(this.k); this.hush(); }
  seek(t) { if (this.on) this.play(t); else this.t = t; }
}
