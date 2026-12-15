/** Front of House 0.5.0 show clock: a night runs on one clock (one game minute per second at 1x,
 * four minutes doors to curfew) with Play/Pause, 1x/2x/4x and Skip to next decision; the clock
 * pauses itself at the incident; after the answer the night plays on to curfew with Skip to
 * curfew beside Open the settlement; Space, [, ] and N work in the show; the speed is remembered
 * in the device preferences, not the save; a hidden tab hands its time back; reduced motion opens
 * the incident at once. Chromium 1440x900 and WebKit 390x844 touch; no page scroll at 390x844,
 * 375x812 and 360x780. Never waits for a natural show end. */
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { launchOptions, startStaticServer, trackPageFailures } from './static-server.mjs';
import { waitForDealChoice, waitForFrontOfHouse } from './front-of-house-ready.mjs';
import { PAD_BUTTONS } from '../front-of-house/controls.mjs';

const server = await startStaticServer();
const url = `${server.origin}/front-of-house/?live-services=0&renderer=2d`;
const ok = (name) => console.log(`  ok  ${name}`);
const PHONES = [[390, 844], [375, 812], [360, 780]];

async function open(browser, options = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', ...options });
  const page = await context.newPage();
  const failures = trackPageFailures(page, server.origin);
  await page.goto(url);
  await waitForFrontOfHouse(page);
  return { context, page, failures };
}
const playback = async (page) => JSON.parse(await page.evaluate(() => window.render_game_to_text())).playback;
const press = (page, sel, touch) => (touch ? page.locator(sel).tap() : page.click(sel));
// Book the opener with a guarantee, take the Suggested layout and open the doors.
async function toShow(page, touch = false) {
  await (await waitForDealChoice(page))[touch ? 'tap' : 'click']();
  const actions = page.locator('#panel .tabbar [role="tab"]', { hasText: 'Actions' });
  if (await actions.count()) await actions[touch ? 'tap' : 'click']();
  await press(page, '[data-act="starter"]', touch);
  await press(page, '[data-act="confirm-build"]', touch);
  await press(page, '[data-act="confirm-promo"]', touch);
  assert.equal(JSON.parse(await page.evaluate(() => window.render_game_to_text())).phase, 'show');
}
// Wait until the clock has moved past a minute (headless frames can be slow, so poll the state).
const until = (page, test, timeout = 15000) => page.waitForFunction(test, null, { timeout, polling: 50 });
async function noScroll(page, label) {
  const m = await page.evaluate(() => ({
    x: document.scrollingElement.scrollWidth - innerWidth, y: document.scrollingElement.scrollHeight - innerHeight,
    sx: scrollX, sy: scrollY,
    panels: [...document.querySelectorAll('.panel, .plate')].filter((n) => n.getClientRects().length && n.scrollHeight - n.clientHeight > 1 && getComputedStyle(n).overflowY !== 'visible').map((n) => n.className),
  }));
  assert.ok(m.x <= 0 && m.y <= 0 && m.sx === 0 && m.sy === 0, `${label}: the page doesn't scroll (${JSON.stringify(m)})`);
  assert.deepEqual(m.panels, [], `${label}: no panel scrolls`);
}

