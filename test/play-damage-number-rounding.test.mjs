// Floating damage numbers in /play/ must be drawn with the same whole-percent
// rounding the HUD uses (Math.floor).
//
// Live playtest (Dec 29, 2026): a CPU hit showed the floating text
// "10.1333333333333" while the P1 HUD showed a whole 32%. Charged forward
// attacks scale damage by 1 + (chargeFrames / 30) * 0.5, so a base-8 forward
// attack held for 16 frames deals 8 * (1 + 16/30 * 0.5) = 10.1333...; the
// popup drew that raw value.
//
// Like combat-inline-parity, this extracts the real inline functions from
// play/index.html and runs them in a VM with a recording canvas context.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `play/index.html still defines an inline ${name}()`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  assert.fail(`unbalanced braces while extracting ${name}()`);
}

function hasFunction(source, name) {
  return source.indexOf(`function ${name}(`) !== -1;
}

async function loadPage() {
  return readFile(path.join(ROOT, 'play', 'index.html'), 'utf8');
}

// Build a tiny harness around the real popup spawn/render code.
async function loadPopups() {
  const page = await loadPage();
  const names = ['finite', 'spawnDamageNumber', 'renderDamageNumbers'];
  if (hasFunction(page, 'formatDamageNumber')) names.push('formatDamageNumber');
  const parts = names.map((n) => extractFunction(page, n));
  const drawn = [];
  const ctx = {
    globalAlpha: 1, fillStyle: '', font: '', textAlign: '',
    fillText(text, x, y) { drawn.push({ text: String(text), x, y, font: this.font }); },
  };
  const pool = [];
  for (let i = 0; i < 8; i += 1) pool.push({ active: false, x: 0, y: 0, value: 0, timer: 0, vy: 0 });
  const sandbox = {
    Math, Number, String,
    ctx,
    damageNumberPool: pool,
    worldToScreen: (x, y) => ({ x, y }),
  };
  const api = vm.runInNewContext(
    `${parts.join('\n')}\n({ spawnDamageNumber, renderDamageNumbers${names.includes('formatDamageNumber') ? ', formatDamageNumber' : ''} })`,
    sandbox,
    { filename: 'play/index.html (damage numbers)' },
  );
  return {
    pool,
    drawn,
    api,
    show(value) {
      for (const d of pool) d.active = false;
      drawn.length = 0;
      api.spawnDamageNumber(100, 200, value);
      api.renderDamageNumbers();
      assert.equal(drawn.length, 1, 'one popup drawn');
      return drawn[0].text;
    },
    showRestored(value) {
      // Mirrors snapshot restore, which writes slot.value directly.
      for (const d of pool) d.active = false;
      drawn.length = 0;
      Object.assign(pool[0], { active: true, x: 100, y: 190, value, timer: 50, vy: -1.5 });
      api.renderDamageNumbers();
      assert.equal(drawn.length, 1, 'one restored popup drawn');
      return drawn[0].text;
    },
  };
}

const REPORTED = 10.1333333333333;

function chargedForwardDamage(base, chargeFrames) {
  const mult = chargeFrames ? Math.min(1.5, 1.0 + (chargeFrames / 30) * 0.5) : 1.0;
  return base * mult;
}

test('the reported popup value is a base-8 forward attack charged for 16 frames', () => {
  assert.equal(chargedForwardDamage(8, 16), 10.133333333333333);
  assert.equal(String(chargedForwardDamage(8, 16)), '10.133333333333333');
});

test('floating damage popup draws the reported fractional hit as a whole number', async () => {
  const p = await loadPopups();
  const text = p.show(REPORTED);
  assert.equal(text, '10', `popup drew "${text}"`);
});

test('floating damage popup uses the HUD floor for every charged fraction', async () => {
  const p = await loadPopups();
  for (const base of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16]) {
    for (let frames = 0; frames <= 60; frames += 1) {
      const value = chargedForwardDamage(base, frames);
      const text = p.show(value);
      assert.equal(text, String(Math.floor(value)), `base ${base}, ${frames} charge frames: ${value} drew "${text}"`);
      assert.match(text, /^\d+$/, `popup text "${text}" is a whole number`);
    }
  }
});

test('whole-number hits draw exactly as before', async () => {
  const p = await loadPopups();
  for (const value of [0, 1, 4, 8, 9, 10, 12, 18]) {
    assert.equal(p.show(value), String(value));
  }
});

test('a popup restored from a saved match snapshot is also drawn whole', async () => {
  const p = await loadPopups();
  assert.equal(p.showRestored(REPORTED), '10');
});

test('popup rounding matches the HUD percent rounding (Math.floor)', async () => {
  const page = await loadPage();
  const hud = page.match(/fillText\(`\$\{Math\.floor\(p\.damage\)\}%`/g) || [];
  assert.ok(hud.length >= 2, 'HUD damage percent is drawn with Math.floor');
  const p = await loadPopups();
  assert.equal(p.show(9.99), '9');
  assert.equal(p.show(11.5), '11');
});

test('stored popup value and damage math stay unchanged (display-only fix)', async () => {
  const p = await loadPopups();
  p.show(REPORTED);
  const slot = p.pool.find((d) => d.active);
  assert.equal(slot.value, 10.1333333333333, 'spawn keeps the raw value; only the drawn text is rounded');
  const page = await loadPage();
  assert.match(page, /const chargeMult = p\.chargeFrames \? Math\.min\(1\.5, 1\.0 \+ \(p\.chargeFrames \/ 30\) \* 0\.5\) : 1\.0;/);
  assert.match(page, /p\.attackData\.damage = origDamage \* chargeMult;/);
  assert.match(page, /const hitDamage = finite\(atk\.damage, 0\);\n\s*target\.damage = finite\(target\.damage \+ hitDamage, target\.damage\);/);
});
