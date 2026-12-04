// Empires shell regressions from the 2026-11-25 bug pass: the controls guide swallows keys, WebGL 1 is reported as unsupported, and a tab hidden during load starts paused.
//  1. Keys pressed while the "Command Basics" guide is open never reach the
//     engine (Space used to start the skirmish underneath the dialog).
//  2. A WebGL 1-only browser is told the game cannot run (the build links
//     -sUSE_WEBGL2=1), not offered "Continue anyway".
//  3. A tab that is hidden while the wasm/data loads starts with the engine
//     loop paused.
// Usage: node test/empires-shell-smoke.mjs   (EMPIRES_BASE_URL to test a deploy)
import { createRequire } from 'node:module';
import { startStaticServer } from './static-server.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const output = process.env.EMPIRES_OUTPUT || '/tmp/empires-shell-smoke';
fs.mkdirSync(output, { recursive: true });

(async () => {
  let server, browser;
  try {
    server = process.env.EMPIRES_BASE_URL ? null : await startStaticServer();
    const url = process.env.EMPIRES_BASE_URL || `${server.origin}/empires/`;
    browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

    // 1. Shortcut guide swallows keys.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(() => {
        // Bubble-phase window listener, registered before shell.js and the
        // SDL glue: anything that reaches it would also reach the engine.
        window.__spaceReached = 0;
        window.addEventListener('keydown', (e) => { if (e.code === 'Space') window.__spaceReached++; });
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__empiresShortcuts);
      await page.evaluate(() => window.__empiresShortcuts.open());
      await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      await page.keyboard.press('Space');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.__spaceReached), 0, 'Space must not reach the engine while the guide is open');
      assert.equal(await page.locator('#shortcuts').evaluate((el) => el.classList.contains('is-open')), true, 'guide stays open');
      await page.screenshot({ path: `${output}/1-guide-open-after-space.png` });
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#shortcuts').evaluate((el) => el.classList.contains('is-open')), false, 'Escape closes the guide');
      await page.keyboard.press('Space');
      assert.equal(await page.evaluate(() => window.__spaceReached), 1, 'Space reaches the page again once the guide is closed');
      assert.deepEqual(errors, []);
      await context.close();
    }

    // The initial guide returns to the lobby. An explicit second action starts play.
    for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__spaceReached = 0;
        window.addEventListener('keydown', (event) => {
          if (event.code === 'Space') window.__spaceReached++;
        });
      });
      let releaseWasm;
      const waitForTest = new Promise((resolve) => { releaseWasm = resolve; });
      await page.route('**/aoe2-clone.wasm*', async (route) => {
        await waitForTest;
        await route.continue();
      });

      try {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.locator('#loading').waitFor();
        assert.equal(await page.locator('.load-pennants span').count(), 7);
        assert.equal(await page.locator('#loading button').count(), 0);
        assert.equal(await page.locator('#loadbar-label').getAttribute('aria-valuenow'), null);
        await page.evaluate(() => setLoadProgress(3 / 7, 'Loading Empires'));
        assert.equal(await page.locator('.load-pennants .is-raised').count(), 3);
        assert.match(await page.locator('#loadbar-label').textContent(), /42%/);

        const fitsViewport = () => page.evaluate(() => {
          const root = document.documentElement;
          return root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth;
        });
        assert.equal(await fitsViewport(), true, 'loading fits the viewport');
        assert.equal(await page.locator('html').getAttribute('data-empires-theme'), 'light');
        await page.getByRole('button', { name: 'Dark mode' }).click();
        assert.equal(await page.locator('html').getAttribute('data-empires-theme'), 'dark');
        await page.screenshot({ path: `${output}/loading-${viewport.width}.png` });

        releaseWasm();
        const guide = page.getByRole('dialog', { name: 'Command Basics' });
        const continueButton = guide.getByRole('button', { name: 'Continue' });
        await continueButton.waitFor({ timeout: 30000 });
        assert.equal(await guide.getByRole('button').count(), 1);
        assert.equal(await fitsViewport(), true, 'Command Basics fits the viewport');
        assert.equal(await continueButton.evaluate((button) => button === document.activeElement), true);
        const desktopRows = await page.evaluate(() => {
          const dts = [...document.querySelectorAll('#shortcuts-ledger dt')];
          const visible = dts.filter((el) => getComputedStyle(el).display !== 'none');
          return {
            first: (visible[0]?.textContent || '').trim(),
            firstIsTouch: visible[0]?.classList.contains('touch-only') || false,
            touchHidden: dts.filter((el) => el.classList.contains('touch-only')).every((el) => getComputedStyle(el).display === 'none'),
          };
        });
        assert.equal(desktopRows.firstIsTouch, false, 'desktop Command Basics still starts with a key/mouse row');
        assert.equal(desktopRows.touchHidden, true, 'touch rows stay hidden on a non-touch context');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'shortcuts-ledger');
        await page.keyboard.press('Shift+Tab');
        await page.screenshot({ path: `${output}/guide-${viewport.width}.png` });
        await page.keyboard.press('Space');
        await guide.waitFor({ state: 'hidden' });
        assert.equal(await page.evaluate(() => window.__spaceReached), 0, 'Continue does not send Space to the game');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'canvas');
        const start = page.locator('#start-hint button');
        assert.equal((await start.textContent()).trim(), 'Click or press Space to start', 'desktop wording stays on a non-touch context');
        assert.equal(await page.locator('#start-hint').evaluate((el) => getComputedStyle(el).bottom), '40px', 'desktop start banner stays at bottom: 40px');
        await start.click();
        assert.equal(await page.evaluate(() => window.__spaceReached), 1, 'the lobby start sends Space to the game');
        await start.waitFor({ state: 'hidden' });
      } finally {
        releaseWasm();
        await context.close();
      }
    }

    // 4. Phone touch (aoe2-clone #30 publish): the shell must not hold any
    //    touches back from the engine, the page title must survive SDL's
    //    SDL_CreateWindow("AoE2 Clone") title, and a tap hides the start hint.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await context.addInitScript(() => {
        window.__titleWrites = [];
        const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'title');
        Object.defineProperty(Document.prototype, 'title', {
          configurable: true,
          get() { return desc.get.call(this); },
          set(value) { window.__titleWrites.push(String(value)); desc.set.call(this, value); },
        });
        // Bubble phase on window: a touch only arrives here if nothing on the
        // way (the shell) stopped it. defaultPrevented means SDL handled it.
        window.__touches = { events: 0, multi: 0, maxTouches: 0, prevented: 0 };
        ['touchstart', 'touchmove', 'touchend'].forEach((type) => window.addEventListener(type, (e) => {
          if (!e.target || e.target.id !== 'canvas') return;
          window.__touches.events++;
          if (e.touches.length > 1) window.__touches.multi++;
          window.__touches.maxTouches = Math.max(window.__touches.maxTouches, e.touches.length);
          if (e.defaultPrevented) window.__touches.prevented++;
        }));
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const guide = page.getByRole('dialog', { name: 'Command Basics' });
      const continueButton = guide.getByRole('button', { name: 'Continue' });
      await continueButton.waitFor({ timeout: 30000 });
      assert.equal(await page.locator('#order-toggle').count(), 0, 'the shell Order switch is gone; the engine handles tap-to-command');
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('canvas')).touchAction), 'none', 'the browser must not claim pinch or pan on the canvas');
      const touchCopy = await guide.locator('dd.touch-only').allTextContents();
      assert.ok(touchCopy.length >= 3, 'touch rows are shown on a touch screen');
      assert.doesNotMatch(touchCopy.join(' '), /Order|needs a keyboard/, 'touch copy matches the native touch build');
      const guideRows = await page.evaluate(() => {
        const dts = [...document.querySelectorAll('#shortcuts-ledger dt')];
        const visible = dts.filter((el) => getComputedStyle(el).display !== 'none');
        const fineVisible = dts.filter((el) => el.classList.contains('fine-only') && getComputedStyle(el).display !== 'none');
        return {
          first: (visible[0]?.textContent || '').trim(),
          firstIsTouch: visible[0]?.classList.contains('touch-only') || false,
          fineVisible: fineVisible.length,
          overlayTouchAction: getComputedStyle(document.getElementById('shortcuts')).touchAction,
          cardTouchAction: getComputedStyle(document.querySelector('.shortcuts-card')).touchAction,
        };
      });
      assert.equal(guideRows.firstIsTouch, true, `first visible Command Basics row is a touch row (got ${JSON.stringify(guideRows.first)})`);
      assert.equal(guideRows.fineVisible, 0, 'no key/mouse rows are visible on a touch screen');
      assert.equal(guideRows.overlayTouchAction, 'pan-y', 'Command Basics overlay does not take a pinch-zoom');
      assert.equal(guideRows.cardTouchAction, 'pan-y', 'Command Basics card does not take a pinch-zoom');
      const box = await continueButton.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await guide.waitFor({ state: 'hidden' });
      await new Promise((r) => setTimeout(r, 1000));
      assert.equal(await page.title(), 'EMPIRES — MixMash Studio', 'page title survives the engine start');
      const start = page.locator('#start-hint button');
      await start.waitFor({ state: 'visible' });
      assert.equal((await start.textContent()).trim(), 'Tap to start', 'touch devices say Tap to start');

      const assertBannerClearOfRibbon = async (viewport) => {
        await page.setViewportSize(viewport);
        // Layout needs a frame to settle after a resize.
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const boxes = await page.evaluate(() => {
          const box = (el) => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height, hidden: getComputedStyle(el).display === 'none' };
          };
          return {
            banner: box(document.querySelector('#start-hint button')),
            hint: box(document.getElementById('start-hint')),
            ribbon: box(document.getElementById('help-pill')),
            vw: window.innerWidth,
            vh: window.innerHeight,
          };
        });
        const label = `${viewport.width}x${viewport.height}`;
        assert.equal(boxes.banner && boxes.banner.hidden, false, `start banner is visible at ${label}`);
        assert.equal(boxes.ribbon && boxes.ribbon.hidden, false, `Controls ribbon is visible at ${label}`);
        const overlap = boxes.banner.x < boxes.ribbon.x + boxes.ribbon.width
          && boxes.banner.x + boxes.banner.width > boxes.ribbon.x
          && boxes.banner.y < boxes.ribbon.y + boxes.ribbon.height
          && boxes.banner.y + boxes.banner.height > boxes.ribbon.y;
        assert.equal(overlap, false, `start banner must not overlap the Controls ribbon at ${label}: banner=${JSON.stringify(boxes.banner)} ribbon=${JSON.stringify(boxes.ribbon)}`);
        for (const [name, b] of [['banner', boxes.banner], ['ribbon', boxes.ribbon]]) {
          assert.ok(b.x >= -1 && b.y >= -1 && b.x + b.width <= boxes.vw + 1 && b.y + b.height <= boxes.vh + 1, `${name} stays in the viewport at ${label}: ${JSON.stringify(b)} vw=${boxes.vw} vh=${boxes.vh}`);
        }
      };
      await assertBannerClearOfRibbon({ width: 390, height: 844 });
      await assertBannerClearOfRibbon({ width: 360, height: 740 });
      await assertBannerClearOfRibbon({ width: 844, height: 390 });
      await page.setViewportSize({ width: 390, height: 844 });

      const cdp = await context.newCDPSession(page);
      const pair = (d) => [{ x: 195 - d, y: 500, id: 1 }, { x: 195 + d, y: 500, id: 2 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pair(30) });
      for (let d = 40; d <= 110; d += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pair(d) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const touches = await page.evaluate(() => window.__touches);
      assert.equal(touches.maxTouches, 2, 'two-finger touches reach past the shell');
      assert.ok(touches.multi >= 8, `pinch moves reach past the shell (${touches.multi})`);
      assert.ok(touches.prevented >= 1, 'the engine (SDL) handled the touches');
      await page.waitForFunction(() => getComputedStyle(document.getElementById('start-hint')).display === 'none', null, { timeout: 5000 });
      assert.equal(await page.title(), 'EMPIRES — MixMash Studio');
      assert.deepEqual(errors, []);
      await page.screenshot({ path: `${output}/4-phone-touch.png` });
      console.log('empires phone touch:', JSON.stringify({ touches, titleWrites: await page.evaluate(() => window.__titleWrites) }));
      await context.close();
    }

    // 2. WebGL 1-only browser.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          if (type === 'webgl2') return null;
          return original.call(this, type, ...rest);
        };
      });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#capability-notice.is-visible');
      const notice = await page.evaluate(() => ({
        title: document.querySelector('#capability-notice b').textContent,
        detail: document.getElementById('capability-detail').textContent,
        button: document.getElementById('capability-dismiss').textContent,
      }));
      await page.locator('#capability-notice').screenshot({ path: `${output}/2-webgl1-notice.png` });
      assert.match(notice.detail, /needs WebGL 2/);
      assert.doesNotMatch(notice.detail, /should still render/);
      assert.equal(notice.title, 'Not supported in this browser');
      assert.equal(notice.button, 'Dismiss');
      await context.close();
    }

    // Missing SIMD is advisory in an otherwise capable browser.
    {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.addInitScript(() => { WebAssembly.validate = () => false; });
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const warning = page.locator('#capability-notice');
      await warning.waitFor();
      assert.match(await warning.textContent(), /simulation-heavy moments may run slower/);
      await warning.getByRole('button', { name: 'Continue anyway' }).click();
      await warning.waitFor({ state: 'hidden' });
      await context.close();
    }

    // 3. Hidden during load -> loop paused once the engine starts.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(() => {
        Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => true });
        Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => 'hidden' });
      });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.Module && typeof window.Module.pauseMainLoop === 'function' && window.__empiresVisibility, null, { timeout: 90000 });
      await page.waitForFunction(() => window.__empiresVisibility.paused(), null, { timeout: 30000 });
      assert.equal(await page.evaluate(() => window.__empiresVisibility.paused()), true, 'engine loop paused when the tab was hidden during load');
      await context.close();
    }
    console.log('empires shell smoke: ok');
  } finally {
    try { await browser?.close(); } finally { await server?.close(); }
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
