// Front of House show timeline (0.5.0). Pure: no DOM, no RNG. Draws one night as segments on a
// 19:00 doors to 23:00 curfew axis, in game minutes from doors, plus the scripted feed beats.
//
// Inputs are already-decided facts: the room, the act's name, the set time the engine reports
// (setTimeFor in engine.mjs, which wraps curfew.mjs setTiming) and the incident minute. The
// timeline never decides anything; it only lays those facts out for the show clock and the strip.

import { SET_SCHEDULE, ACT_ON_STAGE_AT, DOORS_MINUTES, SHOW_CLOCK, FEST_DAY } from './data.mjs';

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

// festivalDayTimeline({ sets, setTime, incidentMinute, incidentLabel }) (B1, 0.7.0): a Split Acre
// lineup day from gates (12:00) to curfew on one axis in minutes from gates. `sets` come from
// festival-lineup.mjs lineupSets (minutes of the day); `setTime` and `incidentMinute` are the
// evening model's facts in minutes from 19:00 doors, exactly as showTimeline takes them, and are
// shifted by `offset` (doors minus gates). The main closer is the evening set; the evening model
// (incident, curfew, walk-ups, settlement) is unchanged. Returns showTimeline's shape plus
// `base` (minute of the day at 0), `offset`, and `rows` (one strip row per stage).
export function festivalDayTimeline({ sets = [], setTime = null, incidentMinute = null, incidentLabel = null } = {}) {
  const night = SHOW_CLOCK.nightMinutes, offset = FEST_DAY.doors - FEST_DAY.gates, minutes = FEST_DAY.close - FEST_DAY.gates;
  const at = (dayMinute) => Math.min(minutes, Math.max(0, Math.round(dayMinute - FEST_DAY.gates)));
  const end = offset + clampMinute(setTime?.end ?? SET_SCHEDULE.close, night);
  const plannedEnd = offset + clampMinute(setTime?.plannedEnd ?? SET_SCHEDULE.close, night);
  const rows = ['main', 'second'].map((stage) => {
    const own = sets.filter((x) => x.stage === stage).sort((a, b) => a.start - b.start);
    const segments = [];
    let cursor = 0;
    for (const set of own) {
      const start = at(set.start), stop = Math.min(at(set.end), set.closer ? end : minutes);
      if (start > cursor) segments.push({ id: 'gap', start: cursor, end: start, label: 'Changeover' });
      if (stop > start) segments.push({ id: set.closer ? 'set' : 'day', start, end: stop, label: set.name, scene: set.scene || null });
      cursor = Math.max(cursor, stop);
    }
    if (stage === 'main' && end < plannedEnd) { segments.push({ id: 'curfew', start: end, end: plannedEnd, label: 'Curfew cut' }); cursor = plannedEnd; }
    if (cursor < minutes) segments.push({ id: 'after', start: cursor, end: minutes, label: stage === 'main' ? 'After curfew' : 'Stage closed' });
    return { stage, segments: segments.filter((g) => g.end > g.start) };
  });
  const closer = sets.find((x) => x.stage === 'main' && x.closer);
  const beats = [{ minute: 0, id: 'doors', text: null }];
  for (const set of [...sets].sort((a, b) => a.start - b.start)) {
    const minute = at(set.start);
    if (set === closer) beats.push({ minute, id: 'act', text: `${set.name} take the main stage.` });
    else if (minute < end) beats.push({ minute, id: 'set', text: `${set.name} ${set.closer ? 'close' : 'take'} the ${set.stage === 'main' ? 'main' : 'side'} stage.` });
  }
  beats.push({ minute: offset, id: 'evening', text: 'Evening gates: the night crowd arrives.' });
  beats.push({ minute: offset + clampMinute(SHOW_CLOCK.walkupBeatAt * night, night), id: 'walkup', text: 'Walk-up is buying at the gate.' });
  if (Number.isFinite(incidentMinute)) beats.push({ minute: offset + clampMinute(incidentMinute, night), id: 'incident', text: incidentLabel ? `${incidentLabel}.` : null });
  beats.push({ minute: end, id: 'curfew', text: end < plannedEnd ? 'The set ends early for curfew.' : 'Curfew. The festival says goodnight.' });
  beats.sort((a, b) => a.minute - b.minute || order(a.id) - order(b.id));
  return { minutes, base: FEST_DAY.gates, offset, doorsMinutes: DOORS_MINUTES, end, segments: rows[0].segments, rows, beats };
}

const ORDER = ['doors', 'set', 'evening', 'walkup', 'act', 'incident', 'curfew'];
const order = (id) => ORDER.indexOf(id);

// "19:00" style label for a minute from doors (or from `base`, a minute of the day: a festival
// day timeline passes its own base, 12:00).
export function clockLabel(minute, base = 19 * 60) {
  const total = base + Math.round(minute);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// The segment a minute falls in (the last one at or past the end).
export function segmentAt(timeline, minute) {
  return timeline.segments.find((s) => minute >= s.start && minute < s.end) || timeline.segments[timeline.segments.length - 1];
}
