// B2 (CT-DEC-50): Festival weekend editions on save schema 3. Pure carry-over rules plus engine
// integration: 2 and 3 day weekends, overnight crews, per-day and weekend settlement, reload at
// every day boundary, cancellation mid-weekend, migration 1 → 3 and the frozen save-v3 fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as E from './engine.mjs';
import * as D from './data.mjs';
import * as W from './festival-weekend.mjs';
import * as Journal from './career-ledger.mjs';

const act = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); if (r.state.cashJournal) assert.equal(E.careerLedgerFor(r.state).balance, r.state.cash); return r.state; };
function refuse(s, a, re) { const before = structuredClone(s), r = E.applyAction(s, a); assert.match(r.error, re); assert.deepEqual(r.state, before); }
const reload = s => E.normalizeState(JSON.parse(JSON.stringify(s)), 1);
const FULL = [...D.FEST_STARTER, ...D.FESTIVAL_SUPPORT_LAYOUT];
const DRAFT = [{ stage: 'main', start: 750, artistId: 'quiet-tarmac' }, { stage: 'second', start: 780, artistId: 'fennel-district' }, { stage: 'main', start: 960, artistId: 'parlour-weather' }];
const deal = (s, nights, extra = {}) => ({ type: 'chooseDeal', deal: 'guarantee', artistId: E.offersFor(s)[0], secondId: 'hollow-census', nights,
  stagePolicy: 1, festivalPolicy: 2, roomPolicy: 1, curfewPolicy: 1, supportPolicy: 1, ...(nights > 1 ? { runPolicy: 1 } : {}), ...extra });
function promoted({ nights = 3, seed = 8, mode = 'sandbox', cash, journal = false } = {}) {
  let s = E.createGame(seed, { mode });
  if (journal) s = act(s, { type: 'enableEquipment' });
  if (mode !== 'sandbox') s.unlocks = { club: true, amphitheater: true, festival: true, complete: false };
  if (cash !== undefined) s.cash = cash;
  s = act(s, { type: 'chooseVenue', venueId: 'festival' });
  s = act(s, deal(s, nights));
  s = act(s, { type: 'setLayout', objects: FULL });
  s = act(s, { type: 'confirmBuild' });
  return act(s, { type: 'draftLineup', slots: DRAFT });
}
const open = s => act(s, { type: 'confirmPromotion' });
const finish = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses[0].id });
const sign = (s, extra = {}) => act(s, { type: 'acceptSettlement', ...extra });

test('pure carry-over: a fresh site has no effect; wear, overnight crews and totals are bounded whole numbers', () => {
  assert.deepEqual(W.startCarry(), { cleanliness: 100, stock: 100, fatigue: 0, reputation: 0 });
  assert.deepEqual(W.carryEffects(W.startCarry()), { satisfaction: -0, points: { cleanliness: 0, fatigue: 0 }, drawMult: 1, barMult: 1 });
  const worst = W.carryEffects({ cleanliness: 0, stock: 0, fatigue: 100, reputation: 0 });
  assert.equal(worst.satisfaction, -(D.FEST_WEEKEND.cleanlinessPoints + D.FEST_WEEKEND.fatiguePoints));
  assert.equal(worst.drawMult, 1 - D.FEST_WEEKEND.fatigueDrawShare); assert.equal(worst.barMult, D.FEST_WEEKEND.emptyStockBar);
  assert.deepEqual(W.dayWear(W.startCarry(), 1), { cleanliness: 40, stock: 30, fatigue: 30 });
  assert.deepEqual(W.dayWear(W.startCarry(), 0), { cleanliness: 100, stock: 100, fatigue: 10 }, 'an empty site still tires the crowd');
  assert.deepEqual(W.dayWear({ cleanliness: 10, stock: 5, fatigue: 95, reputation: 0 }, 2), { cleanliness: 0, stock: 0, fatigue: 100 }, 'clamped');
  for (const plan of W.OVERNIGHT_PLANS) {
    const next = W.overnightCarry({ cleanliness: 40, stock: 30, fatigue: 30 }, plan, 7);
    for (const k of ['cleanliness', 'stock', 'fatigue']) assert.ok(Number.isSafeInteger(next[k]) && next[k] >= 0 && next[k] <= 100);
    assert.equal(next.reputation, 7);
  }
  const costs = W.OVERNIGHT_PLANS.map(p => D.FEST_WEEKEND.overnight[p].cost);
  assert.deepEqual([...costs].sort((a, b) => a - b), costs, 'crews are listed cheapest first');
  assert.throws(() => W.overnightCarry({ cleanliness: 40, stock: 30, fatigue: 30 }, 'none', 0), /overnight/);
  assert.throws(() => W.createEdition(1), /2 or 3/); assert.throws(() => W.createEdition(4), /2 or 3/);
  for (const bad of [null, { ...W.createEdition(2), version: 2 }, { ...W.createEdition(2), day: 3 }, { ...W.createEdition(2), carry: { ...W.startCarry(), stock: 101 } },
    { ...W.createEdition(3), day: 3, log: [] }, { ...W.createEdition(2), log: [{ day: 2, attendance: 1, satisfaction: 1, net: 1, wear: W.dayWear(W.startCarry(), 0), overnight: null }] }]) {
    assert.throws(() => W.editionTerms(bad), TypeError);
  }
  const e = { ...W.createEdition(2), day: 2, log: [{ day: 1, attendance: 100, satisfaction: 60, net: 500, wear: W.dayWear(W.startCarry(), 0.5), overnight: 'full', overnightCost: 7500 }] };
  assert.deepEqual(W.weekendTotals(e, 0), { days: 2, played: 1, attendance: 100, net: 500, overnight: 7500, cancellation: 0, total: -7000, satisfaction: 60, log: W.editionTerms(e).log });
});

