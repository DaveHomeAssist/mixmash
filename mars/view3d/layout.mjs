/* Jezero crater layout. Grid coordinates match the engine board (habitat at 5,9).
   World units are metres. +Z is south, the side the review camera sits on. */

export const CELL = 3.15;
export const FLAT_RADIUS = 22;
export const RIM_RADIUS = 31;

export function gridToWorld(gx, gy) {
  return { x: (Number(gx) - 5) * CELL, z: (Number(gy) - 5) * CELL };
}

export function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

export function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Colony disc stays nearly flat so buildings and beds sit. The rim rises outside it. */
export function craterHeight(x, z) {
  const r = Math.hypot(x, z);
  const n = (hash2(x * 0.37, z * 0.37) - 0.5);
  const floor = 0.42 + n * (r < FLAT_RADIUS ? 0.1 : 0.45);
  const rim = Math.exp(-((r - RIM_RADIUS) ** 2) / 22) * 4.4;
  const outer = r > RIM_RADIUS ? (r - RIM_RADIUS) * 0.11 : 0;
  const bowl = smoothstep(FLAT_RADIUS - 2, RIM_RADIUS, r) * 0.85;
  const natural = floor + rim + outer + bowl;
  const colony = 0.42 + n * 0.08;
  const flat = 1 - smoothstep(FLAT_RADIUS - 4, FLAT_RADIUS + 1, r);
  return natural * (1 - flat) + colony * flat;
}

export function distToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  const t = Math.min(1, Math.max(0, ((px - ax) * abx + (pz - az) * abz) / len2));
  const dx = px - (ax + abx * t);
  const dz = pz - (az + abz * t);
  return Math.hypot(dx, dz);
}

export function nearColony(x, z, pads, radius) {
  for (const pad of pads) {
    if (Math.hypot(x - pad.x, z - pad.z) < radius) return true;
  }
  return false;
}

export function triangleCount(object) {
  let total = 0;
  object.traverse((child) => {
    const geo = child.geometry;
    if (!geo?.attributes?.position) return;
    if (!child.isMesh && !child.isInstancedMesh && !child.isPoints) return;
    const instances = child.isInstancedMesh ? child.count : 1;
    const tris = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    total += tris * instances;
  });
  return Math.round(total);
}

export function drawEstimate(object) {
  let total = 0;
  object.traverse((child) => {
    if (child.visible === false) return;
    if (child.isMesh || child.isInstancedMesh || child.isPoints) total += 1;
  });
  return total;
}
