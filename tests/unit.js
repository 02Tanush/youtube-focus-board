// Pure-logic unit tests (no browser): purpose validation, link parsing, note time format, midnight splitting, storage serialisation.
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const { test, summary } = require('./harness');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const store = {}; const chrome = { storage: { local: { get: async k => ({ [k]: store[k] }), set: async o => { await new Promise(r => setTimeout(r, Math.random() * 5)); Object.assign(store, o); } }, onChanged: { addListener() {} } }, runtime: { sendMessage: async () => {} } };
const sandbox = { chrome, console, structuredClone, crypto: require('crypto').webcrypto, location: { pathname: '/', search: '' }, document: { querySelector: () => null, addEventListener() {}, visibilityState: 'visible' }, addEventListener() {}, setInterval() {}, AbortSignal, URL, URLSearchParams, Date, Promise };
sandbox.self = sandbox; vm.createContext(sandbox);
['shared/storage.js', 'content/study-list.js', 'content/notes.js', 'content/gate.js'].forEach(f => vm.runInContext(src(f), sandbox, { filename: f }));
sandbox.FB.focus = {}; sandbox.FB.state = { time: {}, vtime: {}, gate: { until: 0 } }; sandbox.FB.current = null;
vm.runInContext(src('content/timer.js'), sandbox, { filename: 'timer.js' });
const FB = sandbox.FB;
(async () => {
  console.log('Unit tests');
  await test('gate rejects junk and accepts real purposes', () => {
    for (const bad of ['', '  ', 'a', 'ab', 'asdf', 'aaaa', 'idk', 'N/A', '....', 'youtube']) assert(FB.gate.validate(bad), 'should reject ' + JSON.stringify(bad));
    for (const ok of ['Thermodynamics', 'learn python loops', 'ODE revision', '线性代数']) assert.strictEqual(FB.gate.validate(ok), '', 'should accept ' + ok);
  });
  await test('gate session length is exactly 60 minutes', () => assert.strictEqual(FB.gate.SESSION_MS, 3600000));
  await test('video link parsing', () => {
    const p = FB.list.parse; const id = 'dQw4w9WgXcQ';
    for (const u of [id, `https://www.youtube.com/watch?v=${id}&t=5s`, `youtu.be/${id}?t=3`, `https://m.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`]) assert.strictEqual(p(u), id, u);
    for (const u of ['', 'hello world', 'https://example.com/watch?v=' + id, 'https://www.youtube.com/', 'https://evil.com/?u=youtube.com/watch?v=' + id]) assert.strictEqual(p(u), null, u);
  });
  await test('note time format', () => { const f = FB.notes.fmt; assert.strictEqual(f(0), '00:00'); assert.strictEqual(f(75.9), '01:15'); assert.strictEqual(f(3600), '1:00:00'); assert.strictEqual(f(3725), '1:02:05'); assert.strictEqual(f(-5), '00:00'); });
  await test('midnight split credits both days and sums exactly', () => {
    const a = new Date(2026, 10, 7, 23, 59, 30).getTime(), b = new Date(2026, 10, 8, 0, 0, 40).getTime();
    const c = FB.timer.split(a, b); assert.strictEqual(c.length, 2); assert.strictEqual(JSON.stringify(c.map(x => x.day)), JSON.stringify(['2026-11-07', '2026-11-08'])); assert.strictEqual(JSON.stringify(c.map(x => x.ms)), JSON.stringify([30000, 40000]));
    const long = FB.timer.split(new Date(2026, 10, 6, 12).getTime(), new Date(2026, 10, 8, 12).getTime()); assert.strictEqual(long.length, 3); assert.strictEqual(long.reduce((s, x) => s + x.ms, 0), 48 * 3600000);
  });
  await test('concurrent storage updates are never lost (50 parallel writers)', async () => {
    store.n = {}; await Promise.all(Array.from({ length: 50 }, (_, i) => FB.storage.update('n', o => { o['k' + i] = i; return o; })));
    assert.strictEqual(Object.keys(store.n).length, 50);
  });
  process.exit(summary() ? 1 : 0);
})();
