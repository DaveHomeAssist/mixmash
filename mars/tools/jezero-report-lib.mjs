/* Pure helpers for the report-only Mars CI job (mars/tools/jezero-ci-report.mjs).
   Kept free of Playwright so node --test can cover them without a browser. */

// Rects are { id, left, top, right, bottom } in CSS pixels. Two labels count as
// crowded when their overlap covers at least `minShare` of the smaller label.
export function overlapPairs(rects, minShare = 0.2) {
  const pairs = [];
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i];
      const b = rects[j];
      const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (width <= 0 || height <= 0) continue;
      const smaller = Math.min(area(a), area(b));
      if (smaller <= 0) continue;
      const share = (width * height) / smaller;
      if (share >= minShare) pairs.push({ a: a.id, b: b.id, share: Math.round(share * 100) / 100 });
    }
  }
  return pairs.sort((x, y) => y.share - x.share);
}

function area(rect) {
  return Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top);
}

// Screen points are { id, x, y }. Returns pairs closer than `minDistance` pixels,
// which on a phone means two tap targets a finger cannot tell apart.
export function closePoints(points, minDistance = 24) {
  const pairs = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const distance = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
      if (distance < minDistance) pairs.push({ a: points[i].id, b: points[j].id, distance: Math.round(distance) });
    }
  }
  return pairs.sort((x, y) => x.distance - y.distance);
}

// Frame deltas in milliseconds. The first delta is dropped: it spans setup, not a frame.
export function frameSummary(deltas) {
  const clean = deltas.slice(1).filter((value) => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
  if (!clean.length) return { frames: 0, medianMs: null, p95Ms: null, maxMs: null };
  const at = (p) => clean[Math.min(clean.length - 1, Math.floor(p * clean.length))];
  const round = (value) => Math.round(value * 10) / 10;
  return { frames: clean.length, medianMs: round(at(0.5)), p95Ms: round(at(0.95)), maxMs: round(clean[clean.length - 1]) };
}

function cell(value) {
  return value === null || value === undefined ? 'n/a' : String(value);
}

function delta(now, then) {
  if (!Number.isFinite(now) || !Number.isFinite(then)) return 'n/a';
  const diff = now - then;
  return diff === 0 ? '0' : `${diff > 0 ? '+' : ''}${diff}`;
}

// Markdown for $GITHUB_STEP_SUMMARY. `baseline` is mars/view3d/budget-report.json.
export function markdownSummary({ frames = [], labels = [], targets = [], errors = [] }, baseline = { shots: [] }) {
  const base = new Map((baseline.shots || []).map((shot) => [shot.name, shot]));
  const lines = [
    '## Mars 3D report (report only)',
    '',
    'SwiftShader runs on the CPU, so frame times compare runs of this job, not real phones.',
    '',
    '### Jezero frame time and draw budget',
    '',
    '| Scene | Median ms | p95 ms | Max ms | Render ms | Draw calls (vs Dec 6) | Triangles (vs Dec 6) | Within draw budget |',
    '|---|---|---|---|---|---|---|---|',
  ];
  for (const row of frames) {
    const then = base.get(row.name) || {};
    lines.push(`| ${row.name} | ${cell(row.medianMs)} | ${cell(row.p95Ms)} | ${cell(row.maxMs)} | ${cell(row.renderMs)} | ${cell(row.calls)} (${delta(row.calls, then.calls)}) | ${cell(row.triangles)} (${delta(row.triangles, then.triangles)}) | ${row.withinDrawBudget ? 'yes' : 'NO'} |`);
  }
  lines.push('', '### Classic map label crowding', '', 'Labels count as crowded when they overlap by 20% or more of the smaller label. The 3D crater draws no on-map labels; it names things on hover.', '');
  lines.push('| Scene | Labels | Crowded pairs | Worst pairs |', '|---|---|---|---|');
  for (const row of labels) {
    const worst = row.pairs.slice(0, 4).map((pair) => `${pair.a} / ${pair.b} (${Math.round(pair.share * 100)}%)`).join('; ') || 'none';
    lines.push(`| ${row.name} | ${row.count} | ${row.pairs.length} | ${worst} |`);
  }
  lines.push('', '### 3D tap targets closer than 24 px', '');
  lines.push('| Scene | Targets | Close pairs | Closest pairs |', '|---|---|---|---|');
  for (const row of targets) {
    const worst = row.pairs.slice(0, 4).map((pair) => `${pair.a} / ${pair.b} (${pair.distance} px)`).join('; ') || 'none';
    lines.push(`| ${row.name} | ${row.count} | ${row.pairs.length} | ${worst} |`);
  }
  if (errors.length) {
    lines.push('', '### Scenes that could not run', '');
    for (const error of errors) lines.push(`- ${error.name}: ${error.message}`);
  }
  return `${lines.join('\n')}\n`;
}
