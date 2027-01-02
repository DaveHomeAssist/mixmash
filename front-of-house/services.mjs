// Deterministic aggregate admission/bar service model: the live clock for new bookings in every room (A2, CT-DEC-43 A).
// Unselected careers retain their existing show and doors-snapshot rules.
//
// Version 1 (0.3 to 0.10) has one gate queue, one bar queue and one worker (or a room crew that
// moves as one team). Version 2 (KI-15) has `crew` workers who each hold their own station, and one
// queue set per entry in `lines`: one for a room, one per stage for a Festival bill. Both versions
// share the minute step below, and a saved version 1 show keeps version 1 rules until it settles.
export const SERVICES_VERSION = 2;
const copy = (value) => structuredClone(value);
const integer = (value, name, min = 0, max = 6000) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError(`Invalid ${name}`);
  return value;
};
const isObj = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const count = (queue) => queue.reduce((total, cohort) => total + cohort.count, 0);

const SHARED_LIMITS = [['workerRate', 1, 6000], ['travelMinutes', 1, 60], ['gatePatience', 1, 240], ['barPatience', 1, 240],
  ['ticketPrice', 0, 10000], ['barNet', 0, 10000]];

function arrivalRows(raw, closeAt) {
  if (!Array.isArray(raw) || raw.length > closeAt) throw new TypeError('Invalid arrivals');
  return raw.map((row) => {
    if (!isObj(row)) throw new TypeError('Invalid arrival cohort');
    return {
      minute: integer(row.minute, 'arrival minute', 1, closeAt),
      prepaid: integer(row.prepaid ?? 0, 'prepaid'),
      walkup: integer(row.walkup ?? 0, 'walkup'),
    };
  }).sort((a, b) => a.minute - b.minute);
}
const arrivalTotal = (rows) => rows.reduce((sum, row) => sum + row.prepaid + row.walkup, 0);

function specification(raw, version) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !/^[a-zA-Z0-9_]{1,64}$/.test(raw.id)) throw new TypeError('Invalid service run ID');
  if (version === 2) return lineSpecification(raw);
  const spec = { id: raw.id };
  for (const [name, min, max] of [['closeAt', 1, 240], ['gateRate', 0, 6000], ['barRate', 0, 6000], ...SHARED_LIMITS]) spec[name] = integer(raw[name], name, min, max);
  spec.gateWorkerRate = integer(raw.gateWorkerRate ?? raw.workerRate, 'gate worker rate', 1, 6000);
  if (!Array.isArray(raw.arrivals) || raw.arrivals.length > 240) throw new TypeError('Invalid arrivals');
  spec.arrivals = arrivalRows(raw.arrivals, 240);
  if (spec.arrivals.some((row) => row.minute > spec.closeAt)) throw new RangeError('Invalid arrival minute');
  integer(arrivalTotal(spec.arrivals), 'total arrivals');
  return spec;
}

function lineSpecification(raw) {
  const spec = { id: raw.id };
  for (const [name, min, max] of [['closeAt', 1, 1440], ['crew', 1, 64], ...SHARED_LIMITS, ['gateWorkerRate', 1, 6000]]) spec[name] = integer(raw[name], name, min, max);
  if (!Array.isArray(raw.lines) || !raw.lines.length || raw.lines.length > 8) throw new TypeError('Invalid service lines');
  const seen = new Set();
  spec.lines = raw.lines.map((line) => {
    if (!isObj(line) || typeof line.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(line.id) || seen.has(line.id)) throw new TypeError('Invalid service line');
    seen.add(line.id);
    return { id: line.id, gateRate: integer(line.gateRate, 'gateRate'), barRate: integer(line.barRate, 'barRate'), arrivals: arrivalRows(line.arrivals, spec.closeAt) };
  });
  integer(spec.lines.reduce((sum, line) => sum + arrivalTotal(line.arrivals), 0), 'total arrivals');
  return spec;
}

// Share `total` whole units by weight (largest remainder, earlier entries first on a tie). While
// there are enough units, no entry with a weight is left without one.
export function shareUnits(total, weights) {
  const all = weights.reduce((a, b) => a + b, 0), use = all ? weights : weights.map(() => 1), sum = all || weights.length;
  const out = use.map((w) => Math.floor(total * w / sum));
  const order = use.map((w, i) => ({ i, rest: total * w % sum })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let left = total - out.reduce((a, b) => a + b, 0), n = 0; left > 0; left--, n++) out[order[n].i]++;
  if (total >= use.filter((w) => w > 0).length) {
    for (const i of use.keys()) if (use[i] > 0 && !out[i]) { out[out.indexOf(Math.max(...out))]--; out[i]++; }
  }
  return out;
}

