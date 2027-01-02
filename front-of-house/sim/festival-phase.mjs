// Festival phase length: one career per seed and policy up to Split Acre, then every way of playing Split Acre from that same state.
// Reuses the balance workbench's public-information plans. Changes no rule, baseline or saved career.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as E from '../engine.mjs';
import * as D from '../data.mjs';
import * as Services from '../services.mjs';
import { suggestLineup } from '../festival-lineup.mjs';
import { candidatesFor, selectPlan, chooseResponse, runCareer, provenance } from './workbench.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PHASE_POLICIES = ['cautious', 'growth', 'aggressive', 'profit', 'beginner-adaptive', 'random-recovery'];
export const COMPETENT = ['cautious', 'growth', 'aggressive', 'profit'];
// days: booked days. lineup: version 2 day lineup. live: null (aggregate show), 'parked' (crew stays
// at the bar where it starts) or 'tended' (crew follows the visible queues).
export const MODES = {
  bill: { days: 1, lineup: false, live: null },
  lineup: { days: 1, lineup: true, live: null },
  'weekend-2': { days: 2, lineup: true, live: null },
  'weekend-3': { days: 3, lineup: true, live: null },
  'weekend-3-full': { days: 3, lineup: true, live: null, crew: 'full' },
  'live-parked': { days: 1, lineup: true, live: 'parked' },
  'live-tended': { days: 1, lineup: true, live: 'tended' },
  'live-weekend-3': { days: 3, lineup: true, live: 'tended' },
  'live-weekend-3-full': { days: 3, lineup: true, live: 'tended', crew: 'full' },
};
const INCIDENT_RESERVE = Math.max(...Object.values(D.INCIDENTS).flatMap(i => i.responses.map(r => r.cost)));
const TEND_EVERY = 5;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const choice = parts => parseInt(digest(parts).slice(0, 8), 16);
const basePolicy = policy => policy.startsWith('beginner-') ? 'beginner' : policy === 'random-recovery' ? 'random' : policy;
const earnedRooms = state => D.VENUE_ORDER.filter(id => id === 'lot' || state.unlocks[id]);
const act = (state, input) => {
  const result = E.applyAction(state, input);
  assert.equal(result.error, null, `${state.phase}/${input.type}: ${result.error}`);
  return result.state;
};

// Visible queues only: work the gate while its line cannot clear within half the gate patience.
export function crewStation(summary, rule = E.liveServiceRule('festival')) {
  const clear = summary.gate.estimatedMinutes;
  return summary.gate.waiting > 0 && (clear === null || clear > rule.gatePatience / 2) ? 'gate' : 'bar';
}

// Steps a local copy of the live clock to read the queues, and sends the engine only real player actions.
function playLive(state, style, respond) {
  const incidentAt = E.liveIncidentMinute(state), end = E.liveEndMinute(state);
  let run = Services.loadServices(state.show.services);
  while (state.phase === 'show') {
    if (!state.show.responseId && run.minute >= incidentAt) {
      if (state.show.services.minute < run.minute) state = act(state, { type: 'advanceLive', minute: run.minute });
      state = respond(state);
      if (state.phase === 'show') run = Services.loadServices(state.show.services);
      continue;
    }
    if (style === 'tended' && !run.worker.destination && run.minute < end) {
      const station = crewStation(Services.serviceSummary(run));
      if (station !== run.worker.station) {
        if (state.show.services.minute < run.minute) state = act(state, { type: 'advanceLive', minute: run.minute });
        state = act(state, { type: 'assignLiveWorker', station });
        run = Services.loadServices(state.show.services);
      }
    }
    const target = Math.min(end, state.show.responseId ? end : incidentAt, style === 'tended' ? run.minute + TEND_EVERY : end);
    run = Services.advanceServices(run, target);
    if (target === end) state = act(state, { type: 'advanceLive', minute: end });
  }
  return state;
}

