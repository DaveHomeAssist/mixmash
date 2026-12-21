import test from 'node:test';
import assert from 'node:assert/strict';
import { closePoints, frameSummary, markdownSummary, overlapPairs } from './tools/jezero-report-lib.mjs';

test('label overlap counts only pairs that cover enough of the smaller label', () => {
  const rects = [
    { id: 'a', left: 0, top: 0, right: 100, bottom: 20 },
    { id: 'b', left: 90, top: 0, right: 140, bottom: 20 }, // 10x20 of a 50x20 label: 20%
    { id: 'c', left: 300, top: 0, right: 360, bottom: 20 },
    { id: 'd', left: 99, top: 19, right: 200, bottom: 40 }, // a 1x1 corner touch
  ];
  const pairs = overlapPairs(rects);
  assert.deepEqual(pairs.map((pair) => `${pair.a}/${pair.b}`), ['a/b']);
  assert.equal(pairs[0].share, 0.2);
});

test('close tap targets are flagged below the distance floor', () => {
  const pairs = closePoints([{ id: 'x', x: 0, y: 0 }, { id: 'y', x: 10, y: 10 }, { id: 'z', x: 100, y: 0 }]);
  assert.deepEqual(pairs, [{ a: 'x', b: 'y', distance: 14 }]);
});

test('frame summary drops the setup frame and reports percentiles', () => {
  const summary = frameSummary([500, ...Array.from({ length: 19 }, () => 16), 40]);
  assert.equal(summary.frames, 20);
  assert.equal(summary.medianMs, 16);
  assert.equal(summary.p95Ms, 40);
  assert.equal(summary.maxMs, 40);
  assert.deepEqual(frameSummary([]), { frames: 0, medianMs: null, p95Ms: null, maxMs: null });
});

test('the summary compares draw counts with the Dec 6 budget report', () => {
  const text = markdownSummary({
    frames: [{ name: 'jezero-phone', medianMs: 16, p95Ms: 20, maxMs: 30, renderMs: 4, calls: 60, triangles: 9000, withinDrawBudget: true }],
    labels: [{ name: 'classic-phone', count: 3, pairs: [{ a: 'one', b: 'two', share: 0.5 }] }],
    targets: [{ name: 'jezero-phone', count: 2, pairs: [] }],
    errors: [{ name: 'jezero-desktop', message: 'timeout' }],
  }, { shots: [{ name: 'jezero-phone', calls: 55, triangles: 9000 }] });
  assert.match(text, /\| jezero-phone \| 16 \| 20 \| 30 \| 4 \| 60 \(\+5\) \| 9000 \(0\) \| yes \|/);
  assert.match(text, /one \/ two \(50%\)/);
  assert.match(text, /jezero-desktop: timeout/);
});
