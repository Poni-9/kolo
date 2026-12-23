// Pripravi aplikacijo za objavo.
//   stran.html + app.css + jedro (kolesi)  ->  index.html      ena sama datoteka, zato se kolesi odpreta takoj
//   vse ostale strani in izvedbe           ->  app/ostalo.js   naloži se takoj za kolesoma
//   note/stran.html + note/*.js            ->  note.html, app/note.js, app/note-delavec.js   posebna stran za note
// Uporaba: povečaj VERSION v js/settings.js, nato  cd orodja && npm install && npm run zlozi
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const { build } = createRequire(process.env.ESBUILD ? process.env.ESBUILD + '/' : import.meta.url)('esbuild');
const root = path.resolve(import.meta.dirname, '..'), at = f => path.join(root, f), read = f => fs.readFileSync(at(f), 'utf8'), write = (f, s) => fs.writeFileSync(at(f), s);
const V = read('js/settings.js').match(/VERSION = '([\d.]+)'/)[1], common = { absWorkingDir: root, bundle: true, minify: true, charset: 'utf8', target: 'es2022', write: false, logLevel: 'warning' };
const CORE = Object.keys(Object.fromEntries([...read('js/app.js').matchAll(/import \* as (\w+) from/g)].map(m => [m[1], 1])));

// Jedro: moduli za kolesi. Pokažejo se tudi ostalemu delu, da imata oba iste podatke.
const core = (await build({ ...common, entryPoints: ['js/app.js'], format: 'esm', external: ['./ostalo.js'] })).outputFiles[0].text.replace(/(["'])\.\/ostalo\.js\1/g, `"./app/ostalo.js?v=${V}"`).trim();
const rest = (await build({ ...common, entryPoints: ['js/ostalo.js'], format: 'esm', plugins: [{ name: 'jedro', setup(b) {
  b.onResolve({ filter: new RegExp(`^\\./(${CORE.join('|')})\\.js$`) }, a => ({ path: a.path.slice(2, -3), namespace: 'jedro' }));
  b.onLoad({ filter: /.*/, namespace: 'jedro' }, a => ({ contents: `module.exports = globalThis.KOLO.${a.path}`, loader: 'js' }));
} }] })).outputFiles[0].text;
const css = (await build({ ...common, entryPoints: ['app.css'], external: ['font/*'] })).outputFiles[0].text.trim();
if (/import[\s{*]/.test(core.replace(/import\("\.\/app\/ostalo\.js[^)]*\)/, ''))) throw new Error('Jedro ima nepričakovan uvoz.');

fs.rmSync(at('app'), { recursive: true, force: true }); fs.mkdirSync(at('app'));
write('app/ostalo.js', `/* Kolo pesmi ${V}, zloženo iz mape js */\n${rest}`);
const js = `/* Kolo pesmi ${V}, zloženo iz mape js */\n${core.replace(/<\/script/gi, '<\\/script')}\n`, hash = s => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
const put = (html, a, b) => { if (html.split(a).length !== 2) throw new Error('V stran.html ne najdem: ' + a); return html.replace(a, () => b); };
let html = read('stran.html');
html = put(html, '<link rel="stylesheet" href="app.css">', ['narrow', 'wide'].map(f => `<link rel="preload" as="font" type="font/woff2" href="font/${f}.woff2" crossorigin>`).join('') + `\n<style>${css}</style>`);
html = put(html, '<script type="module" src="js/app.js"></script>', `<script type="module">${js}</script>`);
html = put(html, "script-src 'self'", `script-src 'self' ${hash(js)}`);
write('index.html', html.replace('<!DOCTYPE html>', `<!DOCTYPE html>\n<!-- Kolo pesmi ${V}. Zloženo iz stran.html, app.css in js; urejaj tam. -->`));
// Note iz posnetka: svoja stran in delavec, da glavna aplikacija ostane lahka
const page = async f => (await build({ ...common, entryPoints: [f], format: 'esm', define: { VERSION: JSON.stringify(V) } })).outputFiles[0].text;
write('app/note.js', `/* Kolo pesmi ${V}, note */\n${await page('note/stran.js')}`); write('app/poslusa.js', `/* Kolo pesmi ${V}, posluh za vadnico */\n${await page('note/poslusa.js')}`); write('app/uho.js', await page('note/uho.js')); write('app/note-delavec.js', `/* Kolo pesmi ${V}, delavec za note */\n${await page('note/delavec.js')}`);
const slog = (await build({ ...common, entryPoints: ['note/slog.css'], external: ['../font/*', 'font/*'] })).outputFiles[0].text.trim(); let nh = read('note/stran.html'); nh = put(nh, '<link rel="stylesheet" href="slog.css">', `<style>${slog}</style>`); nh = put(nh, '<script type="module" src="stran.js"></script>', `<script type="module" src="app/note.js?v=${V}"></script>`);
write('note.html', nh.replace('<!DOCTYPE html>', `<!DOCTYPE html>\n<!-- Kolo pesmi ${V}. Zloženo iz mape note; urejaj tam. -->`));
write('sw.js', read('sw.js').replace(/const V = '[\d.]+'/, `const V = '${V}'`));
for (const f of ['index.html', 'app/ostalo.js', 'note.html', 'app/note.js', 'app/note-delavec.js', 'app/poslusa.js']) { const b = fs.readFileSync(at(f)); console.log(f.padEnd(14), String(b.length).padStart(7), 'gzip', String(zlib.gzipSync(b).length).padStart(6)); }
console.log('različica', V);
