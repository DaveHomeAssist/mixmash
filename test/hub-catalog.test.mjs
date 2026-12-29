/** Public catalog integrity and publication boundaries. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { playableGames, studio } from '../src/hub/catalog.mjs';
const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
test('the seven browser games have real routes, bounded images and recorded claims', async () => {
  assert.deepEqual(playableGames.map(g => g.route), ['/play/', '/front-of-house/', '/pitch/', '/hockey-havoc/', '/mars/', '/garden/', '/empires/']);
  assert.equal(new Set(playableGames.map(g => g.id)).size, playableGames.length);
  const evidence = await read('docs/HOMEPAGE_EVIDENCE.md');
  for (const game of playableGames) {
    assert.match(await read(`${game.route.slice(1)}index.html`), /<html/i);
    assert.ok((await stat(new URL(`assets/previews/${game.image}`, root))).size < 160000);
    assert.ok(evidence.includes(`## ${game.evidence}`), `${game.name}: evidence owner`);
    assert.ok(game.controls && game.players && game.saving && game.verified);
    assert.ok(!/[—]/.test(JSON.stringify(game)), `${game.name}: no em dash`);
  }
});
test('generated static catalog cannot drift and keeps the requested copy', async () => {
  execFileSync(process.execPath, ['src/hub/build.mjs', '--check'], { cwd: root, stdio: 'pipe' });
  const html = await read('index.html');
  assert.ok(html.includes(`<title>${studio.title}</title>`));
  assert.equal(studio.title, 'MixMash Studio | Free Browser Games');
  assert.equal(studio.note, 'Every game here is playable now. Each card shows how far along it is.');
  assert.ok(html.includes(studio.note));
  assert.ok(!/[—]|&mdash;|&#8212;/.test(html));
  assert.equal((html.match(/class="play-link"/g) || []).length, 7);
  assert.ok(!html.includes('/src/kit/pwa.js'), 'do not precache game runtimes during a first homepage visit');
});
test('FOH approval affects discovery only, not indexing or game saves', async () => {
  assert.match(await read('front-of-house/index.html'), /name="robots" content="noindex/);
  assert.ok(!(await read('sitemap.xml')).includes('/front-of-house/'));
  assert.match(await read('front-of-house/README.md'), /signed off the first playable for homepage promotion on 2026-10-05/);
  const script = await read('src/hub/app.js');
  assert.ok(!script.includes('localStorage.clear'));
  // The only key the homepage may delete is its own expired "Continue" marker.
  assert.deepEqual(script.match(/localStorage\.removeItem\([^)]*\)/g), ['localStorage.removeItem(LAST_GAME_KEY)']);
  assert.match(script, /const LAST_GAME_KEY = 'mm\.lastGame';/);
  const sw = await read('sw.js');
  for (const file of ['src/hub/style.css', 'src/hub/app.js', ...playableGames.map(g => `assets/previews/${g.image}`)]) assert.ok(sw.includes(`'./${file}'`));
});
test('detail artwork resolves from each game record without using another game cover', async () => {
  const html = await read('index.html');
  for (const game of playableGames) {
    const asset = `/assets/covers/${game.cover}`;
    assert.ok((await stat(new URL(asset.slice(1), root))).size > 0, `${game.name}: detail artwork exists`);
    const section = html.match(new RegExp(`<section class="view detail-view[^>]*data-game-detail="${game.id}"[\\s\\S]*?</section>`))?.[0];
    assert.ok(section?.includes(`src="${asset}"`), `${game.name}: detail artwork follows its record`);
    assert.ok(section.includes(`href="${game.route}"`), `${game.name}: play destination follows its record`);
  }
  const frontOfHouse = playableGames.find(game => game.id === 'front-of-house');
  assert.equal(frontOfHouse.cover, 'foh.jpg');
  assert.match(frontOfHouse.coverAlt, /Front of House 3D Build view/);
});
// File names and alt text cannot show that a cover holds the right picture: foh.jpg once held the MIXMASH
// poster, and the mars, empires and pitch covers were once swapped (#145, #153). Each hash below is an
// image that was opened and matched to its game. After changing a cover, open it, check the game, then
// record its new hash here.
const reviewedCovers = {
  'mixmash': 'e0771e4560a5bb2ec17de10e7b87b3eecfd530e5fc28ec52e785d95d21277828',
  'front-of-house': '160fe975c89b4017ff45fe2cff243ba0ec6092628e84c2e3e6e8f590d08f3535',
  'pitch': '17a00ed6ea32ca003212713e0778bdcda9387272c6179af55a97a3141e4d8d50',
  'hockey-havoc': '880e5d5191d19b2f5a3da51cef01b85dc44e82877b2e70532fce6833f28a0eda',
  'mars': 'd80c253738ecbd2cdf07b32d9db1c88174e1dee31025a0908398d1a9e28856a0',
  'garden': '87007256a9da04d74aa3b7118b3a7914a1d4410c0b559df1cac62d1e281b098c',
  'empires': '8beba08c1740410aa3ab31665acd6fc8cbd6d0e731b762cc3c1eb287bcfc6c76',
};
test('each detail cover is the picture reviewed for that game', async () => {
  assert.deepEqual(Object.keys(reviewedCovers).sort(), playableGames.map(g => g.id).sort(), 'every playable game has a reviewed cover');
  const wrong = [];
  for (const game of playableGames) {
    const hash = createHash('sha256').update(await readFile(new URL(`assets/covers/${game.cover}`, root))).digest('hex');
    if (hash === reviewedCovers[game.id]) continue;
    const owner = Object.keys(reviewedCovers).find(id => reviewedCovers[id] === hash);
    wrong.push(`${game.name}: assets/covers/${game.cover} ${owner ? `is the ${owner} cover` : 'is not the picture reviewed for this game'}`);
  }
  assert.deepEqual(wrong, []);
});
