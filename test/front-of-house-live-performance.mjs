// Paired Festival live-services windows: the pinned baseline checkout and this one draw the same
// lineup-day minutes, alternately, in one browser. Measures the service projection, guest routes and
// 3D renderer together, as the game runs them at 1x. performance-gate.mjs --live applies the limits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir, cpus, loadavg } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { launchOptions, repoRoot, startStaticServer } from './static-server.mjs';
import { summarize, withDeadline } from '../front-of-house/tools/performance-stats.mjs';

const args = process.argv.slice(2), quick = args.includes('--quick'), faultCpuMs = args.includes('--fault-cpu=20') ? 20 : 0;
const baselineArg = args.find(a => a.startsWith('--baseline='));
for (const a of args) if (!['--quick', '--fault-cpu=20', baselineArg].includes(a)) throw new Error(`Unknown argument: ${a}`);
assert.ok(baselineArg, 'Expected --baseline=<checkout>');
const roots = { baseline: join(resolve(baselineArg.slice(11)), '/'), candidate: repoRoot };
const output = process.env.FRONT_OF_HOUSE_PERF_OUTPUT || await mkdtemp(join(tmpdir(), 'foh-live-performance-'));
await mkdir(output, { recursive: true });
assert.equal((await readdir(output)).length, 0, 'Output directory must be empty');
const hash = value => createHash('sha256').update(value).digest('hex');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

// Ten evening minutes of a Festival lineup day, both stages queued, one worker walking at the start.
// Each checkout builds its own copy; the gate refuses a pair whose fixtures differ.
async function fixture(root) {
  const load = file => import(pathToFileURL(join(root, 'front-of-house', file)).href);
  const E = await load('engine.mjs'), D = await load('data.mjs');
  const step = (s, a) => { const r = E.applyAction(s, a); assert.equal(r.error, null, `${a.type}: ${r.error}`); return r.state; };
  let s = [{ type: 'chooseVenue', venueId: 'festival' },
    { type: 'chooseDeal', artistId: 'paper-voltage', deal: 'guarantee', nights: 1, secondId: 'hollow-census', stagePolicy: 1, festivalPolicy: 2, supportPolicy: 1, roomPolicy: 1, curfewPolicy: 1 },
    { type: 'setLayout', objects: [...D.VENUES.festival.starter, ...D.FESTIVAL_SUPPORT_LAYOUT] }, { type: 'confirmBuild' },
    { type: 'setPromotion', price: D.ARTISTS['paper-voltage'].fairPrice, ads: { flyers: 0, social: 300, radio: 300 } },
    { type: 'draftLineup', slots: [{ stage: 'main', start: 750, artistId: 'quiet-tarmac' }, { stage: 'second', start: 780, artistId: 'fennel-district' }] },
    { type: 'confirmPromotion', services: true }].reduce(step, E.createGame(8, { mode: 'sandbox' }));
  s = step(s, { type: 'advanceLive', minute: E.liveIncidentMinute(s) });
  s = step(s, { type: 'respond', responseId: D.INCIDENTS[s.show.incidentId].responses[0].id });
  const from = E.liveClockFor(s).offset + 60;
  s = step(s, { type: 'advanceLive', minute: from });
  s = step(s, { type: 'assignLiveWorker', stage: 'second', station: 'gate' });
  const minutes = [];
  for (let i = 0; i < 10; i++) { minutes.push(E.liveServicesFor(s, { events: true })); if (i < 9) s = step(s, { type: 'advanceLive', minute: from + i + 1 }); }
  const sales = E.showPreview(s).stageAccounts.sales, spec = E.venueSpec(s.venue), sight = E.sightlineTiles(s.venue);
  const scene = { floor: 'festival', objects: s.venue.objects, grid: s.venue.grid, pillars: spec.pillars, density: spec.density, clearSet: [...sight.clear], blockedSet: [...sight.blocked],
    showClear: false, cursor: null, ghost: null, selection: null, crowd: minutes[0].admitted, artistId: 'paper-voltage', performing: false, incident: null, night: true,
    lightTower: s.venue.objects.some(o => o.type === 'lights'), secondaryStage: { artistId: 'hollow-census', booked: true, artist: 'Hollow Census' },
    stageAudience: { main: sales.main.attendance, second: sales.second.attendance }, t: 0 };
  assert.ok(minutes.every(m => m.gate.waiting > 0 && m.lines.length === 2 && m.workers.length > 1), 'The scene needs queues, two stages and a crew');
  return { scene, minutes };
}

