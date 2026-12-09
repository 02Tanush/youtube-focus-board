const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const mock = require('./mock-youtube');
const EXT = path.resolve(__dirname, '..');

async function launch(userDataDir) {
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check']
  });
  await mock.install(context);
  context.errors = [];
  const watch = p => { p.on('pageerror', e => context.errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') context.errors.push('console.error: ' + m.text()); }); };
  context.pages().forEach(watch); context.on('page', watch);
  return context;
}

// Run code inside the extension's isolated world of a page (where FB and chrome.* live) via the DevTools protocol.
const cdps = new WeakMap();
async function world(page) {
  let w = cdps.get(page);
  if (!w) {
    const cdp = await page.context().newCDPSession(page); const ctxs = new Map();
    cdp.on('Runtime.executionContextCreated', ({ context: c }) => { if (c.origin.startsWith('chrome-extension://')) ctxs.set(c.id, c); });
    cdp.on('Runtime.executionContextDestroyed', ({ executionContextId }) => ctxs.delete(executionContextId));
    cdp.on('Runtime.executionContextsCleared', () => ctxs.clear());
    await cdp.send('Runtime.enable'); w = { cdp, ctxs }; cdps.set(page, w);
  }
  return w;
}
async function fb(page, expression) {
  const w = await world(page);
  for (let i = 0; i < 40 && !w.ctxs.size; i++) await new Promise(r => setTimeout(r, 100));
  const id = [...w.ctxs.keys()].pop();
  const r = await w.cdp.send('Runtime.evaluate', { contextId: id, expression: `(async()=>{ ${expression} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('fb eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 100) { const t = Date.now(); let last; while (Date.now() - t < ms) { try { last = await fn(); if (last) return last; } catch (e) { last = e; } await sleep(step); } throw new Error('timed out waiting: ' + fn.toString().slice(0, 120)); }
const tmpProfile = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fb-profile-'));

let results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('  PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('  FAIL', name, '\n       ', e.message.split('\n')[0]); }
}
const summary = () => { const f = results.filter(r => !r.ok); console.log(`\n${results.length - f.length}/${results.length} passed`); f.forEach(r => console.log(' ✗', r.name, '-', r.err.split('\n')[0])); return f.length; };
const visible = async (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; }, sel);
module.exports = { launch, fb, sleep, until, tmpProfile, test, summary, visible, EXT };
