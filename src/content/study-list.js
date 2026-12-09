/* Study list manager: add (current video or pasted link), remove, complete, select and open videos. Storage keys "list" and "selected". */
(() => {
  const FB = self.FB;
  const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];
  const watchUrl = id => `https://www.youtube.com/watch?v=${id}`;
  function parse(input) {
    const s = String(input || '').trim(); if (/^[\w-]{11}$/.test(s)) return s;
    try {
      const u = new URL(s.includes('://') ? s : 'https://' + s); let id = null;
      if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
      else if (HOSTS.includes(u.hostname)) id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1];
      return id && /^[\w-]{6,}$/.test(id) ? id : null;
    } catch { return null; }
  }
  FB.list = {
    parse, watchUrl,
    add(id, title, pending = false) { return FB.storage.update('list', l => { if (!id || l.some(v => v.id === id)) return l; l.push({ id, title: title || id, url: watchUrl(id), addedAt: Date.now(), completed: false, ...(pending ? { pendingTitle: true } : {}) }); return l; }); },
    async addFromUrl(input) {
      const id = parse(input); if (!id) return { error: 'That does not look like a YouTube video link.' };
      if ((await FB.storage.get('list')).some(v => v.id === id)) return { error: 'That video is already in your study list.' };
      let title = null; try { const r = await fetch(`/oembed?url=${encodeURIComponent(watchUrl(id))}&format=json`, { signal: AbortSignal.timeout(4000) }); if (r.ok) title = (await r.json()).title || null; } catch { /* offline or blocked: keep the id until the video is opened */ }
      await this.add(id, title, !title); return { ok: true, titled: !!title };
    },
    retitle(id, title) { return FB.storage.update('list', l => { const v = l.find(x => x.id === id); if (v && title && (v.pendingTitle || v.title === v.id)) { v.title = title; delete v.pendingTitle; } return l; }); },
    remove(id) { return FB.storage.update('list', l => l.filter(v => v.id !== id)).then(() => FB.storage.get('selected')).then(s => { if (s === id) return FB.storage.set('selected', null); }); },
    toggle(id) { return FB.storage.update('list', l => { const v = l.find(x => x.id === id); if (v) v.completed = !v.completed; return l; }); },
    select(id) { return FB.storage.set('selected', id); },
    async watch(id) { await this.select(id); location.assign(`/watch?v=${encodeURIComponent(id)}`); }
  };
})();
