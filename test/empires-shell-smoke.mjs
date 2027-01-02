// Empires shell regressions from the 2026-11-25 bug pass: the controls guide swallows keys, WebGL 1 is reported as unsupported, and a tab hidden during load starts paused.
//  1. Keys pressed while the "Command Basics" guide is open never reach the
//     engine (Space used to start the skirmish underneath the dialog).
//  2. A WebGL 1-only browser is told the game cannot run (the build links
//     -sUSE_WEBGL2=1), not offered "Continue anyway".
//  3. A tab that is hidden while the wasm/data loads starts with the engine
//     loop paused.
//  5. The design screens (assets/ui.js) against the web shell bridge
//     contract: banner lobby, HUD, victory and defeat, with a stand-in engine.
//  6. The published engine: a bridge build drives a real skirmish from the
//     design lobby; an older build keeps the classic screens.
//  7. The test-only debug bridge (?debug=1, empires-debug-smoke.mjs) against
//     the published engine: real selection, placement, victory and defeat.
//     Without ?debug=1 (section 6) the page exposes nothing.
// Usage: node test/empires-shell-smoke.mjs   (EMPIRES_BASE_URL to test a deploy)
import { createRequire } from 'node:module';
import { startStaticServer } from './static-server.mjs';
import { runDebugBridgeChecks } from './empires-debug-smoke.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const output = process.env.EMPIRES_OUTPUT || '/tmp/empires-shell-smoke';
fs.mkdirSync(output, { recursive: true });

// Replaces the engine script with a stand-in. The page pins the real script by
// hash, so the stand-in also needs a page without that integrity attribute.
async function stubEngine(page, url, stub) {
  await page.route((target) => target.href.split('?')[0] === url, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/ integrity="[^"]*"/, '') });
  });
  await page.route('**/aoe2-clone.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: stub }));
}

