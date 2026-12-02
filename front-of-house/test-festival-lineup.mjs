// B1 (0.7.0, CT-DEC-49): Festival day lineup draft. Pure lineup rules plus engine integration:
// version 1 bills unchanged, version 2 slots validated, stage conservation and cash with N acts.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.mjs';
import * as D from './data.mjs';
import * as L from './festival-lineup.mjs';

const act = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); if (r.state.cashJournal) assert.equal(E.careerLedgerFor(r.state).balance, r.state.cash); return r.state; };
function refuse(s, a, re) { const before = structuredClone(s), r = E.applyAction(s, a); assert.match(r.error, re); assert.deepEqual(r.state, before); }
const FULL = [...D.FEST_STARTER, ...D.FESTIVAL_SUPPORT_LAYOUT];
function book({ policy = 2, deal = 'guarantee', seed = 8, secondId = 'hollow-census', mode = 'sandbox' } = {}) {
  let s = E.createGame(seed, { mode });
  s = act(s, { type: 'chooseVenue', venueId: 'festival' });
  return act(s, { type: 'chooseDeal', deal, artistId: E.offersFor(s)[0], secondId, stagePolicy: 1, festivalPolicy: policy, roomPolicy: 1, curfewPolicy: 1, supportPolicy: 1 });
}
const built = (opts, layout = FULL) => act(book(opts), { type: 'setLayout', objects: layout });
const promote = s => act(s, { type: 'confirmBuild' });
const open = s => act(s, { type: 'confirmPromotion' });
const finish = s => act(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses[0].id });
const sign = s => act(s, { type: 'acceptSettlement' });
const pick = (stage, start, artistId) => ({ stage, start, artistId });

test('lineupSlots: two stages, 3 to 5 slots each, closers last, inside the 12:00 to 23:00 day', () => {
  assert.deepEqual(L.lineupSlots({ id: 'lot' }), []);
  const slots = L.lineupSlots({ id: 'festival' });
  for (const stage of L.LINEUP_STAGES) {
    const own = slots.filter(s => s.stage === stage);
    assert.ok(own.length >= 3 && own.length <= 5, `${stage} has ${own.length} slots`);
    assert.equal(own.filter(s => s.closer).length, 1); assert.ok(own.at(-1).closer);
    for (let i = 1; i < own.length; i += 1) assert.ok(own[i].start >= own[i - 1].end, 'sets on one stage never overlap');
    for (const s of own) { assert.ok(s.start >= D.FEST_DAY.gates && s.end <= D.FEST_DAY.close); assert.ok(s.end > s.start); }
  }
  assert.equal(L.closerSlot('main').start, D.FEST_DAY.doors + D.SET_SCHEDULE.start, 'the main closer keeps the 20:12 set start');
  assert.equal(L.closerSlot('main').end, D.FEST_DAY.close);
  assert.equal(L.dayClock(750), '12:30');
});

test('every scene and day act is fictional data with sane terms; every Festival-eligible act has a scene', () => {
  for (const [id, a] of Object.entries(D.FEST_UNDERCARD)) {
    assert.ok(D.FEST_SCENES[a.scene], id); assert.ok(Number.isSafeInteger(a.fee) && a.fee > 0); assert.ok(a.draw > 0);
    assert.ok([null, 'vip-deck', 'bus-compound'].includes(a.request)); assert.ok(!D.ARTISTS[id], 'day acts do not collide with headline acts');
  }
  for (const id of Object.keys(D.ARTISTS)) assert.ok(D.FEST_SCENES[D.FEST_ARTIST_SCENES[id]], id);
});

test('a version 2 booking starts with both booked acts as closers and nothing else', () => {
  const s = book(), lineup = E.festivalLineupFor(s);
  assert.equal(lineup.version, 2);
  assert.deepEqual(lineup.slots.map(x => [x.stage, x.artistId]), [['main', s.booking.artistId], ['second', 'hollow-census']]);
  assert.deepEqual(lineup.slots.map(x => x.terms.ask), [s.booking.terms.ask, s.booking.secondTerms.ask]);
  const fx = E.lineupEffectsFor(s);
  assert.equal(fx.fees, 0); assert.equal(fx.draw, 0); assert.equal(fx.filled, 0); assert.equal(fx.open, 7);
});

