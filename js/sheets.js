// Note, ki jih je pianist objavil sam: povezave iz opisa posnetka. Zvoka z YouTuba aplikacija ne jemlje.
import { get } from './tube.js';

const NOTE = /sheet|score|partitur|noten|transcription|transkrip|\bpdf\b|ноты|악보|楽譜|谱/i, MAYBE = /\b(notes?|note|midi|tabs?)\b/i, SHOP = /musicnotes|sheetmusic|mymusicsheet|mymusic5|musescore|arrangeme|scoreexchange|gumroad|ko-fi|payhip|patreon|sellfy|jellynote|noviscore|8notes/i, NOT = /youtu\.?be|spotify|apple\.com|instagram|facebook|tiktok|twitter|^x\.com|discord|twitch|amazon|paypal|soundcloud|linktr/i, memo = new Map();
// Vrstica nad povezavo pogosto pove, kaj je za njo
export function links(text) {
  const out = new Map(); let head = '';
  for (const line of String(text).split('\n')) {
    const U = line.match(/https?:\/\/[^\s)\]>"']+/g), label = line.replace(/https?:\/\/\S+/g, ' ').replace(/[^\p{L}\p{N} &'’.,-]/gu, ' ').replace(/\s+/g, ' ').trim(); if (!U) { head = label; continue; }
    for (const raw of U) { const u = raw.replace(/[.,;:!]+$/, ''); let h; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch { continue; } const t = label || head, w = (NOTE.test(t) ? 3 : MAYBE.test(t) ? 1 : 0) + (SHOP.test(h) ? 2 : 0) + (NOTE.test(u) ? 1 : 0) - (NOT.test(h) ? 4 : 0); if (w > 1 && !out.has(u)) out.set(u, { u, h, w }); }
    head = '';
  }
  return [...out.values()].sort((a, b) => b.w - a.w).slice(0, 3);
}
export async function sheets(i) { if (!memo.has(i)) { const j = await get('videos?part=snippet&fields=items(snippet(description))&id=' + i); memo.set(i, links(j.items?.[0]?.snippet?.description)); } return memo.get(i); }
export const muse = (v, s) => 'https://musescore.com/sheetmusic?text=' + encodeURIComponent(`${s.t} ${v?.c?.trim() || s.b}`.trim());
export const lookup = (v, s) => 'https://www.google.com/search?q=' + encodeURIComponent(`${s.t} ${v?.c || s.b} piano sheet music`);
