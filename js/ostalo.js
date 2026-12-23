// Vse, kar ni kolo: strani, delo v ozadju in posodobitve. Naloži se takoj po tem, ko sta kolesi na zaslonu.
import PERF from '../data/izvedbe.js';
import CHARTS from '../data/akordi.js';
import { S, dev, attach, onChange, mine, songs, sugs } from './store.js';
import { $, go, replay } from './ui.js';
import { initSong } from './songpage.js';
import { initList } from './list.js';
import { initAdd } from './addpage.js';
import { initRadio } from './radio.js';
import { initPractice } from './practice.js';
import { initSettings, runScan, VERSION } from './settings.js';
import { initSync } from './sync.js';
import { initLearn } from './learn.js';
import { checkKeys, news, tidyUp, moreSongs, ready } from './finder.js';
import { canSearch } from './tube.js';
import { used } from './gemini.js';
import * as finder from './finder.js';
import * as tube from './tube.js';
import * as brain from './brain.js';
import * as gemini from './gemini.js';
import * as rank from './rank.js';
import * as radio from './radio.js';
import * as player from './player.js';
import * as songpage from './songpage.js';
import * as settings from './settings.js';
import * as sync from './sync.js';
import * as ear from './ear.js';
import * as band from './band.js';
import * as chords from './chords.js';
import * as practice from './practice.js';
import * as recorder from './recorder.js';
import * as list from './list.js';
import * as addpage from './addpage.js';
import * as voice from './voice.js';
import * as hearing from './hearing.js';
import * as right from './right.js';
import * as trainer from './trainer.js';
import * as today from './today.js';
import * as ladder from './ladder.js';
import * as drill from './drill.js';
import * as measure from './measure.js';
import * as sets from './sets.js';
import * as coach from './coach.js';
import * as material from './material.js';
import * as lesson from './lesson.js';
import * as learn from './learn.js';
import * as listen from './listen.js';
import * as fall from './fall.js';
import * as fingers from './fingers.js';
import * as scores from './scores.js';
import * as watch from './watch.js';

Object.assign(globalThis.KOLO, { finder, tube, brain, gemini, rank, radio, player, songpage, settings, sync, ear, band, chords, practice, recorder, list, addpage, voice, hearing, right, trainer, today, ladder, drill, measure, sets, coach, material, lesson, learn, listen, fall, fingers, scores, watch }); // za preizkuse
attach(PERF, CHARTS);
initSong(); initList(); initAdd(); initRadio(); initPractice(); initSettings(); initSync(); initLearn();
replay(); // stran, ki si jo odprl, še preden je bila pripravljena
const dot = () => $('nav').querySelector('[data-go=poslusaj]').classList.toggle('nov', news().length > 0); dot(); onChange(dot);

// Bližnjice z ikone in deljenje iz YouTuba (Deli, Kolo pesmi)
{ const q = new URLSearchParams(location.search), t = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' '), p = q.get('odpri'), l = q.get('uci'), keep = q.has('preizkus') ? '?preizkus' : '';
  if (t || p || l) history.replaceState(null, '', location.pathname + keep); if (l) go('uci', { n: l }); else if (t) go('dodaj', { text: (t.match(/https?:\/\/\S+/) || [t])[0], run: true }); else if (['poslusaj', 'dodaj', 'pesmi', 'vaja', 'uci', 'nastavitve'].includes(p)) go(p); }

// Z note.html se vrneš naravnost v vadnico tega posnetka, brez nove strani v zgodovini. Naročilo gre prek shrambe naprave:
// stran z notami je ločena (več jeder), zato to, kar zapiše v shrambo zavihka, sem ne pride
{ const f = () => { let t = 0, n = ''; try { [t, n] = (localStorage.getItem('kolo-uci') || '').split('|'); if (n) localStorage.removeItem('kolo-uci'); } catch {} if (n && Math.abs(Date.now() - t) < 2e4) go('uci', { n }); }; f(); addEventListener('pageshow', e => { if (e.persisted) for (const d of [0, 80, 400, 1200]) setTimeout(f, d); }); }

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
document.documentElement.dataset.razlicica = VERSION; document.documentElement.dataset.ok = 1;
