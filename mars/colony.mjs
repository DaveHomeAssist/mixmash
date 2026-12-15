// Jezero colony loop — Garden OS scoring adapted to a Mars greenhouse, plus a
// small empire of crew, stocks, sol events, and two ages. The level-99 grind
// stays in the engine for the legacy board. This module does not import the
// engine, so the engine can call it without a cycle.
//
// Cell math follows DaveHomeAssist/garden-os story-mode/src/scoring/cell-score.js:
// a weighted core (light is the sun term, weight 2), then neighbours, then
// fatigue subtracted and clamped to 0–10. Factors are light, water, heat,
// soil, access, and the sol event standing in for season.

export const BED_COLS = 4;
export const BED_ROWS = 2;
export const BED_COUNT = BED_COLS * BED_ROWS;
export const JOBS = ['farming', 'mining', 'building', 'research'];
export const AGES = ['outpost', 'settlement'];

const CREW_NAMES = ['Chi', 'Dax', 'Eve', 'Fox', 'Gia', 'Hal'];

export const MARS_CROPS = {
  potato: {
    id: 'potato', name: 'Potato', age: 'outpost', sols: 3,
    light: 4.4, water: 2.2, heat: 2.4, soil: 2,
    tall: false, support: false, cool: true,
    companions: ['soy'], conflicts: ['algae'],
    feeder: 'heavy', food: 6, oxygen: 0,
  },
  soy: {
    id: 'soy', name: 'Soy', age: 'outpost', sols: 3,
    light: 4.2, water: 2.4, heat: 3.0, soil: 1.6,
    tall: false, support: false, cool: false,
    companions: ['potato', 'algae'], conflicts: [],
    feeder: 'light', food: 4, oxygen: 1,
  },
  algae: {
    id: 'algae', name: 'Algae', age: 'outpost', sols: 3,
    light: 2.2, water: 4.2, heat: 2.6, soil: 1.2,
    tall: false, support: false, cool: true,
    companions: ['soy'], conflicts: ['potato'],
    feeder: 'medium', food: 3, oxygen: 3,
  },
  glasswheat: {
    id: 'glasswheat', name: 'Glasswheat', age: 'settlement', sols: 5,
    light: 4.2, water: 2.8, heat: 3.2, soil: 2.4,
    tall: true, support: false, cool: false,
    companions: ['soy'], conflicts: ['potato'],
    feeder: 'heavy', food: 8, oxygen: 1,
  },
};

export const STOCK_CAPS = {
  power: 80, water: 60, oxygen: 80, food: 80, regolith: 80, metals: 40,
};

export const RAISE = {
  solar: { metals: 4, regolith: 6, age: 'outpost', name: 'Solar Array' },
  greenhouse: { metals: 3, regolith: 4, water: 4, age: 'outpost', name: 'Greenhouse' },
  water: { metals: 4, regolith: 4, age: 'outpost', name: 'Water Extractor' },
  depot: { metals: 3, regolith: 5, age: 'outpost', name: 'Depot bunk' },
  machine: { metals: 6, regolith: 4, age: 'settlement', name: 'Workshop' },
  lab: { metals: 6, regolith: 4, food: 4, age: 'settlement', name: 'Research Lab' },
};

const SCRIPT = [
  { sol: 3, id: 'supply' },
  { sol: 5, id: 'warning' },
  { sol: 6, id: 'storm' },
  { sol: 12, id: 'flare' },
  { sol: 16, id: 'fault' },
  { sol: 20, id: 'supply' },
];

const LATER = ['storm', 'flare', 'fault', 'supply'];

export class ColonyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ColonyError';
    this.code = code;
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

function log(state, tone, text) {
  state.events = [{ tone, text }, ...(state.events || [])].slice(0, 24);
}

export function emptyCell() {
  return { crop: null, progress: 0, fatigue: 0, lastCrop: null, nextCrop: null, replant: true, score: 0 };
}

