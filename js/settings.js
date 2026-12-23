// Nastavitve: povezave, naprave, odstranjene pesmi
import { S, dev, setup, gone, restore, shared, absorb, flush, esc, onChange } from './store.js';
import { $, ic, hook, page, toast, sheet, shut, songsN } from './ui.js';
import { testKey, used, clock } from './gemini.js';
import { canSearch, signed, until, signIn, prepare, playlist, granted, SCOPES } from './tube.js';
import { canSync, syncDevices } from './sync.js';
import { scan, checkKeys } from './finder.js';

export const VERSION = '3.0.0';
let install = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; if (page() === 'nastavitve') draw(); });
// Ključ, ki ga že imaš v svojih drugih aplikacijah na isti strani
function other() { const g = (k, f) => { try { return f(localStorage.getItem(k)) || ''; } catch { return ''; } }, J = x => JSON.parse(x || '{}') || {}; for (const [n, v] of [['Šaha 2000', g('sah2000', x => J(x).gemKey)], ['Pesmi za mašo', g('jub-gemini', x => J(x).key)], ['Ustnega trenerja', g('ustniTrener.geminiApiKey', x => x)]]) if (v && v !== S.dev.gkey) return [n, v]; return null; }
const state = (ok, t) => `<p class="stanje ${ok === true ? 'da' : ok === false ? 'ne' : ''}"><span>${t}</span></p>`;
let msg = {}; // sporočila posameznih razdelkov

