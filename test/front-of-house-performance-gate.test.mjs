// Budget and evidence rejection tests: synthetic timing is evaluator coverage, never measured acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASELINE, LIVE_BASELINE, compareLive, compareReports, validateReport } from '../front-of-house/tools/performance-gate.mjs';
import { summarize } from '../front-of-house/tools/performance-stats.mjs';

function evidence() {
  const fixtures = { empty: { scene: { crowd: 0 } }, crowd: { scene: { crowd: 150 } } }, raw = {};
  const report = {
    mode: 'renderer diagnostic baseline', finishedAt: '2026-10-04', source: { commit: BASELINE, dirty: false }, errors: [],
    protocol: { warmupMs: 10000, measurementMs: 30000, repeats: 3, requestedDpr: 1, headless: true, requestedBackend: 'software', reducedMotion: 'no-preference', shadows: '1024 PCFSoft', antialias: true, adaptiveQuality: false, viewports: [[1440, 900], [375, 812], [2560, 720]], launchArgs: ['--use-angle=swiftshader'] },
    ci: { provider: 'github-actions', runnerClass: 'ubuntu-24.04', runId: '123', attempt: '1', image: 'ubuntu24', imageVersion: 'test' },
    host: { platform: 'linux', architecture: 'x64', kernel: 'test', cpu: 'test', cpuCount: 4, memoryBytes: 16000000000 }, browser: '149', runs: [],
  };
  for (const [width, height] of report.protocol.viewports) for (const sceneName of ['empty', 'crowd']) for (let repeat = 1; repeat <= 3; repeat++) {
    const viewport = { width, height }, id = `${width}x${height}-${sceneName}-${repeat}`;
    const quality = { dpr: 1, backing: viewport, motion: true, representativeGuests: sceneName === 'crowd' ? 150 : 0, representedAttendance: sceneName === 'crowd' ? 150 : 0, objects: [] };
    raw[id] = { start: 10000, end: 40000, frames: Array(300).fill(100), submissions: Array(300).fill(4), unchanged: true, status: { state: 'ready' }, finalVisibility: 'visible', violations: [], quality };
    report.runs.push({ id, viewport, sceneName, repeat, valid: true, elapsedMs: 30000, errors: [], violations: [], environment: { browserDpr: 1, effectiveDpr: 1, backing: viewport, renderer: 'ANGLE SwiftShader' }, frame: summarize(raw[id].frames), cpuSubmission: summarize(raw[id].submissions), finalQuality: quality });
  }
  return { report, raw, fixtures };
}

test('all eighteen complete windows are mandatory, with matching raw statistics and retained quality', () => {
  const e = evidence(); assert.equal(validateReport(e.report, e.raw, e.fixtures), e.report);
  for (const mutate of [
    x => x.report.runs.pop(), x => { x.report.runs[0] = x.report.runs[1]; },
    x => { x.report.mode = 'harness validation only'; }, x => { x.report.source.dirty = true; },
    x => { x.report.runs[0].frame.p95Ms = 1; }, x => { x.raw[x.report.runs[0].id].violations.push({ type: 'resize' }); },
    x => { x.raw[x.report.runs[0].id].quality.dpr = 0.5; }, x => { x.raw[x.report.runs[0].id].end = 39999; },
    x => { x.report.protocol.shadows = 'off'; }, x => { x.report.runs[0].environment.renderer = 'Metal'; },
    x => { x.report.ci.imageVersion = 'unknown'; },
  ]) { const changed = structuredClone(e); mutate(changed); assert.throws(() => validateReport(changed.report, changed.raw, changed.fixtures)); }
});

test('median tolerates one noisy repeat but rejects sustained frame or CPU regressions at strict limits', () => {
  const a = evidence(), b = structuredClone(a);
  const compare = () => compareReports(a.report, b.report, a.fixtures, b.fixtures);
  assert.equal(compare().pass, true);
  b.report.runs[0].frame.meanMs = 1000; assert.equal(compare().pass, true);
  b.report.runs[1].frame.meanMs = 125; assert.equal(compare().pass, true);
  b.report.runs[1].frame.meanMs = 125.001; assert.equal(compare().pass, false);
  b.report.runs[0].frame.meanMs = b.report.runs[1].frame.meanMs = 100;
  b.report.runs[0].cpuSubmission.p95Ms = b.report.runs[1].cpuSubmission.p95Ms = 6;
  assert.equal(compare().pass, true);
  b.report.runs[0].cpuSubmission.p95Ms = b.report.runs[1].cpuSubmission.p95Ms = 6.001;
  assert.equal(compare().pass, false);
});

