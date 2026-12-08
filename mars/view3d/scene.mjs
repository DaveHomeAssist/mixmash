/* Procedural low-poly Jezero Crater. One shared lit material, vertex colours,
   instanced rim rocks. No textures, no glTF, no wasm. The greenhouse grow-bed
   is the colony grid, inside the glass, so the crop rows stay visible. */

import * as THREE from '../vendor/three/three.module.min.js';
import { GREENHOUSE_CAMERA, MARS, NODE_COLORS, REVIEW_CAMERA, WIDE_CAMERA } from './presentation.mjs';
import {
  FLAT_RADIUS,
  craterHeight,
  distToSegment,
  drawEstimate,
  gridToWorld,
  hash2,
  mulberry32,
  nearColony,
  smoothstep,
  triangleCount,
} from './layout.mjs';

const GREENHOUSE_AT = gridToWorld(8, 6);
const HAB_AT = gridToWorld(5, 9);

function colorOf(hex) {
  return new THREE.Color(hex);
}

function triangles(geo) {
  return geo.index ? geo.toNonIndexed() : geo;
}

function paint(geo, hex, vary = 0) {
  const base = colorOf(hex);
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const wobble = vary ? (hash2(pos.getX(i) * 3.1 + i, pos.getY(i) * 2.7) - 0.5) * vary : 0;
    arr[i * 3] = Math.min(1, Math.max(0, base.r + wobble));
    arr[i * 3 + 1] = Math.min(1, Math.max(0, base.g + wobble * 0.85));
    arr[i * 3 + 2] = Math.min(1, Math.max(0, base.b + wobble * 0.55));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function paintBox(THREEBox, w, h, d, faces) {
  const geo = triangles(new THREE.BoxGeometry(w, h, d));
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const face = Math.floor(i / 6);
    const base = colorOf(faces[face] || faces[0]);
    const wobble = (hash2(i * 0.17, face * 1.3) - 0.5) * 0.04;
    arr[i * 3] = Math.min(1, base.r + wobble);
    arr[i * 3 + 1] = Math.min(1, base.g + wobble * 0.8);
    arr[i * 3 + 2] = Math.min(1, base.b + wobble * 0.5);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function box(w, h, d, x, y, z, faces) {
  const geo = paintBox(THREE, w, h, d, faces);
  geo.translate(x, y, z);
  return geo;
}

function cylinder(radiusTop, radiusBottom, height, segments, x, y, z, hex) {
  const geo = triangles(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments));
  paint(geo, hex, 0.03);
  geo.translate(x, y, z);
  return geo;
}

function cone(radius, height, segments, x, y, z, hex) {
  const geo = triangles(new THREE.ConeGeometry(radius, height, segments));
  paint(geo, hex, 0.04);
  geo.translate(x, y, z);
  return geo;
}

function ico(radius, x, y, z, hex, scale = [1, 1, 1]) {
  const geo = triangles(new THREE.IcosahedronGeometry(radius, 0));
  paint(geo, hex, 0.05);
  geo.scale(scale[0], scale[1], scale[2]);
  geo.translate(x, y, z);
  return geo;
}

function dome(radius, x, y, z, hex) {
  const geo = triangles(new THREE.SphereGeometry(radius, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2));
  paint(geo, hex, 0.03);
  geo.translate(x, y, z);
  return geo;
}

function tiltedDisc(radius, x, y, z, hex, tilt) {
  const geo = triangles(new THREE.CylinderGeometry(radius, radius, 0.06, 12));
  paint(geo, hex, 0.02);
  geo.rotateX(tilt);
  geo.translate(x, y, z);
  return geo;
}

function along(radius, length, x, y, z, hex, axis) {
  const geo = triangles(new THREE.CylinderGeometry(radius, radius, length, 8));
  paint(geo, hex, 0.02);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  geo.translate(x, y, z);
  return geo;
}

function bags(radius, y, count, hex) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    parts.push(box(0.42, 0.26, 0.24, Math.cos(a) * radius, y, Math.sin(a) * radius, Array(6).fill(hex)));
  }
  return parts;
}

