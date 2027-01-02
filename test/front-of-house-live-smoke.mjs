// Live services browser acceptance: controls, clock, reload, receipts and responsive tabs, plus the
// A2 default in every room (CT-DEC-43 A).
import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { startStaticServer, trackPageFailures } from './static-server.mjs';
import { waitForFrontOfHouse } from './front-of-house-ready.mjs';
import { createGame, settlementFor, settlementPayout } from '../front-of-house/engine.mjs';
import { SAVE_NAMESPACE, SCHEMA_VERSION } from '../front-of-house/data.mjs';

const server = await startStaticServer();
const url = process.env.FRONT_OF_HOUSE_BASE_URL || `${server.origin}/front-of-house/`;
const output = process.env.FRONT_OF_HOUSE_LIVE_SCREENSHOT_DIR || await mkdtemp(join(tmpdir(), 'foh-live-'));
await mkdir(output, { recursive: true });
const code = Buffer.from(JSON.stringify({ ns: SAVE_NAMESPACE, v: SCHEMA_VERSION, savedAt: 0, state: createGame(170) })).toString('base64');
const text = page => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const tab = async (page, name) => { const b = page.locator(`#panel [data-tab-name="${name}"]:visible`); if (await b.count()) await b.click(); };
async function fit(page) {
  const names = await page.locator('#panel .tabbar [role="tab"]').evaluateAll(nodes => nodes.map(n => n.dataset.tabName));
  for (const name of names.length ? names : [null]) {
    if (name) await tab(page, name);
    const result = await page.evaluate(() => {
      const d = document.documentElement;
      const bad = [...document.querySelectorAll('#panel .plate, #panel button, #panel select, #panel input')]
        .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
        .filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (e.classList.contains('plate') && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)); })
        .map(e => ({tag:e.tagName, classes:e.className, text:e.textContent.slice(0,35), rect:e.getBoundingClientRect().toJSON(), size:[e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]}));
      return { root: [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight], bad };
    });
    if (result.bad.length) await page.screenshot({ path: join(output, 'overflow.png') });
    assert.deepEqual(result, { root: [0, 0], bad: [] }, `${name}: ${JSON.stringify(result)}`);
  }
}
// Real-time live playback advances on animation frames, which a loaded shared runner can starve
// (CI 48140858859: WebKit 375 timed out at 30 s waiting for the 12x clock to reach the incident).
// Wait for the condition; if the live minute stops moving for `stallMs`, advance it with the
// player's own +5 min control, which runs the same stepLive path. The condition is unchanged.
async function waitForLiveProgress(page, predicate, { timeout = 120_000, stallMs = 8_000 } = {}) {
  const deadline = Date.now() + timeout;
  const minute = async () => (await text(page)).services?.minute ?? null;
  let last = await minute(), movedAt = Date.now();
  while (Date.now() < deadline) {
    try { await page.waitForFunction(predicate, null, { timeout: 2_000, polling: 250 }); return; } catch {}
    const now = await minute();
    if (now !== last) { last = now; movedAt = Date.now(); continue; }
    if (Date.now() - movedAt >= stallMs) {
      const step = page.locator('[data-act="live-step"]:visible:not([disabled])');
      if (await step.count()) await step.first().click();
      movedAt = Date.now();
    }
  }
  await page.waitForFunction(predicate, null, { timeout: 1_000 });
}

