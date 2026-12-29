// Prepisane note (shramba kolo-note, piše jih stran note.html) in zvok posnetkov, iz katerih so nastale
const X = new URLSearchParams(location.search).has('preizkus') ? '-preizkus' : '';
const run = (name, store, f, mode = 'readonly') => new Promise((ok, no) => { const r = indexedDB.open(name + X, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: 'id' }); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
let memo = null, last = []; const forget = () => { memo = null; };
export const scores = () => (memo ||= run('kolo-note', 'n', s => s.getAll()).then(L => (last = L)).catch(e => { memo = null; throw e; }));
// Takoj, iz zadnjega branja: kateri prepisi so pri tej pesmi
export const scoresOf = id => last.filter(x => x.s === id && x.mat);
export const assign = async (n, s) => { const o = await run('kolo-note', 'n', S => S.get(n.id)); await run('kolo-note', 'n', S => S.put({ ...o, s }), 'readwrite'); const r = await run('kolo-posnetki', 'r', S => S.get(n.rid)).catch(() => null); if (r) await run('kolo-posnetki', 'r', S => S.put({ ...r, s }), 'readwrite'); forget(); };
export const audioOf = rid => run('kolo-posnetki', 'r', s => s.get(rid)).then(r => r?.b || null);
// Datoteka z naprave počaka v shrambi posnetkov, dokler je ne odpre stran z notami; note (MIDI, MusicXML) spozna po končnici
export const KNOWN = /\.(midi?|kar|musicxml|xml|mxl)$/i;
export async function keep(f, m = {}) { const id = Date.now(), x = f.name.match(KNOWN)?.[1].toLowerCase() || (/midi/.test(f.type) ? 'mid' : /musicxml/.test(f.type) ? 'musicxml' : ''); await run('kolo-posnetki', 'r', s => s.put({ id, s: '', n: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Zvok', k: 0, d: 0, dat: 1, ...m, ...(x ? { x } : {}), b: new Blob([f], { type: f.type }) }), 'readwrite'); forget(); return id; }
addEventListener('pageshow', forget); document.addEventListener('visibilitychange', () => !document.hidden && forget());
