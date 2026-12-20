/* Report-only Mars check for CI: Jezero 3D frame time and draw counts against the
   Dec 6 budget report, classic map label crowding, and 3D tap targets that sit too
   close together. It never fails the build for a number; it writes
   summary.md and PNGs to the output folder for the job summary and artifact.
   Usage: node mars/tools/jezero-ci-report.mjs <outDir> */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { launchOptions, startStaticServer } from '../../test/static-server.mjs';
import { BUDGETS } from '../view3d/presentation.mjs';
import { closePoints, frameSummary, markdownSummary, overlapPairs } from './jezero-report-lib.mjs';

const outDir = process.argv[2] || 'mars-3d-report';
const FRAME_SAMPLES = 120;
const RENDER_SAMPLES = 20;
const baseline = JSON.parse(await readFile(new URL('../view3d/budget-report.json', import.meta.url), 'utf8'));
const report = { frames: [], labels: [], targets: [], errors: [] };

// Same colony as mars/tools/capture-jezero.mjs, so draw counts compare with its report.
async function seedColony(page, { storm = false, loop = false } = {}) {
  await page.evaluate(async (opts) => {
    const { createState, applyCommand, TICK_MS, TICKS_PER_SOL } = await import('/mars/engine.mjs');
    let now = Date.now();
    let state = createState(now);
    const command = (type, payload = {}) => {
      state = applyCommand(state, { id: `${type}-${Math.random()}`, type, ...payload }, now).state;
    };
    command('raise', { buildingId: 'solar' });
    command('raise', { buildingId: 'greenhouse' });
    command('raise', { buildingId: 'depot' });
    command('raise', { buildingId: 'water' });
    for (let i = 0; i < 8; i += 1) command('plantBed', { plotIndex: i, cropId: i % 2 === 0 ? 'potato' : 'soy' });
    command('assign', { colonistId: 'ada', job: 'farming' });
    command('assign', { colonistId: 'ben', job: 'mining' });
    if (opts.loop) {
      for (let sol = 0; sol < 3; sol += 1) {
        now += TICKS_PER_SOL * TICK_MS;
        state = applyCommand(state, { id: `pulse-${now}`, type: 'pulse' }, now).state;
      }
    }
    if (opts.storm) state.colony.event = { id: 'storm', name: 'Dust storm', solsLeft: 2, breached: false };
    state.lastTickAt = Date.now();
    window.__marsSnap = true;
    window.__marsTest.setState(state);
  }, { storm, loop });
}

async function openPage(browser, origin, { width, height, dpr, query }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  await page.goto(`${origin}/mars/?${new URLSearchParams(query)}`, { waitUntil: 'load' });
  await page.click('#startButton');
  return { context, page };
}