test('version 1 bills load unchanged and keep their exact settlement', () => {
  const s = promote(act(book({ policy: 1 }), { type: 'setLayout', objects: FULL }));
  assert.equal(E.festivalLineupFor(s), null); assert.equal(E.lineupEffectsFor(s), null);
  const ended = finish(open(s)), r = E.settlementFor(ended);
  assert.equal(r.costs.lineup, undefined);
  for (const state of [s, open(s), ended, sign(ended)]) assert.deepEqual(E.settlementFor(E.normalizeState(JSON.parse(JSON.stringify(state)))), E.settlementFor(state));
  // An empty version 2 lineup settles exactly like the version 1 bill.
  const v2 = finish(open(promote(act(book(), { type: 'setLayout', objects: FULL }))));
  const r2 = E.settlementFor(v2);
  for (const key of ['attendance', 'satisfaction', 'net', 'upfront', 'ticketGross', 'bar']) assert.equal(r2[key], r[key], key);
});

test('drafting: day slots only, each act once, closers fixed, before doors only; refusals change nothing', () => {
  let s = built();
  refuse(s, { type: 'draftLineup', slots: [pick('main', 1212, 'quiet-tarmac')] }, /open day slot/);
  refuse(s, { type: 'draftLineup', slots: [pick('main', 751, 'quiet-tarmac')] }, /open day slot/);
  refuse(s, { type: 'draftLineup', slots: [pick('main', 750, 'paper-voltage')] }, /day act/);
  refuse(s, { type: 'draftLineup', slots: [pick('main', 750, 'quiet-tarmac'), pick('second', 780, 'quiet-tarmac')] }, /day act/);
  refuse(s, { type: 'draftLineup', slots: [pick('main', 750, 'quiet-tarmac'), pick('main', 750, 'fennel-district')] }, /Duplicate/);
  refuse(s, { type: 'draftLineup', slots: 'all' }, /draft/);
  s = act(s, { type: 'draftLineup', slots: [pick('main', 750, 'quiet-tarmac'), pick('second', 780, null)] });
  assert.equal(E.festivalLineupFor(s).slots.length, 3);
  assert.deepEqual(E.festivalLineupFor(s).slots.find(x => x.artistId === 'quiet-tarmac').terms, { fee: D.FEST_UNDERCARD['quiet-tarmac'].fee });
  s = promote(s);
  s = act(s, { type: 'draftLineup', slots: [pick('second', 900, 'fennel-district')] });
  assert.deepEqual(E.festivalLineupFor(s).slots.filter(x => !L.lineupSets(E.festivalLineupFor(s)).find(y => y.artistId === x.artistId)?.closer).map(x => x.artistId), ['fennel-district'], 'a draft replaces every day slot');
  const shown = open(s);
  refuse(shown, { type: 'draftLineup', slots: [] }, /before doors/);
  refuse(promote(built({ policy: 1 })), { type: 'draftLineup', slots: [] }, /lineup booking/);
  refuse(E.createGame(3), { type: 'draftLineup', slots: [] }, /before doors/);
});

test('two same-scene closers clash with each other; a suggestion still fills the day without adding clashes', () => {
  const s = built({ seed: 18 });
  assert.equal(L.sceneOf(s.booking.artistId), L.sceneOf('hollow-census'));
  assert.equal(L.clashPenalty(E.festivalLineupFor(s)).clashes.length, 1);
  const picks = L.suggestLineup(s, { site: E.evaluateVenue(s.venue) });
  assert.ok(picks.length >= 5);
  assert.equal(E.lineupEffectsFor(act(s, { type: 'draftLineup', slots: picks })).clashes.length, 1);
});

