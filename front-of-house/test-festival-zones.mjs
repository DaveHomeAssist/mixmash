// B3 (CT-DEC-51, provisional): Festival site zones on save schema 3. Pure zone rules (coverage,
// vendor deals, weekend wear, overnight discount) plus engine integration: the zones booking
// marker, placement gating and caps, per-day accounting with no double charge, weekend carry-over,
// live-services crew, reload replay, Build undo/redo invariants, invalid marker recovery and the
// unchanged 0.8.0–0.9.1 schema 3 fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as E from './engine.mjs';
import * as D from './data.mjs';
import * as W from './festival-weekend.mjs';
import * as Z from './festival-zones.mjs';

const act = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
function refuse(s, a, re) { const before = structuredClone(s), r = E.applyAction(s, a); assert.match(r.error, re); assert.deepEqual(r.state, before); }
const reload = s => E.normalizeState(JSON.parse(JSON.stringify(s)), 1);
const FULL = [...D.FEST_STARTER, ...D.FESTIVAL_SUPPORT_LAYOUT];
const DRAFT = [{ stage: 'main', start: 750, artistId: 'quiet-tarmac' }, { stage: 'second', start: 780, artistId: 'fennel-district' }];
// Two camps in the south-west field, two vendor rows (one by the west restroom blocks), and two
// staff compounds, one beside each bar-tent cluster.
const CAMPS = [{ type: 'camp-zone', x: 1, y: 14, rot: 0 }, { type: 'camp-zone', x: 1, y: 18, rot: 0 }];
const VENDORS = [{ type: 'vendor-row', x: 10, y: 10, rot: 0 }, { type: 'vendor-row', x: 26, y: 12, rot: 0 }];
const STAFF = [{ type: 'staff-zone', x: 10, y: 6, rot: 0 }, { type: 'staff-zone', x: 30, y: 12, rot: 0 }];
const ZONES = [...CAMPS, ...VENDORS, ...STAFF];
const deal = (s, nights, extra = {}) => ({ type: 'chooseDeal', deal: 'guarantee', artistId: E.offersFor(s)[0], secondId: 'hollow-census', nights,
  stagePolicy: 1, festivalPolicy: 2, roomPolicy: 1, curfewPolicy: 1, supportPolicy: 1, ...(nights > 1 ? { runPolicy: 1 } : {}), ...extra });
function built({ nights = 1, zones = true, layout = [...FULL, ...ZONES], seed = 8 } = {}) {
  let s = act(E.createGame(seed, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: 'festival' });
  s = act(s, deal(s, nights, zones ? { zonesPolicy: 1 } : {}));
  return act(s, { type: 'setLayout', objects: layout });
}
const promoted = (opts) => act(act(built(opts), { type: 'confirmBuild' }), { type: 'draftLineup', slots: DRAFT });
const open = (s, extra = {}) => act(s, { type: 'confirmPromotion', ...extra });
const finish = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses[0].id });
const sign = (s, extra = {}) => act(s, { type: 'acceptSettlement', ...extra });
const site = objects => Z.zoneSite(objects);

