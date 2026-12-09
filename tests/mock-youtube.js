/* A small stand-in for youtube.com used only by the automated tests (real YouTube cannot be reached from the test sandbox).
   It reproduces the parts of YouTube's DOM that the extension depends on: custom elements, the watch page with a real <video>,
   SPA navigation (history.pushState + "yt-navigate-finish"), content that is inserted later, and recycled list items. */
const fs = require('fs'), path = require('path');
const VIDEO = fs.readFileSync(path.join(__dirname, 'test-video.webm'));
const TITLES = { aaaaaaaaaaa: 'Thermodynamics Lecture 1', bbbbbbbbbbb: 'Linear Algebra Intro', ccccccccccc: 'Organic Chemistry Basics' };

const PAGE = (url) => `<!doctype html><html><head><meta charset="utf-8"><title>YouTube</title></head><body>
<ytd-app>
  <div id="masthead-container"><ytd-masthead><ytd-notification-topbar-button-renderer id="bell">bell</ytd-notification-topbar-button-renderer><a href="/">Home</a></ytd-masthead></div>
  <tp-yt-app-drawer><ytd-guide-renderer>
    <ytd-guide-entry-renderer id="g-home"><a href="/" title="Home">Home</a></ytd-guide-entry-renderer>
    <ytd-guide-entry-renderer id="g-shorts"><a href="/shorts" title="Shorts">Shorts</a></ytd-guide-entry-renderer>
    <ytd-guide-entry-renderer id="g-trending"><a href="/feed/trending" title="Trending">Trending</a></ytd-guide-entry-renderer>
  </ytd-guide-renderer></tp-yt-app-drawer>
  <ytd-page-manager id="pm">
    <ytd-browse id="home" page-subtype="home" hidden>
      <ytd-rich-grid-renderer id="grid">
        <ytd-rich-item-renderer id="home-vid-1"><a href="/watch?v=aaaaaaaaaaa">Home video 1</a></ytd-rich-item-renderer>
        <ytd-rich-item-renderer id="home-short-1"><a href="/shorts/zzzzzzzzzzz">A short</a></ytd-rich-item-renderer>
        <ytd-rich-section-renderer id="shorts-sec"><ytd-reel-shelf-renderer id="shelf"><ytd-reel-item-renderer><a href="/shorts/yyyyyyyyyyy">s</a></ytd-reel-item-renderer></ytd-reel-shelf-renderer></ytd-rich-section-renderer>
      </ytd-rich-grid-renderer>
    </ytd-browse>
    <ytd-search id="search" hidden><div id="results">
      <ytd-video-renderer id="res-vid"><a href="/watch?v=bbbbbbbbbbb">Result video</a></ytd-video-renderer>
      <ytd-video-renderer id="res-short"><a href="/shorts/xxxxxxxxxxx">Result short</a></ytd-video-renderer>
    </div></ytd-search>
    <ytd-watch-flexy id="watch" hidden>
      <div id="primary"><div id="player"><div id="movie_player" class="html5-video-player"><video class="html5-main-video" muted loop playsinline></video><div class="ytp-endscreen-content" id="endscreen">end</div></div></div>
        <h1 class="title">title</h1>
        <ytd-comments id="comments"><div>Comments here</div></ytd-comments></div>
      <div id="secondary"><div id="related"><ytd-compact-video-renderer id="rel-1"><a href="/watch?v=ccccccccccc">Related</a></ytd-compact-video-renderer></div></div>
    </ytd-watch-flexy>
  </ytd-page-manager>
</ytd-app>
<script>
(() => {
  const TITLES = ${JSON.stringify(TITLES)};
  const $ = id => document.getElementById(id);
  function show(u) {
    const url = new URL(u, location.origin);
    ['home', 'search', 'watch'].forEach(i => $(i).hidden = true);
    const flexy = $('watch');
    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v'); flexy.hidden = false; flexy.setAttribute('video-id', id);
      const v = document.querySelector('video'); const src = '/media/test.webm?v=' + id;
      if (!v.src.endsWith(src)) { v.src = src; v.play().catch(() => {}); }
      document.title = (TITLES[id] || 'Video ' + id) + ' - YouTube';
    } else if (url.pathname === '/results') { $('search').hidden = false; document.title = 'query - YouTube'; flexy.removeAttribute('video-id'); }
    else { $('home').hidden = false; document.title = 'YouTube'; flexy.removeAttribute('video-id'); }
  }
  // SPA navigation, like YouTube: no page load, title/DOM updated, then "yt-navigate-finish"
  window.__nav = (u) => { history.pushState({}, '', u); show(u); window.dispatchEvent(new CustomEvent('yt-navigate-finish')); };
  // Content added after load, and an item whose DOM node is recycled for new data (YouTube does both)
  window.__addLater = () => {
    const g = $('grid'); const mk = (id, href, txt) => { const e = document.createElement('ytd-rich-item-renderer'); e.id = id; e.innerHTML = '<a href="' + href + '">' + txt + '</a>'; g.appendChild(e); };
    mk('late-vid', '/watch?v=bbbbbbbbbbb', 'late video'); mk('late-short', '/shorts/lateshort01', 'late short');
  };
  window.__recycle = () => { const a = document.querySelector('#home-short-1 a'); a.setAttribute('href', '/watch?v=ccccccccccc'); a.textContent = 'now a normal video'; };
  window.__addComments = () => { const c = document.createElement('ytd-comments'); c.id = 'comments'; c.textContent = 'late comments'; $('primary').appendChild(c); };
  window.addEventListener('popstate', () => show(location.href));
  show(location.href);
})();
</script></body></html>`;

async function install(context) {
  await context.route('https://www.youtube.com/**', async route => {
    const u = new URL(route.request().url());
    if (u.pathname === '/media/test.webm') {            // real servers support Range requests, which the browser needs in order to seek
      const m = /bytes=(\d*)-(\d*)/.exec(route.request().headers()['range'] || ''); const total = VIDEO.length;
      if (!m) return route.fulfill({ status: 200, contentType: 'video/webm', headers: { 'accept-ranges': 'bytes' }, body: VIDEO });
      const a = m[1] ? +m[1] : 0, b = m[2] ? Math.min(+m[2], total - 1) : total - 1;
      return route.fulfill({ status: 206, contentType: 'video/webm', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${total}` }, body: VIDEO.subarray(a, b + 1) });
    }
    if (u.pathname === '/oembed') { const id = new URL(u.searchParams.get('url')).searchParams.get('v'); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: TITLES[id] || 'Oembed title ' + id }) }); }
    if (u.pathname.startsWith('/__none')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'text/html', body: PAGE(u.href) });
  });
}
module.exports = { install, TITLES };
