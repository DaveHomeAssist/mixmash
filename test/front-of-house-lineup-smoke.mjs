// B1 (0.7.0): the Festival lineup board through player controls. Book Split Acre, draft the day by
// tap and drag, Suggest, clear, reload, open the gates and play the 12:00 to 23:00 day on the show
// clock. Chromium 1440x900 and 1024x700, WebKit 390x844 touch. No window or page scroll.
import assert from 'node:assert/strict'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chromium, webkit } from 'playwright'; import { startStaticServer, launchOptions, trackPageFailures } from './static-server.mjs';
import * as E from '../front-of-house/engine.mjs'; import * as D from '../front-of-house/data.mjs';
const server = await startStaticServer(), url = process.env.FRONT_OF_HOUSE_BASE_URL || `${server.origin}/front-of-house/`, output = await mkdtemp(join(tmpdir(), 'foh-lineup-'));
const code = Buffer.from(JSON.stringify({ ns: D.SAVE_NAMESPACE, v: D.SCHEMA_VERSION, state: E.createGame(8) })).toString('base64');
const state = p => p.evaluate(() => __frontOfHouse.state()), view = p => p.evaluate(() => JSON.parse(render_game_to_text()));
const lineup = async p => (await state(p)).booking.festival;
const day = async p => (await lineup(p)).slots.filter(s => D.FEST_UNDERCARD[s.artistId]).map(s => `${s.stage}@${s.start}:${s.artistId}`).sort();
const tab = async (p, name) => { const t = p.locator(`#panel [data-tab-name="${name}"]:visible`); if (await t.count()) await t.click(); };
async function fit(p, root = '#win:not([hidden])') {
  const bad = await p.evaluate(root => [document.documentElement, ...document.querySelectorAll(`${root},${root} .win-body,${root} button`)].filter(e => e.getClientRects().length)
    .filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; })
    .map(e => ({ text: e.textContent.slice(0, 80), size: [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth] })), root);
  if (bad.length) await p.screenshot({ path: join(output, `overflow-${Date.now()}.png`) });
  assert.deepEqual(bad, []);
}
const ok = msg => console.log(`  ok ${msg}`);
try {
  for (const [name, launcher, width, height] of [['chromium', chromium, 1440, 900], ['chromium', chromium, 1024, 700], ['webkit', webkit, 390, 844]]) {
    const touch = width < 680, browser = await launcher.launch(name === 'chromium' ? launchOptions() : {});
    try {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && name !== 'webkit' ? true : undefined, serviceWorkers: 'block' }), p = await context.newPage();
      const press = (sel) => touch ? p.locator(sel).first().tap() : p.locator(sel).first().click();
      const errors = trackPageFailures(p, new URL(url).origin);
      await p.goto(url + '?live-services=0&renderer=2d'); await p.waitForFunction(() => window.__frontOfHouse);
      assert.equal(await p.evaluate(c => __frontOfHouse.importCode(c), code), true);
      for (const sel of ['#menu-btn', '#menu [data-mode="sandbox"]', '[data-venue="festival"]']) await press(sel);
      await p.waitForFunction(() => __frontOfHouse.state().venue.id === 'festival');
      await press('[data-deal="guarantee"]:not([disabled]):visible');
      const booked = await lineup(p);
      assert.equal(booked.version, 2); assert.equal(booked.slots.length, 2, 'a new Festival booking starts with the two closers');
      assert.equal((await view(p)).stages.lineup.version, 2);
      await tab(p, 'Actions'); await press('[data-act="starter"]'); await press('[data-act="confirm-build"]');
      assert.equal((await state(p)).phase, 'promote');
      // Promote: the Lineup button opens the board with stages as rows and day slots as columns.
      await tab(p, 'Price and ads'); await tab(p, 'Forecast');
      const button = p.locator('#lineup-settings:visible');
      if (!await button.count()) await tab(p, 'Actions');
      assert.match(await p.locator('#lineup-settings').innerText(), /Lineup 0\/7/);
      await press('#lineup-settings');
      await p.waitForSelector('#win[data-kind="lineup"]:not([hidden])');
      await fit(p);
      assert.equal(await p.locator('#win .lineup-row').count(), 2);
      assert.equal(await p.locator('#win .lineup-slot').count(), 9);
      assert.equal(await p.locator('#win .lineup-slot.closer').count(), 2);
      await p.screenshot({ path: join(output, `${name}-${width}-board-empty.png`) });
      // Tap a slot, then an act.
      await press('#win [data-slot="main@750"]');
      assert.equal(await p.getAttribute('#win [data-slot="main@750"]', 'aria-pressed'), 'true');
      await press('#win [data-artist="quiet-tarmac"]');
      assert.deepEqual(await day(p), ['main@750:quiet-tarmac']);
      // A same-scene act opposite it is a visible clash.
      await press('#win [data-slot="second@780"]'); await press('#win [data-artist="kiln-avenue"]');
      assert.equal((await view(p)).stages.lineupEffects.clashes.length, 1);
      assert.match(await p.locator('#win [data-slot="second@780"]').innerText(), /Clash/);
      assert.match(await p.locator('#lineup-status').innerText(), /1 clash/);
      // Drag (pointer) or tap (touch) a different act onto the clashing slot: the clash clears.
      if (!touch) await p.locator('#win [data-artist="fennel-district"]').dragTo(p.locator('#win [data-slot="second@780"]'));
      else { await press('#win [data-slot="second@780"]'); await press('#win [data-artist="fennel-district"]'); }
      assert.deepEqual(await day(p), ['main@750:quiet-tarmac', 'second@780:fennel-district']);
      assert.equal((await view(p)).stages.lineupEffects.clashes.length, 0);
      // Moving a booked act swaps it into the target slot.
      await press('#win [data-slot="main@855"]'); await press('#win [data-artist="quiet-tarmac"]');
      assert.deepEqual(await day(p), ['main@855:quiet-tarmac', 'second@780:fennel-district']);
      // Clear one slot, then let Suggest fill the day.
      await press('#win [data-slot="main@855"]'); await press('#win [data-act="lineup-clear"]');
      assert.deepEqual(await day(p), ['second@780:fennel-district']);
      await press('#lineup-suggest');
      const fx = (await view(p)).stages.lineupEffects;
      assert.ok(fx.filled >= 5, `suggest filled ${fx.filled}`); assert.equal(fx.clashes.length, 0);
      await fit(p);
      const clippedNames = await p.locator('#win .lineup-name:visible').evaluateAll(names =>
        names.filter(name => name.scrollWidth > name.clientWidth + 1).map(name => name.textContent));
      assert.deepEqual(clippedNames, [], 'full lineup act names fit their tiles');
      await p.screenshot({ path: join(output, `${name}-${width}-board-full.png`) });
      await press('#win [data-tab-name="Day"]'); await fit(p);
      assert.match(await p.locator('#win').innerText(), /Likely attendance/);
      await p.screenshot({ path: join(output, `${name}-${width}-day.png`) });
      await press('#win [data-tab-name="Rules"]'); await fit(p);
      assert.match(await p.locator('#win').innerText(), /Gates 12:00/);
      await press('#win [data-win="close"]');
      const drafted = await day(p), upfront = E.upfrontFor(await state(p));
      assert.ok(upfront > 0);
      await p.reload(); await p.waitForFunction(() => window.__frontOfHouse);
      assert.deepEqual(await day(p), drafted, 'the draft survives a reload');
      ok(`${name} ${width}x${height}: tap, ${touch ? 'tap-move' : 'drag'}, swap, clear, clash, Suggest and reload on the lineup board`);
      // Open the gates: the day plays from 12:00 on the show clock.
      await tab(p, 'Actions');
      const before = (await state(p)).cash;
      await press('#confirm-promo');
      await p.waitForFunction(() => __frontOfHouse.state().phase === 'show');
      assert.equal((await state(p)).cash, before - upfront);
      await p.waitForFunction(() => JSON.parse(render_game_to_text()).playback?.clock);
      const clock = (await view(p)).playback.clock;
      assert.equal(clock.minutes, D.FEST_DAY.close - D.FEST_DAY.gates); assert.equal(clock.startsAt, '12:00');
      assert.ok(clock.incidentMinute >= D.FEST_DAY.doors - D.FEST_DAY.gates, 'the incident stays in the evening');
      assert.equal(await p.locator('#show-strip.day .strip-row').count(), 2);
      assert.match(await p.locator('#clock').innerText(), /^1[2-9]:\d\d$/);
      await fit(p, 'body');
      await p.screenshot({ path: join(output, `${name}-${width}-day-show.png`) });
      await tab(p, 'Controls'); await tab(p, 'Night');
      await press('#skip-btn:visible');
      await p.waitForSelector('[data-act="respond"]:visible:not([disabled])');
      assert.match(await p.locator('#clock').first().innerText(), /^(19|2[0-2]):\d\d$/);
      await press('[data-act="respond"]:visible:not([disabled])');
      if (await p.locator('#skip-curfew:visible').count()) await press('#skip-curfew:visible');
      await p.waitForFunction(() => ['settle', 'done'].includes(__frontOfHouse.state().phase) && !JSON.parse(render_game_to_text()).playback?.settlementHeld, null, { timeout: 15000 });
      const r = E.settlementFor(await state(p));
      assert.equal(r.costs.lineup, (await view(p)).stages.lineupEffects.fees);
      assert.equal(r.attendance, r.stageAccounts.main.attendance + r.stageAccounts.second.attendance);
      await p.screenshot({ path: join(output, `${name}-${width}-settle.png`) });
      assert.deepEqual(errors, []);
      ok(`${name} ${width}x${height}: a 12:00 to 23:00 day on two strip rows, evening incident, lineup fees settled once`);
      await context.close();
    } finally { await browser.close(); }
  }
  console.log(`Lineup: three player journeys passed. Screenshots: ${output}`);
} finally { await server.close(); }
