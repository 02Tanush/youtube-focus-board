/* Notes manager: notes belong to one video and carry the playback time (seconds) at which they were written. */
(() => {
  const FB = self.FB;
  const video = () => document.querySelector('video.html5-main-video') || document.querySelector('video');
  // The player is only trustworthy when it exists, is not showing an advert, and belongs to the video in the address bar
  // (YouTube fires its navigation event slightly before it swaps the player and title).
  const ready = () => {
    const v = video(); if (!v || !FB.current) return false;
    if (document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting')) return false;
    const vid = document.querySelector('ytd-watch-flexy')?.getAttribute('video-id'); return !vid || vid === FB.current.id;
  };
  FB.notes = {
    ready, video,
    fmt(t) { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`; },
    now() { const v = video(); return v && ready() && Number.isFinite(v.currentTime) ? Math.floor(v.currentTime) : null; },
    seek(t) { const v = video(); if (!v || !ready() || !Number.isFinite(t)) return false; v.currentTime = t; return true; },
    add(videoId, text, t) { text = text.trim(); if (!videoId || !text) return Promise.resolve(); return FB.storage.update('notes', n => { (n[videoId] ||= []).push({ id: crypto.randomUUID(), t: Number.isFinite(t) ? t : null, text, createdAt: Date.now() }); return n; }); },
    edit(videoId, id, text) { text = text.trim(); if (!text) return Promise.resolve(false); return FB.storage.update('notes', n => { const x = (n[videoId] || []).find(y => y.id === id); if (x) { x.text = text; x.editedAt = Date.now(); } return n; }); },
    remove(videoId, id) { return FB.storage.update('notes', n => { n[videoId] = (n[videoId] || []).filter(x => x.id !== id); if (!n[videoId].length) delete n[videoId]; return n; }); },
    forVideo(all, videoId) { return [...(all[videoId] || [])].sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity) || a.createdAt - b.createdAt); }
  };
})();