export function draw() {
  const o = other(), G = gone(), u = used(), how = canSearch(), E = $('n-body'), P = playlist();
  E.innerHTML = `
  <div class="sek" style="margin-top:12px"><h2>Gemini</h2><p class="m">Izbira pesmi, pozna izvirne tonalitete, piše akorde in posluša izvedbe.</p>${state(S.dev.gkey ? true : null, S.dev.gkey ? `Ključ je shranjen. Danes klicev: ${u.g}.` : 'Ključa še ni.')}
   <form id="n-gf" class="row" style="flex-wrap:nowrap"><input class="f" id="n-gk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${S.dev.gkey ? 'Zamenjaj ključ' : 'Prilepi ključ'}" aria-label="Gemini API ključ"><button class="b w">Shrani</button></form>
   <div class="row">${o ? `<button class="b" data-a="other">Uporabi ključ iz ${o[0]}</button>` : ''}${S.dev.gkey ? '<button class="b" data-a="test">Preveri</button><button class="b bad" data-a="delkey">Izbriši ključ</button>' : '<a class="b" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Ustvari ključ</a>'}</div><p class="m" role="status" style="margin-top:8px">${esc(msg.g || 'Ključ ostane samo na tej napravi.')}</p></div>
  <div class="sek"><h2>YouTube</h2><p class="m">Išče izvedbe, bere tvoje všečke in polni seznam za YouTube Music.</p>${state(signed() ? true : how ? true : false, signed() ? `Povezan do ${until()}.` : how === 'kljuc' && S.dev.ytok ? 'Iskanje dela s ključem. Za všečke in seznam se poveži.' : how === 'kljuc' ? 'Iskanje bo poskusilo s tvojim ključem. Za všečke in seznam se poveži.' : 'Ni povezan, zato novih izvedb ne more iskati.')}
   <div class="row"><button class="b w" data-a="yt">${signed() ? 'Podaljšaj povezavo' : 'Poveži YouTube'}</button>${P ? `<a class="b" href="${P}" target="_blank" rel="noopener">Odpri seznam</a>` : ''}</div>${msg.y ? `<p class="m" role="status" style="margin-top:8px">${esc(msg.y)}</p>` : ''}</div>
  <div class="sek"><h2>Boljše izvedbe za moje pesmi</h2><label class="m" style="font-weight:400">Aplikacija sama preveri, ko jo odpreš<select class="f" id="n-scan"><option value="1">Vsak dan</option><option value="7">Enkrat na teden</option><option value="0">Nikoli</option></select></label>
   <div class="row"><button class="b" data-a="scan">Preveri zdaj</button><span class="m grow" role="status">${esc(msg.s || S.dev.scanMsg || '')}</span></div></div>
  <div class="sek"><h2>Telefon in tablica</h2>${canSync() ? state(true, `Napravi se usklajujeta prek tvojega Google Driva. Nazadnje ${S.dev.synced ? new Date(S.dev.synced).toLocaleString('sl-SI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'še ne'}.`) + '<div class="row"><button class="b w" data-a="sync">Uskladi zdaj</button></div>' : `<p class="m">Vse svoje pesmi, izvedbe, akorde in opombe preneseš z enim kopiranjem. Ključa ni zraven.</p>`}
   <div class="row"><button class="b" data-a="copy">Kopiraj podatke</button><button class="b" data-a="paste">Prilepi podatke</button><button class="b" data-a="file">${ic('prenos')}Shrani v datoteko</button></div></div>
  <div class="sek"><button class="opt sw" role="switch" data-a="wake" aria-checked="${!!S.set.wake}"><span>Zaslon naj ostane prižgan<span class="m">Na kolesu, pri pesmi in vaji, do 20 minut brez dotika</span></span></button></div>
  ${G.length ? `<details><summary>Odstranjene pesmi (${G.length})</summary><div class="bd" style="gap:0">${G.map(s => `<div class="li"><span class="t"><span><b>${esc(s.t)}</b><span class="m">${{ s: 'ni ti všeč', k: 'ni za klavir', p: 'predobro znaš' }[s.del] || ''}</span></span></span><button class="b" data-back="${esc(s.id)}">Vrni</button></div>`).join('')}</div></details>` : ''}
  <details><summary>Napredno</summary><form class="bd" id="n-adv"><label>YouTube API ključ (če Geminijev ne velja za YouTube)<input class="f" id="n-yk" type="password" autocomplete="off" placeholder="${S.dev.ykey ? 'Ključ je shranjen' : 'Ni obvezen'}"></label><label>Gemini model<input class="f" id="n-gm" autocapitalize="off" spellcheck="false" value="${esc(S.dev.gm)}" placeholder="Izbere sam: ${esc((S.dev.models?.smart || ['gemini-3.8-flash'])[0])}"></label><div class="row" style="margin:0"><button class="b">Shrani</button></div></form></details>
  <p class="m" style="margin-top:26px">Kolo pesmi ${VERSION}. Zvok klavirja: <a href="https://sfzinstruments.github.io/pianos/salamander" target="_blank" rel="noopener">Salamander Grand Piano</a>, Alexander Holm (CC BY 3.0). Pisava: Archivo (OFL).</p>${install ? '<div class="row"><button class="b w" data-a="install">Namesti na napravo</button></div>' : ''}`;
  $('n-scan').value = S.set.scan ?? 1;
}
const put_ = (k, t) => { msg[k] = t; if (page() === 'nastavitve') { const y = $('nastavitve').scrollTop; draw(); $('nastavitve').scrollTop = y; } };
async function key(k) { put_('g', 'Preverjam …'); try { await testKey(k); dev({ gkey: k, noyt: 0, ytok: 0 }); put_('g', 'Ključ deluje.'); flush(); checkKeys().catch(() => {}); } catch (e) { if (['lim', 'busy', 'net'].includes(e.code)) { dev({ gkey: k, noyt: 0 }); put_('g', 'Ključ je shranjen, preveriti ga nisem mogel. ' + e.message); } else put_('g', e.message); } }
export async function runScan(force) {
  const days = S.set.scan ?? 1; if (!canSearch() || !navigator.onLine) { if (force) put_('s', canSearch() ? 'Ni povezave do interneta.' : 'Najprej poveži YouTube.'); return; } if (!force && (!days || Date.now() - (S.dev.scanAt || 0) < days * 864e5)) return;
  if (force) put_('s', 'Iščem …'); try { const r = await scan(5); if (!r) return; const t = `${new Date().toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' })}: pregledane pesmi ${r.seen}, novih izvedb ${r.found}.`; dev({ scanAt: Date.now(), scanMsg: t }); msg.s = ''; if (force) put_('s', t); return r.found; } catch (e) { dev({ scanAt: Date.now() - Math.max(0, days - 0.25) * 864e5, scanMsg: e.message }); if (force) put_('s', e.message); }
}
export function initSettings() {
  hook('nastavitve', { enter() { msg = {}; draw(); prepare().catch(() => {}); } }); let t = 0; onChange(() => { if (page() !== 'nastavitve' || $('n-body').contains(document.activeElement) && document.activeElement.matches('input')) return; cancelAnimationFrame(t); t = requestAnimationFrame(() => put_('', '')); });
  const E = $('n-body'); E.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'n-gf') { const k = $('n-gk').value.trim(); if (!k) return put_('g', 'Prilepi ključ v polje.'); document.activeElement.blur(); key(k); } if (e.target.id === 'n-adv') { const y = $('n-yk').value.trim(); dev({ gm: $('n-gm').value.trim(), ...(y ? { ykey: y, ytok: 0 } : {}) }); document.activeElement.blur(); toast('Shranjeno.'); draw(); } });
  E.addEventListener('change', e => { if (e.target.id === 'n-scan') setup({ scan: +e.target.value }); });
  E.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (b.dataset.back) { restore(b.dataset.back); toast('Pesem je spet v zbirki.'); draw(); E.querySelector('details').open = !!gone().length; return; }
    if (a === 'other') key(other()[1]); else if (a === 'test') key(S.dev.gkey); else if (a === 'delkey') { const k = S.dev.gkey; dev({ gkey: '' }); put_('g', 'Ključ je izbrisan s te naprave.'); toast('Ključ je izbrisan.', () => { dev({ gkey: k }); draw(); }); }
    else if (a === 'yt') { try { await signIn(); put_('y', 'Povezano.'); dev({ noyt: 0 }); if (granted(SCOPES.drive)) syncDevices().then(draw).catch(() => {}); } catch (x) { put_('y', x.message); } }
    else if (a === 'scan') { b.disabled = true; runScan(true); } else if (a === 'sync') { b.disabled = true; try { await syncDevices(); toast('Napravi sta usklajeni.'); } catch (x) { toast(x.message); } draw(); }
    else if (a === 'copy') { const j = JSON.stringify(shared()); try { await navigator.clipboard.writeText(j); toast('Kopirano. Na drugi napravi izberi Prilepi podatke.'); } catch { sheet('Kopiraj podatke', `<textarea class="f" rows="6" readonly>${esc(j)}</textarea>`); $('sheet').querySelector('textarea').select(); } }
    else if (a === 'file') { const f = new File([JSON.stringify(shared())], `kolo-pesmi-${new Date().toLocaleDateString('sv')}.json`, { type: 'application/json' }), l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 9000); }
    else if (a === 'paste') take(); else if (a === 'wake') { setup({ wake: S.set.wake ? 0 : 1 }); } else if (a === 'install') { install.prompt(); install = null; draw(); }
  });
}
function take() {
  sheet('Prilepi podatke', '<p class="m">Podatki se dodajo tvojim, nič se ne izbriše. Ob sporu velja novejše.</p><textarea class="f" id="im-t" rows="5" style="margin-top:12px" placeholder="Prilepi sem"></textarea><div class="row"><button class="b w" data-ok>Uvozi</button><label class="b" style="cursor:pointer">Izberi datoteko<input type="file" id="im-f" accept="application/json,.json" class="sr"></label></div><p class="m" id="im-s" role="status" style="margin-top:10px"></p>', { click(b) { if (b?.dataset && 'ok' in b.dataset) load($('im-t').value); }, change(t) { if (t.id === 'im-f' && t.files[0]) t.files[0].text().then(load); } });
  const load = t => { try { absorb(JSON.parse(t)); flush(); shut(); toast('Podatki so uvoženi.'); } catch { $('im-s').textContent = 'To niso pravi podatki. Kopiraj jih v celoti.'; } };
}
