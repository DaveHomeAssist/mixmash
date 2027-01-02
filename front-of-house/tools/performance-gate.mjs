// Paired CI regression limits; these are change-detection tolerances, not device frame-rate targets.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { summarize } from './performance-stats.mjs';

export const BASELINE = '841269997a2b4b112871b7560abf1c8670e850de';
// Dave, Dec 8 2026: CPU p95 floor raised from 1 ms to 2 ms, and frame p95 on the crowd groups is
// advisory (reported, never failing). Tiny CPU values (about 1 ms) moved by 1 ms between paired
// runs on unchanged renderer code. frameMean stays enforced for every group; frameP95 stays
// enforced for the empty groups.
export const LIMITS = Object.freeze({ frameMean: { ratio: 1.25, floorMs: 8 }, frameP95: { ratio: 1.25, floorMs: 8 }, cpuP95: { ratio: 1.5, floorMs: 2 } });
// The Festival live-services scene has its own pin: the commit that introduced per-stage queues and a
// crew of separate workers. Earlier renderers cannot draw that fixture. Same limits as above.
export const LIVE_BASELINE = '5354772043198a6a2d9fc7302fc9b6e271f99f3d';
export const LIVE_SCENE = 'festival-live-crowd';
const isAdvisory = (groupId, metric) => metric === 'frameP95' && groupId.endsWith('-crowd');
function judge(id, name, before, after) {
  const limit = Math.max(before * LIMITS[name].ratio, before + LIMITS[name].floorMs), pass = after <= limit;
  return { baselineMs: before, candidateMs: after, limitMs: limit, pass, ...(isAdvisory(id, name) ? { advisory: true, warning: !pass } : {}) };
}
const viewports = [[1440, 900], [375, 812], [2560, 720]];
const hash = value => createHash('sha256').update(value).digest('hex');
const median = values => [...values].sort((a, b) => a - b)[1];
const sourceFiles = ['package-lock.json', 'front-of-house/lot-assets.json', 'front-of-house/engine.mjs', 'front-of-house/data.mjs', 'front-of-house/lot-camera.mjs', 'front-of-house/lot-models.mjs', 'front-of-house/lot-renderer.mjs', 'front-of-house/lot-presentation.mjs', 'front-of-house/tools/performance-stats.mjs', 'test/front-of-house-performance.mjs'];

export function validateReport(report, rawById, fixtures) {
  assert.equal(report.mode, 'renderer diagnostic baseline', 'Quick windows cannot establish a gate');
  assert.ok(report.finishedAt); assert.equal(report.source.dirty, false); assert.deepEqual(report.errors, []);
  const p = report.protocol;
  for (const [key, value] of Object.entries({ warmupMs: 10000, measurementMs: 30000, repeats: 3, requestedDpr: 1, headless: true, requestedBackend: 'software', reducedMotion: 'no-preference', shadows: '1024 PCFSoft', antialias: true, adaptiveQuality: false })) assert.deepEqual(p[key], value, key);
  assert.deepEqual(p.viewports, viewports); assert.ok([0, 20].includes(p.faultCpuMs || 0));
  assert.equal(report.ci?.provider, 'github-actions'); assert.equal(report.ci.runnerClass, 'ubuntu-24.04');
  for (const key of ['runId', 'attempt', 'image', 'imageVersion']) assert.ok(report.ci[key] && report.ci[key] !== 'unknown', key);
  assert.equal(report.runs.length, 18); const ids = new Set();
  for (const [width, height] of viewports) for (const sceneName of ['empty', 'crowd']) for (let repeat = 1; repeat <= 3; repeat++) ids.add(`${width}x${height}-${sceneName}-${repeat}`);
  for (const r of report.runs) {
    assert.ok(ids.delete(r.id), `Missing or duplicate window ${r.id}`);
    assert.equal(r.id, `${r.viewport.width}x${r.viewport.height}-${r.sceneName}-${r.repeat}`);
    assert.equal(r.valid, true); assert.deepEqual(r.errors, []); assert.deepEqual(r.violations, []);
    assert.equal(r.environment.browserDpr, 1); assert.equal(r.environment.effectiveDpr, 1);
    assert.deepEqual(r.environment.backing, r.viewport); assert.match(r.environment.renderer, /SwiftShader/i);
    const raw = rawById[r.id]; assert.ok(raw, `Missing raw window ${r.id}`);
    assert.equal(raw.unchanged, true); assert.equal(raw.status.state, 'ready'); assert.equal(raw.finalVisibility, 'visible'); assert.deepEqual(raw.violations, []);
    assert.ok(raw.end - raw.start >= 30000); assert.equal(r.elapsedMs, raw.end - raw.start);
    assert.equal(raw.frames.length, raw.submissions.length); assert.ok(raw.frames.every(n => n > 0));
    assert.deepEqual(summarize(raw.frames), r.frame); assert.deepEqual(summarize(raw.submissions), r.cpuSubmission);
    assert.ok(Math.abs(r.frame.elapsedMs - r.elapsedMs) < 0.01, 'Frames must span the complete window');
    assert.equal(raw.quality.dpr, 1); assert.deepEqual(raw.quality.backing, r.viewport);
    if (p.venue === 'lot' && p.decorativeBackdrop) assert.ok(raw.quality.environment?.fixedScale !== undefined, 'Declared decorative backing is missing');
    if (raw.quality.environment?.fixedScale !== undefined) {
      assert.equal(raw.quality.environment.fixedScale, 0.5, 'Decorative scale changed');
      assert.equal(raw.quality.environment.adaptive, false);
      assert.deepEqual(raw.quality.environment.backing, { width: Math.ceil(r.viewport.width / 2), height: Math.ceil(r.viewport.height / 2) });
    }
    assert.equal(raw.quality.motion, true);
    assert.equal(raw.quality.representativeGuests, r.sceneName === 'crowd' ? 150 : 0);
    assert.equal(raw.quality.representedAttendance, r.sceneName === 'crowd' ? 150 : 0);
    assert.deepEqual(raw.quality, r.finalQuality);
  }
  assert.equal(ids.size, 0); assert.equal(fixtures.empty.scene.crowd, 0); assert.equal(fixtures.crowd.scene.crowd, 150);
  return report;
}

