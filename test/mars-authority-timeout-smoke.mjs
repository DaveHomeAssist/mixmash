// Q-006 regression: when the colony authority does not answer, the MarsScape boot screen
// stops waiting after a bounded timeout (8 s) and offers Retry, Continue offline and Export save.
// Before the fix the boot screen stayed on "Checking colony authority..." forever and
// Start Expedition was never wired.
// Usage: node test/mars-authority-timeout-smoke.mjs   (SMOKE_BASE_URL to test a deploy, e.g. https://mixmash.games/)
import { createRequire } from 'node:module';
import { startStaticServer } from './static-server.mjs';
import { createState } from '../mars/engine.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

const TIMEOUT_MS = 8000;
const AUTHORITY = /mixmash-marsscape-authority\.vercel\.app\/api\/|\/mars\/api\/|\/api\/sessions/;
const authorityFixture = { sessionId: 'q006-smoke-session', state: createState() };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const recovery = (p) => p.evaluate(() => {
  const box = document.getElementById('bootRecovery');
  const ids = ['bootRetryButton', 'bootOfflineButton', 'bootExportButton'];
  const buttons = ids.map((id) => {
    const b = document.getElementById(id);
    if (!b) return { id, missing: true };
    const r = b.getBoundingClientRect();
    return { id, text: b.textContent.trim(), w: r.width, h: r.height, visible: r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden' };
  });
  return {
    shown: !!box && !box.hidden,
    buttons,
    status: document.getElementById('bootStatus')?.textContent.trim(),
    startHidden: document.getElementById('startButton')?.hidden,
    bootVisible: !document.getElementById('boot').classList.contains('hide'),
  };
});

function assertRecovery(state, label) {
  assert.equal(state.shown, true, label + ': recovery options are shown');
  assert.deepEqual(state.buttons.map((b) => b.text), ['Retry', 'Continue offline', 'Export save'], label + ': three labelled controls');
  for (const b of state.buttons) {
    assert.ok(b.visible, label + ': ' + b.text + ' is visible');
    assert.ok(b.w >= 44 && b.h >= 44, label + ': ' + b.text + ' is at least 44x44 (' + b.w + 'x' + b.h + ')');
  }
  assert.match(state.status, /did not answer/, label + ': status explains the timeout');
  assert.equal(state.bootVisible, true, label + ': still on the boot screen');
}

async function openStalled(browser, base, viewport) {
  const context = await browser.newContext({ viewport, hasTouch: viewport.width < 1000, isMobile: viewport.width < 1000 });
  const page = await context.newPage();
  const held = [];
  const control = { mode: 'stall', requests: 0 };
  await page.route(AUTHORITY, async (route) => {
    control.requests += 1;
    if (control.mode === 'stall') { held.push(route); return; }
    if (control.mode === 'fail') { await route.abort('failed'); return; }
    // Answer as the authority would (the local static server has no /mars/api).
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(authorityFixture) });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message() + '\n' + (d.defaultValue() || '')); await d.dismiss().catch(() => {}); });
  const t0 = Date.now();
  await page.goto(base + '/mars/', { waitUntil: 'load' });
  return { context, page, held, control, errors, dialogs, t0 };
}

async function waitRecovery(page, ms = TIMEOUT_MS + 7000) {
  await page.waitForFunction(() => { const b = document.getElementById('bootRecovery'); return b && !b.hidden; }, null, { timeout: ms });
}