test('pure rules: markers, coverage, vendor deals, weekend wear and the overnight discount', () => {
  assert.equal(Z.zonesTerms({ version: 2 }), null, 'no markers is no zones booking');
  assert.deepEqual(Z.zonesTerms({ version: 2, zonesPolicy: 1 }), { zonesPolicy: 1, vendorPlan: 'split' }, 'split is the default deal');
  for (const bad of [{ zonesPolicy: 2 }, { zonesPolicy: '1' }, { vendorPlan: 'split' }, { zonesPolicy: 1, vendorPlan: 'bogus' }]) assert.throws(() => Z.zonesTerms(bad), TypeError);
  const empty = site(FULL);
  assert.deepEqual([empty.camps, empty.vendors, empty.staff, empty.setup, empty.staffCoverage, empty.crew], [0, 0, 0, 0, 0, 0]);
  const fx0 = Z.zoneDay(empty, { attendance: 6000, weekend: true });
  assert.deepEqual([fx0.incomeTotal, fx0.setup, fx0.satisfaction.total], [0, 0, 0], 'no zones has no effect and no penalty');
  for (const share of [0, 0.4, 1]) assert.deepEqual(Z.zonedWear(W.startCarry(), share, empty, 6000), W.dayWear(W.startCarry(), share), 'no zones wears like B2');
  assert.equal(Z.zonedOvernightCost(7500, empty), 7500);

  const all = site([...FULL, ...ZONES]), Q = D.FEST_ZONES;
  assert.deepEqual([all.camps, all.vendors, all.staff], [2, 2, 2]);
  assert.equal(all.campCapacity, 2 * Q.camp.capacity); assert.equal(all.vendorCapacity, 2 * Q.vendor.serves);
  assert.equal(all.setup, 2 * Q.camp.setup + 2 * Q.vendor.setup + 2 * Q.staff.setup);
  assert.equal(all.stations, FULL.filter(o => Q.staff.stations.includes(o.type)).length + 2, 'bars, tents, restrooms, blocks and vendor rows are stations');
  assert.equal(all.staffCoverage, 1, 'one compound by each bar-tent cluster covers every station');
  assert.equal(all.crew, 2, 'each compound covers a bar tent; capped at two');
  assert.equal(all.restroomNearVendors, true);
  const west = site([...FULL, STAFF[0]]);
  assert.ok(west.staffCoverage > 0 && west.staffCoverage < 1 && west.covered === Math.round(west.staffCoverage * west.stations));
  assert.equal(west.crew, 1);
  assert.equal(site([...FULL, { type: 'staff-zone', x: 18, y: 18, rot: 0 }]).crew, 0, 'a compound out of reach of every bar adds no crew');

  // Vendor deals at 4,000 guests with two rows (1,600 served, 40% coverage: one quarter step).
  const day = plan => Z.zoneDay(all, { attendance: 4000, vendorPlan: plan, weekend: false });
  assert.deepEqual([day('flat').income.vendors, day('flat').satisfaction.vendors], [2 * 3200, 0]);
  assert.deepEqual([day('split').income.vendors, day('split').satisfaction.vendors], [2 * 1200 + Math.round(3.5 * 1600), 1]);
  assert.deepEqual([day('curated').income.vendors, day('curated').satisfaction.vendors], [Math.round(2.5 * 1600), 2]);
  assert.equal(day('split').income.camping, 0, 'one-day bookings earn no camping');
  assert.equal(day('split').satisfaction.staff, 2, 'full staff coverage adds two points');
  const odd = Z.zoneDay(all, { attendance: 1001, vendorPlan: 'split' });
  assert.ok(Number.isSafeInteger(odd.income.vendors) && odd.vendorServed === 1001 && odd.satisfaction.vendors === 3, 'integer cash; capped at +3 from 75% coverage');
  const fourRows = site([...FULL, ...[14, 18, 22, 26].map(x => ({ type: 'vendor-row', x, y: 18, rot: 0 }))]);
  assert.equal(fourRows.restroomNearVendors, false);
  const curated = Z.zoneDay(fourRows, { attendance: 3000, vendorPlan: 'curated' });
  assert.equal(curated.vendorCoverage, 1); assert.equal(curated.curatedHalved, true);
  assert.equal(curated.satisfaction.vendors, Math.floor(5 / 2), 'curated halves (rounded down) without a restroom block within 10 tiles');
  // Camping on a weekend day.
  const camp = Z.zoneDay(all, { attendance: 6000, weekend: true });
  assert.equal(camp.campCovered, 1200); assert.equal(camp.income.camping, 1200 * Q.camp.perHead); assert.equal(camp.campShare, 0.2);
  const wear = Z.zonedWear(W.startCarry(), 1, all, 6000), base = W.dayWear(W.startCarry(), 1);
  assert.equal(wear.cleanliness, 100 - ((60 + 2) - Math.round((60 + 2) * 15 / 100)), 'camping adds wear, the staff compound cuts it');
  assert.equal(wear.stock, 100 - (70 - Math.round(70 * 15 / 100)));
  assert.equal(wear.fatigue, 30 - Math.round(30 * Math.round(30 * 0.2) / 100), 'camping cuts the fatigue gain');
  assert.ok(wear.cleanliness > base.cleanliness && wear.stock > base.stock && wear.fatigue < base.fatigue);
  assert.equal(Z.zonedOvernightCost(7500, all), 7500 - Math.round(7500 * 20 / 100));
  assert.equal(Z.zonedOvernightCost(0, all), 0);
});

