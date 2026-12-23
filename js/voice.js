// Narekovanje: posname do 20 sekund in vrne zvok, kot ga razume Gemini (WAV, 16 kHz)
import { mic } from './recorder.js';
let live = null;
export const listening = () => !!live;
export function stop() { live?.stop(); }
export async function record(onTime) {
  const st = await mic(), m = new MediaRecorder(st), P = []; m.ondataavailable = e => e.data.size && P.push(e.data); const t0 = Date.now(); live = m;
  const t = setInterval(() => { const s = (Date.now() - t0) / 1000; onTime?.(s); if (s > 20 && m.state === 'recording') m.stop(); }, 250);
  await new Promise(ok => { m.onstop = ok; m.start(500); }); clearInterval(t); live = null; for (const x of st.getTracks()) x.stop();
  if (Date.now() - t0 < 700) throw new Error('Drži malo dlje: povej, nato se dotakni Končano.');
  const raw = await new Blob(P, { type: m.mimeType }).arrayBuffer(), ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 16000, 16000), b = await ac.decodeAudioData(raw);
  const oc = new OfflineAudioContext(1, Math.ceil(b.duration * 16000), 16000), s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start(); return wav((await oc.startRendering()).getChannelData(0));
}
export function wav(x, sr = 16000) {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2)), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s);
}
// Rezerva, ko Gemini ključa ni: narekovanje brskalnika
export const speech = window.SpeechRecognition || window.webkitSpeechRecognition;
