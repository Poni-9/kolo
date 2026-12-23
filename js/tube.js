// YouTube: iskanje, podatki o posnetkih, prijava in zasebni seznam za YouTube Music
import { S, dev, song, songs, sugs, vids, piano, mine, like, add, addVids, hideVid, same, dirty, mix, put, yid } from './store.js';
import { count, reset, clock } from './gemini.js';
import CONFIG from '../data/config.js';

const CID = '245396069089-efpgiqkh8ebftm66ikd7ac7fnmiimhvn.apps.googleusercontent.com'; // javna oznaka aplikacije, ni skrivnost
export const SCOPES = { tube: 'https://www.googleapis.com/auth/youtube', drive: 'https://www.googleapis.com/auth/drive.appdata' };
const LIST = 'Kolo: nove za klavir';
export class TubeError extends Error { constructor(code, text) { super(text); this.code = code; } }
const err = (c, t) => new TubeError(c, t);

// ---------- Prijava: žeton velja približno uro in se nikamor ne shrani ----------
const auth = { tok: '', exp: 0, scope: '', lib: null };
export const signed = () => !!auth.tok && auth.exp > Date.now();
export const until = () => (signed() ? clock(auth.exp) : '');
export const granted = s => signed() && auth.scope.includes(s);
export function prepare() {
  return auth.lib ||= new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'https://accounts.google.com/gsi/client'; t.async = true; t.onload = ok; t.onerror = () => { t.remove(); no(); }; document.head.append(t); }).catch(() => { auth.lib = null; throw err('net', 'Ni povezave do Googla.'); });
}
export async function signIn() {
  if (signed()) return auth.tok;
  await prepare();
  return new Promise((ok, no) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: CID, scope: SCOPES.tube + (CONFIG.drive ? ' ' + SCOPES.drive : ''), prompt: '',
      callback: r => {
        if (!r.access_token || !String(r.scope || '').includes(SCOPES.tube)) return no(err('auth', 'Dovoljenje za YouTube ni bilo dano.'));
        auth.tok = r.access_token; auth.scope = r.scope; auth.exp = Date.now() + (r.expires_in - 90) * 1000; dev({ linked: 1 }); dirty(); ok(auth.tok);
      },
      error_callback: e => no(err('auth', e.type === 'popup_failed_to_open' ? 'Brskalnik je blokiral okno za prijavo. Dovoli pojavna okna za to stran.' : 'Prijava v Google ni bila dokončana.')),
    });
    c.requestAccessToken();
  });
}
export async function google_(url, { method = 'GET', body, type = 'application/json', raw } = {}) {
  let r;
  try { r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + auth.tok, ...(body ? { 'Content-Type': type } : {}) }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }); } catch { throw err('net', 'Ni povezave do interneta.'); }
  if (r.status === 204) return {};
  if (r.ok) return raw ? r.text() : r.json();
  const e = (await r.json().catch(() => ({}))).error || {}, why = e.errors?.[0]?.reason || '', all = why + ' ' + (e.status || '') + ' ' + JSON.stringify(e.details || '');
  if (r.status === 401) auth.tok = '';
  throw Object.assign(/quota|rateLimit/i.test(why) ? err('quota', 'Dnevna omejitev YouTuba je porabljena. Obnovi se ob ' + clock(reset()) + '.') : /accessNotConfigured|SERVICE_DISABLED/i.test(all) ? err('off', 'Ta Googlova storitev v projektu še ni vklopljena.') : r.status === 401 ? err('auth', 'Prijava je potekla. Poveži znova.') : err('http', 'YouTube napaka ' + r.status + (why ? ': ' + why : '')), { status: r.status });
}