export function compareReports(baseline, candidate, baselineFixtures, candidateFixtures, { fault = false } = {}) {
  assert.equal(baseline.source.commit, BASELINE, 'Pinned baseline changed; recalibration required');
  assert.equal(baseline.protocol.faultCpuMs || 0, 0);
  assert.equal(candidate.protocol.faultCpuMs || 0, fault ? 20 : 0, 'Unexpected diagnostic injection');
  assert.deepEqual(candidate.ci, baseline.ci, 'Pair must run in the same CI job/run/image');
  for (const key of ['platform', 'architecture', 'kernel', 'cpu', 'cpuCount', 'memoryBytes']) assert.deepEqual(candidate.host[key], baseline.host[key], key);
  assert.equal(candidate.browser, baseline.browser, 'Browser changed; explicit calibration required');
  assert.equal(candidate.source.sha256?.['front-of-house/tools/performance-stats.mjs'], baseline.source.sha256?.['front-of-house/tools/performance-stats.mjs'], 'Camera path/reporting source changed; recalibration required');
  assert.deepEqual(candidate.protocol.launchArgs, baseline.protocol.launchArgs);
  for (const scene of ['empty', 'crowd']) assert.deepEqual(candidateFixtures[scene].scene, baselineFixtures[scene].scene, 'Rendered fixture changed; explicit calibration required');
  for (const r of candidate.runs) {
    const b = baseline.runs.find(x => x.id === r.id); assert.ok(b);
    assert.equal(r.environment.renderer, b.environment.renderer);
    for (const key of ['backing', 'dpr', 'motion', 'representativeGuests', 'representedAttendance', 'objects']) assert.deepEqual(r.finalQuality[key], b.finalQuality[key], `Quality changed: ${key}`);
  }
  const groups = [];
  for (const [width, height] of viewports) for (const scene of ['empty', 'crowd']) {
    const select = r => r.runs.filter(x => x.viewport.width === width && x.viewport.height === height && x.sceneName === scene);
    const a = select(baseline), b = select(candidate); assert.equal(a.length, 3); assert.equal(b.length, 3);
    const getters = { frameMean: r => r.frame.meanMs, frameP95: r => r.frame.p95Ms, cpuP95: r => r.cpuSubmission.p95Ms };
    const id = `${width}x${height}-${scene}`;
    const metrics = Object.fromEntries(Object.entries(getters).map(([name, get]) => {
      return [name, judge(id, name, median(a.map(get)), median(b.map(get)))];
    }));
    groups.push({ id, metrics, pass: Object.values(metrics).every(x => x.advisory || x.pass) });
  }
  return { baseline: baseline.source.commit, candidate: candidate.source.commit, ci: candidate.ci, fault, limits: LIMITS, groups, pass: groups.every(g => g.pass) };
}

export async function loadEvidence(directory, checkout) {
  const report = JSON.parse(await readFile(resolve(directory, 'report.json'), 'utf8'));
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim(), report.source.commit);
  // The pinned historical baseline predates the decorative environment module.
  const expectedSources = [...sourceFiles];
  if (existsSync(resolve(checkout, 'front-of-house/lot-environment.mjs'))) expectedSources.push('front-of-house/lot-environment.mjs');
  assert.deepEqual(Object.keys(report.source.sha256).sort(), expectedSources.sort());
  for (const path of expectedSources) assert.equal(hash(await readFile(resolve(checkout, path))), report.source.sha256[path], `Source digest: ${path}`);
  const fixtures = {}, raw = {};
  for (const scene of ['empty', 'crowd']) {
    const bytes = await readFile(resolve(directory, `${scene}-fixture.json`)); assert.equal(hash(bytes), report.fixtureSha256[scene]); fixtures[scene] = JSON.parse(bytes);
  }
  for (const r of report.runs) {
    assert.match(r.id, /^\d+x\d+-(empty|crowd)-[123]$/);
    const bytes = await readFile(resolve(directory, `${r.id}-raw.json`)); assert.equal(hash(bytes), r.rawSha256, `Raw digest: ${r.id}`); raw[r.id] = JSON.parse(bytes);
  }
  validateReport(report, raw, fixtures); return { report, fixtures };
}

