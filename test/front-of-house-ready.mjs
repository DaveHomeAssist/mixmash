/**
 * Shared waits for Front of House browser smokes.
 *
 * `window.__frontOfHouse` is assigned in game.js just before the first render, so
 * a hook-only wait can still race the Book sheet (or a title screen on routes
 * without ?live-services=0&renderer= / ?qa=). Wait for the ready phase, dismiss an opening if
 * it is up, and for deal clicks wait until a visible, enabled choice is not
 * covered by an inert overlay.
 */
const DEFAULT_TIMEOUT = 60_000;
const RENDERER_TIMEOUT = 60_000;

async function diagnostics(page) {
  try {
    return await page.evaluate(() => {
      const win = document.querySelector('#win');
      return {
        phase: document.body?.dataset.phase || null,
        hookPhase: window.__frontOfHouse?.state?.()?.phase ?? null,
        hook: !!window.__frontOfHouse,
        textHook: typeof window.render_game_to_text === 'function',
        opening: document.querySelector('.opening')?.dataset.state || null,
        boot: !!document.querySelector('#boot') && getComputedStyle(document.querySelector('#boot')).display !== 'none',
        deals: [...document.querySelectorAll('[data-act="deal"][data-deal]')].map((n) => ({
          deal: n.getAttribute('data-deal'),
          disabled: !!n.disabled,
          inert: !!n.closest('[inert]'),
          visible: n.getClientRects().length > 0,
        })),
        winHidden: !win || win.hidden,
        panel: (document.querySelector('#panel')?.innerText || '').replace(/\s+/g, ' ').slice(0, 240),
      };
    });
  } catch (error) {
    return { error: String(error) };
  }
}

async function withDiagnostics(page, work) {
  try {
    return await work();
  } catch (error) {
    const detail = await diagnostics(page);
    error.message = `${error.message} (FOH ready diagnostics: ${JSON.stringify(detail)})`;
    throw error;
  }
}

/** If the title screen is up, skip it and enter so the game UI can receive clicks. */
export async function dismissOpeningIfPresent(page, { timeout = 15_000 } = {}) {
  const opening = page.locator('.opening');
  if (!(await opening.count())) return;
  const skip = page.locator('.opening [data-intro="skip"]');
  if (await skip.count() && await skip.isVisible()) await skip.click();
  const enter = page.locator('.opening-actions:not([hidden]) [data-intro="enter"]');
  try {
    await enter.waitFor({ state: 'visible', timeout });
    await enter.click();
  } catch {
    if (!(await opening.count())) return;
    throw new Error('the title screen stayed up (Skip/New game/Continue did not land)');
  }
  await page.waitForFunction(() => !document.querySelector('.opening'), null, { timeout });
}

/**
 * Hook is up, the first phase has rendered (body is no longer "loading"), and
 * any title screen has been dismissed.
 */
export async function waitForFrontOfHouse(page, { timeout = DEFAULT_TIMEOUT } = {}) {
  return withDiagnostics(page, async () => {
    await page.waitForFunction(() => !!(
      window.__frontOfHouse
      && typeof window.render_game_to_text === 'function'
      && document.body?.dataset.phase
      && document.body.dataset.phase !== 'loading'
    ), null, { timeout });
    await dismissOpeningIfPresent(page);
    await page.waitForFunction(() => !!(
      window.__frontOfHouse
      && document.body?.dataset.phase
      && document.body.dataset.phase !== 'loading'
      && !document.querySelector('.opening')
    ), null, { timeout });
  });
}

/**
 * Book is ready and a visible, enabled deal button can be clicked.
 * Returns the Playwright locator for the first matching choice.
 */
export async function waitForDealChoice(page, deal = 'guarantee', { timeout = DEFAULT_TIMEOUT } = {}) {
  return withDiagnostics(page, async () => {
    await waitForFrontOfHouse(page, { timeout });
    await page.waitForFunction((kind) => {
      if (window.__frontOfHouse?.state()?.phase !== 'book') return false;
      return [...document.querySelectorAll(`[data-act="deal"][data-deal="${kind}"]`)].some((node) => {
        if (node.disabled || node.closest('[inert]')) return false;
        const style = getComputedStyle(node);
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
        const box = node.getBoundingClientRect();
        return box.width > 0 && box.height > 0;
      });
    }, deal, { timeout });
    const button = page.locator(`[data-act="deal"][data-deal="${deal}"]:visible:not([disabled])`).first();
    await button.waitFor({ state: 'visible', timeout });
    return button;
  });
}

/** Opening has left its renderer-loading screen (`dataset.state` is playing or menu). */
export async function waitForOpeningReady(page, { timeout = DEFAULT_TIMEOUT } = {}) {
  return withDiagnostics(page, async () => {
    await page.waitForSelector('.opening', { timeout });
    await page.waitForFunction(() => {
      const opening = document.querySelector('.opening');
      if (!opening) return false;
      const state = opening.dataset.state;
      return !!state && state !== 'loading';
    }, null, { timeout });
  });
}

/**
 * Title-menu actions are visible. Waits out renderer startup first, then the
 * authored 11s intro, so a loaded software-WebGL runner cannot spend the
 * intro timeout still on "Preparing the lot…".
 */
export async function waitForOpeningActions(page, { timeout = DEFAULT_TIMEOUT, introTimeout = 20_000 } = {}) {
  return withDiagnostics(page, async () => {
    await waitForOpeningReady(page, { timeout });
    await page.locator('.opening-actions:not([hidden])').waitFor({ state: 'visible', timeout: introTimeout });
  });
}

/**
 * Close the open #win document. Escape is the documented close and does not
 * need a hit-test of a button that can keep moving after a viewport change.
 * Falls back to the Close control if Escape does not hide it.
 */
export async function closeFrontOfHouseWindow(page, { timeout = 15_000 } = {}) {
  const win = page.locator('#win');
  if (await win.isHidden()) return;
  await page.keyboard.press('Escape');
  try {
    await win.waitFor({ state: 'hidden', timeout: Math.min(timeout, 5_000) });
  } catch {
    await page.locator('#win:not([hidden]) [data-win="close"]').first().click({ timeout });
    await win.waitFor({ state: 'hidden', timeout });
  }
}

/** 3D view has started (WebGL can take a while on a loaded runner). */
export async function waitForRenderer(page, { timeout = RENDERER_TIMEOUT } = {}) {
  return withDiagnostics(page, () => page.waitForFunction(
    () => !!window.__frontOfHouse?.rendererStatus()?.active,
    null,
    { timeout },
  ));
}

/**
 * Loaded shared runners can take longer than Playwright's 30 s default to reach the `load`
 * event or a WebGL-ready renderer (CI 48446414245 attempt 2: lighting smoke page.goto on
 * ?live-services=0&renderer=3d). Give every context and page made from this browser 90 s for navigation and
 * waits. Assertions are unchanged; only how long a slow machine may take to get there.
 */
export function slowRunner(browser, { timeout = 90_000 } = {}) {
  const tune = (context) => { context.setDefaultTimeout(timeout); context.setDefaultNavigationTimeout(timeout); return context; };
  const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
  browser.newContext = async (...args) => tune(await newContext(...args));
  browser.newPage = async (...args) => { const page = await newPage(...args); page.setDefaultTimeout(timeout); page.setDefaultNavigationTimeout(timeout); return page; };
  return browser;
}