test('booking: Split Acre offers 1, 2 or 3 days; a weekend needs the lineup booking and held-day terms', () => {
  assert.deepEqual(D.VENUES.festival.nights, [1, 2, 3]);
  let s = act(E.createGame(8, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: 'festival' });
  refuse(s, { ...deal(s, 3), runPolicy: undefined }, /weekend needs a lineup booking and held-day terms/);
  refuse(s, { ...deal(s, 3), festivalPolicy: 1 }, /weekend needs a lineup booking/);
  const booked = act(s, deal(s, 2));
  assert.deepEqual(booked.booking.run, { version: 1, nights: 2, ask: booked.booking.terms.ask + booked.booking.secondTerms.ask }, 'held-day terms cover both closers');
  assert.equal(booked.edition, undefined, 'the edition starts at doors');
  const oneDay = act(s, deal(s, 1));
  assert.equal(oneDay.booking.run, undefined); assert.equal(oneDay.booking.nights, 1);
  const q = E.heldRunFor(booked);
  assert.equal(q.penalty, 2 * Math.round(booked.booking.run.ask / 4) - Math.round(booked.booking.run.ask / 4), 'one unplayed day before day 1 settles');
});

test('day 1 of a weekend settles exactly like the same one-day booking', () => {
  const day = finish(open(promoted({ nights: 1 }))), weekend = finish(open(promoted({ nights: 3 })));
  assert.equal(day.edition, undefined);
  assert.deepEqual(weekend.edition, W.createEdition(3));
  assert.deepEqual(E.settlementFor(weekend), E.settlementFor(day));
  assert.equal(E.upfrontFor(weekend), E.upfrontFor(day));
  assert.deepEqual(E.lineupEffectsFor(weekend).carry, W.carryEffects(W.startCarry()));
});