export function createColony() {
  return {
    age: 'outpost',
    research: 0,
    harvests: 0,
    stormsSurvived: 0,
    stormsFailed: 0,
    popCooldown: 0,
    stocks: { power: 22, water: 30, oxygen: 42, food: 18, regolith: 22, metals: 14 },
    caps: { ...STOCK_CAPS },
    grid: Array.from({ length: BED_COUNT }, () => emptyCell()),
    colonists: [
      { id: 'ada', name: 'Ada', job: 'farming' },
      { id: 'ben', name: 'Ben', job: 'mining' },
    ],
    event: null,
    fired: [],
    buildFocus: null,
  };
}

export function housingOf(state) {
  let beds = 2;
  if (state.built?.depot) beds += 2;
  if (state.colony?.age === 'settlement') beds += 2;
  return beds;
}

export function siteOf(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  return {
    row,
    col,
    light: row === 0 ? 4.6 : 3.1,
    heat: col < 2 ? 3.5 : 2.3,
    water: 3.2,
    soil: 2.4,
    access: row === 1 ? 1 : 0.25,
    support: col === 0 || col === 3,
  };
}

function fit(have, ideal) {
  const min = Math.max(0, ideal - 1.6);
  if (have >= ideal) return 5;
  if (have >= min) {
    const span = Math.max(0.1, ideal - min);
    return clamp(3 + 2 * ((have - min) / span), 0, 5);
  }
  return clamp(1 + (have / Math.max(0.1, min)) * 2, 0, 5);
}

function neighborIndexes(index) {
  const row = Math.floor(index / BED_COLS);
  const col = index % BED_COLS;
  const out = [];
  if (row > 0) out.push(index - BED_COLS);
  if (row < BED_ROWS - 1) out.push(index + BED_COLS);
  if (col > 0) out.push(index - 1);
  if (col < BED_COLS - 1) out.push(index + 1);
  return out;
}

function adjacency(crop, index, grid) {
  let score = 0;
  for (const ni of neighborIndexes(index)) {
    const otherId = grid[ni]?.crop;
    if (!otherId || !MARS_CROPS[otherId]) continue;
    const other = MARS_CROPS[otherId];
    if (crop.companions.includes(otherId)) score += 0.5;
    if (crop.conflicts.includes(otherId)) score -= 1.2;
    if (crop.tall && other.tall) score -= 0.75;
    if (otherId === crop.id) score -= 0.2;
    if (Math.abs(crop.water - other.water) >= 2) score -= 0.5;
  }
  return clamp(score, -2, 2);
}

function seasonFit(crop, eventId) {
  if (eventId === 'storm') return crop.cool ? 4.4 : 1.8;
  if (eventId === 'flare') return crop.cool ? 2.2 : 4.6;
  return crop.cool ? 3.6 : 4.2;
}

function conditions(state, index) {
  const site = siteOf(index);
  const eventId = state.colony?.event?.id || null;
  let light = site.light;
  let heat = site.heat;
  let water = site.water + (state.built?.water && !state.fault?.water ? 1.2 : 0);
  if (eventId === 'storm') {
    light -= 1.6;
    heat -= 0.8;
  }
  if (eventId === 'flare') {
    light += 0.3;
    heat += 1.4;
  }
  return { light: Math.max(0.4, light), heat: Math.max(0.4, heat), water: Math.max(0.4, water), eventId };
}

