// Note izvedbe, ki ti je všeč. Če jih že imaš, se odprejo, sicer pokaže najkrajšo pot do njih. Akord nad vsakim taktom in PDF naredi stran z notami.
import { song, vids, piano, esc } from './store.js';
import { $, ic, sheet, shut, toast, go } from './ui.js';
import { sheets, lookup, muse } from './sheets.js';
import { canSearch } from './tube.js';
import { scores, scoresOf, keep } from './scores.js';
import { transcribe } from './learn.js';

const pick = (s, i) => vids(s).find(v => v.i === i) || piano(s)[0] || vids(s)[0];
// Note prav te izvedbe, če so že na napravi
export const noted = (s, i) => { const v = pick(s, i); return v && scoresOf(s.id).find(n => n.vid === v.i); };
export async function papers(id, i) {
  const s = song(id); if (!s) return; const v = pick(s, i); await scores().catch(() => []); const n = noted(s, i); if (n) return transcribe(n.id);
  const other = scoresOf(s.id), can = v && canSearch(), a = (u, t, w = '', x = 'ven') => `<a class="b${w}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic(x)}${t}</a>`;
  sheet('Note', `<p class="m">${esc(s.t)}${v ? `, igra ${esc(v.c.trim() || 'YouTube')}` : ''}</p>${other.map(x => `<button class="opt" data-n="${x.id}"><span>Odpri note, ki jih že imaš<span class="m">${esc(x.by || x.t)}</span></span></button>`).join('')}
  <h3 class="pn">Najdi jih</h3><p class="m" id="pa-t" role="status">${can ? 'Gledam v opis videa …' : v ? 'Pianisti povezavo do svojih not dajo v opis videa.' : 'Pri tej pesmi še ni izbrane izvedbe.'}</p>
  <div class="row"><span id="pa-l">${v && !can ? a('https://www.youtube.com/watch?v=' + v.i, 'Opis videa', ' w') : ''}</span>${a(muse(v, s), 'MuseScore')}${a(lookup(v, s), 'Google')}${v ? '<button class="b" data-kop>Kopiraj povezavo</button>' : ''}</div>
  <h3 class="pn">Odpri jih tukaj</h3><p class="m">MIDI in MusicXML ostaneta točno takšna, kot sta. Iz zvoka klavirja jih aplikacija napiše sama, ton za tonom. Akord nad vsakim taktom in PDF dobiš pri vseh.</p>
  <div class="row"><label class="b w"><input type="file" class="sr" id="pa-f">Izberi datoteko</label><button class="b" data-rec>Zaigraj in posnemi</button></div><p class="m" style="margin-top:14px">Zvoka z YouTuba aplikacija ne sme jemati, zato iz videa samega not ne more napisati.</p>`, {
    click(b) {
      const d = b?.dataset; if (!d) return; if (d.n) { shut(); transcribe(d.n); } else if ('rec' in d) go('pesem', { id: s.id, tab: 'moje', rec: 1 });
      else if ('kop' in d) navigator.clipboard?.writeText('https://youtu.be/' + v.i).then(() => toast('Povezava do videa je kopirana.')).catch(() => toast('https://youtu.be/' + v.i));
    },
    async change(t) { if (t.id !== 'pa-f' || !t.files[0]) return; try { const id = await keep(t.files[0], { s: s.id, vid: v?.i || '', n: s.t, by: v?.c?.trim() || s.b || '' }); shut(); transcribe(id); } catch (e) { toast(e.message || 'Datoteke ni bilo mogoče odpreti.'); } },
  });
  if (!can) return; let L = [], why = ''; try { L = await sheets(v.i); why = L.length ? 'V opisu videa je povezava do not te izvedbe.' : 'V opisu videa ni povezave do not.'; } catch (e) { why = e.message; }
  const T = $('pa-t'), E = $('pa-l'); if (!T || !E) return; T.textContent = why; E.innerHTML = L.map(x => a(x.u, esc(x.h), ' w')).join('') || a('https://www.youtube.com/watch?v=' + v.i, 'Opis videa');
}
