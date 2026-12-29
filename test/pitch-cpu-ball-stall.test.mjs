// Pitch Riot: the CPU must always reach and play a resting ball. Loads the
// shipped CPU, keeper, ball and boundary code from pitch/index.html in a vm
// sandbox and steps it frame by frame (one frame = one 60 Hz update) with the
// human parked off the pitch. Regression for a playtest stall where the ball
// sat on the lower touchline with the CPU just left of it while the clock ran.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL(process.env.PITCH_HTML || '../pitch/index.html', import.meta.url), 'utf8');
const src = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('function stepCPU'));
assert.ok(src, 'game script block found');
const cut = (from, to) => {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `marker pair present: ${from}`);
  return src.slice(a, b);
};

function load() {
  const code =
    cut('const W = 900', 'const canvas =') +
    cut('const STATE =', 'const keys = new Set()') +
    cut('const clamp =', 'function resetPositions') +
    cut('function stepCPU', 'let clockAccum');
  const ctx = vm.createContext({ Math, performance: { now: () => 0 } });
  vm.runInContext(`var goals = []; function scoreGoal(side) { goals.push(side); } function sfx() {}
${code}
this.api = { W, H, WALL, PLAYER_R, BALL_R, DIFF, game, ball, player, cpu, keeperHome, keeperAway, goals, stepCPU, separatePlayers, stepKeeper, stepBall };`, ctx);
  return ctx.api;
}

// The PLAY-state update order from update(), minus the human's input step.
function frame(g) {
  const cfg = g.DIFF[g.game.diff];
  g.stepCPU(cfg);
  g.separatePlayers();
  g.stepKeeper(g.keeperHome, cfg, true);
  g.stepKeeper(g.keeperAway, cfg, false);
  g.stepBall();
}

const { W, H, WALL, PLAYER_R, BALL_R } = load();
const LOW = H - WALL - BALL_R;      // ball resting on the lower touchline
const HIGH = WALL + BALL_R;         // ball resting on the upper touchline
const CPU_LOW = H - WALL - PLAYER_R;
const CPU_HIGH = WALL + PLAYER_R;
const RIGHT = W - WALL - BALL_R;    // ball against the right (CPU's own) wall

function setup(diff, b, c) {
  const g = load();
  g.game.diff = diff;
  Object.assign(g.ball, { x: b[0], y: b[1], vx: 0, vy: 0 });
  Object.assign(g.cpu, { x: c[0], y: c[1], vx: 0, vy: 0 });
  Object.assign(g.player, { x: -1000, y: -1000, vx: 0, vy: 0 });
  return g;
}

// Frames until the CPU first moves the ball (or scores), or -1.
function framesToTouch(g, limit) {
  const x0 = g.ball.x, y0 = g.ball.y;
  for (let f = 0; f < limit; f++) {
    frame(g);
    if (g.goals.length || Math.hypot(g.ball.x - x0, g.ball.y - y0) > 2) return f;
  }
  return -1;
}

const SECONDS = 3;
const LIMIT = SECONDS * 60;
const cases = [
  ['playtest: lower touchline, right half, CPU just left', [700, LOW], [650, CPU_LOW]],
  ['lower touchline, right half, CPU 100px left', [700, LOW], [600, LOW - 10]],
  ['upper touchline, right half, CPU just left', [700, HIGH], [650, CPU_HIGH]],
  ['lower touchline, left half, CPU just left', [250, LOW], [200, CPU_LOW]],
  ['upper touchline, left half, CPU just left', [250, HIGH], [200, CPU_HIGH]],
  ['lower right corner, CPU left', [W - WALL - BALL_R - 40, LOW], [W - WALL - 120, CPU_LOW]],
  ['upper right corner, CPU left', [W - WALL - BALL_R - 40, HIGH], [W - WALL - 120, CPU_HIGH]],
  ['ball against the right wall, CPU left', [RIGHT, 120], [RIGHT - 60, 120]],
  ['upper left corner, CPU right of it', [WALL + BALL_R + 20, HIGH], [WALL + BALL_R + 60, HIGH + 6]],
  ['lower left corner, CPU right of it', [WALL + BALL_R + 20, LOW], [WALL + BALL_R + 60, LOW - 6]],
  ['midfield, CPU directly left', [450, 280], [400, 280]],
  ['midfield, CPU directly above', [450, 280], [450, 240]],
];

for (const [name, b, c] of cases) {
  test(`CPU plays a resting ball within ${SECONDS}s: ${name}`, () => {
    for (const diff of [0, 1, 2]) {
      const g = setup(diff, b, c);
      const f = framesToTouch(g, LIMIT);
      assert.ok(f >= 0, `${g.DIFF[diff].name}: ball untouched for ${SECONDS}s; CPU at (${g.cpu.x.toFixed(1)}, ${g.cpu.y.toFixed(1)})`);
    }
  });
}

test('playtest position: ball leaves the touchline toward the CPU attack, no own goal', () => {
  for (const diff of [0, 1, 2]) {
    const g = setup(diff, [700, LOW], [650, CPU_LOW]);
    for (let f = 0; f < 240 && !g.goals.length; f++) frame(g);
    assert.notEqual(g.goals[0], 'home', 'no own goal');
    assert.ok(g.goals[0] === 'away' || g.ball.x < 650, `ball carried left (x=${g.ball.x.toFixed(1)})`);
  }
});

test('control: CPU goal-side and in line still dribbles at once (unchanged path)', () => {
  for (const diff of [0, 1, 2]) {
    const g = setup(diff, [600, 280], [640, 280]);
    const f = framesToTouch(g, LIMIT);
    assert.ok(f >= 0 && f < 30, `touched by frame ${f}`);
    assert.ok(g.ball.vx < 0, 'touch sends the ball toward the left goal');
  }
});

test('sweep: no resting ball is left untouched for 5s anywhere on the pitch', () => {
  const stalls = [];
  const xs = [];
  for (let x = WALL + BALL_R + 20; x <= RIGHT; x += 110) xs.push(x);
  xs.push(RIGHT);
  const ys = [HIGH, 140, 280, 420, LOW];
  const offs = [[-50, 0], [-40, -20], [-40, 20], [0, -40], [0, 40], [40, -40], [40, 40], [50, 0], [-150, -80]];
  for (const bx of xs) for (const by of ys) for (const [ox, oy] of offs) {
    const cx = Math.min(Math.max(bx + ox, WALL + PLAYER_R), W - WALL - PLAYER_R);
    const cy = Math.min(Math.max(by + oy, WALL + PLAYER_R), H - WALL - PLAYER_R);
    if (Math.hypot(cx - bx, cy - by) < PLAYER_R + BALL_R + 4) continue;
    if (framesToTouch(setup(0, [bx, by], [cx, cy]), 300) < 0) stalls.push(`ball (${bx},${by}) cpu (${cx},${cy})`);
  }
  assert.deepEqual(stalls.slice(0, 5), [], `${stalls.length} stalled positions`);
});