test('booking and placement: zones need the Split Acre marker, keep their caps and survive the lineup draft', () => {
  let s = act(E.createGame(8, { mode: 'sandbox' }), { type: 'chooseVenue', venueId: 'festival' });
  refuse(s, deal(s, 1, { zonesPolicy: 2 }), /Site zones need a Festival booking policy/);
  refuse(s, { ...deal(s, 1, { zonesPolicy: 1 }), festivalPolicy: undefined }, /Site zones need a Festival booking policy/);
  const plain = built({ zones: false, layout: FULL });
  assert.equal(E.festivalZonesPolicyFor(plain), null);
  refuse(plain, { type: 'place', object: CAMPS[0] }, /Site zones need a new Festival booking/);
  refuse(plain, { type: 'chooseVendorPlan', plan: 'flat' }, /site zones/);
  let z = built({ layout: FULL });
  assert.deepEqual(E.festivalZonesPolicyFor(z), { zonesPolicy: 1, vendorPlan: 'split' });
  for (const o of ZONES) z = act(z, { type: 'place', object: o });
  refuse(z, { type: 'place', object: { type: 'camp-zone', x: 10, y: 14, rot: 0 } }, /Only 2 Camping zone allowed/);
  refuse(z, { type: 'place', object: { type: 'staff-zone', x: 20, y: 14, rot: 0 } }, /Only 2 Staff compound allowed/);
  z = act(z, { type: 'place', object: { type: 'vendor-row', x: 16, y: 16, rot: 1 } });
  z = act(z, { type: 'place', object: { type: 'vendor-row', x: 20, y: 16, rot: 0 } });
  refuse(z, { type: 'place', object: { type: 'vendor-row', x: 20, y: 19, rot: 0 } }, /Only 4 Vendor row allowed/);
  refuse(z, { type: 'chooseVendorPlan', plan: 'bogus' }, /flat, split or curated/);
  z = act(z, { type: 'chooseVendorPlan', plan: 'curated' });
  z = act(act(z, { type: 'confirmBuild' }), { type: 'draftLineup', slots: DRAFT });
  assert.equal(z.booking.festival.version, 2); assert.equal(z.booking.festival.slots.length, 4);
  assert.deepEqual([z.booking.festival.zonesPolicy, z.booking.festival.vendorPlan], [1, 'curated'], 'the lineup draft keeps the zone terms');
  z = act(z, { type: 'chooseVendorPlan', plan: 'flat' });
  const shown = open(z);
  assert.deepEqual([shown.show.festival.zonesPolicy, shown.show.festival.vendorPlan], [1, 'flat'], 'doors copy the paid terms');
  refuse(shown, { type: 'chooseVendorPlan', plan: 'split' }, /before doors/);
  for (const room of ['lot', 'club', 'amphitheater']) {
    const r = E.validatePlacement([{ type: 'camp-zone', x: 0, y: 0, rot: 0 }], { id: room, objects: [] }, { zones: true });
    assert.match(r.problems[0].message, /only at the Festival/, room);
  }
});

test('a zones booking with no zones placed settles exactly like the unmarked booking', () => {
  for (const nights of [1, 2]) {
    const a = finish(open(promoted({ nights, zones: false, layout: FULL }))), b = finish(open(promoted({ nights, layout: FULL })));
    const ra = E.settlementFor(a), rb = E.settlementFor(b);
    for (const k of ['attendance', 'satisfaction', 'net', 'bar', 'upfront', 'ticketGross']) assert.equal(rb[k], ra[k], `${nights} day: ${k}`);
    assert.equal(rb.costs.total, ra.costs.total); assert.equal(rb.costs.zones, undefined);
    assert.deepEqual(rb.zones.income, { camping: 0, vendors: 0 });
    assert.equal(rb.stageAccounts.payout, ra.stageAccounts.payout);
  }
});

