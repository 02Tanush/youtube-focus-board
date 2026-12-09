/* Timer manager. Counts only while: a video is playing (not an advert), the tab is visible, you are on a watch page and the purpose gate is open.
   Time comes from Date.now() deltas, flushed to storage every 5 s and whenever counting stops. Intervals that cross midnight are split
   between the two days, and each flush also credits the video being watched. One loop only; stop() ends it and removes every listener. */
(() => {
  const FB = self.FB; let video = null, since = null, startVid = null, tabMs = 0, loop = null; const bound = [];
  const curId = () => FB.current?.id || null;
  const active = () => !!video && FB.notes.ready() && !video.paused && !video.ended && video.readyState >= 3 && document.visibilityState === 'visible' && FB.gate.isOpen();
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function split(from, to) { const out = []; let a = from; while (a < to) { const nm = new Date(a); nm.setHours(24, 0, 0, 0); const b = Math.min(to, nm.getTime()); out.push({ day: FB.storage.dayKey(new Date(a)), ms: b - a }); a = b; } return out; }
  async function commit(stop) {
    if (since === null) return; const now = Date.now(), from = since, vid = startVid; tabMs += now - from; since = stop ? null : now; if (!stop) startVid = curId(); // state changes before any await: no double counting
    const chunks = split(from, now).filter(c => c.ms > 0); if (!chunks.length) return;
    await FB.storage.update('time', t => { for (const c of chunks) t[c.day] = (t[c.day] || 0) + c.ms; return t; });
    if (vid) await FB.storage.update('vtime', t => { t[vid] = (t[vid] || 0) + (now - from); return t; });
  }
  function sync() {
    if (since !== null && startVid !== curId()) commit(true);          // the video changed while counting
    if (active()) { if (since === null) { since = Date.now(); startVid = curId(); } } else commit(true);
  }
  const unbind = () => { bound.splice(0).forEach(([el, ev]) => el.removeEventListener(ev, sync)); };
  function bind() {
    const v = FB.notes.video(); if (v === video) return;
    commit(true); unbind(); video = v; if (!v) return;
    ['playing', 'pause', 'ended', 'waiting', 'emptied', 'seeking'].forEach(e => { v.addEventListener(e, sync); bound.push([v, e]); }); sync();
  }
  const onHide = () => commit(true);
  FB.timer = {
    split,
    init() {
      if (loop) return;                                                 // never run two timer loops
      document.addEventListener('visibilitychange', sync); addEventListener('pagehide', onHide);
      loop = setInterval(() => { bind(); sync(); if (since !== null && Date.now() - since >= 5000) commit(false); }, 1000);
    },
    stop() { clearInterval(loop); loop = null; unbind(); document.removeEventListener('visibilitychange', sync); removeEventListener('pagehide', onHide); },
    todayMs() { return (FB.state.time[FB.storage.dayKey()] || 0) + (since !== null ? Date.now() - Math.max(since, startOfToday()) : 0); },
    videoMs(id) { return (FB.state.vtime[id] || 0) + (since !== null && startVid === id ? Date.now() - since : 0); },
    tabMs() { return tabMs + (since !== null ? Date.now() - since : 0); },
    sync
  };
})();
