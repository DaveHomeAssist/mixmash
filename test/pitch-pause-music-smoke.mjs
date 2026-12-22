/**
 * Q-001: Pitch Riot stops its music bed while paused, including when the tab is
 * hidden, and picks the right bed back up exactly once on resume.
 *
 *   node test/pitch-pause-music-smoke.mjs
 *   PW_EXECUTABLE_PATH=/usr/bin/google-chrome node test/pitch-pause-music-smoke.mjs
 *   SMOKE_BASE_URL=https://mixmash.games/ node test/pitch-pause-music-smoke.mjs   # live readback
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startStaticServer, launchOptions, trackPageFailures, stubCloudflareAnalytics } from './static-server.mjs';

const live = process.env.SMOKE_BASE_URL;
const server = live ? null : await startStaticServer();
const origin = live ? new URL(live).origin : server.origin;
const browser = await chromium.launch(launchOptions());

const music = (page) => page.evaluate(() => ({
  state: window.__pitch.game.state,
  prev: window.__pitch.game.prevState,
  cue: window.__pitch.music.cue,
  timer: window.__pitch.music.timer,
  paused: !document.getElementById('pause').hidden,
}));
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await stubCloudflareAnalytics(context);
  const page = await context.newPage();
  const failures = trackPageFailures(page, origin);
  await page.goto(origin + '/pitch/?debug', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__pitch && window.__pitch.game.state === 0);
  const S = await page.evaluate(() => window.__pitch.STATE);

  await page.locator('#kickoff-btn').click();
  await page.waitForFunction(() => window.__pitch.game.state === 1);
  let m = await music(page);
  assert.equal(m.cue, 'match', 'kick off starts the match bed');
  assert.ok(m.timer, 'match bed scheduler is running');

  // Pause with P: music stops.
  await page.keyboard.press('KeyP');
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'P pauses the match');
  assert.equal(m.cue, null, 'pausing clears the music cue');
  assert.equal(m.timer, 0, 'pausing stops the music scheduler');

  // Resume with the Resume button: match bed returns, one scheduler.
  await page.locator('#resume-btn').click();
  m = await music(page);
  assert.equal(m.state, S.PLAY, 'Resume returns to play');
  assert.equal(m.cue, 'match', 'resuming restarts the match bed');
  assert.ok(m.timer, 'resumed match bed scheduler is running');
  const resumedTimer = m.timer;

  // A second resume while playing does nothing and does not start another scheduler.
  await page.evaluate(() => document.getElementById('resume-btn').click());
  m = await music(page);
  assert.equal(m.timer, resumedTimer, 'resume while playing does not restart the bed');

  // Hide the tab: pause and stop music. Show it again: stays paused and silent.
  await setHidden(page, true);
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'hiding the tab pauses the match');
  assert.ok(m.paused, 'hiding the tab shows the pause screen');
  assert.equal(m.cue, null, 'hiding the tab stops the music');
  assert.equal(m.timer, 0, 'hiding the tab stops the music scheduler');
  await setHidden(page, false);
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'showing the tab again leaves the game paused');
  assert.equal(m.timer, 0, 'showing the tab again does not restart the music by itself');

  // Resume with Escape: music returns once.
  await page.keyboard.press('Escape');
  m = await music(page);
  assert.equal(m.state, S.PLAY, 'Escape resumes');
  assert.equal(m.cue, 'match', 'Escape resume restarts the match bed');
  const t1 = m.timer;
  await page.keyboard.press('Escape');
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'Escape pauses again');
  assert.equal(m.timer, 0, 'Escape pause stops the bed');
  await page.keyboard.press('KeyP');
  m = await music(page);
  assert.equal(m.state, S.PLAY);
  assert.ok(m.timer && m.timer !== t1, 'resume starts one fresh scheduler');

  // Window blur still pauses and now stops the music too.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'blur pauses');
  assert.equal(m.timer, 0, 'blur pause stops the bed');
  await page.locator('#resume-btn').click();

  // Halftime: pausing restores the halftime bed, not the match bed.
  await page.evaluate(() => window.__pitch.startHalftime());
  m = await music(page);
  assert.equal(m.state, S.HALFTIME, 'halftime show is running');
  assert.equal(m.cue, 'halftime', 'halftime uses the halftime bed');
  await setHidden(page, true);
  m = await music(page);
  assert.equal(m.state, S.PAUSE, 'hiding the tab pauses the halftime show');
  assert.equal(m.prev, S.HALFTIME);
  assert.equal(m.timer, 0, 'halftime pause stops the bed');
  await setHidden(page, false);
  await page.locator('#resume-btn').click();
  m = await music(page);
  assert.equal(m.state, S.HALFTIME, 'resume returns to the halftime show');
  assert.equal(m.cue, 'halftime', 'resume restores the halftime bed');
  assert.ok(m.timer, 'halftime bed scheduler is running again');

  // Quitting from pause still lands on the menu with no music.
  await page.keyboard.press('KeyP');
  await page.locator('#quit-btn').click();
  m = await music(page);
  assert.equal(m.state, S.MENU, 'quit returns to the menu');
  assert.equal(m.timer, 0, 'menu has no music');

  assert.deepEqual(failures, [], 'no page errors or failed same-origin requests');
  console.log('pitch pause music smoke: ok (' + (live ? 'live ' + origin : 'local') + ')');
} finally {
  await browser.close();
  if (server) await server.close();
}
