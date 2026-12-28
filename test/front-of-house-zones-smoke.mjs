// B3 (CT-DEC-51, provisional): Festival site zones through player controls. Book a 2-day Split
// Acre weekend, place camping, vendor and staff zones in Build (pointer placement, Build undo/redo
// with the buttons and keys), choose a vendor deal in Promote, read the coverage line, open the
// gates and read the Camping, Vendors and Site zones settlement lines and the discounted overnight
// crew. Chromium 1440x900 (mouse) and 390x844 (touch, the phone layout contract). No overflow.
import assert from 'node:assert/strict'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chromium } from 'playwright'; import { startStaticServer, launchOptions, trackPageFailures } from './static-server.mjs';
import { waitForFrontOfHouse, closeFrontOfHouseWindow } from './front-of-house-ready.mjs';
import * as E from '../front-of-house/engine.mjs'; import * as D from '../front-of-house/data.mjs';
const server = await startStaticServer(), url = process.env.FRONT_OF_HOUSE_BASE_URL || `${server.origin}/front-of-house/`, output = await mkdtemp(join(tmpdir(), 'foh-zones-'));
const code = Buffer.from(JSON.stringify({ ns: D.SAVE_NAMESPACE, v: D.SCHEMA_VERSION, state: E.createGame(8) })).toString('base64');
const state = p => p.evaluate(() => __frontOfHouse.state()), view = p => p.evaluate(() => JSON.parse(render_game_to_text()));
const tab = async (p, name) => { const t = p.locator(`#panel [data-tab-name="${name}"]:visible`); if (await t.count()) await t.click(); };
async function fit(p, root = '#win:not([hidden])') {
  const bad = await p.evaluate(root => [document.documentElement, ...document.querySelectorAll(`${root},${root} .win-body,${root} button,${root} .tile`)].filter(e => e.getClientRects().length)
    .filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; })
    .map(e => ({ text: e.textContent.slice(0, 80), size: [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth] })), root);
  if (bad.length) await p.screenshot({ path: join(output, `overflow-${Date.now()}.png`) });
  assert.deepEqual(bad, []);
}
const ok = msg => console.log(`  ok ${msg}`);
const ZONES = [{ type: 'camp-zone', x: 1, y: 18, rot: 0 }, { type: 'vendor-row', x: 10, y: 10, rot: 0 }, { type: 'vendor-row', x: 26, y: 12, rot: 0 },
  { type: 'staff-zone', x: 10, y: 6, rot: 0 }, { type: 'staff-zone', x: 30, y: 12, rot: 0 }];
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const touch = width < 680, browser = await chromium.launch(launchOptions());
    try {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await context.newPage();
      const press = sel => touch ? p.locator(sel).first().tap() : p.locator(sel).first().click();
      const errors = trackPageFailures(p, new URL(url).origin);
      const shot = label => p.screenshot({ path: join(output, `${width}-${label}.png`) });
      await p.goto(url + '?live-services=0&renderer=2d'); await waitForFrontOfHouse(p);
      assert.equal(await p.evaluate(c => __frontOfHouse.importCode(c), code), true);
      for (const sel of ['#menu-btn', '#menu [data-mode="sandbox"]', '[data-venue="festival"]']) await press(sel);
      await p.waitForFunction(() => __frontOfHouse.state().venue.id === 'festival');
      await press('[data-nights="2"]');
      await press('[data-deal="guarantee"]:not([disabled]):visible');
      const booked = await state(p);
      assert.deepEqual([booked.booking.festival.version, booked.booking.festival.zonesPolicy, booked.booking.festival.vendorPlan], [2, 1, 'split'], 'new Split Acre bookings carry the zones marker');
      await tab(p, 'Actions'); await press('[data-act="starter"]');
      await tab(p, 'Tools');
      for (const type of ['camp-zone', 'vendor-row', 'staff-zone']) assert.equal(await p.locator(`#panel input[value="${type}"]`).count(), 1, type);
      await fit(p, '#panel'); await shot('build-tools');
      // One zone placed with the pointer: pick the tile, then tap or click its top-left tile on the board.
      const tile = p.locator('#panel label.tile:has(input[value="camp-zone"])');
      await (touch ? tile.tap() : tile.click());
      assert.equal((await view(p)).build.tool, 'camp-zone');
      const before = (await state(p)).venue.objects.length;
      const pt = await p.evaluate(() => __frontOfHouse.boardClientOf(1.5, 14.5));
      if (pt.clear) { if (touch) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y); }
      else await p.evaluate(() => __frontOfHouse.act({ type: 'place', object: { type: 'camp-zone', x: 1, y: 14, rot: 0 } }));
      const placed = await state(p);
      assert.equal(placed.venue.objects.length, before + 1, 'one placement adds one zone');
      assert.deepEqual(placed.venue.objects.at(-1), { type: 'camp-zone', x: 1, y: 14, rot: 0 });
      for (const o of ZONES) assert.equal(await p.evaluate(o => __frontOfHouse.act({ type: 'place', object: o }), o), true, o.type);
      const full = await state(p), site = E.festivalZonesFor(full);
      assert.deepEqual([site.camps, site.vendors, site.staff, site.staffCoverage, site.crew], [2, 2, 2, 1, 2]);
      assert.deepEqual((await view(p)).zones.site, site, 'the text view reports the same coverage');
      // Build undo/redo: the buttons and the keys step through zone placements.
      await tab(p, 'Tools');
      await press('#undo-btn');
      let undone = await state(p);
      assert.equal(undone.venue.objects.length, full.venue.objects.length - 1); assert.equal(E.festivalZonesFor(undone).staff, 1);
      assert.deepEqual((await view(p)).zones.site, E.festivalZonesFor(undone), 'undo recomputes coverage');
      await press('#redo-btn');
      assert.deepEqual((await state(p)).venue.objects, full.venue.objects, 'redo restores the compound');
      if (!touch) {
        await p.locator('#board').focus(); await p.keyboard.press('Control+z');
        assert.equal((await state(p)).venue.objects.length, full.venue.objects.length - 1);
        await p.keyboard.press('Control+Shift+Z');
        assert.deepEqual((await state(p)).venue.objects, full.venue.objects, 'Ctrl+Shift+Z redoes');
        await p.keyboard.press('Escape');
      }
      await fit(p, '#panel');
      await tab(p, 'Actions'); await press('[data-act="confirm-build"]');
      assert.equal((await state(p)).phase, 'promote');
      // Promote: one row of vendor deals and the coverage line.
      await tab(p, 'Price and ads');
      const line = await p.locator('#zone-coverage').innerText();
      const fx = E.zonesForecastFor(await state(p));
      assert.equal(line, `Camp ${Math.round(fx.campShare * 100)}% · Vendors ${Math.round(fx.vendorCoverage * 100)}% · Staff 100%`);
      assert.deepEqual(await p.locator('[data-act="vendor-plan"]').allInnerTexts(), ['Flat', 'Split', 'Curated']);
      const rows = await p.locator('.zone-deal').evaluate(e => [...e.children].map(b => Math.round(b.getBoundingClientRect().top)));
      assert.equal(new Set(rows).size, 1, 'the deal selector is one row');
      if (touch) for (const b of await p.locator('[data-act="vendor-plan"]').all()) assert.ok((await b.boundingBox()).height >= 44, 'tap targets are at least 44px');
      await press('[data-act="vendor-plan"][data-plan="curated"]');
      assert.equal((await state(p)).booking.festival.vendorPlan, 'curated');
      assert.equal(await p.getAttribute('[data-plan="curated"]', 'aria-pressed'), 'true');
      await fit(p, '#panel'); await shot('promote-zones');
      await p.reload(); await waitForFrontOfHouse(p);
      assert.equal((await state(p)).booking.festival.vendorPlan, 'curated', 'the deal survives a reload');
      await tab(p, 'Actions'); await press('#confirm-promo');
      await p.waitForFunction(() => __frontOfHouse.state().phase === 'show');
      await tab(p, 'Problem');
      await p.locator('[data-act="respond"]:not([disabled]):visible').first().click();
      await p.waitForFunction(() => ['settle', 'done'].includes(__frontOfHouse.state().phase));
      const ended = await state(p), r = E.settlementFor(ended);
      assert.ok(r.zones.income.camping > 0 && r.zones.income.vendors > 0 && r.costs.zones > 0);
      await p.waitForSelector('#win:not([hidden])');
      const sheet = await p.locator('#win').textContent();
      for (const text of ['Camping', 'Vendors', 'Site zones', money(r.zones.income.camping), money(r.zones.income.vendors), money(-r.costs.zones)]) assert.ok(sheet.includes(text), text);
      await fit(p); await shot('settlement');
      // The Weekend window prices the overnight crews after the staff compound's cut.
      await p.waitForSelector('#win [data-act="held-run-open"]:visible');
      await press('#win [data-act="held-run-open"]');
      await p.waitForSelector('#win[data-kind="held-run"]:not([hidden])');
      await press('#win [data-tab-name="Overnight"]');
      await press('#win [data-act="overnight-plan"][data-plan="full"]');
      const crew = E.overnightCostFor(ended, 'full');
      assert.ok(crew < D.FEST_WEEKEND.overnight.full.cost);
      assert.match(await p.locator('#win [data-plan="full"]').innerText(), new RegExp(money(crew).replace('$', '\\$')));
      await fit(p); await shot('overnight');
      await press('[data-act="held-run-sign"][data-overnight="full"]');
      await p.waitForFunction(() => __frontOfHouse.state().phase === 'show' && __frontOfHouse.state().show.night === 2);
      assert.equal((await state(p)).edition.log[0].overnightCost, crew);
      assert.deepEqual(errors, []);
      ok(`${width}x${height}: zones placed, undo/redo, ${line}, curated deal, camping ${money(r.zones.income.camping)}, vendors ${money(r.zones.income.vendors)}, crew ${money(crew)}`);
      await context.close();
    } finally { await browser.close(); }
  }
  console.log(`Site zones: two player journeys passed. Screenshots: ${output}`);
} finally { await server.close(); }
