/**
 * Q-002: MIXMASH (/play/) pauses a live match when the tab is hidden and stays
 * paused when the tab comes back, so play never restarts unasked. A touch-only
 * player resumes with a tap on the stage ("Tap to resume"); keyboard resumes
 * with P. A match the player had already paused stays paused.
 *
 *   node test/play-hidden-pause-smoke.mjs
 *   SMOKE_BASE_URL=https://mixmash.games/ node test/play-hidden-pause-smoke.mjs   # live readback
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startStaticServer, launchOptions, stubCloudflareAnalytics } from './static-server.mjs';

const live = process.env.SMOKE_BASE_URL;
const server = live ? null : await startStaticServer();
const origin = live ? new URL(live).origin : server.origin;
const browser = await chromium.launch(launchOptions());

const read = (page) => page.evaluate(() => {
  const s = JSON.parse(window.render_game_to_text());
  return { mode: s.mode, frame: s.frame, hidden: document.hidden };
});
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
const wait = (page, ms) => page.waitForTimeout(ms);

async function openMatch(touch) {
  const context = await browser.newContext(touch
    ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }
    : { viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await stubCloudflareAnalytics(context);
  const page = await context.newPage();
  await page.goto(origin + '/play/', { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render_game_to_text === 'function');
  await wait(page, 500);
  assert.equal((await read(page)).mode, 'title');
  await page.keyboard.press('KeyQ'); // Quick Fight
  await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).mode === 'playing');
  await wait(page, 500);
  return { context, page };
}

try {
  // Keyboard / desktop: hide pauses, return stays paused, P resumes.
  {
    const { context, page } = await openMatch(false);
    const before = await read(page);
    assert.equal(before.mode, 'playing');

    await setHidden(page, true);
    await wait(page, 300);
    const hidden = await read(page);
    assert.equal(hidden.mode, 'paused', 'hiding the tab pauses the match');

    await setHidden(page, false);
    await wait(page, 1200);
    const back = await read(page);
    assert.equal(back.mode, 'paused', 'coming back leaves the match paused');
    assert.equal(back.frame, hidden.frame, 'no game frames advance while paused after return');

    await page.keyboard.press('KeyP');
    await wait(page, 600);
    const resumed = await read(page);
    assert.equal(resumed.mode, 'playing', 'P resumes the paused match');
    assert.ok(resumed.frame > back.frame, 'play advances after resuming');

    // A match the player paused on purpose stays paused through a hide and show.
    await page.keyboard.press('KeyP');
    await wait(page, 200);
    assert.equal((await read(page)).mode, 'paused');
    await setHidden(page, true);
    await wait(page, 200);
    await setHidden(page, false);
    await wait(page, 600);
    assert.equal((await read(page)).mode, 'paused', 'an already paused match stays paused');
    await context.close();
  }

  // Touch: hide pauses, return stays paused, a tap on the stage resumes.
  {
    const { context, page } = await openMatch(true);
    await setHidden(page, true);
    await wait(page, 300);
    const hidden = await read(page);
    assert.equal(hidden.mode, 'paused', 'touch: hiding the tab pauses the match');

    await setHidden(page, false);
    await wait(page, 1200);
    const back = await read(page);
    assert.equal(back.mode, 'paused', 'touch: coming back leaves the match paused');
    assert.equal(back.frame, hidden.frame, 'touch: no game frames advance while paused after return');

    const box = await page.locator('canvas').first().boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await wait(page, 600);
    const tapped = await read(page);
    assert.equal(tapped.mode, 'playing', 'touch: tapping the stage resumes');
    assert.ok(tapped.frame > back.frame, 'touch: play advances after the tap');
    await context.close();
  }

  console.log('play-hidden-pause-smoke: ok');
} finally {
  await browser.close();
  if (server) await server.close?.();
}