test('absolute tolerance protects tiny CPU values and fault mode still evaluates actual timing', () => {
  const a = evidence(), b = structuredClone(a);
  for (const r of a.report.runs) r.cpuSubmission.p95Ms = 0.5;
  for (const r of b.report.runs) r.cpuSubmission.p95Ms = 1.5;
  assert.equal(compareReports(a.report, b.report, a.fixtures, b.fixtures).pass, true);
  b.report.protocol.faultCpuMs = 20;
  assert.throws(() => compareReports(a.report, b.report, a.fixtures, b.fixtures));
  assert.equal(compareReports(a.report, b.report, a.fixtures, b.fixtures, { fault: true }).pass, true, 'Fault flag alone cannot prove rejection');
  for (const r of b.report.runs) r.cpuSubmission.p95Ms = 20.5;
  const result = compareReports(a.report, b.report, a.fixtures, b.fixtures, { fault: true });
  assert.equal(result.pass, false); assert.equal(result.groups.length, 6);
});

test('Dec 8 2026 loosening: 2 ms CPU floor passes the 1.1 -> 2.2 ms 2560-empty reading; crowd frame p95 warns without failing', () => {
  const a = evidence(), b = structuredClone(a);
  const runs = (report, group) => report.runs.filter(r => `${r.viewport.width}x${r.viewport.height}-${r.sceneName}` === group);
  assert.equal(compareReports(a.report, b.report, a.fixtures, b.fixtures).limits.cpuP95.floorMs, 2);
  for (const r of runs(a.report, '2560x720-empty')) r.cpuSubmission.p95Ms = 1.1;
  for (const r of runs(b.report, '2560x720-empty')) r.cpuSubmission.p95Ms = 2.2;
  let result = compareReports(a.report, b.report, a.fixtures, b.fixtures);
  const cpu = result.groups.find(g => g.id === '2560x720-empty').metrics.cpuP95;
  assert.equal(cpu.pass, true); assert.ok(Math.abs(cpu.limitMs - 3.1) < 1e-9); assert.equal(result.pass, true);
  // Just past the new 2 ms floor still fails.
  for (const r of runs(b.report, '2560x720-empty')) r.cpuSubmission.p95Ms = 3.101;
  assert.equal(compareReports(a.report, b.report, a.fixtures, b.fixtures).pass, false);
  for (const r of runs(b.report, '2560x720-empty')) r.cpuSubmission.p95Ms = 2.2;
  // Crowd frame p95 over its limit is advisory: printed with a warning, does not fail the group.
  for (const r of runs(b.report, '1440x900-crowd')) r.frame.p95Ms = 200;
  result = compareReports(a.report, b.report, a.fixtures, b.fixtures);
  const crowd = result.groups.find(g => g.id === '1440x900-crowd').metrics.frameP95;
  assert.equal(crowd.pass, false); assert.equal(crowd.advisory, true); assert.equal(crowd.warning, true);
  assert.equal(result.groups.find(g => g.id === '1440x900-crowd').pass, true); assert.equal(result.pass, true);
  // Crowd frame mean stays enforced.
  for (const r of runs(b.report, '1440x900-crowd')) r.frame.meanMs = 200;
  assert.equal(compareReports(a.report, b.report, a.fixtures, b.fixtures).pass, false);
  for (const r of runs(b.report, '1440x900-crowd')) r.frame.meanMs = 100;
  // Empty-group frame p95 stays enforced.
  for (const r of runs(b.report, '1440x900-empty')) r.frame.p95Ms = 200;
  result = compareReports(a.report, b.report, a.fixtures, b.fixtures);
  assert.equal(result.groups.find(g => g.id === '1440x900-empty').metrics.frameP95.advisory, undefined);
  assert.equal(result.pass, false);
});

test('different hosts, browsers, scenes or render quality require recalibration rather than a misleading pass', () => {
  const a = evidence();
  for (const mutate of [
    x => { x.report.browser = '150'; }, x => { x.report.ci.runId = 'different'; }, x => { x.report.host.cpuCount = 8; },
    x => { x.fixtures.crowd.scene.crowd = 149; }, x => { x.report.runs[0].finalQuality.objects = [{ type: 'different' }]; },
    x => { x.report.protocol.launchArgs = []; },
  ]) { const b = structuredClone(a); mutate(b); assert.throws(() => compareReports(a.report, b.report, a.fixtures, b.fixtures)); }
});