// One report holds both checkouts, measured alternately in one browser session.
export function compareLive(report, { fault = false } = {}) {
  assert.equal(report.mode, 'paired live renderer windows', 'Quick windows cannot establish a gate');
  assert.ok(report.finishedAt); assert.deepEqual(report.errors, []);
  assert.equal(report.source.baseline.commit, LIVE_BASELINE, 'Pinned live baseline changed; recalibration required');
  assert.equal(report.source.baseline.dirty, false); assert.equal(report.source.candidate.dirty, false);
  for (const [key, value] of Object.entries({ warmupMs: 10000, measurementMs: 30000, repeats: 3 })) assert.equal(report.protocol[key], value, key);
  assert.deepEqual(report.protocol.viewports, viewports);
  assert.equal(report.protocol.faultCpuMs, fault ? 20 : 0, 'Unexpected diagnostic injection');
  assert.equal(report.fixtureSha256.candidate, report.fixtureSha256.baseline, 'Live fixture changed; explicit calibration required');
  assert.equal(report.runs.length, 18);
  const groups = viewports.map(([width, height]) => {
    const select = side => {
      const runs = report.runs.filter(r => r.side === side && r.viewport.width === width && r.viewport.height === height);
      assert.deepEqual(runs.map(r => r.repeat).sort(), [1, 2, 3], `${side} ${width}x${height} windows`);
      for (const r of runs) {
        assert.equal(r.valid, true, `${r.id}: ${r.failure}`); assert.match(r.renderer, /SwiftShader/i);
        assert.deepEqual(summarize(r.raw.frames), r.frame); assert.deepEqual(summarize(r.raw.submissions), r.cpuSubmission);
        assert.ok(r.raw.end - r.raw.start >= 30000);
      }
      return runs;
    };
    const before = select('baseline'), after = select('candidate');
    for (const r of after) assert.deepEqual(r.drawn, before[0].drawn, 'Drawn guests, crew or backing changed; explicit calibration required');
    const id = `${width}x${height}-${LIVE_SCENE}`, getters = { frameMean: r => r.frame.meanMs, frameP95: r => r.frame.p95Ms, cpuP95: r => r.cpuSubmission.p95Ms };
    const metrics = Object.fromEntries(Object.entries(getters).map(([name, get]) => [name, judge(id, name, median(before.map(get)), median(after.map(get)))]));
    return { id, metrics, pass: Object.values(metrics).every(x => x.advisory || x.pass) };
  });
  return { baseline: report.source.baseline.commit, candidate: report.source.candidate.commit, ci: report.ci, fault, limits: LIMITS, groups, pass: groups.every(g => g.pass) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === '--live') {
    const [directory, output, flag] = process.argv.slice(3);
    assert.ok(directory && output && (!flag || flag === '--expect-fault'), 'Expected --live, report directory, output and optional --expect-fault');
    finish(compareLive(JSON.parse(await readFile(resolve(directory, 'report.json'), 'utf8')), { fault: flag === '--expect-fault' }), output, flag);
  } else {
  const [baselineDir, candidateDir, baselineRoot, candidateRoot, output, flag] = process.argv.slice(2);
  assert.ok(baselineDir && candidateDir && baselineRoot && candidateRoot && output && (!flag || flag === '--expect-fault'), 'Expected baseline/candidate directories, checkouts, output and optional --expect-fault');
  const baseline = await loadEvidence(baselineDir, baselineRoot), candidate = await loadEvidence(candidateDir, candidateRoot);
  const result = compareReports(baseline.report, candidate.report, baseline.fixtures, candidate.fixtures, { fault: flag === '--expect-fault' });
  finish(result, output, flag);
  }
}

function finish(result, output, flag) {
  writeFileSync(output, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  for (const g of result.groups) for (const [name, m] of Object.entries(g.metrics)) {
    if (m.advisory && m.warning) console.error(`warning (advisory, not failing): ${g.id} ${name} baseline ${m.baselineMs.toFixed(2)} ms, candidate ${m.candidateMs.toFixed(2)} ms, limit ${m.limitMs.toFixed(2)} ms`);
  }
  if (flag === '--expect-fault') assert.equal(result.pass, false, 'Intentional slowdown did not fail the measured budget');
  else assert.equal(result.pass, true, 'Measured renderer regression exceeds the declared limits');
}
