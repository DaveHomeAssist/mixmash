// How a simulated promoter runs the service crew during a live show (KI-15). A policy reads only the
// public service summary a player sees, and acts only through real engine actions.
import assert from 'node:assert/strict';
import * as D from '../data.mjs';
import * as E from '../engine.mjs';

// hold: nobody is moved from the opening posts. balance: every CHECK_MINUTES, send one worker from the
// post with the shortest wait to the post with the longest, when that saves more than the walk there and back.
export const LIVE_POLICIES = ['hold', 'balance'];
export const CHECK_MINUTES = 10;

const posts = (r) => (r.lines || [{ id: 'main', gate: r.gate, bar: r.bar }])
  .flatMap((line) => ['gate', 'bar'].map((station) => ({ line: line.id, station, wait: line[station].waiting ? line[station].estimatedMinutes ?? Infinity : 0 })));

// The next order for this summary, or null. Ties keep the listed order, so a career replays exactly.
export function liveOrder(r, policy) {
  assert.ok(LIVE_POLICIES.includes(policy), `Unknown live policy ${policy}`);
  if (policy === 'hold' || r.closed || r.serviceClosed || r.workers.some((w) => w.destination)) return null;
  const all = posts(r), worst = all.reduce((a, b) => (b.wait > a.wait ? b : a));
  const at = (p) => r.workers.find((w) => w.line === p.line && w.station === p.station);
  const donors = all.filter((p) => p !== worst && at(p));
  if (!donors.length) return null;
  const donor = donors.reduce((a, b) => (b.wait < a.wait ? b : a));
  if (!(worst.wait - donor.wait > 2 * D.LIVE_SERVICES.travelMinutes)) return null;
  return { type: 'assignLiveWorker', stage: worst.line, station: worst.station, worker: at(donor).id };
}

// Plays an opened live show to its settlement. `step` applies one action; `respond` picks the response id.
export function playLiveShow(state, policy, { step, respond }) {
  let s = state, moves = 0;
  const incident = E.liveIncidentMinute(s), { closeAt } = E.liveClockFor(s);
  while (s.phase === 'show') {
    const r = E.liveServicesFor(s);
    if (!s.show.responseId && r.minute >= incident) { s = step(s, { type: 'respond', responseId: respond(s) }); continue; }
    const order = liveOrder(r, policy);
    if (order) { s = step(s, order); moves += 1; }
    const next = r.minute < closeAt ? Math.min(closeAt, r.minute + CHECK_MINUTES) : E.liveEndMinute(s);
    s = step(s, { type: 'advanceLive', minute: s.show.responseId ? next : Math.min(next, incident) });
  }
  return { state: s, moves };
}

// One fixed booking per room, paired by seed across the policies and the aggregate settlement.
const FULL = [...D.VENUES.festival.starter, ...D.FESTIVAL_SUPPORT_LAYOUT];
export const LIVE_ROOMS = {
  lot: { venue: 'lot', booking: {} },
  club: { venue: 'club', booking: { roomPolicy: 1 } },
  amphitheater: { venue: 'amphitheater', booking: { roomPolicy: 1, seatingPolicy: 1, curfewPolicy: 1 } },
  festival: { venue: 'festival', booking: { secondId: true, roomPolicy: 1, stagePolicy: 1, festivalPolicy: 1, curfewPolicy: 1, supportPolicy: 1 } },
  'festival-day': { venue: 'festival', booking: { secondId: true, roomPolicy: 1, stagePolicy: 1, festivalPolicy: 2, curfewPolicy: 1, supportPolicy: 1 },
    lineup: [{ stage: 'main', start: 750, artistId: 'quiet-tarmac' }, { stage: 'second', start: 780, artistId: 'fennel-district' }] },
};
const apply = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
const freeResponse = (s) => D.INCIDENTS[s.show.incidentId].responses[0].id;

export function liveRoomShow(room, seed, policy) {
  const spec = LIVE_ROOMS[room];
  let s = apply(E.createGame(seed, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: spec.venue });
  const artistId = E.offersFor(s)[0], artist = D.ARTISTS[artistId], booking = { ...spec.booking };
  if (booking.secondId) booking.secondId = E.stageOpenersFor(s).find((id) => id !== artistId);
  s = apply(s, { type: 'chooseDeal', artistId, deal: 'guarantee', nights: 1, ...booking });
  s = apply(s, { type: 'setLayout', objects: spec.venue === 'festival' ? FULL : D.VENUES[spec.venue].starter });
  s = apply(s, { type: 'confirmBuild' });
  s = apply(s, { type: 'setPromotion', price: artist.fairPrice, ads: { flyers: 0, social: 300, radio: 300 }, ...(booking.seatingPolicy ? { seatPrice: artist.fairPrice + 10 } : {}) });
  if (spec.lineup) s = apply(s, { type: 'draftLineup', slots: spec.lineup.filter((slot) => ![artistId, booking.secondId].includes(slot.artistId)) });
  s = apply(s, { type: 'confirmPromotion', services: policy !== 'aggregate' });
  let moves = 0;
  if (policy === 'aggregate') s = apply(s, { type: 'respond', responseId: freeResponse(s) });
  else ({ state: s, moves } = playLiveShow(s, policy, { step: apply, respond: freeResponse }));
  return { state: s, moves, services: policy === 'aggregate' ? null : E.liveServicesFor(s), settlement: E.settlementFor(s) };
}
