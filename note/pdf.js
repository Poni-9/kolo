// Notni zapis (SVG, ki ga nariše Verovio) v pravo datoteko PDF: vektorsko, A4, brez tiskanja in brez zunanjih knjižnic.
// Črke so obrisi iz crke.json, zato je izpis na vsaki napravi enak in ne potrebuje nobene pisave.
const W = 595.276, H = 841.89, n2 = x => (Math.abs(x) < 5e-4 ? '0' : x.toFixed(3).replace(/\.?0+$/, '')), nums = s => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || []).map(Number);

// Pot SVG v ukaze PDF. Verovio piše absolutne ukaze M L H V C Q Z, za vsak primer pa zna tudi relativne.
export function path(d) {
  const T = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || [], o = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, qx = 0, qy = 0, cx = 0, cy = 0, last = '';
  const num = () => +T[i++], P = (...v) => v.map(n2).join(' ');
  while (i < T.length) {
    if (/[a-z]/i.test(T[i])) c = T[i++]; const r = c === c.toLowerCase(), C = c.toUpperCase(), X = () => num() + (r ? x : 0), Y = () => num() + (r ? y : 0);
    if (C === 'M') { x = X(); y = Y(); sx = x; sy = y; o.push(P(x, y) + ' m'); c = r ? 'l' : 'L'; }
    else if (C === 'L') { const a = X(), b = Y(); x = a; y = b; o.push(P(x, y) + ' l'); }
    else if (C === 'H') { x = X(); o.push(P(x, y) + ' l'); } else if (C === 'V') { y = Y(); o.push(P(x, y) + ' l'); }
    else if (C === 'C' || C === 'S') { let a, b; if (C === 'C') { a = X(); b = Y(); } else { a = /[CS]/.test(last) ? 2 * x - cx : x; b = /[CS]/.test(last) ? 2 * y - cy : y; } const e = X(), f = Y(), g = X(), h = Y(); o.push(P(a, b, e, f, g, h) + ' c'); cx = e; cy = f; x = g; y = h; }
    else if (C === 'Q' || C === 'T') { let a, b; if (C === 'Q') { a = X(); b = Y(); } else { a = /[QT]/.test(last) ? 2 * x - qx : x; b = /[QT]/.test(last) ? 2 * y - qy : y; } const g = X(), h = Y(); o.push(P(x + (a - x) * 2 / 3, y + (b - y) * 2 / 3, g + (a - g) * 2 / 3, h + (b - h) * 2 / 3, g, h) + ' c'); qx = a; qy = b; x = g; y = h; }
    else if (C === 'Z') { o.push('h'); x = sx; y = sy; } else i++; last = C;
  }
  return o.join('\n');
}
const attrs = s => { const A = {}; for (const m of s.matchAll(/([\w:-]+)="([^"]*)"/g)) A[m[1]] = m[2]; return A; }, un = s => s.replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const matrix = t => { let M = [1, 0, 0, 1, 0, 0]; for (const [, f, a] of (t || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const v = nums(a), N = f === 'translate' ? [1, 0, 0, 1, v[0], v[1] || 0] : f === 'scale' ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : f === 'matrix' ? v : f === 'rotate' ? (() => { const r = v[0] * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), [x = 0, y = 0] = v.slice(1); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; })() : [1, 0, 0, 1, 0, 0], [a1, b1, c1, d1, e1, f1] = M, [a2, b2, c2, d2, e2, f2] = N; M = [a1 * a2 + c1 * b2, b1 * a2 + d1 * b2, a1 * c2 + c1 * d2, b1 * c2 + d1 * d2, a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1]; } return M; };

// Napisi: vsak znak je obris. font: 'B' krepko, 'R' navadno, 'L' znaki za note
const known = (F, f, c) => F[f][c] || (f !== 'L' && F[f][{ 0x266d: 0x62, 0x266f: 0x23 }[c]]) || null;
export const width = (F, s, z, f = 'R') => [...s].reduce((a, c) => a + (known(F, f, c.codePointAt(0))?.[0] ?? 0), 0) * z / 1000;
export function text(F, s, x, y, z, f = 'R', anchor = 'start', flip = 1) { // flip −1: os y kaže navzdol, kot v SVG
  let p = x - (anchor === 'middle' ? width(F, s, z, f) / 2 : anchor === 'end' ? width(F, s, z, f) : 0); const o = [], k = z / 1000;
  for (const c of s) { const g = known(F, f, c.codePointAt(0)); if (!g) continue; if (g[1]) o.push(`q ${n2(k * 1e3) / 1e3} 0 0 ${n2(k * flip * 1e3) / 1e3} ${n2(p)} ${n2(y)} cm\n${g[1]}\nf Q`); p += g[0] * k; } return [o.join('\n'), p];
}

// Ena stran: SVG → ukazi. G zbira notne znake, ki so v datoteki zapisani samo enkrat.
function page(svg, F, G) {
  const o = [], S = [], box = (svg.match(/<svg class="definition-scale"[^>]*viewBox="([^"]+)"/) || svg.match(/viewBox="([^"]+)"/))[1].split(/\s+/).map(Number), k = W / box[2]; o.push(`q ${k.toFixed(6)} 0 0 ${(-k).toFixed(6)} 0 ${n2(H)} cm`);
  const R = /<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g; let m, skip = 0, T = null; const defs = svg.indexOf('</defs>');
  for (const [, x] of svg.slice(0, defs).matchAll(/<path((?:\s+[\w:-]+="[^"]*")+)/g)) { const a = attrs(x), id = (a.id || '').split('-')[0]; if (id && a.d && !G.has(id)) G.set(id, { n: 'G' + G.size, c: `${matrix(a.transform).map(n2).join(' ')} cm\n${path(a.d)}\nf` }); }
  const line = (a, d, fill = 1) => { const w = +(a['stroke-width'] || 0), cap = { butt: 0, round: 1, square: 2 }[a['stroke-linecap']] || 0, join = { miter: 0, round: 1, bevel: 2 }[a['stroke-linejoin']] || 0, dash = a['stroke-dasharray'] ? `[${nums(a['stroke-dasharray']).map(n2).join(' ')}] 0 d` : '[] 0 d', op = fill && a.fill !== 'none' ? (w ? 'B' : 'f') : w ? 'S' : ''; if (op) o.push(`${w ? `${n2(w)} w ${cap} J ${join} j ${dash}\n` : ''}${d}\n${op}`); };
  R.lastIndex = defs < 0 ? 0 : defs + 7;
  while ((m = R.exec(svg))) {
    const [, end, t, as, self, txt] = m;
    if (txt != null) { if (T && T.r && txt.trim()) T.r.push({ s: un(txt).replace(/[\s\u00a0]+/g, ' ').replace(/ $/, m => (/harm/.test(T.c) ? '' : m)), ...T.st[T.st.length - 1] }); continue; }
    if (skip) { if (t === skip.t) { if (end) { if (!--skip.n) skip = 0; } else if (!self) skip.n++; } continue; }
    if (end) { if (t === 'text' && T) { write(T); T = null; } else if (t === 'tspan' && T) T.st.pop(); else if (t === 'g' || t === 'svg') { const s = S.pop(); if (s?.q) o.push('Q'); } continue; }
    const a = attrs(as), cl = a.class || '';
    if (t === 'style' || t === 'title' || t === 'desc' || (t === 'g' && /\bpg(Head|Foot)\b|placeholder/.test(cl))) { if (!self) skip = { t, n: 1 }; continue; }
    if (t === 'g' || t === 'svg') { if (self) continue; const M = a.transform && matrix(a.transform); if (M) o.push(`q ${M.map(n2).join(' ')} cm`); S.push({ q: !!M, c: cl || S[S.length - 1]?.c || '' }); }
    else if (t === 'use') { const g = G.get((a['xlink:href'] || a.href || '').slice(1).split('-')[0]); if (g) o.push(`q ${matrix(a.transform).map(v => +v.toFixed(5)).join(' ')} cm /${g.n} Do Q`); }
    else if (t === 'path') { const curve = /[cqsa]/i.test(a.d); if (a.transform) o.push(`q ${matrix(a.transform).map(n2).join(' ')} cm`); line(a, path(a.d), curve || !a['stroke-width']); if (a.transform) o.push('Q'); }
    else if (t === 'polygon' || t === 'polyline') { const v = nums(a.points), P = []; for (let i = 0; i < v.length; i += 2) P.push(`${n2(v[i])} ${n2(v[i + 1])} ${i ? 'l' : 'm'}`); line(a, P.join('\n') + (t === 'polygon' ? '\nh' : ''), t === 'polygon'); }
    else if (t === 'rect') line(a, `${[a.x || 0, a.y || 0, a.width, a.height].map(Number).map(n2).join(' ')} re`);
    else if (t === 'ellipse' || t === 'circle') { const x = +a.cx, y = +a.cy, r = +(a.rx ?? a.r), s = +(a.ry ?? a.r), c = 0.5523; line(a, `${n2(x + r)} ${n2(y)} m\n${[x + r, y + s * c, x + r * c, y + s, x, y + s].map(n2).join(' ')} c\n${[x - r * c, y + s, x - r, y + s * c, x - r, y].map(n2).join(' ')} c\n${[x - r, y - s * c, x - r * c, y - s, x, y - s].map(n2).join(' ')} c\n${[x + r * c, y - s, x + r, y - s * c, x + r, y].map(n2).join(' ')} c\nh`); }
    else if (t === 'text') { T = { r: [], x: +(a.x || 0), y: +(a.y || 0), an: a['text-anchor'] || 'start', c: S[S.length - 1]?.c || '', st: [{ z: parseFloat(a['font-size']) || 0, f: '' }] }; if (self) T = null; }
    else if (t === 'tspan' && T && !self) { const p = T.st[T.st.length - 1]; if (a.x != null) T.x = +a.x; if (a.y != null) T.y = +a.y; if (a['text-anchor']) T.an = a['text-anchor']; T.st.push({ z: parseFloat(a['font-size']) || p.z, f: a['font-family'] || p.f }); }
  }
  function write(T) { const big = /harm|dir/.test(T.c), f = r => (/Leipzig|Bravura/.test(r.f) ? 'L' : /harm|dir|tempo|fing/.test(T.c) ? 'B' : 'R'), z = r => r.z * (big ? 1.12 : /mNum/.test(T.c) ? 0.92 : 1), w = T.r.reduce((a, r) => a + width(F, r.s, z(r), f(r)), 0); let x = T.x - (T.an === 'middle' ? w / 2 : T.an === 'end' ? w : 0); for (const r of T.r) { const [c, e] = text(F, r.s, x, T.y, z(r), f(r), 'start', -1); if (c) o.push(c); x = e; } }
  while (S.length) if (S.pop().q) o.push('Q'); o.push('Q'); return o.join('\n');
}
const flate = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

// pages: strani SVG, F: obrisi črk, title in by se izpišeta na prvi strani v prostor, ki ga pusti Verovio
export async function pdf(pages, F, { title = '', by = '', foot = '' } = {}) {
  const G = new Map(), C = pages.map(p => page(p, F, G)), enc = new TextEncoder(), out = [], at = []; let n = 0; const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); n += b.length; }, obj = (i, x) => { at[i] = n; push(`${i} 0 obj\n`); push(x); push('\nendobj\n'); }, stream = async (i, dict, body) => { const b = await flate(enc.encode(body)); at[i] = n; push(`${i} 0 obj\n<<${dict}/Filter/FlateDecode/Length ${b.length}>>\nstream\n`); push(b); push('\nendstream\nendobj\n'); };
  const N = C.length, g0 = 4 + N * 2, hex = s => '<FEFF' + [...s].flatMap(c => [...Array(c.length)].map((_, i) => c.charCodeAt(i).toString(16).padStart(4, '0'))).join('').toUpperCase() + '>'; push('%PDF-1.5\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>>>'); obj(2, `<</Type/Pages/Count ${N}/Kids[${C.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`); obj(3, `<</Title ${hex(title)}/Author ${hex(by)}/Producer (Kolo pesmi)>>`);
  const fit = (s, z, max, f) => { const w = width(F, s, z, f); return w > max ? z * max / w : z; }, cut = (s, z, max, f) => { if (width(F, s, z, f) <= max) return s; while (s.length > 4 && width(F, s + '…', z, f) > max) s = s.slice(0, -1); return s.trim() + '…'; };
  for (let i = 0; i < N; i++) {
    const L = ['0 g 0 G']; if (!i) { const z = Math.max(12, fit(title, 19, W - 90, 'B')); L.push(text(F, cut(title, z, W - 70, 'B'), W / 2, H - 45, z, 'B', 'middle')[0]); if (by) L.push(text(F, cut(by, 9.5, W - 90, 'R'), W / 2, H - 59, 9.5, 'R', 'middle')[0]); } else { L.push(text(F, cut(title, 8.5, W - 160, 'R'), 36, H - 24, 8.5, 'R')[0]); }
    if (N > 1) L.push(text(F, `${i + 1} / ${N}`, W - 36, i ? H - 24 : 20, 8.5, 'R', 'end')[0]); if (foot && i === N - 1) L.push(text(F, foot, 36, 20, 7.5, 'R')[0]);
    obj(4 + i * 2, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${5 + i * 2} 0 R/Resources<</XObject<<${[...G.values()].map((g, j) => `/${g.n} ${g0 + j} 0 R`).join('')}>>>>>>`); await stream(5 + i * 2, '', L.join('\n') + '\n' + C[i]);
  }
  let j = 0; for (const g of G.values()) await stream(g0 + j++, '/Type/XObject/Subtype/Form/BBox[-3000 -5000 6000 5000]', g.c);
  const x = n, total = g0 + G.size; push(`xref\n0 ${total}\n0000000000 65535 f \n`); for (let i = 1; i < total; i++) push(`${String(at[i]).padStart(10, '0')} 00000 n \n`); push(`trailer\n<</Size ${total}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
  const r = new Uint8Array(n); let p = 0; for (const b of out) { r.set(b, p); p += b.length; } return r;
}
