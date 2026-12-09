/* UI components: builds the Focus Board panel and the purpose-gate overlay in a shadow DOM and renders them from FB.state. */
(() => {
  const FB = self.FB; let root, $, lastGate = null, stampT = null, editing = null, toastTimer = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDur = ms => { const m = Math.floor(ms / 60000); return m < 1 ? `${Math.floor(ms / 1000)} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
  const mmss = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const I = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
  const ICON = { play: I('<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>'), chevron: I('<path d="M6 15l6-6 6 6"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'), check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    edit: I('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') };
  const TOGGLES = [['shorts', 'Shorts'], ['recs', 'Recommendations'], ['comments', 'Comments'], ['extras', 'Other clutter']];
  const setSetting = (k, v) => FB.storage.update('settings', s => { s[k] = v; return s; });

  FB.ui = {
    toast(msg, ms = 4500) { if (!root) return; const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(() => (t.hidden = true), ms); },
    videoChanged() { stampT = null; editing = null; },     // a half-typed note or an open edit must not follow you to another video
    mount() {
      const host = document.createElement('div'); host.id = 'fb-host'; root = host.attachShadow({ mode: 'open' }); $ = id => root.getElementById(id);
      root.innerHTML = `<style>${FB.styles}</style>
      <button class="fab" id="fab" hidden>${ICON.play} Focus Board</button>
      <aside class="panel" id="panel" aria-label="YouTube Focus Board">
        <header><div class="logo" aria-hidden="true">${ICON.play}</div><div class="ttl"><h2>Focus Board</h2><span class="sub" id="badge"></span></div><button class="ib" id="collapse" aria-label="Collapse the Focus Board" title="Collapse">${ICON.chevron}</button></header>
        <div class="body">
          <section aria-labelledby="h-focus"><div class="head"><h3 id="h-focus">Focus mode</h3><span class="muted">Hide on YouTube</span></div>
            <div class="toggles">${TOGGLES.map(([k, l]) => `<label class="sw"><input type="checkbox" data-k="${k}"><span class="track"></span><span class="lbl">${l}</span></label>`).join('')}</div></section>
          <section aria-labelledby="h-why"><div class="head"><h3 id="h-why">Why are you here?</h3></div><div id="purpose"></div></section>
          <section aria-labelledby="h-list"><div class="head"><h3 id="h-list">Study list</h3><button id="add-current">${ICON.plus} Add this video</button></div>
            <div class="add"><input type="text" id="url-in" placeholder="Paste a YouTube link" aria-label="YouTube video link"><button id="url-add">Add</button></div><div class="err" id="list-err" role="alert"></div><ul id="list"></ul></section>
          <section aria-labelledby="h-notes"><div class="head"><h3 id="h-notes">Notes</h3><span class="stamp" id="stamp"></span></div><div class="vtitle" id="notes-for"></div>
            <textarea id="note-in" rows="2" placeholder="Write a note for this video…" aria-label="Note text"></textarea>
            <div class="row" style="margin-top:8px"><span class="muted">Ctrl + Enter to add</span><button class="primary" id="note-add">Add note</button></div><ul id="notes"></ul></section>
          <section aria-labelledby="h-time"><div class="head"><h3 id="h-time">Study time</h3></div>
            <div class="tiles"><div class="tile"><span>Today</span><b id="t-today">0 s</b></div><div class="tile"><span>This video</span><b id="t-vid">0 s</b></div></div>
            <div class="foot"><span>Counted in this tab</span><span id="t-tab">0:00</span></div><div class="muted" style="margin-top:4px">Counts only while a video is playing in a visible tab.</div></section>
        </div>
      </aside>
      <div class="toast" id="toast" role="status" hidden></div>
      <div class="gate" id="gate" role="dialog" aria-modal="true" aria-labelledby="g-h" hidden><div class="card"><div class="logo" aria-hidden="true">${ICON.play}</div><h1 id="g-h">Why are you here?</h1><p>Type what you are here to study. YouTube unlocks for 60 minutes.</p>
        <input type="text" id="g-in" maxlength="120" placeholder="e.g. Revising thermodynamics" aria-label="Your study purpose" autocomplete="off"><div class="err" id="g-err" role="alert"></div><button class="primary" id="g-go">Unlock YouTube for 60 minutes</button><p class="fine">Stays on your device. Nothing is sent anywhere.</p></div></div>`;
      document.documentElement.appendChild(host);
      ['keydown', 'keyup', 'keypress'].forEach(ev => root.addEventListener(ev, e => e.stopPropagation())); // typing must not trigger YouTube shortcuts
      $('collapse').onclick = () => setSetting('collapsed', true); $('fab').onclick = () => setSetting('collapsed', false);
      root.querySelectorAll('[data-k]').forEach(i => (i.onchange = () => setSetting(i.dataset.k, i.checked)));
      $('add-current').onclick = () => FB.current && FB.list.add(FB.current.id, FB.current.title);
      const addUrl = async () => { const r = await FB.list.addFromUrl($('url-in').value); $('list-err').textContent = r.error || (r.ok && !r.titled ? 'Added. The title will fill in when you open that video.' : ''); if (r.ok) $('url-in').value = ''; };
      $('url-add').onclick = addUrl; $('url-in').onkeydown = e => { if (e.key === 'Enter') addUrl(); };
      $('note-in').oninput = () => { if (stampT === null && $('note-in').value) stampT = FB.notes.now(); if (!$('note-in').value) stampT = null; this.tick(); };   // time is captured when you start writing
      const addNote = async () => { if (!FB.current) return; const t = $('note-in').value; if (!t.trim()) return; const at = stampT ?? FB.notes.now(); await FB.notes.add(FB.current.id, t, at); $('note-in').value = ''; stampT = null; this.tick(); };
      $('note-add').onclick = addNote; $('note-in').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addNote(); };
      const go = async () => { const v = $('g-in').value, err = FB.gate.validate(v); $('g-err').textContent = err; if (err) return; await FB.gate.start(v); $('g-in').value = ''; };
      $('g-go').onclick = go; $('g-in').onkeydown = e => { if (e.key === 'Enter') go(); };
      $('purpose').addEventListener('click', e => { if (e.target.closest('#end')) FB.gate.end(); });
      const act = e => {
        const b = e.target.closest('[data-act]'); if (!b) return; const { act, id, nid, t } = b.dataset, cur = FB.current;
        if (act === 'watch') FB.list.watch(id); if (act === 'done') FB.list.toggle(id); if (act === 'rm') FB.list.remove(id);
        if (act === 'seek' && !FB.notes.seek(+t)) this.toast('The video is not ready yet, so it could not jump to that time.');
        if (act === 'nrm') FB.notes.remove(id, nid);
        if (act === 'nedit') { const n = FB.notes.forVideo(FB.state.notes, id).find(x => x.id === nid); editing = { vid: id, id: nid, draft: n?.text || '' }; this.render(['notes']); root.querySelector('textarea.edit')?.focus(); }
        if (act === 'ncancel') { editing = null; this.render(['notes']); }
        if (act === 'nsave') { const ed = editing; if (!ed || !ed.draft.trim()) { this.toast('A note cannot be empty. Delete it instead.'); return; } editing = null; FB.notes.edit(ed.vid, ed.id, ed.draft); }
      };
      $('list').onclick = act; $('notes').onclick = act; $('notes').addEventListener('input', e => { if (editing && e.target.classList.contains('edit')) editing.draft = e.target.value; });
    },
    render(parts) {
      if (!root) return; const all = !parts, has = k => all || parts.includes(k), S = FB.state, cur = FB.current, open = FB.gate.isOpen();
      if (has('top')) {
        root.querySelectorAll('[data-k]').forEach(i => (i.checked = !!S.settings[i.dataset.k]));
        $('panel').hidden = !!S.settings.collapsed; $('fab').hidden = !S.settings.collapsed; $('gate').hidden = open; FB.focus.setLocked(!open);
        if (!open) { document.querySelector('video')?.pause(); $('g-in').focus({ preventScroll: true }); }
        $('purpose').innerHTML = open
          ? `<div class="purpose">${esc(S.gate.purpose)}</div><div class="sess"><span id="remain"><b id="remain-t"></b> left</span><button id="end">End session</button></div><div class="bar" aria-hidden="true"><i id="bar"></i></div>`
          : `<span class="muted">Locked. Enter a purpose to unlock YouTube.</span>`;
      }
      if (has('list')) {
        $('add-current').disabled = !cur || S.list.some(v => v.id === cur.id);
        $('list').innerHTML = S.list.length ? S.list.map(v => { const sel = v.id === S.selected, e = esc(v.id), t = esc(v.title);
          return `<li class="${v.id === cur?.id ? 'current' : ''} ${v.completed ? 'done' : ''} ${sel ? 'selected' : ''}"${sel ? ' aria-current="true"' : ''}>
          <button class="chk" data-act="done" data-id="${e}" role="checkbox" aria-checked="${!!v.completed}" aria-label="Completed: ${t}" title="${v.completed ? 'Mark not completed' : 'Mark completed'}">${ICON.check}</button>
          <button class="t" data-act="watch" data-id="${e}" title="Watch: ${t}">${t}</button><span class="meta" data-vt="${e}"></span>
          <button class="ib del" data-act="rm" data-id="${e}" aria-label="Remove ${t} from the study list" title="Remove">${ICON.x}</button></li>`; }).join('') : `<li class="empty">No videos yet. Add the current video or paste a link.</li>`;
      }
      if (has('notes')) {
        const notes = cur ? FB.notes.forVideo(S.notes, cur.id) : [];
        $('notes-for').textContent = cur ? cur.title : 'Open a video to take notes.'; $('note-in').disabled = $('note-add').disabled = !cur;
        $('notes').innerHTML = notes.map(n => editing?.id === n.id
          ? `<li class="n editing"><textarea class="edit" rows="3" aria-label="Edit note">${esc(editing.draft)}</textarea><div class="row"><button data-act="ncancel">Cancel</button><button class="primary" data-act="nsave" data-nid="${esc(n.id)}">Save</button></div></li>`
          : `<li class="n">${n.t !== null ? `<button class="ts" data-act="seek" data-t="${n.t}" aria-label="Jump to ${FB.notes.fmt(n.t)}" title="Jump to ${FB.notes.fmt(n.t)}">${FB.notes.fmt(n.t)}</button>` : ''}<span class="note">${esc(n.text)}</span>
            <span class="acts"><button class="ib" data-act="nedit" data-id="${esc(cur.id)}" data-nid="${esc(n.id)}" aria-label="Edit note" title="Edit">${ICON.edit}</button><button class="ib del" data-act="nrm" data-id="${esc(cur.id)}" data-nid="${esc(n.id)}" aria-label="Delete note" title="Delete">${ICON.x}</button></span></li>`).join('');
      }
      if (has('top')) lastGate = open; this.tick();
    },
    tick() {
      if (!root) return; const open = FB.gate.isOpen(), cur = FB.current;
      if (lastGate !== null && open !== lastGate) { FB.timer.sync(); this.render(); return; }
      if (!open) { const v = document.querySelector('video'); if (v && !v.paused) v.pause(); }      // nothing plays behind a closed gate (YouTube may start the video late)
      $('t-today').textContent = fmtDur(FB.timer.todayMs()); $('t-vid').textContent = cur ? fmtDur(FB.timer.videoMs(cur.id)) : '–'; $('t-tab').textContent = mmss(FB.timer.tabMs());
      root.querySelectorAll('[data-vt]').forEach(el => { const ms = FB.timer.videoMs(el.dataset.vt); el.textContent = ms > 1000 ? fmtDur(ms) : ''; });
      const rem = FB.gate.remainingMs(); $('badge').textContent = open ? `Today ${fmtDur(FB.timer.todayMs())} · ${mmss(rem)} left` : 'Locked';
      const r = $('remain-t'); if (r) { r.textContent = mmss(rem); $('bar').style.width = `${Math.min(100, rem / FB.gate.SESSION_MS * 100)}%`; }
      const live = stampT ?? FB.notes.now(); $('stamp').innerHTML = cur && live !== null ? `${ICON.clock}${FB.notes.fmt(live)}${stampT === null ? ' now' : ''}` : '';
    },
    orphan() { this.toast('Focus Board was updated or reloaded. Refresh this page to continue.', 0); }
  };
})();
