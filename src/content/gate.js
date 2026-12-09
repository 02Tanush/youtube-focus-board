/* Purpose gate: YouTube stays locked until the user types a meaningful reason; that unlocks it for 60 minutes (shared across tabs). */
(() => {
  const FB = self.FB; const SESSION_MS = 60 * 60 * 1000; let state = { purpose: '', until: 0 };
  const JUNK = new Set(['idk', 'none', 'nothing', 'asdf', 'asd', 'test', 'abc', 'xyz', 'aaa', 'qwerty', 'na', 'n/a', 'no', 'x', 'bored', 'fun', 'youtube', 'yt', 'browsing']);
  const tellWorker = () => { try { chrome.runtime.sendMessage({ type: 'gate:changed' }).catch(() => {}); } catch { /* extension reloaded: the page is shutting down anyway */ } };
  FB.gate = {
    SESSION_MS,
    validate(p) {
      p = String(p || '').trim(); const core = p.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (core.length < 3) return 'Please describe what you are here to study (at least 3 letters or numbers).';
      if (new Set(core).size < 2 || JUNK.has(p.toLowerCase()) || JUNK.has(core)) return 'Please give a real purpose, such as the subject or topic you are studying.';
      return '';
    },
    set(g) { state = g; FB.focus?.setLocked(!this.isOpen()); }, get() { return state; },
    isOpen() { return state.until > Date.now(); },
    remainingMs() { return Math.max(0, state.until - Date.now()); },
    async start(purpose) { await FB.storage.set('gate', { purpose: purpose.trim(), until: Date.now() + SESSION_MS }); tellWorker(); },
    async end() { await FB.storage.set('gate', { purpose: '', until: 0 }); tellWorker(); }
  };
})();
