/** Q-010: a real, current 3D/live booking and its exact next-show cash.
 * Run: node front-of-house/tools/booking-journey-smoke.mjs
 * Optional: PW_EXECUTABLE_PATH, FRONT_OF_HOUSE_BASE_URL, FOH_JOURNEY_OUTPUT.
 * Only a fresh seeded career is imported; all subsequent mutations use player controls.
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { launchOptions, startStaticServer, trackPageFailures } from '../../test/static-server.mjs';
import { waitForFrontOfHouse } from '../../test/front-of-house-ready.mjs';
import { createGame, settlementFor, upfrontFor, venueSpec } from '../engine.mjs';
import { ARTISTS, INCIDENTS, SAVE_NAMESPACE, SCHEMA_VERSION } from '../data.mjs';

const server = await startStaticServer();
const route = new URL(process.env.FRONT_OF_HOUSE_BASE_URL || `${server.origin}/front-of-house/`);
// This existing route skips only the title animation. Renderer/live-service defaults stay real;
// opening-sequence acceptance is owned by its existing smoke, not by this cash journey.
route.searchParams.set('qa', 'booking-journey');
const url = route.href;
const output = process.env.FOH_JOURNEY_OUTPUT || await mkdtemp(join(tmpdir(), 'foh-journey-'));
await mkdir(output, { recursive: true });
const browser = await chromium.launch(launchOptions());
const reports = [];
const state = page => page.evaluate(() => window.__frontOfHouse.state());
const probe = page => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const money = n => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
async function tab(page, name) {
  const b = page.locator(`#panel [data-tab-name="${name}"]:visible`);
  if (await b.count()) await b.click();
}
async function fit(page) {
  const overflow = await page.evaluate(() => {
    const d = document.documentElement;
    const bad = [...document.querySelectorAll('#panel .plate, #win:not([hidden]) #win-body')]
      .filter(e => e.getClientRects().length && !e.closest('[hidden]'))
      .filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1; })
      .map(e => e.id || e.className);
    return { root: [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight], bad };
  });
  assert.deepEqual(overflow, { root: [0, 0], bad: [] });
}
try {
  for (const [width, height, theme] of [[1440, 900, 'light'], [375, 812, 'dark']]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, serviceWorkers: 'block' });
    const page = await context.newPage();
    const failures = trackPageFailures(page, new URL(url).origin);
    page.setDefaultTimeout(45_000);
    const captures = [];
    const capture = async name => {
      await fit(page);
      const current = await state(page);
      assert.equal((await probe(page)).cash, current.cash);
      assert.equal(await page.locator('#meter-cash').innerText(), money(current.cash));
      const filename = `${width}-${name}.png`;
      await page.screenshot({ path: join(output, filename) });
      captures.push({ name, phase: current.phase, cash: current.cash, image: filename });
      console.log(`${width} ${name}: ${current.phase}, bank ${money(current.cash)}`);
    };
    await page.goto(url);
    await waitForFrontOfHouse(page);
    const seed = 170;
    const code = Buffer.from(JSON.stringify({ ns: SAVE_NAMESPACE, v: SCHEMA_VERSION, savedAt: 0, state: createGame(seed) })).toString('base64');
    assert.equal(await page.evaluate(code => window.__frontOfHouse.importCode(code), code), true);
    await page.waitForFunction(() => window.__frontOfHouse.rendererStatus().active);
    if (theme === 'dark') {
      await page.locator('#menu-btn').click(); await page.locator('#theme-toggle').click(); await page.locator('#menu-btn').click();
    }
    const openingCash = (await state(page)).cash;
    await capture('01-book');
    const offer = page.locator('[data-deal="guarantee"]:visible:not([disabled])').first();
    await offer.click();
    const booked = await state(page);
    const identity = { artistId: booked.booking.artistId, deal: booked.booking.deal, venueId: booked.venue.id };
    const sameBooking = async () => {
      const s = await state(page);
      assert.deepEqual({ artistId: s.booking.artistId, deal: s.booking.deal, venueId: s.venue.id }, identity);
    };
    await tab(page, 'Actions');
    await page.locator('[data-act="starter"]:visible').click();
    await capture('02-build');
    await page.locator('[data-act="confirm-build"]:visible').click();
    const promoted = await state(page);
    const upfront = upfrontFor(promoted);
    assert.equal(promoted.cash, openingCash);
    await page.locator('[data-act="live-settings"]').click();
    assert.equal(await page.locator('#live-services').isChecked(), true);
    await page.locator('#win [data-win="close"]').first().click();
    await capture('03-promote');
    await page.reload(); await waitForFrontOfHouse(page);
    await sameBooking();
    assert.equal(upfrontFor(await state(page)), upfront);
    await page.locator('[data-act="confirm-promo"]:visible').click();
    assert.equal((await state(page)).cash, openingCash - upfront);
    await tab(page, 'Controls');
    await page.locator('[data-act="live-step"]:visible').click();
    const showCheckpoint = (await probe(page)).services;
    await page.reload(); await waitForFrontOfHouse(page);
    assert.deepEqual((await probe(page)).services, showCheckpoint);
    await sameBooking();
    await tab(page, 'Controls');
    await page.locator('[data-act="live-next"]:visible').click();
    await capture('04-show');
    // On a compact HUD the incident lives in its own tab.
    await tab(page, 'Problem');
    const incident = await state(page);
    const response = INCIDENTS[incident.show.incidentId].responses.find(r => r.cost > 0 && r.cost <= incident.cash);
    assert.ok(response, 'the journey exercises an actual paid response');
    const responseButton = page.locator(`[data-act="respond"][data-response="${response.id}"]:visible:not([disabled])`);
    await responseButton.click();
    const answered = await state(page);
    const responsePaid = openingCash - upfront - answered.cash;
    await tab(page, 'Controls');
    await page.locator('[data-act="live-next"]:visible').click();
    if ((await state(page)).phase === 'show') await page.locator('[data-act="live-next"]:visible').click();
    const unsigned = await state(page);
    assert.equal(unsigned.phase, 'settle');
    const receipt = settlementFor(unsigned);
    assert.equal(receipt.costs.incident, responsePaid);
    // Independent bridge: guarantee was prepaid at doors; do not subtract it twice.
    const revenue = receipt.ticketGross + receipt.bar;
    const artistPay = receipt.artistPay;
    const net = revenue - receipt.costs.total - artistPay;
    assert.equal(receipt.net, net);
    assert.equal(upfront + responsePaid, receipt.costs.total + artistPay);
    const afterSigning = unsigned.cash + revenue;
    assert.equal(afterSigning, openingCash + net);
    await capture('05-settle');
    assert.equal(await page.locator('.settlement-change.cash strong').innerText(), money(afterSigning));
    await page.locator('#win-body > .tabbar [data-tab-name="Ledger"]').click();
    for (const name of ['Revenue', 'Costs', 'Deal', 'Crowd']) {
      await page.locator(`[data-settlement-page="${name}"]`).click();
      await fit(page);
    }
    await page.reload(); await waitForFrontOfHouse(page);
    await sameBooking();
    assert.equal((await state(page)).cash, unsigned.cash);
    assert.deepEqual(settlementFor(await state(page)), receipt);
    await page.locator('[data-act="accept"]').evaluate(button => { button.click(); button.click(); });
    const signed = await state(page);
    assert.equal(signed.phase, 'done');
    assert.equal(signed.cash, afterSigning);
    assert.equal(signed.history.length, 1);
    assert.equal(signed.history[0].cashAfter, afterSigning);
    await page.reload(); await waitForFrontOfHouse(page);
    assert.equal((await state(page)).cash, afterSigning);
    await page.locator('[data-act="last-sheet"]').click();
    assert.equal(await page.locator('[data-act="accept"]').count(), 0);
    assert.equal(await page.locator('.settlement-change.cash strong').innerText(), money(afterSigning));
    await page.locator('#win [data-win="close"]').first().click();
    await page.locator('[data-act="next"]').click();
    const next = await state(page);
    assert.equal(next.phase, 'book');
    assert.equal(next.cash, afterSigning);
    await capture('06-next-book');
    await page.locator('[data-deal="guarantee"]:visible:not([disabled])').first().click();
    assert.equal((await state(page)).phase, 'build');
    assert.equal((await state(page)).cash, afterSigning);
    await page.reload(); await waitForFrontOfHouse(page);
    assert.equal((await state(page)).cash, afterSigning);
    assert.equal((await state(page)).history.length, 1);
    assert.deepEqual(failures, []);
    assert.equal(await page.evaluate(() => window.__frontOfHouse.rendererStatus().active), true);
    const report = { seed, browser: browser.version(), width, height, theme, renderer: await page.evaluate(() => window.__frontOfHouse.rendererStatus()), identity, artist: ARTISTS[identity.artistId].name, venue: venueSpec(booked.venue).name, openingCash, upfront, incident: INCIDENTS[answered.show.incidentId].label, responseId: answered.show.responseId, responsePaid, unsignedCash: unsigned.cash, ticketGross: receipt.ticketGross, bar: receipt.bar, artistPay, costs: receipt.costs.total, net, signingCredit: revenue, nextBookingCash: afterSigning, captures };
    reports.push(report);
    console.log(JSON.stringify(report, null, 2));
    await context.close();
  }
  await writeFile(join(output, 'journey.json'), `${JSON.stringify({ url, cases: reports }, null, 2)}\n`);
  console.log(`Booking journey passed. Evidence: ${output}`);
} finally {
  await browser.close();
  await server.close();
}
