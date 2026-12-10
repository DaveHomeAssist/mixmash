#!/usr/bin/env node
// EMPIRES engine release: moves the aoe2-clone loader, binary and data package
// into empires/assets/ as one unit and points every cache tag at that build.
//
//   node empires/tools/release-engine.mjs --from <unzipped web-build dir> \
//     --build <aoe2-clone short sha> --run <ci run id> [--artifact <id>]
//
// What changes together, so a returning browser can never pair an old .wasm or
// .data with a newer .js (or a new shell with an old engine):
//   - empires/assets/aoe2-clone.{js,wasm,data}   copied from --from
//   - empires/assets/engine.json                  build, run, bytes, sha256
//   - empires/assets/shell.js EMPIRES_ENGINE_BUILD  (?v= on .wasm and .data)
//   - empires/index.html aoe2-clone.js?v=          (?v= on the loader)
//   - sw.js VERSION + 1                            (returning visitors refetch
//                                                   the precached shell/page)
// test/empires-engine.test.mjs fails if any of these disagree.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ENGINE_FILES = ['aoe2-clone.js', 'aoe2-clone.wasm', 'aoe2-clone.data'];
const BUILD_RE = /^[0-9a-f]{7,40}$/;

export function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

export function shellBuild(src) {
  const m = src.match(/var EMPIRES_ENGINE_BUILD = '([^']*)';/);
  return m ? m[1] : null;
}

export function pageBuilds(src) {
  return [...src.matchAll(/aoe2-clone\.js\?v=([^"'\s>]+)/g)].map((m) => m[1]);
}

export function swVersion(src) {
  const m = src.match(/const VERSION = 'v(\d+)';/);
  return m ? Number(m[1]) : null;
}

export function setShellBuild(src, build) {
  if (shellBuild(src) === null) throw new Error('shell.js: EMPIRES_ENGINE_BUILD not found');
  return src.replace(/var EMPIRES_ENGINE_BUILD = '[^']*';/, `var EMPIRES_ENGINE_BUILD = '${build}';`);
}

export function setPageBuild(src, build) {
  if (pageBuilds(src).length !== 1) throw new Error('index.html: expected exactly one aoe2-clone.js?v= tag');
  return src.replace(/aoe2-clone\.js\?v=[^"'\s>]+/, `aoe2-clone.js?v=${build}`);
}

export function bumpSw(src) {
  const v = swVersion(src);
  if (v === null) throw new Error("sw.js: const VERSION = 'vN' not found");
  return src.replace(/const VERSION = 'v\d+';/, `const VERSION = 'v${v + 1}';`);
}

export function release({ root, from, build, run, artifact = null }) {
  if (!BUILD_RE.test(build || '')) throw new Error('--build must be the aoe2-clone commit sha (7+ hex chars)');
  if (!/^\d+$/.test(String(run || ''))) throw new Error('--run must be the aoe2-clone CI run id that made the files');
  for (const f of ENGINE_FILES) {
    if (!existsSync(join(from, f))) throw new Error(`${f} missing from ${from}; ship all three files or none`);
  }
  const assets = join(root, 'empires/assets');
  const files = {};
  for (const f of ENGINE_FILES) {
    const buf = readFileSync(join(from, f));
    copyFileSync(join(from, f), join(assets, f));
    files[f] = { bytes: buf.length, sha256: sha256(buf) };
  }
  const manifest = { build, source: 'aoe2-clone', run: Number(run), artifact: artifact ? Number(artifact) : null, files };
  writeFileSync(join(assets, 'engine.json'), JSON.stringify(manifest, null, 2) + '\n');

  const shellPath = join(assets, 'shell.js');
  writeFileSync(shellPath, setShellBuild(readFileSync(shellPath, 'utf8'), build));
  const pagePath = join(root, 'empires/index.html');
  writeFileSync(pagePath, setPageBuild(readFileSync(pagePath, 'utf8'), build));
  const swPath = join(root, 'sw.js');
  const swSrc = readFileSync(swPath, 'utf8');
  writeFileSync(swPath, bumpSw(swSrc));
  return { manifest, sw: `v${swVersion(swSrc) + 1}` };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key.startsWith('--') || argv[i + 1] === undefined) throw new Error(`bad argument near ${key}`);
    out[key.slice(2)] = argv[i + 1];
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (!args.from) throw new Error('--from <web-build dir> is required');
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
    const from = resolve(args.from);
    if (!statSync(from).isDirectory()) throw new Error(`${from} is not a directory`);
    const { manifest, sw } = release({ root, from, build: args.build, run: args.run, artifact: args.artifact });
    console.log(`engine ${manifest.build} (run ${manifest.run}) -> empires/assets, cache ${sw}`);
    for (const [f, info] of Object.entries(manifest.files)) console.log(`  ${f} ${info.bytes} B ${info.sha256.slice(0, 12)}`);
    console.log('Next: npm run admin:index, add the CHANGELOG line, npm test, smoke:mobile.');
  } catch (err) {
    console.error(`release-engine: ${err.message}`);
    process.exit(1);
  }
}