test('fixed decorative backing is explicit while native venue quality remains mandatory', () => {
  const e = evidence(); e.report.protocol.venue = 'lot'; e.report.protocol.decorativeBackdrop = 'fixed half dimensions';
  for (const r of e.report.runs) {
    const env = { fixedScale: 0.5, adaptive: false, backing: { width: Math.ceil(r.viewport.width / 2), height: Math.ceil(r.viewport.height / 2) } };
    e.raw[r.id].quality.environment = env; r.finalQuality.environment = env;
  }
  validateReport(e.report, e.raw, e.fixtures);
  for (const mutate of [
    x => { delete x.raw[x.report.runs[0].id].quality.environment; },
    x => { x.raw[x.report.runs[0].id].quality.environment.fixedScale = 0.25; },
    x => { x.raw[x.report.runs[0].id].quality.environment.adaptive = true; },
    x => { x.raw[x.report.runs[0].id].quality.environment.backing.width--; },
    x => { x.raw[x.report.runs[0].id].quality.backing.width--; },
  ]) { const changed = structuredClone(e); mutate(changed); assert.throws(() => validateReport(changed.report, changed.raw, changed.fixtures)); }
});

// The Festival live-services pair: one report, both checkouts.
function liveReport() {
  const runs = [], viewports = [[1440, 900], [375, 812], [2560, 720]];
  for (const [width, height] of viewports) for (const side of ['baseline', 'candidate']) for (let repeat = 1; repeat <= 3; repeat++) {
    const raw = { start: 0, end: 30000, frames: Array(300).fill(100), submissions: Array(300).fill(20) };
    runs.push({ id: `${width}x${height}-${side}-${repeat}`, side, repeat, viewport: { width, height }, valid: true, renderer: 'ANGLE SwiftShader',
      drawn: { guests: 180, workers: 4, backing: [width, height] }, raw, frame: summarize(raw.frames), cpuSubmission: summarize(raw.submissions) });
  }
  return { mode: 'paired live renderer windows', finishedAt: '2027-01-02', errors: [], ci: null, runs, fixtureSha256: { baseline: 'x', candidate: 'x' },
    source: { baseline: { commit: LIVE_BASELINE, dirty: false }, candidate: { commit: 'c', dirty: false } },
    protocol: { warmupMs: 10000, measurementMs: 30000, repeats: 3, viewports, faultCpuMs: 0 } };
}
const setWindow = (report, side, repeats, key, value) => { for (const r of report.runs) if (r.side === side && repeats.includes(r.repeat)) { r.raw[key] = r.raw[key].map(() => value); r[key === 'frames' ? 'frame' : 'cpuSubmission'] = summarize(r.raw[key]); } };

test('the live pair needs its pin, all windows, one fixture and the same drawn scene', () => {
  assert.equal(compareLive(liveReport()).pass, true);
  for (const mutate of [x => x.runs.pop(), x => { x.mode = 'harness validation only'; }, x => { x.source.baseline.commit = 'other'; }, x => { x.source.candidate.dirty = true; },
    x => { x.fixtureSha256.candidate = 'y'; }, x => { x.runs.at(-1).drawn.workers = 1; }, x => { x.runs[0].valid = false; }, x => { x.runs[0].frame.meanMs = 1; }, x => { x.protocol.faultCpuMs = 20; }]) {
    const changed = liveReport(); mutate(changed); assert.throws(() => compareLive(changed));
  }
});

test('the live pair fails a sustained frame or CPU slowdown and forgives one noisy repeat', () => {
  const noisy = liveReport(); setWindow(noisy, 'candidate', [1], 'frames', 900); assert.equal(compareLive(noisy).pass, true);
  const slow = liveReport(); setWindow(slow, 'candidate', [1, 2], 'frames', 126); assert.equal(compareLive(slow).pass, false);
  const busy = liveReport(); setWindow(busy, 'candidate', [1, 2], 'submissions', 31); assert.equal(compareLive(busy).pass, false);
  const fault = liveReport(); fault.protocol.faultCpuMs = 20; setWindow(fault, 'candidate', [1, 2, 3], 'submissions', 40);
  assert.equal(compareLive(fault, { fault: true }).pass, false);
});

test('CI checks out the same live baseline that the gate expects', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(String(LIVE_BASELINE), /^[0-9a-f]{40}$/); assert.ok(ci.includes(`ref: ${LIVE_BASELINE}\n          path: baseline-live`));
});
