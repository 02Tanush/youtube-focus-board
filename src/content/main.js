/* Entry point: loads saved data, wires the managers to the UI, follows YouTube's in-page navigation and keeps every tab in sync. */
(async () => {
  if (self.__fbStarted) return; self.__fbStarted = true;       // never initialise twice on one page
  const FB = self.FB; let iv = null, stopped = false;
  const onNav = () => { FB.focus.apply(FB.state.settings); if (refreshCurrent()) FB.ui.render(); };
  // The extension was reloaded/updated underneath this page: stop every loop and listener, tell the user once.
  const shutdown = () => {
    if (stopped) return; stopped = true; clearInterval(iv); FB.timer.stop(); FB.focus.stop(); FB.focus.setLocked(false);
    removeEventListener('yt-navigate-finish', onNav); removeEventListener('popstate', onNav); FB.ui.orphan();
  };
  FB.onOrphaned = shutdown;
  const currentVideo = () => {
    if (location.pathname !== '/watch') return null; const id = new URLSearchParams(location.search).get('v'); if (!id) return null;
    // YouTube fires its navigation event before it swaps the page title: only trust the title once the page shows this video
    const shown = document.querySelector('ytd-watch-flexy')?.getAttribute('video-id'); const settled = !shown || shown === id;
    const title = document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '').trim();
    return { id, title: settled && title && title !== 'YouTube' ? title : id };
  };
  FB.current = null;
  const refreshCurrent = () => {
    const c = currentVideo(); if (JSON.stringify(c) === JSON.stringify(FB.current)) return false; const changed = c?.id !== FB.current?.id; FB.current = c;
    if (changed) FB.ui.videoChanged();
    if (c) { const it = FB.state.list.find(v => v.id === c.id); if (it) { if (c.title !== c.id) FB.list.retitle(c.id, c.title); if (FB.state.selected !== c.id) FB.list.select(c.id); } }
    FB.timer.sync(); return true;
  };
  try {
    FB.state = await FB.storage.getAll();
    FB.focus.init(); FB.focus.apply(FB.state.settings); FB.gate.set(FB.state.gate);
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    FB.reportError = e => { console.warn('[Focus Board]', e); FB.ui.toast('Something went wrong saving your data. Please try again.'); };
    FB.ui.mount(); FB.timer.init(); refreshCurrent(); FB.ui.render();
  } catch (e) { FB.focus.setLocked(false); console.warn('[Focus Board] failed to start', e); return; }   // never leave YouTube hidden if the panel could not start
  FB.storage.onChange(ch => {
    if (stopped) return;
    const keys = Object.keys(ch).filter(k => k in FB.state); for (const k of keys) FB.state[k] = ch[k].newValue ?? FB.storage.defaultOf(k);
    if (ch.settings) FB.focus.apply(FB.state.settings); if (ch.gate) { FB.gate.set(FB.state.gate); FB.timer.sync(); }
    const parts = new Set(); if (ch.settings || ch.gate) parts.add('top'); if (ch.list || ch.selected) parts.add('list'); if (ch.notes) parts.add('notes');
    parts.size ? FB.ui.render([...parts]) : FB.ui.tick();    // time-only updates just refresh the clocks (never rebuilds what you are typing in)
  });
  addEventListener('yt-navigate-finish', onNav); addEventListener('popstate', onNav);   // YouTube changes pages without reloading
  iv = setInterval(() => { if (!FB.alive()) { shutdown(); return; } if (refreshCurrent()) FB.ui.render(); else FB.ui.tick(); }, 1000);
  chrome.runtime.onMessage.addListener(m => { if (m?.type === 'panel:toggle') FB.storage.update('settings', s => { s.collapsed = !s.collapsed; return s; }); });
})();
