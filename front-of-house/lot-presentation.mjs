// Cosmetic Lot presentation. Counts/incidents come from the engine snapshot; no simulated transactions.
import * as T from './vendor/three/three.module.min.js';
import { OBJECT_TYPES } from './data.mjs';
import { SERVICE_COLORS } from './service-crowd.mjs';

const MAX_GUESTS = 180, MAX_WORKERS = 9; // a full guest sample plus the largest drawn crew
// Pixel-size hysteresis is deterministic and independent of measured performance.
export const GUEST_DETAIL_PIXELS = Object.freeze({ full: 80, distant: 64 });
const PALETTES = {
  skin: [0xb98c71, 0x704b3b, 0xe0b99c, 0x98664d], clothing: [0x627e8b, 0x80545b, 0x8a8862, 0x384c68, 0xa8b6ba],
  trousers: [0x303c48, 0x4b4945], shoes: [0x252827], hair: [0x28221d, 0x6e5742, 0xa3937d, 0x302e2c],
};
// Split only decorative samples; admission and stage allocation remain engine-owned.
export function stageRepresentatives(crowd, allocation) {
  const displayed = Number.isSafeInteger(crowd) && crowd > 0 ? crowd : 0;
  const known = allocation && Number.isSafeInteger(allocation.main) && allocation.main >= 0 && Number.isSafeInteger(allocation.second) && allocation.second >= 0 && Number.isSafeInteger(allocation.main + allocation.second);
  const total = known ? allocation.main + allocation.second : displayed;
  const visible = known ? Math.min(displayed, total) : displayed;
  const side = known && total ? Math.round(visible * allocation.second / total) : 0, main = visible - side;
  const limit = Math.min(MAX_GUESTS, visible), sideSamples = visible ? Math.min(side, Math.round(limit * side / visible)) : 0;
  return { known: !!known, main: known ? allocation.main : displayed, second: known ? allocation.second : null,
    displayed: { main, second: side }, representatives: { main: limit - sideSamples, second: sideSamples } };
}

// A live Festival has one service sample for the site. Guests who reached the side stage are drawn
// there, so the same share of floor samples leaves the main field. Queues and staff stay on site.
// A version 1 show counts no guests by stage, so its floor splits as the tickets were sold.
export function splitServiceCrowd(serviceCrowd, services, audience = null) {
  const side = services?.lines?.find(line => line.id === 'second');
  const sold = (audience?.main || 0) + (audience?.second || 0), floor = serviceCrowd.actors.filter(a => a.zone === 'floor');
  const crowd = side ? Math.max(0, side.admitted - side.bar.waiting) : sold ? Math.round(serviceCrowd.totals.floor * audience.second / sold) : 0;
  const samples = serviceCrowd.totals.floor ? Math.min(floor.length, Math.round(floor.length * crowd / serviceCrowd.totals.floor)) : 0;
  const moved = new Set(samples ? floor.slice(-samples) : []);
  return { main: { ...serviceCrowd, actors: serviceCrowd.actors.filter(a => !moved.has(a)) }, second: { crowd, samples } };
}

