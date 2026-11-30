// Show clock (0.5.0): pause/resume arithmetic, speed changes, hidden-tab shift, seek clamps,
// monotonic minutes. Pure; no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShowClock, clockAt, pauseClock, resumeClock, setClockSpeed, shiftClock, seekClock, msUntil } from './show-clock.mjs';
import { SHOW_CLOCK } from './data.mjs';

const lot = (patch = {}) => createShowClock({ minutes: 240, secondsPerMinute: SHOW_CLOCK.secondsPerMinute, speed: 1, now: 1000, ...patch });

test('CT-DEC-42 A: a full night is four minutes at 1x, two at 2x and one at 4x', () => {
  assert.deepEqual([...SHOW_CLOCK.speeds], [1, 2, 4]);
  assert.equal(SHOW_CLOCK.nightMinutes, 240);
  for (const [speed, seconds] of [[1, 240], [2, 120], [4, 60]]) {
    const c = lot({ speed });
    assert.equal(msUntil(c, 240, 1000), seconds * 1000);
    assert.equal(clockAt(c, 1000 + seconds * 1000).minute, 240);
    assert.equal(clockAt(c, 1000 + seconds * 1000).ended, true);
    assert.equal(clockAt(c, 1000 + seconds * 500).progress, 0.5);
  }
});

test('the clock is a frozen record and validates its inputs', () => {
  const c = lot();
  assert.ok(Object.isFrozen(c));
  for (const bad of [{ minutes: 0 }, { minutes: NaN }, { speed: 0 }, { speed: -1 }, { secondsPerMinute: 0 }, { now: Infinity }, { minute: 'x' }]) {
    assert.throws(() => createShowClock(bad), TypeError, JSON.stringify(bad));
  }
  assert.throws(() => setClockSpeed(c, 0, 0), TypeError);
  assert.throws(() => shiftClock(c, NaN), TypeError);
  assert.throws(() => seekClock(c, NaN, 0), TypeError);
});

test('pause holds the minute and resume continues from it', () => {
  let c = lot();
  assert.equal(clockAt(c, 11000).minute, 10);
  c = pauseClock(c, 11000);
  assert.equal(clockAt(c, 11000).paused, true);
  assert.equal(clockAt(c, 50000).minute, 10, 'paused time does not count');
  assert.equal(pauseClock(c, 60000), c, 'pausing twice is a no-op');
  c = resumeClock(c, 60000);
  assert.equal(clockAt(c, 60000).minute, 10);
  assert.equal(clockAt(c, 65000).minute, 15);
  assert.equal(resumeClock(c, 70000), c, 'resuming a running clock is a no-op');
  assert.equal(msUntil(pauseClock(c, 65000), 20, 65000), Infinity, 'a paused clock never arrives');
});

test('a speed change mid-run re-anchors without a jump', () => {
  let c = lot();
  assert.equal(clockAt(c, 21000).minute, 20);
  c = setClockSpeed(c, 4, 21000);
  assert.equal(clockAt(c, 21000).minute, 20, 'no jump at the change');
  assert.equal(clockAt(c, 22000).minute, 24);
  c = setClockSpeed(c, 2, 22000);
  assert.equal(clockAt(c, 23000).minute, 26);
  const paused = setClockSpeed(pauseClock(c, 23000), 1, 30000);
  assert.equal(clockAt(paused, 40000).minute, 26, 'speed set while paused keeps the clock paused');
  assert.equal(clockAt(resumeClock(paused, 40000), 41000).minute, 27);
});

test('hidden-tab shift hands the away time back', () => {
  let c = lot();
  c = shiftClock(c, 30000); // hidden for 30 s from the start
  assert.equal(clockAt(c, 31000).minute, 0);
  assert.equal(clockAt(c, 36000).minute, 5);
  const p = pauseClock(c, 36000);
  assert.equal(shiftClock(p, 5000), p, 'a paused clock ignores the shift');
  assert.equal(shiftClock(c, 0), c);
  assert.equal(shiftClock(c, -10), c, 'a negative shift is ignored');
});

test('seek clamps to the night and is the only way back', () => {
  const c = lot();
  assert.equal(clockAt(seekClock(c, 500, 1000), 1000).minute, 240);
  assert.equal(clockAt(seekClock(c, -5, 1000), 1000).minute, 0);
  const s = seekClock(c, 100, 5000);
  assert.equal(clockAt(s, 5000).minute, 100);
  assert.equal(clockAt(s, 6000).minute, 101);
  assert.equal(clockAt(seekClock(pauseClock(s, 6000), 30, 7000), 9000).minute, 30, 'seek keeps a paused clock paused');
  assert.equal(clockAt(lot({ minute: 999 }), 1000).minute, 240);
});

test('minutes are monotonic through any mix of speed, pause and shift', () => {
  let c = lot();
  let now = 1000, last = 0;
  const ops = [(t) => setClockSpeed(c, 4, t), (t) => pauseClock(c, t), (t) => resumeClock(c, t), (t) => setClockSpeed(c, 2, t), (t) => shiftClock(c, 700) /* the tab was hidden for the 700 ms before t */, (t) => setClockSpeed(c, 1, t)];
  for (let i = 0; i < 400; i += 1) {
    now += 137;
    if (i % 7 === 0) {
      const op = (i / 7) % ops.length;
      if (op === 4) { const before = clockAt(c, now).minute; now += 700; c = ops[op](now); assert.equal(clockAt(c, now).minute, before, 'hidden time is handed back'); }
      else c = ops[op](now);
    }
    const m = clockAt(c, now).minute;
    assert.ok(m >= last, `minute ${m} after ${last} at step ${i}`);
    assert.ok(m <= 240);
    last = m;
  }
  assert.equal(clockAt(c, now - 50000).minute >= 0, true, 'reading before the anchor never goes negative');
  assert.equal(clockAt(lot(), 0).minute, 0, 'a reading before the anchor holds the anchor minute');
});
