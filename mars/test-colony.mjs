// Jezero colony loop: scored beds, crew jobs, sol events, and the settlement age.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createState, TICK_MS, TICKS_PER_SOL } from './engine.mjs';
import { colonyReport, MARS_CROPS, previewPlant, scoreCell } from './colony.mjs';
import { stormAmount } from './view3d/presentation.mjs';

const NOW = 1_700_000_000_000;

function play(sols, setup) {
  let now = NOW;
  let state = createState(now);
  const command = (type, payload = {}) => {
    const result = applyCommand(state, { id: `${type}-${now}-${Math.random()}`, type, ...payload }, now);
    state = result.state;
  };
  setup(command, () => state);
  for (let i = 0; i < sols; i += 1) {
    now += TICKS_PER_SOL * TICK_MS;
    state = applyCommand(state, { id: `pulse-${now}`, type: 'pulse' }, now).state;
  }
  return state;
}

test('a tended greenhouse beats a bare bed, and soy beside potato scores higher than algae beside potato', () => {
  const state = createState(NOW);
  state.built.greenhouse = true;
  state.built.water = true;
  state.colony.grid[0].crop = 'potato';
  state.colony.grid[1].crop = 'soy';
  const paired = scoreCell(state, 0).total;
  state.colony.grid[1].crop = 'algae';
  const fighting = scoreCell(state, 0).total;
  assert.ok(paired > fighting, `potato-soy ${paired} should beat potato-algae ${fighting}`);
  const open = createState(NOW);
  open.built.greenhouse = true;
  open.built.water = true;
  const lamp = previewPlant(open, 0, 'potato').total;
  const airlock = previewPlant(open, 4, 'potato').total;
  assert.ok(lamp > airlock, `lamp row ${lamp} should outscore the dimmer airlock row ${airlock}`);
  assert.equal(MARS_CROPS.potato.companions.includes('soy'), true);
});

test('planting the same bed twice fatigues the soil and lowers the next score', () => {
  const state = play(0, (command) => {
    command('raise', { buildingId: 'greenhouse' });
    command('plantBed', { plotIndex: 0, cropId: 'potato' });
  });
  const first = state.colony.grid[0].score;
  state.colony.grid[0].progress = MARS_CROPS.potato.sols;
  const harvested = applyCommand(state, { id: 'h', type: 'harvestBed', plotIndex: 0 }, NOW).state;
  assert.ok(harvested.colony.harvests >= 1);
  assert.ok(harvested.colony.grid[0].fatigue > 0);
  const second = harvested.colony.grid[0].score;
  assert.ok(second < first, `fatigued score ${second} should be under the fresh score ${first}`);
});

test('crew, one storm, and a harvest reach Settlement inside eight sols', () => {
  const state = play(8, (command) => {
    command('raise', { buildingId: 'solar' });
    command('raise', { buildingId: 'greenhouse' });
    command('raise', { buildingId: 'depot' });
    for (let i = 0; i < 8; i += 1) {
      command('plantBed', { plotIndex: i, cropId: i % 2 === 0 ? 'potato' : 'soy' });
    }
  });
  assert.ok(state.colony.harvests >= 1, `harvests ${state.colony.harvests}`);
  assert.ok(state.colony.stormsSurvived >= 1, `storms ${state.colony.stormsSurvived}`);
  assert.ok(state.colony.colonists.length >= 3, `pop ${state.colony.colonists.length}`);
  const report = colonyReport(state);
  assert.equal(report.ageReady, true, report.missing.join(', '));
  const aged = applyCommand(state, { id: 'age', type: 'advanceAge' }, NOW + 9 * TICKS_PER_SOL * TICK_MS).state;
  assert.equal(aged.colony.age, 'settlement');
  assert.throws(
    () => applyCommand(createState(NOW), { id: 'lab', type: 'raise', buildingId: 'lab' }, NOW),
    /Settlement/,
  );
  const lab = applyCommand(aged, { id: 'lab2', type: 'raise', buildingId: 'lab' }, NOW + 9 * TICKS_PER_SOL * TICK_MS).state;
  assert.equal(lab.built.lab, true);
  assert.equal(lab.built.machine, false);
});

test('the dust storm is a colony event and it drives the crater haze', () => {
  const state = play(6, (command) => {
    command('raise', { buildingId: 'solar' });
  });
  assert.equal(state.colony.event?.id, 'storm');
  assert.ok(stormAmount(state) >= 0.6);
  assert.equal(stormAmount({ storm: { status: 'locked' } }), 0);
});

test('assigning jobs and a pulse do not mint legacy ore', () => {
  const state = play(1, (command) => {
    command('assign', { colonistId: 'ada', job: 'research' });
    command('assign', { colonistId: 'ben', job: 'building' });
  });
  assert.equal(state.colony.colonists.find((person) => person.id === 'ada').job, 'research');
  assert.equal(state.inventory.iron_ore, 0);
  assert.ok(state.colony.research >= 1);
});

test('colony raise and plantBed leave the legacy farm plots empty', () => {
  // Playtest Dec 29: Jezero map/Colony planting filled Bed 1. The Greenhouse tab still
  // shows the legacy farm plots, which are a separate board.
  let state = createState(NOW);
  state = applyCommand(state, { id: 'solar', type: 'raise', buildingId: 'solar' }, NOW + 10).state;
  state = applyCommand(state, { id: 'green', type: 'raise', buildingId: 'greenhouse' }, NOW + 20).state;
  state = applyCommand(state, { id: 'plant', type: 'plantBed', plotIndex: 0, cropId: 'potato' }, NOW + 30).state;
  assert.equal(state.colony.grid[0].crop, 'potato');
  assert.equal(state.colony.grid[0].score, 8.8);
  assert.equal(state.farm.plots[0].crop, null);
  assert.equal(state.inventory.water, 0);
  assert.throws(
    () => applyCommand(state, { id: 'legacy-plant', type: 'plant', plotIndex: 0, cropId: 'potato', useFertilizer: false }, NOW + 40),
    /Need 1 Water/,
  );
});

test('legacy gather still trains Mining on the old board', () => {
  const realRandom = Math.random;
  try {
    Math.random = () => 0.99;
    const { state } = applyCommand(createState(NOW), { id: 'g', type: 'gather', nodeId: 'iron-north' }, NOW + 5000);
    assert.equal(state.inventory.iron_ore, 1);
    assert.equal(state.skills.mining.xp, 16);
  } finally {
    Math.random = realRandom;
  }
});