/* Score one planted cell. `grid` is the live bed. Fatigue is already on the cell. */
export function scoreCell(state, index, grid = state.colony.grid) {
  const cell = grid[index];
  const crop = cell?.crop ? MARS_CROPS[cell.crop] : null;
  if (!crop) return null;
  const site = siteOf(index);
  const cond = conditions(state, index);
  const soil = Math.max(0.4, site.soil - (cell.fatigue || 0) * 2.5);
  const lightFit = fit(cond.light, crop.light);
  const waterFit = fit(cond.water, crop.water);
  const heatFit = fit(cond.heat, crop.heat);
  const soilFit = fit(soil, crop.soil);
  const accessFit = crop.tall ? 3 : clamp(3 + site.access * 2, 0, 5);
  const supportFit = !crop.support ? 3 : (site.support ? 5 : 1);
  const season = seasonFit(crop, cond.eventId);
  const neighbors = adjacency(crop, index, grid);
  const fatigue = cell.fatigue || 0;
  const core = (lightFit * 2 + waterFit + heatFit + soilFit + accessFit + supportFit + season) / 4;
  const total = clamp(core + neighbors - fatigue * 2, 0, 10);
  return {
    total,
    cropId: crop.id,
    cellIndex: index,
    factors: {
      light: lightFit,
      water: waterFit,
      heat: heatFit,
      soil: soilFit,
      access: accessFit,
      support: supportFit,
      season,
      neighbors,
      fatigue,
    },
  };
}

export function scoreBed(state) {
  const grid = state.colony.grid;
  const cells = [];
  let occupied = 0;
  let sum = 0;
  const kinds = new Set();
  for (let i = 0; i < BED_COUNT; i += 1) {
    const scored = scoreCell(state, i, grid);
    cells.push(scored);
    if (!scored) continue;
    occupied += 1;
    sum += scored.total;
    kinds.add(scored.cropId);
  }
  if (!occupied) return { score: 0, grade: 'F', occupied, cells, diversity: 0 };
  const avg = sum / occupied;
  const fill = 1 - Math.sqrt(occupied / BED_COUNT);
  let diversity = 0;
  if (kinds.size >= 3) diversity = 0.5;
  else if (kinds.size >= 2) diversity = 0.3;
  const score = Math.round(clamp(avg + diversity - fill * 1.5, 0, 10) * 10);
  let grade = 'F';
  if (score >= 90) grade = 'A';
  else if (score >= 75) grade = 'B';
  else if (score >= 60) grade = 'C';
  else if (score >= 45) grade = 'D';
  return { score, grade, occupied, cells, diversity: kinds.size };
}

export function previewPlant(state, index, cropId) {
  const crop = MARS_CROPS[cropId];
  if (!crop) return null;
  const grid = state.colony.grid.map((cell) => ({ ...cell }));
  grid[index] = { ...grid[index], crop: cropId };
  return scoreCell(state, index, grid);
}

function yieldFor(crop, total) {
  return Math.max(1, Math.round(crop.food * (0.5 + total / 10)));
}

function spend(stocks, cost) {
  for (const [key, qty] of Object.entries(cost)) {
    if (qty && (stocks[key] || 0) < qty) return false;
  }
  for (const [key, qty] of Object.entries(cost)) {
    if (qty) stocks[key] -= qty;
  }
  return true;
}

function costText(cost) {
  return Object.entries(cost).filter(([, qty]) => qty).map(([key, qty]) => `${qty} ${key}`).join(', ');
}

function ageRank(age) {
  return age === 'settlement' ? 1 : 0;
}

export function raiseStructure(state, buildingId) {
  const spec = RAISE[buildingId];
  if (!spec) {
    throw new ColonyError('BAD_BUILDING', buildingId === 'reactor'
      ? 'The reactor waits for a later age.'
      : `Nothing to raise: ${buildingId}`);
  }
  if (state.built?.[buildingId]) throw new ColonyError('ALREADY_BUILT', `${spec.name} is already up.`);
  if (ageRank(state.colony.age) < ageRank(spec.age)) {
    throw new ColonyError('AGE_LOCKED', `${spec.name} unlocks at Settlement.`);
  }
  const cost = { ...spec };
  delete cost.age;
  delete cost.name;
  if (!spend(state.colony.stocks, cost)) {
    throw new ColonyError('NEED_STOCKS', `${spec.name} needs ${costText(cost)}.`);
  }
  state.built[buildingId] = true;
  state.colony.buildFocus = buildingId;
  log(state, 'good', `${spec.name} is up. ${spec.age === 'settlement' ? 'Settlement work.' : 'The outpost can use it.'}`);
}