test('a 3-day weekend: overnight crews, carried site, held reputation, per-day and weekend settlement', () => {
  let s = open(promoted({ nights: 3 }));
  const startRep = s.reputation.venue, plans = ['skeleton', 'full'];
  let cashSpent = 0;
  for (let day = 1; day <= 3; day += 1) {
    s = finish(s);
    assert.equal(E.editionFor(s).day, day); assert.equal(s.show.night, day);
    const r = E.settlementFor(s), before = s.cash, payout = E.settlementPayout(r, s.booking.deal);
    if (day < 3) {
      const plan = plans[day - 1], preview = E.advanceDay(s, plan), opening = E.upfrontFor(s);
      assert.equal(preview.day, day + 1); assert.equal(preview.cost, D.FEST_WEEKEND.overnight[plan].cost);
      s = sign(s, { overnight: plan });
      assert.equal(s.phase, 'show'); assert.equal(s.show.night, day + 1);
      assert.equal(s.cash, before + payout - opening - preview.cost, 'signing pays the day, the crew and the next opening once');
      assert.deepEqual(s.edition.carry, preview.carry, 'advanceDay previews the carried site exactly');
      assert.equal(s.edition.log.at(-1).overnight, plan); assert.equal(s.edition.log.at(-1).overnightCost, preview.cost);
      assert.equal(s.reputation.venue, startRep, 'reputation waits for the end of the weekend');
      assert.equal(s.show.venueRep, Math.max(0, Math.min(100, startRep + s.show.repHold)), 'the next day sells on the reputation earned so far');
      assert.ok(s.show.stages && s.show.festival, 'the paid lineup and stage terms carry into the next day');
      cashSpent += preview.cost;
    } else {
      refuse(s, { type: 'acceptSettlement', overnight: 'standard' }, /overnight crew plan/);
      const hold = s.show.repHold + r.repDelta;
      s = sign(s);
      assert.equal(s.reputation.venue, Math.max(0, Math.min(100, startRep + hold)), "the whole weekend's reputation applies once");
      assert.equal(s.phase, 'done');
      assert.equal(s.edition.log.at(-1).overnight, null);
    }
  }
  // Day 2 ran on a skeleton crew: a worn site costs crowd score against a fresh site with the same seed.
  const t = E.weekendSettlement(s);
  assert.equal(t.played, 3); assert.equal(t.overnight, cashSpent); assert.equal(t.cancelled, false);
  assert.equal(t.net, s.history.slice(-3).reduce((n, h) => n + h.net, 0));
  assert.equal(t.total, t.net - t.overnight);
  assert.deepEqual(s.history.slice(-3).map(h => [h.night, h.edition]), [[1, 3], [2, 3], [3, 3]]);
  const next = act(s, { type: 'nextShow' });
  assert.equal(next.edition, undefined); assert.equal(next.booking.run, undefined);
});

test('carried wear changes the next day: crowd score, draw and bar follow the carry effects', () => {
  let s = finish(open(promoted({ nights: 2 })));
  s = sign(s, { overnight: 'skeleton' });
  const fx = E.lineupEffectsFor(s), carry = W.carryEffects(s.edition.carry);
  assert.deepEqual(fx.carry, carry); assert.ok(carry.satisfaction < 0); assert.ok(carry.barMult < 1);
  const fresh = structuredClone(s); fresh.edition.carry = W.startCarry();
  const worn = E.settlementFor(finish(s)), clean = E.settlementFor(finish(fresh));
  assert.ok(worn.satisfaction < clean.satisfaction, `${worn.satisfaction} < ${clean.satisfaction}`);
  assert.ok(worn.bar < clean.bar, `${worn.bar} < ${clean.bar}`);
});

test('reload at every day boundary keeps the weekend, its receipts and its cash', () => {
  let s = promoted({ nights: 3 });
  const check = (label) => { const back = reload(s); assert.deepEqual(back, s, label); assert.deepEqual(E.settlementFor(back), E.settlementFor(s), label); assert.deepEqual(E.weekendSettlement(back), E.weekendSettlement(s), label); };
  check('promote');
  s = open(s); check('day 1 doors');
  for (let day = 1; day <= 3; day += 1) {
    s = finish(s); check(`day ${day} settle`);
    s = sign(s, day < 3 ? { overnight: 'standard' } : {}); check(day < 3 ? `day ${day + 1} doors` : 'weekend done');
  }
  assert.equal(E.weekendSettlement(reload(s)).played, 3);
});

test('cancel mid-weekend: pay the unplayed days once, keep the played days, no crew or opening', () => {
  let s = finish(open(promoted({ nights: 3, journal: true })));
  refuse(s, { type: 'acceptSettlement', cancelRemaining: true, overnight: 'full' }, /overnight crew plan/);
  const r = E.settlementFor(s), q = E.heldRunFor(s), before = s.cash;
  assert.equal(q.remaining, 2); assert.equal(q.penalty, 2 * Math.round(s.booking.run.ask / 4));
  s = sign(s, { cancelRemaining: true });
  assert.equal(s.phase, 'done'); assert.equal(s.show.cancelled, true);
  assert.equal(s.cash, before + E.settlementPayout(r, s.booking.deal) - q.penalty);
  const t = E.weekendSettlement(s);
  assert.deepEqual([t.played, t.unplayed, t.cancellation, t.cancelled], [1, 2, q.penalty, true]);
  assert.equal(t.total, r.net - q.penalty);
  assert.equal(s.history.at(-1).runCancellation.completed, 1);
  const journal = E.careerLedgerFor(s);
  assert.equal(journal.entries.at(-1).category, 'cancellation'); assert.equal(journal.entries.at(-1).cashDelta, -q.penalty);
  const back = reload(s);
  assert.deepEqual(back, s); assert.equal(E.weekendSettlement(back).cancelled, true);
});

