// Show timeline (0.5.0): segments per room, curfew through setTiming, sorted beats. Pure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { showTimeline, clockLabel, segmentAt } from './show-timeline.mjs';
import { setTiming, SET_SCHEDULE } from './curfew.mjs';
import * as E from './engine.mjs';
import * as D from './data.mjs';

test('a room without curfew terms plays doors then the full set to 23:00', () => {
  const t = showTimeline({ actName: 'Gravel Hymnal' });
  assert.equal(t.minutes, 240);
  assert.equal(t.end, 240);
  assert.deepEqual(t.segments.map((s) => [s.id, s.start, s.end]), [['doors', 0, 72], ['set', 72, 240]]);
  assert.equal(t.segments[1].label, 'Gravel Hymnal');
  assert.equal(Math.round(D.ACT_ON_STAGE_AT * 240), SET_SCHEDULE.start, 'the act beat and the set start agree');
  assert.equal(clockLabel(0), '19:00');
  assert.equal(clockLabel(72), '20:12');
  assert.equal(clockLabel(240), '23:00');
  assert.equal(segmentAt(t, 10).id, 'doors');
  assert.equal(segmentAt(t, 72).id, 'set');
  assert.equal(segmentAt(t, 240).id, 'set');
});

test('curfew via setTiming: obey cuts the set, appeal adds five minutes', () => {
  const obey = setTiming({ incidentId: 'curfew', incidentAt: 0.9, responseId: 'obey' });
  const t = showTimeline({ actName: 'Salt Ledger', setTime: obey, incidentMinute: 216, incidentLabel: 'Curfew warning' });
  assert.equal(t.end, 216);
  assert.deepEqual(t.segments.map((s) => [s.id, s.start, s.end]), [['doors', 0, 72], ['set', 72, 216], ['curfew', 216, 240]]);
  const appeal = showTimeline({ setTime: setTiming({ incidentId: 'curfew', incidentAt: 0.9, responseId: 'appeal' }) });
  assert.equal(appeal.end, 221);
  const full = showTimeline({ setTime: setTiming({ incidentId: 'curfew', incidentAt: 0.9 }) });
  assert.equal(full.end, 240, 'before the answer the planned end applies');
  assert.equal(full.segments.length, 2);
});

test('beats are sorted, include the incident and end at curfew', () => {
  for (const incidentMinute of [5, 36, 72, 150, 239]) {
    const t = showTimeline({ actName: 'X', incidentMinute, incidentLabel: 'Rain at doors' });
    const minutes = t.beats.map((b) => b.minute);
    assert.deepEqual(minutes, [...minutes].sort((a, b) => a - b));
    assert.ok(t.beats.some((b) => b.id === 'incident' && b.minute === incidentMinute));
    assert.equal(t.beats.at(-1).id, 'curfew');
  }
  const t = showTimeline({ actName: 'X', incidentMinute: 36 });
  assert.deepEqual(t.beats.filter((b) => b.minute === 36).map((b) => b.id), ['walkup', 'incident'], 'ties keep a fixed order');
});

test('every room and every seeded incident lays out inside the night', () => {
  for (const venueId of Object.keys(D.VENUES)) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const artistId = Object.keys(D.ARTISTS)[seed % Object.keys(D.ARTISTS).length];
      const roll = E.rollShow(seed, artistId);
      const venue = { id: venueId, objects: [] };
      const incidentId = E.incidentFor(seed, artistId, venue);
      const at = E.incidentAtFor(incidentId, roll.timing);
      const setTime = ['amphitheater', 'festival'].includes(venueId) ? setTiming({ incidentId, incidentAt: at }) : null;
      const t = showTimeline({ actName: D.ARTISTS[artistId].name, setTime, incidentMinute: at * 240 });
      assert.ok(t.segments.every((s) => s.start >= 0 && s.end <= 240 && s.end > s.start), `${venueId} ${seed}`);
      assert.equal(t.segments[0].start, 0);
      assert.equal(t.segments.at(-1).end, 240);
      for (let i = 1; i < t.segments.length; i += 1) assert.equal(t.segments[i].start, t.segments[i - 1].end, 'segments are contiguous');
    }
  }
});
