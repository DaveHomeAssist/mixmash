// Empires test-only debug bridge (mixmash #233, aoe2-clone
// docs/web_shell_bridge.md "Debug bridge"), driven against the published
// engine at desktop, phone portrait and phone landscape:
//   start a match, select a villager, confirm the build menu, preview and
//   place a house, read state, then end the match for real with finish
//   (victory), rematch, and end the fresh match with a real defeat.
// The end screens here come from the engine's own end path, not the stand-in
// engine (window.__stubEngine) that section 5 of empires-shell-smoke.mjs uses.
//
// Usage: node test/empires-debug-smoke.mjs   (EMPIRES_BASE_URL to test a deploy)
// empires-shell-smoke.mjs also runs it (npm run smoke:mobile), on its browser.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { startStaticServer } from './static-server.mjs';
const require = createRequire(import.meta.url);
const assert = require('node:assert/strict');
const fs = require('node:fs');

export const DEBUG_VIEWS = [
  { viewport: { width: 1280, height: 800 } },
  { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
];

function call(page, method, ...args) {
  // Resolves with the engine reply, or { error, detail } when the call rejects.
  return page.evaluate(([m, a]) => window.__empires.debug[m](...a).then(
    (r) => r,
    (e) => ({ ok: false, error: e.code, detail: e.detail || '', message: e.message }),
  ), [method, args]);
}

export async function runDebugBridgeChecks(browser, url, output) {
  fs.mkdirSync(output, { recursive: true });
  const debugUrl = `${url}${url.includes('?') ? '&' : '?'}debug=1`;
  for (const view of DEBUG_VIEWS) {
    const label = `${view.viewport.width}x${view.viewport.height}`;
    const touch = !!view.hasTouch;
    const input = touch ? 'touch' : 'mouse';
    const context = await browser.newContext(view);
    await context.addInitScript(() => localStorage.setItem('empires.shortcutsSeen.v1', '1'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(debugUrl, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.evaluate(() => typeof (window.__empires && window.__empires.debug)), 'object', `${label}: ?debug=1 exposes window.__empires.debug`);
    assert.equal(await page.evaluate(() => window.Module.empiresShell.debug), 1, `${label}: the page asks the engine for the debug bridge`);
    await page.waitForFunction(() => window.__empiresShell && window.__empiresShell.mode === 'bridge' && !document.getElementById('lobby').hidden, null, { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.__empires.debug.available()), true, `${label}: the engine answers debug requests`);

    // Lobby: only state is allowed.
    const early = await call(page, 'selectNearest', 'villager');
    assert.equal(early.error, 'wrong-phase', `${label}: selecting in the lobby is wrong-phase`);
    const lobbyState = await call(page, 'state');
    assert.equal(lobbyState.ok, true, `${label}: state works in the lobby`);
    assert.equal(lobbyState.state.phase, 'lobby');

    // Start a real match from the design lobby.
    await page.locator('#lobby-start').click();
    await page.locator('#hud').waitFor({ state: 'visible', timeout: 20000 });
    let s = await call(page, 'state');
    assert.equal(s.state.phase, 'playing', `${label}: match running`);
    assert.ok(Array.isArray(s.state.debug.entities) && s.state.debug.entities.length > 0, `${label}: replies list entities`);

    // Select a villager: the build menu opens in the engine and in the HUD.
    const sel = await call(page, 'selectNearest', 'villager', { anchor: 'town-center' });
    assert.equal(sel.ok, true, `${label}: selectNearest villager ${sel.error || ''}`);
    assert.equal(sel.state.menu, 'build', `${label}: a villager opens the build menu`);
    assert.equal(sel.state.selection.type, 'villager');
    assert.equal(sel.state.debug.selectionIds.length, 1);
    const villager = sel.state.debug.selectionTiles[0];
    await page.waitForFunction(() => /build menu/i.test(document.getElementById('hud-actions-title').textContent), null, { timeout: 5000 });
    assert.ok(await page.locator('#hud-actions button', { hasText: /house/i }).first().isVisible(), `${label}: House button in the HUD`);
    await page.screenshot({ path: `${output}/7-debug-${label}-build-menu.png` });

    // Preview and place a house next to the villager.
    const before = await call(page, 'state', 'house');
    const woodBefore = before.state.you.wood;
    const housesBefore = before.state.debug.entities.length;
    let placed = null;
    const tried = [];
    for (const [dx, dy] of [[2, 2], [3, 0], [0, 3], [-3, 0], [0, -3], [4, 4]]) {
      const x = villager.x + dx, y = villager.y + dy;
      const pv = await call(page, 'previewBuild', 'house', { x, y, input });
      assert.equal(pv.ok, true, `${label}: previewBuild house ${pv.error || ''} ${pv.detail || ''}`);
      assert.equal(pv.state.placing && pv.state.placing.type, 'house', `${label}: house preview up`);
      assert.deepEqual(pv.state.debug.placingTile, { x, y }, `${label}: preview on the asked tile`);
      assert.equal(pv.state.debug.touchInput, touch, `${label}: preview input is ${input}`);
      if (!placed) {
        await page.locator('#hud-actions-title').waitFor({ state: 'visible' });
        await page.screenshot({ path: `${output}/7-debug-${label}-preview.png` });
      }
      const pl = await call(page, 'place', x, y, { input });
      tried.push(`${x},${y}:${pl.ok ? 'ok' : pl.error + ' ' + pl.detail}`);
      if (pl.ok) { placed = pl; break; }
      assert.equal(pl.error, 'invalid-tile', `${label}: only a blocked tile may refuse the house (${pl.error})`);
    }
    assert.ok(placed, `${label}: a house was placed (${tried.join('; ')})`);
    assert.equal(placed.state.toast, 'HOUSE ORDERED', `${label}: engine toast`);
    assert.equal(placed.state.placing, null, `${label}: preview cleared after placing`);
    await page.waitForFunction(() => /house ordered/i.test(document.getElementById('hud-toast').textContent), null, { timeout: 5000 });
    await page.screenshot({ path: `${output}/7-debug-${label}-placed.png` });
    // The order is queued for the villager; the engine takes the wood (and
    // lays the foundation) when it starts building, so wait for either.
    let built = null;
    for (let i = 0; i < 40 && !built; i++) {
      const h = await call(page, 'state', 'house');
      if (h.state.you.wood < woodBefore || h.state.debug.entities.length > housesBefore) built = h;
      else await page.waitForTimeout(250);
    }
    assert.ok(built, `${label}: the ordered house was started (wood ${woodBefore}, houses ${housesBefore})`);

    s = await call(page, 'state', 'villager');
    assert.equal(s.ok, true);
    assert.ok(s.state.debug.entities.every((e) => e.type === 'villager'), `${label}: state filters by type`);
    assert.equal(s.state.debug.entitiesTruncated, false);

    // A real victory through the engine's end path.
    const win = await call(page, 'finish', 'victory');
    assert.equal(win.ok, true, `${label}: finish victory ${win.error || ''}`);
    assert.equal(win.state.phase, 'over');
    assert.equal(win.state.result, 'victory');
    assert.equal(win.state.winner, win.state.local);
    assert.deepEqual(win.state.players.map((p) => p.alive), win.state.players.map((p) => p.id === win.state.local), `${label}: only the local player is alive after victory`);
    await page.locator('#match-end').waitFor({ state: 'visible', timeout: 10000 });
    assert.equal(await page.locator('#end-title').textContent(), 'Victory', `${label}: victory scroll`);
    await page.screenshot({ path: `${output}/7-debug-${label}-victory.png` });
    const twice = await call(page, 'finish', 'defeat');
    assert.equal(twice.error, 'already-over', `${label}: a second finish is already-over`);

    // Rematch: a fresh match, ended with a real defeat.
    await page.locator('#end-again').click();
    await page.locator('#hud').waitFor({ state: 'visible', timeout: 20000 });
    s = await call(page, 'state');
    assert.equal(s.state.phase, 'playing', `${label}: rematch is running`);
    assert.ok(s.state.players.every((p) => p.alive), `${label}: everyone alive in the fresh match`);
    const lose = await call(page, 'finish', 'defeat');
    assert.equal(lose.ok, true, `${label}: finish defeat ${lose.error || ''}`);
    assert.equal(lose.state.result, 'defeat');
    assert.notEqual(lose.state.winner, lose.state.local);
    assert.equal(lose.state.players.find((p) => p.id === lose.state.local).alive, false, `${label}: local player eliminated`);
    await page.locator('#match-end').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('end-title').textContent === 'Defeat', null, { timeout: 5000 });
    await page.screenshot({ path: `${output}/7-debug-${label}-defeat.png` });

    const bogus = await call(page, 'send', 'no-such-command');
    assert.equal(bogus.error, 'unknown-command');
    assert.deepEqual(errors, [], `${label}: no page errors`);
    console.log(`empires debug bridge ${label}: select, build menu, place (${tried.at(-1)}), victory, defeat`);
    await context.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const output = process.env.EMPIRES_OUTPUT || '/tmp/empires-shell-smoke';
  let server, browser;
  (async () => {
    try {
      server = process.env.EMPIRES_BASE_URL ? null : await startStaticServer();
      const url = process.env.EMPIRES_BASE_URL || `${server.origin}/empires/`;
      browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
      await runDebugBridgeChecks(browser, url, output);
      console.log('empires debug smoke: ok');
    } finally {
      try { await browser?.close(); } finally { await server?.close(); }
    }
  })().catch((error) => { console.error(error); process.exitCode = 1; });
}