export function plantBed(state, index, cropId) {
  const crop = MARS_CROPS[cropId];
  const cell = state.colony.grid[index];
  if (!crop || !cell) throw new ColonyError('BAD_PLOT', 'That bed or crop is not on the greenhouse grid.');
  if (!state.built?.greenhouse) throw new ColonyError('BUILDING_REQUIRED', 'Raise the greenhouse before planting.');
  if (ageRank(state.colony.age) < ageRank(crop.age)) {
    throw new ColonyError('AGE_LOCKED', `${crop.name} unlocks at Settlement.`);
  }
  if (cell.crop) throw new ColonyError('BED_FULL', 'That bed is already growing. Wait for the harvest, or set the next crop.');
  if ((state.colony.stocks.water || 0) < 1) throw new ColonyError('NEED_WATER', 'Planting takes 1 water.');
  state.colony.stocks.water -= 1;
  cell.crop = cropId;
  cell.progress = 0;
  cell.replant = true;
  cell.nextCrop = null;
  const scored = scoreCell(state, index);
  cell.score = scored ? Math.round(scored.total * 10) / 10 : 0;
  log(state, 'good', `${crop.name} in bed ${index + 1}. Site score ${cell.score.toFixed(1)}.`);
}

export function planBed(state, index, cropId) {
  const cell = state.colony.grid[index];
  if (!cell) throw new ColonyError('BAD_PLOT', 'That bed is not on the grid.');
  if (cropId === 'fallow') {
    cell.nextCrop = 'fallow';
    cell.replant = false;
    log(state, 'info', `Bed ${index + 1} will lie fallow after harvest.`);
    return;
  }
  const crop = MARS_CROPS[cropId];
  if (!crop) throw new ColonyError('BAD_CROP', 'Unknown crop.');
  if (ageRank(state.colony.age) < ageRank(crop.age)) {
    throw new ColonyError('AGE_LOCKED', `${crop.name} unlocks at Settlement.`);
  }
  cell.nextCrop = cropId;
  cell.replant = true;
  log(state, 'info', `Bed ${index + 1} will take ${crop.name} next.`);
}

export function harvestBed(state, index, auto = false) {
  const cell = state.colony.grid[index];
  const crop = cell?.crop ? MARS_CROPS[cell.crop] : null;
  if (!crop) throw new ColonyError('EMPTY_BED', 'Nothing to harvest.');
  if (cell.progress + 1e-6 < crop.sols) throw new ColonyError('NOT_READY', `${crop.name} still has sols left.`);
  const scored = scoreCell(state, index);
  const total = scored?.total || 0;
  const food = yieldFor(crop, total);
  state.colony.stocks.food = clamp(state.colony.stocks.food + food, 0, state.colony.caps.food);
  state.colony.stocks.oxygen = clamp(state.colony.stocks.oxygen + (crop.oxygen || 0), 0, state.colony.caps.oxygen);
  state.colony.harvests += 1;
  const add = crop.feeder === 'heavy' ? 0.3 : crop.feeder === 'light' ? 0.08 : 0.18;
  const rotated = cell.lastCrop && cell.lastCrop !== crop.id ? 0.12 : 0;
  cell.fatigue = clamp((cell.fatigue || 0) + add - rotated, 0, 0.9);
  cell.lastCrop = crop.id;
  cell.crop = null;
  cell.progress = 0;
  cell.score = 0;
  log(state, 'good', `${auto ? 'The farmer harvests' : 'Harvested'} ${crop.name} from bed ${index + 1}: +${food} food.`);
  const next = cell.nextCrop === 'fallow' ? null : (cell.nextCrop || (cell.replant !== false ? cell.lastCrop : null));
  cell.nextCrop = null;
  if (next && MARS_CROPS[next] && state.colony.stocks.water >= 1 && state.built?.greenhouse) {
    state.colony.stocks.water -= 1;
    cell.crop = next;
    const again = scoreCell(state, index);
    cell.score = again ? Math.round(again.total * 10) / 10 : 0;
    log(state, 'info', `Bed ${index + 1} replanted with ${MARS_CROPS[next].name}. Fatigue ${cell.fatigue.toFixed(2)}.`);
  }
}