const emptyTotals = (prepaid, price) => ({ arrived: 0, admitted: 0, abandoned: 0, barServed: 0, barLost: 0,
  prepaidCash: prepaid * price, walkupCash: 0, refunds: 0, barCash: 0, cancelledWalkups: 0 });
const prepaidTotal = (rows) => rows.reduce((sum, row) => sum + row.prepaid, 0);
// A version 1 run is its own single line.
const linesOf = (s) => s.lines || [s];

// Every money or guest count is booked on its line and, for version 2, on the show total too.
function add(s, line, key, n) {
  line.totals[key] += n;
  if (line !== s) s.totals[key] += n;
}

function event(s, cause, entity, result, tags = null) {
  const action = cause === 'patience' || cause === 'closed' ? 'expire' : cause;
  s.events.push({ action, id: `${s.spec.id}:${s.events.length + 1}`, minute: s.minute, cause, entity, ...tags, result });
}
const stageTag = (s, line) => (s.lines?.length > 1 ? { stage: line.id } : null);
const workerTag = (s, worker) => (s.workers?.length > 1 ? { worker } : null);

export function createServices(raw, version = 1) {
  const spec = specification(raw, version);
  const prepaid = version === 2 ? spec.lines.reduce((sum, line) => sum + prepaidTotal(line.arrivals), 0) : prepaidTotal(spec.arrivals);
  const head = { version, spec, minute: 0, commands: [] };
  let s;
  if (version === 2) {
    // The crew starts behind the bars, shared between stages by expected crowd.
    const posts = shareUnits(spec.crew, spec.lines.map((line) => arrivalTotal(line.arrivals)));
    s = { ...head, response: null,
      workers: posts.flatMap((n, i) => Array.from({ length: n }, () => ({ line: spec.lines[i].id, station: 'bar', destination: null, arrivesAt: null }))),
      lines: spec.lines.map((line) => ({ id: line.id, schedule: copy(line.arrivals), gate: [], bar: [], totals: emptyTotals(prepaidTotal(line.arrivals), spec.ticketPrice) })),
      totals: emptyTotals(prepaid, spec.ticketPrice), events: [] };
  } else {
    s = { ...head, schedule: copy(spec.arrivals), response: null,
      worker: { station: 'bar', destination: null, arrivesAt: null },
      gate: [], bar: [], totals: emptyTotals(prepaid, spec.ticketPrice), events: [] };
  }
  if (prepaid) event(s, 'presale', 'tickets', { count: prepaid, cash: s.totals.prepaidCash });
  return s;
}

// The worker an unnamed order sends: the first settled worker at the best staffed other post.
function nextWorker(s, line, station) {
  const posts = new Map();
  s.workers.forEach((w, i) => {
    if (w.destination || (w.line === line && w.station === station)) return;
    const key = `${w.line}:${w.station}`;
    posts.set(key, [...(posts.get(key) || []), i]);
  });
  return [...posts.values()].reduce((best, post) => (post.length > (best?.length || 0) ? post : best), null)?.[0] ?? null;
}

// Commands occur between minute steps. Rejected commands preserve the input. Version 2 names a
// worker and a line; both may be left out, and the choice made is what the command records.
export function assignServiceWorker(state, station, options = {}) {
  if (station !== 'bar' && station !== 'gate') return { state, error: 'Choose bar or gate' };
  if (state.minute >= state.spec.closeAt) return { state, error: 'Services are closed' };
  if (state.version === 2) return assignWorker(state, station, options);
  if (state.worker.destination) return { state, error: 'Worker is in transit' };
  if (state.worker.station === station) return { state, error: 'Worker is already assigned there' };
  const s = copy(state);
  s.commands.push({ minute: s.minute, station });
  s.worker = { station: null, destination: station, arrivesAt: s.minute + s.spec.travelMinutes };
  event(s, 'transfer-start', 'worker', { destination: station, arrivesAt: s.worker.arrivesAt });
  return { state: s, error: null };
}

function assignWorker(state, station, { line = state.spec.lines[0].id, worker = null }) {
  if (!state.spec.lines.some((l) => l.id === line)) return { state, error: 'Choose a stage in this show' };
  if (worker !== null && (!Number.isSafeInteger(worker) || worker < 0 || worker >= state.workers.length)) return { state, error: 'Choose a worker on this crew' };
  const index = worker ?? nextWorker(state, line, station);
  if (index === null) return { state, error: state.workers.every((w) => w.destination) ? 'Every worker is in transit' : 'Every free worker is already assigned there' };
  const current = state.workers[index];
  if (current.destination) return { state, error: 'Worker is in transit' };
  if (current.station === station && current.line === line) return { state, error: 'Worker is already assigned there' };
  const s = copy(state), arrivesAt = s.minute + s.spec.travelMinutes;
  s.commands.push({ minute: s.minute, worker: index, line, station });
  s.workers[index] = { line, station: null, destination: station, arrivesAt, from: current.station };
  event(s, 'transfer-start', 'worker', { destination: station, arrivesAt }, { ...stageTag(s, { id: line }), ...workerTag(s, index) });
  return { state: s, error: null };
}

