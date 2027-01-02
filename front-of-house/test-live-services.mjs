// A2 (CT-DEC-43 A) live services in every room, and FOH-FLOW-01 Split Acre entry gates (CT-DEC-37).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.mjs';
import * as D from './data.mjs';

const act = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
const answer = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses.at(-1).id });

function promote(room, nights = 1, seed = 8) {
  let s = act(E.createGame(seed, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: room });
  s = act(s, { type: 'chooseDeal', artistId: E.offersFor(s)[0], deal: 'guarantee', nights,
    ...(room === 'festival' ? { secondId: 'hollow-census', stagePolicy: 1, festivalPolicy: 1, supportPolicy: 1, roomPolicy: 1 } : {}),
    ...(room === 'amphitheater' ? { seatingPolicy: 1, roomPolicy: 1, ...(nights > 1 ? { runPolicy: 1 } : {}) } : {}),
    ...(room === 'club' && nights > 1 ? { runPolicy: 1 } : {}) });
  s = act(s, { type: 'setLayout', objects: [...E.venueSpec(s.venue).starter, ...(room === 'festival' ? D.FESTIVAL_SUPPORT_LAYOUT : [])] });
  return act(s, { type: 'confirmBuild' });
}
function playLive(s) {
  s = act(s, { type: 'advanceLive', minute: E.liveIncidentMinute(s) });
  s = answer(s);
  return act(s, { type: 'advanceLive', minute: E.liveEndMinute(s) });
}

test('FOH-FLOW-01: the Split Acre Suggested layout admits a 6,000 sell-out through twenty gates', () => {
  const v = E.evaluateVenue({ id: 'festival', grid: D.VENUES.festival.grid, objects: D.FEST_STARTER });
  assert.equal(v.gates, 20); assert.equal(v.capacity, 6000); assert.deepEqual(v.missing, []);
  assert.ok(v.gates * D.GATE_RATE * D.DOORS_MINUTES >= v.capacity, 'gate throughput covers the permit');
  assert.ok(D.FEST_STARTER.filter(o => o.type === 'gate').every(o => o.y === D.VENUES.festival.grid.h - 1), 'gates sit on the south boundary');
  for (const id of ['lot', 'club', 'amphitheater']) assert.equal(D.VENUES[id].starter.filter(o => o.type === 'gate').length, 1, `${id} Suggested layout unchanged`);
  assert.equal(D.FEST_CHEAPEST.filter(o => o.type === 'gate').length, 1, 'the cheapest layout keeps one gate');
  const aggregate = E.showPreview(promote('festival'));
  assert.equal(aggregate.parts.flow, 1, 'aggregate entry flow is full at the Suggested layout');
});

test('CT-DEC-43: the Lot keeps its trial numbers, so saved Lot shows replay unchanged', () => {
  const rule = E.liveServiceRule('lot');
  assert.equal(rule.crew, 1); assert.equal(rule.steadyArrivalMinutes, 36); assert.equal(rule.surgeArrivalMinutes, 6);
  assert.equal(rule.workerRate, 2); assert.equal(rule.gateWorkerRate, 5);
  for (const room of ['club', 'amphitheater', 'festival']) assert.ok(E.liveServiceRule(room).crew > 1, room);
});

