// Delavec v ozadju: prepis zvoka v tone (ONNX), dobe, takti in roki (majhne mreže), notni zapis (Verovio). Glavna stran zato nikoli ne obstane.
import { transcribe, unpack } from './amt.js';
import { track } from './beats.js';
import { load, run, feats } from './gru.js';
import { measures, prepare } from './mreza.js';
import { score, xml, midi, fromLesson } from './score.js';
import { chords } from './akordi.js';
import { chordText, mod } from '../js/theory.js';

const AT = new URL('../note/', self.location.href).href, SIZE = { 'm1/telo.onnx': 26833486, 'm1/ocena.onnx': 264469, 'm1/glave.onnx': 1729626, 'm1/dobe.onnx': 6218962, 'm1/tabele.bin': 0, 'ort/ort-wasm-simd-threaded.wasm': 14848852 };
const say = (t, m = {}, tr = []) => postMessage({ t, ...m }, tr);
let got = 0; const want = Object.values(SIZE).reduce((a, b) => a + b);
// Prenos z napredkom; ob naslednji uporabi pride datoteka iz shrambe naprave
async function file(f, quiet) {
  let r; try { r = await fetch(AT + f); } catch { throw new Error('Za prvi prepis je potreben internet, da se naloži mreža za prepoznavanje tonov.'); } if (!r.ok) throw new Error('Mreža za prepoznavanje tonov se ni naložila (' + r.status + ').'); if (quiet || !r.body) return r.arrayBuffer();
  const P = [], R = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await R.read(); if (done) break; P.push(value); n += value.length; got += value.length; say('prenos', { p: Math.min(1, got / want) }); } const out = new Uint8Array(n); let o = 0; for (const p of P) { out.set(p, o); o += p.length; } return out.buffer;
}

// ---------- Prepis ----------
async function transcript({ x, threads }) {
  const [ort, wasm] = [await import(AT + 'ort/ort.wasm.min.mjs'), await file('ort/ort-wasm-simd-threaded.wasm')]; ort.env.wasm.wasmPaths = AT + 'ort/'; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.numThreads = self.crossOriginIsolated ? threads : 1; ort.env.logLevel = 'error';
  const so = { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false, enableMemPattern: false, logSeverityLevel: 3 }, S = {}; for (const f of ['telo', 'ocena', 'glave']) S[f] = await ort.InferenceSession.create(new Uint8Array(await file(`m1/${f}.onnx`)), so);
  const tab = unpack(await file('m1/tabele.bin')), t = (d, s) => new ort.Tensor('float32', d, s), t0 = performance.now(); say('prepis', { p: 0 });
  const r = await transcribe(x, { tab, main: async (F, T) => (await S.telo.run({ featuresBatch: t(F, [1, T, 229, 6]) })).ctx.data, rate: async (c, K, T) => (await S.ocena.run({ ctx: t(c, [K, T, 256]) })).S.data, heads: async (F, N) => { const r = await S.glave.run({ [S.glave.inputNames[0]]: t(F, [N, 768]) }), [a, b] = S.glave.outputNames; return { vel: r[a].data, of: r[b].data }; }, tick: p => say('prepis', { p: p * 0.95, s: (performance.now() - t0) / 1000 }) });
  for (const f in S) await S[f].release(); if (!r.notes.length) throw new Error('V tem zvoku ne slišim klavirja.');
  let A = null; try { const D = await ort.InferenceSession.create(new Uint8Array(await file('m1/dobe.onnx')), so), q = await track(x, { mel: tab.beat, run: async (I, n) => { const r = await D.run({ input_spectrogram: t(I, [1, n, 128]) }); return { beat: r.beat.data, down: r.downbeat.data }; }, tick: p => say('prepis', { p: 0.95 + p * 0.05 }) }); const u = L => Uint8Array.from(L, v => Math.round(255 / (1 + Math.exp(-v)))); A = { b: u(q.B), d: u(q.D) }; } catch { /* takti se najdejo tudi samo iz tonov */ }
  say('prepisano', { r: { notes: r.notes.map(n => [+n.s.toFixed(4), +n.e.toFixed(4), n.p, n.v]), pedal: r.pedal.map(p => p.map(v => +v.toFixed(3))), A } });
}