// Incident changes apply prospectively; admitted guests and existing queues survive.
export function applyServiceResponse(state, raw) {
  if (state.response) return { state, error: 'The service response is already recorded' };
  if (!raw || typeof raw.id !== 'string' || !/^[a-zA-Z0-9_:-]{1,96}$/.test(raw.id)) {
    return { state, error: 'Invalid service response' };
  }
  let response;
  try {
    response = { id: raw.id,
      walkupPercent: integer(raw.walkupPercent ?? 100, 'walk-up percent', 0, 100),
      gatePercent: integer(raw.gatePercent ?? 100, 'gate percent', 0, 100) };
  } catch { return { state, error: 'Invalid service response rates' }; }
  const s = copy(state);
  s.response = response;
  s.commands.push({ kind: 'response', minute: s.minute, response });
  // Cumulative rounding preserves the percentage of total remaining demand.
  let cancelled = 0;
  for (const line of linesOf(s)) {
    let before = 0, after = 0;
    for (const row of line.schedule) {
      if (row.minute <= s.minute) continue;
      before += row.walkup;
      const next = Math.floor(before * response.walkupPercent / 100);
      row.walkup = next - after;
      after = next;
    }
    add(s, line, 'cancelledWalkups', before - after);
    cancelled += before - after;
  }
  event(s, 'incident-response', 'services', { ...response, cancelledWalkups: cancelled });
  return { state: s, error: null };
}

function serviceRate(s, line, station) {
  const each = station === 'gate' ? s.spec.gateWorkerRate : s.spec.workerRate;
  const staff = s.version === 2 ? s.workers.filter((w) => w.station === station && w.line === line.id).length : Number(s.worker.station === station);
  const base = s.version === 2 ? s.spec.lines.find((l) => l.id === line.id) : s.spec;
  const rate = base[`${station}Rate`] + staff * each;
  return station === 'gate' && s.response ? Math.floor(rate * s.response.gatePercent / 100) : rate;
}

function expire(s, line, station, closing = false) {
  const queue = line[station], patience = station === 'gate' ? s.spec.gatePatience : s.spec.barPatience;
  while (queue.length && (closing || s.minute - queue[0].at >= patience)) {
    const cohort = queue.shift(), cause = closing ? 'closed' : 'patience';
    if (station === 'gate') {
      const refund = cohort.kind === 'prepaid' ? cohort.count * s.spec.ticketPrice : 0;
      add(s, line, 'abandoned', cohort.count);
      add(s, line, 'refunds', refund);
      event(s, cause, station, { kind: cohort.kind, count: cohort.count, refund }, stageTag(s, line));
    } else {
      add(s, line, 'barLost', cohort.count);
      event(s, cause, station, { count: cohort.count }, stageTag(s, line));
    }
  }
}

function serve(s, line, station) {
  const queue = line[station];
  let capacity = serviceRate(s, line, station);
  while (capacity > 0 && queue.length) {
    const cohort = queue[0];
    const served = Math.min(capacity, cohort.count);
    capacity -= served;
    cohort.count -= served;
    if (station === 'gate') {
      const cash = cohort.kind === 'walkup' ? served * s.spec.ticketPrice : 0;
      add(s, line, 'admitted', served);
      add(s, line, 'walkupCash', cash);
      line.bar.push({ at: s.minute, count: served });
      event(s, 'admission', station, { kind: cohort.kind, count: served, cash }, stageTag(s, line));
    } else {
      const cash = served * s.spec.barNet;
      add(s, line, 'barServed', served);
      add(s, line, 'barCash', cash);
      event(s, 'service', station, { count: served, cash }, stageTag(s, line));
    }
    if (!cohort.count) queue.shift();
  }
}

function arriveWorkers(s) {
  if (s.version !== 2) {
    if (!s.worker.destination || s.worker.arrivesAt !== s.minute) return;
    s.worker = { station: s.worker.destination, destination: null, arrivesAt: null };
    event(s, 'transfer-complete', 'worker', { station: s.worker.station });
    return;
  }
  s.workers.forEach((w, i) => {
    if (!w.destination || w.arrivesAt !== s.minute) return;
    s.workers[i] = { line: w.line, station: w.destination, destination: null, arrivesAt: null };
    event(s, 'transfer-complete', 'worker', { station: w.destination }, { ...stageTag(s, { id: w.line }), ...workerTag(s, i) });
  });
}

