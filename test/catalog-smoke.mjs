/**
 * Browser smoke rail for the rest of the catalog: /pitch/, /mars/, the
 * /empires/ shell, and the hub. `smoke:play` already covers /play/.
 *
 * Every assertion here goes through a hook the page exposes on purpose
 * (`window.__pitch`, `window.validateSaveCode`, `window.__empiresTelemetry`),
 * so this suite tests behaviour rather than markup that will churn.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { spriteIds } from '../mars/sprites.mjs';
import { launchOptions, startStaticServer, trackPageFailures } from './static-server.mjs';

const { origin, close } = await startStaticServer();

const checks = [];
function record(name) {
  checks.push(name);
  console.log(`  ok  ${name}`);
}

let browser;
try {
  browser = await chromium.launch(launchOptions());

  const desktop = { viewport: { width: 1280, height: 800 } };
  const mobile = {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  };

  // MarsScape calls its authority API, which a static file server does not
  // serve. The game is built to fall back to offline mode when that call fails,
  // so those 404s are expected here and are not asset regressions.
  const IGNORED_REQUESTS = [/\/api\//];

  async function open(path, contextOptions = desktop) {
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    const failures = trackPageFailures(page, origin, { ignore: IGNORED_REQUESTS });
    await page.goto(`${origin}${path}`, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    return { context, page, failures };
  }

  // ---------------------------------------------------------------- /pitch/
  {
    const { context, page, failures } = await open('/pitch/?debug');
    assert.deepEqual(failures, [], '/pitch/ must load without page or same-origin request errors');
    record('/pitch/ loads clean');

    // PR-102: master, SFX, and music are independent buses.
    await page.fill('#vol-slider', '40');
    await page.fill('#sfx-slider', '20');
    await page.fill('#music-slider', '10');
    const mix = await page.evaluate(() => ({
      master: window.__pitch.audio.volume,
      sfx: window.__pitch.audio.sfxVolume,
      music: window.__pitch.audio.musicVolume,
    }));
    assert.ok(Math.abs(mix.master - 0.4) < 0.01, 'master slider drives master volume');
    assert.ok(Math.abs(mix.sfx - 0.2) < 0.01, 'sfx slider drives the sfx bus');
    assert.ok(Math.abs(mix.music - 0.1) < 0.01, 'music slider drives the music bus');
    record('PR-102 master/SFX/music sliders are independent');

    await page.click('#mute-btn');
    assert.equal(await page.evaluate(() => window.__pitch.audio.muted), true, 'mute engages');
    await page.click('#mute-btn');
    assert.equal(await page.evaluate(() => window.__pitch.audio.muted), false, 'mute releases');
    record('PR-102 mute toggles both ways');

    // Music cue follows match state.
    await page.click('#kickoff-btn');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__pitch.music.cue), 'match', 'kick off starts the match bed');
    assert.ok(await page.evaluate(() => window.__pitch.music.timer > 0), 'the music scheduler is running');
    record('music bed starts on kick off');

    // Muting must not tear the scheduler down, or unmuting mid-match would
    // leave the bed permanently silent with nothing to restart it. The control
    // itself lives on the pre-match screen and is hidden now, so invoke its real
    // handler via .click() rather than a user-visible click.
    await page.evaluate(() => document.getElementById('mute-btn').click());
    await page.waitForTimeout(120);
    const whileMuted = await page.evaluate(() => ({
      muted: window.__pitch.audio.muted,
      timer: window.__pitch.music.timer,
      cue: window.__pitch.music.cue,
    }));
    assert.equal(whileMuted.muted, true, 'mute engaged');
    assert.ok(whileMuted.timer > 0, 'the music scheduler survives a mute');
    assert.equal(whileMuted.cue, 'match', 'the cue is retained through a mute');
    await page.evaluate(() => document.getElementById('mute-btn').click());
    record('music survives a mute/unmute round trip');

    // PR-103: the guide holds the show clock for its full duration.
    await page.evaluate(() => window.__pitch.startHalftime());
    await page.waitForTimeout(200);
    const armed = await page.evaluate(() => ({
      guide: window.__pitch.game.htGuide,
      clock: window.__pitch.game.htClock,
      max: window.__pitch.HT_GUIDE_SECONDS,
      cue: window.__pitch.music.cue,
    }));
    assert.equal(armed.max, 3, 'the guide is a 3 second beat');
    assert.ok(armed.guide > 0 && armed.guide <= 3, 'the guide is counting down');
    assert.equal(armed.clock, 26, 'the show clock is held while the guide plays');
    assert.equal(armed.cue, 'halftime', 'halftime swaps the music cue');
    record('PR-103 guide arms and freezes the show clock');

    // Wait on the condition, not the clock: the loop clamps dt to 0.1s per
    // frame, so on a slow headless renderer 3s of game time takes longer than
    // 3s of wall time and a fixed sleep would flake.
    await page.waitForFunction(() => window.__pitch.game.htGuide === 0, null, { timeout: 20_000 });
    await page.waitForFunction(() => window.__pitch.game.htClock < 26, null, { timeout: 20_000 });
    record('PR-103 show resumes after the guide');

    assert.ok(await page.evaluate(() => !!window.__pitch.pad), 'PR-105 gamepad state exists');
    record('PR-105 gamepad state wired');
    await context.close();
  }

  // ------------------------------------------------------ /pitch/ on mobile
  {
    const { context, page } = await open('/pitch/?debug', mobile);
    const geometry = await page.evaluate(() => {
      document.getElementById('touch').classList.add('on');
      const box = (id) => {
        const rect = document.getElementById(id).getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
      };
      return { shoot: box('btn-shoot'), sprint: box('btn-sprint'), vh: window.innerHeight, vw: window.innerWidth };
    });
    // PR-101: the cluster must stay in the bottom band, clear of the scoreboard.
    assert.ok(geometry.shoot.top > geometry.vh * 0.6, 'shoot button stays in the lower band');
    assert.ok(geometry.sprint.top > geometry.vh * 0.6, 'sprint button stays in the lower band');
    assert.ok(geometry.shoot.bottom <= geometry.vh, 'shoot button is inside the viewport');
    assert.ok(geometry.sprint.right < geometry.shoot.left, 'sprint and shoot do not overlap');
    record('PR-101 touch cluster is clear of the HUD and self-consistent');
    await context.close();
  }

  // ----------------------------------------------------------------- /mars/
  {
    const { context, page, failures } = await open('/mars/?view=2d');
    assert.deepEqual(failures, [], '/mars/?view=2d must load without page or same-origin request errors');
    record('/mars/?view=2d classic board loads clean');

    const boot = await page.locator('#bootStatus').textContent();
    assert.doesNotMatch(boot, /bitmap|commissioned assets|indexed commissioned/i, 'the title card does not print cache counts');
    await page.click('#startButton');
    await page.waitForTimeout(1200);
    await page.mouse.move(0, 0);
    const visibleLabels = (await page.locator('.map-piece .label:visible').allTextContents()).sort();
    assert.deepEqual(visibleLabels, [
      'East Iron Seam',
      'Habitat',
      'Ice Pocket',
      'Ice Scarp',
      'North Iron Seam',
      'South Iron Seam',
    ], 'sol 1 shows the five open seams and the habitat, not locked ores or unbuilt structure names');

    const pixelBoard = await page.locator('#isoBoard').evaluate((board) => ({
      mode: board.dataset.renderMode,
      sprites: Number(board.dataset.spritesDrawn),
      bitmaps: Number(board.dataset.spriteBitmaps),
    }));
    assert.equal(pixelBoard.mode, 'pixel', 'pixel art is the default renderer');
    const commissionedIndex = JSON.parse(readFileSync(new URL('../mars/assets/commissioned/index.json', import.meta.url), 'utf8'));
    assert.equal(
      pixelBoard.bitmaps,
      spriteIds().length + commissionedIndex.availableExports,
      'all code-owned and commissioned sprites are cached as ImageBitmap assets',
    );
    assert.ok(pixelBoard.sprites > 0, 'supported board entities render through drawSprite');
    record('MarsScape board renders cached ImageBitmap sprites');

    await page.click('#pixelModeButton');
    const proceduralBoard = await page.locator('#isoBoard').evaluate((board) => ({
      mode: board.dataset.renderMode,
      sprites: Number(board.dataset.spritesDrawn),
      procedural: Number(board.dataset.proceduralDrawn),
    }));
    assert.equal(proceduralBoard.mode, 'procedural', 'the toggle switches renderers');
    assert.equal(proceduralBoard.sprites, 0, 'pixel sprites leave the board when disabled');
    assert.ok(proceduralBoard.procedural > 0, 'procedural fallback renders the board entities');
    await page.click('#pixelModeButton');
    assert.equal(await page.locator('#pixelModeButton').getAttribute('aria-pressed'), 'true');
    record('MarsScape pixel toggle preserves the procedural fallback');

    assert.ok(await page.locator('.charge-track').count() > 0, 'MS-102 charge bars render');
    record('MS-102 node depletion bars render');

    const tooltip = await page.locator('.skill-row--expandable').first().getAttribute('title');
    assert.match(tooltip, /XP:/, 'MS-103 tooltip carries current XP');
    assert.match(tooltip, /Next: level/, 'MS-103 tooltip carries the next-level target');
    await page.locator('.skill-row--expandable').first().click();
    assert.equal(await page.locator('.skill-detail').first().isVisible(), true, 'MS-103 tap expands the detail');
    record('MS-103 skill tooltips and tap-expand work');

    await page.click('[data-tab="pack"]');
    assert.ok(await page.locator('.inventory-grid .pspr').count() > 0, 'the production inventory renders the sprite registry');
    record('MarsScape sprites are integrated into the production pack UI');

    const cleanedCommands = await page.evaluate(() => window.__marsTest.cleanPendingCommands([
      { id: 'plant-1', type: 'plant', plotIndex: 2, cropId: 'soy', useFertilizer: true, ignored: 'drop-me' },
      { id: 'deposit-1', type: 'deposit', itemId: 'iron_ore', qty: 7 },
      { id: 'clock-1', type: 'overclock', on: false },
    ]));
    assert.deepEqual(cleanedCommands, [
      { id: 'plant-1', type: 'plant', plotIndex: 2, cropId: 'soy', useFertilizer: true },
      { id: 'deposit-1', type: 'deposit', itemId: 'iron_ore', qty: 7 },
      { id: 'clock-1', type: 'overclock', on: false },
    ], 'offline commands retain every command-specific payload field');
    record('offline queue persistence retains command payloads');

    await page.evaluate(async () => {
      const { createState, xpForLevel } = await import('/mars/engine.mjs');
      const next = createState(Date.now());
      next.postgame = true;
      next.built.depot = true;
      next.skills.mining = { xp: xpForLevel(25), level: 25 };
      next.drones = [{ nodeId: null, t: 0 }];
      next.extraNodes = [{
        id: 'rich-vein-1', name: 'Rich Vein 1', item: 'titanium_ore',
        xp: 120, hard: 6, lvl: 25, yieldBase: 2, x: 2, y: 1,
      }];
      window.__marsTest.setState(next);
    });
    assert.equal(await page.locator('[data-command="gather"][data-id="expedition-beacon"]').count(), 1, 'postgame beacon renders on the map');
    assert.equal(await page.locator('[data-command="gather"][data-id="rich-vein-1"]').count(), 1, 'discovered rich vein renders on the map');
    await page.click('[data-tab="depot"]');
    assert.equal(await page.locator('[data-action="deployDrone"][data-id="expedition-beacon"]').count(), 1, 'postgame beacon is a drone target');
    assert.equal(await page.locator('[data-action="deployDrone"][data-id="rich-vein-1"]').count(), 1, 'discovered rich vein is a drone target');
    record('dynamic postgame nodes render on the map and in drone targeting');

    // MS-104: every malformed shape must be rejected before any state is applied.
    const validation = await page.evaluate(() => {
      const check = window.validateSaveCode;
      return {
        empty: check('').ok,
        notBase64: check('!!!not base64!!!').ok,
        badJson: check(btoa('this is not json')).ok,
        noState: check(btoa(JSON.stringify({ hello: 1 }))).ok,
        unsigned: check(btoa(JSON.stringify({ state: {} }))).ok,
      };
    });
    for (const [shape, accepted] of Object.entries(validation)) {
      assert.equal(accepted, false, `MS-104 must reject the "${shape}" save code`);
    }
    record('MS-104 save import rejects every malformed shape');

    // MS-105: wheel zoom moves the view transform.
    const scale = await page.evaluate(() => {
      const viewport = document.getElementById('isoViewport');
      const rect = viewport.getBoundingClientRect();
      viewport.dispatchEvent(new WheelEvent('wheel', {
        deltaY: -120, bubbles: true, cancelable: true,
        clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2,
      }));
      return getComputedStyle(document.getElementById('isoBoard')).getPropertyValue('--user-scale').trim();
    });
    assert.ok(Number.parseFloat(scale) > 1, 'MS-105 wheel zoom updates --user-scale');
    record('MS-105 map zoom responds');

    const legacySessionId = '44444444-4444-4444-8444-444444444444';
    await page.evaluate(async (legacyId) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('marsscape-secure-v1', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const key = await new Promise((resolve, reject) => {
        const request = db.transaction('keys', 'readonly').objectStore('keys').get('local-envelope-hmac');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      const state = {
        version: 3,
        seq: 17,
        inventory: { iron_ore: 9 },
        farm: { plantedAt: Date.now() - 45_000, ready: false },
      };
      const pendingCommands = [{ id: 'legacy-gather', type: 'gather', nodeId: 'iron-north' }];
      const payload = JSON.stringify({ sessionId: legacyId, mode: 'offline', signature: '', state, pendingCommands });
      const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
      let binary = '';
      for (const byte of new Uint8Array(signature)) binary += String.fromCharCode(byte);
      const localHmac = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
      localStorage.setItem('marsscape.sessionId.v3', legacyId);
      localStorage.setItem('marsscape.session.v3', JSON.stringify({
        sessionId: legacyId, mode: 'offline', signature: '', state, pendingCommands,
        hmacVersion: 1, localHmac,
      }));
      localStorage.setItem('marsscape.sessionId.v4', '55555555-5555-4555-8555-555555555555');
      localStorage.removeItem('marsscape.session.v4');
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function blockOldPageSave(key, value) {
        if (key === 'marsscape.session.v4' || key === 'marsscape.sessionId.v4') return;
        return setItem.call(this, key, value);
      };
    }, legacySessionId);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => localStorage.getItem('marsscape.session.v4'));
    const migrated = await page.evaluate(() => ({
      sessionId: localStorage.getItem('marsscape.sessionId.v4'),
      envelope: JSON.parse(localStorage.getItem('marsscape.session.v4')),
    }));
    assert.equal(migrated.sessionId, legacySessionId, 'v3 authority identity replaces an orphaned v4 id');
    assert.equal(migrated.envelope.state.version, 5, 'v3 state is rewritten into the v4 envelope key at the current engine');
    assert.equal(migrated.envelope.state.seq, 17, 'v3 progression survives migration');
    assert.equal(migrated.envelope.state.inventory.iron_ore, 9, 'v3 resources survive migration');
    assert.equal(migrated.envelope.state.farm.plots[0].crop, 'potato', 'v3 greenhouse progress survives migration');
    assert.equal(migrated.envelope.pendingCommands[0].nodeId, 'iron-north', 'v3 queued commands survive migration');
    record('signed v3 session and save envelopes migrate without resetting progression');
    await context.close();
  }

  // ---------------------------------------------------------- /mars/ mobile
  {
    const { context, page } = await open('/mars/', mobile);
    await page.click('#startButton');
    await page.waitForTimeout(900);
    // Phones keep the map tall: the Mission Log footer sits behind a Log tab.
    const mapBeforeLog = await page.evaluate(() => ({
      map: document.querySelector('#isoViewport').getBoundingClientRect().height,
      footerHidden: getComputedStyle(document.querySelector('.command-log')).display === 'none',
      pageScroll: document.documentElement.scrollHeight - window.innerHeight,
    }));
    assert.equal(mapBeforeLog.footerHidden, true, 'MS-110 the log footer waits behind the Log tab on phones');
    assert.ok(mapBeforeLog.map >= 260, `MS-110 the phone map keeps a playable height (${Math.round(mapBeforeLog.map)}px)`);
    assert.ok(mapBeforeLog.pageScroll <= 1, 'MS-110 the page itself never scrolls');
    await page.click('[data-tab="log"]');
    await page.waitForTimeout(150);
    const layout = await page.evaluate(() => ({
      vw: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      meters: [...document.querySelectorAll('.meter, .sol-card')]
        .map((el) => el.getBoundingClientRect().right),
      buttons: [...document.querySelectorAll('.footer-actions button')]
        .map((el) => ({ right: el.getBoundingClientRect().right, height: el.getBoundingClientRect().height })),
    }));
    assert.ok(layout.scrollWidth <= layout.vw + 1, 'MS-101 no horizontal overflow at 390px');
    for (const right of layout.meters) {
      assert.ok(right <= layout.vw + 1, 'MS-101 stat cards fit the viewport');
    }
    for (const button of layout.buttons) {
      assert.ok(button.right <= layout.vw + 1, 'MS-101 footer buttons fit the viewport');
      assert.ok(button.height >= 40, 'MS-101 footer buttons keep a thumb-sized target');
    }
    record('MS-101 mobile layout fits a 390px viewport');
    await context.close();
  }

  // ---------------------------------------------------- /mars/ Jezero 3D
  {
    const { context, page, failures } = await open('/mars/?quality=low');
    await page.click('#startButton');
    await page.waitForFunction(() => document.getElementById('isoBoard')?.dataset.view === '3d' && window.__mars3d, null, { timeout: 20000 });
    assert.deepEqual(failures, [], '/mars/ 3D Jezero must load without page or request errors');
    const frame = await page.evaluate(() => window.__mars3d.stats());
    assert.equal(frame.quality, 'low');
    assert.ok(frame.calls > 0 && frame.calls <= 250, `low tier draw calls ${frame.calls}`);
    assert.ok(frame.triangles > 1000, 'the crater submits triangles');
    assert.equal(frame.artBytes, 0);
    const played = await page.evaluate(async () => {
      const { createState } = await import('/mars/engine.mjs');
      const next = createState(Date.now());
      window.__marsTest.setState(next);
      const iron = window.__mars3d.project('node', 'iron-north');
      const hit = iron ? window.__mars3d.pickAt(iron.x, iron.y) : null;
      document.querySelector('[data-command="raise"][data-id="solar"]').click();
      document.querySelector('[data-command="raise"][data-id="greenhouse"]').click();
      await new Promise((resolve) => setTimeout(resolve, 80));
      document.querySelector('[data-command="bed"][data-plot="0"]').click();
      await new Promise((resolve) => setTimeout(resolve, 80));
      const text = JSON.parse(window.render_game_to_text());
      return {
        iron,
        hit: hit && { kind: hit.kind, id: hit.id },
        builtSolar: text.built.solar,
        builtGreenhouse: text.built.greenhouse,
      };
    });
    assert.equal(played.builtSolar, true, 'raising the solar array from the 3D map');
    assert.equal(played.builtGreenhouse, true, 'raising the greenhouse from the 3D map');
    await page.waitForFunction(() => {
      const text = JSON.parse(window.render_game_to_text());
      return text.colonyPlots?.[0]?.crop === 'potato';
    }, null, { timeout: 4000 });
    assert.ok(played.iron && Number.isFinite(played.iron.x), 'iron seam projects onto the canvas');
    record('Jezero 3D raises a building and plants the grow-bed');
    await page.click('#tickButton');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#tickButton').textContent(), 'Sync clock');
    assert.match(await page.locator('#tickButton').getAttribute('aria-label'), /ticks to the next sol/);
    assert.equal(await page.locator('#solValue').textContent(), '1', 'Sync clock does not skip the displayed sol');
    assert.match(await page.locator('#eventLog').innerText(), /Mission clock synced\./);
    assert.match(await page.locator('#eventLog').innerText(), /ticks to the next sol/);
    record('Sync clock logs a tick without skipping Sol 1');
    for (const tab of ['skills', 'pack', 'forge', 'build', 'farm', 'depot', 'research', 'travel']) {
      await page.click(`#tab-${tab}`);
      assert.match(await page.locator('#panelBody .legacy-note').innerText(), /Legacy grind\. Jezero does not use level 99, pack slots, or gear/);
    }
    record('classic-board tabs show the existing legacy note');
    await context.close();
  }

  // ------------------------------------------------------- /mars/art-spec.html
  {
    const { context, page, failures } = await open('/mars/art-spec.html');
    assert.deepEqual(failures, [], '/mars/art-spec.html must load without page or same-origin request errors');
    const registeredSpriteCount = spriteIds().length;
    await page.waitForFunction(
      (expected) => Number(document.documentElement.dataset.spriteBitmaps) === expected,
      registeredSpriteCount,
    );
    const contract = await page.evaluate(() => JSON.parse(window.render_spec_to_text()));
    assert.equal(contract.projection, '2:1 dimetric');
    assert.deepEqual(contract.logicalTile, [84, 42]);
    assert.deepEqual(contract.drawnTile, [66, 34]);
    assert.equal(contract.spriteBitmaps, registeredSpriteCount);
    record('MarsScape render-contract page proves geometry and bitmap cache');
    await context.close();
  }

  // -------------------------------------------------------------- /empires/
  {
    const { context, page } = await open('/empires/');
    const capabilities = await page.evaluate(() => window.__empiresCapabilities);
    assert.ok(capabilities, 'EM-104 capability probe ran');
    assert.equal(capabilities.wasm, true, 'EM-104 detects WebAssembly on Chromium');
    assert.equal(capabilities.simd, true, 'EM-104 SIMD probe is not a false negative on Chromium');
    assert.ok(capabilities.webgl, 'EM-104 detects a WebGL context');
    record('EM-104 capability probe reports accurately');

    await page.keyboard.press('F3');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('#telemetry').isVisible(), true, 'EM-103 F3 shows the overlay');
    assert.match(await page.locator('#telemetry').textContent(), /FPS/, 'EM-103 overlay reports FPS');
    await page.keyboard.press('F3');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#telemetry').isVisible(), false, 'EM-103 F3 hides it again');
    record('EM-103 telemetry overlay toggles');

    const opened = await page.evaluate(() => {
      window.__empiresShortcuts.open();
      return document.getElementById('shortcuts').classList.contains('is-open');
    });
    assert.equal(opened, true, 'EM-102 shortcut guide opens');
    assert.ok(await page.evaluate(() => !!window.__empiresAudio), 'EM-105 audio tracker installed');
    record('EM-102 guide opens and EM-105 audio tracker is installed');
    await context.close();
  }

  // ------------------------------------------------------------ hub + nav
  {
    const { context, page } = await open('/');
    assert.equal(await page.locator('link[rel="manifest"]').count(), 1, 'HUB-104 manifest is linked');
    assert.equal(await page.locator('.game-card').count(), 7, 'seven playable titles');
    const motion = await page.locator('.game-card').evaluateAll(cards => cards.map(card => getComputedStyle(card).animationName));
    assert.ok(motion.every(name => name === 'none'), 'tickets never loop at rest');
    await page.getByRole('button', { name: /Pick for me/ }).click();
    await page.waitForFunction(() => document.querySelector('.detail-view:not([hidden])'));
    assert.match(new URL(page.url()).hash, /^#game-/);
    assert.equal(await page.locator('.detail-view:visible .primary').count(), 1, 'selection offers a direct launch link');
    record('HUB-103/104 catalog, deliberate selection and manifest');
    await context.close();
  }

  for (const path of ['/play/', '/mars/', '/pitch/', '/garden/', '/empires/']) {
    const { context, page } = await open(path);
    const nav = await page.evaluate(() => {
      const bar = document.querySelector('.mixnav');
      if (!bar) return null;
      return {
        controls: bar.querySelectorAll('a, button:not(.mixnav-handle)').length,
        handle: bar.querySelectorAll('.mixnav-handle').length,
        api: !!window.__mixmashNav,
      };
    });
    assert.ok(nav, `HUB-102 nav is present on ${path}`);
    assert.equal(nav.controls, 4, `HUB-102 nav has all four controls on ${path}`);
    assert.equal(nav.handle, 1, `HUB-102 nav collapses to one handle on ${path}`);
    assert.equal(nav.api, true, `HUB-102 nav API is exposed on ${path}`);
    await context.close();
  }
  record('HUB-102 shared nav is present on every game path');

  console.log(`\ncatalog smoke: ${checks.length} checks passed`);
} finally {
  try {
    if (browser) await browser.close();
  } finally {
    await close();
  }
}
