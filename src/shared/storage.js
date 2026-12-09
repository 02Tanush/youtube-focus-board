/* Storage manager: the only module that touches chrome.storage. Shared by the service worker and content scripts via the FB namespace.
   Every read-modify-write ("update") is serialised twice over: in this page by a promise chain, and across ALL open YouTube tabs by a Web Lock,
   so two tabs flushing study time or saving notes at the same moment can never overwrite each other. */
(() => {
  const FB = (self.FB = self.FB || {});
  const DEFAULTS = {
    settings: { shorts: true, recs: true, comments: true, extras: true, collapsed: false },   // user preferences
    list: [],                       // [{ id, title, url, addedAt, completed, pendingTitle? }]
    selected: null,                 // id of the study-list video the user selected
    notes: {},                      // { [videoId]: [{ id, t, text, createdAt, editedAt? }] }  t = seconds into the video (or null)
    time: {},                       // { 'YYYY-MM-DD': ms actually spent watching }
    vtime: {},                      // { [videoId]: ms actually spent watching that video }
    gate: { purpose: '', until: 0 } // purpose gate: unlocked until this epoch-ms time
  };
  const dead = e => /Extension context invalidated/i.test(String(e?.message || e));
  FB.alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  FB.reportError = FB.reportError || (e => console.warn('[Focus Board]', e));
  FB.onOrphaned = FB.onOrphaned || (() => {});
  // Errors are reported once; when the extension was reloaded under an open page the page is told to shut down quietly instead of spamming errors.
  const guard = async (fn, fallback) => {
    try { return await fn(); }
    catch (e) { if (dead(e) || !FB.alive()) FB.onOrphaned(); else FB.reportError(e); return fallback; }
  };
  const withLock = fn => (typeof navigator !== 'undefined' && navigator.locks) ? navigator.locks.request('focus-board-storage', fn) : fn();
  let chain = Promise.resolve();
  FB.storage = {
    defaultOf: k => structuredClone(DEFAULTS[k]),
    get(key) { return guard(async () => { const r = await chrome.storage.local.get(key); return r[key] ?? structuredClone(DEFAULTS[key]); }, structuredClone(DEFAULTS[key])); },
    set(key, value) { return guard(() => chrome.storage.local.set({ [key]: value })); },
    update(key, fn) {
      const run = () => guard(() => withLock(async () => { const v = await this.get(key); const n = fn(v) ?? v; await chrome.storage.local.set({ [key]: n }); return n; }));
      const p = chain.then(run, run); chain = p.catch(() => {}); return p;
    },
    async getAll() { const o = {}; for (const k of Object.keys(DEFAULTS)) o[k] = await this.get(k); return o; },
    onChange(fn) { try { chrome.storage.onChanged.addListener((c, area) => { if (area === 'local') fn(c); }); } catch (e) { guard(() => { throw e; }); } },
    dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  };
})();
