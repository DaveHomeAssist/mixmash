// Front of House show timeline (0.5.0). Pure: no DOM, no RNG. Draws one night as segments on a
// 19:00 doors to 23:00 curfew axis, in game minutes from doors, plus the scripted feed beats.
//
// Inputs are already-decided facts: the room, the act's name, the set time the engine reports
// (setTimeFor in engine.mjs, which wraps curfew.mjs setTiming) and the incident minute. The
// timeline never decides anything; it only lays those facts out for the show clock and the strip.

import { SET_SCHEDULE, ACT_ON_STAGE_AT, DOORS_MINUTES, SHOW_CLOCK } from './data.mjs';

const clampMinute = (m, night) => Math.min(night, Math.max(0, Math.round(m)));

// showTimeline({ actName, setTime, incidentMinute, incidentLabel })
//  → { minutes, end, segments: [{ id, start, end, label }], beats: [{ minute, id, text }] }
// setTime: { start, end, plannedEnd } or null (rooms without curfew terms play the full night).
export function showTimeline({ actName = 'The act', setTime = null, incidentMinute = null, incidentLabel = null } = {}) {
  const night = SHOW_CLOCK.nightMinutes;
  const actStart = clampMinute(setTime?.start ?? Math.round(ACT_ON_STAGE_AT * night), night);
  const end = clampMinute(setTime?.end ?? SET_SCHEDULE.close, night);
  const plannedEnd = clampMinute(setTime?.plannedEnd ?? SET_SCHEDULE.close, night);
  const segments = [
    { id: 'doors', start: 0, end: Math.min(actStart, end), label: 'Doors' },
    { id: 'set', start: Math.min(actStart, end), end, label: actName },
  ];
  if (end < plannedEnd) segments.push({ id: 'curfew', start: end, end: plannedEnd, label: 'Curfew cut' });
  if (plannedEnd < night) segments.push({ id: 'after', start: plannedEnd, end: night, label: 'After curfew' });
  const beats = [
    { minute: 0, id: 'doors', text: null }, // the doors line is written when playback starts
    { minute: clampMinute(SHOW_CLOCK.walkupBeatAt * night, night), id: 'walkup', text: 'Walk-up is buying at the gate.' },
    { minute: actStart, id: 'act', text: `${actName} take the stage.` },
  ];
  if (Number.isFinite(incidentMinute)) beats.push({ minute: clampMinute(incidentMinute, night), id: 'incident', text: incidentLabel ? `${incidentLabel}.` : null });
  beats.push({ minute: end, id: 'curfew', text: end < plannedEnd ? 'The set ends early for curfew.' : 'Curfew. The act says goodnight.' });
  beats.sort((a, b) => a.minute - b.minute || order(a.id) - order(b.id));
  return { minutes: night, doorsMinutes: DOORS_MINUTES, end, segments: segments.filter((s) => s.end > s.start), beats };
}

const ORDER = ['doors', 'walkup', 'act', 'incident', 'curfew'];
const order = (id) => ORDER.indexOf(id);

// "19:00" style label for a minute from doors.
export function clockLabel(minute) {
  const total = 19 * 60 + Math.round(minute);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// The segment a minute falls in (the last one at or past the end).
export function segmentAt(timeline, minute) {
  return timeline.segments.find((s) => minute >= s.start && minute < s.end) || timeline.segments[timeline.segments.length - 1];
}