// ---------------------------------------------------------------------------------------------
// Chromium 1440x900: controls, keys, auto-pause, skip, wind-down, remembered speed, hidden tab.
const chrome = await chromium.launch(launchOptions());
{
  const { context, page, failures } = await open(chrome, { viewport: { width: 1440, height: 900 } });
  await toShow(page);
  for (const sel of ['#show-play', '[data-act="show-speed"][data-speed="1"]', '[data-act="show-speed"][data-speed="2"]', '[data-act="show-speed"][data-speed="4"]', '#skip-btn', '#show-strip']) {
    assert.equal(await page.isVisible(sel), true, `${sel} is on the Show card`);
  }
  assert.equal(await page.textContent('#skip-btn'), 'Skip to next decision');
  assert.equal(await page.getAttribute('[data-act="show-speed"][data-speed="1"]', 'aria-pressed'), 'true', 'a fresh browser plays at 1x');
  let p = await playback(page);
  assert.equal(p.clock.speed, 1);
  assert.equal(p.clock.endMinute, 240);
  const incidentMinute = p.clock.incidentMinute;
  ok(`the Show card has Play/Pause, 1x/2x/4x, Skip to next decision and the strip (incident at minute ${incidentMinute})`);

  // 1x is one game minute per real second.
  const t0 = await playback(page);
  await page.waitForTimeout(2000);
  const t1 = await playback(page);
  const rate1 = (t1.clock.minute - t0.clock.minute) / 2;
  if (incidentMinute > 6) assert.ok(rate1 > 0.5 && rate1 < 1.5, `1x runs about one minute per second (${rate1.toFixed(2)})`);

  // Pause holds the minute; the button and Space both toggle.
  if (!(await playback(page)).paused) {
    await page.click('#show-play');
    const a = await playback(page);
    assert.equal(a.clock.userPaused, true);
    assert.equal(await page.textContent('#show-play'), 'Play');
    assert.equal(await page.getAttribute('#show-play', 'aria-pressed'), 'true');
    await page.waitForTimeout(1200);
    const b = await playback(page);
    assert.ok(b.clock.minute - a.clock.minute < 0.2, `paused, the clock holds (${a.clock.minute} -> ${b.clock.minute})`);
    await page.keyboard.press('Space');
    assert.equal((await playback(page)).clock.userPaused, false, 'Space plays again');
    await page.keyboard.press('Space');
    assert.equal((await playback(page)).clock.userPaused, true, 'Space pauses');
    await page.keyboard.press('Space');
    ok('Pause holds the clock; the button and Space toggle it');

    // ] and [ step through 1x, 2x, 4x and clamp; the choice is pressed on the card.
    await page.keyboard.press(']');
    assert.equal((await playback(page)).clock.speed, 2);
    await page.keyboard.press(']');
    await page.keyboard.press(']');
    assert.equal((await playback(page)).clock.speed, 4, '] stops at 4x');
    assert.equal(await page.getAttribute('[data-act="show-speed"][data-speed="4"]', 'aria-pressed'), 'true');
    await page.keyboard.press('[');
    assert.equal((await playback(page)).clock.speed, 2);
    await page.click('[data-act="show-speed"][data-speed="4"]');
    const c0 = await playback(page);
    await page.waitForTimeout(1000);
    const c1 = await playback(page);
    if (!c1.paused) assert.ok(c1.clock.minute - c0.clock.minute > 2.5, `4x runs about four minutes per second (${c0.clock.minute} -> ${c1.clock.minute})`);
    ok('[ and ] step the speed; 4x runs four times as fast');

    // A hidden tab hands its time back: the clock resumes where it was.
    if (!(await playback(page)).paused) {
      await page.click('#show-play');
      await page.click('[data-act="show-speed"][data-speed="1"]');
      await page.click('#show-play');
      // Hide, wait, unhide and read the clock in one page turn so a slow
      // evaluate after the tab returns cannot count as "hidden" time.
      const { before, after } = await page.evaluate(async () => {
        const minute = () => JSON.parse(window.render_game_to_text()).playback.clock.minute;
        const before = minute();
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise((resolve) => setTimeout(resolve, 3000));
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
        document.dispatchEvent(new Event('visibilitychange'));
        const after = minute();
        delete document.hidden;
        return { before, after };
      });
      assert.ok(after - before < 1.5, `three hidden seconds do not count (${before} -> ${after})`);
      ok('a hidden tab does not skip the night');
    }
  }

  // N (Skip to next decision) jumps to the incident, and the clock pauses itself there.
  await page.keyboard.press('n');
  await page.waitForSelector('[data-act="respond"]:not([disabled])');
  p = await playback(page);
  assert.equal(p.paused, true);
  assert.equal(p.clock.running, false, 'the clock pauses itself at the decision');
  assert.ok(Math.abs(p.clock.minute - incidentMinute) < 0.01, `the clock stops on the incident minute (${p.clock.minute} vs ${incidentMinute})`);
  assert.equal(await page.isDisabled('#show-play'), true, 'Play waits for the answer');
  assert.equal(await page.isVisible('#skip-btn'), false, 'nothing left to skip to');
  await page.waitForTimeout(800);
  assert.ok(Math.abs((await playback(page)).clock.minute - incidentMinute) < 0.01, 'the incident holds the clock');
  ok('Skip to next decision (N) jumps to the incident and the clock waits there');

  // The answer: the night plays on, the settlement is held, Skip to curfew opens it.
  await page.click('[data-act="respond"]:not([disabled])');
  p = await playback(page);
  assert.equal(p.settlementHeld, true);
  assert.equal(await page.isVisible('#win'), false);
  for (const sel of ['#skip-curfew', '#show-play', '#open-settlement', '#wind-down #clock']) assert.equal(await page.isVisible(sel), true, `${sel} during the wind-down`);
  await until(page, (m) => JSON.parse(window.render_game_to_text()).playback.clock.minute > JSON.parse(window.render_game_to_text()).playback.clock.incidentMinute + 0.5);
  await page.keyboard.press('Space');
  const w0 = await playback(page);
  assert.equal(w0.clock.userPaused, true, 'Space pauses the wind-down');
  await page.waitForTimeout(800);
  assert.ok((await playback(page)).clock.minute - w0.clock.minute < 0.2, 'the paused wind-down holds');
  assert.equal(await page.isVisible('#win'), false, 'a paused wind-down keeps the settlement held');
  await page.keyboard.press('Space');
  await page.click('#wind-down [data-act="show-speed"][data-speed="4"]');
  assert.equal((await playback(page)).clock.speed, 4, 'the speed can change during the wind-down');
  await page.keyboard.press('n');
  await page.waitForSelector('#win:not([hidden])', { timeout: 10000 });
  p = await playback(page);
  assert.equal(p.after.done, true);
  assert.equal(p.clock.minute, p.clock.endMinute, 'Skip to curfew plays the rest of the night');
  assert.equal(await page.isVisible('#wind-down'), false, 'the wind-down controls go once it ends');
  ok('after the answer the night plays on (pausable); N / Skip to curfew opens the settlement');

  // The speed is a device preference, never the career save.
  const stored = await page.evaluate(() => ({ prefs: JSON.parse(localStorage.getItem('front_of_house_prefs')), save: localStorage.getItem('front_of_house_v1') || '' }));
  assert.equal(stored.prefs.show.speed, 4, 'the last speed is in front_of_house_prefs');
  assert.doesNotMatch(stored.save, /"speed"/, 'the career save holds no speed');
  // A fresh career in the same browser (the save removed, the preferences kept) plays at 4x.
  await page.evaluate(() => localStorage.removeItem('front_of_house_v1'));
  await page.reload();
  await waitForFrontOfHouse(page);
  await toShow(page);
  assert.equal((await playback(page)).clock.speed, 4, 'the next show starts at the remembered speed');
  assert.equal(await page.getAttribute('[data-act="show-speed"][data-speed="4"]', 'aria-pressed'), 'true');
  ok('the speed is remembered in the device preferences and the save stays unchanged');
  assert.deepEqual(failures, []);
  await context.close();
}
{
  // Open the settlement still skips the wait at once.
  const { context, page, failures } = await open(chrome, { viewport: { width: 1440, height: 900 } });
  await toShow(page);
  await page.click('#skip-btn');
  await page.click('[data-act="respond"]:not([disabled])');
  assert.equal((await playback(page)).settlementHeld, true);
  await page.click('#open-settlement');
  assert.equal(await page.isVisible('#win'), true, 'Open the settlement opens it during the wind-down');
  assert.deepEqual(failures, []);
  await context.close();
  ok('Open the settlement still skips the wait');
}
{
  // A controller: X pauses or plays the show and Y skips to the next decision (controls.mjs onShow).
  const { context, page, failures } = await open(chrome, { viewport: { width: 1440, height: 900 } });
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Smoke pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = { connect: () => window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pad })), set: (i, on) => { buttons[i].pressed = on; buttons[i].value = on ? 1 : 0; pad.timestamp += 1; } };
  });
  await page.evaluate(() => __pad.connect());
  await page.waitForFunction(() => __frontOfHouse.gamepad().connected);
  const tap = async (name) => {
    const before = await page.evaluate(() => __frontOfHouse.gamepad().presses);
    await page.evaluate((i) => __pad.set(i, true), PAD_BUTTONS[name]);
    await page.waitForFunction((n) => __frontOfHouse.gamepad().presses > n, before);
    await page.evaluate((i) => __pad.set(i, false), PAD_BUTTONS[name]);
    await page.waitForTimeout(60);
  };
  await toShow(page);
  if (!(await playback(page)).paused) {
    await tap('x');
    assert.equal((await playback(page)).clock.userPaused, true, 'X pauses the show');
    await tap('x');
    assert.equal((await playback(page)).clock.userPaused, false, 'X plays it again');
  }
  await tap('y');
  await page.waitForSelector('[data-act="respond"]:not([disabled])', { timeout: 3000 });
  assert.deepEqual(failures, []);
  await context.close();
  ok('a controller pauses with X and skips to the decision with Y');
}
{
  // Reduced motion opens the incident at once and the settlement right after the answer.
  const { context, page, failures } = await open(chrome, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await toShow(page);
  await page.waitForSelector('[data-act="respond"]:not([disabled])', { timeout: 2000 });
  const p = await playback(page);
  assert.ok(Math.abs(p.clock.minute - p.clock.incidentMinute) < 0.01, 'reduced motion starts on the incident');
  await page.click('[data-act="respond"]:not([disabled])');
  await page.waitForSelector('#win:not([hidden])', { timeout: 2000 });
  assert.deepEqual(failures, []);
  await context.close();
  ok('reduced motion opens the incident at once, and the settlement after the answer');
}
await chrome.close();

// ---------------------------------------------------------------------------------------------
// WebKit 390x844 touch: the same controls in the bottom sheet, no page scroll at three phones.
const safari = await webkit.launch();
{
  const { context, page, failures } = await open(safari, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await toShow(page, true);
  for (const sel of ['#show-play', '[data-act="show-speed"][data-speed="4"]', '#skip-btn']) assert.equal(await page.isVisible(sel), true, `${sel} is in the phone sheet`);
  for (const [w, h] of PHONES) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); await noScroll(page, `show ${w}x${h}`); }
  await page.setViewportSize({ width: 390, height: 844 });
  if (!(await playback(page)).paused) {
    await page.locator('#show-play').tap();
    assert.equal((await playback(page)).clock.userPaused, true, 'a tap pauses');
    await page.locator('[data-act="show-speed"][data-speed="2"]').tap();
    assert.equal((await playback(page)).clock.speed, 2, 'a tap picks 2x');
    await page.locator('#show-play').tap();
    await page.locator('#skip-btn').tap();
  }
  await page.waitForSelector('[data-act="respond"]:visible:not([disabled])');
  await page.locator('[data-act="respond"]:visible:not([disabled])').first().tap();
  assert.equal((await playback(page)).settlementHeld, true);
  assert.equal(await page.isVisible('#skip-curfew'), true, 'Skip to curfew is in the phone sheet');
  for (const [w, h] of PHONES) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); await noScroll(page, `wind-down ${w}x${h}`); }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#skip-curfew').tap();
  await page.waitForSelector('#win:not([hidden])', { timeout: 10000 });
  assert.deepEqual(failures, []);
  await context.close();
  ok('WebKit touch: the controls sit in the sheet, taps work, and no phone size scrolls');
}
await safari.close();
await server.close();
console.log('Show clock: all checks passed.');