function merge(geos) {
  const list = geos.filter(Boolean);
  let count = 0;
  for (const geo of list) count += geo.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let offset = 0;
  for (const geo of list) {
    const p = geo.attributes.position;
    const c = geo.attributes.color;
    pos.set(p.array, offset);
    if (c) col.set(c.array, offset);
    else col.fill(1, offset, offset + p.count * 3);
    offset += p.count * 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

function litMesh(geo, material, shadows) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  return mesh;
}

const HULL = [MARS.hullShade, MARS.hull, MARS.hull, MARS.hatch, MARS.hull, MARS.hullShade];

function habitatGeometry() {
  return merge([
    cylinder(1.05, 1.12, 0.72, 10, 0, 0.4, 0, MARS.hull),
    dome(1.18, 0, 0.72, 0, MARS.hull),
    box(2.15, 0.035, 0.04, 0, 0.74, 0.9, Array(6).fill(MARS.seam)),
    box(0.04, 0.7, 1.7, 0.95, 0.4, 0, Array(6).fill(MARS.seam)),
    box(0.04, 0.7, 1.7, -0.95, 0.4, 0, Array(6).fill(MARS.seam)),
    ...bags(1.35, 0.16, 8, MARS.floorDark),
    box(0.62, 0.7, 0.42, 0, 0.42, 1.15, [MARS.habAccent, MARS.habAccent, MARS.hull, MARS.hatch, MARS.habAccent, MARS.hatch]),
    cylinder(0.28, 0.28, 0.08, 8, 0, 0.55, 1.38, MARS.hatch),
    along(0.22, 0.9, 1.35, 0.55, 0, MARS.panel, 'x'),
    cylinder(0.04, 0.04, 1.15, 6, -0.85, 1.7, -0.15, MARS.panel),
    cylinder(0.16, 0.16, 0.06, 8, -0.85, 2.28, -0.15, MARS.dish),
  ]);
}

function habitatGlow() {
  return merge([
    box(0.26, 0.2, 0.06, 0.62, 0.95, 0.95, Array(6).fill(MARS.windowGlow)),
    box(0.26, 0.2, 0.06, -0.55, 0.95, 0.95, Array(6).fill(MARS.windowGlow)),
    box(0.18, 0.18, 0.06, 0, 1.2, 0.85, Array(6).fill(MARS.windowGlow)),
  ]);
}

function depotGeometry() {
  return merge([
    along(0.42, 1.7, -0.15, 0.55, 0.05, MARS.panel, 'x'),
    along(0.34, 1.25, 0.35, 0.95, -0.15, MARS.hullShade, 'z'),
    cylinder(0.46, 0.46, 0.12, 8, -0.85, 0.55, 0.05, MARS.hatch),
    cylinder(0.46, 0.46, 0.12, 8, 0.7, 0.55, 0.05, MARS.habAccent),
    box(0.55, 0.35, 0.4, 0.15, 0.28, 0.55, HULL),
  ]);
}

function pvRow(z) {
  const face = box(2.35, 0.045, 1.15, 0, 0, 0, [
    MARS.solarFrame, MARS.solarFrame, MARS.solarPanel, MARS.hatch, MARS.solarFrame, MARS.solarFrame,
  ]);
  const cells = [face];
  for (let i = 1; i < 4; i += 1) {
    cells.push(box(2.15, 0.02, 0.025, 0, 0.035, -0.55 + i * 0.28, Array(6).fill(MARS.solarGrid)));
  }
  for (let i = 1; i < 4; i += 1) {
    cells.push(box(0.025, 0.02, 1.02, -1.15 + i * 0.58, 0.035, 0, Array(6).fill(MARS.solarGrid)));
  }
  cells.push(box(2.48, 0.03, 0.045, 0, 0.01, 0.58, Array(6).fill(MARS.solarFrame)));
  cells.push(box(2.48, 0.03, 0.045, 0, 0.01, -0.58, Array(6).fill(MARS.solarFrame)));
  cells.push(box(0.045, 0.03, 1.2, -1.2, 0.01, 0, Array(6).fill(MARS.solarFrame)));
  cells.push(box(0.045, 0.03, 1.2, 1.2, 0.01, 0, Array(6).fill(MARS.solarFrame)));
  const panel = merge(cells);
  panel.rotateX(-0.95);
  panel.translate(0, 0.95, z);
  return panel;
}

function solarGeometry() {
  return merge([
    pvRow(-0.15),
    pvRow(1.05),
    pvRow(2.2),
    box(0.14, 0.85, 0.14, -0.95, 0.42, 0.35, Array(6).fill(MARS.solarFrame)),
    box(0.14, 0.85, 0.14, 0.95, 0.42, 0.35, Array(6).fill(MARS.solarFrame)),
    box(0.14, 0.62, 0.14, -0.95, 0.32, 1.85, Array(6).fill(MARS.solarFrame)),
    box(0.14, 0.62, 0.14, 0.95, 0.32, 1.85, Array(6).fill(MARS.solarFrame)),
    along(0.045, 2.15, 0, 0.82, 0.35, MARS.solarFrame, 'x'),
    along(0.045, 2.15, 0, 0.68, 1.85, MARS.solarFrame, 'x'),
  ]);
}

function waterGeometry() {
  return merge([
    cylinder(0.62, 0.68, 1.7, 10, 0, 0.9, 0, MARS.panel),
    cylinder(0.7, 0.7, 0.16, 10, 0, 1.35, 0, MARS.waterAccent),
    cylinder(0.55, 0.55, 0.08, 10, 0, 1.78, 0, MARS.hull),
    along(0.08, 1.3, 0.85, 0.7, 0.15, MARS.waterAccent, 'z'),
    box(0.4, 0.28, 0.35, 0.9, 0.2, 0.45, HULL),
  ]);
}

function machineGeometry() {
  return merge([
    along(0.55, 2.2, 0, 0.62, 0, MARS.hullShade, 'x'),
    box(0.9, 0.16, 0.7, 0.15, 1.15, 0, [MARS.workshop, MARS.workshop, MARS.hatch, MARS.hull, MARS.workshop, MARS.workshop]),
    box(0.7, 0.55, 0.12, 0, 0.62, 0.58, [MARS.workshop, MARS.hatch, MARS.workshop, MARS.hatch, MARS.workshop, MARS.workshop]),
    cylinder(0.1, 0.1, 0.45, 6, -0.7, 1.15, 0.15, MARS.hatch),
    cylinder(0.1, 0.1, 0.35, 6, 0.55, 1.1, -0.1, MARS.hatch),
    dome(0.28, 0.7, 1.12, -0.05, MARS.panel),
  ]);
}

/* The dome used to hold a pale hull cylinder and a fat cross-beam. That read as
   a white module filling the glass. The shell is now a thin ribbed base, and
   the crop rows are a separate saturated-green mesh. */
function greenhouseFrame() {
  const ribs = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ribs.push(cylinder(0.028, 0.028, 1.05, 5, Math.cos(a) * 1.08, 0.62, Math.sin(a) * 1.08, MARS.seam));
  }
  return merge([
    cylinder(1.2, 1.26, 0.07, 12, 0, 0.06, 0, MARS.trim),
    box(1.72, 0.05, 0.34, 0, 0.1, -0.22, Array(6).fill(MARS.soil)),
    box(1.72, 0.05, 0.34, 0, 0.1, 0.28, Array(6).fill(MARS.soilLight)),
    ...ribs,
  ]);
}