export function createLotPresentation(models, { width = 24, depth = 16, pillars = [], indoor = false } = {}) {
  const group = new T.Group(), ownedGeometry = new Set(), ownedMaterial = new Set();
  const gridPoints = [];
  for (let x = 0; x <= width; x++) gridPoints.push(x, 0.003, 0, x, 0.003, depth);
  for (let y = 0; y <= depth; y++) gridPoints.push(0, 0.003, y, width, 0.003, y);
  function lines(points, color, opacity = 1) {
    const geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points, 3));
    const material = new T.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 });
    ownedGeometry.add(geometry); ownedMaterial.add(material);
    const line = new T.LineSegments(geometry, material); group.add(line); return line;
  }
  const grid = lines(gridPoints, 0xb6bec0, 0.15), fence = lines([], 0x778185, 0.5);
  const markerGeometry = new T.BoxGeometry(1, 1, 1), markerMaterial = new T.MeshBasicMaterial({ color: 0xff725e });
  ownedGeometry.add(markerGeometry); ownedMaterial.add(markerMaterial);
  const marker = new T.Group();
  for (const [scale, y] of [[[0.07, 0.32, 0.07], 0.27], [[0.075, 0.07, 0.075], 0.035]]) {
    const mesh = new T.Mesh(markerGeometry, markerMaterial); mesh.scale.set(...scale); mesh.position.y = y; marker.add(mesh);
  }
  group.add(marker); marker.visible = false;
  const rain = lines(new Float32Array(240 * 6), 0xb9d0df, 0.42); rain.visible = false;
  const template = models.guest(), distantTemplate = models.guest('distant'); template.updateMatrixWorld(true);
  const joints = new Map();
  const batches = template.children.map((part, index) => {
    const material = part.material.clone(); material.color.set(0xffffff); ownedMaterial.add(material);
    const mesh = new T.InstancedMesh(part.geometry, material, MAX_GUESTS + MAX_WORKERS);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.count = 0; mesh.visible = false; group.add(mesh);
    const limb = part.userData.guestLimb, key = limb && `${limb.joint}:${limb.side}`;
    if (limb && !joints.has(key)) joints.set(key, { ...limb, matrix: new T.Matrix4() });
    const far = new T.InstancedMesh(distantTemplate.children[index].geometry, material, MAX_GUESTS + MAX_WORKERS);
    far.castShadow = true; far.receiveShadow = true; far.frustumCulled = false;
    far.count = 0; far.visible = false;
    return { mesh, far, local: part.matrix.clone(), surface: part.name, joint: joints.get(key) };
  });
  batches.forEach(batch => group.add(batch.far));
  const eyePoint = new T.Vector3();
  let details = [], viewKey = '', detailCounts = { full: 0, distant: 0 };
  const transform = new T.Object3D(), matrix = new T.Matrix4(), color = new T.Color();
  const posed = new T.Matrix4();
  let layoutKey = '', actorKey = '', positions = [], crowdCount = 0, fencePanels = 0, gateOpenings = 0, incident = null, offsets = [], lastTime = null, serviceWorkers = 0, disposed = false;
  function rebuildFence(objects) {
    const hasFence = !indoor && objects.some(o => o.type === 'fence');
    const points = []; fencePanels = 0; gateOpenings = 0;
    const edge = (x, y, dx, dy) => {
      const opening = objects.some(o => ['gate', 'exit'].includes(o.type) && o.x === Math.min(width - 1, Math.floor(x)) && o.y === Math.min(depth - 1, Math.floor(y)));
      if (opening) { gateOpenings++; return; }
      fencePanels++;
      const segment = (a, b) => points.push(...a, ...b);
      const at = (u, h) => [x + dx * u, h, y + dy * u];
      segment(at(0, 0), at(0, 1.05)); segment(at(0, 1), at(1, 1)); segment(at(0, 0.1), at(1, 0.1));
      for (let i = 0; i < 10; i++) for (let j = 1; j < 10; j++) {
        const u = i / 10, h = j / 10; segment(at(u, h), at(u + 0.1, h + 0.1)); segment(at(u + 0.1, h), at(u, h + 0.1));
      }
    };
    if (hasFence) {
      for (let x = 0; x < width; x++) { edge(x, 0, 1, 0); edge(x, depth, 1, 0); }
      for (let y = 0; y < depth; y++) { edge(0, y, 0, 1); edge(width, y, 0, 1); }
    }
    fence.geometry.dispose(); ownedGeometry.delete(fence.geometry);
    fence.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points, 3)); ownedGeometry.add(fence.geometry);
    fence.visible = hasFence;
  }
  function rebuildPositions(objects) {
    const occupied = (x, y) => pillars.some(([px, py]) => x >= px && x < px + 1 && y >= py && y < py + 1) || objects.some(o => {
      const s = OBJECT_TYPES[o.type]; if (!s || s.kit) return false;
      const w = o.rot % 2 ? s.h : s.w, h = o.rot % 2 ? s.w : s.h;
      return x >= o.x && x < o.x + w && y >= o.y && y < o.y + h;
    });
    positions = [];
    for (let i = 0; i < width * depth; i++) {
      const n = (i * 137) % (width * depth), x = n % width + 0.5, y = Math.floor(n / width) + 0.5;
      if (!occupied(x, y)) positions.push([x, y]);
    }
  }
  function update(input, objects, heights, motion, limit = MAX_GUESTS, view = null) {
    if (disposed) return;
    const key = JSON.stringify(objects);
    if (key !== layoutKey) { rebuildFence(objects); rebuildPositions(objects); layoutKey = key; }
    const requested = Math.max(0, Math.round(input.crowd || 0));
    const service = input.serviceCrowd;
    const crew = (service?.workers || (service?.worker ? [service.worker] : [])).slice(0, MAX_WORKERS);
    serviceWorkers = crew.length;
    const actors = service ? [...service.actors, ...crew] : null;
    const nextActorKey = `${key}:${requested}:${limit}:${JSON.stringify([input.services?.minute, input.services?.workers || input.services?.worker, service?.totals, service?.actors.length])}`;
    const actorsChanged = nextActorKey !== actorKey;
    if (actorsChanged) {
      crowdCount = actors ? actors.length : Math.min(MAX_GUESTS, Math.max(0, Math.floor(limit)), requested, positions.length);
      actorKey = nextActorKey; lastTime = null;
    }
    const t = motion && Number.isFinite(input.t) ? input.t : 0;
    const nextViewKey = view ? [...view.camera.matrixWorldInverse.elements, ...view.camera.projectionMatrix.elements, view.pixelHeight].join(',') : '';
    if (t !== lastTime || nextViewKey !== viewKey) {
      const poseChanged = t !== lastTime;
      let detailChanged = false;
      detailCounts = { full: 0, distant: 0 };
      group.updateWorldMatrix(true, false);
      for (let i = 0; i < crowdCount; i++) {
        let detail = 'full';
        if (view) {
          eyePoint.set(actors ? actors[i].x : positions[i][0], 0.45 + (motion && actors?.[i]?.moving ? Math.abs(Math.sin(t * 8 + i)) * 0.018 : 0), actors ? actors[i].y : positions[i][1]);
          eyePoint.applyMatrix4(group.matrixWorld).applyMatrix4(view.camera.matrixWorldInverse);
          // A conservative depth bound also covers plan views and articulated limbs.
          const depth = -eyePoint.z - 0.5;
          const pixels = depth <= view.camera.near ? Infinity : 0.9 * Math.abs(view.camera.projectionMatrix.elements[5]) * view.pixelHeight / (2 * depth);
          detail = pixels < (details[i] === 'full' ? GUEST_DETAIL_PIXELS.distant : GUEST_DETAIL_PIXELS.full) ? 'distant' : 'full';
        }
        if (details[i] !== detail) detailChanged = true;
        details[i] = detail;
        detailCounts[detail]++;
      }
      // Camera-only movement still selects geometry, but unchanged tiers reuse authored buffers.
      if (poseChanged || detailChanged) {
        const instances = { full: 0, distant: 0 };
        offsets = [];
        for (let i = 0; i < crowdCount; i++) {
          const sway = motion && t > 0 ? Math.sin(t * 1.2 + i * 1.7) * 0.025 : 0;
          transform.position.set(actors ? actors[i].x : positions[i][0], motion && actors?.[i]?.moving ? Math.abs(Math.sin(t * 8 + i)) * 0.018 : 0, actors ? actors[i].y : positions[i][1]); transform.rotation.set(0, (actors?.[i]?.heading ?? Math.PI) + sway, 0); transform.updateMatrix();
          const detail = details[i], instance = instances[detail]++;
          const walking = motion && actors?.[i]?.moving;
          const waiting = ['gate', 'bar', 'food', 'sanitation'].includes(actors?.[i]?.zone);
          const stride = walking ? Math.sin(t * 8 + i) * 0.28 : 0;
          if (walking || waiting) for (const { joint, side, pivot, matrix: jointMatrix } of joints.values()) {
            const angle = joint === 'hip' ? stride * side : walking ? -stride * side * 0.8 : waiting ? -0.12 : 0;
            const [, y, z] = pivot;
            // Rotation about a fixed joint retains each part's authored shape and attachment.
            jointMatrix.makeRotationX(angle).setPosition(0, y * (1 - Math.cos(angle)) + z * Math.sin(angle), z * (1 - Math.cos(angle)) - y * Math.sin(angle));
          }
          for (const batch of batches) {
            const joint = batch.joint;
            if (joint && (walking || waiting)) { posed.multiplyMatrices(joint.matrix, batch.local); matrix.multiplyMatrices(transform.matrix, posed); }
            else matrix.multiplyMatrices(transform.matrix, batch.local);
            const mesh = detail === 'full' ? batch.mesh : batch.far;
            mesh.setMatrixAt(instance, matrix);
            if (actorsChanged || detailChanged) {
              const palette = PALETTES[batch.surface] || PALETTES.clothing;
              mesh.setColorAt(instance, color.set(batch.surface === 'clothing' && SERVICE_COLORS[actors?.[i]?.zone] || palette[i % palette.length]));
            }
          }
          if (i < 3) offsets.push(sway);
        }
      }
      for (const batch of batches) for (const [detail, mesh] of [['full', batch.mesh], ['distant', batch.far]]) {
        mesh.count = detailCounts[detail]; mesh.visible = mesh.count > 0;
        if (poseChanged || detailChanged) mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor && (actorsChanged || detailChanged)) mesh.instanceColor.needsUpdate = true;
      }
      details.length = crowdCount; lastTime = t; viewKey = nextViewKey;
    }
    grid.visible = !input.night || !!input.showClear;
    // Daylight needs a darker, firmer fence to read against the pale sky and the lot edge.
    fence.material.color.set(input.night ? 0x778185 : 0x3d4549); fence.material.opacity = input.night ? 0.25 : 0.8;
    marker.visible = !!input.incident && input.incident !== 'rain';
    incident = null;
    if (marker.visible) {
      const desired = input.incident === 'pa-dropout' ? ['pa-s', 'pa-m'] : input.incident === 'gate-jam' ? ['gate'] : ['stage'];
      const index = objects.findIndex(o => desired.includes(o.type));
      const o = objects[index], spec = o && OBJECT_TYPES[o.type];
      if (o && spec) {
        marker.position.set(o.x + (o.rot % 2 ? spec.h : spec.w) / 2, (heights[index] || 1) + 0.15, o.y + (o.rot % 2 ? spec.w : spec.h) / 2);
        incident = { id: input.incident, objectIndex: index, type: o.type, position: marker.position.toArray() };
      } else marker.visible = false;
    }
    rain.visible = input.incident === 'rain';
    if (rain.visible) {
      const a = rain.geometry.attributes.position.array;
      for (let i = 0; i < 240; i++) {
        const x = ((i * 73) % (width * 10)) / 10, z = ((i * 47) % (depth * 10)) / 10, y = 4 - ((i * 0.173 + t * 3) % 4);
        a.set([x, y, z, x + 0.03, y - 0.16, z + 0.02], i * 6);
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
  }
  function dispose() {
    if (disposed) return; disposed = true;
    batches.forEach(b => { b.mesh.dispose(); b.far.dispose(); }); ownedGeometry.forEach(g => g.dispose()); ownedMaterial.forEach(m => m.dispose());
    ownedGeometry.clear(); ownedMaterial.clear(); group.clear();
  }
  return { group, update, dispose, info: () => ({ fencePanels, gateOpenings, incident, rain: rain.visible, grid: grid.visible, representativeGuests: crowdCount - serviceWorkers, guestBatches: batches.length * 2, guestDetail: { ...detailCounts }, offsets }) };
}