(async () => {
  let server, browser;
  const results = [];
  try {
    server = process.env.SMOKE_BASE_URL ? null : await startStaticServer();
    const base = (process.env.SMOKE_BASE_URL || server.origin).replace(/\/$/, '');
    browser = await chromium.launch();

    // 1. Desktop: hang -> timeout -> Retry (still hanging) -> Export save -> Continue offline -> start.
    {
      const s = await openStalled(browser, base, { width: 1280, height: 800 });
      await sleep(TIMEOUT_MS - 3000);
      const early = await recovery(s.page);
      assert.equal(early.shown, false, 'recovery is not shown before the timeout');
      await waitRecovery(s.page);
      const elapsed = Date.now() - s.t0;
      assert.ok(elapsed >= TIMEOUT_MS - 500, 'timeout does not fire early (' + elapsed + ' ms)');
      assertRecovery(await recovery(s.page), 'desktop timeout');

      // Retry while the authority still hangs: waits again, then offers the same options.
      await s.page.click('#bootRetryButton');
      await s.page.waitForFunction(() => /Checking colony authority/.test(document.getElementById('bootStatus').textContent), null, { timeout: 3000 });
      const retryStart = Date.now();
      await sleep(TIMEOUT_MS - 3000);
      assert.match(await s.page.textContent('#bootStatus'), /Checking colony authority/, 'retry keeps waiting within the bound');
      await s.page.waitForFunction(() => /did not answer/.test(document.getElementById('bootStatus').textContent), null, { timeout: TIMEOUT_MS + 7000 });
      assert.ok(Date.now() - retryStart >= TIMEOUT_MS - 500, 'retry is bounded by the same timeout');
      assertRecovery(await recovery(s.page), 'after retry timeout');
      assert.ok(s.control.requests >= 2, 'retry sent a new authority request');

      // Export save reuses the in-game export (a prompt with the base64 save envelope).
      await s.page.click('#bootExportButton');
      await sleep(800);
      assert.equal(s.dialogs.length, 1, 'Export save opens the save prompt');
      assert.match(s.dialogs[0], /Copy this MarsScape save envelope/);
      const code = s.dialogs[0].split('\n')[1] || '';
      const decoded = JSON.parse(Buffer.from(code, 'base64').toString('utf8'));
      assert.ok(decoded.state, 'exported envelope carries the colony state');
      assertRecovery(await recovery(s.page), 'after export');

      // Continue offline finishes boot in local mode and Start Expedition works.
      await s.page.click('#bootOfflineButton');
      await s.page.waitForFunction(() => { const b = document.getElementById('startButton'); return b && !b.hidden; }, null, { timeout: 3000 });
      assert.equal((await recovery(s.page)).shown, false, 'recovery hides after Continue offline');
      assert.match(await s.page.textContent('#bootStatus'), /offline/i, 'status says offline');
      await s.page.click('#startButton');
      await s.page.waitForFunction(() => document.getElementById('boot').classList.contains('hide'), null, { timeout: 5000 });
      assert.equal(await s.page.getAttribute('#appShell', 'aria-hidden'), null, 'colony interface is active offline');
      assert.match(await s.page.textContent('#authorityStatus'), /Offline/, 'game runs in offline local fallback');
      assert.deepEqual(s.errors, [], 'no page errors');
      results.push('desktop hang: timeout at ' + elapsed + ' ms, retry bounded, export ok, continue offline ok');
      for (const r of s.held) await r.abort('failed').catch(() => {});
      await s.context.close();
    }

    // 2. Phone: hang -> timeout -> Retry once the authority answers -> online boot.
    {
      const s = await openStalled(browser, base, { width: 390, height: 844 });
      await waitRecovery(s.page);
      assertRecovery(await recovery(s.page), 'phone timeout');
      s.control.mode = 'pass';
      for (const r of s.held) await r.abort('failed').catch(() => {});
      await s.page.tap('#bootRetryButton');
      await s.page.waitForFunction(() => { const b = document.getElementById('startButton'); return b && !b.hidden && /Authority online/.test(document.getElementById('bootStatus').textContent); }, null, { timeout: 15000 });
      assert.equal((await recovery(s.page)).shown, false, 'recovery hides after a successful retry');
      await s.page.tap('#startButton');
      await s.page.waitForFunction(() => document.getElementById('boot').classList.contains('hide'), null, { timeout: 5000 });
      assert.match(await s.page.textContent('#authorityStatus'), /Server authority/, 'retry reconnects to the authority');
      assert.deepEqual(s.errors, [], 'no page errors');
      results.push('phone hang: timeout, retry succeeded online');
      await s.context.close();
    }

    // 3. Authority answers normally: no recovery, boot finishes well before the timeout.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.goto(base + '/mars/', { waitUntil: 'load' });
      await page.waitForFunction(() => /Authority online|offline|local/i.test(document.getElementById('bootStatus').textContent), null, { timeout: TIMEOUT_MS + 7000 });
      const st = await recovery(page);
      assert.equal(st.shown, false, 'no recovery when the authority answers');
      assert.equal(st.startHidden, false, 'Start Expedition is offered');
      await page.click('#startButton');
      await page.waitForFunction(() => document.getElementById('boot').classList.contains('hide'), null, { timeout: 5000 });
      results.push('normal boot: ' + st.status);
      await context.close();
    }

    // 4. Authority fails fast: unchanged offline fallback, no recovery prompt.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.route(AUTHORITY, (route) => route.abort('failed'));
      await page.goto(base + '/mars/', { waitUntil: 'load' });
      await page.waitForFunction(() => /Authority unavailable/.test(document.getElementById('bootStatus').textContent), null, { timeout: TIMEOUT_MS });
      assert.equal((await recovery(page)).shown, false, 'fast failure keeps the existing offline fallback');
      results.push('fast failure: offline fallback unchanged');
      await context.close();
    }

    for (const r of results) console.log('ok -', r);
    console.log('mars authority timeout smoke: ok (' + base + ')');
  } catch (error) {
    console.error('mars authority timeout smoke: FAIL', error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await server?.close();
  }
})();