const fixtures = { baseline: await fixture(roots.baseline), candidate: await fixture(roots.candidate) };
const bytes = Object.fromEntries(Object.entries(fixtures).map(([k, v]) => [k, JSON.stringify(v)]));
const report = {
  mode: quick ? 'harness validation only' : 'paired live renderer windows', startedAt: new Date().toISOString(),
  source: Object.fromEntries(Object.entries(roots).map(([k, cwd]) => [k, { commit: git(cwd, 'rev-parse', 'HEAD'), dirty: git(cwd, 'status', '--porcelain').length > 0 }])),
  ci: process.env.GITHUB_ACTIONS === 'true' ? { provider: 'github-actions', runnerClass: process.env.FOH_PERF_RUNNER_CLASS, imageVersion: process.env.ImageVersion, runId: process.env.GITHUB_RUN_ID } : null,
  host: { cpu: cpus()[0]?.model, cpuCount: cpus().length },
  protocol: { warmupMs: quick ? 1000 : 10000, measurementMs: quick ? 3000 : 30000, repeats: quick ? 1 : 3, viewports: [[1440, 900], [375, 812], [2560, 720]], faultCpuMs },
  fixtureSha256: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, hash(v)])), runs: [], errors: [],
};
await writeFile(join(output, 'fixture.json'), bytes.candidate);
const save = () => writeFile(join(output, 'report.json'), JSON.stringify(report));
const servers = { baseline: await startStaticServer({ root: roots.baseline }), candidate: await startStaticServer() };
let browser;
try {
  browser = await chromium.launch(launchOptions()); report.browser = browser.version();
  for (const [width, height] of report.protocol.viewports) for (let repeat = 1; repeat <= report.protocol.repeats; repeat++) {
    // Alternate which checkout goes first, so drift on the host does not favour either.
    for (const side of repeat % 2 ? ['baseline', 'candidate'] : ['candidate', 'baseline']) {
      const id = `${width}x${height}-${side}-${repeat}`, run = { id, side, repeat, viewport: { width, height }, load: loadavg()[0], valid: false };
      report.runs.push(run);
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference', serviceWorkers: 'block' }), page = await context.newPage();
      const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      try {
        await page.route('**/__live-performance', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><canvas></canvas>' }));
        await page.goto(`${servers[side].origin}/__live-performance`);
        Object.assign(run, await page.evaluate(async ({ scene, minutes }) => {
          const { createLotRenderer } = await import('/front-of-house/lot-renderer.mjs');
          const { createServiceLayout, projectServiceCrowd } = await import('/front-of-house/service-crowd.mjs');
          const { cameraAt } = await import('/front-of-house/tools/performance-stats.mjs');
          const canvas = document.querySelector('canvas'), layout = createServiceLayout(scene.objects, scene.grid, minutes[0].access);
          window.backend = createLotRenderer(canvas, { venue: scene.floor });
          // One show minute a second, as at 1x. The ten minutes repeat.
          const input = seconds => {
            const services = minutes[Math.floor(seconds) % minutes.length], part = seconds % 1;
            return { ...scene, services, serviceMinute: services.minute + part, serviceProgress: part, t: seconds, serviceCrowd: projectServiceCrowd(layout, services, services.minute + part, part) };
          };
          window.update = seconds => { backend.pause(); backend.setCamera(cameraAt(seconds)); backend.draw(input(seconds)); backend.resume(); };
          const first = input(0); backend.draw(first); backend.preset('wide');
          const gl = canvas.getContext('webgl2'), debug = gl.getExtension('WEBGL_debug_renderer_info');
          return { renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
            drawn: { guests: first.serviceCrowd.actors.length, workers: first.serviceCrowd.workers.length, totals: first.serviceCrowd.totals, backing: [canvas.width, canvas.height] } };
        }, fixtures[side]));
        if (repeat === 1) await page.screenshot({ path: join(output, `${id}.png`) });
        run.raw = await withDeadline(page.evaluate(async ({ warmupMs, measurementMs, faultCpuMs }) => {
          const work = seconds => { update(seconds); if (faultCpuMs) { const until = performance.now() + faultCpuMs; while (performance.now() < until) {} } };
          const loop = (ms, each) => new Promise(done => { let start = null, previous = null; requestAnimationFrame(function frame(t) {
            if (start === null) { start = previous = t; work(0); requestAnimationFrame(frame); return; }
            const cpu = performance.now(); work((t - start) / 1000); each(t - previous, performance.now() - cpu); previous = t;
            if (t - start >= ms) done({ start, end: t }); else requestAnimationFrame(frame);
          }); });
          const frames = [], submissions = [];
          await loop(warmupMs, () => {});
          const span = await loop(measurementMs, (f, c) => { frames.push(f); submissions.push(c); });
          return { ...span, frames, submissions, state: backend.status().state, visible: document.visibilityState };
        }, report.protocol), report.protocol.warmupMs + report.protocol.measurementMs + 60000);
        run.frame = summarize(run.raw.frames); run.cpuSubmission = summarize(run.raw.submissions);
        run.valid = !errors.length && run.raw.state === 'ready' && run.raw.visible === 'visible';
        if (!run.valid) run.failure = errors[0] || `Renderer ${run.raw.state}, page ${run.raw.visible}`;
      } catch (error) { run.failure = error.message; }
      finally { run.errors = errors; await context.close(); await save(); }
      console.log(JSON.stringify({ id, valid: run.valid, frameMean: run.frame?.meanMs, frameP95: run.frame?.p95Ms, cpuP95: run.cpuSubmission?.p95Ms, failure: run.failure }));
    }
  }
} catch (error) { report.errors.push(error.message); throw error; }
finally { await browser?.close(); for (const s of Object.values(servers)) await s.close(); report.finishedAt = new Date().toISOString(); await save(); }
assert.ok(report.runs.every(r => r.valid), 'Invalid live windows retained in report');
console.log(`Saved ${report.runs.length} ${report.mode} to ${output}; drawn ${JSON.stringify(report.runs[0].drawn)}`);
