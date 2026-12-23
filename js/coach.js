// Učitelj: posnetek izmeri na napravi in pove eno stvar, ki jo popravi; Gemini doda, kako zveni
import { song, step, esc } from './store.js';
import { KEYS } from './theory.js';
import { measure } from './measure.js';
import { wav } from './voice.js';
import { critique } from './brain.js';
import { STEPS } from './skills.js';
import { rated } from './ladder.js';
import { toast, time } from './ui.js';

const LONG = 240; // Gemini posluša največ štiri minute, da je zahteva dovolj majhna
export async function decode(blob, sr) {
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, sr, sr), b = await ac.decodeAudioData(await blob.arrayBuffer()), x = new Float32Array(b.length);
  for (let c = 0; c < b.numberOfChannels; c++) { const y = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += y[i] / b.numberOfChannels; } return x;
}
const twin = k => (k < 12 ? ((k + 9) % 12) + 12 : (k - 9) % 12); // vzporedna tonaliteta
const pc = x => Math.round(Math.abs(x) * 100), deci = x => x.toFixed(1).replace('.', ',');
// Izmerjeno v besede. Dvojni in polovični tempo zvenita enako, zato izbere tistega, ki je bližje pesmi.
export function facts(m, r) {
  const s = song(r.s), want = s?.ch?.bpm; let f = 1; if (m.bpm && want) for (const o of [0.5, 2]) if (Math.abs(Math.log2(m.bpm * o / want)) < Math.abs(Math.log2(m.bpm * f / want))) f = o;
  const bpm = m.bpm ? Math.round(m.bpm * f) : 0, drift = m.bpm ? m.z / m.a - 1 : 0, S = m.stops || [], near = m.k != null && (m.k === r.k || m.alt === r.k || twin(m.k) === r.k);
  return { bpm, drift, stops: S, sway: m.sway || 0, dyn: m.dyn, short: m.d < 15 || m.n < 12, cells: [
    ['Tempo', bpm || '?', !bpm ? 'ni ga mogoče določiti' : Math.abs(drift) > 0.05 ? `proti koncu ${pc(drift)} % ${drift > 0 ? 'hitreje' : 'počasneje'}` : m.sway > 0.1 ? `zaniha za ${pc(m.sway)} %` : 'drži'],
    ['Ustavljanja', S.length, S.length ? 'pri ' + S.slice(0, 3).map(x => time(x[0])).join(', ') + (S.length > 3 ? ' …' : '') : 'brez prekinitve'],
    ['Glasnost', m.dyn == null ? '?' : Math.round(m.dyn) + ' dB', m.dyn == null ? 'posnetek je prekratek' : m.dyn < 4 ? 'vse je enako glasno' : m.dyn < 8 ? 'nekaj razlike' : 'tiho in glasno se ločita'],
    ['Zveni kot', m.k == null ? '?' : KEYS[m.k].full, m.k == null ? '' : near ? 'kot si izbral' : `izbral si ${KEYS[r.k].full}`],
  ] };
}
// Samo ena stvar naenkrat, najbolj moteča najprej
export function advice(f) {
  if (f.short) return 'Za zanesljive meritve posnemi vsaj 20 sekund.';
  if (f.stops.length) { const [t, d] = [...f.stops].sort((a, b) => b[1] - a[1])[0]; return `Pri ${time(t)} zmanjka ${deci(d)} s. Vzemi samo dva takta pred tem mestom in dva po njem, počasi, dokler ne gre petkrat zapored.`; }
  if (Math.abs(f.drift) > 0.06) return f.drift > 0 ? 'Proti koncu hitiš. Refren zaigraj s spremljavo, da te drži nazaj.' : 'Proti koncu upočasniš. Poišči mesto, ki te zavre, in ga zaigraj s spremljavo.';
  if (f.sway > 0.12) return `Tempo niha za ${pc(f.sway)} %. Nogo na dobo ali vklopi spremljavo.`;
  if (f.dyn != null && f.dyn < 4) return 'Vse je enako glasno. Kitico zaigraj za pol tišje, da refren izstopi.';
  return 'Teče brez ustavljanja in v tempu. Pripravljen si za naslednji korak.';
}
export function review(E, r, save) {
  const s = song(r.s), draw = () => {
    if (!r.m) { E.innerHTML = '<div class="row"><button class="b w" data-meri>Kako je šlo?</button><span class="m" data-st role="status"></span></div>'; return; }
    const f = facts(r.m, r), l = s ? step(s) : 9, whole = l === 3 && !f.stops.length && !f.short && r.d > 60, g = r.g;
    E.innerHTML = `<div class="meritve">${f.cells.map(([n, b, t]) => `<div><span>${n}</span><b>${b}</b><span>${t}</span></div>`).join('')}</div><p style="margin-top:12px">${advice(f)}</p>
     ${g ? `<div class="kart"><p><b>Dobro:</b> ${esc(g.good)}</p><p><b>Popravi:</b> ${esc(g.fix)}${g.at >= 0 ? ` <button class="lin" data-at="${g.at}">Pri ${time(g.at)}</button>` : ''}</p><p><b>Kako:</b> ${esc(g.how)}</p><p class="m">Povedal Gemini, preveri z ušesi.</p></div>` : ''}
     <div class="row">${whole ? `<button class="b k" data-gre>Opravljeno: ${STEPS[3]}</button>` : ''}${g ? '' : '<button class="b" data-gem>Kako zveni? Vprašaj Gemini</button>'}</div><p class="m" data-st role="status">${g ? '' : 'Zvok se pri tem pošlje Googlu.'}</p>`;
  }, say = t => { const x = E.querySelector('[data-st]'); if (x) x.textContent = t; };
  E.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const d = b.dataset;
    if ('at' in d) { const a = E.parentNode.querySelector('audio'); if (a) { a.currentTime = Math.max(0, +d.at - 2); a.play().catch(() => {}); } return; }
    if ('gre' in d) { toast(rated(r.s, 2)); draw(); return; }
    b.disabled = true;
    try {
      if ('meri' in d) { say('Merim …'); const m = await measure(await decode(r.b, 22050), 22050, () => new Promise(ok => setTimeout(ok))); r.m = m; }
      else { say('Gemini posluša …'); const x = await decode(r.b, 16000); r.g = await critique(wav(x.subarray(0, LONG * 16000)), s, facts(r.m, r), r); }
      await save(r).catch(() => {}); if (E.isConnected) draw();
    } catch (x) { b.disabled = false; say(/decode|Unable/i.test(x.message) ? 'Tega posnetka ni mogoče prebrati.' : x.message); }
  };
  draw();
}