export function assignColonist(state, colonistId, job) {
  if (!JOBS.includes(job)) throw new ColonyError('BAD_JOB', 'Jobs are farming, mining, building, and research.');
  const person = state.colony.colonists.find((c) => c.id === colonistId);
  if (!person) throw new ColonyError('BAD_CREW', 'That colonist is not in the outpost.');
  person.job = job;
  log(state, 'info', `${person.name} is on ${job}.`);
}

export function mendFault(state, buildingId) {
  const event = state.colony.event;
  if (!event || event.id !== 'fault' || event.buildingId !== buildingId) {
    throw new ColonyError('NO_FAULT', 'Nothing is faulted there.');
  }
  const builders = state.colony.colonists.filter((c) => c.job === 'building').length;
  if (!builders) throw new ColonyError('NEED_BUILDER', 'Assign a builder to clear the fault.');
  finishEvent(state);
  log(state, 'good', 'The builder clears the fault.');
}

export function ageGates(state) {
  const colony = state.colony;
  const missing = [];
  if ((colony.stormsSurvived || 0) < 1) missing.push('survive a dust storm');
  if ((colony.harvests || 0) < 1) missing.push('harvest the greenhouse');
  if ((colony.stocks.food || 0) < 12) missing.push('store 12 food');
  if (colony.colonists.length < 3) missing.push('house a third colonist');
  if (!state.built?.solar) missing.push('raise the solar array');
  if (!state.built?.greenhouse) missing.push('raise the greenhouse');
  if (!state.built?.depot) missing.push('raise the depot bunk');
  if ((colony.research || 0) < 4) missing.push('reach 4 research');
  return { ready: missing.length === 0 && colony.age === 'outpost', missing };
}

export function advanceAge(state) {
  if (state.colony.age === 'settlement') throw new ColonyError('AGE_DONE', 'Jezero is already a settlement.');
  const gates = ageGates(state);
  if (!gates.ready) throw new ColonyError('AGE_LOCKED', `Settlement still needs: ${gates.missing.join(', ')}.`);
  state.colony.age = 'settlement';
  log(state, 'good', 'The outpost is a settlement. The workshop, the lab, and glasswheat are open.');
}

function growingCount(colony) {
  return colony.grid.filter((cell) => cell.crop).length;
}

function applyInstant(state, id) {
  const stocks = state.colony.stocks;
  const caps = state.colony.caps;
  if (id === 'supply') {
    stocks.water = clamp(stocks.water + 8, 0, caps.water);
    stocks.food = clamp(stocks.food + 6, 0, caps.food);
    stocks.metals = clamp(stocks.metals + 3, 0, caps.metals);
    log(state, 'good', 'Supply drop on the pad: water, food, and a crate of metal.');
    return;
  }
  if (id === 'warning') {
    log(state, 'warn', 'A dust front shows on the satellite. Solar wants to be up before it hits.');
  }
}

function startEvent(state, id) {
  if (id === 'supply' || id === 'warning') {
    applyInstant(state, id);
    return;
  }
  const names = { storm: 'Dust storm', flare: 'Solar flare', fault: 'Equipment fault' };
  const sols = id === 'storm' || id === 'fault' ? 2 : 1;
  const event = { id, name: names[id], solsLeft: sols, breached: false, buildingId: null };
  if (id === 'fault') {
    const target = state.built?.water ? 'water' : (state.built?.solar ? 'solar' : 'habitat');
    event.buildingId = target;
    state.fault[target] = true;
    log(state, 'warn', `Equipment fault: the ${RAISE[target]?.name || target} is down until a builder clears it.`);
  } else if (id === 'storm') {
    log(state, 'warn', 'Dust storm. Lamps dim, solar sags, and oxygen costs more.');
  } else {
    log(state, 'warn', 'Solar flare. The warm row spikes and the grid browns out.');
  }
  state.colony.event = event;
}

