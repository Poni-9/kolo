// YouTube predvajalnik: skok, zanka med dvema točkama, hitrost, izsek
let api = null;
export function loadApi() {
  return api ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok();
    const t = document.createElement('script'), late = setTimeout(() => fail(), 20000), fail = () => { clearTimeout(late); t.remove(); api = null; no(new Error('Ni povezave do YouTuba.')); };
    const old = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { clearTimeout(late); old?.(); ok(); };
    t.src = 'https://www.youtube.com/iframe_api'; t.onerror = fail; document.head.append(t);
  });
}
export class Tube {
  constructor(host, on = {}) { this.host = host; this.on = on; this.p = null; this.ready = false; this.id = ''; this.a = this.b = null; this.speed = 1; this.state = -1; }
  // clip: {od: delež dolžine, s: sekund} predvaja samo izsek
  async play(id, { start = 0, clip = null, loop = null, speed = 1 } = {}) {
    document.dispatchEvent(new CustomEvent('tiho', { detail: this }));
    Object.assign(this, { id, clip, from: null, a: loop?.[0] ?? null, b: loop?.[1] ?? null, speed, started: false, state: -1 }); const run = (this.run = {});
    try { await loadApi(); } catch (e) { if (this.run === run) this.on.fail?.(e.message); return; }
    if (this.run !== run) return;
    const at = this.a ?? start;
    if (this.p && this.ready) { this.p.loadVideoById({ videoId: id, startSeconds: at }); this.watch(); return; }
    if (this.p) { this.queued = [id, at]; return; } // predvajalnik se še odpira
    this.host.innerHTML = '<div></div>'; this.queued = null;
    this.p = new YT.Player(this.host.firstChild, { width: '100%', height: '100%', videoId: id, playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(at), origin: location.origin }, events: {
      onReady: () => { this.ready = true; if (this.dead) return; if (this.queued) { const [i, s] = this.queued; this.queued = null; this.p.loadVideoById({ videoId: i, startSeconds: s }); } else this.p.playVideo(); this.watch(); },
      onStateChange: e => { this.state = e.data; if (e.data === 1) { if (!this.started) { this.started = true; if (this.speed !== 1) this.p.setPlaybackRate(this.speed); if (this.clip && this.from == null) { const d = this.p.getDuration() || 0, L = this.clip.s; this.from = d > L + 20 ? Math.min(d * this.clip.at, d - L - 5) : 0; if (this.from > 3) this.p.seekTo(this.from, true); } this.on.start?.(); } } if (e.data === 0) { if (this.a != null) this.seek(this.a); else this.on.end?.(); } this.on.state?.(e.data); },
      onError: e => this.on.error?.(e.data),
    } });
  }
  watch() {
    clearInterval(this.t); this.t = setInterval(() => {
      if (this.state !== 1) return; const x = this.time();
      if (this.b != null && this.a != null && x >= this.b) this.seek(this.a);
      if (this.clip && this.from != null) { const k = (x - this.from) / this.clip.s; this.on.clip?.(Math.max(0, Math.min(1, k))); if (k >= 1) { this.from = null; this.clip = null; this.on.end?.(); } }
      this.on.tick?.(x);
    }, 200);
  }
  time() { try { return this.p?.getCurrentTime?.() || 0; } catch { return 0; } }
  length() { try { return this.p?.getDuration?.() || 0; } catch { return 0; } }
  seek(s) { if (this.ready) this.p.seekTo(Math.max(0, s), true); }
  skip(d) { this.seek(this.time() + d); }
  rate(r) { this.speed = r; if (this.ready) this.p.setPlaybackRate(r); }
  loop(a, b) { this.a = a; this.b = b; if (a != null && b != null) this.seek(a); }
  whole() { this.clip = null; this.from = null; this.on.clip?.(0); }
  pause() { this.run = null; if (this.ready) this.p.pauseVideo(); }
  resume() { this.run = {}; if (this.ready) this.p.playVideo(); }
  get playing() { return this.ready && !!this.run && (this.state === 1 || this.state === 3 || (this.state < 0 && this.time() > 0.3)); } // med oglasom stanje še ni 1, čas pa že teče
  // Vsakič nov element: menjava naslova v istem okvirju bi dodala korak v zgodovino
  close() { this.run = null; clearInterval(this.t); if (this.p) { try { this.p.destroy?.(); } catch {} } this.p = null; this.ready = false; this.state = -1; this.id = ''; this.host.innerHTML = ''; }
}
