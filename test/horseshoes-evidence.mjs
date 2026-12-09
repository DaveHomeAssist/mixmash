// Evidence screenshots for the Horseshoes smokes.
//
// Playwright's page.screenshot() asks Chromium for a compositor frame (CDP Page.captureScreenshot).
// On the shared box runners, while SwiftShader renders the WebGL court, that capture can stall until
// the 30 s action timeout. The call log stops at "fonts loaded", so the stall is in the capture
// itself, not in font loading, and the page stays responsive.
//
// These pictures are evidence only; no assertion reads them. Copy the court canvas from inside the
// page instead: draw it onto a 2D canvas during an animation frame and read that 2D canvas. Nothing
// waits on the compositor. The WebGL drawing buffer is not preserved after compositing, so the copy
// is taken inside requestAnimationFrame, after the game's own frame callback has rendered.
import fs from 'node:fs';

export async function saveEvidence(page, path) {
  let timer;
  const stalled = new Promise(resolve => { timer = setTimeout(() => resolve(null), 10000); });
  const copied = page.evaluate(() => new Promise(resolve => {
    let done = false;
    const copy = () => {
      if (done) return;
      done = true;
      try {
        const source = document.querySelector('#horseshoe-stage canvas') || document.querySelector('canvas');
        if (!source) return resolve(null);
        const out = document.createElement('canvas');
        out.width = source.width;
        out.height = source.height;
        out.getContext('2d').drawImage(source, 0, 0);
        resolve(out.toDataURL('image/png'));
      } catch (error) {
        resolve(null);
      }
    };
    // Prefer the next animation frame (after the game's own render); fall back to a timer if
    // animation frames are paused, so this never waits on the compositor. Whichever path runs first wins, so the picture
    // is taken once and the promise settles even if animation frames never come.
    setTimeout(copy, 1000);
    requestAnimationFrame(copy);
  })).catch(() => null);
  const dataUrl = await Promise.race([copied, stalled]);
  clearTimeout(timer);
  if (!dataUrl) {
    console.log(`evidence: no court canvas frame captured for ${path}`);
    return false;
  }
  fs.writeFileSync(path, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return true;
}