async function jezeroScene(browser, origin, scene) {
  const { context, page } = await openPage(browser, origin, { ...scene, query: { quality: scene.quality, ...(scene.storm ? { storm: '1' } : {}) } });
  try {
    await page.waitForFunction(() => window.__mars3d && document.getElementById('isoBoard')?.dataset.view === '3d', null, { timeout: 30000 });
    await seedColony(page, scene);
    await page.evaluate((preset) => window.__mars3d.setCamera(preset), scene.camera);
    await page.waitForTimeout(500);
    const deltas = await page.evaluate((count) => new Promise((resolve) => {
      const out = [];
      let last = performance.now();
      const step = (time) => {
        out.push(time - last);
        last = time;
        if (out.length > count) resolve(out);
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), FRAME_SAMPLES);
    const measured = await page.evaluate((count) => {
      let stats = null;
      const started = performance.now();
      for (let i = 0; i < count; i += 1) stats = window.__mars3d.stats();
      return { stats, renderMs: (performance.now() - started) / count };
    }, RENDER_SAMPLES);
    const points = await page.evaluate(async () => {
      const { BUILDINGS, NODES } = await import('/mars/engine.mjs');
      const ids = [
        ...BUILDINGS.map((building) => ['building', building.id]),
        ...NODES.filter((node) => (node.regionId || 'landing_basin') === 'landing_basin').map((node) => ['node', node.id]),
      ];
      const width = window.innerWidth;
      const height = window.innerHeight;
      return ids
        .map(([kind, id]) => ({ id: `${kind}:${id}`, at: window.__mars3d.project(kind, id) }))
        .filter(({ at }) => at && !at.behind && at.x >= 0 && at.y >= 0 && at.x <= width && at.y <= height)
        .map(({ id, at }) => ({ id, x: at.x, y: at.y }));
    });
    await page.screenshot({ path: `${outDir}/${scene.name}.png` });
    const limit = scene.quality === 'low' ? BUDGETS.lowDraws : BUDGETS.highDraws;
    report.frames.push({
      name: scene.name,
      ...frameSummary(deltas),
      renderMs: Math.round(measured.renderMs * 10) / 10,
      calls: measured.stats.calls,
      triangles: measured.stats.triangles,
      withinDrawBudget: measured.stats.calls <= limit,
    });
    report.targets.push({ name: scene.name, count: points.length, pairs: closePoints(points) });
  } finally {
    await context.close();
  }
}

// Late game on the classic board: every skill at 99 and every building up, so every
// Landing Basin node and structure label is on the map at once. That is the crowded case.
async function classicScene(browser, origin, scene) {
  const { context, page } = await openPage(browser, origin, { ...scene, query: { view: '2d' } });
  try {
    await page.waitForFunction(() => window.__marsTest && document.querySelector('#isoBoard .map-piece'), null, { timeout: 30000 });
    await page.evaluate(async () => {
      const { createState, BUILDINGS } = await import('/mars/engine.mjs');
      const state = createState(Date.now());
      for (const skill of Object.values(state.skills)) skill.xp = 25 * 98 * 98;
      for (const building of BUILDINGS) state.built[building.id] = true;
      window.__marsTest.setState(state);
    });
    await page.waitForTimeout(300);
    const rects = await page.evaluate(() => [...document.querySelectorAll('#isoBoard .map-piece .label')]
      .map((label) => {
        const box = label.getBoundingClientRect();
        return { id: label.closest('.map-piece')?.dataset.id || label.textContent, left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      })
      .filter((rect) => rect.right - rect.left > 0 && rect.bottom - rect.top > 0));
    await page.screenshot({ path: `${outDir}/${scene.name}.png` });
    report.labels.push({ name: scene.name, count: rects.length, pairs: overlapPairs(rects) });
  } finally {
    await context.close();
  }
}

const JEZERO = [
  { name: 'jezero-desktop', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'close' },
  { name: 'jezero-desktop-wide', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'wide' },
  { name: 'loop-desktop-storm', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'greenhouse', loop: true, storm: true },
  { name: 'jezero-phone', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'close' },
  { name: 'jezero-phone-wide', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'wide' },
];
const CLASSIC = [
  { name: 'classic-desktop', width: 1280, height: 800, dpr: 1 },
  { name: 'classic-phone', width: 390, height: 844, dpr: 2 },
];

await mkdir(outDir, { recursive: true });
const { origin, close } = await startStaticServer();
const browser = await chromium.launch(launchOptions());
try {
  for (const scene of JEZERO) {
    try { await jezeroScene(browser, origin, scene); } catch (error) { report.errors.push({ name: scene.name, message: String(error?.message || error).split('\n')[0] }); }
  }
  for (const scene of CLASSIC) {
    try { await classicScene(browser, origin, scene); } catch (error) { report.errors.push({ name: scene.name, message: String(error?.message || error).split('\n')[0] }); }
  }
} finally {
  await browser.close();
  await close();
}
const summary = markdownSummary(report, baseline);
await writeFile(`${outDir}/summary.md`, summary);
await writeFile(`${outDir}/report.json`, `${JSON.stringify({ measuredAt: new Date().toISOString(), ...report }, null, 2)}\n`);
console.log(summary);
