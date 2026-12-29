// Note, ki so že napisane drugje: MIDI (.mid) in MusicXML (.musicxml, .xml, .mxl) → toni s časi, kot jih da prepis, in, če je zapisano, prave dobe, takti, roki in tonaliteta
import { reader, modeOf } from './score.js';
const med = L => { const S = [...L].sort((a, b) => a - b); return S.length ? S[S.length >> 1] : 0; };

// Isti ton dvakrat naenkrat (dva glasova, dve sledi) je na klavirju ena tipka
const single = L => { const at = new Map(); return L.filter(i => { const [n, k] = i, o = at.get(n[2]); if (o && n[0] - o[0][0] < 0.012) { o[0][1] = Math.max(o[0][1], n[1]); o[0][3] = Math.max(o[0][3], n[3]); return false; } at.set(n[2], i); return true; }); };
const mode = (notes, k) => (k == null || k > 11 ? k : modeOf(notes.map(n => ({ s: n[0], e: n[1], p: n[2], v: n[3] })), k));

// ---------- MIDI ----------
export function midiIn(buf) {
  const D = new DataView(buf), S = p => String.fromCharCode(...new Uint8Array(buf, p, 4)); let p = 0; if (S(0) === 'RIFF') { p = 20; } if (S(p) !== 'MThd') throw new Error('To ni datoteka MIDI.'); const div = D.getUint16(p + 12), nT = D.getUint16(p + 10); if (div & 0x8000) throw new Error('Ta datoteka MIDI ne pozna dob.'); p += 8 + D.getUint32(p + 4);
  const T = []; for (let t = 0; t < nT && p + 8 <= buf.byteLength; t++) { const id = S(p), n = D.getUint32(p + 4); p += 8; if (id === 'MTrk') T.push([p, Math.min(p + n, buf.byteLength)]); p += n; }
  const tempo = [], meter = [], raw = [], ped = [], names = []; let sf = null;
  T.forEach(([a, z], tr) => {
    let q = a, tick = 0, st = 0; const on = new Map(), vl = () => { let v = 0, b; do { b = D.getUint8(q++); v = (v << 7) | (b & 127); } while (b & 128 && q < z); return v; }, stop = (k, t) => { const L = on.get(k); if (L?.length) { const n = L.shift(); n.z = t; } };
    while (q < z) {
      tick += vl(); let b = D.getUint8(q); if (b & 128) { st = b; q++; } else b = st;
      if (b === 255) { const ty = D.getUint8(q++), n = vl(); if (ty === 81 && n === 3) tempo.push([tick, (D.getUint8(q) << 16) | (D.getUint8(q + 1) << 8) | D.getUint8(q + 2)]); else if (ty === 88) meter.push([tick, D.getUint8(q), 2 ** D.getUint8(q + 1)]); else if (ty === 89 && sf == null) sf = [D.getInt8(q), D.getUint8(q + 1)]; else if (ty === 3) names[tr] = new TextDecoder().decode(new Uint8Array(buf, q, n)); q += n; st = 0; continue; }
      if (b === 240 || b === 247) { q += vl(); st = 0; continue; } const c = b >> 4, ch = b & 15, x = D.getUint8(q++), y = c === 12 || c === 13 ? 0 : D.getUint8(q++); if (ch === 9) continue;
      if (c === 9 && y) { const n = { t: tick, z: null, p: x, v: y, tr, ch }; raw.push(n); if (!on.has(x * 16 + ch)) on.set(x * 16 + ch, []); on.get(x * 16 + ch).push(n); } else if (c === 8 || c === 9) stop(x * 16 + ch, tick); else if (c === 11 && x === 64) ped.push([tick, y > 63]);
    }
    for (const L of on.values()) for (const n of L) if (n.z == null) n.z = tick;
  });
  if (!raw.length) throw new Error('V tej datoteki MIDI ni tonov.'); if (!tempo.length || tempo[0][0] > 0) tempo.unshift([0, 500000]); tempo.sort((a, b) => a[0] - b[0]); let s = 0; const M = tempo.map(([t, u], i) => { if (i) s += (t - tempo[i - 1][0]) * tempo[i - 1][1] / div / 1e6; return [t, s, u]; }), sec = t => { let i = M.length - 1; while (i && M[i][0] > t) i--; return M[i][1] + (t - M[i][0]) * M[i][2] / div / 1e6; };
  raw.sort((a, b) => a.t - b.t || a.p - b.p); const end = Math.max(...raw.map(n => n.z)), notes = raw.map(n => [+sec(n.t).toFixed(4), +Math.max(sec(n.t) + 0.03, sec(n.z)).toFixed(4), n.p, n.v]), pedal = []; let dn = null; ped.sort((a, b) => a[0] - b[0]); for (const [t, on] of ped) { if (on && dn == null) dn = t; else if (!on && dn != null) { pedal.push([+sec(dn).toFixed(3), +sec(t).toFixed(3)]); dn = null; } } if (dn != null) pedal.push([+sec(dn).toFixed(3), +sec(end).toFixed(3)]);
  // Dve sledi (ali dva kanala) sta roki, kadar je ena izrazito višja
  let hand = null; for (const f of [n => n.tr, n => n.ch]) { const G = new Map(); for (const n of raw) { const k = f(n); if (!G.has(k)) G.set(k, []); G.get(k).push(n.p); } if (G.size === 2) { const [a, b] = [...G].map(([k, L]) => [k, L.reduce((x, y) => x + y) / L.length]).sort((x, y) => y[1] - x[1]); if (a[1] - b[1] > 5) { hand = raw.map(n => (f(n) === a[0] ? 'r' : 'l')); break; } } }
  // Je zapisano na mrežo (izvoz iz programa za note) ali zaigrano prosto? Na mreži velja razpored dob iz datoteke, sicer ga aplikacija poišče sama.
  const near = n => { const f = n.t / div % 1; return Math.min(...[8, 6].map(d => Math.abs(f * d - Math.round(f * d)) / d)) < 0.01; }, grid = raw.filter(near).length / raw.length > 0.9 && new Set(raw.map(n => Math.round(n.t / div * 4))).size > 3; let G = null;
  if (grid) { if (!meter.length || meter[0][0] > 0) meter.unshift([0, 4, 4]); meter.sort((a, b) => a[0] - b[0]); const beats = [], downs = [], tri = meter.every(m => m[2] === 8 && m[1] % 3 === 0); meter.forEach(([t, a, d], i) => { const to = meter[i + 1]?.[0] ?? end + div * 0.01, u = div * 4 / d * (d === 8 && a % 3 === 0 ? 3 : d === 8 ? 2 : 1), bar = div * 4 / d * a; for (let x = t; x < to - 1; x += bar) { downs.push(+sec(x).toFixed(4)); for (let y = x; y < Math.min(x + bar, to) - 1; y += u) beats.push(+sec(y).toFixed(4)); } }); const k = beats.length; if (k > 3) { beats.push(2 * beats[k - 1] - beats[k - 2]); G = { beats, downs, tri }; } }
  const SF = { 0: 0, 1: 7, 2: 2, 3: 9, 4: 4, 5: 11, 6: 6, '-1': 5, '-2': 10, '-3': 3, '-4': 8, '-5': 1, '-6': 6, 7: 1, '-7': 11 }, k = sf && (sf[0] || grid) ? (sf[1] ? 12 + (SF[sf[0]] + 9) % 12 : SF[sf[0]]) : null, Z = single(notes.map((n, i) => [n, i])), P = Z.map(z => z[0]);
  return { notes: P, pedal, hand: hand && Z.map(z => hand[z[1]]), G, k: mode(P, k), dur: sec(end) + 0.5, name: '' };
}

