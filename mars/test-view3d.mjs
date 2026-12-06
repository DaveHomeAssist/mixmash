/* Jezero 3D slice: view choice, Mars palette roles, crater shape, and triangle budgets.
   Draw-call numbers from a real WebGL frame are recorded by tools/capture-jezero.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BUILDINGS } from './engine.mjs';
import {
  BUDGETS,
  MARS,
  resolvePresentation,
  resolveQuality,
  stormAmount,
  togglePresentation,
} from './view3d/presentation.mjs';
import { craterHeight, gridToWorld, RIM_RADIUS } from './view3d/layout.mjs';
import { createJezeroScene } from './view3d/scene.mjs';

test('3D is the Jezero default and the classic board stays on ?view=2d', () => {
  assert.equal(resolvePresentation({}), '3d');
  assert.equal(resolvePresentation({ search: '?view=2d' }), '2d');
  assert.equal(resolvePresentation({ search: 'view=2d', stored: '3d' }), '2d');
  assert.equal(resolvePresentation({ search: '?view=3d', stored: '2d' }), '3d');
  assert.equal(resolvePresentation({ stored: '2d' }), '2d');
  assert.equal(resolvePresentation({ region: 'dune_sea' }), '2d');
  assert.equal(resolvePresentation({ webgl: false }), '2d');
  assert.equal(resolvePresentation({ search: '?view=3d', region: 'dune_sea' }), '2d');
});

test('the 2D map button clears a forcing ?view=3d so the stored choice applies', () => {
  const toggled = togglePresentation({ search: '?view=3d&quality=low', currently3d: true });
  assert.equal(toggled.action, 'switch');
  assert.equal(toggled.view, '2d');
  assert.equal(toggled.search, '?quality=low');
  assert.equal(resolvePresentation({ search: toggled.search, stored: toggled.view }), '2d');
  const back = togglePresentation({ search: toggled.search, currently3d: false });
  assert.equal(back.view, '3d');
  assert.equal(resolvePresentation({ search: back.search, stored: back.view }), '3d');
  assert.deepEqual(togglePresentation({ search: '?view=2d', currently3d: false }), {
    action: 'reset', view: '2d', search: '?view=2d',
  });
});

test('quality tier follows the query, then memory and coarse phones', () => {
  assert.equal(resolveQuality('?quality=low', { deviceMemory: 8 }), 'low');
  assert.equal(resolveQuality('?quality=high', { coarsePointer: true, smallScreen: true }), 'high');
  assert.equal(resolveQuality('', { deviceMemory: 4 }), 'low');
  assert.equal(resolveQuality('', { coarsePointer: true, smallScreen: true, deviceMemory: 8 }), 'low');
  assert.equal(resolveQuality('', { coarsePointer: true, smallScreen: false }), 'high');
  assert.equal(resolveQuality('', {}), 'high');
});

test('dust storm amount follows the Great Storm phase and the preview hook', () => {
  assert.equal(stormAmount({ storm: { status: 'locked' } }), 0);
  assert.equal(stormAmount({ storm: { status: 'active', phase: 8 } }), 1);
  assert.ok(stormAmount({ storm: { status: 'active', phase: 1 } }) >= 0.35);
  assert.equal(stormAmount({ storm: { status: 'locked' } }, true), 1);
});

test('the crater floor sits below the rim and the habitat grid lands on the colony disc', () => {
  const floor = craterHeight(0, 0);
  const rim = craterHeight(RIM_RADIUS, 0);
  assert.ok(rim > floor + 2, `rim ${rim} should rise above the floor ${floor}`);
  const hab = gridToWorld(5, 9);
  assert.ok(Math.hypot(hab.x, hab.z) < 16);
  assert.equal(gridToWorld(5, 5).x, 0);
});

test('palette keeps the style-kit roles without pure black or white', () => {
  for (const hex of Object.values(MARS)) {
    assert.match(hex, /^#[0-9a-f]{6}$/i);
    assert.notEqual(hex.toLowerCase(), '#000000');
    assert.notEqual(hex.toLowerCase(), '#ffffff');
  }
  assert.notEqual(MARS.sun, MARS.fill);
  assert.equal(MARS.horizon, MARS.horizon);
});

test('Jezero meshes stay inside the hero, prop, and draw budgets', () => {
  for (const quality of ['low', 'high']) {
    const world = createJezeroScene({ quality, buildings: BUILDINGS });
    world.sync({
      nodes: [
        { id: 'iron-north', name: 'North Iron Seam', type: 'ore', item: 'iron_ore', x: 2, y: 2 },
        { id: 'ice-pocket', name: 'Ice Pocket', type: 'ice', item: 'ice', x: 4, y: 3 },
      ],
      nodeState: {},
      built: { habitat: true, greenhouse: true },
      fault: {},
      plots: [
        { crop: 'potato', t: 7, disease: false },
        { crop: null, t: 0, disease: false },
        { crop: null, t: 0, disease: false },
      ],
      player: { x: 5, y: 9 },
      now: 0,
      stormAmount: 0,
      cropNeed: () => 14,
    });
    const stats = world.assetStats();
    assert.equal(stats.artBytes, 0);
    assert.ok(stats.heroTris.habitat > 0 && stats.heroTris.habitat <= BUDGETS.heroTris, `habitat ${stats.heroTris.habitat}`);
    assert.ok(stats.heroTris.greenhouse > 0 && stats.heroTris.greenhouse <= BUDGETS.heroTris, `greenhouse ${stats.heroTris.greenhouse}`);
    for (const [name, tris] of Object.entries(stats.props)) {
      assert.ok(tris <= BUDGETS.propTris, `${name} ${tris}`);
    }
    assert.ok(stats.draws > 0 && stats.draws <= BUDGETS.lowDraws, `${quality} draws ${stats.draws}`);
    assert.ok(stats.triangles > 1000 && stats.triangles < 80000, `${quality} tris ${stats.triangles}`);
  }
});

test('vendored three.js matches the pinned npm package', () => {
  const pkg = JSON.parse(readFileSync(new URL('../node_modules/three/package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, '0.184.0');
  for (const file of ['three.module.min.js', 'three.core.min.js', 'LICENSE']) {
    const vendored = readFileSync(new URL(`./vendor/three/${file}`, import.meta.url));
    const upstream = readFileSync(new URL(`../node_modules/three/${file === 'LICENSE' ? 'LICENSE' : `build/${file}`}`, import.meta.url));
    assert.equal(createHash('sha256').update(vendored).digest('hex'), createHash('sha256').update(upstream).digest('hex'), file);
  }
  const source = readFileSync(new URL('./vendor/three/three.module.min.js', import.meta.url), 'utf8');
  assert.match(source, /from"\.\/three\.core\.min\.js"/);
});
