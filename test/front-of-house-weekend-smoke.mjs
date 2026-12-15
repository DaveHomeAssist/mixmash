// B2 (0.8.0): Festival weekends through player controls. Book Split Acre for 3 days, play each day,
// choose overnight crews in the Weekend window, reload between days, sign the weekend receipt; and
// cancel a weekend after its first day. Chromium 1440x900 and 1024x700, WebKit 390x844 touch.
// No window or page scroll. Reduced motion opens the incident and the settlement at once.
import assert from 'node:assert/strict'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chromium, webkit } from 'playwright'; import { startStaticServer, launchOptions, trackPageFailures } from './static-server.mjs';
import { waitForFrontOfHouse, closeFrontOfHouseWindow } from './front-of-house-ready.mjs';
import * as E from '../front-of-house/engine.mjs'; import * as D from '../front-of-house/data.mjs';
const server = await startStaticServer(), url = process.env.FRONT_OF_HOUSE_BASE_URL || `${server.origin}/front-of-house/`, output = await mkdtemp(join(tmpdir(), 'foh-weekend-'));
const code = Buffer.from(JSON.stringify({ ns: D.SAVE_NAMESPACE, v: D.SCHEMA_VERSION, state: E.createGame(8) })).toString('base64');
const state = p => p.evaluate(() => __frontOfHouse.state()), view = p => p.evaluate(() => JSON.parse(render_game_to_text()));
const tab = async (p, name) => { const t = p.locator(`#panel [data-tab-name="${name}"]:visible`); if (await t.count()) await t.click(); };
async function fit(p, root = '#win:not([hidden])') {
  const bad = await p.evaluate(root => [document.documentElement, ...document.querySelectorAll(`${root},${root} .win-body,${root} button`)].filter(e => e.getClientRects().length)
    .filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; })
    .map(e => ({ text: e.textContent.slice(0, 80), size: [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth] })), root);
  if (bad.length) await p.screenshot({ path: join(output, `overflow-${Date.now()}.png`) });
  assert.deepEqual(bad, []);
}
const ok = msg => console.log(`  ok ${msg}`);
const cases = [
  ['chromium', chromium, 1440, 900, 3, ['full', 'skeleton']],
  ['chromium', chromium, 1024, 700, 2, ['cancel']],
  ['webkit', webkit, 390, 844, 3, ['standard', 'cancel']],
];
try {
  for (const [name, launcher, width, height, days, plan] of cases) {
    const touch = width < 680, browser = await launcher.launch(name === 'chromium' ? launchOptions() : {});
    try {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await context.newPage();
      const press = sel => touch ? p.locator(sel).first().tap() : p.locator(sel).first().click();
      const errors = trackPageFailures(p, new URL(url).origin);
      const shot = label => p.screenshot({ path: join(output, `${name}-${width}-${label}.png`) });
      await p.goto(url + '?live-services=0&renderer=2d'); await waitForFrontOfHouse(p);
      assert.equal(await p.evaluate(c => __frontOfHouse.importCode(c), code), true);
      for (const sel of ['#menu-btn', '#menu [data-mode="sandbox"]', '[data-venue="festival"]']) await press(sel);
      await p.waitForFunction(() => __frontOfHouse.state().venue.id === 'festival');
      // Book: 1, 2 or 3 days; the offer card quotes the per-day cancellation.
      assert.deepEqual(await p.locator('[data-act="nights"]').allInnerTexts(), ['1 day', '2 days', '3 days']);
      await press(`[data-nights="${days}"]`);
      assert.match(await p.locator('#panel').innerText(), /Same lineup daily · cancel: 25% per unplayed day/);
      await fit(p, '#panel');
      await press('[data-deal="guarantee"]:not([disabled]):visible');
      const booked = await state(p);
      assert.equal(booked.booking.run.nights, days); assert.equal(booked.booking.festival.version, 2);
      assert.equal(booked.booking.run.ask, booked.booking.terms.ask + booked.booking.secondTerms.ask);
      await tab(p, 'Actions'); await press('[data-act="starter"]'); await press('[data-act="confirm-build"]');
      assert.equal((await state(p)).phase, 'promote');
      // Draft the day with Suggest, then open the gates on day 1.
      const lineup = p.locator('#lineup-settings:visible'); if (!await lineup.count()) await tab(p, 'Actions');
      await press('#lineup-settings'); await p.waitForSelector('#win[data-kind="lineup"]:not([hidden])');
      await press('#lineup-suggest'); await closeFrontOfHouseWindow(p);
      await tab(p, 'Actions'); await press('#confirm-promo');
      await p.waitForFunction(() => __frontOfHouse.state().phase === 'show');
      for (let day = 1; ; day += 1) {
        assert.match(await p.locator('#panel .eyebrow').first().textContent(), new RegExp(`Day ${day} of ${days}`));
        assert.equal((await view(p)).weekend.day, day);
        if (day === 2) {
          await p.reload(); await waitForFrontOfHouse(p);
          assert.equal((await state(p)).edition.day, 2, 'the weekend survives a reload between days');
          assert.match(await p.locator('#panel .eyebrow').first().textContent(), /Day 2 of/);
        }
        await tab(p, 'Problem');
        await p.locator('[data-act="respond"]:not([disabled]):visible').first().click();
        await p.waitForFunction(() => ['settle', 'done'].includes(__frontOfHouse.state().phase));
        const ended = await state(p), r = E.settlementFor(ended);
        assert.ok(r, 'the day settles');
        if (day === days) {
          await p.waitForSelector('#win [data-act="accept"]:visible');
          await p.locator('#win [data-act="accept"]').click();
          const done = await state(p);
          assert.equal(done.phase, 'done'); assert.equal(done.edition.log.length, days);
          break;
        }
        await p.waitForSelector('#win [data-act="held-run-open"]:visible');
        await p.locator('#win [data-act="held-run-open"]').click();
        await p.waitForSelector('#win[data-kind="held-run"]:not([hidden])');
        assert.match(await p.locator('#win').innerText(), /Weekend/);
        for (const t of ['Days', 'Rules', 'Cancel', 'Overnight']) { await press(`#win [data-tab-name="${t}"]`); await fit(p); }
        const choice = plan[day - 1];
        if (choice === 'cancel') {
          const q = E.heldRunFor(ended);
          await press('#win [data-tab-name="Cancel"]'); await fit(p); await shot(`day${day}-cancel`);
          await press('[data-act="held-run-sign"][data-cancel="true"]');
          const done = await state(p);
          assert.equal(done.phase, 'done'); assert.equal(done.show.cancelled, true);
          assert.equal(done.cash, ended.cash + E.settlementPayout(r, ended.booking.deal) - q.penalty);
          assert.equal(E.weekendSettlement(done).unplayed, days - day);
          ok(`${name} ${width}x${height}: cancelled the ${days}-day weekend after day ${day} for $${q.penalty}`);
          break;
        }
        await press(`#win [data-act="overnight-plan"][data-plan="${choice}"]`);
        assert.equal(await p.getAttribute(`#win [data-plan="${choice}"]`, 'aria-pressed'), 'true');
        const tomorrow = (await view(p)).weekend.tomorrow;
        assert.equal(tomorrow.plan, choice); assert.equal(tomorrow.day, day + 1);
        assert.match(await p.locator('#win .weekend-carry').innerText(), new RegExp(`Day ${day + 1}`));
        await fit(p); await shot(`day${day}-overnight-${choice}`);
        const opening = E.upfrontFor(ended);
        await press(`[data-act="held-run-sign"][data-overnight="${choice}"]`);
        await p.waitForFunction(n => __frontOfHouse.state().phase === 'show' && __frontOfHouse.state().show.night === n, day + 1);
        const next = await state(p);
        assert.equal(next.cash, ended.cash + E.settlementPayout(r, ended.booking.deal) - opening - tomorrow.cost);
        assert.deepEqual(next.edition.carry, tomorrow.carry);
        assert.deepEqual(next.reputation, ended.reputation, 'reputation waits for the end of the weekend');
        await fit(p, 'body'); if (day === 1) await shot('day2-show');
      }
      // The weekend receipt from the menu: one row per played day and the weekend total.
      const done = await state(p), totals = E.weekendSettlement(done);
      await p.locator('#win [data-win="close"]').click().catch(() => {});
      await press('#menu-btn'); assert.equal(await p.locator('#held-run-menu').innerText(), 'Weekend'); await press('#held-run-menu');
      await press('#win [data-tab-name="Days"]'); await fit(p);
      assert.equal(await p.locator('#win .weekend-days tbody tr').count(), totals.played);
      await shot('weekend-receipt');
      await closeFrontOfHouseWindow(p);
      await p.reload(); await waitForFrontOfHouse(p);
      assert.deepEqual(E.weekendSettlement(await state(p)), totals, 'the signed weekend survives a reload');
      await press('[data-act="history"]');
      assert.match(await p.locator('#win-body').innerText(), new RegExp(`day 1/${days}`));
      await closeFrontOfHouseWindow(p);
      await press('[data-act="next"]');
      assert.equal((await state(p)).edition, undefined);
      assert.deepEqual(errors, []);
      ok(`${name} ${width}x${height}: ${days}-day weekend, ${plan.join(' then ')}, reload between days, receipt ${totals.played} day(s), net $${totals.total}`);
      await context.close();
    } finally { await browser.close(); }
  }
  console.log(`Weekend: three player journeys passed. Screenshots: ${output}`);
} finally { await server.close(); }
