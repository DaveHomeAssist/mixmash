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
//   - empires/index.html #empires-engine           (build, .wasm and .data hashes)
//   - empires/index.html aoe2-clone.js?v=          (?v= and integrity on the loader)
//   - sw.js VERSION + 1                            (returning visitors refetch
//                                                   the precached shell/page)
// The page is the only file that names the build, so a cached shell.js cannot
// disagree with it; shell.js refuses to run files that miss these hashes.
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

/** Subresource Integrity form of a file's SHA-256, as browsers compare it. */
export function integrity(buf) {
  return `sha256-${createHash('sha256').update(buf).digest('base64')}`;
}

const RELEASE_RE = /(<script type="application\/json" id="empires-engine">)([^<]*)(<\/script>)/;
const LOADER_RE = /aoe2-clone\.js\?v=[^"'\s>]+" integrity="([^"]*)"/;

/** { build, js, wasm, data } as index.html names them, or null. */
export function pageRelease(src) {
  const block = src.match(RELEASE_RE);
  const loader = src.match(LOADER_RE);
  return block && loader ? { ...JSON.parse(block[2]), js: loader[1] } : null;
}

export function pageBuilds(src) {
  return [...src.matchAll(/aoe2-clone\.js\?v=([^"'\s>]+)/g)].map((m) => m[1]);
}

export function swVersion(src) {
  const m = src.match(/const VERSION = 'v(\d+)';/);
  return m ? Number(m[1]) : null;
}

export function setPageRelease(src, { build, js, wasm, data }) {
  if (pageBuilds(src).length !== 1) throw new Error('index.html: expected exactly one aoe2-clone.js?v= tag');
  if (!pageRelease(src)) throw new Error('index.html: #empires-engine block or loader integrity not found');
  return src
    .replace(LOADER_RE, () => `aoe2-clone.js?v=${build}" integrity="${js}"`)
    .replace(RELEASE_RE, (_, open, __, close) => open + JSON.stringify({ build, wasm, data }) + close);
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
  const sri = {};
  for (const f of ENGINE_FILES) {
    const buf = readFileSync(join(from, f));
    copyFileSync(join(from, f), join(assets, f));
    files[f] = { bytes: buf.length, sha256: sha256(buf) };
    sri[f.split('.').pop()] = integrity(buf);
  }
  const manifest = { build, source: 'aoe2-clone', run: Number(run), artifact: artifact ? Number(artifact) : null, files };
  writeFileSync(join(assets, 'engine.json'), JSON.stringify(manifest, null, 2) + '\n');

  const pagePath = join(root, 'empires/index.html');
  writeFileSync(pagePath, setPageRelease(readFileSync(pagePath, 'utf8'), { build, ...sri }));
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