test('CT-DEC-43: every room with a bar runs live services to an exact, reloadable settlement', () => {
  for (const room of Object.keys(D.VENUES)) {
    const built = promote(room);
    assert.equal(E.liveServicesAvailable(built), true, room);
    const aggregate = E.showPreview(built);
    let s = act(built, { type: 'confirmPromotion', services: true, ...(room === 'lot' ? { flow: 1 } : {}) });
    assert.ok(s.show.services, room + ' has a live clock');
    assert.equal(s.promotion.liveServices, true);
    const spec = s.show.services.spec, rule = E.liveServiceRule(room), v = E.evaluateVenue(s.venue);
    assert.equal(spec.lines.reduce((n, l) => n + l.gateRate, 0), v.gates * D.GATE_RATE, room + ' gate rate scales with gates');
    assert.equal(spec.gateWorkerRate, D.LIVE_SERVICES.gateWorkerRate, room + ' worker rate'); assert.equal(spec.crew, rule.crew, room + ' crew');
    assert.equal(spec.lines.flatMap(l => l.arrivals).reduce((n, a) => n + a.prepaid + a.walkup, 0), aggregate.attendance, room + ' arrivals match the sale');
    const mid = act(s, { type: 'advanceLive', minute: Math.min(30, E.liveIncidentMinute(s)) });
    assert.deepEqual(E.liveServicesFor(E.normalizeState(JSON.parse(JSON.stringify(mid)))), E.liveServicesFor(mid), room + ' reload mid-queue');
    s = playLive(s);
    assert.equal(s.phase, 'settle', room);
    const r = E.settlementFor(s);
    assert.ok(r && Number.isFinite(r.net), room);
    assert.equal(r.bar, r.services.barCash, room + ' bar money is the served bar');
    assert.equal(r.parts.flow, r.services.arrived ? r.services.admitted / r.services.arrived : 1, room + ' flow is the live admission share');
    if (room === 'lot') assert.equal(r.ticketGross, r.services.ticketCash, 'the Lot takes tickets at the gate');
    else {
      assert.equal(r.services.ticketCash, 0, room + ' takes no ticket money at the live gate');
      assert.equal(r.attendance, aggregate.attendance, room + ' keeps the sold attendance');
      assert.equal(r.ticketGross, aggregate.ticketGross, room + ' keeps its own sale rules');
    }
    const done = act(s, { type: 'acceptSettlement', at: '2026-12-15T12:00:00.000Z' });
    const back = E.normalizeState(JSON.parse(JSON.stringify(done)));
    assert.equal(back.cash, done.cash, room + ' signed reload');
    assert.deepEqual(back.history, done.history, room);
  }
});

test('CT-DEC-43: saved shows are not converted, and a room without a bar keeps the aggregate show', () => {
  const s = act(promote('club'), { type: 'confirmPromotion' });
  assert.equal(s.show.services, undefined);
  assert.equal(E.normalizeState(JSON.parse(JSON.stringify(s))).show.services, undefined, 'an aggregate saved show stays aggregate');
  const dry = promote('club');
  dry.venue = { ...dry.venue, objects: dry.venue.objects.filter(o => o.type !== 'bar' && o.type !== 'bar-tent') };
  assert.equal(E.liveServicesAvailable(dry), false);
  assert.equal(E.applyAction(dry, { type: 'confirmPromotion', services: true }).error, 'Live services needs a bar or bar tent, without the doors snapshot');
  assert.equal(E.applyAction(dry, { type: 'setPromotion', services: true }).error, 'Live services needs a bar or bar tent');
  assert.equal(E.applyAction(promote('club'), { type: 'confirmPromotion', services: true, flow: 1 }).error, 'Normal departure runs on the Lot only');
});

test('CT-DEC-43: the live choice follows the career between rooms', () => {
  let s = promote('club');
  s = act(s, { type: 'setPromotion', services: false });
  assert.equal(E.normalizeState(JSON.parse(JSON.stringify(s))).promotion.liveServices, false);
});

test('CT-DEC-43: every night of a held run plays live', () => {
  let s = act(promote('amphitheater', 2), { type: 'confirmPromotion', services: true });
  s = playLive(s);
  s = act(s, { type: 'acceptSettlement', at: '2026-12-15T12:00:00.000Z' });
  assert.equal(s.phase, 'show'); assert.equal(s.show.night, 2);
  assert.ok(s.show.services, 'night two has its own live clock');
  assert.equal(s.show.services.spec.id.endsWith('_2'), true);
  s = playLive(s);
  assert.ok(E.settlementFor(s));
});
