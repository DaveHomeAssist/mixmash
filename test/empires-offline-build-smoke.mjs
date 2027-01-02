// EMPIRES never runs a mix of engine builds (QUEUE.md Q-013).
// The .js glue, .wasm and .data only work as one aoe2-clone build. These checks
// publish two builds to the same origin and drop the network at each point of
// the update, through the real service worker. Every load must end in one
// complete build or in the recovery message.
// Usage: node test/empires-offline-build-smoke.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { launchOptions, repoRoot, stubCloudflareAnalytics } from './static-server.mjs';
import { ENGINE_FILES, release, sha256 } from '../empires/tools/release-engine.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' };
const tmp = mkdtempSync(join(tmpdir(), 'empires-offline-'));

// Two runnable builds with different bytes: the shipped engine plus an inert
// tail (a comment, an empty wasm custom section, unused package bytes).
function makeDeploy(name, build) {
  const root = join(tmp, name);
  const from = join(tmp, `${name}-web-build`);
  mkdirSync(from);
  cpSync(join(repoRoot, 'empires'), join(root, 'empires'), { recursive: true });
  cpSync(join(repoRoot, 'sw.js'), join(root, 'sw.js'));
  const tail = {
    'aoe2-clone.js': Buffer.from(`\n;window.__engineJs='${name}';\n`),
    'aoe2-clone.wasm': Buffer.from([0, 4, 3, ...Buffer.from(name)]),
    'aoe2-clone.data': Buffer.from(name),
  };
  for (const f of ENGINE_FILES) {
    writeFileSync(join(from, f), Buffer.concat([readFileSync(join(repoRoot, 'empires/assets', f)), tail[f]]));
  }
  release({ root, from, build, run: 1 });
  return { name, root, ids: Object.fromEntries(ENGINE_FILES.map((f) => [sha256(readFileSync(join(from, f))), name])) };
}
const deploys = { old: makeDeploy('old', 'aaaaaaa'), new: makeDeploy('new', 'bbbbbbb') };
const builds = { ...deploys.old.ids, ...deploys.new.ids };

let live = deploys.old;
let dropped = () => false;
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (dropped(path)) { request.socket.destroy(); return; }
  const file = path.endsWith('/') ? `${path}index.html` : path;
  for (const root of [live.root, repoRoot]) {
    try {
      const body = readFileSync(join(root, file));
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
      response.end(body);
      return;
    } catch { /* next root */ }
  }
  response.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/empires/`;
const browser = await chromium.launch(launchOptions());

// Loads the page and reports which build each engine part came from.
async function load(context) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('loading').style.display === 'none'
    || !document.getElementById('load-error').hidden, null, { timeout: 60000 }).catch(() => {});
  const seen = await page.evaluate(async () => ({
    started: document.getElementById('loading').style.display === 'none',
    message: document.getElementById('load-error').hidden ? '' : document.getElementById('load-error').textContent,
    js: window.__engineJs || null,
    wasm: await window.__parts.wasm, data: await window.__parts.data,
  }));
  await page.close();
  return { ...seen, wasm: builds[seen.wasm] || null, data: builds[seen.data] || null };
}

// A returning player: the old build is cached and the worker is in control.
async function returningPlayer() {
  live = deploys.old;
  dropped = () => false;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await stubCloudflareAnalytics(context);
  await context.addInitScript(() => {
    const hex = async (buffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))]
      .map((b) => b.toString(16).padStart(2, '0')).join('');
    window.__parts = {};
    const realFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await realFetch(...args);
      const part = /aoe2-clone\.(wasm|data)/.exec(String(args[0].url || args[0]));
      if (part) window.__parts[part[1]] = response.clone().arrayBuffer().then(hex);
      return response;
    };
  });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.close();
  const first = await load(context);
  assert.deepEqual([first.started, first.js, first.wasm, first.data], [true, 'old', 'old', 'old'], 'the old build loads online');
  return context;
}

// The worker file itself stays out of reach after the deploy, so the old
// worker and its cache are still in charge: the state that used to mix builds.
const swHeld = (path) => path === '/sw.js';
const offline = () => true;
const without = (...names) => (path) => swHeld(path) || names.some((name) => path.endsWith(name));

const cases = [
  ['offline before the update', 'old', [offline], 'old'],
  ['network drops after the page and shell', 'new', [without(...ENGINE_FILES)], 'recovery'],
  ['network drops after the engine script', 'new', [without('.wasm', '.data')], 'recovery'],
  ['network drops after the wasm', 'new', [without('.data')], 'recovery'],
  ['only the wasm is lost', 'new', [without('.wasm')], 'recovery'],
  ['new page with the old cached shell', 'new', [without('/shell.js')], 'new'],
  ['new page, old cached shell, wasm lost', 'new', [without('/shell.js', '.wasm')], 'recovery'],
  ['old cached page, then the network returns', 'new', [without('/empires/')], 'recovery'],
  ['old cached page, then only the script gets through', 'new', [without('/empires/', '.wasm', '.data')], 'recovery'],
  ['complete update, then offline', 'new', [swHeld, offline], 'new'],
  ['interrupted update, then online again', 'new', [without('.wasm', '.data'), swHeld], 'new'],
];

const failures = [];
try {
  for (const [name, deploy, steps, expected] of cases) {
    const context = await returningPlayer();
    live = deploys[deploy];
    let seen;
    for (const step of steps) { dropped = step; seen = await load(context); }
    await context.close();
    const parts = [seen.js, seen.wasm, seen.data];
    const ok = expected === 'recovery'
      ? !seen.started && /reload/i.test(seen.message)
      : seen.started && parts.every((part) => part === expected);
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: expected ${expected}; started=${seen.started} js=${parts[0]} wasm=${parts[1]} data=${parts[2]} message="${seen.message}"`);
    if (!ok) failures.push(name);
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  rmSync(tmp, { recursive: true, force: true });
}
assert.deepEqual(failures, [], 'every interrupted update ends in one complete build or the recovery message');
console.log('EMPIRES offline builds: one complete build or the recovery message in every case.');
