// Tests for the live show crew policies used by the balance, tier, career and workbench simulators.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.mjs';
import { LIVE_ROOMS, liveOrder, liveRoomShow } from './live-policies.mjs';

const q = (waiting, estimatedMinutes) => ({ waiting, estimatedMinutes });
const crew = (...posts) => posts.map(([line, station, destination = null], id) => ({ id, line, station, destination }));

test('hold never moves anyone; balance sends one worker from the shortest wait to the longest', () => {
  const r = { closed: false, gate: q(50, 25), bar: q(4, 1), workers: crew(['main', 'gate'], ['main', 'bar']) };
  assert.equal(liveOrder(r, 'hold'), null);
  assert.deepEqual(liveOrder(r, 'balance'), { type: 'assignLiveWorker', stage: 'main', station: 'gate', worker: 1 });
  assert.equal(liveOrder({ ...r, gate: q(5, 3) }, 'balance'), null, 'a short wait is not worth the walk');
  assert.equal(liveOrder({ ...r, workers: crew(['main', 'bar', 'gate'], ['main', 'bar']) }, 'balance'), null, 'one move at a time');
  assert.equal(liveOrder({ ...r, closed: true }, 'balance'), null);
  assert.throws(() => liveOrder(r, 'guess'));
});

test('balance crosses stages and treats an unstaffed queue as the longest wait', () => {
  const r = { closed: false, gate: q(0, 0), bar: q(9, null), workers: crew(['main', 'bar'], ['main', 'gate']),
    lines: [{ id: 'main', gate: q(0, 0), bar: q(8, 2) }, { id: 'second', gate: q(0, 0), bar: q(9, null) }] };
  assert.deepEqual(liveOrder(r, 'balance'), { type: 'assignLiveWorker', stage: 'second', station: 'bar', worker: 1 });
});

test('every room settles a live show under each policy, repeatably and with exact books', () => {
  for (const room of Object.keys(LIVE_ROOMS)) for (const policy of ['hold', 'balance']) {
    const a = liveRoomShow(room, 3, policy), b = liveRoomShow(room, 3, policy);
    assert.deepEqual(a, b, `${room} ${policy} repeats`);
    assert.equal(a.state.phase, 'settle'); assert.equal(a.settlement.bar, a.services.barCash, `${room} ${policy}`);
    if (policy === 'hold') assert.equal(a.moves, 0);
    assert.deepEqual(E.settlementFor(E.normalizeState(JSON.parse(JSON.stringify(a.state)))), a.settlement, `${room} ${policy} reload`);
  }
});
