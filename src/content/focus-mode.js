/* Focus mode manager. Two layers so it keeps working on YouTube's single-page app:
   1) CSS rules keyed on flags on <html>, which apply instantly to anything YouTube renders later;
   2) a throttled MutationObserver that re-asserts the style/flags if YouTube removes them and tags Shorts items that CSS alone cannot identify
      (every item is tagged once; nothing is inserted twice). Nothing touches the player, so playback is unaffected. */
(() => {
  const FB = self.FB; let cur = null, observer = null, queued = false, locked = false;
  const ITEM = 'ytd-video-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-reel-item-renderer, ytd-rich-section-renderer';
  const RULES = {
    shorts: `[data-fb-short], ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], ytd-rich-section-renderer:has(ytd-reel-shelf-renderer), ytd-guide-entry-renderer:has(a[title="Shorts"]), ytd-mini-guide-entry-renderer[aria-label="Shorts"],
      ytd-video-renderer:has(a[href^="/shorts/"]), ytd-rich-item-renderer:has(a[href^="/shorts/"]), ytd-compact-video-renderer:has(a[href^="/shorts/"]), ytd-grid-video-renderer:has(a[href^="/shorts/"])`,
    recs: `#secondary #related, ytd-watch-next-secondary-results-renderer, ytd-browse[page-subtype="home"] ytd-rich-grid-renderer, ytd-two-column-browse-results-renderer[page-subtype="home"] #primary, .ytp-endscreen-content, .ytp-ce-element, .ytp-suggestion-set, ytd-player-legacy-desktop-watch-ads-renderer`,
    comments: `ytd-comments#comments, #comments`,
    extras: `ytd-notification-topbar-button-renderer, ytd-mealbar-promo-renderer, ytd-statement-banner-renderer, ytd-merch-shelf-renderer, #masthead-ad, ytd-ad-slot-renderer, ytd-banner-promo-renderer,
      ytd-guide-entry-renderer:has(a[href="/feed/trending"]), ytd-guide-entry-renderer:has(a[href^="/gaming"]), ytd-guide-entry-renderer:has(a[href="/premium"]), ytd-guide-entry-renderer:has(a[href^="/feed/storefront"]), ytd-guide-entry-renderer:has(a[href="/feed/explore"])`
  };
  const css = Object.entries(RULES).map(([k, sel]) => sel.split(/,\s*(?![^()]*\))/).map(s => `html[data-fb-${k}] ${s.trim()}`).join(',\n') + ' { display: none !important; }').join('\n');
  const LOCK_CSS = 'html[data-fb-locked] body { visibility: hidden !important; }';   // nothing of YouTube shows while the purpose gate is closed
  function ensure() {
    if (!document.getElementById('fb-focus-css')) { const s = document.createElement('style'); s.id = 'fb-focus-css'; s.textContent = css + '\n' + LOCK_CSS; (document.head || document.documentElement).appendChild(s); }
    if (document.documentElement.hasAttribute('data-fb-locked') !== locked) document.documentElement.toggleAttribute('data-fb-locked', locked);
    if (cur) for (const k of Object.keys(RULES)) { const want = !!cur[k]; if (document.documentElement.hasAttribute(`data-fb-${k}`) !== want) document.documentElement.toggleAttribute(`data-fb-${k}`, want); }
  }
  // YouTube re-uses list items for new videos, so tags are re-checked every pass: tag items that now hold a Shorts link, untag ones that no longer do.
  function scan() {
    document.querySelectorAll('[data-fb-short]').forEach(it => { if (!it.querySelector('a[href^="/shorts/"]')) it.removeAttribute('data-fb-short'); });
    document.querySelectorAll('a[href^="/shorts/"]').forEach(a => { const it = a.closest(ITEM); if (it && !it.hasAttribute('data-fb-short')) it.setAttribute('data-fb-short', ''); });
  }
  function work() { queued = false; ensure(); if (cur?.shorts) { scan(); if (location.pathname.startsWith('/shorts/')) location.replace('/'); } }
  FB.focus = {
    init() {
      ensure(); if (observer) return;
      observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(work); } });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    },
    apply(settings) { cur = settings; work(); },
    setLocked(v) { if (locked !== v) { locked = v; ensure(); } },
    stop() { observer?.disconnect(); observer = null; }
  };
})();