// ---------- Zapis ----------
let nets = null, vrv = null, cur = null, S = null;
async function open({ notes, pedal, A, dur }) { nets ||= load(await file('m1/mreze.bin', true)); cur = prepare(notes, nets, run, feats); cur.pedal = pedal; cur.dur = dur; cur.A = A ? { b: Float32Array.from(A.b, v => v / 255), d: Float32Array.from(A.d, v => v / 255) } : null; }
async function write({ set, title, by }) {
  const M = measures(cur, nets, run, set); S = score({ notes: M.notes, pedal: cur.pedal, beats: M.beats, downs: M.downs }, set); if (!S) throw new Error('Iz tega posnetka ne znam sestaviti not. Tonov je premalo.');
  S.set = set; S.title = title; S.by = by; const L = S.bars[S.bars.length - 1], q0 = S.bars[0].b, last = L.b + L.m - q0, mel = new Map(cur.N.map(n => [n.i, n.mel])), r3 = x => +x.toFixed(3), next = new Map();
  // Isto še za vadnico: mesto in dolžina v dobah, roka, melodija in kako dolgo ton zveni s pedalom
  const mat = { k: S.keys[0][1], bpm: +S.tempo.toFixed(1), tri: S.tri, m: S.usual, bars: S.bars.map(b => [b.b - q0, b.m]), sec: Array.from({ length: last + 1 }, (_, i) => r3(S.time((q0 + i) * 24))), notes: [...S.N].filter(n => n.q != null).sort((a, b) => b.q - a.q).map(n => { const q = n.q / 24 - q0 - (n.gr ? 0.13 : 0), beat = (S.time(n.q + 24) - S.time(n.q)) || 0.5, stop = (next.get(n.p) ?? 1e9) - q, held = (n.e - n.s) / beat, ring = n.end ? n.end / 24 - q0 - q : held; next.set(n.p, q); return [r3(Math.max(0, q)), r3(Math.max(0.1, Math.min(held, stop))), n.p, n.h, n.v, 0, mel.get(n.i) || 0, r3(Math.max(0.1, Math.min(ring, stop)))]; }).reverse() };
  mat.ch = chords(mat.notes, mat.bars, mat.k); const d = set.shift || 0, k = (mat.k > 11 ? 12 : 0) + mod(mat.k + d, 12); S.words = set.brez ? [] : mat.ch.map(([q, c]) => [(q + q0) * 24, chordText({ r: mod(c.r + d, 12), q: c.q, b: c.b < 0 ? -1 : mod(c.b + d, 12) }, k)]);
  say('zapisano', { r: { mat, bars: S.bars.map(b => [+S.time(b.b * 24).toFixed(3), b.m]), end: +S.time((S.bars[S.bars.length - 1].b + S.bars[S.bars.length - 1].m) * 24).toFixed(3), keys: S.keys, tri: S.tri, usual: S.usual, tempo: S.tempo, sure: M.sure, notes: S.N.map(n => [n.i, n.s, n.e, n.p, n.v, n.h === 'l' ? 0 : 1]) } });
}
const music = () => xml(S, { title: S.title, by: S.by, shift: S.set.shift || 0, pedal: !!S.set.ped });
const LOOK = { adjustPageHeight: true, breaks: 'auto', header: 'none', footer: 'none', svgViewBox: true, pageMarginLeft: 62, pageMarginRight: 30, pageMarginTop: 30, pageMarginBottom: 30, spacingSystem: 14, spacingStaff: 9, justifyVertically: false, mnumInterval: 0, minLastJustification: 0.35 };
const verovio = async () => { if (!vrv) { const [a, b] = await Promise.all([import(AT + 'verovio/verovio-module.mjs'), import(AT + 'verovio/verovio.mjs')]); vrv = new b.VerovioToolkit(await a.default()); } };
async function draw({ width, height, scale, id }) {
  await verovio(); vrv.setOptions({ ...LOOK, pageWidth: Math.round(width * 100 / scale), pageHeight: Math.round(height * 100 / scale), scale });
  if (!vrv.loadData(music())) throw new Error('Zapisa ni bilo mogoče narisati.'); say('strani', { n: vrv.getPageCount(), id });
}
// Nekaj taktov vadnice: isti risar, le da so mesta tonov že znana
async function part({ mat, a, z, width, scale, id }) { try { await verovio(); vrv.setOptions({ ...LOOK, pageWidth: Math.round(width * 100 / scale), pageHeight: 60000, scale }); if (!vrv.loadData(xml(fromLesson(mat, a, z)))) throw 0; say('list', { id, svg: vrv.renderToSVG(1) }); } catch { say('listne', { id }); } }
const DO = { list: part,  prepis: transcript, odpri: open, zapis: write, risi: draw, stran: ({ i, id }) => say('stran', { i, id, svg: vrv.renderToSVG(i + 1) }), izvoz: ({ kind }) => say('izvoz', { kind, data: kind === 'midi' ? midi(S.N, cur.pedal, S.set.shift || 0) : music() }) };
let queue = Promise.resolve(); onmessage = e => { queue = queue.then(() => DO[e.data.t](e.data)).catch(x => say('napaka', { m: x.message || String(x), at: e.data.t })); };