function greenhouseRows() {
  const rows = [];
  for (const z of [-0.22, 0.28]) {
    for (let i = 0; i < 4; i += 1) {
      const x = -0.63 + i * 0.42;
      rows.push(box(0.26, 0.16, 0.2, x, 0.2, z, Array(6).fill(MARS.cropDark)));
      rows.push(box(0.2, 0.18, 0.16, x + 0.02, 0.34, z, Array(6).fill(MARS.crop)));
      rows.push(box(0.12, 0.12, 0.12, x - 0.04, 0.46, z + 0.02, Array(6).fill(MARS.cropLight)));
    }
  }
  return merge(rows);
}

function greenhouseGlow() {
  return merge([
    box(1.35, 0.035, 0.07, 0, 1.12, -0.1, Array(6).fill(MARS.growLight)),
    box(1.2, 0.035, 0.07, 0, 1.02, 0.22, Array(6).fill(MARS.growLight)),
  ]);
}

function greenhouseGlass() {
  return merge([
    dome(1.2, 0, 0.28, 0, MARS.glass),
    along(0.42, 1.35, 0, 0.48, 1.2, MARS.glass, 'z'),
  ]);
}

function labGeometry() {
  return merge([
    cylinder(0.72, 0.78, 0.7, 10, 0, 0.4, 0, MARS.hull),
    dome(0.55, 0, 0.72, 0, MARS.panel),
    cylinder(0.06, 0.06, 0.85, 6, 0.55, 1.15, -0.1, MARS.hatch),
    tiltedDisc(0.48, 0.55, 1.62, -0.15, MARS.dish, 1.05),
    cylinder(0.08, 0.08, 0.2, 6, 0.55, 1.55, 0.22, MARS.hatch),
    box(0.4, 0.45, 0.28, 0, 0.4, 0.78, [MARS.hatch, MARS.hatch, MARS.hull, MARS.hatch, MARS.habAccent, MARS.hatch]),
  ]);
}

function reactorGeometry() {
  const ring = triangles(new THREE.TorusGeometry(0.72, 0.1, 6, 12));
  paint(ring, MARS.reactorAccent, 0.02);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.95, 0);
  return merge([
    cylinder(0.58, 0.7, 1.15, 10, 0, 0.62, 0, MARS.hullShade),
    cylinder(0.78, 0.78, 0.12, 10, 0, 0.35, 0, MARS.hatch),
    ring,
    cylinder(0.22, 0.22, 0.4, 8, 0, 1.35, 0, MARS.reactorAccent),
    dome(0.32, 0, 1.15, 0, MARS.panel),
  ]);
}

function landerGeometry() {
  return merge([
    cylinder(0.34, 0.48, 0.55, 8, 0, 0.7, 0, MARS.hull),
    dome(0.4, 0, 0.95, 0, MARS.hull),
    box(0.08, 0.7, 0.08, 0.48, 0.35, 0.22, Array(6).fill(MARS.hatch)),
    box(0.08, 0.7, 0.08, -0.42, 0.35, 0.28, Array(6).fill(MARS.hatch)),
    box(0.08, 0.7, 0.08, 0.05, 0.35, -0.5, Array(6).fill(MARS.hatch)),
    cylinder(0.1, 0.1, 0.55, 6, 0.15, 1.35, 0, MARS.panel),
  ]);
}

function padGeometry() {
  const disc = triangles(new THREE.CircleGeometry(2.2, 16));
  paint(disc, MARS.pad, 0.02);
  disc.rotateX(-Math.PI / 2);
  return merge([
    disc,
    box(3.2, 0.03, 0.14, 0, 0.04, 0, Array(6).fill(MARS.padMark)),
    box(0.14, 0.03, 3.2, 0, 0.05, 0, Array(6).fill(MARS.padMark)),
  ]);
}

function roverGeometry() {
  return merge([
    box(1.15, 0.28, 0.62, 0, 0.46, 0, HULL),
    box(0.42, 0.2, 0.36, -0.12, 0.66, 0, [MARS.hullShade, MARS.hull, MARS.panel, MARS.hatch, MARS.hull, MARS.hullShade]),
    box(0.16, 0.1, 0.06, -0.12, 0.68, 0.2, Array(6).fill(MARS.windowGlow)),
    along(0.16, 0.1, 0.42, 0.28, 0.32, MARS.hatch, 'z'),
    along(0.16, 0.1, -0.42, 0.28, 0.32, MARS.hatch, 'z'),
    along(0.16, 0.1, 0.42, 0.28, -0.32, MARS.hatch, 'z'),
    along(0.16, 0.1, -0.42, 0.28, -0.32, MARS.hatch, 'z'),
    cylinder(0.03, 0.03, 0.45, 5, 0.2, 0.85, 0, MARS.panel),
  ]);
}

function soilCell(index) {
  const cell = 0.4;
  const cols = 4;
  const col = index % cols;
  const row = Math.floor(index / cols);
  const w = cols * cell;
  const x = -w / 2 + cell * 0.5 + col * cell;
  const z = row === 0 ? -0.22 : 0.28;
  return { geo: box(cell - 0.08, 0.045, 0.26, x, 0.14, z, Array(6).fill(MARS.soilLight)), x, z };
}

function sproutGeometry() {
  return merge([
    cylinder(0.04, 0.06, 0.32, 5, 0, 0.2, 0, MARS.cropDark),
    ico(0.22, 0, 0.42, 0, MARS.crop, [1.2, 0.6, 1]),
    ico(0.15, 0.1, 0.55, 0.03, MARS.cropLight, [1, 0.55, 1]),
    ico(0.13, -0.09, 0.5, -0.02, MARS.crop, [1, 0.55, 1]),
    ico(0.09, 0.02, 0.64, 0.04, MARS.cropLight, [1, 0.45, 1]),
  ]);
}

