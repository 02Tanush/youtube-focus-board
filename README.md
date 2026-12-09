# YouTube Focus Board (v1.0.0)

A Chrome extension (Manifest V3) that turns YouTube into a study tool: it hides Shorts, recommendations and comments, keeps a study list with timestamped notes, tracks the time you really spend watching, and asks *why you are here* before unlocking YouTube for 60 minutes.

No build step, no dependencies, no accounts, no network requests of its own. Everything is stored on your computer in `chrome.storage.local`.

## Install (Load unpacked)
1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right switch).
3. Click **Load unpacked**.
4. Select this `youtube-focus-board` folder (the one that contains `manifest.json`).
5. Open https://www.youtube.com. The purpose gate appears. Type what you are studying and the Focus Board panel opens on the right.

Optional: click the puzzle-piece icon in Chrome's toolbar and pin **YouTube Focus Board**. Its button shows or hides the panel.

After you change any code: press the reload icon on the extension's card in `chrome://extensions`, then refresh the YouTube tab.
Requires Chrome 105 or newer.

## Using each feature
**Purpose gate.** Until you have an active session, YouTube is hidden behind a card asking *Why are you here?* Type a real subject (3+ letters; throwaway answers such as "idk" or "asdf" are refused). That unlocks YouTube for **60 minutes**. The panel shows the time left and a progress bar. *End session* locks YouTube again. When time runs out, YouTube locks in every tab and asks for a new purpose. Refreshing or reopening the browser does not reset a running session.

**Focus mode.** Four switches: Shorts, Recommendations (home feed, the side list and end-of-video suggestions), Comments, and Other clutter (promos, banners, Trending/Gaming/Premium shortcuts). They apply instantly, also to content YouTube loads later, and survive in-page navigation. Opening a `/shorts/` link sends you back to the home page while the Shorts switch is on.

**Study list.** *Add this video* adds the video you are watching; or paste any YouTube link and press *Add*. Click the circle to mark a video completed, click a title to open it (it becomes the *selected* video), and the cross removes it. Time spent on each video is shown next to it.

**Notes.** Open a video, start typing in *Notes*: the clock in the section header shows the video time that will be saved, captured when you begin writing. Press *Add note* (or Ctrl/Cmd + Enter). Click a note's time chip to jump to that moment; the pencil edits, the cross deletes. Notes belong to the video they were written on.

**Study time.** Counts only while a video is **playing**, in a **visible tab**, with an **open session**; paused videos, background tabs, adverts and locked time do not count. Shows today's total (also in the panel header), time on this video and time in this tab. Totals are stored per calendar day (midnight is handled).

## Permissions (and why)
| Permission | Reason |
|---|---|
| `storage` | Save your list, notes, settings, time and session on this computer. |
| `alarms` | Lock every YouTube tab when the 60-minute session ends. |
| `https://www.youtube.com/*` | Run on YouTube only. |

No other hosts, no remote code, no analytics, no `eval`. Text you type is always inserted as text, never as HTML.

## Project layout
```
manifest.json
icons/                      16, 48, 128 px
src/background/service-worker.js   session-expiry alarm, toolbar button
src/shared/storage.js              the only code that touches chrome.storage (serialised + cross-tab lock)
src/content/focus-mode.js          hides Shorts / recommendations / comments / clutter
src/content/study-list.js  notes.js  timer.js  gate.js    feature managers
src/content/ui.js  styles.js       panel and gate (shadow DOM, so YouTube's CSS cannot affect it)
src/content/main.js                startup, YouTube SPA navigation, cross-tab sync
tests/                             automated tests (optional, see below)
```

## Troubleshooting
- **Nothing appears on YouTube.** Check the extension is enabled in `chrome://extensions`, then refresh the YouTube tab. The extension only runs on `https://www.youtube.com`.
- **"Focus Board was updated or reloaded. Refresh this page."** You reloaded or updated the extension while a YouTube tab was open. Refresh that tab.
- **Panel is hidden.** Click the toolbar button, or the *Focus Board* pill at the top-right of the page.
- **Panel sits at the bottom.** On windows narrower than about 1015 px YouTube moves its side column, so the panel docks to the bottom-right instead of covering the player.
- **Something is still showing (or hidden) that should not be.** YouTube changes its page structure from time to time. Toggle the switch off and on; if it persists, the selectors in `src/content/focus-mode.js` (`RULES`) are the one place to adjust.
- **Time is not counting.** It requires an open session, a playing video and a visible tab. During an advert it pauses by design.
- **A video I pasted shows its ID instead of a title.** It was added while offline; open it once and the title fills in.
- **Reset everything.** Remove the extension in `chrome://extensions` and load it again (this deletes its stored data).
- **Errors.** Open `chrome://extensions`, click *Errors* on the card, or press F12 on YouTube and look for lines starting `[Focus Board]`.

## Automated tests
`tests/unit.js` tests the pure logic in Node. `tests/e2e.js` loads this extension into real Chromium (Playwright) and drives it against `tests/mock-youtube.js`, a stand-in page that imitates YouTube's custom elements, single-page navigation, lazily loaded and recycled items, and a real playable video.
```
npm i playwright && npx playwright install chromium
node tests/unit.js
node tests/e2e.js
```
