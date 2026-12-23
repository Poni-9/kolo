// Zagon: najprej samo kolesi, takoj za njima vse ostalo. Ta datoteka in vse, kar uvozi, je ob objavi vstavljeno v samo stran.
import * as store from './store.js';
import * as ui from './ui.js';
import * as theory from './theory.js';
import * as wheel from './wheel.js';
import * as patterns from './patterns.js';
import * as sound from './sound.js';
import * as skills from './skills.js';
import * as home from './home.js';

globalThis.KOLO = { store, ui, theory, wheel, patterns, sound, skills, home }; // ostalo.js uporablja iste module (orodja/zlozi.mjs)
store.onFail(() => ui.toast('Shranjevanje ni uspelo. Na napravi je morda zmanjkalo prostora.'));
home.initHome().then(() => requestAnimationFrame(() => setTimeout(() => {
  import('./ostalo.js').catch(e => { console.error(e); ui.toast('Del aplikacije se ni naložil.', () => location.reload(), 'Poskusi znova'); });
})));