// One career from `state`. With `mode` null it stops on first earning Split Acre, before booking there.
function play(state, { seed, policy, mode, maxShows, shows = [], bookings = [] }) {
  const spec = mode && MODES[mode];
  let stop = 'show_limit';
  while (state.history.length < maxShows) {
    if (state.history.length && !state.equipment) state = act(state, { type: 'enableEquipment' });
    const earned = earnedRooms(state), night = state.history.length;
    if (!mode && earned.at(-1) === 'festival') return { state, shows, bookings, stop: 'festival' };
    let chosen = null, count = 0;
    for (const room of policy.endsWith('-recovery') ? [...earned].reverse() : [earned.at(-1)]) {
      if (room !== state.venue.id) state = act(state, { type: 'chooseVenue', venueId: room });
      const { observation, candidates } = candidatesFor(state);
      count = candidates.length;
      const id = selectPlan(observation, candidates.map(c => c.feature), policy, choice([seed, basePolicy(policy), night, 'plan']));
      if (id) { chosen = candidates.find(c => c.feature.id === id); break; }
    }
    if (!chosen) { stop = count ? 'policy_no_plan' : 'no_affordable_grid_plan'; break; }
    const festival = state.venue.id === 'festival', lineup = festival && spec.lineup, days = festival ? spec.days : 1;
    for (const input of chosen.actions) {
      // Split Acre books what the shipped Book screen books: a day lineup with (unused) site zones.
      state = act(state, lineup && input.type === 'chooseDeal'
        ? { ...input, festivalPolicy: 2, zonesPolicy: 1, nights: days, ...(days > 1 ? { runPolicy: 1 } : {}) } : input);
    }
    if (lineup) {
      const budget = Math.max(0, state.cash - E.upfrontFor(state) - INCIDENT_RESERVE);
      state = act(state, { type: 'draftLineup', slots: suggestLineup(state, { budget, site: E.evaluateVenue(state.venue) }) });
    }
    const live = festival ? spec.live : null;
    const before = state.cash, upfront = E.upfrontFor(state);
    state = act(state, { type: 'confirmPromotion', ...(live ? { services: true } : {}) });
    assert.equal(state.cash, before - upfront, 'Opening charged once');
    const booking = { room: state.venue.id, days: 0, cashBefore: before };
    for (;;) {
      const at = state.history.length;
      const respond = s => act(s, { type: 'respond', responseId: chooseResponse(s.show.incidentId, s.cash, policy, choice([seed, basePolicy(policy), at, 'response'])) });
      state = live ? playLive(state, live, respond) : respond(state);
      const receipt = E.settlementFor(state), more = E.heldRunFor(state)?.remaining > 0;
      // The preselected overnight crew, then any cheaper one cash allows, then cancellation.
      const crews = more ? ['full', 'standard', 'skeleton'].slice(spec.crew === 'full' ? 0 : 1) : [null];
      let signed, crew;
      for (crew of crews) { signed = E.applyAction(state, { type: 'acceptSettlement', ...(crew ? { overnight: crew } : {}) }); if (!signed.error) break; }
      if (signed.error && more) { crew = 'cancelled'; signed = E.applyAction(state, { type: 'acceptSettlement', cancelRemaining: true }); }
      assert.equal(signed.error, null, `signing: ${signed.error}`);
      state = signed.state; booking.days++;
      assert.equal(state.history.length, at + 1, 'One signed show');
      assert.ok(Number.isSafeInteger(state.cash), 'Whole cash');
      if (state.cashJournal) assert.equal(E.careerLedgerFor(state).balance, state.cash);
      const h = state.history.at(-1);
      shows.push({ room: booking.room, attendance: h.attendance, satisfaction: h.satisfaction, net: h.net, result: h.result,
        headline: E.isHeadline(h), crew, parts: receipt.parts, ...(receipt.services ? { admitted: receipt.services.admitted, arrived: receipt.services.arrived, barServed: receipt.services.barServed } : {}) });
      if (state.phase === 'done') break;
    }
    booking.cashDelta = state.cash - before; bookings.push(booking);
    if (state.unlocks.complete) { stop = 'complete'; break; }
    const next = E.applyAction(state, { type: 'nextShow' });
    if (next.error) { stop = 'engine_cannot_continue'; break; }
    state = next.state;
  }
  return { state, shows, bookings, stop };
}

