/** Homepage product journeys, bounded layout, fallback, theme and catalog integrity. */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { playableGames, studio } from '../src/hub/catalog.mjs';
import { startStaticServer, trackPageFailures } from './static-server.mjs';
// Keep the local fixture independent of the production analytics service.
const analyticsBeacon = /<script\b[^>]*\bsrc="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"[^>]*><\/script>/;
const server = process.env.LANDING_BASE_URL ? null : await startStaticServer({
  transformIndex: html => html.replace(analyticsBeacon, ''),
});
const origin = process.env.LANDING_BASE_URL || server.origin;
const output = process.env.LANDING_SCREENSHOT_DIR || await mkdtemp(join(tmpdir(), 'mixmash-landing-'));
await mkdir(output, { recursive: true });
const results = [];
const dimensions = [[1440,900], [375,812], [844,390], [320,256], [3840,1080], [768,900], [320,812], [1366,768], [1280,720], [1470,830]];
// 375x812 dropped out on 2026-11-23: seven phone cards (68 px minimum, 44 px Details link) cannot share
// one screen, so the phone uses the brief's explicit pagination. Overflow, targets and paging reach are still checked.
const noPaging = new Set(['1440x900', '1366x768', '1280x720', '1470x830']);
async function fit(page, label) {
  const state = await page.evaluate(() => {
    const d = document.documentElement;
    const controls = [...document.querySelectorAll('a,button')].filter(e => e.getClientRects().length && !e.closest('[hidden]') && !e.classList.contains('skip-link'));
    const clipped = controls.filter(e => {
      if (e.closest('[data-web2-scroll]')?.scrollHeight > e.closest('[data-web2-scroll]')?.clientHeight) return false;
      const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
    }).map(e => e.textContent.trim());
    return { root: [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight], clipped };
  });
  assert.deepEqual(state, { root: [0,0], clipped: [] }, `${label}: ${JSON.stringify(state)}`);
}
// The detail cover shows its whole picture, and the text fills the width left beside it, or the full width
// when the cover is stacked below it or hidden on short screens.
async function detailLayout(view, label) {
  const layout = await view.evaluate(node => {
    const body = node.querySelector('.detail-body'), copy = node.querySelector('.detail-copy').getBoundingClientRect();
    const frame = node.querySelector('.detail-art'), img = frame.querySelector('img');
    const outer = body.getBoundingClientRect(), art = frame.getBoundingClientRect(), picture = img.getBoundingClientRect();
    const visible = art.width > 0 && art.height > 0;
    const beside = visible && art.top < copy.bottom && copy.top < art.bottom;
    const left = beside ? art.right + parseFloat(getComputedStyle(body).columnGap) : outer.left;
    const right = outer.left + body.clientWidth; // Excludes a classic scrollbar.
    return {
      visible, fit: getComputedStyle(img).objectFit, natural: [img.naturalWidth, img.naturalHeight],
      picture: [picture.width, picture.height],
      spill: visible ? Math.max(art.left - picture.left, picture.right - art.right, art.top - picture.top, picture.bottom - art.bottom) : 0,
      unused: [copy.left - left, right - copy.right],
    };
  });
  const detail = `${label}: ${JSON.stringify(layout)}`;
  if (layout.visible) {
    assert.ok(layout.natural[0] > 0 && layout.picture[0] > 0 && layout.picture[1] > 0, `cover is drawn, ${detail}`);
    assert.ok(['contain', 'scale-down'].includes(layout.fit), `cover is not cropped or stretched, ${detail}`);
    assert.ok(layout.spill <= 1, `cover stays inside its frame, ${detail}`);
  }
  assert.ok(layout.unused.every(gap => Math.abs(gap) <= 1), `text uses the available width, ${detail}`);
}
// Open a game's detail view by its #game-<id> link. page.goto() to a URL that differs only in the
// fragment is a same-document navigation, and the hub switches views from its own hashchange listener.
// Set the hash inside the page instead, the way clicking the card's Details link does, then make the hub
// re-read it by dispatching hashchange. Then poll the detail view's own hidden flag from Node with
// page.evaluate (a plain round trip) rather than page.waitForFunction, whose default polling rides
// requestAnimationFrame. On failure, report the hash and which views are shown.
async function openDetail(page, id, label, timeout = 10000) {
  await page.evaluate(gameId => {
    const next = `#game-${gameId}`;
    if (location.hash !== next) location.hash = next;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, id);
  const deadline = Date.now() + timeout;
  let diag;
  for (;;) {
    diag = await page.evaluate(gameId => {
      const view = document.getElementById(`game-${gameId}`);
      return {
        shown: !!view && !view.hidden,
        hash: location.hash,
        ready: document.readyState,
        enhanced: document.documentElement.classList.contains('enhanced'),
        visibility: document.visibilityState,
        target: view ? (view.hidden ? 'hidden' : 'shown') : 'missing',
        views: [...document.querySelectorAll('.view')].map(v => `${v.id}:${v.hidden ? 'hidden' : 'shown'}`),
      };
    }, id);
    if (diag.shown) return;
    if (Date.now() > deadline) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`${label} ${id} details did not open within ${timeout} ms: ${JSON.stringify(diag)}`);
}

// Click a link/button and wait for the state it should cause, polled from Node. A plain locator.click()
// waits on actionability (visible, stable, enabled, receiving events) using rAF-driven checks and failed
// with a 10 s TimeoutError on a loaded runner (back-link in CI run 49551121257). Wait for the element to be
// attached and visible, try a short real click, fall back to el.click() in the page (same click event, same
// hub handler), then poll the expected state with page.evaluate until it holds. On failure, report the hash
// and which views are shown.
async function activate(page, selector, label, isDone, arg, timeout = 10000) {
  const target = page.locator(selector).first();
  await target.waitFor({ state: 'visible', timeout });
  try { await target.click({ timeout: 3000 }); }
  catch { await target.evaluate(el => el.click()); }
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await page.evaluate(isDone, arg)) return;
    if (Date.now() > deadline) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const diag = await page.evaluate(() => ({ hash: location.hash, views: [...document.querySelectorAll('.view')].map(v => v.id + ':' + (v.hidden ? 'hidden' : 'shown')) }));
  throw new Error(label + ' ' + selector + ' did not reach its expected state within ' + timeout + ' ms: ' + JSON.stringify(diag));
}
const gamesShown = () => !document.getElementById('games').hidden;
const viewShown = id => { const v = document.getElementById(id); return !!v && !v.hidden; };
const hashIsGame = () => /^#game-/.test(location.hash);

