/* Jezero 3D presentation: Mars palette, review camera, quality tier, and view choice.
   The style kit's spring yard table is the Earth reference. These values keep its
   roles (warm key, cool fill, hazy horizon, no pure black or white) and shift the
   hues to a dusty butterscotch crater. Shipped art bytes are zero: meshes are
   procedural vertex colours, so the page never needs blob images, workers, or wasm. */

export const MARS = Object.freeze({
  zenith: '#c46a48',
  sky: '#e39a6a',
  horizon: '#f0c9a4',
  sun: '#ffe4c2',
  fill: '#9eb4c8',
  rim: '#ffc896',
  hemiSky: '#e7b48a',
  hemiGround: '#8a4e32',
  floor: '#b4633c',
  floorLight: '#d49262',
  floorDark: '#7a3c28',
  delta: '#b08968',
  path: '#d2b48c',
  rimRock: '#a05a3c',
  farHill: '#c9a088',
  farHillFar: '#d8bfae',
  rock: '#7a4030',
  rockLight: '#b86a48',
  ice: '#d7f0ea',
  iceDeep: '#7eb8b4',
  ore: '#a85a34',
  copper: '#c47a48',
  titanium: '#8e96a4',
  silicate: '#d2c2a4',
  rare: '#c45a78',
  iridium: '#6a7a88',
  salvage: '#8a7868',
  wall: '#e6d4b6',
  wallShade: '#c4a888',
  hull: '#e7f1f6',
  hullShade: '#c5d4de',
  panel: '#f2f6f8',
  seam: '#8ea0ae',
  hatch: '#5c5348',
  habAccent: '#d08a45',
  solarPanel: '#0c161c',
  solarGrid: '#8eb0c4',
  solarFrame: '#d5dee6',
  waterAccent: '#7eb8c4',
  workshop: '#c46a3a',
  dish: '#eee8dc',
  reactorAccent: '#e08a3c',
  windowGlow: '#ffc07a',
  pad: '#6e4636',
  padMark: '#f0e6d4',
  roof: '#7a4634',
  roofLight: '#a86448',
  trim: '#6b4030',
  metal: '#8d7262',
  glass: '#c5ddd4',
  soil: '#5c3a28',
  soilLight: '#7a4e34',
  wood: '#8a5a38',
  crop: '#6f8f45',
  growLight: '#b6f08a',
  cropLight: '#a3c46a',
  cropDark: '#3f5a30',
  disease: '#c4a15a',
  suit: '#d2c0a0',
  suitDark: '#8d6a48',
  visor: '#7eb8c8',
  dust: '#e0b48a',
  shadow: '#4a2e24',
});

export const NODE_COLORS = Object.freeze({
  iron_ore: MARS.ore,
  copper_ore: MARS.copper,
  ice: MARS.ice,
  titanium_ore: MARS.titanium,
  silicate_ore: MARS.silicate,
  rare_ore: MARS.rare,
  iridium_ore: MARS.iridium,
  component: MARS.salvage,
});

/* Azimuth 0 looks from +Z. Polar is radians from +Y.
   The close orbit is the play camera. The wide orbit is the earlier crater frame,
   kept so before/after shots share a camera. */
export const REVIEW_CAMERA = Object.freeze({
  target: [1.6, 1.35, 8.2],
  distance: 27,
  azimuth: 0.46,
  polar: 1.06,
  fov: 38,
  near: 0.08,
  far: 420,
});

/* Close enough to read the crop rows inside the dome. */
export const GREENHOUSE_CAMERA = Object.freeze({
  target: [8.2, 1.15, 3.6],
  distance: 13,
  azimuth: 0.55,
  polar: 1.02,
  fov: 36,
  near: 0.08,
  far: 420,
});

export const WIDE_CAMERA = Object.freeze({
  target: [1.2, 0.8, 3.6],
  distance: 48,
  azimuth: 0.48,
  polar: 1.12,
  fov: 42,
  near: 0.08,
  far: 420,
});

export const BUDGETS = Object.freeze({
  highDraws: 450,
  lowDraws: 250,
  artBytes: Math.round(4.7 * 1024 * 1024),
  heroTris: 2500,
  propTris: 750,
});

export const HOME_REGION = 'landing_basin';

export function resolvePresentation({ search = '', stored = '', region = HOME_REGION, webgl = true } = {}) {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('view');
  if (query === '2d') return '2d';
  if (webgl === false) return '2d';
  if (region && region !== HOME_REGION) return '2d';
  if (query === '3d') return '3d';
  if (stored === '2d') return '2d';
  return '3d';
}

/* The 2D map button drops a forcing ?view= so the stored choice applies.
   ?view=2d with the classic board already showing stays a camera reset. */
export function togglePresentation({ search = '', currently3d = false } = {}) {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const query = params.get('view');
  if (query === '2d' && !currently3d) return { action: 'reset', view: '2d', search };
  const view = currently3d ? '2d' : '3d';
  params.delete('view');
  const next = params.toString();
  return { action: 'switch', view, search: next ? `?${next}` : '' };
}

export function resolveQuality(search = '', hints = {}) {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('quality');
  if (query === 'low' || query === 'high') return query;
  if (Number(hints.deviceMemory) > 0 && Number(hints.deviceMemory) <= 4) return 'low';
  if (hints.coarsePointer && hints.smallScreen) return 'low';
  return 'high';
}

export function stormPreviewRequested(search = '') {
  return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('storm') === '1';
}

/* 0 is clear air. 1 is the full dust storm. An active Great Storm ramps with phase. */
export function stormAmount(state, preview = false) {
  if (preview) return 1;
  if (state?.colony?.event?.id === 'storm') {
    const left = Number(state.colony.event.solsLeft) || 1;
    return Math.min(1, 0.62 + (left > 1 ? 0.28 : 0));
  }
  if (state?.storm?.status !== 'active') return 0;
  const phase = Number(state.storm.phase) || 1;
  return Math.max(0.35, Math.min(1, phase / 8));
}
