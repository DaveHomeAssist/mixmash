/* Procedural low-poly Jezero Crater. One shared lit material, vertex colours,
   instanced rim rocks. No textures, no glTF, no wasm. The greenhouse grow-bed
   is the engine's farm plots, laid out as a raised grid in front of the glass. */

import * as THREE from '../vendor/three/three.module.min.js';
import { MARS, NODE_COLORS, REVIEW_CAMERA } from './presentation.mjs';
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

function gable(w, h, d, x, y, z, slope, end, eave) {
  const hw = w / 2;
  const hd = d / 2;
  const y0 = 0;
  const y1 = h;
  const positions = [
    -hw, y0, hd, hw, y0, hd, hw, y0, -hd, -hw, y0, hd, hw, y0, -hd, -hw, y0, -hd,
    -hw, y0, -hd, 0, y1, -hd, 0, y1, hd, -hw, y0, -hd, 0, y1, hd, -hw, y0, hd,
    hw, y0, hd, 0, y1, hd, 0, y1, -hd, hw, y0, hd, 0, y1, -hd, hw, y0, -hd,
    -hw, y0, hd, 0, y1, hd, -hw, y0, -hd, -hw, y0, -hd, 0, y1, hd, 0, y1, -hd,
    hw, y0, -hd, 0, y1, -hd, hw, y0, hd, hw, y0, hd, 0, y1, -hd, 0, y1, hd,
  ];
  const faceColors = [eave, slope, slope, end, end];
  const arr = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 1) arr[i] = positions[i];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const colors = new Float32Array(positions.length);
  for (let v = 0; v < positions.length / 3; v += 1) {
    const tri = Math.floor(v / 3);
    const face = tri < 2 ? 0 : tri < 4 ? 1 : tri < 6 ? 2 : tri < 8 ? 3 : 4;
    const c = colorOf(faceColors[face]);
    colors[v * 3] = c.r;
    colors[v * 3 + 1] = c.g;
    colors[v * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.translate(x, y, z);
  return geo;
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

const SIDE = [MARS.wallShade, MARS.wall, MARS.roof, MARS.trim, MARS.wall, MARS.wallShade];

function habitatGeometry() {
  return merge([
    box(2.5, 1.45, 2.15, 0, 0.78, 0, [MARS.wallShade, MARS.wall, MARS.roofLight, MARS.trim, MARS.wall, MARS.wallShade]),
    gable(2.85, 0.85, 2.4, 0, 1.5, 0, MARS.roof, MARS.roofLight, MARS.trim),
    box(0.52, 0.92, 0.08, 0, 0.5, 1.12, [MARS.trim, MARS.trim, MARS.trim, MARS.trim, MARS.trim, MARS.trim]),
    box(0.7, 0.1, 0.42, 0, 0.08, 1.32, [MARS.trim, MARS.trim, MARS.wallShade, MARS.trim, MARS.trim, MARS.trim]),
    box(0.34, 0.72, 0.34, 0.72, 2.05, -0.35, [MARS.trim, MARS.trim, MARS.rockLight, MARS.trim, MARS.trim, MARS.trim]),
    box(0.06, 0.85, 0.06, -0.85, 2.15, -0.2, [MARS.metal, MARS.metal, MARS.metal, MARS.metal, MARS.metal, MARS.metal]),
    box(0.22, 0.08, 0.22, -0.85, 2.55, -0.2, [MARS.metal, MARS.metal, MARS.visor, MARS.metal, MARS.metal, MARS.metal]),
    box(0.55, 0.16, 0.16, -0.72, 0.95, 1.16, [MARS.wood, MARS.wood, MARS.cropLight, MARS.wood, MARS.wood, MARS.wood]),
    box(0.55, 0.16, 0.16, 0.72, 0.95, 1.16, [MARS.wood, MARS.wood, MARS.copper, MARS.wood, MARS.wood, MARS.wood]),
  ]);
}

function habitatGlass() {
  return merge([
    box(0.38, 0.3, 0.06, -0.72, 0.95, 1.14, Array(6).fill(MARS.glass)),
    box(0.38, 0.3, 0.06, 0.72, 0.95, 1.14, Array(6).fill(MARS.glass)),
    box(0.28, 0.28, 0.06, 1.28, 0.9, 0.2, Array(6).fill(MARS.glass)),
  ]);
}

function depotGeometry() {
  return merge([
    box(1.5, 0.7, 1.1, -0.2, 0.4, 0.1, SIDE),
    box(1.05, 0.55, 0.85, 0.45, 1.0, -0.15, [MARS.wall, MARS.wallShade, MARS.roofLight, MARS.trim, MARS.wall, MARS.wallShade]),
    box(0.7, 0.4, 0.6, -0.55, 0.95, 0.35, [MARS.roof, MARS.trim, MARS.wallShade, MARS.trim, MARS.roofLight, MARS.roof]),
  ]);
}

function solarGeometry() {
  const panel = box(1.7, 0.06, 0.85, 0, 0, 0, [MARS.metal, MARS.metal, MARS.titanium, MARS.trim, MARS.metal, MARS.metal]);
  panel.rotateX(-0.55);
  panel.translate(0, 1.15, 0);
  const panelB = box(1.7, 0.06, 0.85, 0, 0, 0, [MARS.metal, MARS.metal, MARS.iridium, MARS.trim, MARS.metal, MARS.metal]);
  panelB.rotateX(-0.55);
  panelB.translate(0, 1.15, 1.15);
  return merge([
    panel,
    panelB,
    box(0.08, 1.05, 0.08, -0.7, 0.52, -0.2, Array(6).fill(MARS.metal)),
    box(0.08, 1.05, 0.08, 0.7, 0.52, -0.2, Array(6).fill(MARS.metal)),
    box(0.08, 0.85, 0.08, -0.7, 0.42, 1.15, Array(6).fill(MARS.metal)),
    box(0.08, 0.85, 0.08, 0.7, 0.42, 1.15, Array(6).fill(MARS.metal)),
  ]);
}

function waterGeometry() {
  return merge([
    cylinder(0.55, 0.62, 1.3, 8, 0, 0.7, 0, MARS.metal),
    cone(0.4, 0.45, 8, 0, 1.55, 0, MARS.roof),
    cylinder(0.08, 0.08, 1.5, 6, 0.85, 0.75, 0.1, MARS.trim),
    box(0.7, 0.35, 0.5, 0.9, 0.22, 0.45, SIDE),
  ]);
}

function machineGeometry() {
  return merge([
    box(2.1, 1.2, 1.5, 0, 0.65, 0, [MARS.wallShade, MARS.trim, MARS.roof, MARS.trim, MARS.wall, MARS.metal]),
    box(0.4, 0.9, 0.4, 0.55, 1.65, -0.3, Array(6).fill(MARS.trim)),
    box(0.7, 0.45, 0.08, 0, 0.7, 0.78, [MARS.roof, MARS.roof, MARS.roofLight, MARS.trim, MARS.copper, MARS.roof]),
    cylinder(0.16, 0.16, 0.5, 8, -0.7, 1.35, 0.3, MARS.metal),
  ]);
}

function greenhouseFrame() {
  return merge([
    box(0.1, 1.55, 0.1, -1.15, 0.78, -0.7, Array(6).fill(MARS.wood)),
    box(0.1, 1.55, 0.1, 1.15, 0.78, -0.7, Array(6).fill(MARS.wood)),
    box(0.1, 1.35, 0.1, -1.15, 0.68, 0.85, Array(6).fill(MARS.wood)),
    box(0.1, 1.35, 0.1, 1.15, 0.68, 0.85, Array(6).fill(MARS.wood)),
    gable(2.5, 0.55, 1.7, 0, 1.5, 0.05, MARS.roofLight, MARS.wood, MARS.wood),
    box(2.4, 0.08, 0.08, 0, 1.5, -0.75, Array(6).fill(MARS.wood)),
    box(2.4, 0.08, 0.08, 0, 0.08, -0.75, Array(6).fill(MARS.trim)),
  ]);
}

function greenhouseGlass() {
  return merge([
    box(2.2, 1.25, 0.04, 0, 0.85, -0.78, Array(6).fill(MARS.glass)),
    box(0.04, 1.2, 1.4, -1.15, 0.8, 0.05, Array(6).fill(MARS.glass)),
    box(0.04, 1.2, 1.4, 1.15, 0.8, 0.05, Array(6).fill(MARS.glass)),
    box(1.0, 1.05, 0.04, -0.55, 0.7, 0.88, Array(6).fill(MARS.glass)),
  ]);
}

function labGeometry() {
  return merge([
    box(1.6, 1.05, 1.3, 0, 0.55, 0, SIDE),
    cylinder(0.7, 0.75, 0.45, 8, 0, 1.25, 0, MARS.wall),
    cylinder(0.08, 0.08, 0.7, 6, 0.85, 1.15, -0.2, MARS.metal),
    ico(0.22, 0.85, 1.6, -0.2, MARS.visor, [1.4, 0.45, 1.4]),
  ]);
}

function reactorGeometry() {
  return merge([
    cylinder(0.7, 0.85, 1.15, 8, 0, 0.6, 0, MARS.metal),
    cylinder(0.95, 0.95, 0.12, 8, 0, 1.2, 0, MARS.roofLight),
    cylinder(0.2, 0.2, 0.8, 6, 0, 1.55, 0, MARS.trim),
    box(0.35, 0.5, 0.35, 1.05, 0.3, 0.2, Array(6).fill(MARS.copper)),
  ]);
}

function landerGeometry() {
  return merge([
    cone(0.55, 0.7, 7, 0, 1.15, 0, MARS.wall),
    cylinder(0.28, 0.42, 0.7, 7, 0, 0.55, 0, MARS.metal),
    box(0.08, 0.7, 0.08, 0.45, 0.35, 0.25, Array(6).fill(MARS.trim)),
    box(0.08, 0.7, 0.08, -0.4, 0.35, 0.3, Array(6).fill(MARS.trim)),
    box(0.08, 0.7, 0.08, 0.05, 0.35, -0.48, Array(6).fill(MARS.trim)),
  ]);
}

function bedFrame(count) {
  const cols = Math.min(4, Math.max(1, count));
  const rows = Math.ceil(count / cols);
  const cell = 0.78;
  const w = cols * cell + 0.18;
  const d = rows * cell + 0.18;
  return merge([
    box(w, 0.18, 0.08, 0, 0.16, d / 2, Array(6).fill(MARS.wood)),
    box(w, 0.18, 0.08, 0, 0.16, -d / 2, Array(6).fill(MARS.wood)),
    box(0.08, 0.18, d, -w / 2, 0.16, 0, Array(6).fill(MARS.wood)),
    box(0.08, 0.18, d, w / 2, 0.16, 0, Array(6).fill(MARS.wood)),
    box(w - 0.08, 0.08, d - 0.08, 0, 0.08, 0, [MARS.soil, MARS.soil, MARS.soil, MARS.trim, MARS.soil, MARS.soil]),
  ]);
}

function soilCell(cols, index) {
  const cell = 0.78;
  const rows = Math.ceil(8 / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const w = cols * cell;
  const d = Math.max(1, rows) * cell;
  const x = -w / 2 + cell * 0.5 + col * cell;
  const z = -d / 2 + cell * 0.5 + row * cell;
  return { geo: box(cell - 0.12, 0.06, cell - 0.12, x, 0.2, z, Array(6).fill(MARS.soilLight)), x, z };
}

function sproutGeometry() {
  return merge([
    cylinder(0.05, 0.08, 0.36, 5, 0, 0.22, 0, MARS.cropDark),
    ico(0.2, 0, 0.48, 0, MARS.crop, [1, 0.85, 1]),
    ico(0.13, 0.12, 0.62, 0.04, MARS.cropLight, [1, 0.8, 1]),
    ico(0.1, -0.1, 0.4, 0.06, MARS.cropDark, [1, 0.7, 1]),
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
    color: MARS.glass,
    roughness: 0.08,
    metalness: 0.02,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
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
  return { lit, ghost, glass, crop, disease, sky, sun, cloud, dust };
}

function place(mesh, x, z) {
  mesh.position.set(x, craterHeight(x, z), z);
  return mesh;
}

function tag(mesh, data) {
  mesh.userData = { ...mesh.userData, ...data };
  return mesh;
}

function addBuilding(parent, id, geometry, glassGeo, materials, shadows, x, z) {
  const group = new THREE.Group();
  group.name = id;
  const body = tag(litMesh(geometry, materials.lit, shadows), { kind: 'building', id, role: 'body' });
  group.add(body);
  if (glassGeo) {
    const glass = tag(litMesh(glassGeo, materials.glass, false), { kind: 'building', id, role: 'glass' });
    glass.castShadow = false;
    group.add(glass);
  }
  place(group, x, z);
  parent.add(group);
  return group;
}

function buildBeds(parent, materials, shadows, count) {
  const cols = Math.min(4, count);
  const group = new THREE.Group();
  group.name = 'grow-bed';
  group.add(litMesh(bedFrame(count), materials.lit, shadows));
  const cells = [];
  const sprout = sproutGeometry();
  for (let index = 0; index < count; index += 1) {
    const cell = soilCell(cols, index);
    const soil = tag(litMesh(cell.geo, materials.lit, shadows), { kind: 'plot', index, role: 'soil' });
    const plant = tag(litMesh(sprout.clone(), materials.crop, shadows), { kind: 'plot', index, role: 'crop' });
    plant.position.set(cell.x, 0.22, cell.z);
    plant.visible = false;
    group.add(soil, plant);
    cells.push({ soil, plant });
  }
  group.position.set(GREENHOUSE_AT.x, craterHeight(GREENHOUSE_AT.x, GREENHOUSE_AT.z), GREENHOUSE_AT.z + 2.15);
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
  habitat: () => ({ geo: habitatGeometry(), glass: habitatGlass() }),
  depot: () => ({ geo: depotGeometry() }),
  solar: () => ({ geo: solarGeometry() }),
  water: () => ({ geo: waterGeometry() }),
  machine: () => ({ geo: machineGeometry() }),
  greenhouse: () => ({ geo: greenhouseFrame(), glass: greenhouseGlass() }),
  lab: () => ({ geo: labGeometry() }),
  reactor: () => ({ geo: reactorGeometry() }),
};

export function createJezeroScene({ quality = 'high', buildings = [], reducedMotion = false } = {}) {
  const shadows = quality === 'high';
  const scene = new THREE.Scene();
  scene.background = colorOf(MARS.horizon);
  scene.fog = new THREE.FogExp2(MARS.horizon, 0.011);
  const materials = makeMaterials(shadows);

  const sun = new THREE.DirectionalLight(MARS.sun, 5.4);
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
  const fill = new THREE.DirectionalLight(MARS.fill, 0.85);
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
    const group = addBuilding(scene, def.id, made.geo, made.glass, materials, shadows, at.x, at.z);
    buildingGroups.set(def.id, group);
  }

  const landerAt = gridToWorld(5, 10.15);
  const lander = litMesh(landerGeometry(), materials.lit, shadows);
  lander.name = 'lander';
  place(lander, landerAt.x + 1.8, Math.min(16, landerAt.z));
  scene.add(lander);

  const beds = buildBeds(scene, materials, shadows, 4);
  const nodeApi = buildNodes(scene, materials, shadows);
  const player = buildColonist(scene, materials, shadows, HAB_AT.x - 0.8, HAB_AT.z + 1.3, 'colonist');
  const crew = buildColonist(scene, materials, shadows, HAB_AT.x + 1.5, HAB_AT.z + 0.4, 'surveyor');
  const dust = dustPoints(scene, materials.dust, quality === 'low' ? 90 : 220);

  if (!shadows) {
    const disc = new THREE.CircleGeometry(1, 10);
    paint(disc, MARS.shadow, 0);
    disc.rotateX(-Math.PI / 2);
    const contacts = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({
      color: MARS.shadow,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }), buildingGroups.size + 2);
    contacts.name = 'contact-shadows';
    const dummy = new THREE.Object3D();
    let i = 0;
    const spots = [...buildingGroups.values(), player.group, crew.group];
    for (const group of spots) {
      dummy.position.set(group.position.x, group.position.y + 0.03, group.position.z);
      dummy.scale.setScalar(group === player.group || group === crew.group ? 0.55 : 1.6);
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
      if (child.userData.role === 'body') child.material = online ? materials.lit : materials.ghost;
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
      const resting = depleted ? 0.6 : locked ? 1.15 : 1.75;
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
          child.material = faulted ? materials.ghost : materials.lit;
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
      const need = typeof snapshot.cropNeed === 'function' ? snapshot.cropNeed(plot) : 14;
      const growth = Math.min(1, (plot.t || 0) / Math.max(1, need));
      const scale = 0.35 + growth * 0.95;
      cell.plant.scale.setScalar(scale);
      cell.plant.material = plot.disease ? materials.disease : materials.crop;
    });
    const playerAt = gridToWorld(snapshot.player?.x ?? 5, snapshot.player?.y ?? 9);
    player.group.userData.target = playerAt;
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
    const target = player.group.userData.target;
    if (target) {
      const dx = target.x - player.group.position.x;
      const dz = target.z - player.group.position.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.08;
      if (moving) {
        const step = Math.min(dist, 1.6 * 0.016);
        player.group.position.x += dx / dist * step;
        player.group.position.z += dz / dist * step;
        player.group.position.y = craterHeight(player.group.position.x, player.group.position.z);
        player.group.rotation.y = Math.atan2(dx, dz);
      }
      if (!clock.reducedMotion && moving) {
        const swing = Math.sin(time * 0.01) * 0.6;
        player.left.rotation.x = swing;
        player.right.rotation.x = -swing;
      } else {
        player.left.rotation.x = 0;
        player.right.rotation.x = 0;
        if (!clock.reducedMotion) {
          const bob = Math.sin(time * 0.002) * 0.03;
          crew.group.position.y = craterHeight(crew.group.position.x, crew.group.position.z) + bob;
        }
      }
    }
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
      const baseScale = mesh.userData.disabled ? 0.6 : 1.75;
      mesh.scale.setScalar(baseScale * pulse);
    }
  }

  function assetStats() {
    const props = {};
    const heroTris = {};
    const count = (name, object) => (object ? triangleCount(object) : 0);
    heroTris.habitat = count('habitat', buildingGroups.get('habitat'));
    heroTris.greenhouse = count('greenhouse', buildingGroups.get('greenhouse')) + triangleCount(beds.group);
    for (const [id, group] of buildingGroups) {
      if (id === 'habitat' || id === 'greenhouse') continue;
      props[id] = count(id, group);
    }
    props.lander = count('lander', lander);
    props.colonist = count('colonist', player.group);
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

export function reviewCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(REVIEW_CAMERA.fov, aspect, REVIEW_CAMERA.near, REVIEW_CAMERA.far);
  const polar = REVIEW_CAMERA.polar;
  const azimuth = REVIEW_CAMERA.azimuth;
  const distance = REVIEW_CAMERA.distance;
  const target = new THREE.Vector3(...REVIEW_CAMERA.target);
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