try {
  for (const [browserName, launcher] of Object.entries({ chromium, webkit })) {
    const browser = await launcher.launch();
    try {
      for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
        const context = await browser.newContext({ viewport, hasTouch: viewport.width < 500, reducedMotion: browserName === 'webkit' ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
        const page = await context.newPage(), errors = trackPageFailures(page, new URL(url).origin);
        await page.goto(`${url}?renderer=2d`);
        await waitForFrontOfHouse(page);
        assert.equal(await page.evaluate(code => window.__frontOfHouse.importCode(code), code), true);
        await page.locator('[data-deal="door"]:visible').first().click();
        await tab(page, 'Actions');
        await page.locator('[data-act="starter"]').click();
        await page.locator('[data-act="confirm-build"]').click();
        await page.locator('[data-act="live-settings"]').click();
        assert.equal(await page.locator('#live-services').isChecked(), true, 'live services is on by default (CT-DEC-43)');
        await page.locator('#live-services').check();
        await page.locator('#win [data-win="close"]').first().click();
        await page.reload(); await waitForFrontOfHouse(page);
        await page.locator('[data-act="live-settings"]').click();
        assert.equal(await page.locator('#live-services').isChecked(), true);
        await page.locator('#win [data-win="close"]').first().click();
        await fit(page);
        await page.locator('[data-act="confirm-promo"]').click();
        assert.equal((await text(page)).services.minute, 0);
        await tab(page, 'Controls');
        await page.locator('[data-act="live-worker"][data-station="gate"]').click();
        assert.equal((await text(page)).services.worker.station, null);
        await page.locator('[data-act="live-step"]').click();
        await page.locator('[data-act="live-worker"][data-station="bar"]').click();
        const before = (await text(page)).services;
        await page.reload(); await waitForFrontOfHouse(page);
        assert.deepEqual((await text(page)).services, before);
        await tab(page, 'Controls');
        await page.locator('[data-act="live-step"]').click();
        await page.selectOption('#live-speed', '1');
        await page.locator('#live-play').click();
        await waitForLiveProgress(page, () => JSON.parse(window.render_game_to_text()).services.minute >= 11);
        await page.locator('#live-play').click();
        assert.equal((await text(page)).playback.paused, true);
        await fit(page);
        await tab(page, 'Services');
        await page.screenshot({ path: join(output, `${browserName}-${viewport.width}-services.png`) });
        const unchanged = (await text(page)).services;
        await page.locator('#zoom-in').click(); await page.locator('#zoom-fit').click();
        if (viewport.width < 500) {
          await page.locator('#menu-btn').click(); await page.locator('#theme-toggle').click(); await page.locator('#menu-btn').click();
          await fit(page);
          await page.screenshot({ path: join(output, `${browserName}-${viewport.width}-dark.png`) });
        }
        assert.deepEqual((await text(page)).services, unchanged);
        await tab(page, 'Controls');
        await page.selectOption('#live-speed', '12');
        await page.locator('#live-play').click();
        await waitForLiveProgress(page, () => document.querySelector('#live-play').disabled && JSON.parse(render_game_to_text()).playback.paused);
        assert.equal(await page.locator('#live-play').isDisabled(), true);
        await page.locator('[data-act="respond"]:not([disabled]):visible').first().click();
        assert.equal((await text(page)).phase, 'show');
        await tab(page, 'Controls');
        await page.locator('[data-act="live-next"]').click();
        const closed = await text(page);
        assert.equal(closed.phase, 'show'); assert.equal(closed.services.serviceClosed, true);
        assert.ok(closed.services.inside > 0); assert.equal(closed.services.departed, 0);
        assert.equal(await page.locator('[data-act="live-worker"][data-station="gate"]').isDisabled(), true);
        await fit(page); await tab(page, 'Controls');
        await page.selectOption('#live-speed', '1'); await page.locator('#live-play').click();
        await waitForLiveProgress(page, () => JSON.parse(render_game_to_text()).services.minute >= 241);
        await page.locator('#live-play').click();
        assert.equal((await text(page)).playback.paused, true);
        assert.equal((await text(page)).phase, 'show');
        await page.locator('[data-act="live-step"]').click();
        const departing = await text(page);
        assert.ok(departing.services.departed > 0);
        assert.equal(departing.services.inside + departing.services.departed, closed.services.admitted);
        assert.equal(departing.services.cash, closed.services.cash);
        await page.reload(); await waitForFrontOfHouse(page);
        assert.deepEqual((await text(page)).services, departing.services);
        await tab(page, 'Services');
        await page.screenshot({ path: join(output, `${browserName}-${viewport.width}-departure.png`) });
        await fit(page); await tab(page, 'Controls');
        if (viewport.width >= 500) {
          await page.selectOption('#live-speed', '12'); await page.locator('#live-play').click();
          await page.waitForFunction(() => JSON.parse(render_game_to_text()).phase === 'settle');
        } else await page.locator('[data-act="live-next"]').click();
        assert.equal((await text(page)).services.inside, 0);
        assert.equal((await text(page)).phase, 'settle');
        const settled = await page.evaluate(() => window.__frontOfHouse.state());
        const result = settlementFor(settled);
        assert.equal((await text(page)).services.cash, result.ticketGross + result.bar);
        assert.ok(await page.locator('#win').textContent().then(s => s.includes('refunds')));
        const windowTabs = await page.locator('#win .tabbar [role="tab"]').evaluateAll(nodes => nodes.map(n => n.dataset.tabName));
        for (const name of windowTabs.length ? windowTabs : [null]) {
          if (name) await page.locator(`#win [data-tab-name="${name}"]`).click();
          const overflow = await page.locator('#win-body').evaluate(e => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]);
          assert.ok(overflow.every(n => n <= 1), `settlement ${name}: ${overflow}`);
        }
        await page.screenshot({ path: join(output, `${browserName}-${viewport.width}-settlement.png`) });
        await page.locator('[data-act="accept"]').click();
        const cash = (await text(page)).cash;
        assert.equal(cash, settled.cash + settlementPayout(result, settled.booking.deal));
        await page.reload(); await waitForFrontOfHouse(page);
        assert.equal((await text(page)).phase, 'done');
        assert.equal((await text(page)).cash, cash);
        assert.deepEqual(errors, []);
        await context.close();
        console.log(`  ok live ${browserName} ${viewport.width}: transfer, clock, incident, reload, cash and tabs`);
      }
    } finally { await browser.close(); }
  }
  // A2 (CT-DEC-43 A, 0.9.0): a new booking in every room opens doors with live services on by
  // default; the crew moves, the incident is answered and the live settlement signs exactly.
  {
    const { applyAction, offersFor, venueSpec } = await import('../front-of-house/engine.mjs');
    const { FESTIVAL_SUPPORT_LAYOUT } = await import('../front-of-house/data.mjs');
    const atGate = (r) => r.workers.filter((w) => w.station === 'gate').length;
    const step = (s, a) => { const r = applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
    const browser = await chromium.launch();
    try {
      for (const room of ['club', 'amphitheater', 'festival']) {
        let s = step(createGame(8, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: room });
        s = step(s, { type: 'chooseDeal', artistId: offersFor(s)[0], deal: 'guarantee', nights: 1,
          ...(room === 'festival' ? { secondId: 'hollow-census', stagePolicy: 1, festivalPolicy: 1, supportPolicy: 1, roomPolicy: 1 } : {}),
          ...(room === 'amphitheater' ? { seatingPolicy: 1, roomPolicy: 1 } : {}) });
        s = step(s, { type: 'setLayout', objects: [...venueSpec(s.venue).starter, ...(room === 'festival' ? FESTIVAL_SUPPORT_LAYOUT : [])] });
        s = step(s, { type: 'confirmBuild' });
        const roomCode = Buffer.from(JSON.stringify({ ns: SAVE_NAMESPACE, v: SCHEMA_VERSION, savedAt: 0, state: s })).toString('base64');
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        const page = await context.newPage(), errors = trackPageFailures(page, new URL(url).origin);
        await page.goto(`${url}?renderer=2d`); await waitForFrontOfHouse(page);
        assert.equal(await page.evaluate(c => window.__frontOfHouse.importCode(c), roomCode), true);
        assert.equal((await text(page)).phase, 'promote', room);
        await page.locator('[data-act="live-settings"]').click();
        assert.equal(await page.locator('#live-services').isChecked(), true, `${room}: live services is on by default`);
        await page.locator('#win [data-win="close"]').first().click();
        await page.locator('[data-act="confirm-promo"]').click();
        assert.equal((await text(page)).services.minute, 0, room);
        await tab(page, 'Controls');
        const posted = atGate((await text(page)).services);
        await page.locator('[data-act="live-worker"][data-station="gate"]').first().click();
        await page.locator('[data-act="live-step"]').click();
        assert.ok(atGate((await text(page)).services) > posted, `${room}: a worker reached admission`);
        const crewAfter = (await text(page)).services.workers;
        await page.reload(); await waitForFrontOfHouse(page);
        assert.deepEqual((await text(page)).services.workers, crewAfter, `${room}: reload keeps every worker's post`);
        await tab(page, 'Controls');
        await page.locator('[data-act="live-next"]').click();
        await page.locator('[data-act="respond"]:not([disabled]):visible').first().click();
        await tab(page, 'Services');
        await page.screenshot({ path: join(output, `room-${room}-services.png`) });
        await tab(page, 'Controls');
        if ((await text(page)).phase === 'show') await page.locator('[data-act="live-next"]').click();
        await page.waitForFunction(() => JSON.parse(render_game_to_text()).phase === 'settle');
        const settled = await page.evaluate(() => window.__frontOfHouse.state());
        const result = settlementFor(settled), live = (await text(page)).services;
        assert.equal(live.serviceClosed ?? live.closed, true, room);
        assert.equal(result.bar, live.barCash, `${room}: bar money is the served bar`);
        assert.equal(live.ticketCash, 0, `${room}: tickets settle on the room's own sale rules`);
        await page.locator('[data-act="accept"]').click();
        assert.equal((await text(page)).cash, settled.cash + settlementPayout(result, settled.booking.deal), room);
        assert.deepEqual(errors, [], room);
        await context.close();
        console.log(`  ok live ${room}: on by default, crew move, reload, incident and exact signing`);
      }
      // KI-15 (show.services v2): a Festival lineup day runs its own clock from 12:00 with a gate and a
      // bar queue per stage, and each worker is sent on their own.
      for (const viewport of [{ width: 1024, height: 700 }, { width: 1440, height: 900 }, { width: 375, height: 812 }, { width: 390, height: 844 }]) {
        let s = step(createGame(8, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: 'festival' });
        s = step(s, { type: 'chooseDeal', artistId: offersFor(s)[0], deal: 'guarantee', nights: 1, secondId: 'hollow-census',
          stagePolicy: 1, festivalPolicy: 2, zonesPolicy: 1, supportPolicy: 1, roomPolicy: 1, curfewPolicy: 1 });
        s = step(s, { type: 'setLayout', objects: [...venueSpec(s.venue).starter, ...FESTIVAL_SUPPORT_LAYOUT, { type: 'staff-zone', x: 10, y: 6, rot: 0 }, { type: 'staff-zone', x: 30, y: 12, rot: 0 }] });
        s = step(s, { type: 'confirmBuild' });
        s = step(s, { type: 'draftLineup', slots: [{ stage: 'main', start: 750, artistId: 'quiet-tarmac' }, { stage: 'second', start: 780, artistId: 'fennel-district' }] });
        const dayCode = Buffer.from(JSON.stringify({ ns: SAVE_NAMESPACE, v: SCHEMA_VERSION, savedAt: 0, state: s })).toString('base64');
        const at = `lineup day ${viewport.width}`;
        const context = await browser.newContext({ viewport, hasTouch: viewport.width < 500, serviceWorkers: 'block' });
        const page = await context.newPage(), errors = trackPageFailures(page, new URL(url).origin);
        await page.goto(`${url}?renderer=2d`); await waitForFrontOfHouse(page);
        assert.equal(await page.evaluate(c => window.__frontOfHouse.importCode(c), dayCode), true);
        await page.locator('[data-act="confirm-promo"]').click();
        const opened = (await text(page)).services;
        assert.equal(opened.lines.length, 2, at); assert.ok(opened.workers.length > 2, at);
        assert.equal(await page.locator('#clock').textContent(), '12:00', at);
        await fit(page); await tab(page, 'Controls');
        const crew = page.locator('#live-crew'), send = (stage, station) => page.locator(`[data-act="live-worker"][data-stage="${stage}"][data-station="${station}"]`);
        const mover = opened.workers.find((w) => w.station === 'bar');
        await crew.selectOption(String(mover.id));
        assert.equal(await send(mover.line, 'bar').isDisabled(), true, `${at}: the worker is already there`);
        const line = mover.line === 'main' ? 'second' : 'main';
        await send(line, 'gate').click();
        const sent = (await text(page)).services.workers;
        assert.equal(sent[mover.id].destination, 'gate', at); assert.equal(sent[mover.id].line, line, at);
        assert.deepEqual(sent.filter((w) => w.id !== mover.id), opened.workers.filter((w) => w.id !== mover.id), `${at}: nobody else moved`);
        for (let i = 0; i < 3; i++) await page.locator('[data-act="live-step"]').click();
        assert.equal((await text(page)).services.workers[mover.id].station, 'gate', `${at}: the worker arrived`);
        await fit(page);
        await tab(page, 'Controls'); await page.screenshot({ path: join(output, `lineup-${viewport.width}-controls.png`) });
        const before = (await text(page)).services;
        await page.reload(); await waitForFrontOfHouse(page);
        assert.deepEqual((await text(page)).services, before, `${at}: reload`);
        await tab(page, 'Controls'); await page.locator('[data-act="live-next"]').click();
        assert.ok((await text(page)).services.minute > 420, `${at}: the incident falls in the evening`);
        await fit(page); await tab(page, 'Problem');
        await page.locator('[data-act="respond"]:not([disabled]):visible').first().click();
        await tab(page, 'Services'); await page.screenshot({ path: join(output, `lineup-${viewport.width}-services.png`) });
        await tab(page, 'Controls');
        if ((await text(page)).phase === 'show') await page.locator('[data-act="live-next"]').click();
        await page.waitForFunction(() => JSON.parse(render_game_to_text()).phase === 'settle');
        const day = await page.evaluate(() => window.__frontOfHouse.state()), live = (await text(page)).services;
        assert.equal(live.minute, 660, `${at}: closed at 23:00`);
        for (const key of ['admitted', 'barServed', 'barLost']) assert.equal(live.lines.reduce((n, l) => n + l[key], 0), live[key], `${at}: stage ${key}`);
        assert.equal(settlementFor(day).bar, live.barCash, at);
        assert.deepEqual(errors, [], at);
        await context.close();
        console.log(`  ok live ${at}: stage queues, one worker sent, reload, incident, close`);
      }
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
console.log(`Live services: 4 browser/viewport journeys, 3 rooms and 4 lineup days passed. Screenshots: ${output}`);
