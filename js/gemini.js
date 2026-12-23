// Gemini: izbira modela, omejitve in odgovori v JSON. Ključ je samo na tej napravi in gre samo na Googlov strežnik.
import { S, dev } from './store.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/';
// Pametnejši modeli imajo na brezplačnem ključu malo klicev na dan, lahki veliko. Zato dobi vsaka naloga svoj vrstni red.
const KNOWN = { smart: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'], fast: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'] };
const TEXT = {
  no: 'Za to potrebujem Gemini ključ. Vpišeš ga v Nastavitvah.', key: 'Gemini ključa ne sprejme. Preveri ga v Nastavitvah.', net: 'Ni povezave do interneta.',
  busy: 'Gemini je ta trenutek preobremenjen. Poskusi čez minuto.', bad: 'Gemini je vrnil neuporaben odgovor. Poskusi še enkrat.', off: 'V Google projektu tega ključa Gemini ni vklopljen.',
};
export class AiError extends Error { constructor(code, text) { super(text || TEXT[code]); this.code = code; } }

export const today = () => new Date().toLocaleDateString('sv');
export function count(kind, n = 1) { const d = today(), u = S.dev.use?.d === d ? S.dev.use : { d, g: 0, y: 0 }; u[kind] += n; dev({ use: u }); }
export const used = () => (S.dev.use?.d === today() ? S.dev.use : { g: 0, y: 0 });
// Dnevne kvote se obnovijo ob polnoči po pacifiškem času
export function reset() { const la = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })), m = new Date(la); m.setHours(24, 0, 0, 0); return Date.now() + (m - la); }
export const clock = t => new Date(t).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });

const version = n => { const m = n.match(/^(?:models\/)?gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/); return m && { id: n.replace('models/', ''), v: +m[1], lite: !!m[2] }; };
async function models(key) {
  const M = S.dev.models;
  if (M && Date.now() - M.at < 6048e5) return M;
  try {
    const r = await fetch(API + 'models?pageSize=1000', { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return KNOWN;
    const L = ((await r.json()).models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')).map(m => version(m.name)).filter(Boolean).sort((a, b) => b.v - a.v);
    const full = L.filter(m => !m.lite).map(m => m.id), lite = L.filter(m => m.lite).map(m => m.id);
    if (!full.length && !lite.length) return KNOWN;
    const m = { at: Date.now(), smart: [...full.slice(0, 2), ...lite.slice(0, 2), ...full.slice(2, 4)], fast: [...lite.slice(0, 2), ...full.slice(0, 3)] };
    dev({ models: m }); return m;
  } catch { return KNOWN; }
}

function salvage(t) {
  t = t.replace(/```(?:json)?/g, '').trim();
  const a = t.search(/[[{]/); if (a < 0) return undefined; t = t.slice(a);
  const end = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
  for (const x of [t, t.slice(0, end + 1), t.slice(0, t.lastIndexOf('},') + 1) + ']', t.slice(0, t.lastIndexOf('}') + 1) + ']']) try { return JSON.parse(x); } catch {}
}

// parts: besedilo, zvok ali posnetek; schema: oblika JSON (če je ni, vrne besedilo)
export async function ask({ text, parts = [], schema, fast = false, wait = 75000, config = {}, key = S.dev.gkey }) {
  if (!key) throw new AiError('no');
  if (navigator.onLine === false) throw new AiError('net');
  const M = await models(key), own = S.dev.gm, block = { ...S.dev.block }, L = [...new Set([...(own ? [own] : []), ...(fast ? M.fast : M.smart)])];
  let last = null, plain = false;
  for (let i = 0; i < L.length; i++) {
    const m = L[i];
    if (block[m] > Date.now()) { last ||= new AiError('lim', limit(block[m])); continue; }
    const body = { contents: [{ role: 'user', parts: [...parts, { text }] }], ...(plain ? {} : { generationConfig: { ...config, ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}) } }) };
    let r;
    try { r = await fetch(API + 'models/' + encodeURIComponent(m) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: AbortSignal.timeout(wait) }); }
    catch (e) { if (e.name === 'TimeoutError') { last = new AiError('busy'); continue; } throw new AiError('net'); }
    count('g');
    if (r.ok) {
      const j = await r.json().catch(() => ({})), t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!t) { last = new AiError('bad'); continue; }
      if (!schema) return t;
      const x = salvage(t); if (x === undefined) { last = new AiError('bad'); continue; }
      return x;
    }
    let e = {}; try { e = (await r.json()).error || {}; } catch {}
    const msg = String(e.message || ''), why = (e.details || []).map(d => d.reason).find(Boolean) || '';
    const hold = t => { block[m] = t; dev({ block: { ...S.dev.block, [m]: t } }); };
    if (why === 'API_KEY_INVALID' || r.status === 401 || /api key (not valid|expired)/i.test(msg)) throw new AiError('key');
    if (r.status === 403) { if (/SERVICE_DISABLED|has not been used|is disabled/i.test(why + msg)) throw new AiError('off'); last = new AiError('key', 'Gemini zavrača ta ključ: ' + msg.slice(0, 140)); if (/model/i.test(msg)) { hold(Date.now() + 864e5); continue; } throw last; }
    if (r.status === 404) { hold(Date.now() + 6048e5); last = new AiError('bad', 'Gemini modela ' + m + ' ni več.'); continue; }
    if (r.status === 429) {
      const q = JSON.stringify(e.details || []) + msg, s = +(q.match(/"retryDelay":"(\d+)/)?.[1] || 0), day = /PerDay|per day|limit: 0/i.test(q);
      const t = day ? reset() : Date.now() + Math.max(20, s) * 1000; hold(t); last = new AiError('lim', limit(t)); continue;
    }
    if (r.status === 400 && !plain && /response|schema|mime|generation|resolution|unknown name/i.test(msg)) { plain = true; i--; continue; }
    if (r.status >= 500) { last = new AiError('busy'); continue; }
    last = new AiError('bad', 'Gemini: ' + (msg.slice(0, 160) || 'napaka ' + r.status));
  }
  throw last || new AiError('bad');
}
const limit = t => (t - Date.now() > 36e5 ? `Današnji brezplačni klici Gemini so porabljeni. Obnovijo se ob ${clock(t)}.` : 'Gemini potrebuje kratek premor. Poskusi čez minuto.');
export async function testKey(key) { dev({ models: null, block: {} }); return ask({ text: 'Odgovori samo z besedo: deluje', fast: true, key, wait: 30000 }); }
