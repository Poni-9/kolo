// Zagon
import { S, dev, onFail, onChange, mine, songs, sugs, dirty } from './store.js';
import { $, go, home, page, toast } from './ui.js';
import { initHome } from './home.js';
import { initSong } from './songpage.js';
import { initList } from './list.js';
import { initAdd } from './addpage.js';
import { initRadio } from './radio.js';
import { initPractice } from './practice.js';
import { initSettings, runScan, VERSION } from './settings.js';
import { initSync } from './sync.js';
import { checkKeys, news, tidyUp, moreSongs, ready } from './finder.js';
import { canSearch } from './tube.js';
import { used } from './gemini.js';

onFail(() => toast('Shranjevanje ni uspelo. Na napravi je morda zmanjkalo prostora.'));
initHome(); initSong(); initList(); initAdd(); initRadio(); initPractice(); initSettings(); initSync();
for (const b of document.querySelectorAll('#nav [data-go]')) if (b.dataset.go === 'kolo') b.setAttribute('aria-current', 'page');
const dot = () => $('nav').querySelector('[data-go=poslusaj]').classList.toggle('nov', news().length > 0); dot(); onChange(dot);

// Bližnjice z ikone in deljenje iz YouTuba (Deli, Kolo pesmi)
{ const q = new URLSearchParams(location.search), t = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' '), p = q.get('odpri'), keep = q.has('preizkus') ? '?preizkus' : '';
  if (t || p) history.replaceState(null, '', location.pathname + keep); if (t) go('dodaj', { text: (t.match(/https?:\/\/\S+/) || [t])[0], run: true }); else if (['poslusaj', 'dodaj', 'pesmi', 'vaja', 'nastavitve'].includes(p)) go(p); }

// Delo v ozadju: varčno, nikoli med vrtenjem, in samo, ko je kaj narediti
let busy = false;
async function auto() {
  if (busy || document.hidden || !navigator.onLine) return; busy = true;
  try {
    if (S.dev.gkey && [...mine(), ...songs()].some(s => !s.kc && (s.k < 0 || s.ks === 'z')) && !(S.dev.keysAt > Date.now() - 432e5)) { dev({ keysAt: Date.now() }); for (let i = 0; i < 3; i++) if (!(await checkKeys(55).catch(() => 0))) break; }
    await runScan();
    if (S.dev.gkey && canSearch() && used().g < 12 && sugs().filter(s => !s.h && !s.nov).length < 6 && !(S.dev.sugAt > Date.now() - 432e5)) { dev({ sugAt: Date.now() }); const I = await moreSongs('zame', '', 20).catch(() => []); for (const id of I.slice(0, 5)) await ready(id).catch(() => {}); }
    tidyUp();
  } finally { busy = false; }
}
setTimeout(auto, 6000); setInterval(auto, 18e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(auto, 3000); });

// Nova različica se pripravi v ozadju in zamenja, ko aplikacije ne uporabljaš
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
  const W = navigator.serviceWorker, had = !!W.controller; let idle = true, done = false;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { idle = false; }, { once: true, passive: true });
  W.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const swap = () => r.waiting && had && (idle || document.hidden) && r.waiting.postMessage('zamenjaj'); swap();
    r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => n.state === 'installed' && setTimeout(swap, 50)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) swap(); else r.update().catch(() => {}); });
  }).catch(() => {});
  W.addEventListener('message', e => { if (e.data?.razlicica && e.data.razlicica !== VERSION && !done) { done = true; location.reload(); } });
  W.addEventListener('controllerchange', () => had && W.controller?.postMessage('razlicica'));
}
document.documentElement.dataset.ok = 1;
