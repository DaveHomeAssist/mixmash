// Festival day lineup draft (B1, 0.7.0, CT-DEC-49). Pure: no DOM, no RNG, no state mutation.
//
// A lineup booking is `booking.festival` version 2: `{ version: 2, slots: [{ stage, start,
// artistId, terms }], sponsorPrice? }`. Each stage's last slot is its closer: the booked main act
// on the main stage and the booked side act on the side stage, both on their existing contracts.
// The earlier slots hold day acts from FEST_UNDERCARD on a flat fee, or stay empty (house DJs, no
// fee, no draw, no penalty). Version 1 bills never reach this module and load unchanged.
//
// Effects (lineupEffects) feed the engine's existing Festival model, never replace it:
//  - fees: one shared site cost, paid at opening, allocated across stages by attendance;
//  - draw: extra day demand added to the main act's demand (price, ads and capacity still apply);
//  - satisfaction: genre fit bonus, clash and missing-rider penalties on the shared score.
import { FEST_DAY, FEST_LINEUP, FEST_SCENES, FEST_ARTIST_SCENES, FEST_UNDERCARD, ARTISTS } from './data.mjs';

export const LINEUP_STAGES = Object.freeze(['main', 'second']);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const whole = (v, max = 1e9) => Number.isSafeInteger(v) && v >= 0 && v <= max;

// lineupSlots(venue) → [{ stage, start, end, closer }] in stage then time order; [] outside Split Acre.
export function lineupSlots(venue) {
  if (venue?.id !== 'festival') return [];
  const out = [];
  for (const stage of LINEUP_STAGES) {
    const spec = FEST_LINEUP[stage], last = spec.starts.length - 1;
    spec.starts.forEach((start, i) => out.push({ stage, start, end: i === last ? (spec.closerEnd ?? FEST_DAY.close) : start + spec.length, closer: i === last }));
  }
  return out;
}
const slotKey = (stage, start) => `${stage}@${start}`;
const SLOTS = new Map(lineupSlots({ id: 'festival' }).map(s => [slotKey(s.stage, s.start), s]));
export const closerSlot = stage => lineupSlots({ id: 'festival' }).find(s => s.stage === stage && s.closer);

export const sceneOf = artistId => FEST_UNDERCARD[artistId]?.scene ?? FEST_ARTIST_SCENES[artistId] ?? null;
export const actName = artistId => FEST_UNDERCARD[artistId]?.name ?? ARTISTS[artistId]?.name ?? artistId;