(async () => {
  let server, browser;
  try {
    server = process.env.EMPIRES_BASE_URL ? null : await startStaticServer();
    const url = process.env.EMPIRES_BASE_URL || `${server.origin}/empires/`;
    // Sections 1 to 4 cover the classic canvas lobby and start hint, so they
    // force it; sections 5 and 6 cover the design screens (assets/ui.js).
    const classicUrl = `${url}?shell=classic`;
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
      await page.goto(classicUrl, { waitUntil: 'domcontentloaded' });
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
        await page.goto(classicUrl, { waitUntil: 'domcontentloaded' });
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
      await page.goto(classicUrl, { waitUntil: 'domcontentloaded' });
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

    // 5. Design screens (ui.js) against the web shell bridge contract
    //    (aoe2-clone docs/web_shell_bridge.md). The engine script is replaced
    //    by a small stand-in that speaks the bridge, so this checks the page's
    //    side only: the real engine's side is covered by aoe2-clone's web smoke
    //    and by section 6 below once a bridge build is published.
    {
      const stub = String.raw`(function () {
        var M = window.Module;
        var civs = [
          { id: 0, name: 'Generic', bonuses: ['No special bonuses'] },
          { id: 1, name: 'Britons', bonuses: ['Archers get +1 range', 'Wood gathered 10% faster'] },
          { id: 2, name: 'Franks', bonuses: ['Infantry get +10 HP', 'Food gathered 5% faster'] },
          { id: 3, name: 'Vikings', bonuses: ['Infantry get +20 HP', 'Buildings 10% cheaper'] },
          { id: 4, name: 'Mongols', bonuses: ['Scouts +2 speed', 'All gathering 10% faster'] },
          { id: 5, name: 'Byzantines', bonuses: ['Buildings get +50 HP', 'Build 15% faster'] },
          { id: 6, name: 'Celts', bonuses: ['Wood gathered 20% faster', 'Build 15% faster'] }
        ];
        var engine = window.__stubEngine = { codes: [], phase: 'lobby', player: 0, ai: 0, help: false, toast: '', tick: 0, result: '', placing: null,
          selection: { count: 3, villagers: 3, military: 0, buildings: 0, focus: true, type: 'villager', own: true, hp: 25, maxHp: 25, farmFood: false, state: 'gathering', progress: '', progressPct: 0 } };
        function build(id, key, title, hotkey, wood, stone, block, needAge) {
          return { id: id, key: key, title: title, hotkey: hotkey, enabled: !block, cost: { food: 0, wood: wood, gold: 0, stone: stone || 0 }, block: block || '', needAge: needAge || 1, targetAge: 0, count: 3 };
        }
        function tally(id, civ) {
          return { id: id, civ: civ, civName: civs[civ].name, age: id === 0 ? 2 : 1, techs: id === 0 ? 1 : 0,
            villagers: id === 0 ? 9 : 4, military: id === 0 ? 4 : 0, buildings: id === 0 ? 6 : (engine.result === 'victory' ? 0 : 3),
            townCenter: !(id === 1 && engine.result === 'victory'), alive: true };
        }
        function snapshot() {
          var s = { v: 1, phase: engine.phase, local: 0, lobby: { player: engine.player, ai: engine.ai } };
          if (engine.phase === 'lobby') return s;
          s.tick = engine.tick; s.seconds = Math.floor(engine.tick / 20);
          s.you = { civ: engine.player, civName: civs[engine.player].name, food: 320, wood: 275, gold: 140, stone: 90, pop: 14, popCap: 20, age: 2, techs: 1 };
          s.players = [tally(0, engine.player), tally(1, engine.ai)];
          s.help = engine.help; s.mode = 'MODE LOCAL SKIRMISH'; s.status = 'AI OPPONENT ACTIVE';
          // Engine wording when its last input was a mouse: a phone that only
          // tapped HTML buttons gets this too (preview QA, Dec 6).
          s.hint = engine.placing ? 'BUILD PREVIEW ACTIVE. LEFT CLICK TO PLACE. RIGHT CLICK OR ESC TO CANCEL.'
            : 'VILLAGER: RIGHT CLICK RESOURCES TO GATHER. BUILD FROM THE ACTION PANEL OR USE HOTKEYS.';
          s.hoverTitle = ''; s.hoverDetail = ''; s.toast = engine.toast; s.toastSeverity = engine.toast ? 'success' : '';
          s.menu = 'build'; s.placing = engine.placing;
          s.selection = engine.selection;
          s.actions = [
            build(1, 'build-house', 'HOUSE', 'B', 25),
            build(2, 'build-farm', 'FARM', 'F', 60),
            build(3, 'build-barracks', 'BARRACKS', 'R', 175),
            build(4, 'build-mill', 'MILL', 'L', 100),
            build(5, 'build-lumber-camp', 'LUMBER CAMP', 'N', 100),
            build(6, 'build-mining-camp', 'MINING CAMP', 'G', 100),
            build(7, 'build-blacksmith', 'BLACKSMITH', 'K', 150, 0, 'age', 3)
          ];
          if (engine.phase === 'over') { s.result = engine.result; s.winner = engine.result === 'victory' ? 0 : 1; }
          return s;
        }
        function push() { M.empiresShell.state(JSON.parse(JSON.stringify(snapshot()))); }
        engine.finish = function (result) { engine.result = result; engine.phase = 'over'; push(); };
        engine.push = push;
        M.setStatus('Running...');
        setTimeout(function () {
          var shell = M.empiresShell;
          if (!shell || shell.bridge !== 1) { engine.classic = true; return; }
          shell.ready(1, civs);
          push();
          (function loop() {
            var changed = false;
            while (shell.queue.length) {
              var code = shell.queue.shift();
              engine.codes.push(code);
              var type = Math.floor(code / 10000), a = Math.floor(code / 100) % 100, b = code % 100;
              changed = true;
              if (type === 1 && engine.phase === 'lobby') { if (a === 1) engine.ai = b; else engine.player = b; }
              else if (type === 2 && engine.phase === 'lobby') { engine.phase = 'playing'; engine.tick = 0; }
              else if (type === 3 && engine.phase === 'over') { engine.phase = 'playing'; engine.result = ''; engine.tick = 0; }
              else if (type === 4 && engine.phase === 'over') { engine.phase = 'lobby'; engine.result = ''; }
              else if (type === 5) {
                engine.toast = 'PLACE HOUSE  |  LEFT CLICK CONFIRM  |  RIGHT CLICK CANCEL';
                engine.placing = { type: 'house', valid: true, detail: 'LEFT CLICK PLACE  |  RIGHT CLICK CANCEL', x: 10, y: 12 };
              }
              else if (type === 7) { engine.placing = null; engine.toast = 'BUILD PLACEMENT CANCELED'; }
              else if (type === 6) { engine.help = !engine.help; }
            }
            if (engine.phase === 'playing') { engine.tick += 1; changed = true; }
            if (changed) push();
            requestAnimationFrame(loop);
          })();
        }, 0);
      })();`;

      // Layout checks for the preview QA defects (Dec 6, real eca6fa9 engine).
      // Each returns a list of problems; an empty list passes.
      const layoutIssues = (page, stage) => page.evaluate((stage) => {
        const vw = innerWidth, vh = innerHeight, issues = [];
        const box = (el) => el.getBoundingClientRect();
        const shown = (el) => { if (!el) return false; const r = box(el); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const round = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round);
        const inView = (el, name) => {
          const r = box(el);
          if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) issues.push(`${name} off screen ${round(r)}`);
        };
        const clear = (a, b, name) => { if (shown(a) && shown(b) && hit(box(a), box(b))) issues.push(`${name} overlap ${round(box(a))} ${round(box(b))}`); };
        const clipped = (el, name) => { if (shown(el) && el.scrollWidth > el.clientWidth + 1) issues.push(`${name} clipped (${el.scrollWidth} > ${el.clientWidth}): ${el.textContent}`); };
        const nav = document.querySelector('.mixnav');
        const theme = document.getElementById('empires-theme');
        if (stage === 'lobby' || stage === 'end') {
          const root = document.getElementById(stage === 'lobby' ? 'lobby' : 'match-end');
          root.querySelectorAll('h1, .prompt, .ribbon-switch, .scroll-foot button, .matchup, .foot-hint, .bonus-line, th, td, .end-banner')
            .forEach((el, i) => { if (shown(el)) inView(el, `${stage} ${el.id || el.className || el.tagName} ${i}`); });
          const title = root.querySelector('h1');
          clear(title, nav, `${stage} title / hub bar`);
          clear(title, theme, `${stage} title / theme switch`);
          root.querySelectorAll('.ribbon-switch').forEach((b) => { clear(b, nav, 'side ribbon / hub bar'); clear(b, theme, 'side ribbon / theme switch'); });
          const scroll = root.querySelector('.scroll');
          if (scroll.scrollHeight > scroll.clientHeight + 1) issues.push(`${stage} scroll overflows by ${scroll.scrollHeight - scroll.clientHeight}px`);
        }
        if (stage === 'end') {
          const foot = document.querySelector('#match-end .scroll-foot');
          const rows = [...document.querySelectorAll('#end-tally tr')];
          if (box(rows[rows.length - 1]).bottom > box(foot).top + 1) issues.push('end tally runs under the buttons');
          document.querySelectorAll('#match-end .scroll-foot button').forEach((b) => {
            rows.forEach((r, i) => clear(b, r, `end button / tally row ${i}`));
            document.querySelectorAll('#match-end .end-banner').forEach((e) => clear(b, e, 'end button / banner'));
            clear(b, document.querySelector('#match-end .tally caption'), 'end button / tally caption');
          });
        }
        if (stage === 'hud') {
          const top = document.querySelector('.hud-top');
          const size = vw < 600 ? 128 : 184;
          const minimap = { left: 16, right: 16 + size, top: vh - 16 - size, bottom: vh - 16 };
          for (const id of ['hud-actions', 'hud-selection']) {
            const el = document.getElementById(id);
            if (!shown(el)) continue;
            inView(el, id);
            if (box(el).top < box(top).bottom - 1) issues.push(`${id} climbs over the top bar ${round(box(el))} / ${round(box(top))}`);
            if (hit(box(el), minimap)) issues.push(`${id} covers the minimap ${round(box(el))} / ${round(minimap)}`);
            document.querySelectorAll('.hud-ribbons .side-ribbon').forEach((r) => clear(el, r, `${id} / side ribbon`));
          }
          document.querySelectorAll('#hud-action-grid .action').forEach((a) => {
            const name = a.querySelector('.action-name');
            clipped(name, 'action name');
            if (box(name).right > box(a).right + 1) issues.push(`action name ${name.textContent} runs past its button`);
          });
          const title = document.getElementById('hud-sel-title');
          clipped(title, 'selection name');
          if (shown(title) && box(title).right > box(document.getElementById('hud-selection')).right + 1) issues.push('selection name runs past its panel');
          document.querySelectorAll('#hud button').forEach((b) => { if (shown(b)) inView(b, `HUD button ${b.id || b.dataset.key}`); });
        }
        if (stage === 'help') {
          const help = document.getElementById('hud-help');
          const dl = help.querySelector('dl');
          inView(help, 'help panel');
          if (dl.scrollHeight > dl.clientHeight + 1) issues.push(`help list hides ${dl.scrollHeight - dl.clientHeight}px`);
          clear(document.getElementById('hud-help-close'), dl, 'help Close / list');
        }
        if (stage === 'guide') {
          const ledger = document.getElementById('shortcuts-ledger');
          const close = document.getElementById('shortcuts-close');
          inView(close, 'guide Continue');
          clear(close, ledger, 'guide Continue / ledger');
          const touch = [...ledger.querySelectorAll('dd.touch-only')].filter(shown);
          if (touch.length && ledger.scrollHeight > ledger.clientHeight + 1) issues.push(`guide shows ${touch.filter((d) => box(d).bottom <= box(ledger).bottom + 1).length} of ${touch.length} touch rows`);
        }
        return issues;
      }, stage);
      const assertLayout = async (page, stage, label) => {
        const issues = await layoutIssues(page, stage);
        assert.deepEqual(issues, [], `${label}: ${stage} layout`);
      };

      const fitsViewport = (page) => page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth;
      });
      const views = [
        { viewport: { width: 1280, height: 800 } },
        { viewport: { width: 1440, height: 900 } },
        { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
        { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
      ];
      for (const view of views) {
        const label = `${view.viewport.width}x${view.viewport.height}`;
        const context = await browser.newContext(view);
        await context.addInitScript(() => {
          localStorage.setItem('empires.shortcutsSeen.v1', '1');
          window.__sdlKeys = 0;
          window.addEventListener('keydown', () => { window.__sdlKeys++; });
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await stubEngine(page, url, stub);
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        const lobby = page.locator('#lobby');
        await lobby.waitFor({ state: 'visible', timeout: 15000 });
        assert.equal(await page.locator('html').getAttribute('data-empires-shell'), 'bridge', `${label}: bridge mode`);
        assert.equal(await page.locator('#start-hint').evaluate((el) => getComputedStyle(el).display), 'none', `${label}: no start hint over the design lobby`);
        const banners = page.locator('#lobby-banners .banner');
        assert.equal(await banners.count(), 7, `${label}: seven banners`);
        assert.deepEqual(await banners.evaluateAll((els) => els.map((b) => b.querySelector('.banner-name').textContent)),
          ['Generic', 'Britons', 'Franks', 'Vikings', 'Mongols', 'Byzantines', 'Celts'], `${label}: banner names come from the engine`);
        assert.equal(await page.locator('#lobby-banners .banner:first-child .strip').count(), 25, `${label}: banner cloth has 25 strips`);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        assert.equal(await fitsViewport(page), true, `${label}: lobby fits the viewport with no page scroll`);
        const geometry = await page.evaluate(() => {
          const r = (el) => el.getBoundingClientRect();
          const start = r(document.getElementById('lobby-start'));
          const last = r(document.querySelector('#lobby-banners .banner:last-child .banner-cloth'));
          return { start, last, vh: innerHeight, vw: innerWidth };
        });
        assert.ok(geometry.start.bottom <= geometry.vh + 1 && geometry.start.right <= geometry.vw + 1, `${label}: Start game is on screen ${JSON.stringify(geometry.start)}`);
        assert.ok(geometry.last.height >= 40, `${label}: banners keep a visible cloth (${geometry.last.height}px)`);
        // Each banner's name sits on the cloth above the swallowtail notch, inside its column.
        const names = await banners.evaluateAll((els) => els.map((b) => {
          const cloth = b.querySelector('.banner-cloth').getBoundingClientRect();
          const name = b.querySelector('.strip .banner-name').getBoundingClientRect();
          return { civ: b.dataset.civ, ok: name.height > 0 && name.top >= cloth.top && name.bottom <= cloth.bottom - 10
            && name.left >= cloth.left - 1 && name.right <= cloth.right + 1, name: [name.left, name.top, name.right, name.bottom].map(Math.round), cloth: [cloth.left, cloth.top, cloth.right, cloth.bottom].map(Math.round) };
        }));
        for (const n of names) assert.ok(n.ok, `${label}: civ ${n.civ} name fits its banner ${JSON.stringify(n)}`);
        await page.screenshot({ path: `${output}/5-design-lobby-${label}.png` });
        await assertLayout(page, 'lobby', label);
        const press = async (locator) => {
          if (!view.hasTouch) return locator.click();
          const b = await locator.boundingBox();
          return page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        };
        // An operator opens the hub bar over a design scroll: the heading and
        // side ribbons stay clear while it is open (Mickey retest, 844x390).
        const withHubOpen = async (stage) => {
          await press(page.locator('.mixnav-handle'));
          await page.waitForFunction(() => document.querySelector('.mixnav').dataset.state === 'expanded');
          await page.screenshot({ path: `${output}/5-design-${stage}-hub-open-${label}.png` });
          const issues = await layoutIssues(page, stage);
          await press(page.locator('.mixnav-handle'));
          await page.waitForFunction(() => document.querySelector('.mixnav').dataset.state === 'collapsed');
          assert.deepEqual(issues, [], `${label}: ${stage} layout with the hub bar open`);
        };
        await withHubOpen('lobby');
        if (view.hasTouch) {
          const hint = await page.evaluate(() => {
            const line = document.querySelector('#lobby .foot-hint');
            const touch = line.querySelector('.touch-only-inline');
            const r = touch.getBoundingClientRect();
            return { text: touch.textContent, w: r.width, bottom: r.bottom, full: line.scrollWidth <= line.clientWidth + 1 };
          });
          assert.ok(hint.w > 0 && hint.bottom <= view.viewport.height, `${label}: the lobby touch hint shows ${JSON.stringify(hint)}`);
          assert.ok(hint.full, `${label}: the lobby touch hint is not cut off ${JSON.stringify(hint)}`);
        }
        // Command Basics from the lobby: Continue never covers the rows.
        await press(page.locator('#lobby-controls'));
        await page.locator('#shortcuts.is-open').waitFor({ state: 'visible' });
        await assertLayout(page, 'guide', label);
        await page.screenshot({ path: `${output}/5-design-guide-${label}.png` });
        await press(page.locator('#shortcuts-close'));
        await page.locator('#shortcuts').waitFor({ state: 'hidden' });

        // Pick Britons for P1, switch to the AI side, pick Franks.
        if (view.hasTouch) {
          const tap = async (locator) => { const b = await locator.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
          await tap(banners.nth(1));
          await tap(page.locator('#lobby .ribbon-switch[data-side="1"]'));
          await tap(banners.nth(2));
        } else {
          await banners.nth(1).click();
          await page.locator('#lobby .ribbon-switch[data-side="1"]').click();
          await banners.nth(2).click();
        }
        await page.waitForFunction(() => window.__stubEngine.player === 1 && window.__stubEngine.ai === 2);
        assert.equal(await banners.nth(2).getAttribute('aria-pressed'), 'true', `${label}: AI pick pressed`);
        assert.match(await page.locator('#lobby-matchup').textContent(), /P1 Britons · AI Franks/);
        assert.equal(await page.locator('#lobby-banners .banner.is-p1').count(), 1);

        if (!view.hasTouch) {
          // Arrow keys move focus between banners; no lobby key reaches the engine.
          await banners.nth(2).focus();
          await page.keyboard.press('ArrowRight');
          assert.equal(await page.evaluate(() => document.activeElement.dataset.civ), '3', `${label}: ArrowRight moves to the next banner`);
          await page.keyboard.press('ArrowLeft');
          assert.equal(await page.evaluate(() => window.__sdlKeys), 0, `${label}: lobby keys stay with the page`);
          await page.keyboard.press('Space');
        } else {
          const b = await page.locator('#lobby-start').boundingBox();
          await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        }

        // The HUD replaces the lobby and shows the engine's numbers.
        await page.locator('#hud').waitFor({ state: 'visible', timeout: 10000 });
        await lobby.waitFor({ state: 'hidden' });
        assert.equal(await page.locator('#hud-food').textContent(), '320');
        assert.equal(await page.locator('#hud-pop').textContent(), '14/20');
        assert.equal(await page.locator('#hud-age').textContent(), 'Feudal Age');
        assert.equal(await page.locator('#hud-sel-title').textContent(), '3 villagers');
        assert.equal(await page.locator('#hud-actions-title').textContent(), 'Build menu');
        assert.match(await page.locator('#hud-hint').textContent(),
          view.hasTouch ? /^Villager: tap resources to gather\./ : /^Villager: right click resources to gather\./);
        const actions = page.locator('#hud-action-grid .action');
        assert.equal(await actions.count(), 7);
        assert.match(await actions.nth(0).textContent(), /House25 wood · all 3/);
        assert.equal(await actions.nth(2).locator('.action-name').textContent(), 'Barracks');
        assert.match(await actions.nth(6).textContent(), /Needs the Castle Age/);
        await assertLayout(page, 'hud', label);
        // A long single building name must wrap or fit, never clip.
        await page.evaluate(() => {
          window.__stubEngine.selection = { count: 1, villagers: 0, military: 0, buildings: 1, focus: true, type: 'mining-camp', own: true, hp: 600, maxHp: 600, farmFood: false, state: 'idle', progress: '', progressPct: 0 };
          window.__stubEngine.push();
        });
        await page.waitForFunction(() => document.getElementById('hud-sel-title').textContent === 'Mining camp');
        await assertLayout(page, 'hud', label);
        assert.equal(await fitsViewport(page), true, `${label}: HUD fits the viewport`);
        const hudBoxes = await page.evaluate(() => [...document.querySelectorAll('#hud button')]
          .filter((b) => b.offsetParent !== null)
          .map((b) => { const r = b.getBoundingClientRect(); return { id: b.id || b.dataset.key, w: r.width, h: r.height, r: r.right, b: r.bottom }; }));
        for (const box of hudBoxes) {
          assert.ok(box.w >= 43.5 && box.h >= 43.5, `${label}: HUD target ${box.id} is at least 44x44 (${box.w}x${box.h})`);
          assert.ok(box.r <= view.viewport.width + 1 && box.b <= view.viewport.height + 1, `${label}: HUD target ${box.id} is on screen`);
        }
        await page.screenshot({ path: `${output}/5-design-hud-${label}.png` });

        const codesBefore = await page.evaluate(() => window.__stubEngine.codes.length);
        await press(actions.nth(0));
        await page.waitForFunction((n) => window.__stubEngine.codes.slice(n).includes(50100), codesBefore);
        await page.locator('#hud-toast').waitFor({ state: 'visible' });
        assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'canvas', `${label}: focus returns to the map after an action`);
        // Placement: the engine words it for a mouse; a phone must read tap instructions.
        await page.locator('#hud-cancel').waitFor({ state: 'visible' });
        const placing = { hint: await page.locator('#hud-hint').textContent(), toast: await page.locator('#hud-toast').textContent() };
        if (view.hasTouch) {
          assert.equal(placing.hint, 'Tap a tile, then tap it again to place · Hold or tap Cancel to stop', `${label}: placement hint speaks touch ${JSON.stringify(placing)}`);
          assert.doesNotMatch(placing.hint + placing.toast, /click|esc\b/i, `${label}: no mouse words in placement ${JSON.stringify(placing)}`);
        } else {
          // Desktop shows the engine's own placement detail, sentence cased.
          assert.equal(placing.hint, 'Left click place · Right click cancel', `${label}: desktop keeps the engine's mouse placement words ${JSON.stringify(placing)}`);
        }
        await assertLayout(page, 'hud', label);
        await page.screenshot({ path: `${output}/5-design-placing-${label}.png` });
        await press(page.locator('#hud-cancel'));
        await page.waitForFunction(() => window.__stubEngine.codes.includes(70000));
        await page.locator('#hud-cancel').waitFor({ state: 'hidden' });
        // aria-disabled, so Playwright's actionability check would refuse it; a player can still press it to hear why.
        await actions.nth(6).click({ force: true });
        assert.match(await page.locator('#hud-toast').textContent(), /Blacksmith is not available · needs the castle age/);
        assert.equal(await page.evaluate(() => window.__stubEngine.codes.includes(50700)), false, `${label}: a blocked action is not sent`);
        await page.locator('#hud-help-toggle').click();
        await page.locator('#hud-help').waitFor({ state: 'visible' });
        await assertLayout(page, 'help', label);
        await page.screenshot({ path: `${output}/5-design-help-${label}.png` });
        await page.locator('#hud-help-close').click();
        await page.locator('#hud-help').waitFor({ state: 'hidden' });

        // Victory scroll, then Play again and Change civilizations.
        await page.evaluate(() => window.__stubEngine.finish('victory'));
        const end = page.locator('#match-end');
        await end.waitFor({ state: 'visible' });
        assert.equal(await page.locator('#end-title').textContent(), 'Victory');
        assert.equal(await page.locator('#end-line').textContent(), 'The Britons hold the field. The Franks are broken.');
        assert.equal(await page.locator('#end-p1 .tag').textContent(), 'Victor');
        assert.equal(await page.locator('#end-ai .fate').textContent(), 'Town Center lost');
        assert.deepEqual(await page.locator('#end-tally tr').evaluateAll((rows) => rows.map((r) => r.textContent)),
          ['Age reachedFeudalDark', 'Techs learned10', 'Villagers94', 'Military40', 'Buildings standing60']);
        assert.equal(await fitsViewport(page), true, `${label}: end scroll fits the viewport`);
        await assertLayout(page, 'end', label);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'end-again', `${label}: Play again has focus`);
        await page.screenshot({ path: `${output}/5-design-end-${label}.png` });
        await withHubOpen('end');
        await page.locator('#end-again').click();
        await page.locator('#hud').waitFor({ state: 'visible' });
        await page.evaluate(() => window.__stubEngine.finish('defeat'));
        await end.waitFor({ state: 'visible' });
        assert.equal(await page.locator('#end-title').textContent(), 'Defeat');
        await assertLayout(page, 'end', label);
        await page.screenshot({ path: `${output}/5-design-defeat-${label}.png` });
        await page.locator('#end-change').click();
        await lobby.waitFor({ state: 'visible' });
        assert.match(await page.locator('#lobby-matchup').textContent(), /P1 Britons · AI Franks/, `${label}: the engine's picks survive the match`);
        assert.deepEqual(errors, [], `${label}: no page errors`);
        await context.close();
      }

      // Reduced motion: hovering a banner leaves the cloth still. Otherwise it waves.
      for (const reducedMotion of ['reduce', 'no-preference']) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion });
        await context.addInitScript(() => localStorage.setItem('empires.shortcutsSeen.v1', '1'));
        const page = await context.newPage();
        await stubEngine(page, url, stub);
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.locator('#lobby').waitFor({ state: 'visible', timeout: 15000 });
        await page.locator('#lobby-banners .banner').nth(4).hover();
        await page.waitForTimeout(600);
        const moved = await page.locator('#lobby-banners .banner').nth(4).evaluate((b) =>
          [...b.querySelectorAll('.strip')].some((s) => s.style.transform && s.style.transform !== 'none'));
        assert.equal(moved, reducedMotion !== 'reduce', `banner wave with reduced motion ${reducedMotion}`);
        if (reducedMotion !== 'reduce') await page.screenshot({ path: `${output}/5-design-wave.png` });
        await context.close();
      }

      // ?shell=classic keeps the classic canvas screens on a bridge engine.
      {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        await stubEngine(page, url, stub);
        await page.goto(`${url}?shell=classic`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__stubEngine && window.__stubEngine.classic === true);
        assert.equal(await page.locator('#lobby').isVisible(), false, 'classic mode keeps the design lobby hidden');
        await context.close();
      }
    }

    // 6. The published engine. With a bridge build the design lobby opens and
    //    a real skirmish starts from it; an older build keeps the classic path.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(() => localStorage.setItem('empires.shortcutsSeen.v1', '1'));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (window.__empiresShell && window.__empiresShell.mode === 'bridge' && !document.getElementById('lobby').hidden)
        || getComputedStyle(document.getElementById('start-hint')).display !== 'none', null, { timeout: 60000 });
      const mode = await page.evaluate(() => window.__empiresShell.mode);
      assert.deepEqual(await page.evaluate(() => ({ api: typeof (window.__empires && window.__empires.debug), flag: window.Module.empiresShell.debug, reply: typeof window.Module.empiresShell.debugResult })),
        { api: 'undefined', flag: undefined, reply: 'undefined' }, 'without ?debug=1 the page neither asks for nor exposes the debug bridge');
      if (mode === 'bridge') {
        assert.equal(await page.locator('#lobby-banners .banner').count(), 7, 'real engine: seven banners');
        await page.locator('#lobby-banners .banner').nth(6).click();
        await page.locator('#lobby-start').click();
        await page.locator('#hud').waitFor({ state: 'visible', timeout: 20000 });
        await page.waitForFunction(() => Number(document.getElementById('hud-food').textContent) > 0, null, { timeout: 10000 });
        assert.match(await page.locator('#hud-civ').textContent(), /^Celts/, 'real engine: P1 plays the picked civ');
        await page.screenshot({ path: `${output}/6-real-engine-hud.png` });
        console.log('empires real engine: design screens drive a skirmish');
      } else {
        console.log('empires real engine: no web shell bridge in this build, classic screens');
      }
      assert.deepEqual(errors, []);
      await context.close();
      // 7. Debug bridge on the same engine (bridge builds only).
      if (mode === 'bridge') await runDebugBridgeChecks(browser, url, output);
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
