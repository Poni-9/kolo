// Posnetki so v isti shrambi kot v aplikaciji (kolo-posnetki), prepisane note pa v svoji (kolo-note)
export const TEST = new URLSearchParams(location.search).has('preizkus');
const open = (name, store) => { let p = null; return () => (p ||= new Promise((ok, no) => { const r = indexedDB.open(name + (TEST ? '-preizkus' : ''), 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { p = null; no(new Error('Shramba na tej napravi ni na voljo.')); }; })); };
const DB = { r: open('kolo-posnetki', 'r'), n: open('kolo-note', 'n') };
const run = async (s, mode, f) => { const d = await DB[s](); return new Promise((ok, no) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(new Error('Shranjevanje ni uspelo. Morda je zmanjkalo prostora.')); }); };
export const recs = () => run('r', 'readonly', s => s.getAll()).then(L => L.sort((a, b) => b.id - a.id)), rec = id => run('r', 'readonly', s => s.get(id)), putRec = x => run('r', 'readwrite', s => s.put(x)), killRec = id => run('r', 'readwrite', s => s.delete(id));
export const all = () => run('n', 'readonly', s => s.getAll()), get = id => run('n', 'readonly', s => s.get(id)), put = x => run('n', 'readwrite', s => s.put(x)), kill = id => run('n', 'readwrite', s => s.delete(id));