test('clashPenalty: same scene, overlapping, across stages only', () => {
  const s = built();
  const lineup = slots => E.festivalLineupFor(act(s, { type: 'draftLineup', slots }));
  // quiet-tarmac main 12:30-13:45 and kiln-avenue side 13:00-14:30: both rock, overlapping.
  const clash = L.clashPenalty(lineup([pick('main', 750, 'quiet-tarmac'), pick('second', 780, 'kiln-avenue')]));
  assert.equal(clash.clashes.length, 1); assert.equal(clash.points, D.FEST_LINEUP.clashPoints); assert.equal(clash.clashes[0].scene, 'rock');
  assert.equal(L.clashPenalty(lineup([pick('main', 750, 'quiet-tarmac'), pick('second', 780, 'fennel-district')])).clashes.length, 0, 'different scenes');
  assert.equal(L.clashPenalty(lineup([pick('main', 750, 'quiet-tarmac'), pick('main', 855, 'kiln-avenue')])).clashes.length, 0, 'same stage never clashes');
  assert.equal(L.clashPenalty(lineup([pick('main', 750, 'quiet-tarmac'), pick('second', 1020, 'kiln-avenue')])).clashes.length, 0, 'no overlap');
  // Closers clash too: a side folk closer against a folk set before it on main is fine, overlapping is not.
  assert.equal(L.clashPenalty(lineup([pick('main', 1065, 'fennel-district')])).clashes.length, 0, '17:45-19:00 ends before the 19:15 side closer');
  assert.equal(L.clashPenalty(lineup([pick('main', 960, 'fennel-district'), pick('second', 1020, 'copper-almanac')])).clashes.length, 1);
  const fx = E.lineupEffectsFor(act(s, { type: 'draftLineup', slots: [pick('main', 750, 'quiet-tarmac'), pick('second', 780, 'kiln-avenue')] }));
  assert.equal(fx.draw, Math.round((D.FEST_UNDERCARD['quiet-tarmac'].draw + D.FEST_UNDERCARD['kiln-avenue'].draw) * (1 - D.FEST_LINEUP.clashDrawShare)));
  assert.equal(fx.satisfaction, L.genreFit(lineup([pick('main', 750, 'quiet-tarmac'), pick('second', 780, 'kiln-avenue')])).points - D.FEST_LINEUP.clashPoints);
});

test('genreFit: variety beyond the closers and matching warm-ups, capped', () => {
  const s = built(), closers = E.festivalLineupFor(s);
  const draft = slots => E.festivalLineupFor(act(s, { type: 'draftLineup', slots }));
  assert.equal(L.genreFit(closers).points, 0);
  const mainScene = L.sceneOf(s.booking.artistId);
  const warm = Object.keys(D.FEST_UNDERCARD).find(id => D.FEST_UNDERCARD[id].scene === mainScene);
  const fit = L.genreFit(draft([pick('main', 1065, warm)]));
  assert.deepEqual(fit.warmups, [warm]); assert.equal(fit.points, 1);
  assert.equal(L.genreFit(draft([pick('main', 960, warm)])).warmups.length, 0, 'only the slot right before the closer warms up');
  const many = L.genreFit(draft([pick('main', 750, 'quiet-tarmac'), pick('main', 855, 'brass-lantern-union'), pick('main', 960, 'tangent-picnic'), pick('second', 900, 'parlour-weather')]));
  assert.ok(many.points <= D.FEST_LINEUP.sceneBonusMax + D.FEST_LINEUP.warmupBonusMax); assert.ok(many.score >= 0 && many.score <= 100);
});

test('rider requests reuse the VIP deck and bus compound; a missing one halves the act and costs a point', () => {
  const noSupport = built({}, D.FEST_STARTER), withSupport = built();
  const slots = [pick('main', 750, 'kiln-avenue')];
  const missing = E.lineupEffectsFor(act(noSupport, { type: 'draftLineup', slots })), met = E.lineupEffectsFor(act(withSupport, { type: 'draftLineup', slots }));
  assert.deepEqual(missing.unmet, ['kiln-avenue']); assert.deepEqual(met.unmet, []);
  assert.equal(missing.draw, Math.round(met.draw * (1 - D.FEST_LINEUP.unmetRequestDrawShare)));
  assert.equal(met.satisfaction - missing.satisfaction, D.FEST_LINEUP.unmetRequestPoints);
});

test('stage conservation and cash with N acts: one ticket per guest, fees paid once at opening', () => {
  for (const seed of [3, 8, 18]) for (const deal of ['guarantee', 'sponsor']) {
    let s = built({ seed, deal });
    const picks = L.suggestLineup(s, { site: E.evaluateVenue(s.venue) });
    assert.ok(picks.length >= 5, `seed ${seed} suggests ${picks.length}`);
    s = promote(act(s, { type: 'draftLineup', slots: picks }));
    const fx = E.lineupEffectsFor(s), quote = E.stageForecastFor(s);
    assert.equal(fx.clashes.length, L.clashPenalty(E.festivalLineupFor(built({ seed, deal }))).clashes.length, 'suggestions add no clash');
    const opened = open(s), ended = finish(opened), r = E.settlementFor(ended), done = sign(ended), a = r.stageAccounts;
    assert.equal(opened.cash, s.cash - E.upfrontFor(s));
    assert.equal(a.siteCosts.lineup, fx.fees); assert.equal(r.costs.lineup, fx.fees);
    assert.equal(r.attendance, a.main.attendance + a.second.attendance); assert.ok(r.attendance <= E.evaluateVenue(s.venue).capacity);
    assert.ok(r.attendance >= quote.attendance.low && r.attendance <= quote.attendance.high, 'actual lands in the published range');
    assert.equal(a.main.allocatedSiteCost + a.second.allocatedSiteCost, a.sharedTotal);
    assert.equal(r.costs.total, Object.entries(r.costs).filter(([k]) => k !== 'total').reduce((sum, [, v]) => sum + v, 0));
    assert.equal(done.cash, s.cash + r.net);
    assert.deepEqual(E.settlementFor(E.normalizeState(JSON.parse(JSON.stringify(done)))), r);
  }
});

