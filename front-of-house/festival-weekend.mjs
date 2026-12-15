// Festival weekend editions (B2, CT-DEC-50). Pure: no DOM, no RNG, no state mutation.
//
// A weekend is a Split Acre lineup booking (booking.festival version 2) held for 2 or 3 days. The
// save keeps one top-level `edition` (schema 3):
//   { version: 1, days, day, carry: { cleanliness, stock, fatigue, reputation }, log: [...] }
// `carry` is the site going into `day`; `log` has one row per signed day:
//   { day, attendance, satisfaction, net, wear: { cleanliness, stock, fatigue }, overnight, overnightCost }
// `wear` is the site after that day, before the overnight crew; `overnight` is the crew plan paid
// for the next day (null on the last or a cancelled day). Reputation is the signed venue reputation
// the weekend has earned so far; it is applied to the career once, when the weekend ends.
import { FEST_WEEKEND } from './data.mjs';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const pct = v => Number.isSafeInteger(v) && v >= 0 && v <= 100;
const whole = (v, max = 1e9) => Number.isSafeInteger(v) && v >= -max && v <= max;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const OVERNIGHT_PLANS = Object.freeze(Object.keys(FEST_WEEKEND.overnight));

export function startCarry() {
  return { ...FEST_WEEKEND.start, reputation: 0 };
}
export function createEdition(days) {
  if (!FEST_WEEKEND.days.includes(days)) throw new TypeError('A weekend is 2 or 3 days');
  return { version: 1, days, day: 1, carry: startCarry(), log: [] };
}

function carryTerms(raw) {
  if (!isObj(raw) || !pct(raw.cleanliness) || !pct(raw.stock) || !pct(raw.fatigue) || !whole(raw.reputation, 100)) throw new TypeError('Invalid weekend carry-over');
  return { cleanliness: raw.cleanliness, stock: raw.stock, fatigue: raw.fatigue, reputation: raw.reputation };
}
function wearTerms(raw) {
  if (!isObj(raw) || !pct(raw.cleanliness) || !pct(raw.stock) || !pct(raw.fatigue)) throw new TypeError('Invalid weekend wear');
  return { cleanliness: raw.cleanliness, stock: raw.stock, fatigue: raw.fatigue };
}

// Validate a saved edition. Throws TypeError when it is not a readable weekend.
export function editionTerms(raw) {
  if (!isObj(raw) || raw.version !== 1 || !FEST_WEEKEND.days.includes(raw.days)) throw new TypeError('Invalid weekend edition');
  if (!Number.isSafeInteger(raw.day) || raw.day < 1 || raw.day > raw.days) throw new TypeError('Invalid weekend day');
  if (!Array.isArray(raw.log) || raw.log.length > raw.day) throw new TypeError('Invalid weekend log');
  if (raw.recovered !== undefined && raw.recovered !== true) throw new TypeError('Invalid weekend recovery marker');
  // A recovered edition (restarted carry-over) may miss the rows from before the recovery.
  const recovered = raw.recovered === true, first = recovered ? (raw.log[0]?.day ?? 1) : 1;
  const log = raw.log.map((row, i) => {
    if (!isObj(row) || row.day !== first + i || row.day > raw.day || !whole(row.attendance) || row.attendance < 0 || !pct(row.satisfaction) || !whole(row.net)) throw new TypeError('Invalid weekend day row');
    const last = i === raw.log.length - 1;
    const overnight = row.overnight ?? null;
    if (overnight !== null && (!OVERNIGHT_PLANS.includes(overnight) || row.day >= raw.days)) throw new TypeError('Invalid overnight plan');
    if (!last && overnight === null) throw new TypeError('A played day before another needs its overnight plan');
    if (!whole(row.overnightCost ?? 0) || (row.overnightCost ?? 0) < 0 || (overnight === null && (row.overnightCost ?? 0) !== 0)) throw new TypeError('Invalid overnight cost');
    return { day: row.day, attendance: row.attendance, satisfaction: row.satisfaction, net: row.net, wear: wearTerms(row.wear), overnight, overnightCost: row.overnightCost ?? 0 };
  });
  // Every day before the current one is signed; the current one may be signed (settled or done).
  if (!recovered && log.length < raw.day - 1) throw new TypeError('Missing weekend day rows');
  return { version: 1, days: raw.days, day: raw.day, carry: carryTerms(raw.carry), log, ...(recovered ? { recovered } : {}) };
}

// What the carry-over does to the current day. One-day bookings never call this.
export function carryEffects(carry) {
  const c = carryTerms(carry), W = FEST_WEEKEND;
  const cleanliness = Math.round(W.cleanlinessPoints * (100 - c.cleanliness) / 100);
  const fatigue = Math.round(W.fatiguePoints * c.fatigue / 100);
  return {
    satisfaction: -(cleanliness + fatigue),
    points: { cleanliness, fatigue },
    drawMult: Math.round((1 - W.fatigueDrawShare * c.fatigue / 100) * 1000) / 1000,
    barMult: Math.round((W.emptyStockBar + (1 - W.emptyStockBar) * c.stock / 100) * 1000) / 1000,
  };
}

// The site after a day: share is attendance / capacity (0 to 1).
export function dayWear(carry, share) {
  const c = carryTerms(carry), W = FEST_WEEKEND.wear, s = clamp(Number.isFinite(share) ? share : 0, 0, 1);
  return {
    cleanliness: clamp(c.cleanliness - Math.round(W.cleanliness * s), 0, 100),
    stock: clamp(c.stock - Math.round(W.stock * s), 0, 100),
    fatigue: clamp(c.fatigue + W.fatigueBase + Math.round(W.fatigueCrowd * s), 0, 100),
  };
}

// The site next morning after an overnight crew plan.
export function overnightCarry(wear, plan, reputation) {
  if (!OVERNIGHT_PLANS.includes(plan)) throw new TypeError('Choose an overnight crew plan');
  const w = wearTerms(wear), p = FEST_WEEKEND.overnight[plan];
  return {
    cleanliness: clamp(w.cleanliness + p.clean, 0, 100),
    stock: clamp(w.stock + p.restock, 0, 100),
    fatigue: clamp(w.fatigue - p.rest, 0, 100),
    reputation: clamp(Math.round(reputation), -100, 100),
  };
}

// Weekend totals from the signed day rows.
export function weekendTotals(edition, cancellation = 0) {
  const e = editionTerms(edition), sum = key => e.log.reduce((t, row) => t + row[key], 0);
  const played = e.log.length, overnight = sum('overnightCost');
  return {
    days: e.days, played, attendance: sum('attendance'), net: sum('net'), overnight, cancellation,
    total: sum('net') - overnight - cancellation,
    satisfaction: played ? Math.round(sum('satisfaction') / played) : null,
    log: e.log,
  };
}
