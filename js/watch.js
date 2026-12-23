// Vadnica po izvedbi: posnetek pianista v kratkih frazah, ki se ponavljajo. Not ne pozna, zato vodi uho: slišiš, poiščeš, naslednja.
import { S, song, put, esc } from './store.js';
import { Tube } from './player.js';
import { Lesson } from './lesson.js';
import { parseChord, chordText } from './theory.js';
import { alone, ic, time, toast } from './ui.js';

const R = [0.5, 0.75, 1], LONG = [4, 6, 8, 12, 16, 24];
export class Watch extends Lesson {
  stage(E, N) {
    E.classList.add('oder-tv'); E.innerHTML = '<div class="tv" data-tv></div><div class="opis" data-opis></div>'; N.innerHTML = '<button data-u="krajsa">Krajše fraze</button><button data-u="daljsa">Daljše fraze</button><button data-u="tukaj">Začni tukaj</button>'; this.F = [8, 0];
    this.tube = new Tube(this.q('[data-tv]'), { start: () => { this.busy = false; this.play_(); this.sized(); if (this.on) this.say(this.tell(this.S)); }, error: () => this.lost('Tega posnetka tukaj ni mogoče predvajati. V nastavitvah vadnice izberi drugo izvedbo.'), fail: m => this.lost(m) });
  }
  lost(m) { this.stop(); this.say(m); }
  close() { this.tube.close(); super.close(); }
  // Ko premaknemo okvir v strani, se posnetek na novo naloži, zato ga raje zapremo
  shut() { this.stop(); this.tube.close(); this.cover(); }

  // ---------- Fraze: enakomerne ali po odsekih, ki jih je slišal Gemini ----------
  get v() { return this.M.vid; }
  get length() { return this.v.d || 180; }
  open(M, P, o = {}) { if (o.frame) this.F = [...o.frame]; else if (this.M?.id !== M.id) this.F = [8, 0]; super.open(M, P, o); this.cover(); }
  cut() {
    const [l, o] = this.F, d = this.length, X = this.M.ear?.d || [], D = [], add = (a, z, x) => { const n = Math.max(1, Math.round((z - a) / l)); for (let i = 0; i < n; i++) D.push({ a: a + (z - a) / n * i, z: a + (z - a) / n * (i + 1), sec: x ? x[1] : '', x, same: -1, left: -1 }); };
    if (X.length > 1) X.forEach((x, i) => add(Math.max(0, x[0] + o), Math.min(d, (X[i + 1]?.[0] ?? d) + (X[i + 1] ? o : 0)), x)); else { let a = ((o % l) + l) % l; if (a > 1.5) D.push({ a: 0, z: a, sec: '', same: -1, left: -1 }); for (; a < d - 1.5; a += l) D.push({ a, z: Math.min(d, a + l), sec: '', same: -1, left: -1 }); } return D.slice(0, 150);
  }
  has() { return { r: 1, l: 1 }; }
  pace(step) { return step < 3 ? 0.75 : 1; }
  faster(up) { return R[Math.max(0, Math.min(2, R.indexOf(this.rate) + (up ? 1 : -1)))]; }
  seg() { const d = this.all ? { a: 0, z: this.length } : this.D[this.part]; this.S = { ...d, o: d.a, e: d.z }; this.hand = ['r', 'l', 'o', 'o'][this.step]; this.ui(); this.tell_(d); }
  span(d) { return `${time(d.a)}–${time(d.z)}`; }
  tell(d) { return this.all ? 'Cela izvedba, brez ustavljanja.' : `${d.sec ? d.sec + ', ' : ''}${this.span(d)}. ${['Melodijo poišči z desno.', 'Zdaj samo leva: najprej bas, nato ostalo.', 'Obe roki, še počasi.', 'V pravem tempu, skupaj s posnetkom.'][this.step]}`; }
  // Kaj se v tem odseku dogaja; brez Geminija ostane samo povabilo
  tell_(d) {
    const E = this.q('[data-opis]'), a = this.M.ear, x = d.x, C = x?.[4] ? x[4].split(' ').map(parseChord).filter(Boolean) : [], l = x?.[2] || a?.left, r = x?.[3] || a?.right; E.innerHTML = a ? `${C.length ? `<p class="ako">${C.map(c => `<b>${esc(chordText(c, this.M.k))}</b>`).join('')}</p>` : ''}${l ? `<p><b>Leva:</b> ${esc(l)}</p>` : ''}${r ? `<p><b>Desna:</b> ${esc(r)}</p>` : ''}<p class="m">Opisal Gemini, preveri z ušesi.</p>` : S.dev.gkey ? `<button class="b" data-u="slisi">${ic('val')}Razloži mi to izvedbo</button>` : '';
  }
  cover() { if (this.tube.p || !this.M) return; const i = this.v.i; this.q('[data-tv]').innerHTML = `<img src="https://i.ytimg.com/vi/${i}/hqdefault.jpg" alt=""><button class="go" data-u="igraj" aria-label="Predvajaj ${esc(this.v.t || 'posnetek')}">${ic('igraj')}</button>`; }
  // Prava dolžina posnetka je včasih znana šele, ko se odpre
  sized() { const d = Math.round(this.tube.length()); if (!d || Math.abs((this.v.d || 0) - d) < 3) return; this.v.d = d; const s = song(this.M.song); if (s?.v?.some(y => y.i === this.v.i)) put(s.id, { v: s.v.map(y => (y.i === this.v.i ? { ...y, d } : y)) }, true); this.frame(...this.F); }