// "12:30" for a minute of the day.
export function dayClock(minute) {
  const m = Math.round(minute);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// Validate a saved or drafted version 2 policy against the booked bill. `bill` is
// { artistId, secondId, deal, mainAsk, secondAsk, sponsorPrice? }. Throws TypeError when invalid.
// Saved fees are paid terms and stay authoritative (no re-pricing from current data).
export function lineupTerms(raw, bill) {
  if (!isObj(raw) || raw.version !== 2 || !Array.isArray(raw.slots) || raw.slots.length > SLOTS.size) throw new TypeError('Invalid Festival lineup');
  if (!isObj(bill) || typeof bill.artistId !== 'string' || typeof bill.secondId !== 'string' || bill.artistId === bill.secondId) throw new TypeError('Invalid Festival lineup bill');
  const seen = new Set(), acts = new Set(), slots = [];
  for (const slot of raw.slots) {
    if (!isObj(slot) || !LINEUP_STAGES.includes(slot.stage) || !SLOTS.has(slotKey(slot.stage, slot.start))) throw new TypeError('Invalid Festival lineup slot');
    const key = slotKey(slot.stage, slot.start), spec = SLOTS.get(key);
    if (seen.has(key)) throw new TypeError('Duplicate Festival lineup slot');
    seen.add(key);
    if (spec.closer) {
      const expected = slot.stage === 'main' ? bill.artistId : bill.secondId, ask = slot.stage === 'main' ? bill.mainAsk : bill.secondAsk;
      if (slot.artistId !== expected || !isObj(slot.terms) || !whole(slot.terms.ask) || (ask !== undefined && slot.terms.ask !== ask)) throw new TypeError('Festival closers must be the booked acts');
      slots.push({ stage: slot.stage, start: slot.start, artistId: slot.artistId, terms: { ask: slot.terms.ask } });
    } else {
      if (!own(FEST_UNDERCARD, slot.artistId) || acts.has(slot.artistId)) throw new TypeError('Invalid Festival day act');
      if (!isObj(slot.terms) || !whole(slot.terms.fee, 1e7)) throw new TypeError('Invalid Festival day fee');
      acts.add(slot.artistId);
      slots.push({ stage: slot.stage, start: slot.start, artistId: slot.artistId, terms: { fee: slot.terms.fee } });
    }
  }
  for (const stage of LINEUP_STAGES) if (!seen.has(slotKey(stage, closerSlot(stage).start))) throw new TypeError('Festival lineup needs both closers');
  slots.sort((a, b) => LINEUP_STAGES.indexOf(a.stage) - LINEUP_STAGES.indexOf(b.stage) || a.start - b.start);
  const out = { version: 2, slots };
  if (raw.sponsorPrice !== undefined) {
    if (bill.deal !== 'sponsor' || raw.sponsorPrice !== bill.sponsorPrice) throw new TypeError('Invalid sponsor condition');
    out.sponsorPrice = raw.sponsorPrice;
  } else if (bill.deal === 'sponsor') throw new TypeError('Invalid sponsor ticket price');
  return out;
}

// The closers-only lineup a new version 2 booking starts with.
export function openingLineup(bill) {
  return lineupTerms({ version: 2, slots: [
    { stage: 'main', start: closerSlot('main').start, artistId: bill.artistId, terms: { ask: bill.mainAsk } },
    { stage: 'second', start: closerSlot('second').start, artistId: bill.secondId, terms: { ask: bill.secondAsk } },
  ], ...(bill.deal === 'sponsor' ? { sponsorPrice: bill.sponsorPrice } : {}) }, bill);
}

// draftLineup(state, picks): the player's draft. `picks` is [{ stage, start, artistId|null }] for
// day slots only (closers are fixed); null or a missing slot leaves it empty. Day fees come from
// current data. Returns the validated version 2 policy; throws TypeError on any invalid pick.
export function draftLineup(state, picks) {
  const policy = state?.booking?.festival;
  if (state?.venue?.id !== 'festival' || policy?.version !== 2) throw new TypeError('Lineup drafting needs a Festival lineup booking');
  if (!Array.isArray(picks)) throw new TypeError('Invalid Festival lineup draft');
  const closers = policy.slots.filter(s => SLOTS.get(slotKey(s.stage, s.start))?.closer);
  const day = [];
  for (const pick of picks) {
    if (!isObj(pick)) throw new TypeError('Invalid Festival lineup draft');
    const spec = SLOTS.get(slotKey(pick.stage, pick.start));
    if (!spec || spec.closer) throw new TypeError('Choose an open day slot');
    if (pick.artistId === null || pick.artistId === undefined) continue;
    if (!own(FEST_UNDERCARD, pick.artistId)) throw new TypeError('Choose a Festival day act');
    day.push({ stage: pick.stage, start: pick.start, artistId: pick.artistId, terms: { fee: FEST_UNDERCARD[pick.artistId].fee } });
  }
  return lineupTerms({ version: 2, slots: [...closers, ...day], ...(policy.sponsorPrice !== undefined ? { sponsorPrice: policy.sponsorPrice } : {}) }, billFor(state));
}

export function billFor(state) {
  const b = state.booking;
  return { artistId: b.artistId, secondId: b.secondId, deal: b.deal, mainAsk: b.terms?.ask, secondAsk: b.secondTerms?.ask,
    ...(b.deal === 'sponsor' ? { sponsorPrice: ARTISTS[b.artistId]?.fairPrice } : {}) };
}

// The lineup as timed sets: [{ stage, start, end, artistId, name, scene, closer, fee }].
export function lineupSets(lineup) {
  return (lineup?.slots || []).map(s => {
    const spec = SLOTS.get(slotKey(s.stage, s.start));
    return { stage: s.stage, start: s.start, end: spec.end, artistId: s.artistId, name: actName(s.artistId), scene: sceneOf(s.artistId),
      closer: spec.closer, fee: spec.closer ? 0 : s.terms.fee };
  });
}

// clashPenalty(lineup) → { clashes: [{ a, b, scene }], points, acts: Set of clashing artist ids }.
// A clash is two sets on different stages that overlap in time and share a scene: the scene's fans
// have to pick one, so both acts lose part of their day draw and the crowd loses satisfaction.
export function clashPenalty(lineup) {
  const sets = lineupSets(lineup), clashes = [], acts = new Set();
  for (const a of sets.filter(s => s.stage === 'main')) for (const b of sets.filter(s => s.stage === 'second')) {
    if (a.scene && a.scene === b.scene && a.start < b.end && b.start < a.end) {
      clashes.push({ a: a.artistId, b: b.artistId, scene: a.scene, start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) });
      acts.add(a.artistId); acts.add(b.artistId);
    }
  }
  return { clashes, points: clashes.length * FEST_LINEUP.clashPoints, acts };
}

