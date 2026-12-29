// Gritty's Hockey Havoc: the game card is capped at 64rem x 820px by CSS, so on
// large and ultrawide screens it must be scaled up to fit the viewport. Loads the
// page's own hockeyFitScale() from hockey-havoc/index.html and checks the fit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../hockey-havoc/index.html', import.meta.url), 'utf8');

function loadFit() {
  const m = html.match(/function hockeyFitScale\([^)]*\) \{[\s\S]*?\n        \}/);
  assert.ok(m, 'hockey-havoc/index.html defines hockeyFitScale()');
  const ctx = vm.createContext({ Math });
  vm.runInContext(m[0] + '\nthis.fit = hockeyFitScale;', ctx);
  return ctx.fit;
}

// Body padding is p-2 (8px) and sm:p-4 (16px, from 640px wide).
const pad = (vw) => (vw >= 640 ? 16 : 8);
// The card as laid out before any fit: w-full up to 1024, h-full up to 820.
const baseCard = (vw, vh) => ({
  w: Math.min(vw - 2 * pad(vw), 1024),
  h: Math.min(vh - 2 * pad(vw), 820),
});

const cases = [
  ['1280x720', 1280, 720],
  ['1920x1080', 1920, 1080],
  ['2560x1080', 2560, 1080],
  ['3440x1440', 3440, 1440],
  ['5120x1440', 5120, 1440],
  ['390x844 portrait', 390, 844],
];

test('large screens: the card grows until it meets the available width or height', () => {
  const fit = loadFit();
  for (const [name, vw, vh] of cases) {
    const base = baseCard(vw, vh);
    const availW = vw - 2 * pad(vw);
    const availH = vh - 2 * pad(vw);
    const s = fit(availW, availH, base.w, base.h);
    const w = base.w * s;
    const h = base.h * s;
    assert.ok(s >= 1, name + ': never scales down (' + s + ')');
    assert.ok(w <= availW + 0.01 && h <= availH + 0.01, name + ': stays inside the viewport');
    const fills = Math.abs(w - availW) < 0.5 || Math.abs(h - availH) < 0.5;
    assert.ok(fills, name + ': fitted card ' + w.toFixed(0) + 'x' + h.toFixed(0) + ' leaves ' + availW + 'x' + availH + ' unused');
    assert.ok(Math.abs(w / h - base.w / base.h) < 1e-9, name + ': aspect ratio preserved');
  }
});

test('ultrawide 3440x1440: card fills the height instead of staying 1024x820', () => {
  const fit = loadFit();
  const s = fit(3408, 1408, 1024, 820);
  assert.ok(Math.abs(s - 1408 / 820) < 1e-9, 'scale ' + s);
  assert.ok(Math.abs(820 * s - 1408) < 0.5);
});

test('screens the card already fills keep scale 1', () => {
  const fit = loadFit();
  const small = fit(1264, 704, 1024, 688);     // 1280x720: height-bound, card already fills 95.6%
  assert.ok(small >= 1 && small < 1.03, '1280x720 grows by at most 3% (' + small + ')');
  assert.equal(fit(374, 828, 374, 820), 1);     // portrait phone
  assert.equal(fit(500, 300, 500, 300), 1);
});

test('invalid sizes fall back to scale 1', () => {
  const fit = loadFit();
  assert.equal(fit(0, 1000, 1024, 820), 1);
  assert.equal(fit(1000, 1000, 0, 820), 1);
  assert.equal(fit(NaN, 1000, 1024, 820), 1);
});

test('the page applies the fit and sizes the canvas backing store to the displayed pixels', () => {
  assert.match(html, /wrapper\.style\.zoom = fit > 1 \? String\(fit\) : ''/);
  assert.match(html, /window\.addEventListener\('resize', fitWrapper\)/);
  assert.match(html, /canvas\.width = Math\.max\(1, Math\.round\(cssW \* density\)\)/);
  assert.match(html, /VIEW\.scale \* canvasDensity/);
  // The card keeps its CSS caps, so small screens lay out exactly as before.
  assert.match(html, /max-w-5xl h-full max-h-\[820px\]/);
});