  // ---------- Igranje ----------
  async start() {
    if (!this.M || this.dead) return; alone(this); this.on = true; this.err = 0; const { o, e } = this.S, loop = [o, Math.min(e, this.length)];
    if (this.tube.id === this.v.i && this.tube.ready) { this.tube.rate(this.rate); this.tube.loop(...loop); this.tube.resume(); } else { this.busy = true; this.tube.play(this.v.i, { loop, speed: this.rate }); const r = this.tube.run; setTimeout(() => { if (this.on && this.busy && this.tube.run === r) this.say('Če teče oglas, počakaj. Fraza se začne takoj za njim.'); }, 3500); } this.play_(); this.cb.play?.();
  }
  stop() { const was = this.on; this.on = this.busy = false; this.tube?.pause(); if (this.M && was) this.ui(); }
  rebase() { this.tube.rate(this.rate); }
  // Nova delitev: kar je bilo opravljeno, velja za nove fraze, ki jih stare v celoti pokrijejo
  frame(l, o, t = this.S.o) { const old = this.D, P = this.P, on = this.on; this.F = [l, o]; this.D = this.cut(); this.P = this.D.map(d => { let b = 15, c = 0; old.forEach((x, i) => { const k = Math.min(x.z, d.z) - Math.max(x.a, d.a); if (k > 0) c += k; if (k > 1) b &= P[i]; }); return c > d.z - d.a - 1 ? b : 0; }); this.part = this.all ? this.D.length : Math.max(0, this.D.findIndex(d => d.z > t + 0.5)); this.seg(); this.cb.save?.([...this.P, this.whole], { f: this.F }); if (on) this.start(); }
  click(e) {
    const u = e.target.closest('button')?.dataset.u, [l, o] = this.F;
    if (u === 'krajsa' || u === 'daljsa') { const n = LONG[LONG.indexOf(l) + (u === 'krajsa' ? -1 : 1)]; if (!n) return toast(u === 'krajsa' ? 'Krajše ne gre.' : 'Daljše ne gre.'); this.frame(n, o); this.say(`Fraze po ${n} sekund.`); }
    else if (u === 'tukaj') { const x = this.tube.ready ? this.tube.time() : 0; if (!this.on && !x) return toast('Najprej predvajaj in pritisni, ko se fraza začne.'); const d = this.D.findLast(y => y.a <= x) || this.D[0]; this.frame(l, o + Math.max(0, x - 0.15) - d.a, x); this.say('Fraza se zdaj začne tukaj.'); }
    else if (u === 'slisi') this.cb.explain?.(e.target.closest('button')); else super.click(e);
  }
  setMode() {} draw() {} score() {} follow() {} get notes() { return false; }
}