// ---------- MusicXML ----------
async function unzip(buf) {
  const D = new DataView(buf), out = new Map(); let e = buf.byteLength - 22; while (e >= 0 && D.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Stisnjena datoteka je poškodovana.'); let p = D.getUint32(e + 16, true); const n = D.getUint16(e + 10, true), td = new TextDecoder();
  for (let i = 0; i < n; i++) { const m = D.getUint16(p + 10, true), c = D.getUint32(p + 20, true), a = D.getUint16(p + 28, true), b = D.getUint16(p + 30, true), k = D.getUint16(p + 32, true), o = D.getUint32(p + 42, true), name = td.decode(new Uint8Array(buf, p + 46, a)), s = o + 30 + D.getUint16(o + 26, true) + D.getUint16(o + 28, true), raw = new Uint8Array(buf, s, c); out.set(name, async () => td.decode(m === 0 ? raw : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())); p += 46 + a + b + k; }
  return out;
}
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function xmlIn(src) {
  const X = new DOMParser().parseFromString(src, 'application/xml'), root = X.documentElement; if (X.querySelector('parsererror') || !/^score-/.test(root?.nodeName || '')) throw new Error('To ni datoteka MusicXML.'); if (root.nodeName !== 'score-partwise') throw new Error('Te oblike MusicXML ne znam odpreti. Izvozi jo še enkrat kot »partwise«.');
  const one = (e, s) => e?.getElementsByTagName(s)[0], num = (e, s, d = 0) => { const v = parseFloat(one(e, s)?.textContent); return Number.isFinite(v) ? v : d; }, parts = [...root.children].filter(e => e.nodeName === 'part'); if (!parts.length) throw new Error('V tej datoteki ni not.');
  const N = [], BAR = [], harm = [], tempi = [], meters = []; let key = null, fif = 0;
  parts.forEach((P, pi) => {
    let div = 1, bar = 0, len = 4; const open = new Map(); [...P.children].filter(e => e.nodeName === 'measure').forEach((m, mi) => {
      let t = 0, far = 0, last = 0; const start = pi ? BAR[mi]?.q ?? bar : bar;
      for (const e of m.children) {
        const k = e.nodeName; if (k === 'attributes') { div = num(e, 'divisions', div); const tm = one(e, 'time'); if (tm) { const a = String(one(tm, 'beats')?.textContent || '4').split('+').reduce((x, y) => x + (+y || 0), 0), b = num(tm, 'beat-type', 4); len = a * 4 / b; if (!pi) meters.push([mi, a, b]); } const ky = one(e, 'key'); if (ky && key == null && one(ky, 'fifths')) { const f = (fif = num(ky, 'fifths')), M = ((f * 7) % 12 + 12) % 12; key = /minor/.test(one(ky, 'mode')?.textContent || '') ? 12 + (M + 9) % 12 : M; } }
        else if (k === 'backup') t -= num(e, 'duration') / div; else if (k === 'forward') { t += num(e, 'duration') / div; far = Math.max(far, t); }
        else if (k === 'harmony' && !pi) { const r = one(e, 'root'); if (r && one(r, 'root-step')) harm.push([start + t + num(e, 'offset') / div, { r: ((STEP[one(r, 'root-step').textContent.trim()] ?? 0) + num(r, 'root-alter') + 12) % 12, kind: one(e, 'kind')?.textContent.trim() || 'major', b: one(e, 'bass-step') ? ((STEP[one(e, 'bass-step').textContent.trim()] ?? 0) + num(e, 'bass-alter') + 12) % 12 : -1 }]); }
        else if (k === 'sound' || k === 'direction') { const s = k === 'sound' ? e : one(e, 'sound'), v = parseFloat(s?.getAttribute('tempo')); if (v > 0) tempi.push([start + Math.max(0, t), v]); }
        else if (k === 'note') {
          const grace = !!one(e, 'grace'), chord = !!one(e, 'chord'), d = grace ? 0 : num(e, 'duration') / div, at = chord ? last : t; if (!chord) { last = t; t += d; far = Math.max(far, t); } const pt = one(e, 'pitch'); if (!pt || one(e, 'cue')) continue;
          const p = 12 * (num(pt, 'octave', 4) + 1) + STEP[one(pt, 'step').textContent.trim()] + num(pt, 'alter'), st = num(e, 'staff', 1); const ties = [...e.getElementsByTagName('tie')].map(x => x.getAttribute('type')), id = p + '|' + st + '|' + pi, q = start + at, h = parts.length > 1 ? (pi ? 'l' : 'r') : st > 1 ? 'l' : 'r';
          if (ties.includes('stop') && open.has(id) && Math.abs(open.get(id).z - q) < 0.02) { const n = open.get(id); n.z = q + d; n.el.push(e); if (!ties.includes('start')) open.delete(id); continue; } const n = { q, z: q + d, p, h, gr: grace, el: [e] }; N.push(n); if (ties.includes('start')) open.set(id, n);
        }
      }
      if (!pi) { const full = far || len; BAR.push({ q: bar, n: full, div }); bar += full; } });
  });
  if (!N.length) throw new Error('V tej datoteki ni tonov.'); N.sort((a, b) => a.q - b.q || a.p - b.p);
  // Okrasni ton pride tik pred svoj glavni ton
  tempi.sort((a, b) => a[0] - b[0]); if (!tempi.length || tempi[0][0] > 0) tempi.unshift([0, tempi[0]?.[1] || 90]); let s = 0; const M = tempi.map(([q, v], i) => { if (i) s += (q - tempi[i - 1][0]) * 60 / tempi[i - 1][1]; return [q, s, v]; }), sec = q => { let i = M.length - 1; while (i && M[i][0] > q + 1e-6) i--; return M[i][1] + (q - M[i][0]) * 60 / M[i][2]; };
  const L0 = 0.2, notes = N.map(n => { const a = L0 + sec(n.q) - (n.gr ? 0.07 : 0); return [+a.toFixed(4), +(n.gr ? a + 0.06 : Math.max(a + 0.05, L0 + sec(n.z) - 0.02)).toFixed(4), n.p, 74]; }), mt = i => { let r = [0, 4, 4]; for (const m of meters) if (m[0] <= i) r = m; return r; }, tri = meters.length > 0 && meters.every(m => m[2] === 8 && m[1] % 3 === 0), beats = [], downs = [], units = []; BAR.forEach((b, i) => { const [, a, d] = mt(i), u = d === 8 && a % 3 === 0 ? 1.5 : d >= 8 && a % 2 ? 0.5 : 1; units.push(u); downs.push(+(L0 + sec(b.q)).toFixed(4)); for (let x = 0; x < b.n - 0.01; x += u) beats.push(+(L0 + sec(b.q + x)).toFixed(4)); }); const e = L0 + sec(BAR[BAR.length - 1].q + BAR[BAR.length - 1].n); beats.push(+e.toFixed(4));
  const own = /Kolo pesmi/.test(one(root, 'software')?.textContent), title = one(root, 'work-title')?.textContent.trim() || one(root, 'movement-title')?.textContent.trim() || '', by = [...root.getElementsByTagName('creator')].map(c => c.textContent.trim()).filter(Boolean)[0] || '';
  // Če program, ki je note izvozil, ni zapisal predznakov pred notami, jih dopiše aplikacija
  if (!root.getElementsByTagName('accidental')[0]) for (const P of parts) { let f = 0; const V = new Map(), rd = s => V.get(s) || V.set(s, reader(f)).get(s); for (const m of P.children) if (m.nodeName === 'measure') { let first = true; for (const e of m.children) { if (e.nodeName === 'attributes' && one(e, 'fifths')) f = num(e, 'fifths'); if (first && e.nodeName !== 'attributes' && e.nodeName !== 'print') { first = false; for (const r of V.values()) r.bar(f); } const pt = e.nodeName === 'note' && one(e, 'pitch'); if (!pt) continue; const x = rd(num(e, 'staff', 1)).sign(one(pt, 'step').textContent.trim(), num(pt, 'octave', 4), num(pt, 'alter'), [...e.getElementsByTagName('tie')].some(t => t.getAttribute('type') === 'stop')), t = x.match(/>([\w-]+)</)?.[1]; if (t) { const a = X.createElement('accidental'); a.textContent = t; const at = [...e.children].filter(c => /^(type|dot|voice)$/.test(c.nodeName)).pop(); if (at) at.after(a); else e.append(a); } } } }
  // Za izris ostane izvirni zapis; dobi le številke tonov, svoj naslov in prostor za akorde
  const ord = notes.map((n, i) => i).sort((a, b) => notes[a][0] - notes[b][0] || notes[a][2] - notes[b][2]);
  ord.forEach((k, i) => N[k].el.forEach((e, j) => e.setAttribute('id', 'n' + i + (j ? '-t' + j : '')))); for (const t of ['credit', 'defaults', 'harmony', 'print', 'identification', 'work', 'movement-title', 'movement-number']) for (const e of [...root.getElementsByTagName(t)]) e.remove();
  const w = X.createElement('work'), wt = X.createElement('work-title'); wt.textContent = 'Note'; w.append(wt); root.prepend(w); for (const e of [...root.getElementsByTagName('part-name'), ...root.getElementsByTagName('part-abbreviation')]) e.textContent = ''; for (const t of ['part-name-display', 'part-abbreviation-display']) for (const e of [...root.getElementsByTagName(t)]) e.remove();
  return { src: new XMLSerializer().serializeToString(X), divs: BAR.map(b => b.div), notes: ord.map(i => notes[i]), hand: ord.map(i => N[i].h), pedal: [], G: { beats, downs, tri, u: units }, k: own ? key : mode(notes, key), f: fif, dur: e + 0.4, name: title, by, harm: harm.map(([q, c]) => [+(L0 + sec(q)).toFixed(4), c]) };
}
export const KNOWN = /\.(midi?|kar|musicxml|xml|mxl)$/i;
export async function read(f) {
  const b = await f.arrayBuffer(), h = String.fromCharCode(...new Uint8Array(b, 0, Math.min(4, b.byteLength))); if (h === 'MThd' || h === 'RIFF') try { return midiIn(b); } catch (e) { throw e instanceof RangeError ? new Error('Datoteka MIDI je poškodovana.') : e; }
  if (h.startsWith('PK')) { const Z = await unzip(b); let name = null; if (Z.has('META-INF/container.xml')) name = (await Z.get('META-INF/container.xml')()).match(/full-path="([^"]+)"/)?.[1]; name = Z.has(name) ? name : [...Z.keys()].find(k => /\.(musicxml|xml)$/i.test(k) && !k.startsWith('META-INF')); if (!name) throw new Error('V tej datoteki ni not.'); return xmlIn(await Z.get(name)()); }
  const u = new Uint8Array(b), t = new TextDecoder(u[0] === 255 && u[1] === 254 ? 'utf-16le' : u[0] === 254 && u[1] === 255 ? 'utf-16be' : 'utf-8').decode(b); return xmlIn(t);
}