function nodeGeometry(kind) {
  if (kind === 'ice') {
    return merge([
      cone(0.16, 0.55, 5, 0, 0.32, 0, MARS.ice),
      cone(0.12, 0.4, 5, 0.18, 0.24, 0.08, MARS.iceDeep),
      cone(0.1, 0.32, 5, -0.14, 0.2, -0.06, MARS.ice),
      ico(0.12, 0.02, 0.08, 0.12, MARS.ice, [1.4, 0.45, 1.2]),
    ]);
  }
  if (kind === 'salvage') {
    return merge([
      box(0.7, 0.12, 0.45, 0, 0.1, 0, [MARS.salvage, MARS.trim, MARS.metal, MARS.trim, MARS.salvage, MARS.metal]),
      box(0.28, 0.22, 0.22, 0.18, 0.22, 0.1, Array(6).fill(MARS.copper)),
      box(0.4, 0.08, 0.16, -0.15, 0.2, -0.12, Array(6).fill(MARS.wallShade)),
    ]);
  }
  return merge([
    ico(0.32, 0, 0.28, 0, MARS.rock, [1.15, 0.85, 1]),
    ico(0.2, 0.22, 0.22, 0.12, MARS.rockLight, [1, 0.8, 0.9]),
    ico(0.14, -0.2, 0.16, -0.08, MARS.ore, [1, 0.7, 1]),
  ]);
}

function colonistBody() {
  return merge([
    box(0.36, 0.42, 0.22, 0, 0.78, 0, [MARS.suitDark, MARS.suit, MARS.suit, MARS.trim, MARS.suit, MARS.suitDark]),
    box(0.16, 0.28, 0.12, -0.26, 0.74, 0, Array(6).fill(MARS.suit)),
    box(0.16, 0.28, 0.12, 0.26, 0.74, 0, Array(6).fill(MARS.suit)),
    ico(0.16, 0, 1.12, 0, MARS.suit, [1, 1.05, 1]),
    box(0.14, 0.08, 0.04, 0, 1.1, 0.14, Array(6).fill(MARS.visor)),
    box(0.22, 0.28, 0.12, 0, 0.82, -0.16, Array(6).fill(MARS.metal)),
  ]);
}

function colonistLeg() {
  return merge([
    box(0.1, 0.28, 0.1, 0, 0.22, 0, Array(6).fill(MARS.suitDark)),
    box(0.12, 0.08, 0.18, 0, 0.06, 0.04, Array(6).fill(MARS.trim)),
  ]);
}

function terrainGeometry(segments, size) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const gh = GREENHOUSE_AT;
  const pathA = { x: HAB_AT.x, z: HAB_AT.z + 1.6 };
  const pathB = { x: HAB_AT.x - 1.2, z: (HAB_AT.z + GREENHOUSE_AT.z) * 0.5 };
  const pathC = { x: GREENHOUSE_AT.x, z: GREENHOUSE_AT.z + 2.2 };
  const floor = colorOf(MARS.floor);
  const light = colorOf(MARS.floorLight);
  const dark = colorOf(MARS.floorDark);
  const clay = colorOf(MARS.delta);
  const path = colorOf(MARS.path);
  const rim = colorOf(MARS.rimRock);
  const far = colorOf(MARS.farHill);
  const farther = colorOf(MARS.farHillFar);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = craterHeight(x, z);
    pos.setY(i, y);
    const r = Math.hypot(x, z);
    const n = hash2(x * 0.8, z * 0.8);
    const col = floor.clone().lerp(n > 0.55 ? light : dark, 0.28 + Math.abs(n - 0.5) * 1.1);
    const delta = Math.exp(-((x - gh.x) ** 2 + (z - gh.z) ** 2) / 36);
    col.lerp(clay, delta * 0.72);
    const pathDist = Math.min(
      distToSegment(x, z, pathA.x, pathA.z, pathB.x, pathB.z),
      distToSegment(x, z, pathB.x, pathB.z, pathC.x, pathC.z),
    );
    if (pathDist < 1.35) col.lerp(path, (1 - pathDist / 1.35) * 0.7);
    const rimT = Math.exp(-((r - RIM_CENTER) ** 2) / 26);
    col.lerp(rim, rimT * 0.85);
    if (r > FLAT_RADIUS) col.lerp(far, smoothstep(FLAT_RADIUS, 42, r));
    if (r > 40) col.lerp(farther, smoothstep(40, 58, r));
    if (y < 0.5 && r < FLAT_RADIUS) col.lerp(dark, 0.08);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const RIM_CENTER = 31;

function hillRing() {
  const parts = [];
  const rnd = mulberry32(11);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.2;
    const r = 46 + rnd() * 8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 4.5 + rnd() * 3.5;
    const geo = cone(1.6 + rnd() * 1.4, h, 6, x, craterHeight(x, z) + h * 0.35, z, i % 2 ? MARS.farHill : MARS.farHillFar);
    parts.push(geo);
  }
  return merge(parts);
}

function skyGeometry() {
  const geo = new THREE.SphereGeometry(170, 22, 12);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const zenith = colorOf(MARS.zenith);
  const sky = colorOf(MARS.sky);
  const horizon = colorOf(MARS.horizon);
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) / 170;
    const h = Math.min(1, Math.max(0, y * 0.9 + 0.2));
    const col = horizon.clone().lerp(sky, smoothstep(0, 0.45, h)).lerp(zenith, smoothstep(0.4, 1, h));
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function cloudGeometry() {
  return merge([
    ico(1, 0, 0, 0, MARS.horizon, [7, 1.1, 3.2]),
    ico(1, 3.2, 0.2, 0.4, MARS.floorLight, [3.5, 0.8, 2]),
  ]);
}