// genreFit(lineup) → { scenes: [ids], extraScenes, warmups: [artistId], points, score }.
// Variety beyond the closers' scenes and a matching warm-up before each closer add satisfaction.
// score is 0 to 100 for display (share of the available fit points).
export function genreFit(lineup) {
  const sets = lineupSets(lineup), closers = sets.filter(s => s.closer);
  const closerScenes = new Set(closers.map(s => s.scene).filter(Boolean));
  const scenes = [...new Set(sets.map(s => s.scene).filter(Boolean))];
  const extraScenes = scenes.filter(s => !closerScenes.has(s)).length;
  const warmups = [];
  for (const closer of closers) {
    const before = sets.filter(s => s.stage === closer.stage && !s.closer).sort((a, b) => b.start - a.start)[0];
    const lastDay = FEST_LINEUP[closer.stage].starts.at(-2);
    if (before && before.start === lastDay && before.scene === closer.scene) warmups.push(before.artistId);
  }
  const sceneBonus = Math.min(FEST_LINEUP.sceneBonusMax, extraScenes), warmBonus = Math.min(FEST_LINEUP.warmupBonusMax, warmups.length);
  const max = FEST_LINEUP.sceneBonusMax + FEST_LINEUP.warmupBonusMax;
  return { scenes, extraScenes, warmups, points: sceneBonus + warmBonus, score: Math.round((sceneBonus + warmBonus) / max * 100) };
}

// lineupDraws(lineup, site) → each day act's set with the draw it really brings: an unmet rider
// request or a clash costs it part of its crowd.
export function lineupDraws(lineup, site = {}, clash = clashPenalty(lineup)) {
  const placed = { 'vip-deck': (site.vipDecks || 0) > 0, 'bus-compound': (site.busCompounds || 0) > 0 };
  return lineupSets(lineup).filter(s => !s.closer).map(s => {
    const act = FEST_UNDERCARD[s.artistId], unmet = !!act.request && !placed[act.request];
    const share = (unmet ? 1 - FEST_LINEUP.unmetRequestDrawShare : 1) * (clash.acts.has(s.artistId) ? 1 - FEST_LINEUP.clashDrawShare : 1);
    return { ...s, draw: act.draw * share, unmet };
  });
}

// lineupEffects(lineup, site) → the numbers the engine applies. `site` is { vipDecks, busCompounds }
// from evaluateVenue: a day act's rider request is met when that support object is placed.
export function lineupEffects(lineup, site = {}) {
  const clash = clashPenalty(lineup), fit = genreFit(lineup), sets = lineupDraws(lineup, site, clash);
  const fees = sets.reduce((sum, s) => sum + s.fee, 0), draw = sets.reduce((sum, s) => sum + s.draw, 0);
  const unmet = sets.filter(s => s.unmet).map(s => s.artistId);
  const satisfaction = fit.points - clash.points - unmet.length * FEST_LINEUP.unmetRequestPoints;
  return { fees, draw: Math.round(draw), satisfaction, filled: sets.length, open: SLOTS.size - 2 - sets.length,
    clashes: clash.clashes, unmet, fit };
}

// A rider-aware draft that adds no clash for the open day slots within `budget` (greedy: biggest draw per
// fee first, skipping picks that would clash or repeat). Used by the board's Suggest button.
export function suggestLineup(state, { budget = Infinity, site = {} } = {}) {
  const policy = state?.booking?.festival;
  if (state?.venue?.id !== 'festival' || policy?.version !== 2) return [];
  const placed = { 'vip-deck': (site.vipDecks || 0) > 0, 'bus-compound': (site.busCompounds || 0) > 0 };
  const closers = policy.slots.filter(s => SLOTS.get(slotKey(s.stage, s.start))?.closer);
  const open = lineupSlots(state.venue).filter(s => !s.closer).sort((a, b) => b.start - a.start);
  const acts = Object.keys(FEST_UNDERCARD).filter(id => !FEST_UNDERCARD[id].request || placed[FEST_UNDERCARD[id].request])
    .sort((a, b) => FEST_UNDERCARD[b].draw / FEST_UNDERCARD[b].fee - FEST_UNDERCARD[a].draw / FEST_UNDERCARD[a].fee || a.localeCompare(b));
  let slots = [...closers], spent = 0;
  const used = new Set();
  for (const slot of open) {
    // Prefer a warm-up that matches the closer, then any act that adds no clash.
    const closer = closers.find(c => c.stage === slot.stage);
    const warm = FEST_LINEUP[slot.stage].starts.at(-2) === slot.start ? sceneOf(closer.artistId) : null;
    const order = warm ? [...acts.filter(id => FEST_UNDERCARD[id].scene === warm), ...acts.filter(id => FEST_UNDERCARD[id].scene !== warm)] : acts;
    for (const id of order) {
      if (used.has(id) || spent + FEST_UNDERCARD[id].fee > budget) continue;
      const next = [...slots, { stage: slot.stage, start: slot.start, artistId: id, terms: { fee: FEST_UNDERCARD[id].fee } }];
      if (clashPenalty({ slots: next }).clashes.length > clashPenalty({ slots }).clashes.length) continue;
      slots = next; used.add(id); spent += FEST_UNDERCARD[id].fee;
      break;
    }
  }
  return slots.filter(s => !SLOTS.get(slotKey(s.stage, s.start)).closer).map(({ stage, start, artistId }) => ({ stage, start, artistId }));
}

export { FEST_SCENES };
