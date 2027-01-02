// KI-15 / Q-004: services version 2. Workers hold stations one by one, a Festival runs one queue set
// per stage, and version 1 shows saved by 0.10.0 replay exactly as that release computed them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as E from './engine.mjs';
import * as D from './data.mjs';
import { createServiceLayout, projectServiceCrowd } from './service-crowd.mjs';
import { guestTimeline } from './service-guests.mjs';
import { createLotPresentation, splitServiceCrowd } from './lot-presentation.mjs';
import { createLotModels } from './lot-models.mjs';
import { createServices, advanceServices, assignServiceWorker, applyServiceResponse, serviceSummary, saveServices, loadServices } from './services.mjs';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const line = (arrivals, extra = {}) => ({ id: 'main', gateRate: 2, barRate: 1, arrivals, ...extra });
const spec = (lines, extra = {}) => ({ id: 'fixture', closeAt: 30, crew: 3, workerRate: 2, gateWorkerRate: 5, travelMinutes: 2, gatePatience: 6, barPatience: 6, ticketPrice: 20, barNet: 6, lines, ...extra });
const create = raw => createServices(raw, 2);
const move = (s, station, options) => { const r = assignServiceWorker(s, station, options); assert.equal(r.error, null); return r.state; };
const reload = s => loadServices(JSON.parse(JSON.stringify(saveServices(s))));
const two = () => spec([line([{ minute: 1, walkup: 40 }]), line([{ minute: 1, prepaid: 10 }], { id: 'second', gateRate: 1 })]);

function conserved(s) {
  const r = serviceSummary(s);
  for (const part of [r, ...(r.lines || [])]) {
    assert.equal(part.arrived, part.admitted + part.abandoned + part.gate.waiting);
    assert.equal(part.admitted, part.barServed + part.barLost + part.bar.waiting);
  }
  if (r.lines) for (const key of ['arrived', 'admitted', 'abandoned', 'barServed', 'barLost', 'barCash', 'walkupCash', 'refunds', 'prepaidCash', 'cancelledWalkups']) {
    assert.equal(r.lines.reduce((n, l) => n + l[key], 0), r[key], key);
  }
  assert.equal(new Set(s.events.map(e => e.id)).size, s.events.length);
}