test('one-day accounting: setup is a site cost, vendor income is paid once at signing, camping waits for a weekend', () => {
  for (const plan of Z.VENDOR_PLANS) {
    let s = act(promoted({ nights: 1 }), { type: 'chooseVendorPlan', plan });
    const before = s.cash, upfront = E.upfrontFor(s);
    s = finish(open(s));
    assert.equal(s.cash, before - upfront, 'doors charge the opening outflow once');
    const r = E.settlementFor(s), fx = Z.zoneDay(E.festivalZonesFor(s), { attendance: r.attendance, vendorPlan: plan });
    assert.equal(r.costs.zones, site([...FULL, ...ZONES]).setup);
    assert.equal(r.stageAccounts.siteCosts.zones, r.costs.zones, 'the setup is shared site cost');
    assert.deepEqual(r.zones.income, fx.income); assert.deepEqual(r.stageAccounts.siteIncome, fx.income);
    assert.equal(r.zones.income.camping, 0);
    assert.equal(r.zones.vendorPlan, plan);
    const signed = sign(s);
    assert.equal(signed.cash, before + r.net, `${plan}: cash moves by exactly the net (no double charge)`);
    assert.equal(signed.history.at(-1).net, r.net);
    assert.deepEqual(E.settlementFor(reload(s)), r, 'a reload replays the same receipt');
  }
});

test('weekend: camping pays per played day, wear and overnight crew follow the zones, and reloads replay', () => {
  let s = finish(open(promoted({ nights: 2 })));
  const r1 = E.settlementFor(s), zones = E.festivalZonesFor(s);
  assert.equal(zones.weekend, true);
  assert.equal(r1.zones.income.camping, Math.min(r1.attendance, zones.campCapacity) * D.FEST_ZONES.camp.perHead);
  const tomorrow = E.advanceDay(s, 'full');
  assert.equal(tomorrow.cost, Z.zonedOvernightCost(D.FEST_WEEKEND.overnight.full.cost, zones));
  assert.ok(tomorrow.cost < D.FEST_WEEKEND.overnight.full.cost);
  assert.equal(E.overnightCostFor(s, 'skeleton'), 0);
  assert.deepEqual(tomorrow.wear, Z.zonedWear(W.startCarry(), r1.attendance / E.evaluateVenue(s.venue).capacity, zones, r1.attendance));
  const before = s.cash, payout = E.settlementPayout(r1, s.booking.deal);
  s = sign(s, { overnight: 'full' });
  assert.deepEqual(s.edition.log[0].wear, tomorrow.wear);
  assert.equal(s.edition.log[0].overnightCost, tomorrow.cost);
  assert.equal(s.cash, before + payout - E.upfrontFor(s) - tomorrow.cost, 'the discounted crew is paid with the day 2 opening');
  assert.deepEqual(reload(s), s, 'day 2 doors survive a reload');
  s = finish(s);
  const r2 = E.settlementFor(s);
  assert.equal(r2.zones.income.camping, Math.min(r2.attendance, zones.campCapacity) * D.FEST_ZONES.camp.perHead);
  assert.deepEqual(E.settlementFor(reload(s)), r2);
  s = sign(s);
  assert.equal(s.phase, 'done'); assert.equal(E.weekendSettlement(s).played, 2);
});

test('live services: a staff compound covering a bar tent adds crew without changing the service checkpoint format', () => {
  const crewOf = s => JSON.parse(JSON.stringify(s.show.services)).spec;
  const none = open(promoted({ layout: FULL }), { services: true });
  const one = open(promoted({ layout: [...FULL, STAFF[0]] }), { services: true });
  const two = open(promoted({ layout: [...FULL, ...STAFF] }), { services: true });
  const rule = E.liveServiceRule('festival');
  const [a, b, c] = [none, one, two].map(crewOf);
  assert.equal(b.workerRate * rule.crew, a.workerRate * (rule.crew + 1));
  assert.equal(c.gateWorkerRate, rule.gateWorkerRate * (rule.crew + 2));
  assert.equal(none.show.services.version, one.show.services.version, 'show.services stays version 1');
  assert.deepEqual(reload(two).show.services, two.show.services);
});

