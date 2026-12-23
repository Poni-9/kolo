// Telefon in tablica: ena datoteka v skritem prostoru aplikacije na tvojem Google Drivu
import { S, dev, absorb, shared, onChange } from './store.js';
import { google_, granted, signed, SCOPES } from './tube.js';

const NAME = 'kolo-pesmi.json', D = 'https://www.googleapis.com/drive/v3/files', U = 'https://www.googleapis.com/upload/drive/v3/files';
let busy = false, timer = 0, sent = '';
export const canSync = () => granted(SCOPES.drive) && !(S.dev.nodrive > Date.now());
export async function syncDevices() {
  if (busy || !canSync()) return false; busy = true;
  try {
    const f = (await google_(`${D}?spaces=appDataFolder&fields=files(id)&orderBy=modifiedTime desc&q=${encodeURIComponent(`name='${NAME}'`)}`)).files?.[0];
    if (f) { const j = await google_(`${D}/${f.id}?alt=media`); if (j?.kolo === 2) absorb(j); }
    const body = JSON.stringify(shared());
    if (body !== sent) {
      if (f) await google_(`${U}/${f.id}?uploadType=media`, { method: 'PATCH', body });
      else { const b = 'kolo' + Date.now(); await google_(`${U}?uploadType=multipart`, { method: 'POST', type: 'multipart/related; boundary=' + b, body: `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ name: NAME, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--` }); }
      sent = body;
    }
    dev({ synced: Date.now(), nodrive: 0 }); return true;
  } catch (e) { if (e.code === 'off') { dev({ nodrive: Date.now() + 864e5 }); return false; } throw e; } finally { busy = false; }
}
export function initSync() { onChange(() => { if (!signed() || !canSync()) return; clearTimeout(timer); timer = setTimeout(() => syncDevices().catch(() => {}), 15000); }); }