// ---------- Javni podatki: s prijavo ali s ključem, ki ima vklopljen YouTube ----------
const API = 'https://www.googleapis.com/youtube/v3/';
// Gemini ključi nove vrste (AQ.) za YouTube nikoli ne veljajo, zato jih niti ne poskuša
const keyFor = () => (S.dev.ykey && !(S.dev.noyk > Date.now()) ? S.dev.ykey : S.dev.gkey && !S.dev.gkey.startsWith('AQ.') && !(S.dev.noyt > Date.now()) ? S.dev.gkey : '');
export async function testTube(k) {
  let r; try { r = await fetch(API + 'videos?part=id&id=UMetmC8Bcvk&key=' + encodeURIComponent(k)); } catch { return 'Ni povezave do interneta.'; }
  if (r.ok) return ''; const t = await r.text().catch(() => '');
  return /quotaExceeded|rateLimit|dailyLimit/i.test(t) ? '' : /SERVICE_DISABLED|accessNotConfigured|has not been used/i.test(t) ? 'V projektu tega ključa YouTube Data API v3 še ni vklopljen.' : /referer|REFERRER/i.test(t) ? 'Ključ ne dovoli te strani. Med dovoljene naslove dodaj ' + location.origin + '/*.' : /not supported by this API/i.test(t) ? 'To je Gemini ključ, YouTube potrebuje svojega.' : /SERVICE_BLOCKED|are blocked/i.test(t) ? 'Ključ je omejen na druge storitve. Dovoli mu YouTube Data API v3.' : r.status >= 500 ? 'YouTube se ne oglaša. Poskusi čez minuto.' : 'YouTube tega ključa ne sprejme.';
}
export const canSearch = () => (signed() ? 'prijava' : keyFor() ? 'kljuc' : '');
export async function get(path) {
  if (signed()) return google_(API + path);
  const key = keyFor(); if (!key) throw err('link', 'Za iskanje izvedb poveži YouTube.');
  let r; try { r = await fetch(API + path + '&key=' + encodeURIComponent(key)); } catch { throw err('net', 'Ni povezave do interneta.'); }
  if (r.ok) { if (!S.dev.ytok) dev({ ytok: 1 }); return r.json(); }
  const e = (await r.json().catch(() => ({}))).error || {}, all = JSON.stringify(e);
  if (/quotaExceeded|rateLimitExceeded|dailyLimit/i.test(all)) throw err('quota', 'Dnevna omejitev YouTuba je porabljena. Obnovi se ob ' + clock(reset()) + '.');
  if (r.status === 404) throw err('http', 'YouTube tega ne najde.');
  if (r.status >= 500) throw err('http', 'YouTube se ne oglaša. Poskusi čez minuto.');
  if (r.status === 400 && !/key/i.test(all)) throw err('http', 'YouTube napaka 400.');
  dev(key === S.dev.ykey ? { noyk: Date.now() + 864e5, ytok: 0 } : { noyt: Date.now() + 3 * 864e5, ytok: 0 }); dirty(); // ključ za YouTube ne velja
  throw err('link', 'Za iskanje izvedb poveži YouTube.');
}
const TXT = { '&amp;': '&', '&#39;': "'", '&quot;': '"', '&lt;': '<', '&gt;': '>' }, plain = s => String(s || '').replace(/&(amp|#39|quot|lt|gt);/g, x => TXT[x]);
const secs = d => { const m = String(d || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
export async function details(L) {
  const M = new Map(L.map(v => [v.i, v]));
  for (let a = 0; a < L.length; a += 50) {
    const j = await get('videos?part=contentDetails,statistics,status,snippet&fields=items(id,snippet(title,channelTitle,channelId,liveBroadcastContent),contentDetails(duration,regionRestriction),statistics(viewCount,likeCount),status(embeddable))&id=' + L.slice(a, a + 50).map(v => v.i).join(','));
    for (const x of j.items || []) {
      const v = M.get(x.id), z = x.contentDetails?.regionRestriction; if (!v) continue;
      Object.assign(v, { t: plain(x.snippet?.title) || v.t, c: x.snippet?.channelTitle || v.c, h: x.snippet?.channelId || v.h, d: secs(x.contentDetails?.duration), w: +x.statistics?.viewCount || 0, l: +x.statistics?.likeCount || 0,
        ok: x.status?.embeddable !== false && x.snippet?.liveBroadcastContent !== 'live' && !z?.blocked?.includes('SI') && !(z?.allowed && !z.allowed.includes('SI')) });
    }
  }
  return L.filter(v => v.ok);
}
export async function search(q, n = 25) {
  if (S.dev.noq > Date.now()) throw err('quota', 'Dnevna iskanja po YouTubu so porabljena. Obnovijo se ob ' + clock(S.dev.noq) + '.');
  count('y');
  let j; try { j = await get(`search?part=snippet&type=video&videoEmbeddable=true&maxResults=${n}&fields=items(id/videoId,snippet(title,channelTitle,channelId,liveBroadcastContent))&q=` + encodeURIComponent(q)); }
  catch (e) { if (e.code === 'quota') dev({ noq: reset() }); throw e; }
  return details((j.items || []).filter(x => x.id?.videoId && x.snippet?.liveBroadcastContent !== 'live').map(x => ({ i: x.id.videoId, t: plain(x.snippet.title), c: plain(x.snippet.channelTitle), h: x.snippet.channelId })));
}
// Posnetki kanala; najprej poskusi seznam najbolj gledanih
export async function uploads(channel, page = '') {
  const tail = channel.slice(2);
  for (const p of page ? [page.split('|')[0]] : ['UULP', 'UULF', 'UU']) {
    try { const j = await get('playlistItems?part=snippet&maxResults=50&fields=nextPageToken,items(snippet(title,resourceId/videoId,videoOwnerChannelTitle,videoOwnerChannelId))&playlistId=' + p + tail + (page ? '&pageToken=' + page.split('|')[1] : ''));
      const L = (j.items || []).map(x => ({ i: x.snippet.resourceId?.videoId, t: plain(x.snippet.title), c: x.snippet.videoOwnerChannelTitle || '', h: x.snippet.videoOwnerChannelId || channel })).filter(v => yid(v.i));
      return { L, page: j.nextPageToken ? p + '|' + j.nextPageToken : '' }; }
    catch (e) { if (page || p === 'UU' || !['http', 'off'].includes(e.code)) throw e; }
  }
}
// Brez prijave: ali posnetek obstaja in kako se imenuje
export async function info(i) {
  try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + i)); if (!r.ok) return null; const j = await r.json(); return { i, t: j.title || '', c: j.author_name || '' }; } catch { return undefined; }
}

// ---------- Uskladitev z YouTubom: všečki pridejo na kolo, seznam novih izvedb gre v YouTube Music ----------
let busy = false;
export async function sync(say, { identify, refill, queue = [] } = {}) {
  if (busy) return ''; busy = true;
  const Y = S.yt; let plus = 0, minus = 0, put_ = 0, note = '';
  try {
    say('Prijava v Google …'); await signIn(); if (!Y.since) Y.since = Date.now();
    say('Berem všečke …');
    const lib = new Map(); for (const s of [...songs(), ...sugs()]) for (const v of vids(s)) lib.set(v.i, s.id);
    const done = new Set(Y.done), mark = i => { done.add(i); Y.done = [...done].slice(-1500); dirty(true); };
    const onto = (id, i) => { if (!song(id)?.on) plus++; like(id, i); mark(i); }, other = [];
    for (const x of (await google_(API + 'playlistItems?part=snippet&maxResults=50&playlistId=LL')).items || []) {
      const i = x.snippet.resourceId?.videoId; if (!i || done.has(i)) continue;
      if (lib.has(i)) onto(lib.get(i), i); else if (Date.parse(x.snippet.publishedAt) > Y.since - 6e4) other.push({ i, t: x.snippet.title, c: x.snippet.videoOwnerChannelTitle || '' }); else mark(i);
    }
    if (other.length) try {
      say('Prepoznavam nove všečke …'); const R = await identify(other);
      for (const x of R) { const h = same(x.t, x.b), id = h ? h.id : add({ t: x.t, b: x.b, c: x.c, k: x.k, ks: x.ks, ...(x.e ? { e: x.e } : {}) }, 0); addVids(id, [x.v]); onto(id, x.v.i); }
      for (const o of other) mark(o.i);
    } catch (e) { note = ' Novih všečkov še nisem prepoznal: ' + e.message; }
    for (const x of (await google_(API + 'videos?part=id&myRating=dislike&maxResults=50')).items || []) { const id = lib.get(x.id); if (!id || done.has(x.id)) continue; mark(x.id); if (song(id) && !song(id).del) { hideVid(id, x.id, true); minus++; } }
    say('Pripravljam seznam …');
    if (Y.pl && !(await google_(API + 'playlists?part=id&id=' + Y.pl)).items?.length) Y.pl = '';
    for (let p = ''; !Y.pl;) { const r = await google_(API + 'playlists?part=snippet&mine=true&maxResults=50' + (p ? '&pageToken=' + p : '')); Y.pl = (r.items || []).find(x => x.snippet?.title === LIST)?.id || ''; p = r.nextPageToken; if (!p) break; }
    if (!Y.pl) Y.pl = (await google_(API + 'playlists?part=snippet,status', { method: 'POST', body: { snippet: { title: LIST, description: 'Seznam polni aplikacija Kolo pesmi.' }, status: { privacyStatus: 'private' } } })).id;
    dirty(true);
    const items = []; for (let p = ''; ;) { const r = await google_(API + 'playlistItems?part=snippet&maxResults=50&playlistId=' + Y.pl + (p ? '&pageToken=' + p : '')); items.push(...(r.items || [])); p = r.nextPageToken; if (!p || items.length > 149) break; }
    const inside = new Set(); let del = 0;
    for (const x of items) { const i = x.snippet.resourceId.videoId, s = song(lib.get(i)); if (lib.has(i) && !queue.includes(i) && (!s || s.on || s.del || s.hid?.includes(i)) && del < 20) { await google_(API + 'playlistItems?id=' + encodeURIComponent(x.id), { method: 'DELETE' }); del++; } else inside.add(i); }
    // Najprej vrsta iz Poslušaj, po vrsti na vrh seznama
    const insert = (i, position) => google_(API + 'playlistItems?part=snippet', { method: 'POST', body: { snippet: { playlistId: Y.pl, resourceId: { kind: 'youtube#video', videoId: i }, ...(position == null ? {} : { position }) } } });
    for (const i of queue) {
      if (inside.has(i) || put_ >= 20) continue; say(`Pošiljam vrsto: ${put_ + 1} …`);
      try { await insert(i, put_).catch(e => { if (['quota', 'auth', 'net'].includes(e.code)) throw e; return insert(i); }); inside.add(i); put_++; } catch (e) { if (['quota', 'auth', 'net'].includes(e.code)) throw e; }
    }
    if (inside.size < 30) {
      if (refill) { say('Iščem nove izvedbe …'); try { await refill(); } catch {} }
      const pool = [...mix(sugs().filter(s => !s.h)), ...mix(songs().filter(s => !s.on))].filter(s => !piano(s).some(v => inside.has(v.i))).map(s => piano(s)[0]).filter(Boolean);
      for (const v of pool) {
        if (inside.size >= 30 || put_ >= 25) break; say(`Dodajam na seznam: ${put_ + 1} …`);
        try { await insert(v.i); inside.add(v.i); put_++; } catch (e) { if (['quota', 'auth', 'net'].includes(e.code)) throw e; }
      }
    }
    Y.last = `Usklajeno ${new Date().toLocaleString('sl-SI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}. Novih na kolesu: ${plus}, odstranjenih izvedb: ${minus}, dodanih na seznam: ${put_}.${note}`;
  } catch (e) { Y.last = e.message + (plus ? ` Na kolo je prišlo: ${plus}.` : ''); }
  busy = false; dirty(); say(Y.last); return Y.last;
}
export const playlist = () => (S.yt.pl ? 'https://music.youtube.com/playlist?list=' + S.yt.pl : '');
