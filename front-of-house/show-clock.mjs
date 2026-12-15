// Front of House show clock (0.5.0, docs/HUD.md "2026-11-30 show clock"). Pure: no DOM, no RNG, no timers.
//
// A clock is a frozen record anchored at one wall-clock instant: at `anchorAt` (ms, the caller's
// performance.now()) it read `anchorMinute`, and while running it advances `speed` game minutes
// per `secondsPerMinute` real seconds. Every change (pause, resume, speed, seek, hidden-tab shift)
// returns a new record re-anchored at the current minute, so the minute never jumps on a change and
// never runs backwards except through an explicit seek. Minutes are clamped to [0, minutes].
//
// UI pace only: the engine (engine.mjs) decides every outcome from the seed and the player's
// choices, so the clock is never saved and never changes rules or money.

const finite = (v, name) => {
  if (!Number.isFinite(v)) throw new TypeError(`Show clock: ${name} must be a finite number`);
  return v;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createShowClock({ minutes = 240, secondsPerMinute = 1, speed = 1, now = 0, minute = 0, paused = false } = {}) {
  finite(minutes, 'minutes'); finite(secondsPerMinute, 'secondsPerMinute'); finite(speed, 'speed'); finite(now, 'now'); finite(minute, 'minute');
  if (minutes <= 0) throw new TypeError('Show clock: minutes must be positive');
  if (secondsPerMinute <= 0) throw new TypeError('Show clock: secondsPerMinute must be positive');
  if (speed <= 0) throw new TypeError('Show clock: speed must be positive');
  return Object.freeze({ minutes, secondsPerMinute, speed, paused: !!paused, anchorAt: now, anchorMinute: clamp(minute, 0, minutes) });
}

function minuteAt(clock, now) {
  if (clock.paused) return clock.anchorMinute;
  const elapsed = Math.max(0, finite(now, 'now') - clock.anchorAt); // a clock never runs backwards
  return clamp(clock.anchorMinute + (elapsed / 1000) * clock.speed / clock.secondsPerMinute, 0, clock.minutes);
}

// { minute (fractional), progress (share of the night), paused, speed, ended }
export function clockAt(clock, now) {
  const minute = minuteAt(clock, now);
  return { minute, progress: minute / clock.minutes, paused: clock.paused, speed: clock.speed, ended: minute >= clock.minutes };
}

const reanchor = (clock, now, patch) => Object.freeze({ ...clock, anchorAt: now, anchorMinute: minuteAt(clock, now), ...patch });

export function pauseClock(clock, now) {
  return clock.paused ? clock : reanchor(clock, now, { paused: true });
}

export function resumeClock(clock, now) {
  return clock.paused ? Object.freeze({ ...clock, paused: false, anchorAt: finite(now, 'now') }) : clock;
}

export function setClockSpeed(clock, speed, now) {
  finite(speed, 'speed');
  if (speed <= 0) throw new TypeError('Show clock: speed must be positive');
  return reanchor(clock, now, { speed });
}

// Time the page could not show (a hidden tab, the opening overlay) is handed back: the clock
// resumes where it was instead of jumping ahead. A paused clock is unaffected.
export function shiftClock(clock, ms) {
  finite(ms, 'ms');
  return clock.paused || ms <= 0 ? clock : Object.freeze({ ...clock, anchorAt: clock.anchorAt + ms });
}

// Jump to a minute (clamped). Seeking is the only way the minute may move backwards.
export function seekClock(clock, minute, now) {
  return Object.freeze({ ...clock, anchorAt: finite(now, 'now'), anchorMinute: clamp(finite(minute, 'minute'), 0, clock.minutes) });
}

// Real milliseconds until the clock reads `minute` at its current speed (0 when already there,
// Infinity while paused short of it).
export function msUntil(clock, minute, now) {
  const left = finite(minute, 'minute') - minuteAt(clock, now);
  if (left <= 0) return 0;
  return clock.paused ? Infinity : left * clock.secondsPerMinute * 1000 / clock.speed;
}