function finishEvent(state) {
  const event = state.colony.event;
  if (!event) return;
  if (event.id === 'storm') {
    if (event.breached || state.colony.stocks.oxygen < 8) {
      state.colony.stormsFailed += 1;
      log(state, 'warn', 'The storm passed, but oxygen fell through. The settlement clock does not count it.');
    } else {
      state.colony.stormsSurvived += 1;
      log(state, 'good', 'The dust settles. The outpost held oxygen.');
    }
  }
  if (event.id === 'fault' && event.buildingId) state.fault[event.buildingId] = false;
  state.colony.event = null;
}

function tickEvent(state) {
  const event = state.colony.event;
  if (!event) return;
  event.solsLeft -= 1;
  if (event.solsLeft <= 0) finishEvent(state);
}

function plannedFor(sol) {
  const scripted = SCRIPT.find((entry) => entry.sol === sol);
  if (scripted) return scripted.id;
  if (sol < 21 || (sol - 21) % 5 !== 0) return null;
  return LATER[Math.floor((sol - 21) / 5) % LATER.length];
}

function pullScript(state) {
  const id = plannedFor(state.sol);
  if (!id) return;
  const key = `${state.sol}:${id}`;
  if (state.colony.fired.includes(key)) return;
  if (state.colony.event && id !== 'supply' && id !== 'warning') return;
  state.colony.fired.push(key);
  startEvent(state, id);
}

function workCrew(state) {
  const colony = state.colony;
  const farmers = colony.colonists.filter((c) => c.job === 'farming').length;
  const miners = colony.colonists.filter((c) => c.job === 'mining').length;
  const researchers = colony.colonists.filter((c) => c.job === 'research').length;
  const builders = colony.colonists.filter((c) => c.job === 'building').length;
  const storm = colony.event?.id === 'storm';
  if (farmers) {
    colony.grid.forEach((cell, index) => {
      const crop = cell.crop ? MARS_CROPS[cell.crop] : null;
      if (!crop || cell.progress < crop.sols) return;
      harvestBed(state, index, true);
    });
  }
  if (miners) {
    const regolith = (storm ? 2 : 4) * miners;
    const metals = miners;
    colony.stocks.regolith = clamp(colony.stocks.regolith + regolith, 0, colony.caps.regolith);
    colony.stocks.metals = clamp(colony.stocks.metals + metals, 0, colony.caps.metals);
  }
  colony.research += 1;
  if (researchers) colony.research += 2 * researchers;
  if (researchers && state.built?.lab && !state.fault?.lab) colony.research += 1;
  if (builders && colony.event?.id === 'fault') {
    finishEvent(state);
    log(state, 'good', 'A builder clears the fault before the sol is out.');
  }
  colony.grid.forEach((cell) => {
    if (cell.crop) return;
    cell.fatigue = clamp((cell.fatigue || 0) - 0.15, 0, 0.9);
    cell.score = 0;
  });
}

function growBeds(state) {
  const colony = state.colony;
  const farmers = colony.colonists.filter((c) => c.job === 'farming').length;
  const brownout = colony.stocks.power <= 0;
  colony.grid.forEach((cell, index) => {
    const crop = cell.crop ? MARS_CROPS[cell.crop] : null;
    if (!crop || cell.progress >= crop.sols) return;
    const scored = scoreCell(state, index);
    const total = scored?.total || 0;
    cell.score = Math.round(total * 10) / 10;
    let rate = farmers > 0 ? 1 + Math.min(2, farmers - 1) * 0.15 + total / 50 : 0.35;
    if (brownout) rate *= 0.5;
    cell.progress = Math.min(crop.sols, cell.progress + rate);
  });
}

