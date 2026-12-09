// End-to-end tests: the real extension loaded into Chromium, running against the mock YouTube page (tests/mock-youtube.js).
const assert = require('assert');
const { launch, fb, sleep, until, tmpProfile, test, summary, visible } = require('./harness');
const URL_ = 'https://www.youtube.com';
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
const mounted = p => until(async () => (await p.locator('#fb-host').count()) === 1, 10000);
const unlock = async (p, purpose = 'Study thermodynamics') => { await fb(p, `await FB.gate.start(${JSON.stringify(purpose)})`); await until(async () => !(await p.locator('#gate').isVisible())); };
const vt = p => p.evaluate(() => document.querySelector('video').currentTime);
const stor = (p, k) => fb(p, `return await FB.storage.get(${JSON.stringify(k)})`);
const today = p => fb(p, 'return (await FB.storage.get("time"))[FB.storage.dayKey()] || 0');

(async () => {
  const profile = tmpProfile();
  let ctx = await launch(profile); let page = ctx.pages()[0] || await ctx.newPage();

  console.log('\nPurpose gate');
  await page.goto(URL_ + '/'); await mounted(page);
  await test('locked on first visit: gate visible, page behind hidden', async () => { assert(await page.locator('#gate').isVisible()); assert.strictEqual(await visible(page, 'ytd-app'), false, 'YouTube content must not be visible behind the gate'); });
  await test('junk / empty purposes are refused with a message', async () => {
    for (const bad of ['', 'asdf', 'idk', 'ab']) { await page.fill('#g-in', bad); await page.click('#g-go'); assert((await page.locator('#g-err').textContent()).length > 5, 'no error for ' + bad); assert(await page.locator('#gate').isVisible()); }
  });
  let startedAt;
  await test('valid purpose unlocks YouTube for 60 minutes', async () => {
    await page.fill('#g-in', 'Revise thermodynamics'); startedAt = Date.now(); await page.click('#g-go'); await until(async () => !(await page.locator('#gate').isVisible()));
    const g = await stor(page, 'gate'); assert.strictEqual(g.purpose, 'Revise thermodynamics'); const len = g.until - startedAt; assert(len > 3600000 - 3000 && len <= 3600000 + 1000, 'session length ' + len);
  });
  await test('remaining time displayed correctly (~60:00 counting down)', async () => {
    const t1 = await page.locator('#remain').textContent(); const m = t1.match(/(\d+):(\d\d) left/); assert(m, t1); const secs = +m[1] * 60 + +m[2]; assert(secs >= 3595 && secs <= 3600, t1);
    await sleep(3300); const t2 = await page.locator('#remain').textContent(); const m2 = t2.match(/(\d+):(\d\d)/); assert(+m2[1] * 60 + +m2[2] <= secs - 2, 'does not tick: ' + t1 + ' -> ' + t2);
    assert(/left/.test(await page.locator('#badge').textContent()));
  });
  await test('refreshing the page does not reset the session', async () => {
    const before = (await stor(page, 'gate')).until; await page.reload(); await mounted(page); await sleep(500);
    assert.strictEqual((await stor(page, 'gate')).until, before); assert.strictEqual(await page.locator('#gate').isVisible(), false);
  });
  await test('an open session unlocks other YouTube tabs too, and ending it locks all', async () => {
    const p2 = await ctx.newPage(); await p2.goto(URL_ + '/results'); await mounted(p2); assert.strictEqual(await p2.locator('#gate').isVisible(), false);
    await page.bringToFront(); await page.click('#end'); await until(() => p2.locator('#gate').isVisible()); await until(() => page.locator('#gate').isVisible()); await p2.close(); await page.bringToFront();
  });
  await test('expired session requires a new purpose (and SW alarm clears it)', async () => {
    await fb(page, 'await FB.storage.set("gate",{purpose:"Short",until:Date.now()+4000}); await chrome.runtime.sendMessage({type:"gate:changed"});');
    await until(async () => !(await page.locator('#gate').isVisible()), 3000); await until(() => page.locator('#gate').isVisible(), 8000);
    await until(async () => (await stor(page, 'gate')).until === 0, 8000);
  });
  await test('locked page keeps video paused', async () => {
    await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(1500); assert(await page.locator('#gate').isVisible());
    assert.strictEqual(await page.evaluate(() => document.querySelector('video').paused), true, 'video plays behind the gate');
  });
  await unlock(page);

  console.log('\nYouTube focus mode');
  await page.goto(URL_ + '/results'); await mounted(page); await sleep(600);
  await test('Shorts are hidden in search results, normal videos stay', async () => { assert.strictEqual(await visible(page, '#res-short'), false); assert.strictEqual(await visible(page, '#res-vid'), true); });
  await test('Shorts shortcut in the sidebar is hidden', async () => assert.strictEqual(await visible(page, '#g-shorts'), false));
  await test('home feed recommendations are hidden', async () => { await page.evaluate(() => __nav('/')); await sleep(300); assert.strictEqual(await visible(page, '#grid'), false); });
  await test('with recommendations shown, Shorts still hidden, shelf hidden, normal videos shown', async () => {
    await page.locator('input[data-k=recs]').uncheck(); await sleep(300);
    assert.strictEqual(await visible(page, '#home-short-1'), false); assert.strictEqual(await visible(page, '#shorts-sec'), false); assert.strictEqual(await visible(page, '#home-vid-1'), true);
  });
  await test('Shorts loaded later are hidden (new content filtered)', async () => { await page.evaluate(() => __addLater()); await sleep(300); assert.strictEqual(await visible(page, '#late-short'), false); assert.strictEqual(await visible(page, '#late-vid'), true); });
  await test('a recycled DOM node that stops being a Short becomes visible again', async () => { await page.evaluate(() => __recycle()); await sleep(400); assert.strictEqual(await visible(page, '#home-short-1'), true, 'recycled item stuck hidden'); });
  await page.locator('input[data-k=recs]').check(); await until(async () => (await stor(page, 'settings')).recs === true);
  await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(800);
  await test('watch page: comments, related videos and end-screen suggestions hidden', async () => { for (const s of ['#comments', '#related', '#endscreen']) assert.strictEqual(await visible(page, s), false, s); });
  await test('watch page: player visible and video really plays', async () => { assert.strictEqual(await visible(page, 'video'), true); const t = await vt(page); await sleep(1500); assert((await vt(page)) > t + 0.8, 'video not advancing'); });
  await test('comments inserted later are hidden', async () => { await page.evaluate(() => { document.getElementById('comments').remove(); __addComments(); }); await sleep(300); assert.strictEqual(await visible(page, '#comments'), false); });
  await test('toggling comments off shows them again, on hides again', async () => {
    await page.locator('input[data-k=comments]').uncheck(); await sleep(200); assert.strictEqual(await visible(page, '#comments'), true);
    await page.locator('input[data-k=comments]').check(); await sleep(200); assert.strictEqual(await visible(page, '#comments'), false);
  });
  await test('SPA navigation between videos keeps filtering and playback, no duplicate injection', async () => {
    for (const id of [B, C, A, B]) { await page.evaluate(i => __nav('/watch?v=' + i), id); await sleep(500); assert.strictEqual(await visible(page, '#comments'), false); assert.strictEqual(await visible(page, '#related'), false); }
    await page.evaluate(() => __nav('/results?search_query=x')); await sleep(300); assert.strictEqual(await visible(page, '#res-short'), false); await page.evaluate(i => __nav('/watch?v=' + i), A); await sleep(800);
    assert.strictEqual(await page.locator('#fb-host').count(), 1); assert.strictEqual(await page.locator('style#fb-focus-css').count(), 1);
    const t = await vt(page); await sleep(1200); assert((await vt(page)) > t + 0.5);
  });
  await test('opening a /shorts/ URL redirects away from Shorts', async () => { await page.goto(URL_ + '/shorts/abcdefghijk'); await until(() => new URL(page.url()).pathname === '/', 8000); });

  console.log('\nStudy list');
  await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(800);
  await test('add the current video; title is the video title', async () => {
    await page.click('#add-current'); await until(async () => (await stor(page, 'list')).length === 1); const l = await stor(page, 'list'); assert.strictEqual(l[0].id, A); assert.strictEqual(l[0].title, 'Thermodynamics Lecture 1');
    assert(await page.locator('#add-current').isDisabled(), 'duplicate add should be disabled');
  });
  await test('add by pasted link (fetches the title), rejects bad / duplicate links', async () => {
    await page.fill('#url-in', `https://youtu.be/${B}?t=4`); await page.click('#url-add'); await until(async () => (await stor(page, 'list')).length === 2);
    assert.strictEqual((await stor(page, 'list'))[1].title, 'Linear Algebra Intro');
    await page.fill('#url-in', 'not a link'); await page.click('#url-add'); await until(async () => (await page.locator('#list-err').textContent()).length > 3);
    await page.fill('#url-in', `https://www.youtube.com/watch?v=${B}`); await page.click('#url-add'); await until(async () => /already/.test(await page.locator('#list-err').textContent()));
    assert.strictEqual((await stor(page, 'list')).length, 2);
  });
  await test('completion status toggles and persists in storage', async () => {
    await page.locator(`#list [data-act=done][data-id=${B}]`).click(); await until(async () => (await stor(page, 'list')).find(v => v.id === B).completed === true);
    assert((await page.locator('#list li.done').count()) === 1); await page.locator(`#list [data-act=done][data-id=${B}]`).click(); await until(async () => (await stor(page, 'list')).find(v => v.id === B).completed === false);
    await page.locator(`#list [data-act=done][data-id=${B}]`).click(); await until(async () => (await stor(page, 'list')).find(v => v.id === B).completed === true);
  });
  await test('selecting a video opens exactly that video and marks it Selected', async () => {
    await page.locator(`#list [data-act=watch][data-id=${B}]`).click(); await page.waitForURL(`**/watch?v=${B}`); await mounted(page); assert.strictEqual(await stor(page, 'selected'), B);
    await until(async () => (await page.locator('#list li.selected').count()) === 1); assert((await page.locator('#list li.selected').textContent()).includes('Linear Algebra'));
  });
  await test('removing a video works (and clears Selected)', async () => {
    await page.locator(`#list [data-act=rm][data-id=${B}]`).click(); await until(async () => (await stor(page, 'list')).length === 1); assert.strictEqual(await stor(page, 'selected'), null);
    await page.fill('#url-in', B); await page.click('#url-add'); await until(async () => (await stor(page, 'list')).length === 2);
  });
  await test('a video added by link without a title gets its real title when opened (never another video\'s title)', async () => {
    await fb(page, `await FB.storage.update("list", l => { l.push({id:"${C}", title:"${C}", url:"x", addedAt:1, completed:false, pendingTitle:true}); return l; })`);
    await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(500);
    await page.evaluate(i => { history.pushState({}, '', '/watch?v=' + i); window.dispatchEvent(new CustomEvent('yt-navigate-finish')); }, C); // YouTube fires the event BEFORE it swaps the title/player
    await sleep(1300); let l = await stor(page, 'list'); assert.notStrictEqual(l.find(v => v.id === C).title, 'Thermodynamics Lecture 1', 'got the previous video title');
    await page.evaluate(() => { document.title = 'Organic Chemistry Basics - YouTube'; document.getElementById('watch').setAttribute('video-id', 'ccccccccccc'); }); await until(async () => (await stor(page, 'list')).find(v => v.id === C).title === 'Organic Chemistry Basics', 5000);
    await fb(page, `await FB.list.remove("${C}")`);
  });

  console.log('\nTimestamp notes');
  await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(500);
  await page.evaluate(() => { document.querySelector('video').currentTime = 20; }); await sleep(900);
  await test('note records the playback time at which writing began (accurate within 1 s)', async () => {
    await page.locator('#note-in').pressSequentially('First'); const at = await vt(page); await sleep(2500); await page.locator('#note-in').pressSequentially(' note'); await page.click('#note-add');
    await until(async () => ((await stor(page, 'notes'))[A] || []).length === 1); const n = (await stor(page, 'notes'))[A][0]; assert.strictEqual(n.text, 'First note'); assert(Math.abs(n.t - at) <= 1.5, `stamp ${n.t} vs player ${at}`);
    assert((await page.locator('#notes .ts').first().textContent()).trim().match(/^00:2\d$/));
  });
  await test('clicking a timestamp seeks to that moment', async () => {
    await page.evaluate(() => { document.querySelector('video').currentTime = 90; }); await sleep(400); await page.locator('#notes .ts').first().click(); await sleep(500);
    const t = await vt(page); const n = (await stor(page, 'notes'))[A][0]; assert(Math.abs(t - n.t) < 1.5, `player at ${t}, note at ${n.t}`);
  });
  await test('Ctrl+Enter adds, empty note is ignored, notes sort by time', async () => {
    await page.evaluate(() => { document.querySelector('video').currentTime = 5; }); await sleep(900); await page.fill('#note-in', 'Early'); await page.press('#note-in', 'Control+Enter'); await until(async () => ((await stor(page, 'notes'))[A] || []).length === 2);
    await page.fill('#note-in', '   '); await page.click('#note-add'); await sleep(300); assert.strictEqual((await stor(page, 'notes'))[A].length, 2);
    const txt = await page.locator('#notes .note').allTextContents(); assert.deepStrictEqual(txt, ['Early', 'First note']);
  });
  await test('editing a note saves the new text and keeps its timestamp', async () => {
    const before = (await stor(page, 'notes'))[A].find(n => n.text === 'Early');
    await page.locator('#notes [data-act=nedit]').first().click(); await page.fill('#notes textarea.edit', 'Early (edited)'); await page.locator('#notes [data-act=nsave]').click();
    await until(async () => (await stor(page, 'notes'))[A].some(n => n.text === 'Early (edited)')); assert.strictEqual((await stor(page, 'notes'))[A].find(n => n.text === 'Early (edited)').t, before.t);
    await page.locator('#notes [data-act=nedit]').first().click(); await page.locator('#notes [data-act=ncancel]').click(); assert.strictEqual(await page.locator('#notes textarea.edit').count(), 0);
  });
  await test('notes stay with their own video', async () => {
    await page.evaluate(i => __nav('/watch?v=' + i), B); await until(async () => (await page.locator('#notes li').count()) === 0); await page.fill('#note-in', 'Linear note'); await page.click('#note-add'); await until(async () => ((await stor(page, 'notes'))[B] || []).length === 1);
    await page.evaluate(i => __nav('/watch?v=' + i), A); await until(async () => (await page.locator('#notes li').count()) === 2); assert.strictEqual((await stor(page, 'notes'))[A].length, 2);
  });
  await test('a half-typed note does not carry the old video\'s timestamp to another video', async () => {
    await page.evaluate(() => { document.querySelector('video').currentTime = 100; }); await sleep(900); await page.locator('#note-in').fill(''); await page.locator('#note-in').pressSequentially('draft');
    await page.evaluate(i => __nav('/watch?v=' + i), C); await sleep(800); await page.evaluate(() => { document.querySelector('video').currentTime = 3; }); await sleep(1200); await page.click('#note-add');
    await until(async () => ((await stor(page, 'notes'))[C] || []).length === 1); const n = (await stor(page, 'notes'))[C][0]; assert(n.t < 10, 'stale timestamp ' + n.t);
    await fb(page, `await FB.notes.remove("${C}", (await FB.storage.get("notes"))["${C}"][0].id)`);
  });
  await test('an edit in progress is saved to the right video even if you navigate', async () => {
    await page.evaluate(i => __nav('/watch?v=' + i), A); await until(async () => (await page.locator('#notes li').count()) === 2);
    await page.locator('#notes [data-act=nedit]').first().click(); await page.fill('#notes textarea.edit', 'Edited while navigating');
    await page.evaluate(i => __nav('/watch?v=' + i), B); await sleep(900); const saveBtn = await page.locator('#notes [data-act=nsave]').count();
    if (saveBtn) await page.locator('#notes [data-act=nsave]').click(); await sleep(500); const all = await stor(page, 'notes');
    assert(!(all[B] || []).some(n => n.text === 'Edited while navigating'), 'edit leaked into the other video'); await page.evaluate(i => __nav('/watch?v=' + i), A); await sleep(600);
  });
  await test('deleting a note works', async () => { const n0 = (await stor(page, 'notes'))[A].length; await page.locator('#notes [data-act=nrm]').first().click(); await until(async () => ((await stor(page, 'notes'))[A] || []).length === n0 - 1); });

  console.log('\nStudy timer');
  await page.goto(URL_ + '/watch?v=' + B); await mounted(page); await sleep(800);
  await test('time is counted while the video plays (and credited to the video)', async () => {
    const t0 = await today(page); const v0 = (await stor(page, 'vtime'))[B] || 0; await page.evaluate(() => document.querySelector('video').play()); await sleep(7500);
    const t1 = await today(page); assert(t1 - t0 >= 4500 && t1 - t0 <= 8500, 'counted ' + (t1 - t0)); const v1 = (await stor(page, 'vtime'))[B]; assert(v1 - v0 >= 4500 && v1 - v0 <= 8500, 'video ' + (v1 - v0));
    const shown = await page.locator('#t-today').textContent(); assert(/\d/.test(shown));
  });
  await test('paused video does not count', async () => {
    await page.evaluate(() => document.querySelector('video').pause()); await sleep(1500); const t0 = await today(page); await sleep(6500); const t1 = await today(page); assert(t1 - t0 < 600, 'counted while paused: ' + (t1 - t0));
    const u = await page.locator('#t-today').textContent(); await sleep(1500); assert.strictEqual(await page.locator('#t-today').textContent(), u, 'display still moving');
  });
  await test('inactive (background) tab does not count', async () => {
    // Playwright pins every tab to "visible", so the tab going to the background is simulated inside the extension's own world (what the content script reads).
    const hide = v => fb(page, v ? `Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange'));` : `delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange'));`);
    await page.evaluate(() => document.querySelector('video').play()); await sleep(1500); await hide(true); await sleep(1500); const t0 = await today(page); await sleep(6500); const t1 = await today(page); assert(t1 - t0 < 1200, 'counted in background: ' + (t1 - t0));
    await hide(false); await sleep(1200); const t2 = await today(page); await sleep(7000); assert((await today(page)) - t2 >= 3000, 'did not resume');
  });
  await test('no counting while locked (gate closed)', async () => {
    await page.click('#end'); await until(() => page.locator('#gate').isVisible()); await sleep(1500); const t0 = await today(page); await sleep(4000); assert.strictEqual(await today(page), t0); await unlock(page); await page.evaluate(() => document.querySelector('video').play());
  });
  await test('daily total equals the sum of what was credited, under today\'s date key only', async () => {
    await sleep(1500); await page.evaluate(() => document.querySelector('video').pause()); await sleep(1200); const time = await stor(page, 'time'); const keys = Object.keys(time); assert.strictEqual(keys.length, 1);
    const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; assert.strictEqual(keys[0], k); assert(time[k] > 8000 && time[k] < 40000, 'total ' + time[k]);
  });
  await test('exactly one timer loop and one observer after many navigations (storage write rate)', async () => {
    await page.evaluate(() => document.querySelector('video').play()); for (let i = 0; i < 6; i++) { await page.evaluate(i => __nav('/watch?v=' + (i % 2 ? 'aaaaaaaaaaa' : 'bbbbbbbbbbb')), i); await sleep(250); }
    await sleep(1500); const n = await fb(page, `let c=0; const f=ch=>{ if(ch.time) c++; }; chrome.storage.onChanged.addListener(f); await new Promise(r=>setTimeout(r,12000)); chrome.storage.onChanged.removeListener(f); return c;`);
    assert(n >= 1 && n <= 4, 'time written ' + n + ' times in 12 s (expected ~2-3)');
  });
  await page.evaluate(() => document.querySelector('video').pause()); await sleep(800);


  console.log('\nReliability and layout');
  await test('two tabs writing at once never lose data (80 concurrent note saves across 2 tabs)', async () => {
    const p2 = await ctx.newPage(); await p2.goto(URL_ + '/watch?v=' + C); await mounted(p2); await fb(page, `await FB.storage.set("notes", {})`);
    const job = (pg, tag) => fb(pg, `await Promise.all(Array.from({length:40},(_,i)=>FB.notes.add("${C}", "${tag}"+i, i)))`);
    await Promise.all([job(page, 'a'), job(p2, 'b')]); await sleep(500); const n = (await stor(page, 'notes'))[C]; assert.strictEqual(n.length, 80, 'only ' + n.length + ' of 80 notes saved');
    await fb(page, `await FB.storage.set("notes", {})`); await p2.close();
  });
  await test('HTML in notes and titles is shown as text, never executed', async () => {
    await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(600);
    await page.evaluate(() => { window.__pwned = false; }); await fb(page, `await FB.notes.add("${A}", '<img src=x onerror="window.__pwned=true"><b>bold</b>', 4); await FB.storage.update("list", l => { l.push({id:"zzzzzzzzzzz", title:'<img src=x onerror="window.__pwned=true">', url:"x", addedAt:1, completed:false}); return l; })`);
    await until(async () => (await page.locator('#notes .note').count()) >= 1); await sleep(300);
    assert.strictEqual(await page.evaluate(() => window.__pwned), false); assert.strictEqual(await page.locator('#notes img, #list img').count(), 0); assert((await page.locator('#notes .note').first().textContent()).includes('<b>bold</b>'));
    await fb(page, `await FB.list.remove("zzzzzzzzzzz"); await FB.storage.set("notes", {})`);
  });
  await test('panel layout: inside the window, no horizontal overflow, controls do not overlap (several window sizes)', async () => {
    await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(600);
    await fb(page, `await FB.list.add("${A}", "A very long study video title that has to be shortened with an ellipsis rather than break the layout"); await FB.notes.add("${A}", "A long note ".repeat(12), 12);`); await sleep(500);
    for (const [w, h] of [[1280, 800], [1100, 700], [900, 700], [420, 760], [1280, 560]]) {
      await page.setViewportSize({ width: w, height: h }); await sleep(250);
      const r = await page.evaluate(() => { const root = document.getElementById('fb-host').shadowRoot, p = root.getElementById('panel'), b = p.getBoundingClientRect(), body = p.querySelector('.body');
        const bad = []; p.querySelectorAll('li, section, button, input, textarea').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.tagName !== 'BUTTON') bad.push(e.tagName + '.' + e.className); });
        return { l: b.left, t: b.top, r: b.right, bt: b.bottom, vw: innerWidth, vh: innerHeight, hscroll: body.scrollWidth > body.clientWidth + 1, bad }; });
      assert(r.l >= 0 && r.t >= 0 && r.r <= r.vw + 0.5 && r.bt <= r.vh + 0.5, `panel outside ${w}x${h}: ${JSON.stringify(r)}`); assert(!r.hscroll, `horizontal scroll at ${w}x${h}`); assert(!r.bad.length, `overflowing ${r.bad.join(',')} at ${w}x${h}`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  console.log('\nPersistence across a Chrome restart');
  const snap = { list: await stor(page, 'list'), notes: await stor(page, 'notes'), time: await stor(page, 'time'), vtime: await stor(page, 'vtime'), gate: await stor(page, 'gate'), settings: await stor(page, 'settings') };
  await page.evaluate(() => document.querySelector('video')?.pause()); await sleep(1000); await ctx.close();
  ctx = await launch(profile); page = ctx.pages()[0] || await ctx.newPage(); await page.goto(URL_ + '/watch?v=' + A); await mounted(page); await sleep(800);
  await test('study list, notes, timer totals, settings and session survive a restart', async () => {
    const now = { list: await stor(page, 'list'), notes: await stor(page, 'notes'), time: await stor(page, 'time'), vtime: await stor(page, 'vtime'), gate: await stor(page, 'gate'), settings: await stor(page, 'settings') };
    assert.deepStrictEqual(now.list, snap.list); assert.deepStrictEqual(now.notes, snap.notes); assert.deepStrictEqual(now.gate, snap.gate); assert.deepStrictEqual(now.settings, snap.settings);
    const k = Object.keys(snap.time)[0]; assert(now.time[k] >= snap.time[k]); assert.strictEqual(await page.locator('#gate').isVisible(), false, 'session lost');
    assert((await page.locator('#list li').count()) === snap.list.length); assert((await page.locator('#notes li').count()) === snap.notes[A].length);
  });
  await test('service worker re-arms the expiry alarm after restart', async () => { await fb(page, 'await FB.storage.set("gate",{purpose:"x1",until:Date.now()+3000}); await chrome.runtime.sendMessage({type:"gate:changed"});'); await until(async () => (await stor(page, 'gate')).until === 0, 10000); });

  console.log('\nExtension reload / orphaned scripts');
  await test('after the extension is reloaded the old page stops cleanly (one notice, no console spam)', async () => {
    await sleep(500); const before = ctx.errors.length;
    const sw = ctx.serviceWorkers()[0]; await sw.evaluate(() => chrome.runtime.reload()).catch(() => {}); await sleep(6000);
    const spam = ctx.errors.slice(before).filter(e => /Extension context invalidated|chrome\./.test(e)); assert(spam.length <= 1, spam.length + ' errors after reload: ' + spam[0]);
    assert(await page.locator('#toast').isVisible(), 'no refresh notice');
  });

  console.log('\nConsole errors');
  await test('no JavaScript errors were logged by the extension during the whole run', async () => { const mine = ctx.errors.filter(e => !/Extension context invalidated/.test(e)); assert.strictEqual(mine.length, 0, mine.slice(0, 3).join(' | ')); });
  await ctx.close(); process.exit(summary() ? 1 : 0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
