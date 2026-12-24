// Q-003 regression: the shared MixMash nav must never cover game HUD content on /empires/ and /play/.
//  - EMPIRES: with the nav open during a match, the resource row (food, wood, gold, stone,
//    population, age) sits below the bar at every size.
//  - /play/: in Time Match the top-centre clock and in Platform Rush the top-left card stay
//    clear of the nav, collapsed or open, on phone landscape and short desktop screens where
//    the canvas reaches the top edge.
// Usage: node test/nav-hud-overlap-smoke.mjs   (NAV_HUD_BASE_URL to test a deploy)
import { createRequire } from 'node:module';
import { startStaticServer } from './static-server.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

const views = [
  { n: '390x844', w: 390, h: 844 }, { n: '844x390', w: 844, h: 390 }, { n: '667x375', w: 667, h: 375 },
  { n: '1024x768', w: 1024, h: 768 }, { n: '1180x820', w: 1180, h: 820 },
  { n: '1280x720', w: 1280, h: 720, desktop: true }, { n: '1440x900', w: 1440, h: 900, desktop: true },
];
const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const failures = [];

async function tap(p, sel, desktop, { mayVanish = false } = {}) {
  const box = await p.locator(sel).first().boundingBox();
  if (!box && mayVanish && !(await p.locator(sel).first().isVisible())) return;
  if (!box) throw new Error('no box ' + sel);
  if (desktop) await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

(async () => {
  let server, browser;
  try {
    server = process.env.NAV_HUD_BASE_URL ? null : await startStaticServer();
    const base = process.env.NAV_HUD_BASE_URL || server.origin;
    browser = await chromium.launch();
    for (const v of views) {
      const mk = () => browser.newContext({ viewport: { width: v.w, height: v.h }, hasTouch: !v.desktop, isMobile: !v.desktop });
      // EMPIRES match
      let ctx = await mk(); let p = await ctx.newPage();
      try {
        await p.goto(base + '/empires/', { waitUntil: 'load' });
        await p.waitForFunction(() => { const l = document.getElementById('lobby'); return l && !l.hidden; }, null, { timeout: 40000 });
        await sleep(1200);
        if (await p.locator('#shortcuts').evaluate(e => e.classList.contains('is-open')).catch(() => false)) { await tap(p, '#shortcuts-close', v.desktop); await sleep(600); }
        await tap(p, '#lobby-banners .banner >> nth=1', v.desktop); await sleep(300);
        await tap(p, '#lobby-start', v.desktop);
        await p.locator('#hud').waitFor({ state: 'visible', timeout: 20000 });
        await sleep(1500);
        for (const st of ['collapsed', 'expanded']) {
          await p.evaluate((s) => s === 'collapsed' ? window.__mixmashNav.collapse() : window.__mixmashNav.expand(), st);
          await sleep(700);
          const out = await p.evaluate(() => {
            const vis = el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; if (el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
            const nav = document.querySelector('.mixnav').getBoundingClientRect();
            const chips = [...document.querySelectorAll('.hud-top .chip, .hud-top .age-ribbon, .hud-top .side-ribbon')].filter(vis).map(e => ({ n: e.className, r: e.getBoundingClientRect().toJSON() }));
            const small = [...document.querySelectorAll('.mixnav a, .mixnav button')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); });
            return { nav: nav.toJSON(), chips, minTarget: Math.min(...small) };
          });
          const hits = out.chips.filter(c => hit(out.nav, c.r)).map(c => c.n);
          if (hits.length) failures.push('empires ' + v.n + ' ' + st + ': nav covers ' + hits.join(', '));
          if (out.minTarget < 43.5) failures.push('empires ' + v.n + ' ' + st + ': nav target ' + out.minTarget + 'px');
          console.log('empires', v.n, st, 'chips', out.chips.length, 'covered', hits.length, 'minTarget', Math.round(out.minTarget));
        }
      } catch (e) { failures.push('empires ' + v.n + ': ' + String(e.message).split('\n')[0]); }
      await ctx.close();
      // /play/ Time Match and Platform Rush
      for (const mode of ['time', 'rush']) {
        ctx = await mk(); p = await ctx.newPage();
        try {
          await p.goto(base + '/play/?mix=1&mode=' + mode + '&start=1', { waitUntil: 'load' });
          await sleep(3000);
          // The game hides this prompt by itself once audio starts, so it can go between the check and the tap.
          if (await p.locator('#audio-prompt').isVisible().catch(() => false)) { await tap(p, '#audio-prompt', v.desktop, { mayVanish: true }); await sleep(500); }
          await sleep(3500);
          for (const st of ['collapsed', 'expanded']) {
            await p.evaluate((s) => s === 'collapsed' ? window.__mixmashNav.collapse() : window.__mixmashNav.expand(), st);
            await sleep(700);
            const out = await p.evaluate(() => {
              const t = JSON.parse(window.render_game_to_text());
              const nav = document.querySelector('.mixnav').getBoundingClientRect().toJSON();
              const cv = document.getElementById('game'); const cr = cv.getBoundingClientRect();
              const scale = Math.min(cv.width / 960, cv.height / 640);
              const ox = (cv.width - 960 * scale) / 2, oy = (cv.height - 640 * scale) / 2;
              const sx = cr.width / cv.width, sy = cr.height / cv.height;
              const g = (x, y) => ({ x: cr.left + (ox + x * scale) * sx, y: cr.top + (oy + y * scale) * sy });
              let hud = null;
              if (t.matchType === 'time') { const a = g(432, 9), b = g(528, 40); hud = { left: a.x, top: a.y, right: b.x, bottom: b.y }; }
              if (t.matchType === 'rush') { const a = g(56, 12), b = g(416, 98); hud = { left: a.x, top: a.y, right: b.x, bottom: b.y }; }
              return { mode: t.mode, matchType: t.matchType, nav, hud };
            });
            assert.equal(out.mode, 'playing', 'play ' + mode + ' ' + v.n + ' should be playing');
            const overlap = out.hud ? hit(out.nav, out.hud) : false;
            if (overlap) failures.push('play ' + mode + ' ' + v.n + ' ' + st + ': nav ' + JSON.stringify(out.nav) + ' covers HUD ' + JSON.stringify(out.hud));
            console.log('play', mode, v.n, st, out.matchType, 'overlap', overlap);
          }
        } catch (e) { failures.push('play ' + mode + ' ' + v.n + ': ' + String(e.message).split('\n')[0]); }
        await ctx.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    if (server) await server.close();
  }
  if (failures.length) { console.error('FAIL\n' + failures.join('\n')); process.exit(1); }
  console.log('nav-hud-overlap-smoke: PASS');
})();