function economy(state) {
  const colony = state.colony;
  const eventId = colony.event?.id;
  const pop = colony.colonists.length;
  const growing = growingCount(colony);
  const solarUp = state.built?.solar && !state.fault?.solar;
  const waterUp = state.built?.water && !state.fault?.water;
  let powerGen = solarUp ? (eventId === 'storm' ? 3 : 8) : 0;
  if (eventId === 'flare' && powerGen) powerGen = Math.max(1, Math.floor(powerGen * 0.4));
  const powerUse = 2 + pop + (state.built?.greenhouse ? 1 : 0) + (waterUp ? 1 : 0);
  const brownout = colony.stocks.power <= 0;
  let oxygenGen = state.fault?.habitat ? 1 : 4;
  if (state.built?.greenhouse && growing) oxygenGen += 2;
  let oxygenUse = pop * 2 + (eventId === 'storm' ? 4 : 0) + (brownout && eventId === 'storm' ? 8 : 0);
  const waterGen = waterUp ? (eventId === 'storm' ? 2 : 6) : 0;
  const waterUse = pop + (growing ? 1 : 0);
  const foodUse = pop;
  colony.stocks.power = clamp(colony.stocks.power + powerGen - powerUse, 0, colony.caps.power);
  colony.stocks.oxygen = clamp(colony.stocks.oxygen + oxygenGen - oxygenUse, 0, colony.caps.oxygen);
  colony.stocks.water = clamp(colony.stocks.water + waterGen - waterUse, 0, colony.caps.water);
  colony.stocks.food = clamp(colony.stocks.food - foodUse, 0, colony.caps.food);
  if (eventId === 'storm' && colony.stocks.oxygen < 8) colony.event.breached = true;
  if (colony.stocks.food <= 0) log(state, 'warn', 'The pantry is empty. Births wait on a harvest.');
}

function population(state) {
  const colony = state.colony;
  if (colony.popCooldown > 0) colony.popCooldown -= 1;
  if (colony.event?.id === 'storm') return;
  if (colony.popCooldown > 0) return;
  if (colony.colonists.length >= housingOf(state)) return;
  if (colony.stocks.food < 12 || colony.stocks.oxygen < 16 || colony.stocks.water < 6) return;
  const name = CREW_NAMES[colony.colonists.length - 2] || `Crew ${colony.colonists.length + 1}`;
  const id = `crew-${colony.colonists.length + 1}`;
  const farmers = colony.colonists.some((c) => c.job === 'farming');
  colony.colonists.push({ id, name, job: farmers ? 'research' : 'farming' });
  colony.popCooldown = 2;
  log(state, 'good', `${name} joins the outpost. Population ${colony.colonists.length}, housing ${housingOf(state)}.`);
}

/* One colony sol. The engine calls this when its sol counter steps. */
export function colonySol(state) {
  if (!state.colony) return;
  tickEvent(state);
  pullScript(state);
  workCrew(state);
  growBeds(state);
  economy(state);
  population(state);
}