// Every mode branches from one shared entry state. `null` when the career never earns Split Acre.
export function runPhase(seed, policy, { maxShows = 60, modes = Object.keys(MODES) } = {}) {
  const entry = play(E.createGame(seed), { seed, policy, mode: null, maxShows });
  if (entry.stop !== 'festival') return { seed, policy, entrant: false, stop: entry.stop };
  const out = { seed, policy, entrant: true, entryShow: entry.state.history.length, entryCash: entry.state.cash, modes: {} };
  for (const mode of modes) {
    const run = play(structuredClone(entry.state), { seed, policy, mode, maxShows });
    const acre = run.shows.filter(s => s.room === 'festival');
    out.modes[mode] = { complete: run.stop === 'complete', stop: run.stop, signed: run.shows.length,
      festivalDays: acre.length, bookings: run.bookings.length, headlines: acre.filter(s => s.headline).length,
      cash: run.state.cash, state: digest(E.normalizeState(structuredClone(run.state))), shows: run.shows, bookingRows: run.bookings };
  }
  return out;
}

// The control branch must be the workbench's own career, action for action.
export function checkControl(row, options) {
  const reference = runCareer(row.seed, row.policy, options);
  if (!row.entrant) return assert.equal(reference.unlocked.festival, undefined, 'Same entrants as the workbench');
  assert.equal(row.modes.bill.state, reference.finalStateHash, `Control differs from the workbench: ${row.policy} ${row.seed}`);
}

const pick = (xs, q) => xs.length ? [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * q)] : null;
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
export function summarizePhase(rows, mode) {
  const entrants = rows.filter(r => r.entrant), runs = entrants.map(r => r.modes[mode]), done = runs.filter(r => r.complete);
  const days = runs.flatMap(r => r.shows.filter(s => s.room === 'festival'));
  const nights = runs.flatMap(r => r.bookingRows.filter(b => b.room === 'festival'));
  const paired = entrants.filter(r => r.modes.bill?.complete && r.modes[mode].complete).map(r => r.modes[mode].signed - r.modes.bill.signed);
  const part = key => mean(days.map(s => s.parts[key]));
  return { careers: rows.length, entrants: entrants.length, complete: done.length,
    stops: Object.fromEntries([...new Set(runs.map(r => r.stop))].sort().map(s => [s, runs.filter(r => r.stop === s).length])),
    signed: { median: pick(done.map(r => r.signed), .5), p90: pick(done.map(r => r.signed), .9), max: pick(done.map(r => r.signed), 1) },
    festivalDays: { median: pick(done.map(r => r.festivalDays), .5), p90: pick(done.map(r => r.festivalDays), .9) },
    bookings: { median: pick(done.map(r => r.bookings), .5), p90: pick(done.map(r => r.bookings), .9) },
    pairedMeanDifference: mean(paired), days: days.length,
    headlineRate: days.length ? days.filter(s => s.headline).length / days.length : null,
    passRate: days.length ? days.filter(s => s.result === 'pass').length / days.length : null,
    satisfaction: { p10: pick(days.map(s => s.satisfaction), .1), median: pick(days.map(s => s.satisfaction), .5), p90: pick(days.map(s => s.satisfaction), .9) },
    attendance: pick(days.map(s => s.attendance), .5), net: pick(days.map(s => s.net), .5),
    bookingCash: pick(nights.map(b => b.cashDelta), .5), lossBookings: nights.filter(b => b.cashDelta < 0).length, festivalBookings: nights.length,
    parts: Object.fromEntries(['sound', 'sightlines', 'amenities', 'flow', 'incident'].map(k => [k, part(k)])),
    crews: Object.fromEntries(['full', 'standard', 'skeleton', 'cancelled'].map(c => [c, days.filter(s => s.crew === c).length])) };
}

