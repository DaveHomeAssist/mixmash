/* WebGL owner for the Jezero crater. One renderer, created on first show,
   paused while the 2D board or a hidden tab is up. Pointer: one finger pans,
   wheel or pinch zooms, right-drag or two-finger twist rotates. Pitch stays
   in the isometric band. Picks call back into the existing command queue. */

import * as THREE from '../vendor/three/three.module.min.js';
import { REVIEW_CAMERA } from './presentation.mjs';
import { cameraSpec, createJezeroScene, reviewCamera } from './scene.mjs';

const MIN_DISTANCE = 14;
const MAX_DISTANCE = 68;
const MIN_POLAR = 0.72;
const MAX_POLAR = 1.18;
const DRAG_PX = 6;

export function mountJezeroView({
  canvas,
  viewport,
  quality = 'high',
  reducedMotion = false,
  stormPreview = false,
  buildings = [],
  onPick,
  onHover,
} = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality === 'high',
    alpha: false,
    stencil: false,
    powerPreference: quality === 'low' ? 'low-power' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) {
    renderer.dispose();
    throw new Error('WebGL unavailable');
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = quality === 'high';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxDpr = quality === 'low' ? 1.25 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

  const world = createJezeroScene({ quality, buildings, reducedMotion });
  const camera = reviewCamera(1);
  const orbit = {
    target: camera.userData.home.target.clone(),
    distance: camera.userData.home.distance,
    azimuth: camera.userData.home.azimuth,
    polar: camera.userData.home.polar,
  };
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointers = new Map();
  let gesture = null;
  let drag = 0;
  let frame = 0;
  let running = false;
  let preview = stormPreview;
  let lastHover = '';
  let lastSnapshot = null;

  function applyOrbit() {
    const home = camera.userData.home.target;
    orbit.target.y = home.y;
    const span = 20;
    orbit.target.x = Math.min(span, Math.max(-span, orbit.target.x));
    orbit.target.z = Math.min(span, Math.max(-span, orbit.target.z));
    orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance));
    orbit.polar = Math.min(MAX_POLAR, Math.max(MIN_POLAR, orbit.polar));
    camera.position.set(
      orbit.target.x + Math.sin(orbit.polar) * Math.sin(orbit.azimuth) * orbit.distance,
      orbit.target.y + Math.cos(orbit.polar) * orbit.distance,
      orbit.target.z + Math.sin(orbit.polar) * Math.cos(orbit.azimuth) * orbit.distance,
    );
    camera.lookAt(orbit.target);
  }

  function resize() {
    const rect = viewport.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function ndc(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function hitAt(clientX, clientY) {
    ndc({ clientX, clientY });
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(world.pickables(), false);
    const usable = [];
    for (const hit of hits) {
      const data = hit.object.userData;
      if (!data?.kind || data.disabled) continue;
      if (data.role === 'glass' || data.role === 'grow' || data.role === 'rows') continue;
      usable.push(hit);
    }
    const plot = usable.find((hit) => hit.object.userData.kind === 'plot');
    const hit = plot || usable[0];
    if (!hit) return null;
    return { ...hit.object.userData, point: hit.point };
  }

  function pan(dx, dy) {
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const scale = orbit.distance * 0.0016;
    orbit.target.addScaledVector(right, -dx * scale);
    orbit.target.addScaledVector(forward, dy * scale);
    applyOrbit();
  }

  function pointerGesture() {
    const pts = [...pointers.values()];
    if (pts.length < 2) return null;
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      angle: Math.atan2(dy, dx),
      midX: (pts[0].x + pts[1].x) / 2,
      midY: (pts[0].y + pts[1].y) / 2,
    };
  }

  function onPointerDown(event) {
    event.stopPropagation();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, button: event.button });
    drag = 0;
    gesture = pointerGesture();
    if (pointers.size === 1) {
      try { canvas.setPointerCapture(event.pointerId); } catch { /* best effort */ }
    }
  }

  function onPointerMove(event) {
    if (pointers.has(event.pointerId)) event.stopPropagation();
    if (!pointers.has(event.pointerId)) {
      const found = hitAt(event.clientX, event.clientY);
      const label = found?.label || found?.id || '';
      if (label !== lastHover) {
        lastHover = label;
        onHover?.(label);
      }
      return;
    }
    const prev = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, button: prev.button });
    drag += Math.hypot(event.clientX - prev.x, event.clientY - prev.y);
    if (pointers.size >= 2 && gesture) {
      const next = pointerGesture();
      if (!next || gesture.dist <= 0) return;
      orbit.distance *= gesture.dist / next.dist;
      let twist = next.angle - gesture.angle;
      if (twist > Math.PI) twist -= Math.PI * 2;
      if (twist < -Math.PI) twist += Math.PI * 2;
      orbit.azimuth -= twist;
      pan(next.midX - gesture.midX, next.midY - gesture.midY);
      gesture = next;
      return;
    }
    const rotate = prev.button === 2 || event.shiftKey || event.altKey;
    if (rotate) {
      orbit.azimuth -= (event.clientX - prev.x) * 0.008;
      orbit.polar = Math.min(MAX_POLAR, Math.max(MIN_POLAR, orbit.polar + (event.clientY - prev.y) * 0.004));
      applyOrbit();
      return;
    }
    pan(event.clientX - prev.x, event.clientY - prev.y);
  }

  function onPointerUp(event) {
    event.stopPropagation();
    const moved = drag;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) gesture = null;
    if (pointers.size === 0 && moved < DRAG_PX) {
      const found = hitAt(event.clientX, event.clientY);
      if (found) onPick?.(found);
    }
  }

  function onWheel(event) {
    event.preventDefault();
    event.stopPropagation();
    orbit.distance *= event.deltaY > 0 ? 1.08 : 1 / 1.08;
    applyOrbit();
  }

  function onKey(event) {
    if (canvas.hidden) return;
    if (event.target?.closest?.('button, a, input, textarea, select, [role="tab"]')) return;
    const step = 18;
    if (event.key === 'ArrowLeft') pan(-step, 0);
    else if (event.key === 'ArrowRight') pan(step, 0);
    else if (event.key === 'ArrowUp') pan(0, step);
    else if (event.key === 'ArrowDown') pan(0, -step);
    else if (event.key === 'q' || event.key === 'Q') orbit.azimuth -= 0.08;
    else if (event.key === 'e' || event.key === 'E') orbit.azimuth += 0.08;
    else if (event.key === '+' || event.key === '=') orbit.distance /= 1.08;
    else if (event.key === '-' || event.key === '_') orbit.distance *= 1.08;
    else return;
    event.preventDefault();
    applyOrbit();
  }

  function onContext(event) {
    event.preventDefault();
  }

  function loop(time) {
    world.update(time);
    renderer.render(world.scene, camera);
  }

  function start() {
    if (running || canvas.hidden) return;
    running = true;
    renderer.setAnimationLoop(loop);
  }

  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }

  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  const observer = new ResizeObserver(() => resize());
  observer.observe(viewport);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContext);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);

  applyOrbit();
  resize();
  canvas.hidden = false;
  start();

  function project(kind, id) {
    let found = null;
    world.scene.traverse((child) => {
      if (found || !child.userData) return;
      if (child.userData.kind === kind && (child.userData.id === id || child.userData.index === id)) {
        found = child;
      }
    });
    if (!found) return null;
    const point = new THREE.Vector3();
    found.getWorldPosition(point);
    point.project(camera);
    const rect = canvas.getBoundingClientRect();
    return {
      x: (point.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-point.y * 0.5 + 0.5) * rect.height + rect.top,
      behind: point.z > 1,
    };
  }

  function stats() {
    renderer.info.autoReset = false;
    renderer.info.reset();
    renderer.render(world.scene, camera);
    const info = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      points: renderer.info.render.points,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      quality,
      artBytes: 0,
      frame: frame += 1,
    };
    renderer.info.autoReset = true;
    return info;
  }

  return {
    quality,
    sync(snapshot) {
      lastSnapshot = snapshot;
      world.sync({ ...snapshot, stormAmount: preview ? 1 : (snapshot.stormAmount || 0) });
    },
    setStormPreview(on) {
      preview = !!on;
      if (lastSnapshot) world.sync({ ...lastSnapshot, stormAmount: preview ? 1 : (lastSnapshot.stormAmount || 0) });
    },
    resetCamera() {
      const home = camera.userData.home;
      orbit.target.copy(home.target);
      orbit.distance = home.distance;
      orbit.azimuth = home.azimuth;
      orbit.polar = home.polar;
      applyOrbit();
    },
    setCamera(name) {
      const spec = cameraSpec(name);
      orbit.target.set(spec.target[0], spec.target[1], spec.target[2]);
      orbit.distance = spec.distance;
      orbit.azimuth = spec.azimuth;
      orbit.polar = spec.polar;
      camera.fov = spec.fov;
      camera.near = spec.near;
      camera.far = spec.far;
      camera.updateProjectionMatrix();
      camera.userData.home = {
        target: orbit.target.clone(),
        distance: spec.distance,
        azimuth: spec.azimuth,
        polar: spec.polar,
      };
      applyOrbit();
    },
    project,
    pickAt: hitAt,
    stats,
    assetStats: () => world.assetStats(),
    resize,
    pause: stop,
    resume: start,
    dispose() {
      stop();
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContext);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      world.scene.traverse((child) => {
        child.geometry?.dispose?.();
      });
      Object.values(world.materials).forEach((material) => material.dispose?.());
      renderer.dispose();
      canvas.hidden = true;
    },
  };
}

export { REVIEW_CAMERA };