function dustSprite() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  const glow = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  glow.addColorStop(0, 'rgba(255, 244, 230, 0.95)');
  glow.addColorStop(0.35, 'rgba(224, 180, 138, 0.55)');
  glow.addColorStop(1, 'rgba(224, 180, 138, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeMaterials(shadows) {
  const lit = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const ghost = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: '#e7f6ee',
    roughness: 0.04,
    metalness: 0.02,
    transparent: true,
    opacity: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hull = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.14,
    emissive: '#9eb8c8',
    emissiveIntensity: 0.42,
    flatShading: true,
  });
  const grow = new THREE.MeshStandardMaterial({
    color: MARS.growLight,
    emissive: MARS.growLight,
    emissiveIntensity: 0.75,
    roughness: 0.45,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: MARS.windowGlow,
    emissive: MARS.windowGlow,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    metalness: 0,
  });
  const crop = new THREE.MeshStandardMaterial({
    color: MARS.crop,
    roughness: 0.78,
    metalness: 0,
    flatShading: true,
  });
  const disease = crop.clone();
  disease.color.set(MARS.disease);
  const sky = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const sun = new THREE.MeshBasicMaterial({ color: MARS.sun, fog: false, depthWrite: false });
  const cloud = new THREE.MeshBasicMaterial({
    color: '#f4e6d4',
    transparent: true,
    opacity: 0.88,
    fog: false,
    depthWrite: false,
  });
  const dust = new THREE.PointsMaterial({
    color: MARS.dust,
    size: 0.9,
    map: dustSprite(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    sizeAttenuation: true,
  });
  lit.userData.shadows = shadows;
  return { lit, hull, ghost, glass, glow, grow, crop, disease, sky, sun, cloud, dust };
}

function place(mesh, x, z) {
  mesh.position.set(x, craterHeight(x, z), z);
  return mesh;
}

function tag(mesh, data) {
  mesh.userData = { ...mesh.userData, ...data };
  return mesh;
}

function addBuilding(parent, id, parts, materials, shadows, x, z) {
  const group = new THREE.Group();
  group.name = id;
  const bodyMat = id === 'greenhouse' ? materials.lit : materials.hull;
  const body = tag(litMesh(parts.geo, bodyMat, shadows), { kind: 'building', id, role: 'body' });
  group.add(body);
  if (parts.glass) {
    const glass = tag(litMesh(parts.glass, materials.glass, false), { kind: 'building', id, role: 'glass' });
    glass.castShadow = false;
    group.add(glass);
  }
  if (parts.glow) {
    const glow = tag(litMesh(parts.glow, materials.glow, false), { kind: 'building', id, role: 'glow' });
    glow.castShadow = false;
    group.add(glow);
  }
  if (parts.grow) {
    const grow = tag(litMesh(parts.grow, materials.grow, false), { kind: 'building', id, role: 'grow' });
    grow.castShadow = false;
    group.add(grow);
  }
  if (parts.rows) {
    const rows = tag(litMesh(parts.rows, materials.crop, shadows), { kind: 'building', id, role: 'rows' });
    group.add(rows);
  }
  place(group, x, z);
  group.scale.setScalar(1.5);
  parent.add(group);
  return group;
}

function buildBeds(parent, materials, shadows) {
  const group = new THREE.Group();
  group.name = 'grow-bed';
  const cells = [];
  const sprout = sproutGeometry();
  for (let index = 0; index < 8; index += 1) {
    const cell = soilCell(index);
    const soil = tag(litMesh(cell.geo, materials.lit, shadows), { kind: 'plot', index, role: 'soil' });
    const plant = tag(litMesh(sprout.clone(), materials.crop, shadows), { kind: 'plot', index, role: 'crop' });
    plant.position.set(cell.x, 0.16, cell.z);
    plant.visible = false;
    group.add(soil, plant);
    cells.push({ soil, plant });
  }
  group.scale.set(0.82, 1, 0.82);
  parent.add(group);
  return { group, cells };
}

function buildNodes(parent, materials, shadows) {
  const byKind = {
    ore: nodeGeometry('ore'),
    ice: nodeGeometry('ice'),
    salvage: nodeGeometry('salvage'),
  };
  const nodes = new Map();
  function ensure(def) {
    if (nodes.has(def.id)) return nodes.get(def.id);
    const kind = def.type === 'ice' ? 'ice' : def.type === 'salvage' ? 'salvage' : 'ore';
    const mesh = tag(litMesh(byKind[kind].clone(), materials.lit, shadows), {
      kind: 'node',
      id: def.id,
      label: def.name,
    });
    const at = gridToWorld(def.x, def.y);
    place(mesh, at.x, at.z);
    const tint = colorOf(NODE_COLORS[def.item] || MARS.ore);
    const colors = mesh.geometry.attributes.color;
    if (kind === 'ore' && colors) {
      for (let i = 0; i < colors.count; i += 1) {
        const mix = i % 5 === 0 ? 0.65 : 0.15;
        colors.setXYZ(i,
          colors.getX(i) * (1 - mix) + tint.r * mix,
          colors.getY(i) * (1 - mix) + tint.g * mix,
          colors.getZ(i) * (1 - mix) + tint.b * mix);
      }
      colors.needsUpdate = true;
    }
    parent.add(mesh);
    nodes.set(def.id, mesh);
    return mesh;
  }
  return { ensure, nodes };
}