export function advanceServices(state, targetMinute) {
  integer(targetMinute, 'target minute', state.minute, state.spec.closeAt);
  const s = copy(state);
  while (s.minute < targetMinute) {
    s.minute++;
    arriveWorkers(s);
    for (const line of linesOf(s)) {
      for (const kind of ['prepaid', 'walkup']) {
        for (const row of line.schedule) {
          if (row.minute !== s.minute || !row[kind]) continue;
          line.gate.push({ at: s.minute, kind, count: row[kind] });
          add(s, line, 'arrived', row[kind]);
          event(s, 'arrival', 'gate', { kind, count: row[kind] }, stageTag(s, line));
        }
      }
      expire(s, line, 'gate');
      expire(s, line, 'bar');
      serve(s, line, 'gate');
      serve(s, line, 'bar');
      if (s.minute === s.spec.closeAt) {
        expire(s, line, 'gate', true);
        expire(s, line, 'bar', true);
      }
    }
  }
  return s;
}

function queueSummary(s, line, station) {
  const rate = serviceRate(s, line, station), waiting = count(line[station]);
  return { waiting, oldestWait: waiting ? s.minute - line[station][0].at : 0,
    rate, estimatedMinutes: rate ? Math.ceil(waiting / rate) : (waiting ? null : 0) };
}
// A show-wide queue is the sum of its stages; its waits are the worst stage's.
function combined(queues) {
  if (queues.length === 1) return queues[0];
  return { waiting: queues.reduce((n, q) => n + q.waiting, 0), oldestWait: Math.max(...queues.map((q) => q.oldestWait)),
    rate: queues.reduce((n, q) => n + q.rate, 0),
    estimatedMinutes: queues.some((q) => q.estimatedMinutes === null) ? null : Math.max(...queues.map((q) => q.estimatedMinutes)) };
}

export function serviceSummary(s) {
  const lines = linesOf(s), queues = lines.map((line) => ({ gate: queueSummary(s, line, 'gate'), bar: queueSummary(s, line, 'bar') }));
  const station = ({ line, from, ...w }) => w;
  // `worker` is the lone worker (or a version 1 team); version 2 always lists `workers`.
  const crew = s.version === 2
    ? { ...(s.workers.length === 1 ? { worker: station(s.workers[0]) } : {}), workers: s.workers.map((w, id) => ({ id, ...w })) }
    : { worker: copy(s.worker) };
  return { minute: s.minute, closed: s.minute === s.spec.closeAt, ...crew,
    gate: combined(queues.map((q) => q.gate)), bar: combined(queues.map((q) => q.bar)),
    ...(lines.length > 1 ? { lines: lines.map((line, i) => ({ id: line.id, ...queues[i], ...line.totals })) } : {}), ...s.totals,
    ticketCash: s.totals.prepaidCash + s.totals.walkupCash - s.totals.refunds,
    cash: s.totals.prepaidCash + s.totals.walkupCash - s.totals.refunds + s.totals.barCash };
}

export function saveServices(s) {
  return copy({ version: s.version, spec: s.spec, minute: s.minute, commands: s.commands });
}

// Rebuild derived state rather than trusting balances or queue contents in a save.
export function loadServices(raw) {
  if (!raw || (raw.version !== 1 && raw.version !== 2) || !Array.isArray(raw.commands)) throw new TypeError('Invalid service checkpoint');
  let s = createServices(raw.spec, raw.version);
  // A worker needs at least a minute per trip, so a longer log cannot be a real show.
  if (raw.commands.length > (raw.version === 2 ? s.spec.closeAt * s.spec.crew + 1 : 240)) throw new TypeError('Invalid service checkpoint');
  const minute = integer(raw.minute, 'checkpoint minute', 0, s.spec.closeAt);
  for (const command of raw.commands) {
    if (!command || typeof command !== 'object') throw new TypeError('Invalid worker command');
    integer(command.minute, 'command minute', s.minute, minute);
    s = advanceServices(s, command.minute);
    const result = command.kind === 'response' ? applyServiceResponse(s, command.response)
      : command.kind === undefined || command.kind === 'worker' ? replayWorker(s, command)
        : { error: 'Unknown command kind' };
    if (result.error) throw new TypeError(`Invalid worker command: ${result.error}`);
    s = result.state;
  }
  return advanceServices(s, minute);
}

function replayWorker(s, command) {
  if (s.version === 2 && (!Number.isSafeInteger(command.worker) || typeof command.line !== 'string')) return { error: 'Missing worker or stage' };
  return assignServiceWorker(s, command.station, { worker: command.worker, line: command.line });
}