test('a full lineup draws more people than closers alone, and costs its fees', () => {
  const empty = promote(built({ seed: 8 }));
  let full = built({ seed: 8 });
  full = promote(act(full, { type: 'draftLineup', slots: L.suggestLineup(full, { site: E.evaluateVenue(full.venue) }) }));
  const a = E.settlementFor(finish(open(empty))), b = E.settlementFor(finish(open(full)));
  assert.ok(b.attendance > a.attendance);
  assert.equal(E.upfrontFor(full) - E.upfrontFor(empty), E.lineupEffectsFor(full).fees);
});

test('reload keeps the drafted lineup at every phase; paid fees stay authoritative; damage is removed with a notice', () => {
  let s = built();
  s = act(s, { type: 'draftLineup', slots: [pick('main', 750, 'quiet-tarmac'), pick('second', 900, 'tangent-picnic')] });
  const p = promote(s), o = open(p), e = finish(o), d = sign(e);
  for (const state of [s, p, o, e, d]) {
    const back = E.normalizeState(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(E.festivalLineupFor(back), E.festivalLineupFor(state)); assert.deepEqual(E.settlementFor(back), E.settlementFor(state));
  }
  const repriced = JSON.parse(JSON.stringify(o)); repriced.show.festival.slots.find(x => x.artistId === 'quiet-tarmac').terms.fee = 1;
  assert.equal(E.lineupEffectsFor(E.normalizeState(repriced)).fees, 1 + D.FEST_UNDERCARD['tangent-picnic'].fee, 'paid copy wins');
  for (const damage of [x => { x.booking.festival.slots[0].artistId = 'tin-relay'; }, x => { x.booking.festival.slots.push({ stage: 'main', start: 1, artistId: 'quiet-tarmac', terms: { fee: 1 } }); }, x => { x.booking.festival.version = 9; }]) {
    const raw = JSON.parse(JSON.stringify(p)); damage(raw);
    const back = E.normalizeState(raw);
    assert.equal(back.booking.festival, undefined); assert.match(back.stagesNotice, /Festival/); assert.equal(back.cash, p.cash);
  }
});

test('sponsor lineups keep the sponsor ticket price condition', () => {
  const s = built({ deal: 'sponsor' });
  assert.equal(E.festivalLineupFor(s).sponsorPrice, D.ARTISTS[s.booking.artistId].fairPrice);
  const drafted = act(s, { type: 'draftLineup', slots: [pick('main', 750, 'fennel-district')] });
  assert.equal(E.festivalLineupFor(drafted).sponsorPrice, D.ARTISTS[s.booking.artistId].fairPrice);
  assert.throws(() => L.lineupTerms({ ...E.festivalLineupFor(drafted), sponsorPrice: 1 }, L.billFor(drafted)), /sponsor/);
});

test('suggestLineup respects the budget and the rider, and fills nothing outside Split Acre', () => {
  const s = built({}, D.FEST_STARTER);
  const none = L.suggestLineup(s, { budget: 0, site: E.evaluateVenue(s.venue) });
  assert.deepEqual(none, []);
  const cheap = L.suggestLineup(s, { budget: 20000, site: E.evaluateVenue(s.venue) });
  assert.ok(cheap.reduce((sum, x) => sum + D.FEST_UNDERCARD[x.artistId].fee, 0) <= 20000);
  for (const x of L.suggestLineup(s, { site: E.evaluateVenue(s.venue) })) assert.equal(D.FEST_UNDERCARD[x.artistId].request, null, 'no rider acts without support');
  assert.deepEqual(L.suggestLineup(E.createGame(1)), []);
});