test('v1: every live show saved by 0.10.0 reloads, continues and settles exactly as that release did', () => {
  const { cases } = JSON.parse(readFileSync(new URL('./test/fixtures/services-v1.json', import.meta.url)));
  assert.ok(cases.length >= 6);
  for (const c of cases) {
    let s = E.normalizeState(structuredClone(c.state));
    assert.deepEqual(s.show.services, c.state.show.services, `${c.name}: the version 1 record is kept as saved`);
    assert.equal(s.show.serviceRecovered, undefined, c.name);
    assert.deepEqual(E.liveServicesFor(s), c.mid, c.name);
    assert.equal(digest(E.liveServicesFor(s, { events: true }).events), c.eventsSha256, `${c.name}: same event history`);
    const act = a => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${c.name}: ${r.error}`); s = r.state; };
    assert.equal(E.liveIncidentMinute(s), c.incidentMinute, c.name);
    act({ type: 'advanceLive', minute: c.incidentMinute });
    act({ type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses.at(-1).id });
    act({ type: 'advanceLive', minute: E.liveEndMinute(s) });
    assert.deepEqual(E.liveServicesFor(s), c.end, c.name);
    assert.equal(digest(E.liveServicesFor(s, { events: true }).events), c.endEventsSha256, c.name);
    const receipt = E.settlementFor(s);
    assert.equal(receipt.net, c.net, c.name); assert.equal(receipt.satisfaction, c.satisfaction, c.name);
  }
});

test('v2: one worker and one line give version 1 results for the same commands', () => {
  const arrivals = [{ minute: 1, prepaid: 6, walkup: 20 }, { minute: 9, walkup: 12 }];
  const shared = { id: 'fixture', closeAt: 30, workerRate: 2, gateWorkerRate: 5, travelMinutes: 2, gatePatience: 6, barPatience: 6, ticketPrice: 20, barNet: 6 };
  const play = s => {
    s = move(advanceServices(move(advanceServices(s, 1), 'gate'), 5), 'bar');
    s = applyServiceResponse(advanceServices(s, 8), { id: 'rain:open', walkupPercent: 70, gatePercent: 80 }).state;
    return advanceServices(s, 30);
  };
  const one = play(createServices({ ...shared, gateRate: 2, barRate: 1, arrivals }));
  const next = play(create({ ...shared, crew: 1, lines: [{ id: 'main', gateRate: 2, barRate: 1, arrivals }] }));
  const { workers, ...summary } = serviceSummary(next);
  assert.deepEqual(summary, serviceSummary(one));
  assert.equal(workers.length, 1);
  assert.deepEqual(next.events, one.events);
});

test('v2: workers move one at a time and only the traveller stops serving', () => {
  let s = create(spec([line([{ minute: 1, walkup: 40 }])]));
  assert.equal(serviceSummary(s).bar.rate, 7); assert.equal(serviceSummary(s).gate.rate, 2);
  s = move(s, 'gate', { worker: 1 });
  assert.equal(serviceSummary(s).bar.rate, 5); assert.equal(serviceSummary(s).gate.rate, 2);
  s = move(s, 'gate', { worker: 2 });
  s = advanceServices(s, 2);
  assert.deepEqual(serviceSummary(s).workers.map(w => w.station), ['bar', 'gate', 'gate']);
  assert.equal(serviceSummary(s).gate.rate, 12); assert.equal(serviceSummary(s).bar.rate, 3);
  s = advanceServices(s, 30); conserved(s);
  assert.deepEqual(reload(s), s);
});

test('v2: an unnamed order sends the next free worker from the best staffed other station', () => {
  let s = create(two());
  assert.deepEqual(serviceSummary(s).workers.map(w => [w.line, w.station]), [['main', 'bar'], ['main', 'bar'], ['second', 'bar']]);
  s = move(s, 'gate', { line: 'second' });
  assert.equal(s.commands[0].worker, 0, 'the choice is recorded, so a replay never re-decides it');
  s = move(s, 'gate', { line: 'second' });
  assert.equal(s.commands[1].worker, 1);
});

test('v2: refused orders keep the input', () => {
  const s = create(two());
  const refused = (station, options, pattern, from = s) => {
    const before = structuredClone(from), r = assignServiceWorker(from, station, options);
    assert.match(r.error, pattern); assert.equal(r.state, from); assert.deepEqual(from, before);
  };
  refused('roof', {}, /Choose bar or gate/);
  refused('gate', { line: 'third' }, /Choose a stage/);
  refused('gate', { worker: 3 }, /Choose a worker/);
  refused('gate', { worker: -1 }, /Choose a worker/);
  refused('bar', { worker: 0, line: 'main' }, /already assigned/);
  refused('gate', { worker: 0 }, /in transit/, move(s, 'gate', { worker: 0 }));
  refused('gate', {}, /closed/, advanceServices(s, 30));
  const solo = create(spec([line([])], { crew: 1 }));
  refused('bar', {}, /already assigned/, solo);
});

test('v2: each stage keeps its own queues, and spare staff at one never serves the other', () => {
  const raw = two(); raw.lines[1].gateRate = 100;
  let s = advanceServices(create(raw), 1);
  const r = serviceSummary(s);
  assert.deepEqual(r.lines.map(l => l.id), ['main', 'second']);
  assert.equal(r.lines[1].admitted, 10); assert.equal(r.lines[0].admitted, 2);
  assert.equal(r.gate.waiting, 38); assert.equal(r.gate.rate, 102);
  conserved(s);
  for (const e of s.events.filter(e => e.entity !== 'worker' && e.cause !== 'presale')) assert.ok(['main', 'second'].includes(e.stage));
  s = applyServiceResponse(s, { id: 'rain:open', gatePercent: 50 }).state;
  s = advanceServices(s, 30); conserved(s);
  assert.deepEqual(reload(s), s);
});

test('v2: walk-up cuts conserve every stage', () => {
  const raw = spec([line([{ minute: 5, walkup: 11 }]), line([{ minute: 5, walkup: 7 }], { id: 'second' })]);
  const s = advanceServices(applyServiceResponse(create(raw), { id: 'rain:open', walkupPercent: 50 }).state, 30);
  const r = serviceSummary(s);
  assert.deepEqual(r.lines.map(l => [l.arrived, l.cancelledWalkups]), [[5, 6], [3, 4]]);
  conserved(s);
});

test('v2: malformed checkpoints and specs are refused', () => {
  const good = saveServices(move(create(two()), 'gate', { worker: 0 }));
  assert.equal(good.version, 2);
  for (const change of [c => { c.version = 3; }, c => { c.commands[0].worker = 9; }, c => { delete c.commands[0].worker; }, c => { c.commands[0].line = 'x'; },
    c => { c.spec.crew = 0; }, c => { c.spec.lines = []; }, c => { c.spec.lines[1].id = 'main'; }, c => { c.minute = 31; }, c => { c.commands = null; }]) {
    const bad = structuredClone(good); change(bad); assert.throws(() => loadServices(bad), undefined, String(change));
  }
});

// ---------------------------------------------------------------------------
// The booked show (engine)

const act = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
const normalize = s => E.normalizeState(JSON.parse(JSON.stringify(s)));
const answer = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses.at(-1).id });
const DAY_ACTS = Object.keys(D.FEST_UNDERCARD);
function promote(room, { nights = 1, seed = 8, lineup = null, objects = [], version = 2 } = {}) {
  let s = act(E.createGame(seed, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: room });
  const artistId = E.offersFor(s)[0];
  s = act(s, { type: 'chooseDeal', artistId, deal: 'guarantee', nights,
    ...(room === 'festival' ? { secondId: E.stageOpenersFor(s).find(id => id !== artistId), stagePolicy: 1, festivalPolicy: version, supportPolicy: 1, roomPolicy: 1, curfewPolicy: 1, zonesPolicy: 1, ...(nights > 1 ? { runPolicy: 1 } : {}) } : {}) });
  if (lineup) s = act(s, { type: 'draftLineup', slots: lineup });
  s = act(s, { type: 'setLayout', objects: [...E.venueSpec(s.venue).starter, ...(room === 'festival' ? D.FESTIVAL_SUPPORT_LAYOUT : []), ...objects] });
  return act(s, { type: 'confirmBuild' });
}
const open = s => act(s, { type: 'confirmPromotion', services: true, ...(s.venue.id === 'lot' ? { flow: 1 } : {}) });
const finish = s => act(answer(act(s, { type: 'advanceLive', minute: E.liveIncidentMinute(s) })), { type: 'advanceLive', minute: E.liveEndMinute(s) });
const guests = rows => rows.reduce((n, r) => n + r.prepaid + r.walkup, 0);

test('engine: a new live show in every room has one worker per crew place on a version 2 record', () => {
  for (const room of D.VENUE_ORDER) {
    const s = open(promote(room)), record = s.show.services, rule = E.liveServiceRule(room), live = E.liveServicesFor(s);
    assert.equal(record.version, 2, room);
    assert.equal(record.spec.crew, rule.crew); assert.equal(live.workers.length, rule.crew);
    assert.equal(record.spec.workerRate, rule.workerRate); assert.equal(record.spec.gateWorkerRate, rule.gateWorkerRate);
    assert.deepEqual(record.spec.lines.map(l => l.id), room === 'festival' ? ['main', 'second'] : ['main']);
    const moved = act(s, { type: 'assignLiveWorker', station: 'gate', worker: rule.crew - 1 });
    assert.equal(E.liveServicesFor(moved).workers.filter(w => w.destination === 'gate').length, 1, `${room}: one worker leaves, the rest stay`);
    assert.deepEqual(E.liveServicesFor(normalize(moved)), E.liveServicesFor(moved), room);
  }
});

test('engine: Split Acre stages share gates, bars and the sale without losing a unit', () => {
  const s = open(promote('festival')), { lines } = s.show.services.spec, venue = E.evaluateVenue(s.venue);
  const { sales } = E.showPreview({ ...s, show: { ...s.show, services: undefined } }).stageAccounts;
  assert.equal(lines[0].gateRate + lines[1].gateRate, venue.gates * D.GATE_RATE);
  assert.deepEqual(lines.map(l => guests(l.arrivals)), [sales.main.attendance, sales.second.attendance]);
  assert.deepEqual(lines.map(l => l.arrivals.reduce((n, r) => n + r.prepaid, 0)), [sales.main.presale, sales.second.presale]);
  const done = finish(s), live = E.liveServicesFor(done);
  assert.equal(live.lines[0].barCash + live.lines[1].barCash, E.settlementFor(done).bar);
});

test('engine: assignment reaches a named stage and refuses what is not in the show', () => {
  const s = open(promote('festival'));
  const sent = act(s, { type: 'assignLiveWorker', station: 'gate', stage: 'second', worker: 0 });
  assert.deepEqual(E.liveServicesFor(sent).workers[0], { id: 0, line: 'second', station: null, destination: 'gate', arrivesAt: 2, from: 'bar' });
  assert.match(E.applyAction(s, { type: 'assignLiveWorker', station: 'gate', stage: 'roof' }).error, /stage/);
  assert.match(E.applyAction(s, { type: 'assignLiveWorker', station: 'gate', worker: 99 }).error, /worker/);
  assert.match(E.applyAction(open(promote('club')), { type: 'assignLiveWorker', station: 'gate', stage: 'second' }).error, /stage/);
});

test('engine: a live lineup day runs from 12:00 gates to 23:00 close with the evening model unmoved', () => {
  const night = open(promote('festival', { version: 1 })), day = open(promote('festival'));
  assert.deepEqual(E.liveClockFor(night), { closeAt: 240, offset: 0, base: 19 * 60 });
  assert.deepEqual(E.liveClockFor(day), { closeAt: 660, offset: 420, base: 12 * 60 });
  assert.equal(E.liveIncidentMinute(day) - 420, E.liveIncidentMinute(night), 'the incident keeps its clock time');
  assert.equal(E.liveEndMinute(day), 660);
  for (const l of day.show.services.spec.lines) assert.ok(l.arrivals.every(r => r.minute > 420), 'no day acts, no day crowd');
  const settled = finish(day);
  assert.equal(settled.phase, 'settle'); assert.ok(E.settlementFor(settled));
  assert.deepEqual(E.settlementFor(normalize(settled)), E.settlementFor(settled));
});

test('engine: a drafted day act brings its share of the crowd in the hour before its set', () => {
  const start = D.FEST_LINEUP.main.starts[2], s = open(promote('festival', { lineup: [{ stage: 'main', start, artistId: DAY_ACTS[0] }] }));
  const [main, second] = s.show.services.spec.lines, at = start - D.FEST_DAY.gates;
  const early = main.arrivals.filter(r => r.minute <= 420);
  assert.ok(guests(early) > 0 && guests(early) < guests(main.arrivals));
  assert.ok(early.every(r => r.minute > at - 60 && r.minute <= at));
  assert.ok(second.arrivals.every(r => r.minute > 420));
});

test('engine: staff compounds add workers, and a weekend day opens with a fresh crew', () => {
  const plain = open(promote('festival', { nights: 2 }));
  assert.equal(plain.show.services.spec.crew, E.liveServiceRule('festival').crew);
  const first = finish(act(plain, { type: 'assignLiveWorker', station: 'gate', worker: 0 }));
  const next = act(first, { type: 'acceptSettlement', at: '2027-01-02T12:00:00.000Z' });
  assert.equal(next.show.night, 2); assert.equal(next.show.services.version, 2);
  assert.ok(E.liveServicesFor(next).workers.every(w => w.station === 'bar'));
  assert.deepEqual(normalize(next).show.services, next.show.services);
});

test('engine: a damaged version 2 record restarts its timeline and keeps paid costs', () => {
  const s = answer((x => act(x, { type: 'advanceLive', minute: E.liveIncidentMinute(x) }))(open(promote('festival'))));
  for (const damage of [r => { r.version = 7; }, r => { r.commands.push({ minute: 1, worker: 99, line: 'main', station: 'gate' }); }, r => { r.commands = []; }]) {
    const raw = JSON.parse(JSON.stringify(s)); damage(raw.show.services);
    const back = E.normalizeState(raw);
    assert.equal(back.show.serviceRecovered, true); assert.equal(back.cash, s.cash);
    assert.equal(back.show.services.version, 2); assert.equal(back.show.services.minute, E.liveIncidentMinute(s));
  }
  const forged = JSON.parse(JSON.stringify(s)); forged.show.services.spec.barNet = 999; forged.show.services.spec.crew = 60;
  assert.deepEqual(E.normalizeState(forged).show.services, s.show.services, 'the spec is rebuilt from the booked show');
});

// ---------------------------------------------------------------------------
// Presentation: workers and guests on the board follow the version 2 record

test('board: every worker is drawn once, at a post or on the walk between posts', () => {
  const s = open(promote('festival')), layout = createServiceLayout(s.venue.objects, s.venue.grid);
  const moved = act(act(s, { type: 'assignLiveWorker', station: 'gate', worker: 0 }), { type: 'assignLiveWorker', station: 'bar', stage: 'second', worker: 1 });
  const at = minute => projectServiceCrowd(layout, E.liveServicesFor(moved), minute);
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.75;
  assert.equal(at(0).workers.length, moved.show.services.spec.crew);
  assert.equal(new Set(at(0).workers.map(w => w.id)).size, at(0).workers.length);
  assert.equal(new Set(at(0).workers.map(w => `${w.x},${w.y}`)).size, at(0).workers.length, 'no worker hides another');
  assert.ok(near(at(0).workers[0], layout.bar)); assert.ok(near(at(2).workers[0], layout.gate));
  assert.ok(near(at(1).workers[1], layout.bar), 'a move between stage bars stays at the bars');
  const lot = open(promote('lot')), one = projectServiceCrowd(createServiceLayout(lot.venue.objects), E.liveServicesFor(lot));
  assert.deepEqual(one.workers, [one.worker]);
});

test('board: guest identities stay with their own stage queue and agree with the counts', () => {
  const s = open(promote('festival', { seed: 9, lineup: [{ stage: 'main', start: D.FEST_LINEUP.main.starts[2], artistId: DAY_ACTS[0] }] }));
  const layout = createServiceLayout(s.venue.objects, s.venue.grid);
  for (const minute of [200, E.liveIncidentMinute(s)]) {
    const live = E.liveServicesFor(act(s, { type: 'advanceLive', minute }), { events: true });
    const stage = new Map(live.events.map(e => [e.id, e.stage]));
    for (const g of guestTimeline(live.events)) assert.equal(new Set(g.history.map(h => stage.get(h.eventId))).size, 1);
    assert.doesNotThrow(() => projectServiceCrowd(layout, live));
  }
});

test('board: a live Festival splits one 180 guest sample between the stages instead of drawing it twice', () => {
  let s = open(promote('festival'));
  s = act(s, { type: 'advanceLive', minute: E.liveIncidentMinute(s) }); s = act(answer(s), { type: 'advanceLive', minute: 490 });
  const services = E.liveServicesFor(s, { events: true }), serviceCrowd = projectServiceCrowd(createServiceLayout(s.venue.objects, s.venue.grid), services);
  const before = structuredClone(serviceCrowd), { main, second } = splitServiceCrowd(serviceCrowd, services), side = services.lines[1];
  const floor = actors => actors.filter(a => a.zone === 'floor').length;
  assert.equal(second.crowd, side.admitted - side.bar.waiting);
  assert.ok(second.samples > 0);
  assert.equal(floor(main.actors) + second.samples, floor(serviceCrowd.actors));
  assert.equal(main.actors.length + second.samples, serviceCrowd.actors.length);
  assert.deepEqual(main.workers, serviceCrowd.workers);
  assert.deepEqual(serviceCrowd, before);
  const models = createLotModels(), site = createLotPresentation(models, { width: 40, depth: 24 });
  const crew = Array.from({ length: 6 }, (_, i) => ({ id: `worker:${i}`, zone: 'worker', x: i, y: 1 }));
  const full = { workers: crew, totals: {}, actors: Array.from({ length: 180 }, (_, i) => ({ id: i, zone: 'floor', x: i % 40, y: 5 })) };
  site.update({ crowd: 6000, serviceCrowd: full }, [], [], false);
  assert.equal(site.info().representativeGuests, 180, 'the whole crew fits beside a full sample');
  for (const mesh of site.group.children.filter(m => m.isInstancedMesh)) assert.ok(mesh.count <= mesh.instanceMatrix.count, 'within the instance buffer');
  site.dispose(); models.dispose();
});
