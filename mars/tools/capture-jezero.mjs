/* Headless Jezero frames for the style review and the draw-call budget.
   Desktop 1280x800 and phone 390x844 at deviceScaleFactor 2, SwiftShader.
   Low tier is the phone capture. Art bytes stay 0: the scene is procedural. */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { launchOptions, startStaticServer } from '../../test/static-server.mjs';
import { BUDGETS } from '../view3d/presentation.mjs';

const outDir = process.argv[2] || '/opt/cursor/artifacts';
const reportPath = new URL('../view3d/budget-report.json', import.meta.url);
const { origin, close } = await startStaticServer();
const browser = await chromium.launch(launchOptions());
const shots = [];

async function shoot({ name, width, height, dpr, quality, storm, camera = 'close', loop = false }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
  });
  const page = await context.newPage();
  const query = new URLSearchParams({ quality });
  if (storm) query.set('storm', '1');
  await page.goto(`${origin}/mars/?${query}`, { waitUntil: 'load' });
  await page.click('#startButton');
  await page.waitForFunction(() => window.__mars3d && document.getElementById('isoBoard')?.dataset.view === '3d', null, { timeout: 30000 });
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
    for (let i = 0; i < 8; i += 1) {
      command('plantBed', { plotIndex: i, cropId: i % 2 === 0 ? 'potato' : 'soy' });
    }
    command('assign', { colonistId: 'ada', job: 'farming' });
    command('assign', { colonistId: 'ben', job: 'mining' });
    if (opts.loop) {
      for (let sol = 0; sol < 3; sol += 1) {
        now += TICKS_PER_SOL * TICK_MS;
        state = applyCommand(state, { id: `pulse-${now}`, type: 'pulse' }, now).state;
      }
    }
    if (opts.storm) {
      state.colony.event = { id: 'storm', name: 'Dust storm', solsLeft: 2, breached: false };
    }
    state.lastTickAt = Date.now();
    window.__marsSnap = true;
    window.__marsTest.setState(state);
  }, { storm: !!storm, loop });
  await page.evaluate((preset) => window.__mars3d.setCamera(preset), camera);
  await page.waitForTimeout(250);
  const stats = await page.evaluate(() => window.__mars3d.stats());
  const file = `${outDir}/${name}.png`;
  await page.screenshot({ path: file });
  await context.close();
  const limit = quality === 'low' ? BUDGETS.lowDraws : BUDGETS.highDraws;
  return {
    name,
    file: `${name}.png`,
    viewport: `${width}x${height}@${dpr}x`,
    quality,
    storm: !!storm,
    camera,
    calls: stats.calls,
    triangles: stats.triangles,
    points: stats.points,
    geometries: stats.geometries,
    textures: stats.textures,
    artBytes: stats.artBytes,
    drawLimit: limit,
    withinDrawBudget: stats.calls <= limit,
    withinArtBudget: stats.artBytes <= BUDGETS.artBytes,
  };
}

try {
  await mkdir(outDir, { recursive: true });
  shots.push(await shoot({ name: 'jezero-desktop-wide', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'wide' }));
  shots.push(await shoot({ name: 'jezero-desktop', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'close' }));
  shots.push(await shoot({ name: 'jezero-desktop-storm-wide', width: 1280, height: 800, dpr: 1, quality: 'high', storm: true, camera: 'wide' }));
  shots.push(await shoot({ name: 'jezero-desktop-storm', width: 1280, height: 800, dpr: 1, quality: 'high', storm: true, camera: 'close' }));
  shots.push(await shoot({ name: 'jezero-phone-wide', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'wide' }));
  shots.push(await shoot({ name: 'jezero-phone', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'close' }));
  shots.push(await shoot({ name: 'loop-desktop', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'greenhouse', loop: true }));
  shots.push(await shoot({ name: 'loop-desktop-storm', width: 1280, height: 800, dpr: 1, quality: 'high', camera: 'greenhouse', loop: true, storm: true }));
  shots.push(await shoot({ name: 'loop-phone', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'greenhouse', loop: true }));
  shots.push(await shoot({ name: 'loop-phone-storm', width: 390, height: 844, dpr: 2, quality: 'low', camera: 'greenhouse', loop: true, storm: true }));
  const report = {
    title: 'Jezero 3D budget',
    description: 'Headless SwiftShader frames of the procedural Jezero crater. Draw calls include shadow passes on the high tier. Art bytes are zero because meshes are vertex-coloured and Three.js is a vendored script, not a texture payload.',
    measuredAt: new Date().toISOString(),
    renderer: 'three.js 0.184.0 WebGL, NeutralToneMapping, procedural vertex colours',
    shots,
  };
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  const failed = shots.filter((shot) => !shot.withinDrawBudget || !shot.withinArtBudget);
  if (failed.length) {
    console.error('Budget exceeded', failed);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await close();
}