export function colonyReport(state) {
  if (!state?.colony) return null;
  const gates = ageGates(state);
  const bed = scoreBed(state);
  const event = state.colony.event;
  let next = 'Raise solar, the greenhouse, and the depot bunk.';
  if (state.colony.age === 'settlement') next = 'Settlement age. Workshop, lab, and glasswheat are open.';
  else if (gates.ready) next = 'The settlement gate is open.';
  else if (gates.missing.length) next = `Still to do: ${gates.missing[0]}.`;
  return {
    age: state.colony.age,
    sol: state.sol,
    population: state.colony.colonists.length,
    housing: housingOf(state),
    research: state.colony.research,
    harvests: state.colony.harvests,
    stormsSurvived: state.colony.stormsSurvived,
    stocks: state.colony.stocks,
    caps: state.colony.caps,
    event: event ? { id: event.id, name: event.name, solsLeft: event.solsLeft, buildingId: event.buildingId } : null,
    bed,
    ageReady: gates.ready,
    missing: gates.missing,
    next,
    grid: state.colony.grid.map((cell, index) => ({
      index,
      crop: cell.crop,
      progress: cell.progress,
      need: cell.crop ? MARS_CROPS[cell.crop].sols : 0,
      fatigue: cell.fatigue,
      score: cell.score,
      factors: cell.crop ? scoreCell(state, index)?.factors || null : null,
    })),
    colonists: state.colony.colonists.map((c) => ({ ...c })),
  };
}

function cleanJob(job) {
  return JOBS.includes(job) ? job : 'farming';
}

export function cleanColony(raw) {
  const base = createColony();
  if (!raw || typeof raw !== 'object') return base;
  const cropIds = Object.keys(MARS_CROPS);
  const grid = Array.from({ length: BED_COUNT }, (_, index) => {
    const cell = Array.isArray(raw.grid) ? raw.grid[index] : null;
    const crop = cropIds.includes(cell?.crop) ? cell.crop : null;
    const next = cell?.nextCrop === 'fallow' || cropIds.includes(cell?.nextCrop) ? cell.nextCrop : null;
    return {
      crop,
      progress: crop ? clamp(cell.progress, 0, 40) : 0,
      fatigue: clamp(cell?.fatigue, 0, 0.9),
      lastCrop: cropIds.includes(cell?.lastCrop) ? cell.lastCrop : null,
      nextCrop: next,
      replant: cell?.replant !== false,
      score: clamp(cell?.score, 0, 10),
    };
  });
  const colonists = [];
  const seen = new Set();
  if (Array.isArray(raw.colonists)) {
    for (const person of raw.colonists) {
      if (!person || typeof person.id !== 'string' || !person.id || seen.has(person.id)) continue;
      seen.add(person.id);
      colonists.push({
        id: person.id.slice(0, 24),
        name: typeof person.name === 'string' && person.name.trim() ? person.name.trim().slice(0, 16) : 'Crew',
        job: cleanJob(person.job),
      });
      if (colonists.length >= 6) break;
    }
  }
  const eventIds = new Set(['storm', 'flare', 'fault']);
  let event = null;
  if (raw.event && eventIds.has(raw.event.id)) {
    event = {
      id: raw.event.id,
      name: typeof raw.event.name === 'string' ? raw.event.name.slice(0, 40) : raw.event.id,
      solsLeft: clamp(raw.event.solsLeft, 0, 4),
      breached: !!raw.event.breached,
      buildingId: typeof raw.event.buildingId === 'string' ? raw.event.buildingId.slice(0, 24) : null,
    };
  }
  const stocks = { ...base.stocks };
  for (const key of Object.keys(stocks)) stocks[key] = clamp(raw.stocks?.[key], 0, STOCK_CAPS[key]);
  return {
    age: raw.age === 'settlement' ? 'settlement' : 'outpost',
    research: clamp(raw.research, 0, 100000),
    harvests: clamp(raw.harvests, 0, 100000),
    stormsSurvived: clamp(raw.stormsSurvived, 0, 1000),
    stormsFailed: clamp(raw.stormsFailed, 0, 1000),
    popCooldown: clamp(raw.popCooldown, 0, 10),
    stocks,
    caps: { ...STOCK_CAPS },
    grid,
    colonists: colonists.length ? colonists : base.colonists,
    event,
    fired: Array.isArray(raw.fired) ? raw.fired.filter((id) => typeof id === 'string').slice(-40) : [],
    buildFocus: typeof raw.buildFocus === 'string' ? raw.buildFocus.slice(0, 24) : null,
  };
}