try {
 for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
  const browser = await launcher.launch();
  try {
   for (const [width,height] of dimensions) {
    const context = await browser.newContext({ viewport: { width,height }, hasTouch: width < 701, serviceWorkers: 'block', colorScheme: 'dark' });
    const page = await context.newPage(); page.setDefaultTimeout(10000); page.setDefaultNavigationTimeout(15000);
    const failures = trackPageFailures(page, new URL(origin).origin);
    const responses = [];
    page.on('response', response => responses.push(response));
    await page.goto(origin, { waitUntil: 'networkidle' });
    let initialBytes = null, journeyBytes = null;
    if (width === 1440 && height === 900) {
      const requested = responses.map(r => r.url());
      assert.ok(!requested.some(url => /\.wasm|\/play\/.*\.js|\/mars\/.*\.js|\/front-of-house\/.*\.js/.test(url)), 'homepage requests no game runtime');
      const initial = [...new Map(responses.filter(r => r.ok()).map(r => [r.url(), r])).values()];
      initialBytes = 0; for (const response of initial) initialBytes += (await response.body()).length;
      console.log(`${engine} ${width}×${height} initial homepage transfer: ${initialBytes} bytes`);
      assert.ok(initialBytes <= 500000, `initial homepage transfer budget: ${initialBytes}`);
    }
    assert.equal(await page.title(), studio.title);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light', 'fresh visit defaults light despite system dark');
    assert.equal(await page.locator('.game-card').count(), playableGames.length);
    if (noPaging.has(`${width}x${height}`)) {
      assert.ok(await page.locator('#pager').isHidden(), `no paging at ${width}x${height}`);
      const playLinks = await page.locator('.game-card:visible .play-link').evaluateAll(links => links.filter(link => { const r = link.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }).length);
      assert.equal(playLinks, playableGames.length, `all ${playableGames.length} Play links visible without paging at ${width}x${height}`);
    }
    const visited = new Set();
    do {
      for (const card of await page.locator('.game-card:visible').all()) {
        visited.add(await card.getAttribute('data-game'));
        assert.ok(await card.locator('.play-link').getAttribute('aria-label'));
        const box = await card.locator('.play-link').boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44, '44px launch targets');
        const image = card.locator('img');
        if (await image.isVisible()) await image.evaluate(img => img.decode());
      }
      await fit(page, `${engine} ${width} library`);
      if (await page.locator('#pager').isHidden() || await page.locator('#next-page').isDisabled()) break;
      await page.locator('#next-page').click();
    } while (visited.size <= playableGames.length);
    assert.equal(visited.size, playableGames.length, 'pagination exposes every game');
    while (await page.locator('#previous-page').isVisible() && await page.locator('#previous-page').isEnabled()) await page.locator('#previous-page').click();
    await page.screenshot({ path: join(output, `${engine}-${width}-light.png`) });
    await page.locator('#theme-toggle').click();
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark', 'choice persists');
    await fit(page, `${engine} ${width} dark`);
    await page.screenshot({ path: join(output, `${engine}-${width}-dark.png`) });
    for (const game of playableGames) {
      await openDetail(page, game.id, `${engine} ${width}`);
      const view = page.locator(`#game-${game.id}`);
      assert.ok(await view.locator('.back-link').isVisible(), 'detail controls are rendered');
      assert.equal(await view.locator('.primary').getAttribute('href'), game.route);
      assert.ok((await view.innerText()).includes(game.saving));
      const artwork = view.locator('.detail-art img');
      if (await artwork.isVisible()) await artwork.evaluate(img => img.decode());
      await fit(page, `${engine} ${width} ${game.id} details`);
      await detailLayout(view, `${engine} ${width}x${height} ${game.id}`);
      await activate(page, `#game-${game.id} .back-link`, `${engine} ${width} ${game.id} Back`, gamesShown);
      assert.equal(await page.locator(':focus').getAttribute('id'), `details-${game.id}`, 'Back restores originating title');
    }
    await activate(page, '#pick-game', `${engine} ${width} Pick for me`, hashIsGame);
    const firstPick = new URL(page.url()).hash;
    assert.ok(playableGames.some(g => firstPick === `#game-${g.id}`));
    await activate(page, '.detail-view:not([hidden]) .back-link', `${engine} ${width} Back after pick`, gamesShown);
    await activate(page, '#pick-game', `${engine} ${width} Pick for me again`, hashIsGame);
    assert.notEqual(new URL(page.url()).hash, firstPick, 'Pick for me avoids immediate repeat');
    await page.goBack();
    await page.waitForFunction(() => !document.getElementById('games').hidden);
    await page.locator('#nav-studio').click(); await page.waitForFunction(() => !document.getElementById('studio').hidden); await fit(page, `${engine} ${width} studio`);
    await page.locator('#nav-studio').focus(); await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => !document.getElementById('games').hidden);
    assert.equal(await page.locator(':focus').getAttribute('id'), 'nav-games', 'arrow key keeps focus on tabs');
    if (width === 1440) {
      const requested = responses.map(r => r.url());
      assert.ok(!requested.some(url => /\.wasm|\/play\/.*\.js|\/mars\/.*\.js|\/front-of-house\/.*\.js/.test(url)), 'homepage requests no game runtime');
      const unique = [...new Map(responses.filter(r => r.ok()).map(r => [r.url(), r])).values()];
      let bytes = 0; for (const response of unique) bytes += (await response.body()).length;
      journeyBytes = bytes;
      await page.evaluate(() => { localStorage.setItem('front_of_house_v1', 'unchanged-game-sentinel'); localStorage.setItem('mixmash_opts', 'unchanged-options'); });
      await page.locator('#theme-toggle').click(); await page.locator('#pick-game').click(); await page.reload();
      assert.deepEqual(await page.evaluate(() => [localStorage.getItem('front_of_house_v1'), localStorage.getItem('mixmash_opts')]), ['unchanged-game-sentinel','unchanged-options']);
    }
    assert.deepEqual(failures, []);
    results.push({ engine,width,height,initialBytes,journeyBytes,passed:true }); console.log(`${engine} ${width}×${height} passed`); await context.close();
   }
   // A direct detail link must return to its card even before catalog capacity was measured.
   for (const height of [500,812]) {
    const context = await browser.newContext({ viewport: { width:375, height }, serviceWorkers:'block' });
    const page = await context.newPage();
    await page.goto(new URL('#game-mars', origin).href);
    await page.waitForFunction(() => !document.getElementById('game-mars').hidden);
    const selector = height > 650 ? '#game-mars .detail-body' : '#game-mars .detail-copy';
    const panel = page.locator(selector);
    await panel.hover(); await page.mouse.wheel(0,600);
    // Wait for the wheel's final pixel before sampling the position to restore.
    await page.waitForFunction(selector => { const e = document.querySelector(selector); return e.scrollTop > 0 && e.scrollTop >= e.scrollHeight - e.clientHeight; }, selector);
    const scroll = await panel.evaluate(e => e.scrollTop);
    await activate(page, '#game-mars .back-link', `${engine} direct detail Back`, gamesShown);
    assert.ok(await page.locator('#details-mars').isVisible(), 'direct-link return exposes originating card');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'details-mars');
    await activate(page, '#details-mars', `${engine} direct detail reopen`, viewShown, 'game-mars');
    assert.equal(await panel.evaluate(e => e.scrollTop), scroll, 'detail scroll restored after navigation');
    // Restoration must hold against styled layout: sample after the load event, by which the hub has
    // redone any restore that ran before its stylesheet applied.
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !document.getElementById('game-mars').hidden);
    assert.equal(await panel.evaluate(e => e.scrollTop), scroll, 'detail scroll restored after reload');
    // Slow stylesheet (a busy device or slow network): WebKit runs the hub module before styles apply.
    await page.route('**/src/hub/style.css', async route => { await new Promise(resolve => setTimeout(resolve, 600)); await route.continue(); });
    await page.reload({ waitUntil: 'load' });
    await page.unroute('**/src/hub/style.css');
    assert.equal(await panel.evaluate(e => e.scrollTop), scroll, 'detail scroll restored after reload with a slow stylesheet');
    await fit(page, `${engine} direct detail`); await context.close();
   }
   // No JavaScript retains complete links and native detail navigation.
   for (const disabled of ['scripts','storage']) {
    const context = await browser.newContext({ viewport: {width:375,height:812}, javaScriptEnabled: disabled !== 'scripts', serviceWorkers:'block' });
    if (disabled === 'storage') await context.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }); });
    const page = await context.newPage(); await page.goto(origin);
    assert.equal(await page.locator('.game-card .play-link').count(), playableGames.length);
    if (disabled === 'scripts') { await page.locator('#details-mixmash').click(); assert.ok(await page.locator('#game-mixmash').isVisible()); }
    else { await page.locator('#theme-toggle').click(); assert.equal(await page.locator('html').getAttribute('data-theme'),'dark'); }
    await fit(page, `${engine} ${disabled} fallback`); await context.close();
   }
  } finally { await browser.close(); }
 }
 console.log(`Landing passed ${results.length} browser/viewport views plus fallback, theme, detail, history, selection and budget checks. Evidence: ${output}`);
} finally {
 await writeFile(join(output,'report.json'), JSON.stringify(results,null,2));
 await server?.close();
}