test('Build undo/redo: zone place, move, rotate and delete recompute coverage deterministically', () => {
  let s = built({ layout: FULL });
  const snapshots = [structuredClone(s.venue.objects)];
  for (const o of [CAMPS[0], VENDORS[0], STAFF[0]]) { s = act(s, { type: 'place', object: o }); snapshots.push(structuredClone(s.venue.objects)); }
  const moved = s.venue.objects.map(o => (o.type === 'staff-zone' ? { ...o, x: 30, y: 12 } : o));
  s = act(s, { type: 'setLayout', objects: moved }); snapshots.push(structuredClone(s.venue.objects));
  const rotated = s.venue.objects.map(o => (o.type === 'vendor-row' ? { ...o, rot: 1 } : o));
  s = act(s, { type: 'setLayout', objects: rotated }); snapshots.push(structuredClone(s.venue.objects));
  s = act(s, { type: 'remove', index: s.venue.objects.findIndex(o => o.type === 'camp-zone') }); snapshots.push(structuredClone(s.venue.objects));
  const facts = snapshots.map(objects => E.festivalZonesFor({ ...s, venue: { ...s.venue, objects } }));
  // Undo walks back through every snapshot with setLayout (as the Build history does) and redo walks forward.
  for (let i = snapshots.length - 1; i >= 0; i--) { s = act(s, { type: 'setLayout', objects: snapshots[i] }); assert.deepEqual(E.festivalZonesFor(s), facts[i], `undo ${i}`); }
  for (let i = 0; i < snapshots.length; i++) { s = act(s, { type: 'setLayout', objects: snapshots[i] }); assert.deepEqual(E.festivalZonesFor(s), facts[i], `redo ${i}`); }
  assert.ok(facts[3].staffCoverage > 0 && facts[4].staffCoverage !== facts[3].staffCoverage, 'moving the compound changes coverage');
  assert.equal(facts.at(-1).camps, 0);
  const plain = built({ zones: false, layout: FULL });
  refuse(plain, { type: 'setLayout', objects: snapshots[3] }, /Site zones need a new Festival booking/);
});

test('invalid zone markers recover with a notice; cash, history and the booking survive', () => {
  const s = promoted({ nights: 1 });
  for (const [field, bad] of [['zonesPolicy', 2], ['vendorPlan', 'bogus']]) {
    const raw = JSON.parse(JSON.stringify(s)); raw.booking.festival[field] = bad;
    const loaded = E.normalizeState(raw, 1);
    assert.equal(loaded.booking.festival.version, 2, field);
    assert.equal(loaded.booking.festival.zonesPolicy, undefined); assert.equal(loaded.booking.festival.vendorPlan, undefined);
    assert.match(loaded.zonesNotice, /Invalid site zone terms removed/);
    assert.equal(loaded.cash, s.cash); assert.deepEqual(loaded.history, s.history);
    assert.match(reload(loaded).zonesNotice, /Earlier site-zone recovery preserved cash/, 'a notice survives the next reload');
  }
  const paid = open(s), raw = JSON.parse(JSON.stringify(paid)); raw.show.festival.vendorPlan = 'bogus';
  const loaded = E.normalizeState(raw, 1);
  assert.equal(loaded.show.festival.vendorPlan, undefined); assert.match(loaded.zonesNotice, /Invalid paid site zone terms removed/);
  assert.equal(loaded.cash, paid.cash);
  assert.deepEqual(reload(promoted({ nights: 1 })), promoted({ nights: 1 }), 'valid markers round-trip');
});

const fixture = async name => JSON.parse(await readFile(new URL(`./test/fixtures/${name}`, import.meta.url), 'utf8'));

test('the 0.8.0 schema 3 fixture (day 2 of a 3-day weekend) loads and settles exactly as the 0.9.1 engine did', async () => {
  const v3 = await fixture('save-v3.json');
  assert.equal(v3.booking.festival.zonesPolicy, undefined);
  const loaded = E.normalizeState(v3, 1);
  assert.deepEqual(loaded, v3);
  assert.equal(E.festivalZonesFor(loaded), null);
  const respond = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses[0].id });
  let s = respond(loaded); const r2 = E.settlementFor(s); s = sign(s, { overnight: 'full' });
  s = respond(s); const r3 = E.settlementFor(s); s = sign(s);
  // Reference numbers recorded from the 0.9.1 engine (gh-pages cc21b13) on the same fixture.
  assert.deepEqual([r2.net, r3.net, r2.satisfaction, r3.satisfaction, r2.attendance, r3.attendance], [434638, 441422, 52, 56, 6000, 6000]);
  assert.equal(s.cash, 2237083);
  assert.deepEqual(s.edition.log.map(row => [row.net, row.overnightCost, row.wear.cleanliness, row.wear.stock, row.wear.fatigue]),
    [[368523, 0, 48, 39, 27], [434638, 7500, 3, 0, 49], [441422, 0, 40, 30, 59]]);
  assert.equal(r2.zones, undefined, 'older saves carry no zone receipt');
});
