// Festival phase study: one shared entry state, an exact workbench control and live play through real actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, runPhase, checkControl, summarizePhase, crewStation, parsePhaseArgs } from './festival-phase.mjs';

const options = { maxShows: 60, modes: ['bill', 'lineup', 'weekend-3', 'live-tended'] };
const row = runPhase(4001, 'cautious', options);

test('the control branch is the workbench career and runs repeat exactly', () => {
  assert.equal(row.entrant, true);
  checkControl(row, { maxShows: 60 });
  assert.deepEqual(runPhase(4001, 'cautious', options), row);
});

test('each mode books what it says and live days carry live services', () => {
  for (const [name, run] of Object.entries(row.modes)) {
    const acre = run.bookingRows.filter(b => b.room === 'festival');
    assert.ok(acre.length && acre.every(b => b.days === MODES[name].days), name);
    assert.equal(acre.reduce((n, b) => n + b.days, 0), run.festivalDays);
    assert.ok(run.shows.every(s => (s.barServed !== undefined) === (!!MODES[name].live && s.room === 'festival')), name);
  }
  assert.notDeepEqual(row.modes.lineup.shows, row.modes.bill.shows);
});

test('summaries keep careers that never reach or never finish Split Acre in the counts', () => {
  const stuck = structuredClone(row); stuck.modes.bill.complete = false; stuck.modes.bill.stop = 'show_limit';
  const s = summarizePhase([row, stuck, { entrant: false }], 'bill');
  assert.deepEqual([s.careers, s.entrants, s.complete, s.stops], [3, 2, 1, { complete: 1, show_limit: 1 }]);
  assert.equal(s.signed.median, row.modes.bill.signed);
});

test('the tended crew reads only the visible queues', () => {
  const rule = { gatePatience: 12 }, gate = (waiting, estimatedMinutes) => ({ gate: { waiting, estimatedMinutes } });
  assert.equal(crewStation(gate(0, 0), rule), 'bar');
  assert.equal(crewStation(gate(50, 6), rule), 'bar');
  assert.equal(crewStation(gate(50, 7), rule), 'gate');
  assert.equal(crewStation(gate(50, null), rule), 'gate');
});

test('CLI keeps the control and rejects unknown input', () => {
  assert.deepEqual(parsePhaseArgs(['--modes', 'lineup']).modes, ['bill', 'lineup']);
  for (const argv of [['--modes', 'nope'], ['--seeds', '0'], ['--jobs', '0'], ['--oops', '1'], ['--out']]) assert.throws(() => parsePhaseArgs(argv));
});