test('a career that cannot fund the next day and crew is refused, and can cancel or pick a cheaper crew', () => {
  let s = finish(open(promoted({ nights: 2, mode: 'career', cash: 900000 })));
  const signing = s.cash + E.settlementPayout(E.settlementFor(s), s.booking.deal), opening = E.upfrontFor(s);
  s.cash -= signing - opening - D.FEST_WEEKEND.overnight.standard.cost + 1;
  s.cashJournal = Journal.saveCareerLedger(Journal.createCareerLedger(s.cash));
  refuse(s, { type: 'acceptSettlement', overnight: 'standard' }, /Day 2 needs .* overnight crew/);
  refuse(s, { type: 'acceptSettlement', overnight: 'full' }, /cheaper crew or cancel/);
  const cheap = sign(s, { overnight: 'skeleton' });
  assert.equal(cheap.show.night, 2);
  refuse(s, { type: 'acceptSettlement', overnight: 'tents' }, /overnight crew plan/);
});

test('an overnight plan is refused outside a weekend', () => {
  const s = finish(open(promoted({ nights: 1 })));
  refuse(s, { type: 'acceptSettlement', overnight: 'standard' }, /overnight crew plan between weekend days/);
});

test('damaged weekend markers recover without touching cash or history', () => {
  let s = sign(finish(open(promoted({ nights: 3 }))), { overnight: 'standard' });
  const broken = structuredClone(s); broken.edition.carry.stock = 'lots';
  const fixed = reload(broken);
  assert.equal(fixed.cash, s.cash); assert.deepEqual(fixed.history, s.history);
  assert.equal(fixed.edition.recovered, true); assert.deepEqual(fixed.edition.carry, W.startCarry()); assert.equal(fixed.edition.day, 2);
  assert.match(fixed.editionNotice, /restarted from a fresh site/);
  const played = sign(finish(fixed), { overnight: 'skeleton' });
  assert.equal(played.show.night, 3); assert.deepEqual({ ...reload(played), editionNotice: played.editionNotice }, played, 'a recovered weekend keeps playing and reloading');
  assert.match(reload(played).editionNotice, /Earlier weekend recovery/);
  const stray = structuredClone(E.createGame(4)); stray.edition = W.createEdition(2);
  assert.equal(reload(stray).edition, undefined, 'an edition without a paid weekend is dropped');
  const mismatched = structuredClone(s); mismatched.show.run = { ...mismatched.show.run, ask: 1 };
  assert.equal(reload(mismatched).show.run, undefined, 'paid weekend terms must match the booking');
});

const fixture = async name => JSON.parse(await readFile(new URL(`./test/fixtures/${name}`, import.meta.url), 'utf8'));

test('the frozen version 3 save (day 2 of a 3-day weekend) loads unchanged and plays to the end', async () => {
  const v3 = await fixture('save-v3.json');
  assert.equal(v3.schema, 3); assert.equal(v3.schema, D.SCHEMA_VERSION);
  assert.equal(E.migrateSave(v3), v3, 'a current save is left alone');
  const loaded = E.normalizeState(v3, 1);
  assert.deepEqual(loaded, v3);
  assert.deepEqual([loaded.phase, loaded.edition.day, loaded.edition.days, loaded.edition.log.length], ['show', 2, 3, 1]);
  let s = sign(finish(loaded), { overnight: 'full' });
  s = sign(finish(s));
  assert.equal(s.phase, 'done'); assert.equal(E.weekendSettlement(s).played, 3);
});

test('migration fixtures 1 → 3 and 2 → 3 reach schema 3 and load', async () => {
  for (const name of ['save-v1.json', 'save-v2.json']) {
    const raw = await fixture(name), copy = structuredClone(raw), migrated = E.migrateSave(raw);
    assert.deepEqual(raw, copy, `${name}: migration is pure`);
    assert.equal(migrated.schema, 3, name); assert.equal(migrated.edition, undefined, name);
    const state = E.normalizeState(migrated, 1);
    assert.equal(state.schema, 3); assert.deepEqual(E.normalizeState(JSON.parse(JSON.stringify(state)), 1), state);
  }
  assert.equal(E.normalizeState({ ...(await fixture('save-v2.json')) }, 1).history.length, 0, 'an unmigrated version 2 state is not read as current');
});