const phaseSource = () => Object.fromEntries(['festival-lineup.mjs', 'festival-weekend.mjs', 'festival-zones.mjs', 'sim/festival-phase.mjs']
  .map(path => [path, createHash('sha256').update(readFileSync(resolve(HERE, '..', path))).digest('hex')]));
export function phaseReport(rows, config) {
  const slice = part => Object.fromEntries(config.modes.map(mode => [mode, Object.fromEntries(config.policies.map(p => [p, summarizePhase(part.filter(r => r.policy === p), mode)]))]));
  const cut = config.start + Math.floor(config.seeds * .8);
  return { schema: 1, config, source: { ...provenance(), ...phaseSource() }, all: slice(rows), heldout: slice(rows.filter(r => r.seed >= cut)) };
}

export function parsePhaseArgs(argv) {
  const options = { seeds: 60, start: 4001, maxShows: 60, out: resolve(HERE, 'output'), check: 10, jobs: 4, modes: Object.keys(MODES), policies: PHASE_POLICIES };
  for (let i = 0; i < argv.length; i += 2) {
    const key = { '--seeds': 'seeds', '--start': 'start', '--shows': 'maxShows', '--out': 'out', '--check': 'check', '--jobs': 'jobs', '--modes': 'modes' }[argv[i]], value = argv[i + 1];
    if (!key || value === undefined || value.startsWith('--')) throw Error(`Invalid argument: ${argv[i]}`);
    options[key] = key === 'out' ? resolve(value) : key === 'modes' ? value.split(',') : Number(value);
  }
  if (options.modes.some(m => !Object.hasOwn(MODES, m))) throw Error('Unknown mode');
  if (!options.modes.includes('bill')) options.modes.unshift('bill');
  for (const key of ['seeds', 'start', 'maxShows', 'jobs']) if (!Number.isSafeInteger(options[key]) || options[key] < 1) throw Error(`Invalid ${key}`);
  if (options.seeds > 10000 || options.maxShows > 150 || options.jobs > 64 || !Number.isSafeInteger(options.check) || options.check < 0) throw Error('Use up to 10000 seeds, 150 shows, 64 jobs and a whole --check count');
  return options;
}

function runShard({ config, check, seeds }) {
  return seeds.flatMap(seed => config.policies.map(policy => {
    const row = runPhase(seed, policy, config);
    if (seed < config.start + check) checkControl(row, { maxShows: config.maxShows });
    return row;
  }));
}

if (!isMainThread && workerData?.festivalPhase) parentPort.postMessage(runShard(workerData.festivalPhase));
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const { out, check, jobs, ...config } = parsePhaseArgs(process.argv.slice(2));
  const seeds = Array.from({ length: config.seeds }, (_, i) => config.start + i);
  const shards = Array.from({ length: Math.min(jobs, seeds.length) }, (_, j) => seeds.filter((_, i) => i % jobs === j));
  const parts = await Promise.all(shards.map(shard => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { festivalPhase: { config, check, seeds: shard } } });
    worker.once('message', done); worker.once('error', fail);
  })));
  // Shard order never changes the report.
  const rows = parts.flat().sort((a, b) => a.seed - b.seed || config.policies.indexOf(a.policy) - config.policies.indexOf(b.policy));
  const report = phaseReport(rows, config);
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, 'festival-phase.json'), JSON.stringify({ ...report, rows }) + '\n');
  for (const [mode, policies] of Object.entries(report.all)) for (const [policy, r] of Object.entries(policies))
    console.log([mode, policy, `${r.complete}/${r.entrants}`, `signed ${r.signed.median},${r.signed.p90}`, `bookings ${r.bookings.median},${r.bookings.p90}`,
      `headline ${(r.headlineRate * 100).toFixed(0)}%`, `sat ${r.satisfaction.median}`, JSON.stringify(r.stops)].join(' | '));
}
