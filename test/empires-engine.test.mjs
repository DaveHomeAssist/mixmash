// EMPIRES engine release consistency: the three engine files, engine.json and
// every cache tag must name the same aoe2-clone build, so returning browsers
// always load a matching .js/.wasm/.data set (see empires/tools/release-engine.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ENGINE_FILES, integrity, pageRelease, sha256, pageBuilds, swVersion, release,
} from '../empires/tools/release-engine.mjs';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p));
const manifest = JSON.parse(read('empires/assets/engine.json'));

test('engine.json lists exactly the three engine files', () => {
  assert.deepEqual(Object.keys(manifest.files).sort(), [...ENGINE_FILES].sort());
  assert.match(manifest.build, /^[0-9a-f]{7,40}$/);
  assert.ok(Number.isInteger(manifest.run) && manifest.run > 0);
});

test('shipped engine files match engine.json byte for byte', () => {
  for (const f of ENGINE_FILES) {
    const buf = read(`empires/assets/${f}`);
    assert.equal(buf.length, manifest.files[f].bytes, `${f} size`);
    assert.equal(sha256(buf), manifest.files[f].sha256, `${f} sha256`);
  }
});

test('the page names the engine.json build and the hash of each shipped file', () => {
  const page = read('empires/index.html').toString();
  assert.deepEqual(pageBuilds(page), [manifest.build]);
  assert.deepEqual(pageRelease(page), {
    build: manifest.build,
    js: integrity(read('empires/assets/aoe2-clone.js')),
    wasm: integrity(read('empires/assets/aoe2-clone.wasm')),
    data: integrity(read('empires/assets/aoe2-clone.data')),
  });
});

test('the page is the only file that names the build', () => {
  assert.ok(!read('empires/assets/shell.js').toString().includes(manifest.build), 'shell.js must read the build from the page');
});

test('release moves files, manifest, tags and the sw version together', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'empires-release-'));
  mkdirSync(join(tmp, 'empires/assets'), { recursive: true });
  for (const p of ['empires/index.html', 'sw.js']) cpSync(join(root, p), join(tmp, p));
  const from = join(tmp, 'web-build');
  mkdirSync(from);
  for (const f of ENGINE_FILES) writeFileSync(join(from, f), `new ${f}`);
  const before = swVersion(read('sw.js').toString());

  release({ root: tmp, from, build: 'abc1234', run: 42, artifact: 7 });

  const out = JSON.parse(readFileSync(join(tmp, 'empires/assets/engine.json'), 'utf8'));
  assert.equal(out.build, 'abc1234');
  assert.equal(out.artifact, 7);
  for (const f of ENGINE_FILES) {
    assert.equal(readFileSync(join(tmp, 'empires/assets', f), 'utf8'), `new ${f}`);
    assert.equal(out.files[f].sha256, sha256(Buffer.from(`new ${f}`)));
  }
  const page = readFileSync(join(tmp, 'empires/index.html'), 'utf8');
  assert.deepEqual(pageBuilds(page), ['abc1234']);
  assert.deepEqual(pageRelease(page), {
    build: 'abc1234',
    js: integrity(Buffer.from('new aoe2-clone.js')),
    wasm: integrity(Buffer.from('new aoe2-clone.wasm')),
    data: integrity(Buffer.from('new aoe2-clone.data')),
  });
  assert.equal(swVersion(readFileSync(join(tmp, 'sw.js'), 'utf8')), before + 1);
});

test('release refuses a partial engine set', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'empires-release-'));
  const from = join(tmp, 'web-build');
  mkdirSync(from);
  writeFileSync(join(from, 'aoe2-clone.js'), 'only js');
  assert.throws(() => release({ root: tmp, from, build: 'abc1234', run: 42 }), /ship all three files or none/);
  assert.throws(() => release({ root: tmp, from, build: 'main', run: 42 }), /--build/);
});