function buildColonist(parent, materials, shadows, x, z, name) {
  const group = new THREE.Group();
  group.name = name;
  group.add(tag(litMesh(colonistBody(), materials.lit, shadows), { kind: 'colonist', id: name }));
  const left = litMesh(colonistLeg(), materials.lit, shadows);
  const right = litMesh(colonistLeg(), materials.lit, shadows);
  left.position.x = -0.1;
  right.position.x = 0.1;
  group.add(left, right);
  place(group, x, z);
  group.scale.setScalar(1.35);
  parent.add(group);
  return { group, left, right, name };
}

function scatterRocks(parent, material, shadows, count) {
  const geo = new THREE.IcosahedronGeometry(0.35, 0);
  paint(geo, MARS.rock, 0.06);
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  mesh.name = 'rim-rocks';
  const dummy = new THREE.Object3D();
  const rnd = mulberry32(20260306);
  const pads = [
    { x: HAB_AT.x, z: HAB_AT.z },
    { x: GREENHOUSE_AT.x, z: GREENHOUSE_AT.z },
  ];
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 30) {
    guard += 1;
    const a = rnd() * Math.PI * 2;
    const r = 12 + rnd() * 24;
    if (r < 18 && rnd() < 0.78) continue;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (nearColony(x, z, pads, 3.2)) continue;
    const s = 0.45 + rnd() * 1.15;
    dummy.position.set(x, craterHeight(x, z) + 0.12 * s, z);
    dummy.rotation.set(0, rnd() * Math.PI, 0);
    dummy.scale.set(s * (0.8 + rnd() * 0.5), s * (0.45 + rnd() * 0.4), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    const tint = rnd() > 0.5 ? colorOf(MARS.rockLight) : colorOf(MARS.rock);
    mesh.setColorAt(placed, tint);
    placed += 1;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

function dustPoints(parent, material, count) {
  const positions = new Float32Array(count * 3);
  const rnd = mulberry32(7);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (rnd() - 0.5) * 50;
    positions[i * 3 + 1] = 0.4 + rnd() * 6;
    positions[i * 3 + 2] = (rnd() - 0.5) * 50;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, material);
  points.visible = false;
  points.frustumCulled = false;
  parent.add(points);
  return points;
}

const BUILDING_FACTORIES = {
  habitat: () => ({ geo: habitatGeometry(), glow: habitatGlow() }),
  depot: () => ({ geo: depotGeometry() }),
  solar: () => ({ geo: solarGeometry() }),
  water: () => ({ geo: waterGeometry() }),
  machine: () => ({ geo: machineGeometry() }),
  greenhouse: () => ({ geo: greenhouseFrame(), glass: greenhouseGlass(), grow: greenhouseGlow(), rows: greenhouseRows() }),
  lab: () => ({ geo: labGeometry() }),
  reactor: () => ({ geo: reactorGeometry() }),
};

export function createJezeroScene({ quality = 'high', buildings = [], reducedMotion = false } = {}) {
  const shadows = quality === 'high';
  const scene = new THREE.Scene();
  scene.background = colorOf(MARS.horizon);
  scene.fog = new THREE.FogExp2(MARS.horizon, 0.011);
  const materials = makeMaterials(shadows);

  const sun = new THREE.DirectionalLight(MARS.sun, 4.1);
  const polar = REVIEW_CAMERA.polar;
  const azimuth = REVIEW_CAMERA.azimuth - 0.85;
  sun.position.set(
    Math.sin(polar) * Math.sin(azimuth) * 36,
    Math.cos(polar) * 28 + 12,
    Math.sin(polar) * Math.cos(azimuth) * 36,
  );
  sun.castShadow = shadows;
  if (shadows) {
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 70;
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.04;
  }
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(MARS.hemiSky, MARS.hemiGround, 2);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(MARS.fill, 1.15);
  fill.position.set(-sun.position.x * 0.4, 10, -sun.position.z * 0.2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(MARS.rim, 0.7);
  rim.position.set(-8, 7, -18);
  scene.add(rim);

  const segments = quality === 'low' ? 40 : 68;
  const ground = litMesh(terrainGeometry(segments, 108), materials.lit, shadows);
  ground.name = 'terrain';
  ground.receiveShadow = shadows;
  ground.castShadow = false;
  scene.add(ground);

  const hills = litMesh(hillRing(), materials.lit, false);
  hills.name = 'far-hills';
  hills.castShadow = false;
  scene.add(hills);

  const sky = new THREE.Mesh(skyGeometry(), materials.sky);
  sky.name = 'sky';
  sky.frustumCulled = false;
  scene.add(sky);

  const sunMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5, 0), materials.sun);
  sunMesh.position.copy(sun.position).normalize().multiplyScalar(140);
  sunMesh.name = 'sun';
  scene.add(sunMesh);

  const cloudCount = quality === 'low' ? 2 : 4;
  const clouds = [];
  for (let i = 0; i < cloudCount; i += 1) {
    const cloud = new THREE.Mesh(cloudGeometry(), materials.cloud);
    const a = i / cloudCount * Math.PI * 2;
    cloud.position.set(Math.cos(a) * 28, 26 + (i % 3) * 4, Math.sin(a) * 22 - 6);
    cloud.name = `cloud-${i}`;
    scene.add(cloud);
    clouds.push(cloud);
  }

  const rockCount = quality === 'low' ? 16 : 46;
  scatterRocks(scene, materials.lit, shadows, rockCount);

  const buildingGroups = new Map();
  for (const def of buildings) {
    const factory = BUILDING_FACTORIES[def.id];
    if (!factory) continue;
    const made = factory();
    const at = gridToWorld(def.x, def.y);
    const group = addBuilding(scene, def.id, made, materials, shadows, at.x, at.z);
    buildingGroups.set(def.id, group);
  }

  const landerAt = gridToWorld(5, 10.15);
  const lander = litMesh(landerGeometry(), materials.hull, shadows);
  lander.name = 'lander';
  place(lander, landerAt.x + 2.4, Math.min(16, landerAt.z));
  lander.scale.setScalar(1.35);
  scene.add(lander);
  const pad = litMesh(padGeometry(), materials.lit, false);
  pad.name = 'landing-pad';
  pad.position.set(lander.position.x, lander.position.y + 0.02, lander.position.z);
  pad.receiveShadow = shadows;
  scene.add(pad);
  const rover = litMesh(roverGeometry(), materials.hull, shadows);
  rover.name = 'rover';
  place(rover, lander.position.x - 1.6, lander.position.z + 1.5);
  rover.rotation.y = 0.6;
  scene.add(rover);

  const beds = buildBeds(buildingGroups.get('greenhouse') || scene, materials, shadows);
  const nodeApi = buildNodes(scene, materials, shadows);
  const crew = [0, 1, 2, 3].map((index) => buildColonist(
    scene,
    materials,
    shadows,
    HAB_AT.x - 0.9 + index * 0.7,
    HAB_AT.z + 1.2,
    `colonist-${index}`,
  ));
  crew.forEach((entry, index) => {
    entry.group.visible = index < 2;
  });
  const dust = dustPoints(scene, materials.dust, quality === 'low' ? 90 : 220);

  {
    const disc = new THREE.CircleGeometry(1, 10);
    paint(disc, MARS.shadow, 0);
    disc.rotateX(-Math.PI / 2);
    const contacts = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({
      color: MARS.shadow,
      transparent: true,
      opacity: shadows ? 0.34 : 0.5,
      depthWrite: false,
    }), buildingGroups.size + 4);
    contacts.name = 'contact-shadows';
    const dummy = new THREE.Object3D();
    let i = 0;
    const spots = [...buildingGroups.values(), crew[0].group, crew[1].group, lander, rover];
    for (const group of spots) {
      dummy.position.set(group.position.x, group.position.y + 0.03, group.position.z);
      dummy.scale.setScalar(group === crew[0].group || group === crew[1].group ? 0.7 : 2.15);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      contacts.setMatrixAt(i, dummy.matrix);
      i += 1;
    }
    contacts.count = i;
    contacts.instanceMatrix.needsUpdate = true;
    scene.add(contacts);
  }

  const base = {
    sun: sun.intensity,
    hemi: hemi.intensity,
    fill: fill.intensity,
    rim: rim.intensity,
    fog: scene.fog.density,
    fogColor: scene.fog.color.clone(),
  };
  const clock = { storm: 0, reducedMotion };

  function setBuilt(id, online) {
    const group = buildingGroups.get(id);
    if (!group) return;
    group.traverse((child) => {
      if (!child.isMesh) return;
      if (child.userData.role === 'glass') {
        child.material = online ? materials.glass : materials.ghost;
        child.visible = true;
        return;
      }
      if (child.userData.role === 'glow') {
        child.material = online ? materials.glow : materials.ghost;
        return;
      }
      if (child.userData.role === 'grow') {
        child.material = online ? materials.grow : materials.ghost;
        return;
      }
      if (child.userData.role === 'body') {
        child.material = online ? (id === 'greenhouse' ? materials.lit : materials.hull) : materials.ghost;
      }
      if (child.userData.role === 'rows') child.material = online ? materials.crop : materials.ghost;
    });
  }

  function sync(snapshot) {
    const list = Array.isArray(snapshot.nodes) ? snapshot.nodes : [];
    const seen = new Set();
    for (const def of list) {
      seen.add(def.id);
      const mesh = nodeApi.ensure(def);
      const entry = snapshot.nodeState?.[def.id] || {};
      const locked = def.requiresBuilding && !snapshot.built?.[def.requiresBuilding];
      const depleted = entry.charges <= 0 || entry.cooldownUntil > (snapshot.now || 0);
      mesh.visible = true;
      mesh.userData.disabled = locked || depleted;
      mesh.userData.label = def.name;
      const resting = depleted ? 0.55 : locked ? 1 : 1.3;
      mesh.scale.setScalar(resting);
      mesh.userData.working = snapshot.workingNodeId === def.id;
    }
    for (const [id, mesh] of nodeApi.nodes) {
      if (!seen.has(id)) mesh.visible = false;
    }
    for (const [id, group] of buildingGroups) {
      setBuilt(id, !!snapshot.built?.[id]);
      const faulted = !!snapshot.fault?.[id];
      group.traverse((child) => {
        if (child.isMesh && child.userData.role === 'body' && snapshot.built?.[id]) {
          const solid = id === 'greenhouse' ? materials.lit : materials.hull;
          child.material = faulted ? materials.ghost : solid;
        }
        if (child.isMesh && child.userData.role === 'rows' && snapshot.built?.[id]) {
          child.material = faulted ? materials.ghost : materials.crop;
        }
      });
    }
    const plots = Array.isArray(snapshot.plots) ? snapshot.plots : [];
    const greenhouse = !!snapshot.built?.greenhouse;
    beds.group.visible = true;
    beds.group.traverse((child) => {
      if (child.userData.role === 'soil' || child === beds.group.children[0]) {
        child.material = greenhouse ? materials.lit : materials.ghost;
      }
    });
    beds.cells.forEach((cell, index) => {
      const plot = plots[index];
      cell.soil.visible = index < Math.max(plots.length, greenhouse ? plots.length : 3);
      if (!plot || !plot.crop || !greenhouse) {
        cell.plant.visible = false;
        return;
      }
      cell.plant.visible = true;
      const need = plot.need || (typeof snapshot.cropNeed === 'function' ? snapshot.cropNeed(plot) : 14);
      const growth = Math.min(1, (plot.t || 0) / Math.max(1, need));
      const scale = 0.35 + growth * 0.95;
      cell.plant.scale.setScalar(scale);
      cell.plant.material = plot.disease ? materials.disease : materials.crop;
    });
    const people = Array.isArray(snapshot.colonists) ? snapshot.colonists : [
      { name: 'Ada', job: 'farming', x: HAB_AT.x - 0.6, z: HAB_AT.z + 1.3 },
      { name: 'Ben', job: 'mining', x: HAB_AT.x + 0.8, z: HAB_AT.z + 1.1 },
    ];
    crew.forEach((entry, index) => {
      const person = people[index];
      entry.group.visible = !!person;
      if (!person) return;
      entry.group.userData.target = { x: person.x, z: person.z };
      entry.group.userData.label = person.name ? `${person.name} · ${person.job || 'crew'}` : 'Crew';
      if (snapshot.snapCrew) {
        entry.group.position.set(person.x, craterHeight(person.x, person.z), person.z);
      }
    });
    clock.storm = typeof snapshot.stormAmount === 'number' ? snapshot.stormAmount : 0;
  }

  function applyStorm(amount) {
    const t = Math.min(1, Math.max(0, amount));
    sun.intensity = base.sun * (1 - t * 0.42);
    hemi.intensity = base.hemi * (1 - t * 0.25);
    fill.intensity = base.fill * (1 - t * 0.15);
    rim.intensity = base.rim * (1 - t * 0.55);
    scene.fog.density = base.fog + t * 0.02;
    scene.fog.color.copy(base.fogColor).lerp(colorOf('#c48962'), t * 0.7);
    scene.background.copy(base.fogColor).lerp(colorOf('#a86b48'), t * 0.45);
    dust.visible = t > 0.04;
    materials.dust.opacity = 0.22 + t * 0.4;
    materials.dust.size = 0.85 + t * 0.65;
    sunMesh.visible = t < 0.85;
  }

  function update(time) {
    applyStorm(clock.storm);
    crew.forEach((entry) => {
      if (!entry.group.visible) return;
      const target = entry.group.userData.target;
      if (!target) return;
      const dx = target.x - entry.group.position.x;
      const dz = target.z - entry.group.position.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.08;
      if (moving) {
        const step = Math.min(dist, 0.09);
        entry.group.position.x += (dx / dist) * step;
        entry.group.position.z += (dz / dist) * step;
        entry.group.position.y = craterHeight(entry.group.position.x, entry.group.position.z);
        entry.group.rotation.y = Math.atan2(dx, dz);
      }
      if (!clock.reducedMotion && moving) {
        const swing = Math.sin(time * 0.01 + entry.group.position.x) * 0.6;
        entry.left.rotation.x = swing;
        entry.right.rotation.x = -swing;
      } else {
        entry.left.rotation.x = 0;
        entry.right.rotation.x = 0;
      }
    });
    if (!clock.reducedMotion) {
      clouds.forEach((cloud, index) => {
        cloud.position.x += Math.sin(time * 0.00008 + index) * 0.01;
      });
    }
    if (dust.visible && !clock.reducedMotion) {
      const pos = dust.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        let x = pos.getX(i) + 0.06 + clock.storm * 0.08;
        if (x > 26) x = -26;
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
    }
    for (const mesh of nodeApi.nodes.values()) {
      if (!mesh.visible || !mesh.userData.working || clock.reducedMotion) continue;
      const pulse = 1 + Math.sin(time * 0.012) * 0.06;
      const baseScale = mesh.userData.disabled ? 0.55 : 1.3;
      mesh.scale.setScalar(baseScale * pulse);
    }
  }

  function assetStats() {
    const props = {};
    const heroTris = {};
    const count = (name, object) => (object ? triangleCount(object) : 0);
    heroTris.habitat = count('habitat', buildingGroups.get('habitat'));
    heroTris.greenhouse = count('greenhouse', buildingGroups.get('greenhouse'));
    for (const [id, group] of buildingGroups) {
      if (id === 'habitat' || id === 'greenhouse') continue;
      props[id] = count(id, group);
    }
    props.lander = count('lander', lander);
    props.colonist = count('colonist', crew[0].group);
    props['node-ore'] = Math.round(nodeGeometry('ore').attributes.position.count / 3);
    props['node-ice'] = Math.round(nodeGeometry('ice').attributes.position.count / 3);
    return {
      heroTris,
      props,
      triangles: triangleCount(scene),
      draws: drawEstimate(scene),
      artBytes: 0,
      quality,
    };
  }

  function pickables() {
    const list = [];
    scene.traverse((child) => {
      if (child.isMesh && child.userData.kind && child.visible !== false) list.push(child);
    });
    return list;
  }

  return {
    scene,
    sun,
    materials,
    sync,
    update,
    assetStats,
    pickables,
    quality,
    reducedMotion,
  };
}

export function cameraSpec(name = 'close') {
  if (name === 'wide') return WIDE_CAMERA;
  if (name === 'greenhouse') return GREENHOUSE_CAMERA;
  return REVIEW_CAMERA;
}

export function reviewCamera(aspect, spec = REVIEW_CAMERA) {
  const camera = new THREE.PerspectiveCamera(spec.fov, aspect, spec.near, spec.far);
  const polar = spec.polar;
  const azimuth = spec.azimuth;
  const distance = spec.distance;
  const target = new THREE.Vector3(...spec.target);
  camera.position.set(
    target.x + Math.sin(polar) * Math.sin(azimuth) * distance,
    target.y + Math.cos(polar) * distance,
    target.z + Math.sin(polar) * Math.cos(azimuth) * distance,
  );
  camera.lookAt(target);
  camera.userData.home = {
    target: target.clone(),
    distance,
    azimuth,
    polar,
  };
  return camera;
}
