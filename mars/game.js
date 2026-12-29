import { emojiHTML, spriteIds, spriteOrEmoji } from './sprites.mjs';
import { SpriteBitmapCache } from './sprite-canvas.mjs';
import { CommissionedArtCache } from './commissioned-art.mjs';
import { RENDER_CONTRACT, projectGrid } from './render-contract.mjs';
import {
  BUILD_TIERS,
  EXPEDITION_NODE,
  BUILDINGS,
  CRAFT_RECIPES,
  CROPS,
  EQUIP_SLOTS,
  EQUIP_TIERS,
  ITEMS,
  NODES,
  REGIONS,
  RESEARCH,
  ROVERS,
  MAX_TIER,
  OBJECTIVES,
  OVERCLOCK_LVL,
  SKILLS,
  SMELT_RECIPES,
  advanceState,
  cropNeed,
  droneCap,
  applyCommand,
  createState,
  equipStats,
  levelForXp,
  packCap,
  packSlots,
  publicState,
  researchTierOpen,
  sanitizeState,
  TICKS_PER_SOL,
  v4SignedState,
} from './engine.mjs';
import { colonyReport, MARS_CROPS, JOBS } from './colony.mjs';
import { gridToWorld } from './view3d/layout.mjs';
import {
  resolvePresentation,
  resolveQuality,
  stormAmount,
  stormPreviewRequested,
  togglePresentation,
} from './view3d/presentation.mjs';

const STORAGE_KEY = 'marsscape.session.v4';
const SESSION_KEY = 'marsscape.sessionId.v4';
// Engine v4 changed the state shape, so the keys moved. The v3 keys are still read
// once on load: without this the key bump silently orphans an existing colony and
// mints a fresh session id, abandoning the authority session the player was on.
// The v3 entries are never deleted — they stay as a rollback copy.
const LEGACY_STORAGE_KEY = 'marsscape.session.v3';
const LEGACY_SESSION_KEY = 'marsscape.sessionId.v3';
const ASSET_MANIFEST = './assets/manifest.json';
const PIXEL_MODE_KEY = 'marsscape.pixelMode.v1';
const VIEW_KEY = 'marsscape.view.v1';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '']);
const API_BASE = resolveApiBase();
const CANVAS_W = RENDER_CONTRACT.board.canvasWidth;
// Q-006: the boot screen never waits on the colony authority longer than this. A
// hung request (no response, no error) used to leave "Checking colony authority..."
// up forever, with Start Expedition not yet wired.
const AUTHORITY_BOOT_TIMEOUT_MS = 8000;
const CANVAS_H = RENDER_CONTRACT.board.canvasHeight;
const CANVAS_ORIGIN_X = RENDER_CONTRACT.board.originX;
const CANVAS_ORIGIN_Y = RENDER_CONTRACT.board.originY;
const BOARD_SIZE = RENDER_CONTRACT.board.columns;
const COMMISSIONED_NODE_IDS = Object.freeze({
  ice: 'blue_crystal',
  iron_ore: 'common_ore',
});
const COMMISSIONED_BUILDING_IDS = Object.freeze({
  habitat: 'habitat',
  depot: 'storage',
  solar: 'solar_array',
});

let state = createState();
let sessionId = getOrCreateSessionId();
let mode = 'checking';
let activeTab = new URLSearchParams(window.location.search).get('view') === '2d' ? 'skills' : 'colony';
let selectedCrop = 'potato';
let colonyClock = 0;
let pulseBusy = false;
let commandQueue = Promise.resolve();
// Commands the engine runs on the action timer (requireIdle). A click while the
// colonist is still working waits for the timer instead of being refused.
const TIMED_COMMANDS = new Set(['gather', 'smelt', 'purify', 'service']);
const BUSY_WAIT_CAP_MS = 8000;
const MAX_QUEUED_COMMANDS = 4;
let queuedCommands = 0;
let workingNodeId = '';
let workingTimer = 0;
let saveTimer = 0;
let pendingCommands = [];
let assetsReady = false;
let spriteBitmapsReady = 0;
let commissionedBitmapsReady = 0;
let pixelMode = readPixelMode();
let view3d = null;
let view3dPromise = null;
let webglOk = true;
let commissionedWarnings = [];
let artAnimationFrame = 0;
let renderTelemetry = {
  pixelMode,
  spritesDrawn: 0,
  commissionedDrawn: 0,
  legacySpritesDrawn: 0,
  proceduralDrawn: 0,
  bitmapCount: 0,
  commissionedBitmaps: 0,
  commissionedIndexedAssets: 0,
  commissionedWarnings: 0,
};

const el = {
  appShell: document.querySelector('#appShell'),
  boot: document.querySelector('#boot'),
  bootStatus: document.querySelector('#bootStatus'),
  bootRecovery: document.querySelector('#bootRecovery'),
  bootRetryButton: document.querySelector('#bootRetryButton'),
  bootOfflineButton: document.querySelector('#bootOfflineButton'),
  bootExportButton: document.querySelector('#bootExportButton'),
  bootSol: document.querySelector('#bootSol'),
  startButton: document.querySelector('#startButton'),
  authorityStatus: document.querySelector('#authorityStatus'),
  isoViewport: document.querySelector('#isoViewport'),
  isoBoard: document.querySelector('#isoBoard'),
  jezeroCanvas: document.querySelector('#jezeroCanvas'),
  mapA11y: document.querySelector('#mapA11y'),
  viewReset: document.querySelector('#viewReset'),
  panelBody: document.querySelector('#panelBody'),
  eventLog: document.querySelector('#eventLog'),
  actionReadout: document.querySelector('#actionReadout'),
  toastStack: document.querySelector('#toastStack'),
  oxygenMeter: document.querySelector('#oxygenMeter'),
  powerMeter: document.querySelector('#powerMeter'),
  oxygenValue: document.querySelector('#oxygenValue'),
  powerValue: document.querySelector('#powerValue'),
  oxygenBar: document.querySelector('#oxygenBar'),
  powerBar: document.querySelector('#powerBar'),
  solValue: document.querySelector('#solValue'),
  regionLabel: document.querySelector('#regionLabel'),
  tabs: document.querySelector('#tabs'),
  tickButton: document.querySelector('#tickButton'),
  exportButton: document.querySelector('#exportButton'),
  importButton: document.querySelector('#importButton'),
  pixelModeButton: document.querySelector('#pixelModeButton'),
  resetButton: document.querySelector('#resetButton'),
};

class AssetLoader {
  constructor(manifestPath) {
    this.manifestUrl = new URL(manifestPath, window.location.href);
    this.assets = new Map();
  }

  async load() {
    const response = await fetch(this.manifestUrl, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`Asset manifest failed (${response.status})`);
    const manifest = await response.json();
    const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
    await Promise.all(assets.map((asset) => this.loadAsset(asset)));
  }

  async loadAsset(asset) {
    if (!asset?.id || !asset?.src) throw new Error('Bad asset manifest entry');
    const url = new URL(asset.src, this.manifestUrl);
    if (asset.type === 'image') {
      const image = new Image();
      image.decoding = 'async';
      image.src = url.href;
      await image.decode().catch(() => new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      }));
      this.assets.set(asset.id, image);
      return;
    }
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`Asset failed: ${asset.id}`);
    this.assets.set(asset.id, await response.text());
  }

  get(id) {
    return this.assets.get(id);
  }
}

class LocalEnvelopeSigner {
  constructor() {
    this.keyPromise = this.loadKey();
  }

  async sign(text) {
    const key = await this.keyPromise;
    const bytes = new TextEncoder().encode(text);
    const signature = await crypto.subtle.sign('HMAC', key, bytes);
    return base64Url(new Uint8Array(signature));
  }

  async verify(text, signature) {
    if (!signature || typeof signature !== 'string') return false;
    const key = await this.keyPromise;
    const bytes = new TextEncoder().encode(text);
    const raw = base64UrlToBytes(signature);
    return crypto.subtle.verify('HMAC', key, raw, bytes);
  }

  async loadKey() {
    if (!crypto.subtle) throw new Error('WebCrypto HMAC is unavailable');
    const stored = await this.readStoredKey().catch(() => null);
    if (stored) return stored;
    const key = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    await this.writeStoredKey(key).catch(() => {});
    return key;
  }

  async openDb() {
    if (!window.indexedDB) return null;
    return new Promise((resolve, reject) => {
      const request = window.indexedDB.open('marsscape-secure-v1', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('keys');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async readStoredKey() {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction('keys', 'readonly');
      const request = tx.objectStore('keys').get('local-envelope-hmac');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async writeStoredKey(key) {
    const db = await this.openDb();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction('keys', 'readwrite');
      tx.objectStore('keys').put(key, 'local-envelope-hmac');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}

const assetLoader = new AssetLoader(ASSET_MANIFEST);
const spriteCache = new SpriteBitmapCache();
const commissionedCache = new CommissionedArtCache({
  onWarning(warning) {
    commissionedWarnings = [...commissionedWarnings.slice(-19), warning];
    console.warn(`[MarsScape commissioned art] ${warning.code}: ${warning.id}. ${warning.response}`);
  },
});
const localSigner = new LocalEnvelopeSigner();

boot();

function resolveApiBase() {
  const configured = document.querySelector('meta[name="marsscape-api-base"]')?.content?.trim();
  if (configured && !LOCAL_HOSTS.has(window.location.hostname)) {
    return new URL(configured, window.location.href);
  }
  return new URL('api/', window.location.href);
}

async function boot() {
  setBootStatus('Preparing the expedition...');
  const [assetResult, spriteResult, commissionedResult] = await Promise.allSettled([
    assetLoader.load(),
    spriteCache.prime(spriteIds()),
    commissionedCache.loadAndPrime(),
  ]);
  assetsReady = assetResult.status === 'fulfilled';
  spriteBitmapsReady = spriteResult.status === 'fulfilled' ? spriteResult.value : 0;
  commissionedBitmapsReady = commissionedResult.status === 'fulfilled' ? commissionedResult.value.prime.loaded : 0;
  if (!(assetsReady || spriteBitmapsReady > 0 || commissionedResult.status === 'fulfilled')) {
    console.warn('[MarsScape] Asset preload failed. Procedural fallback active.');
  }
  setBootStatus('Checking colony authority...');

  const local = await readLocalEnvelope();
  if (local?.state) {
    state = sanitizeState(local.state);
    pendingCommands = Array.isArray(local.pendingCommands) ? local.pendingCommands.slice(0, 80) : [];
    if (local.migratedFrom === 'v3') await writeLocalEnvelope(local.signature || '');
  }
  render();
  renderBootMission();
  wireBootRecovery();
  await connectAuthorityAtBoot();
}

let bootEventsWired = false;
let bootAuthorityAttempt = 0;

// Ask the colony authority for this session, bounded by AUTHORITY_BOOT_TIMEOUT_MS.
// Returns 'timeout' when it does not answer in time; otherwise finishes boot.
async function connectAuthorityAtBoot() {
  const attempt = ++bootAuthorityAttempt;
  setBootStatus('Checking colony authority...');
  // One budget for the whole boot exchange, including replaying queued offline commands.
  const deadline = Date.now() + AUTHORITY_BOOT_TIMEOUT_MS;
  const remaining = () => Math.max(1, deadline - Date.now());
  let timedOut = false;
  try {
    const payload = await apiPost('sessions', { sessionId, state }, { timeoutMs: remaining() });
    if (attempt !== bootAuthorityAttempt || bootEventsWired) return 'stale';
    if (!authorityServesColony(payload)) {
      mode = 'offline';
      setBootStatus('Colony loop is local until the authority is updated.');
    } else {
      applyServerPayload(payload);
      mode = 'online';
      setBootStatus('Authority online. Server state loaded.');
      await flushPendingCommands({ deadline });
    }
  } catch (error) {
    if (attempt !== bootAuthorityAttempt || bootEventsWired) return 'stale';
    if (error?.code === 'AUTHORITY_TIMEOUT') {
      timedOut = true;
    } else {
      mode = 'offline';
      setBootStatus('Authority unavailable. Running local offline mode.');
    }
  }
  if (timedOut) {
    showBootRecovery();
    return 'timeout';
  }
  finishBoot();
  return 'settled';
}

function finishBoot() {
  if (bootEventsWired) return;
  bootEventsWired = true;
  hideBootRecovery();
  el.startButton.disabled = false;
  render();
  renderBootMission();
  wireEvents();
  exposeTestHooks();
  setInterval(reconnectIfNeeded, 10_000);
}

function showBootRecovery() {
  mode = 'offline';
  setBootStatus('The colony authority did not answer. Retry, continue offline, or export your save.');
  if (el.bootRecovery) el.bootRecovery.hidden = false;
  // Start Expedition only works once boot finishes, so do not offer a dead button.
  el.startButton.hidden = true;
  el.bootRetryButton?.focus();
}

function hideBootRecovery() {
  if (el.bootRecovery) el.bootRecovery.hidden = true;
  el.startButton.hidden = false;
}

function wireBootRecovery() {
  el.bootRetryButton?.addEventListener('click', async () => {
    if (bootEventsWired) return;
    el.bootRetryButton.disabled = true;
    try {
      await connectAuthorityAtBoot();
    } finally {
      el.bootRetryButton.disabled = false;
    }
  });
  el.bootOfflineButton?.addEventListener('click', () => {
    if (bootEventsWired) return;
    bootAuthorityAttempt += 1; // ignore a late answer from the abandoned request
    mode = 'offline';
    setBootStatus('Continuing offline. Your colony is saved on this device.');
    finishBoot();
  });
  el.bootExportButton?.addEventListener('click', () => exportSave());
}

function wireEvents() {
  el.startButton.addEventListener('click', startGame);
  el.tabs.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tab]');
    if (!button) return;
    activeTab = button.dataset.tab;
    render();
  });
  el.tabs.addEventListener('keydown', handleTabKeys);
  // The Log tab only exists on phones; leaving that width returns to Skills.
  const phoneLayout = window.matchMedia?.('(max-width: 768px)');
  phoneLayout?.addEventListener?.('change', (event) => {
    if (!event.matches && activeTab === 'log') {
      activeTab = 'skills';
      render();
    }
  });
  setupViewportControls();
  el.tickButton.addEventListener('click', () => enqueueCommand('tick'));
  el.exportButton.addEventListener('click', exportSave);
  el.importButton.addEventListener('click', importSave);
  el.pixelModeButton.addEventListener('click', () => {
    pixelMode = !pixelMode;
    writeStorage(PIXEL_MODE_KEY, pixelMode ? 'on' : 'off');
    render();
    showToast('Renderer changed', pixelMode ? 'Pixel art is on.' : 'Procedural fallback is on.');
  });
  el.resetButton.addEventListener('click', () => {
    if (window.confirm('Reset this MarsScape session?')) enqueueCommand('reset');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveLocalSoon(true);
      if (artAnimationFrame) {
        cancelAnimationFrame(artAnimationFrame);
        artAnimationFrame = 0;
      }
    } else {
      syncArtAnimation();
    }
  });
}

// MS-105: pinch/drag/wheel navigation for the isometric colony map.
const MIN_VIEW_SCALE = 0.5;
const MAX_VIEW_SCALE = 2.5;
const MAX_PAN_PX = 900;
const DRAG_THRESHOLD_PX = 6;

const viewTransform = { scale: 1, x: 0, y: 0 };
const activePointers = new Map();
let pinchStartDistance = 0;
let pinchStartScale = 1;
let panStart = null;
let viewportDragged = false;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function applyViewTransform() {
  if (!el.isoBoard) return;
  el.isoBoard.style.setProperty('--user-scale', String(viewTransform.scale));
  el.isoBoard.style.setProperty('--pan-x', `${viewTransform.x}px`);
  el.isoBoard.style.setProperty('--pan-y', `${viewTransform.y}px`);
  syncViewChrome();
}

function setViewScale(nextScale) {
  viewTransform.scale = clamp(nextScale, MIN_VIEW_SCALE, MAX_VIEW_SCALE);
  applyViewTransform();
}

function panView(dx, dy) {
  viewTransform.x = clamp(viewTransform.x + dx, -MAX_PAN_PX, MAX_PAN_PX);
  viewTransform.y = clamp(viewTransform.y + dy, -MAX_PAN_PX, MAX_PAN_PX);
  applyViewTransform();
}

function viewQuery() {
  return new URLSearchParams(window.location.search).get('view');
}

function syncViewChrome() {
  if (!el.viewReset) return;
  const moved = viewTransform.scale !== 1 || viewTransform.x !== 0 || viewTransform.y !== 0;
  if (viewQuery() === '2d') {
    el.viewReset.hidden = !moved;
    el.viewReset.textContent = 'Reset view';
    return;
  }
  el.viewReset.hidden = false;
  el.viewReset.textContent = el.isoViewport.classList.contains('is-3d') ? 'Legacy 2D' : '3D Jezero';
}

function resetView() {
  if (el.isoViewport.classList.contains('is-3d') && view3d) {
    view3d.resetCamera();
    return;
  }
  viewTransform.scale = 1;
  viewTransform.x = 0;
  viewTransform.y = 0;
  applyViewTransform();
}

function onViewResetClick() {
  const next = togglePresentation({
    search: window.location.search,
    currently3d: el.isoViewport.classList.contains('is-3d'),
  });
  if (next.action === 'reset') {
    resetView();
    return;
  }
  writeStorage(VIEW_KEY, next.view);
  const url = new URL(window.location.href);
  url.search = next.search;
  history.replaceState(null, '', url);
  if (next.view === '3d') ensure3d();
  render();
}

function pointerDistance() {
  const [a, b] = [...activePointers.values()];
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function setupViewportControls() {
  const viewport = el.isoViewport;
  if (!viewport) return;

  viewport.addEventListener('pointerdown', (event) => {
    if (el.isoViewport.classList.contains('is-3d')) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 1) {
      panStart = { x: event.clientX, y: event.clientY };
      viewportDragged = false;
    } else if (activePointers.size === 2) {
      pinchStartDistance = pointerDistance();
      pinchStartScale = viewTransform.scale;
      panStart = null;
    }
  });

  viewport.addEventListener('pointermove', (event) => {
    if (el.isoViewport.classList.contains('is-3d')) return;
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (activePointers.size >= 2) {
      const distance = pointerDistance();
      if (pinchStartDistance > 0 && distance > 0) {
        setViewScale(pinchStartScale * (distance / pinchStartDistance));
        viewportDragged = true;
      }
      return;
    }

    if (!panStart) return;
    const dx = event.clientX - panStart.x;
    const dy = event.clientY - panStart.y;
    if (!viewportDragged && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    viewportDragged = true;
    panStart = { x: event.clientX, y: event.clientY };
    panView(dx, dy);
    try { viewport.setPointerCapture(event.pointerId); } catch { /* capture is best-effort */ }
  });

  const endPointer = (event) => {
    activePointers.delete(event.pointerId);
    if (activePointers.size < 2) pinchStartDistance = 0;
    if (activePointers.size === 0) panStart = null;
  };
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('pointerleave', endPointer);

  // A drag that ends over a map piece must not also fire that piece's gather command.
  viewport.addEventListener('click', (event) => {
    if (!viewportDragged) return;
    event.preventDefault();
    event.stopPropagation();
    viewportDragged = false;
  }, true);

  viewport.addEventListener('wheel', (event) => {
    if (el.isoViewport.classList.contains('is-3d')) return;
    event.preventDefault();
    setViewScale(viewTransform.scale * (event.deltaY < 0 ? 1.12 : 1 / 1.12));
  }, { passive: false });

  viewport.addEventListener('dblclick', resetView);
  if (el.viewReset) el.viewReset.addEventListener('click', onViewResetClick);
  applyViewTransform();
}

function handleTabKeys(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const buttons = [...el.tabs.querySelectorAll('button[data-tab]')].filter((button) => button.offsetParent !== null);
  const index = buttons.findIndex((button) => button.dataset.tab === activeTab);
  let next = index;
  if (event.key === 'ArrowLeft') next = index <= 0 ? buttons.length - 1 : index - 1;
  if (event.key === 'ArrowRight') next = index >= buttons.length - 1 ? 0 : index + 1;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = buttons.length - 1;
  event.preventDefault();
  activeTab = buttons[next].dataset.tab;
  render();
  buttons[next].focus();
}

function startGame() {
  el.boot.classList.add('hide');
  el.appShell.inert = false;
  el.appShell.removeAttribute('aria-hidden');
  if (presentationMode() === '3d') ensure3d();
  else render();
  startColonyClock();
  setTimeout(() => {
    el.boot.style.display = 'none';
    document.querySelector('#colony')?.focus();
  }, 360);
}

function enqueueCommand(type, payload = {}) {
  if (queuedCommands >= MAX_QUEUED_COMMANDS) {
    showToast('Queue full', 'Let the current actions finish first.');
    return;
  }
  queuedCommands += 1;
  const command = { id: crypto.randomUUID(), type, ...payload };
  el.actionReadout.textContent = queuedCommands > 1 ? `Queued: ${labelCommand(type)}` : `Processing ${labelCommand(type)}...`;
  commandQueue = commandQueue
    .then(() => runCommand(command))
    .catch((error) => {
      showToast('Command blocked', error.message || 'The command could not be applied.');
      el.actionReadout.textContent = 'Command blocked';
    })
    .finally(() => {
      queuedCommands -= 1;
      render();
    });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function busyRemainingMs() {
  return Math.max(0, Number(state.busyUntil || 0) - Date.now());
}

// Hold a timed command until the current action finishes. The server keeps the
// authoritative timer, so a small margin covers clock skew and a refused BUSY retries.
async function waitUntilIdle(command) {
  if (!TIMED_COMMANDS.has(command.type)) return;
  const remaining = Math.min(BUSY_WAIT_CAP_MS, busyRemainingMs());
  if (remaining <= 0) return;
  el.actionReadout.textContent = `Queued: ${labelCommand(command.type)} in ${(remaining / 1000).toFixed(1)}s`;
  await wait(remaining + 120);
}

function markWorking(command) {
  if (command.type !== 'gather') return;
  workingNodeId = command.nodeId || '';
  clearTimeout(workingTimer);
  const remaining = busyRemainingMs();
  if (remaining > 0) {
    workingTimer = setTimeout(() => {
      workingNodeId = '';
      renderMap();
    }, Math.min(BUSY_WAIT_CAP_MS, remaining) + 50);
  } else {
    workingNodeId = '';
  }
}

async function postCommand(command) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await apiPost(`sessions/${encodeURIComponent(sessionId)}/commands`, command);
    } catch (error) {
      if (error.code !== 'BUSY' || attempt >= 2) throw error;
      el.actionReadout.textContent = `Queued: ${labelCommand(command.type)}`;
      await wait(650);
    }
  }
}

async function runCommand(command) {
  await waitUntilIdle(command);
  el.actionReadout.textContent = `Processing ${labelCommand(command.type)}...`;
  if (mode === 'online') {
    try {
      const payload = await postCommand(command);
      applyServerPayload(payload);
      markWorking(command);
      el.actionReadout.textContent = 'Authority confirmed';
      saveLocalSoon(true);
      return;
    } catch (error) {
      const colonyCommand = ['raise', 'plantBed', 'planBed', 'harvestBed', 'assign', 'mend', 'advanceAge', 'pulse'].includes(command.type);
      if (colonyCommand && (error.code === 'UNKNOWN_COMMAND' || !error.status || error.status >= 500)) {
        mode = 'offline';
        showToast('Local colony', 'The authority does not have this loop yet. Playing locally.');
      } else if (error.status && error.status < 500) throw error;
      else {
        mode = 'offline';
        showToast('Authority offline', 'Local fallback is active until the API returns.');
      }
    }
  }
  const result = applyCommand(state, command);
  state = publicState(result.state);
  markWorking(command);
  pendingCommands.push(command);
  el.actionReadout.textContent = 'Local command applied';
  saveLocalSoon();
}

async function flushPendingCommands({ deadline = 0 } = {}) {
  if (mode !== 'online' || pendingCommands.length === 0) return;
  const queue = [...pendingCommands];
  pendingCommands = [];
  for (let index = 0; index < queue.length; index += 1) {
    try {
      const options = deadline ? { timeoutMs: Math.max(1, deadline - Date.now()) } : {};
      const payload = await apiPost(`sessions/${encodeURIComponent(sessionId)}/commands`, queue[index], options);
      applyServerPayload(payload);
    } catch (error) {
      pendingCommands = queue.slice(index);
      mode = 'offline';
      throw error;
    }
  }
  showToast('Offline queue synced', `${queue.length} queued command${queue.length === 1 ? '' : 's'} reconciled.`);
  saveLocalSoon(true);
}

function authorityServesColony(payload) {
  return !!(payload?.state && payload.state.colony);
}

async function reconnectIfNeeded() {
  if (mode === 'online') return;
  try {
    const payload = await apiPost('sessions', { sessionId, state });
    if (!authorityServesColony(payload)) {
      mode = 'offline';
      return;
    }
    applyServerPayload(payload);
    mode = 'online';
    await flushPendingCommands();
    render();
  } catch {
    mode = 'offline';
  }
}

function render() {
  state = publicState(state);
  renderStatus();
  renderColonyHud();
  renderMap();
  renderPanel();
  renderLog();
  saveLocalSoon();
}

function renderStatus() {
  const colonyView = presentationMode() === '3d' && state.colony;
  const oxygen = colonyView
    ? Math.round(100 * state.colony.stocks.oxygen / state.colony.caps.oxygen)
    : Math.round(state.meters.oxygen);
  const power = colonyView
    ? Math.round(100 * state.colony.stocks.power / state.colony.caps.power)
    : Math.round(state.meters.power);
  el.oxygenValue.textContent = `${oxygen}%`;
  el.powerValue.textContent = `${power}%`;
  el.oxygenBar.style.width = `${oxygen}%`;
  el.powerBar.style.width = `${power}%`;
  el.oxygenMeter.setAttribute('aria-valuenow', String(oxygen));
  el.powerMeter.setAttribute('aria-valuenow', String(power));
  el.solValue.textContent = String(state.sol);
  const intoSol = Number(state.tickCount || 0) % TICKS_PER_SOL;
  const ticksLeft = intoSol === 0 ? TICKS_PER_SOL : TICKS_PER_SOL - intoSol;
  const clockHint = `Sync the mission clock. ${ticksLeft} ticks to the next sol.`;
  el.tickButton.title = clockHint;
  el.tickButton.setAttribute('aria-label', clockHint);
  renderObjective();
  el.regionLabel.textContent = presentationMode() === '3d' && state.currentRegion === 'landing_basin'
    ? 'Jezero Crater'
    : (REGIONS[state.currentRegion]?.name || 'Landing Basin');
  el.authorityStatus.textContent = mode === 'online' ? `Server authority: ${sessionId.slice(0, 8)}` : 'Offline local fallback';
  el.authorityStatus.style.color = mode === 'online' ? 'var(--green)' : 'var(--ochre)';
  el.appShell.classList.toggle('log-open', activeTab === 'log');
  el.pixelModeButton.textContent = `Pixel art: ${pixelMode ? 'On' : 'Off'}`;
  el.pixelModeButton.setAttribute('aria-pressed', String(pixelMode));
  for (const button of el.tabs.querySelectorAll('button')) {
    const selected = button.dataset.tab === activeTab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected) el.panelBody.setAttribute('aria-labelledby', button.id);
  }
}

// The current objective, shown above the log so the 14-step arc is always visible.
function renderObjective() {
  let bar = document.getElementById('objectiveBar');
  if (!bar) {
    const host = el.eventLog && el.eventLog.parentElement;
    if (!host) return;
    bar = document.createElement('p');
    bar.id = 'objectiveBar';
    bar.className = 'objective-bar';
    host.insertBefore(bar, el.eventLog);
  }
  if (presentationMode() === '3d' && state.colony) {
    bar.textContent = colonyReport(state).next;
    return;
  }
  const done = state.objective >= OBJECTIVES.length;
  bar.textContent = done
    ? `Legacy arc complete — New Expedition+ is open.`
    : `Legacy objective ${state.objective + 1}/${OBJECTIVES.length}: ${OBJECTIVES[state.objective].text}`;
}

// The node set is state-dependent: the Expedition Beacon and any discovered rich
// veins only exist after the Great Storm. Rendering the static NODES array left the
// beacon invisible, so Exploration could never be trained and rich veins could
// neither be discovered nor assigned to a drone. Prefer the authority's catalog when
// it is present, and reproduce it locally when offline.
function visibleNodes() {
  if (Array.isArray(state.catalog?.nodes)) return state.catalog.nodes;
  return [
    ...NODES,
    ...(Array.isArray(state.extraNodes) ? state.extraNodes : []),
    ...(state.postgame ? [EXPEDITION_NODE] : []),
  ];
}

function nodeInCurrentRegion(node) {
  return (node.regionId || 'landing_basin') === state.currentRegion;
}

// Skill-gated and building-gated nodes stay off the map until the player can use them.
// Showing every seam and structure name at sol 1 stacked the labels on top of each other.
function nodeUnlocked(node) {
  const level = state.skills?.[node.skill]?.level || 1;
  if (node.lvl && level < node.lvl) return false;
  if (node.requiresBuilding && !state.built?.[node.requiresBuilding]) return false;
  return true;
}

function nodeOnMap(node) {
  return nodeInCurrentRegion(node) && nodeUnlocked(node);
}

function presentationMode() {
  return resolvePresentation({
    search: window.location.search,
    stored: readStorage(VIEW_KEY),
    region: state.currentRegion,
    webgl: webglOk,
  });
}

function qualityHints() {
  return {
    coarsePointer: !!window.matchMedia?.('(pointer: coarse)').matches,
    smallScreen: window.innerWidth <= 760,
    deviceMemory: Number(navigator.deviceMemory) || 0,
  };
}

function colonistSpot(person, index) {
  const spread = (index - 0.5) * 0.85;
  let at = gridToWorld(5, 9);
  if (person.job === 'farming') at = gridToWorld(8, 6.7);
  else if (person.job === 'mining') at = gridToWorld(2, 2);
  else if (person.job === 'research') at = state.built?.lab ? gridToWorld(5, 5) : gridToWorld(5, 8.4);
  else if (person.job === 'building') {
    const focus = BUILDINGS.find((building) => building.id === state.colony?.buildFocus);
    at = focus ? gridToWorld(focus.x, focus.y) : gridToWorld(6, 9);
  }
  return { x: at.x + spread, z: at.z + 0.4 };
}

function viewSnapshot() {
  const colonyPlots = (state.colony?.grid || []).map((cell) => ({
    crop: cell.crop,
    t: cell.progress || 0,
    need: cell.crop ? (MARS_CROPS[cell.crop]?.sols || 3) : 1,
    disease: false,
  }));
  return {
    nodes: visibleNodes().filter(nodeOnMap),
    nodeState: state.nodes,
    built: state.built,
    fault: state.fault,
    plots: colonyPlots.length ? colonyPlots : (state.farm?.plots || []),
    colonists: (state.colony?.colonists || []).map((person, index) => ({
      ...person,
      ...colonistSpot(person, index),
    })),
    snapCrew: !!window.__marsSnap,
    player: state.player,
    workingNodeId,
    now: Date.now(),
    stormAmount: stormAmount(state, stormPreviewRequested(window.location.search)),
    cropNeed: (plot) => plot.need || cropNeed(state, plot),
  };
}

function ensure3d() {
  if (view3d || view3dPromise || !el.jezeroCanvas || !el.isoViewport) return view3dPromise;
  view3dPromise = import('./view3d/jezero-view.mjs').then((mod) => {
    view3d = mod.mountJezeroView({
      canvas: el.jezeroCanvas,
      viewport: el.isoViewport,
      quality: resolveQuality(window.location.search, qualityHints()),
      reducedMotion: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      stormPreview: stormPreviewRequested(window.location.search),
      buildings: BUILDINGS,
      onPick: handle3dPick,
      onHover: handle3dHover,
    });
    if (LOCAL_HOSTS.has(window.location.hostname)) window.__mars3d = view3d;
    render();
  }).catch((error) => {
    webglOk = false;
    view3d = null;
    view3dPromise = null;
    console.warn('Jezero 3D unavailable, classic map kept.', error);
    render();
  });
  return view3dPromise;
}

function handle3dHover(label) {
  const current = el.actionReadout.textContent;
  if (current === 'Ready' || el.actionReadout.dataset.hover === '1') {
    el.actionReadout.textContent = label || 'Ready';
    el.actionReadout.dataset.hover = label ? '1' : '0';
  }
}

function handle3dPick(pick) {
  if (isInputBlocked() || !pick) return;
  if (pick.kind === 'node') {
    showToast('Crew job', 'Seams belong to a miner. Assign someone to mining.');
    return;
  }
  if (pick.kind === 'building') {
    if (state.colony?.event?.buildingId === pick.id && state.fault?.[pick.id]) {
      enqueueCommand('mend', { buildingId: pick.id });
      return;
    }
    if (state.built[pick.id]) {
      activeTab = 'colony';
      render();
      return;
    }
    enqueueCommand('raise', { buildingId: pick.id });
    return;
  }
  if (pick.kind === 'plot') tendBed(pick.index);
}

function tendBed(index) {
  const cell = state.colony?.grid?.[index];
  if (!cell) return;
  if (!state.built.greenhouse) {
    enqueueCommand('raise', { buildingId: 'greenhouse' });
    return;
  }
  activeTab = 'colony';
  if (!cell.crop) {
    enqueueCommand('plantBed', { plotIndex: index, cropId: selectedCrop });
    return;
  }
  const crop = MARS_CROPS[cell.crop];
  if (crop && cell.progress >= crop.sols) {
    enqueueCommand('harvestBed', { plotIndex: index });
    return;
  }
  render();
}

function tendPlot(index) {
  if (!state.built.greenhouse) {
    activeTab = 'build';
    enqueueCommand('build', { buildingId: 'greenhouse' });
    return;
  }
  const plot = state.farm?.plots?.[index];
  if (!plot) return;
  if (plot.disease) enqueueCommand('treat', { plotIndex: index });
  else if (plot.crop) {
    if (plot.t >= cropNeed(state, plot)) enqueueCommand('harvest', { plotIndex: index });
    else {
      activeTab = 'farm';
      render();
    }
  } else {
    activeTab = 'farm';
    enqueueCommand('plant', { plotIndex: index, cropId: 'potato', useFertilizer: false });
  }
}

function renderMapA11y() {
  if (!el.mapA11y) return;
  if (presentationMode() === '3d' && state.colony) {
    const buttons = [];
    for (const building of BUILDINGS) {
      if (building.id === 'reactor') continue;
      const online = !!state.built[building.id];
      buttons.push(`<button type="button" class="map-a11y-btn" data-command="${online ? 'focus' : 'raise'}" data-id="${escapeHtml(building.id)}">${online ? 'Inspect' : 'Raise'} ${escapeHtml(building.name)}</button>`);
    }
    (state.colony.grid || []).forEach((cell, index) => {
      const crop = cell.crop ? (MARS_CROPS[cell.crop]?.name || cell.crop) : 'empty';
      buttons.push(`<button type="button" class="map-a11y-btn" data-command="bed" data-plot="${index}">Bed ${index + 1} ${escapeHtml(crop)}</button>`);
    });
    el.mapA11y.innerHTML = buttons.join('');
    el.mapA11y.querySelectorAll('[data-command]').forEach((button) => {
      button.addEventListener('click', () => {
        if (isInputBlocked()) return;
        const type = button.dataset.command;
        if (type === 'raise') enqueueCommand('raise', { buildingId: button.dataset.id });
        if (type === 'bed') tendBed(Number(button.dataset.plot));
        if (type === 'focus') { activeTab = 'colony'; render(); }
      });
    });
    return;
  }
  const buttons = [];
  for (const node of visibleNodes().filter(nodeOnMap)) {
    const nodeState = state.nodes[node.id] || {};
    const locked = node.requiresBuilding && !state.built[node.requiresBuilding];
    const depleted = nodeState.charges <= 0 || nodeState.cooldownUntil > Date.now();
    buttons.push(`<button type="button" class="map-a11y-btn" data-command="gather" data-id="${escapeHtml(node.id)}" ${locked || depleted ? 'disabled' : ''}>Gather ${escapeHtml(node.name)}</button>`);
  }
  if (state.currentRegion === 'landing_basin') {
    for (const building of BUILDINGS) {
      const online = !!state.built[building.id];
      buttons.push(`<button type="button" class="map-a11y-btn" data-command="${online ? 'service' : 'build'}" data-id="${escapeHtml(building.id)}">${online ? 'Service' : 'Build'} ${escapeHtml(building.name)}</button>`);
    }
    (state.farm?.plots || []).forEach((plot, index) => {
      const label = !plot.crop ? `Plant plot ${index + 1}` : plot.disease ? `Treat plot ${index + 1}` : `Tend plot ${index + 1}`;
      buttons.push(`<button type="button" class="map-a11y-btn" data-command="plot" data-plot="${index}">${escapeHtml(label)}</button>`);
    });
  }
  el.mapA11y.innerHTML = buttons.join('');
  el.mapA11y.querySelectorAll('[data-command]').forEach((button) => {
    button.addEventListener('click', () => {
      if (isInputBlocked()) return;
      const type = button.dataset.command;
      if (type === 'gather') enqueueCommand('gather', { nodeId: button.dataset.id });
      if (type === 'service') enqueueCommand('service', { buildingId: button.dataset.id });
      if (type === 'build') enqueueCommand('build', { buildingId: button.dataset.id });
      if (type === 'plot') tendPlot(Number(button.dataset.plot));
    });
  });
}

function renderMap3d() {
  el.isoViewport.classList.add('is-3d');
  el.isoViewport.classList.remove('is-2d-choice');
  if (!view3d) {
    if (!el.appShell?.inert) ensure3d();
    el.isoBoard.dataset.view = '3d';
    el.isoBoard.dataset.renderMode = '3d';
    syncViewChrome();
    return;
  }
  if (el.jezeroCanvas) el.jezeroCanvas.hidden = false;
  view3d.resume();
  el.isoBoard.innerHTML = '';
  el.isoBoard.dataset.view = '3d';
  el.isoBoard.dataset.renderMode = '3d';
  view3d.sync(viewSnapshot());
  renderMapA11y();
  if (LOCAL_HOSTS.has(window.location.hostname)) window.__mars3d = view3d;
  syncViewChrome();
}

function showBoard2d() {
  el.isoViewport.classList.remove('is-3d');
  const forced2d = new URLSearchParams(window.location.search).get('view') === '2d';
  el.isoViewport.classList.toggle('is-2d-choice', !forced2d && readStorage(VIEW_KEY) === '2d');
  if (el.jezeroCanvas) el.jezeroCanvas.hidden = true;
  view3d?.pause();
  if (el.mapA11y) el.mapA11y.innerHTML = '';
}

function renderMap() {
  syncViewChrome();
  if (presentationMode() === '3d') {
    renderMap3d();
    return;
  }
  showBoard2d();
  const fragments = [];
  fragments.push(`<canvas class="terrain-canvas" width="${CANVAS_W}" height="${CANVAS_H}" aria-hidden="true"></canvas>`);
  for (const node of visibleNodes().filter(nodeOnMap)) fragments.push(renderNode(node));
  // Buildings live only at the Landing Basin — hidden (and, server-side, rejected)
  // while away, same as MarsScape v0.4.0.
  if (state.currentRegion === 'landing_basin') {
    for (const building of BUILDINGS) fragments.push(renderBuilding(building));
  }
  const player = iso(state.player.x, state.player.y);
  fragments.push(`<span class="player-marker" style="left:${player.x}px;top:${player.y}px" aria-hidden="true"></span>`);
  el.isoBoard.innerHTML = fragments.join('');
  drawTerrain(el.isoBoard.querySelector('.terrain-canvas'));
  syncRenderTelemetryDataset();
  syncArtAnimation();
  el.isoBoard.querySelectorAll('[data-command]').forEach((button) => {
    button.addEventListener('click', () => {
      if (isInputBlocked()) return;
      const type = button.dataset.command;
      if (type === 'gather') enqueueCommand('gather', { nodeId: button.dataset.id });
      if (type === 'service') enqueueCommand('service', { buildingId: button.dataset.id });
      if (type === 'build') {
        activeTab = 'build';
        render();
      }
    });
  });
}

function syncRenderTelemetryDataset() {
  el.isoBoard.dataset.renderMode = pixelMode ? 'pixel' : 'procedural';
  el.isoBoard.dataset.spritesDrawn = String(renderTelemetry.spritesDrawn);
  el.isoBoard.dataset.proceduralDrawn = String(renderTelemetry.proceduralDrawn);
  el.isoBoard.dataset.spriteBitmaps = String(renderTelemetry.bitmapCount);
  el.isoBoard.dataset.commissionedDrawn = String(renderTelemetry.commissionedDrawn);
  el.isoBoard.dataset.commissionedBitmaps = String(renderTelemetry.commissionedBitmaps);
  el.isoBoard.dataset.commissionedIndexedAssets = String(renderTelemetry.commissionedIndexedAssets);
}

function artAnimationAllowed() {
  const art = commissionedCache.getTelemetry();
  return pixelMode
    && !document.hidden
    && art.indexedFrames > art.indexedStates
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function syncArtAnimation() {
  if (!artAnimationAllowed()) {
    if (artAnimationFrame) cancelAnimationFrame(artAnimationFrame);
    artAnimationFrame = 0;
    return;
  }
  if (artAnimationFrame) return;
  artAnimationFrame = requestAnimationFrame(drawArtAnimationFrame);
}

function drawArtAnimationFrame() {
  artAnimationFrame = 0;
  if (!artAnimationAllowed()) return;
  drawTerrain(el.isoBoard.querySelector('.terrain-canvas'));
  syncRenderTelemetryDataset();
  artAnimationFrame = requestAnimationFrame(drawArtAnimationFrame);
}

function renderNode(node) {
  const nodeState = state.nodes[node.id] || {};
  const locked = node.requiresBuilding && !state.built[node.requiresBuilding];
  const depleted = nodeState.charges <= 0 || nodeState.cooldownUntil > Date.now();
  const pos = iso(node.x, node.y);
  const maxCharges = Math.max(1, node.charges);
  const remainingCharges = Math.max(0, Math.min(maxCharges, Number.isFinite(nodeState.charges) ? nodeState.charges : maxCharges));
  const label = locked
    ? `${node.name} locked`
    : depleted
      ? `${node.name} respawning`
      : `Gather ${node.name}, ${remainingCharges} of ${maxCharges} charges left`;
  return `
    <button class="map-piece node ${locked ? 'locked' : ''} ${depleted ? 'depleted' : ''} ${workingNodeId === node.id ? 'working' : ''}"
      type="button"
      data-command="gather"
      data-id="${escapeHtml(node.id)}"
      style="left:${pos.x}px;top:${pos.y}px;--depth:${node.x + node.y};--node-color:${ITEMS[node.item]?.color || "#d6d0c4"}"
      ${locked || depleted ? 'disabled' : ''}
      aria-label="${escapeHtml(label)}">
      <span class="model"></span>
      <span class="label">${escapeHtml(node.name)}</span>
      ${renderNodeCharges(node, nodeState, locked, depleted)}
    </button>`;
}

// MS-102: an animated fill bar for remaining node health, replacing the old block glyphs.
function renderNodeCharges(node, nodeState, locked, depleted) {
  const max = Math.max(1, node.charges);
  const remaining = Math.max(0, Math.min(max, Number.isFinite(nodeState.charges) ? nodeState.charges : max));
  const pct = locked || depleted ? 0 : Math.round((remaining / max) * 100);
  const stateLabel = locked ? 'locked' : depleted ? 'respawn' : `${remaining}/${max}`;
  const tone = pct > 60 ? 'high' : pct > 25 ? 'mid' : 'low';
  return `
      <span class="charges" aria-hidden="true">
        <span class="charge-track"><i class="charge-fill ${tone}" style="width:${pct}%"></i></span>
        <span class="charge-count">${stateLabel}</span>
      </span>`;
}

function renderBuilding(building) {
  const online = !!state.built[building.id];
  const pos = iso(building.x, building.y);
  return `
    <button class="map-piece building ${online ? 'online' : 'ghost'}"
      type="button"
      data-command="${escapeHtml(online ? 'service' : 'build')}"
      data-id="${escapeHtml(building.id)}"
      data-model="${escapeHtml(building.model)}"
      style="left:${pos.x}px;top:${pos.y}px;--depth:${building.x + building.y}"
      aria-label="${online ? 'Service' : 'Plan'} ${escapeHtml(building.name)}">
      <span class="model"></span>
      <span class="label">${escapeHtml(building.name)}</span>
    </button>`;
}

function renderPanel() {
  // `log` is the phone-only tab: the panel body steps aside and the Mission Log footer
  // takes its place (see styles.css, max-width 768px).
  const renderers = {
    colony: renderColony, skills: renderSkills, pack: renderPack, farm: renderFarm,
    depot: renderDepot, build: renderBuild, forge: renderForge, research: renderResearch,
    travel: renderTravel, log: () => '',
  };
  el.panelBody.innerHTML = renderers[activeTab]();
  el.panelBody.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      if (action === 'build') enqueueCommand('build', { buildingId: button.dataset.id });
      if (action === 'smelt') enqueueCommand('smelt', { recipeId: button.dataset.id });
      if (action === 'craft') enqueueCommand('craft', { recipeId: button.dataset.id });
      if (action === 'research') enqueueCommand('research', { projectId: button.dataset.id });
      if (action === 'purify') enqueueCommand('purify');
      if (action === 'plant') enqueueCommand('plant', { plotIndex: Number(button.dataset.plot), cropId: button.dataset.crop, useFertilizer: button.dataset.fert === '1' });
      if (action === 'harvest') enqueueCommand('harvest', { plotIndex: Number(button.dataset.plot) });
      if (action === 'treat') enqueueCommand('treat', { plotIndex: Number(button.dataset.plot) });
      if (action === 'upgrade') enqueueCommand('upgrade', { buildingId: button.dataset.id });
      if (action === 'overclock') enqueueCommand('overclock', { on: button.dataset.on === '1' });
      if (action === 'service') enqueueCommand('service', { buildingId: button.dataset.id });
      if (action === 'deposit') enqueueCommand('deposit', { itemId: button.dataset.id, qty: Number(button.dataset.qty) });
      if (action === 'withdraw') enqueueCommand('withdraw', { itemId: button.dataset.id, qty: Number(button.dataset.qty) });
      if (action === 'depositAll') enqueueCommand('depositAll');
      if (action === 'deployDrone') enqueueCommand('deployDrone', { nodeId: button.dataset.id });
      if (action === 'ration') enqueueCommand('ration', { itemId: button.dataset.id });
      if (action === 'storm') enqueueCommand('startStorm');
      if (action === 'travel') enqueueCommand('travel', { destRegion: button.dataset.id });
      if (action === 'raise') enqueueCommand('raise', { buildingId: button.dataset.id });
      if (action === 'plantBed') enqueueCommand('plantBed', { plotIndex: Number(button.dataset.plot), cropId: button.dataset.crop });
      if (action === 'planBed') enqueueCommand('planBed', { plotIndex: Number(button.dataset.plot), cropId: button.dataset.crop });
      if (action === 'harvestBed') enqueueCommand('harvestBed', { plotIndex: Number(button.dataset.plot) });
      if (action === 'assign') enqueueCommand('assign', { colonistId: button.dataset.id, job: button.dataset.job });
      if (action === 'advanceAge') enqueueCommand('advanceAge');
      if (action === 'selectCrop') { selectedCrop = button.dataset.crop; render(); }
    });
  });
  wireSkillRows();
}

// MS-103: tapping a skill row toggles the same detail the hover tooltip shows.
function wireSkillRows() {
  el.panelBody.querySelectorAll('.skill-row--expandable').forEach((row) => {
    const detail = document.getElementById(row.getAttribute('aria-controls'));
    if (!detail) return;
    const toggle = () => {
      const open = detail.hidden;
      detail.hidden = !open;
      row.setAttribute('aria-expanded', String(open));
    };
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggle();
      }
    });
  });
}

// MS-103: levelForXp is level = floor(sqrt(xp) / 5) + 1, so the XP floor for a level
// is 25 * (level - 1)^2. Level 99 is the cap, where there is no "next" target.
const MAX_SKILL_LEVEL = 99;

function xpForLevel(level) {
  return 25 * Math.pow(Math.max(1, level) - 1, 2);
}

function skillProgress(xp) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  const level = levelForXp(safeXp);
  if (level >= MAX_SKILL_LEVEL) {
    return { xp: safeXp, level, nextLevel: null, nextLevelXp: null, xpToNext: 0, percent: 100 };
  }
  const floorXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - floorXp);
  return {
    xp: safeXp,
    level,
    nextLevel: level + 1,
    nextLevelXp,
    xpToNext: Math.max(0, nextLevelXp - safeXp),
    percent: Math.max(0, Math.min(100, Math.round(((safeXp - floorXp) / span) * 100))),
  };
}

// Gear modifiers that actually change this skill's outcomes in the engine.
// Every entry here maps to a real rule in engine.mjs — nothing is advertised
// that the sim does not apply.
function skillModifiers(skillId) {
  const stats = equipStats(state);
  const mods = [];
  if (['mining', 'water'].includes(skillId) && stats.crit > 0) {
    mods.push(`+${stats.crit}% chance of a bonus unit per gather`);
  }
  if (skillId === 'mining' && stats.geode > 0) {
    mods.push(`+${stats.geode}% chance of a geode (1 Titanium Ore) per ore gather`);
  }
  if (skillId === 'survival' && stats.o2 > 0) {
    mods.push(`+${stats.o2}% suit O2 efficiency`);
  }
  if (skillId === 'piloting' && stats.speed > 0) {
    mods.push(`-${stats.speed}% travel time between regions`);
  }
  if (['mining', 'water'].includes(skillId) && stats.pack > 0) {
    mods.push(`+${stats.pack} pack capacity (${40 + stats.pack} total)`);
  }
  return mods;
}

function skillTooltip(skillId, skill) {
  const progress = skillProgress((state.skills[skillId] || {}).xp);
  const lines = [`${skill.name} — level ${progress.level}`, `XP: ${progress.xp.toLocaleString()}`];
  if (progress.nextLevel) {
    lines.push(`Next: level ${progress.nextLevel} at ${progress.nextLevelXp.toLocaleString()} XP (${progress.xpToNext.toLocaleString()} to go)`);
  } else {
    lines.push('Level cap reached');
  }
  const mods = skillModifiers(skillId);
  lines.push(mods.length ? `Gear: ${mods.join('; ')}` : 'Gear: no equipped modifiers affect this skill');
  return lines.join('\n');
}

const LEGACY_NOTE = '<p class="legacy-note">Legacy grind. Jezero does not use level 99, pack slots, or gear. ?view=2d keeps this board.</p>';

function renderColony() {
  const report = colonyReport(state);
  if (!report) return '<div class="card"><h3>Colony</h3><p>No colony on this save.</p></div>';
  const crops = Object.values(MARS_CROPS).map((crop) => {
    const locked = crop.age === 'settlement' && state.colony.age !== 'settlement';
    const on = selectedCrop === crop.id ? ' is-on' : '';
    return `<button type="button" data-action="selectCrop" data-crop="${crop.id}" ${locked ? 'disabled' : ''} class="crop-chip${on}">${escapeHtml(crop.name)}</button>`;
  }).join('');
  const beds = report.grid.map((cell) => {
    const crop = cell.crop ? MARS_CROPS[cell.crop] : null;
    const name = crop ? crop.name : 'Empty';
    const ready = crop && cell.progress >= crop.sols;
    const factors = cell.factors
      ? Object.entries(cell.factors).map(([key, value]) => `${key} ${Number(value).toFixed(1)}`).join(' · ')
      : 'Open soil. The lamp row is brighter. Soy likes potatoes. Algae fights potatoes.';
    const action = !crop
      ? `<button data-action="plantBed" data-plot="${cell.index}" data-crop="${escapeHtml(selectedCrop)}">Plant ${escapeHtml(MARS_CROPS[selectedCrop]?.name || selectedCrop)}</button>`
      : ready
        ? `<button data-action="harvestBed" data-plot="${cell.index}">Harvest</button>`
        : `<button data-action="planBed" data-plot="${cell.index}" data-crop="${escapeHtml(selectedCrop)}">Next: ${escapeHtml(MARS_CROPS[selectedCrop]?.name || 'fallow')}</button>`;
    return `<div class="card"><h3>Bed ${cell.index + 1} — ${escapeHtml(name)}</h3><p>${crop ? `${cell.progress.toFixed(1)} / ${cell.need} sols · score ${Number(cell.score).toFixed(1)} · fatigue ${Number(cell.fatigue).toFixed(2)}` : 'Fallow recovers the soil.'}</p><p class="muted">${escapeHtml(factors)}</p>${action}</div>`;
  }).join('');
  const crew = report.colonists.map((person) => {
    const jobs = JOBS.map((job) => `<button data-action="assign" data-id="${escapeHtml(person.id)}" data-job="${job}" ${person.job === job ? 'disabled' : ''}>${job}</button>`).join('');
    return `<div class="card"><h3>${escapeHtml(person.name)}</h3><p>On ${escapeHtml(person.job)}.</p><div class="job-row">${jobs}</div></div>`;
  }).join('');
  const raise = Object.entries({
    solar: 'Solar Array', greenhouse: 'Greenhouse', water: 'Water Extractor', depot: 'Depot bunk', machine: 'Workshop', lab: 'Research Lab',
  }).map(([id, name]) => {
    if (state.built[id]) return '';
    const locked = (id === 'machine' || id === 'lab') && state.colony.age !== 'settlement';
    return `<button data-action="raise" data-id="${id}" ${locked ? 'disabled' : ''}>Raise ${escapeHtml(name)}</button>`;
  }).join('');
  const age = report.age === 'settlement'
    ? '<p>Settlement age. The workshop, the lab, and glasswheat are unlocked.</p>'
    : `<p>${escapeHtml(report.ageReady ? 'The gate is open.' : report.missing.join(', '))}</p><button data-action="advanceAge" ${report.ageReady ? '' : 'disabled'}>Advance to Settlement</button>`;
  const event = report.event ? `<p class="warn-line">${escapeHtml(report.event.name)} — ${report.event.solsLeft} sol${report.event.solsLeft === 1 ? '' : 's'} left.</p>` : '<p>No event this sol.</p>';
  return `<div class="card"><h3>${escapeHtml(report.age)} · sol ${report.sol}</h3><p>${report.population} colonists, housing ${report.housing}. Research ${report.research}. Harvests ${report.harvests}. Storms held ${report.stormsSurvived}.</p>${event}${age}</div><div class="card"><h3>Crop brush</h3><p>Click a bed in the dome, or plant from here. Lamp row scores light. Pair potato with soy. Repeat planting fatigues the soil.</p><div class="job-row">${crops}</div></div>${beds}<div class="card"><h3>Crew</h3>${crew}</div><div class="card"><h3>Raise</h3><div class="job-row">${raise}</div></div>`;
}

function renderColonyHud() {
  const hud = document.getElementById('colonyHud');
  if (!hud) return;
  const show = presentationMode() === '3d' && state.colony && !el.appShell.inert;
  hud.hidden = !show;
  if (!show) return;
  const report = colonyReport(state);
  const stocks = document.getElementById('colonyStocks');
  const banner = document.getElementById('colonyEvent');
  const actions = document.getElementById('colonyActions');
  if (stocks) {
    const order = ['power', 'water', 'oxygen', 'food', 'regolith', 'metals'];
    const labels = { power: 'Pwr', water: 'H2O', oxygen: 'O2', food: 'Food', regolith: 'Reg', metals: 'Fe' };
    stocks.innerHTML = order.map((key) => `<span><b>${labels[key]}</b> ${Math.round(report.stocks[key])}</span>`).join('')
      + `<span><b>Pop</b> ${report.population}/${report.housing}</span><span><b>${escapeHtml(report.age)}</b> sol ${report.sol}</span>`;
  }
  if (banner) {
    banner.hidden = !report.event;
    banner.textContent = report.event ? `${report.event.name} · ${report.event.solsLeft} sol${report.event.solsLeft === 1 ? '' : 's'}` : '';
  }
  if (actions) {
    const crops = ['potato', 'soy', 'algae'].concat(state.colony.age === 'settlement' ? ['glasswheat'] : []).map((id) => {
      const on = selectedCrop === id ? ' is-on' : '';
      return `<button type="button" data-crop="${id}" class="crop-chip${on}">${escapeHtml(MARS_CROPS[id].name)}</button>`;
    }).join('');
    const jobs = JOBS.map((job) => `<button type="button" data-job="${job}">${job}</button>`).join('');
    const age = report.ageReady ? '<button type="button" data-age="1">Settlement</button>' : '';
    actions.innerHTML = `<div class="job-row">${crops}</div><div class="job-row">${jobs}${age}</div>`;
    actions.querySelectorAll('[data-crop]').forEach((button) => {
      button.addEventListener('click', () => { selectedCrop = button.dataset.crop; renderColonyHud(); });
    });
    actions.querySelectorAll('[data-job]').forEach((button) => {
      button.addEventListener('click', () => {
        const person = state.colony.colonists.find((crew) => crew.job !== button.dataset.job) || state.colony.colonists[0];
        if (person) enqueueCommand('assign', { colonistId: person.id, job: button.dataset.job });
      });
    });
    actions.querySelector('[data-age]')?.addEventListener('click', () => enqueueCommand('advanceAge'));
  }
}

function refreshColonySurface(before = {}) {
  renderStatus();
  renderColonyHud();
  if (presentationMode() === '3d' && view3d) view3d.sync(viewSnapshot());
  const solChanged = state.sol !== before.sol;
  const eventChanged = (state.colony?.event?.id || '') !== (before.event || '');
  if (solChanged || eventChanged) {
    renderPanel();
    renderLog();
  }
}

function colonyBeat() {
  const before = { sol: state.sol, event: state.colony?.event?.id || '' };
  state = publicState(state);
  refreshColonySurface(before);
}

function startColonyClock() {
  if (colonyClock) return;
  colonyClock = window.setInterval(() => {
    if (el.appShell.inert || document.hidden) return;
    if (mode !== 'online') {
      colonyBeat();
      return;
    }
    if (pulseBusy) return;
    pulseBusy = true;
    apiPost(`sessions/${encodeURIComponent(sessionId)}/commands`, { id: crypto.randomUUID(), type: 'pulse' })
      .then((payload) => {
        if (!authorityServesColony(payload)) {
          mode = 'offline';
          colonyBeat();
          return;
        }
        const before = { sol: state.sol, event: state.colony?.event?.id || '' };
        applyServerPayload(payload);
        refreshColonySurface(before);
      })
      .catch((error) => {
        if (error.code === 'UNKNOWN_COMMAND' || error.status >= 500 || !error.status) {
          mode = 'offline';
          colonyBeat();
        }
      })
      .finally(() => { pulseBusy = false; });
  }, 1000);
}

function renderSkills() {
  const skills = Object.entries(SKILLS).map(([id, skill]) => {
    const progress = skillProgress((state.skills[id] || {}).xp);
    const detailId = `skill-detail-${id}`;
    const nextLine = progress.nextLevel
      ? `${progress.xpToNext.toLocaleString()} XP to level ${progress.nextLevel} (target ${progress.nextLevelXp.toLocaleString()})`
      : 'Level cap reached';
    const mods = skillModifiers(id);
    return `<div class="skill-row skill-row--expandable" tabindex="0" role="button" aria-expanded="false" aria-controls="${detailId}" title="${escapeHtml(skillTooltip(id, skill))}" data-skill="${id}">
      <span>${escapeHtml(skill.name)} L${progress.level}</span>
      <span class="skill-bar"><i style="width:${progress.percent}%;background:${skill.accent}"></i></span>
      <b>${progress.xp}</b>
    </div>
    <div class="skill-detail" id="${detailId}" hidden>
      <p>${escapeHtml(nextLine)}</p>
      <p>${escapeHtml(mods.length ? `Gear: ${mods.join(' · ')}` : 'Gear: no equipped modifiers affect this skill.')}</p>
    </div>`;
  }).join('');
  const storm = state.storm.status === 'ready'
    ? '<div class="card"><h3>Great Storm Ready</h3><p>Start only with strong reserves. O2 and Power must stay above 50%.</p><button data-action="storm">Begin Great Storm</button></div>'
    : '';
  return `${LEGACY_NOTE}<div class="card"><h3>Colonist Skills</h3><p>Every confirmed server command trains a skill. Current pickaxe: ${escapeHtml(state.gear.pickaxe)}.</p><div class="skill-list">${skills}</div></div>${storm}`;
}

function renderPack() {
  const slots = Object.entries(ITEMS).map(([id, item]) => `<div class="slot">${pixelMode ? spriteOrEmoji(id, 2) : emojiHTML(id, 2)}<span>${escapeHtml(item.short)}</span><b>${state.inventory[id] || 0}</b></div>`).join('');
  const stats = equipStats(state);
  const equipRows = EQUIP_SLOTS.map((slot) => `<div class="skill-row"><span>${escapeHtml(capitalize(slot))}</span><b>${state.equip[slot] ? escapeHtml(capitalize(state.equip[slot])) : 'empty'}</b></div>`).join('');
  const statLine = `O2 efficiency +${stats.o2}% · quality chance +${stats.crit}% · geode find +${stats.geode}% · travel speed +${stats.speed}% · pack capacity +${stats.pack} — craft gear at the Forge`;
  const cap = packCap(state);
  const used = packSlots(state);
  const edible = ['genefruit', 'berries', 'algae', 'soy', 'food'].find((id) => (state.inventory[id] || 0) > 0);
  return `${LEGACY_NOTE}<div class="card"><h3>Field Pack</h3><p>${used}/${cap} slots used. Server state owns resource totals when authority is online.</p><div class="inventory-grid">${slots}</div></div><div class="card"><h3>Equipment</h3><p>${statLine}</p><div class="skill-list">${equipRows}</div></div><div class="card"><h3>Field Actions</h3><button data-action="purify" ${!state.built.water ? 'disabled' : ''}>Purify Ice to Water</button><button data-action="ration" ${!edible ? 'disabled' : ''} data-id="${escapeHtml(edible || '')}">Ration ${edible ? escapeHtml(ITEMS[edible].name) : 'Food'}</button></div>`;
}

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function renderBuild() {
  const engLevel = (state.skills.engineering || {}).level || 1;
  const clockable = engLevel >= OVERCLOCK_LVL;
  const overclock = `<div class="card"><h3>Overclock</h3><p>${clockable
    ? `Raises every structure's output by 35%, but online systems can trip a fault and need servicing.${state.research.automation_core ? ' Automation Core halves the fault rate.' : ''}`
    : `Needs Engineering ${OVERCLOCK_LVL}. Currently ${engLevel}.`}</p><button data-action="overclock" data-on="${state.overclock ? '0' : '1'}" ${clockable ? '' : 'disabled'}>${state.overclock ? 'Disengage overclock' : 'Engage overclock'}</button></div>`;

  const cards = BUILDINGS.map((building) => {
    const online = !!state.built[building.id];
    const tier = state.tier[building.id] || 1;
    const tiers = BUILD_TIERS[building.id];
    const faulted = !!state.fault[building.id];
    if (!online) {
      return `<div class="card"><h3>${escapeHtml(building.name)}</h3><p>${escapeHtml(building.description)}</p>${renderCost(building.cost)}<button data-action="build" data-id="${escapeHtml(building.id)}" ${canAfford(building.cost) ? '' : 'disabled'}>Build</button></div>`;
    }
    const label = tiers ? ` — Tier ${['I', 'II', 'III'][tier - 1]}` : '';
    const fault = faulted
      ? `<p class="warn">Faulted: output is offline until serviced.</p><button data-action="service" data-id="${escapeHtml(building.id)}">Service now</button>`
      : `<button data-action="service" data-id="${escapeHtml(building.id)}">Service</button>`;
    let upgrade = '';
    if (tiers && tier < MAX_TIER) {
      const step = tiers[tier - 1];
      const gated = engLevel < step.engLvl;
      upgrade = `<p>Tier ${['I', 'II', 'III'][tier]} needs Engineering ${step.engLvl}${gated ? ` (you are ${engLevel})` : ''}.</p>${renderCost(step.cost)}<button data-action="upgrade" data-id="${escapeHtml(building.id)}" ${gated || !canAfford(step.cost) ? 'disabled' : ''}>Upgrade</button>`;
    } else if (tiers) {
      upgrade = '<p>Fully upgraded.</p>';
    }
    return `<div class="card"><h3>${escapeHtml(building.name)}${label}</h3><p>${escapeHtml(building.description)}</p>${fault}${upgrade}</div>`;
  }).join('');
  return `${LEGACY_NOTE}${cards}${overclock}`;
}

function renderFarm() {
  if (!state.built.greenhouse) {
    return `${LEGACY_NOTE}<div class="card"><h3>Greenhouse</h3><p>Build the Greenhouse to open farm plots.</p></div>`;
  }
  const agri = (state.skills.agriculture || {}).level || 1;
  const plots = state.farm.plots.map((plot, index) => {
    if (plot.disease) {
      return `<div class="card"><h3>Plot ${index + 1} — blighted</h3><p>Growth is paused until treated. Blight never kills the crop.</p>${renderCost({ water: 1 })}<button data-action="treat" data-plot="${escapeHtml(index)}" ${canAfford({ water: 1 }) ? '' : 'disabled'}>Treat blight</button></div>`;
    }
    if (plot.crop) {
      const crop = CROPS.find((c) => c.id === plot.crop);
      const need = cropNeed(state, plot);
      const ready = plot.t >= need;
      const pct = Math.min(100, Math.round((plot.t / need) * 100));
      return `<div class="card"><h3>Plot ${index + 1} — ${escapeHtml(crop.name)}</h3><p>${ready ? 'Ready to harvest.' : `Growing: ${pct}%${plot.fert ? ' (fertilized)' : ''}`}</p><span class="skill-bar"><i style="width:${pct}%;background:var(--green)"></i></span><button data-action="harvest" data-plot="${escapeHtml(index)}" ${ready ? '' : 'disabled'}>Harvest</button></div>`;
    }
    const options = CROPS.map((crop) => {
      const locked = agri < crop.lvl || (crop.requiresResearch && !state.research[crop.requiresResearch]);
      const cost = { water: crop.water };
      const note = locked
        ? (agri < crop.lvl ? `Agriculture ${crop.lvl}` : 'needs research')
        : `${crop.water} water · ${crop.ticks} ticks`;
      const fert = (state.inventory.fertilizer || 0) > 0 && !locked
        ? `<button data-action="plant" data-plot="${escapeHtml(index)}" data-crop="${escapeHtml(crop.id)}" data-fert="1">+ fertilizer</button>`
        : '';
      return `<div class="skill-row"><span>${escapeHtml(crop.name)} (${note})</span><button data-action="plant" data-plot="${escapeHtml(index)}" data-crop="${escapeHtml(crop.id)}" data-fert="0" ${locked || !canAfford(cost) ? 'disabled' : ''}>Plant</button>${fert}</div>`;
    }).join('');
    return `<div class="card"><h3>Plot ${index + 1} — empty</h3><div class="skill-list">${options}</div></div>`;
  }).join('');
  return `${LEGACY_NOTE}${plots}`;
}

function renderDepot() {
  if (!state.built.depot) {
    return `${LEGACY_NOTE}<div class="card"><h3>Colony Depot</h3><p>Build the Colony Depot to open unlimited colony storage. Drones deliver here.</p></div>`;
  }
  const banked = Object.entries(state.bank).filter(([, qty]) => qty > 0);
  const carried = Object.entries(state.inventory).filter(([, qty]) => qty > 0);
  const bankRows = banked.length
    ? banked.map(([id, qty]) => `<div class="skill-row"><span>${escapeHtml(ITEMS[id].name)}</span><b>${qty}</b><button data-action="withdraw" data-id="${escapeHtml(id)}" data-qty="${escapeHtml(qty)}">Withdraw all</button></div>`).join('')
    : '<p>The Depot is empty.</p>';
  const packRows = carried.length
    ? carried.map(([id, qty]) => `<div class="skill-row"><span>${escapeHtml(ITEMS[id].name)}</span><b>${qty}</b><button data-action="deposit" data-id="${escapeHtml(id)}" data-qty="${escapeHtml(qty)}">Deposit all</button></div>`).join('')
    : '<p>The pack is empty.</p>';
  const drones = state.drones.length
    ? state.drones.map((drone, i) => {
        const node = drone.nodeId ? visibleNodes().find((n) => n.id === drone.nodeId) : null;
        const targets = visibleNodes().filter((n) => (n.regionId || 'landing_basin') === 'landing_basin')
          .map((n) => `<button data-action="deployDrone" data-id="${escapeHtml(n.id)}">${escapeHtml(n.name)}</button>`).join('');
        return `<div class="skill-row"><span>Drone ${i + 1}</span><b>${node ? escapeHtml(node.name) : 'idle'}</b></div>${node ? '' : `<div class="skill-list">${targets}</div>`}`;
      }).join('')
    : `<p>No drones. Build one at the Forge (cap ${droneCap(state)}).</p>`;
  return `${LEGACY_NOTE}<div class="card"><h3>Colony Depot</h3><p>Unlimited storage. Deposits never overflow.</p>${bankRows}</div>`
    + `<div class="card"><h3>Field Pack</h3>${packRows}<button data-action="depositAll" ${carried.length ? '' : 'disabled'}>Deposit everything</button></div>`
    + `<div class="card"><h3>Drones</h3>${drones}</div>`;
}

function renderForge() {
  const smelt = SMELT_RECIPES.map((recipe) => `<div class="card"><h3>${escapeHtml(recipe.name)}</h3>${renderCost(recipe.input)}<button data-action="smelt" data-id="${escapeHtml(recipe.id)}" ${!canAfford(recipe.input) ? 'disabled' : ''}>Smelt</button></div>`).join('');
  const craft = CRAFT_RECIPES.map((recipe) => {
    const gated = recipe.lvl && (state.skills.fabrication?.level || 1) < recipe.lvl;
    const desc = recipe.description ? `<p>${escapeHtml(recipe.description)}</p>` : '';
    const lvlNote = recipe.lvl ? `<p class="muted">Requires Fabrication ${recipe.lvl}.</p>` : '';
    return `<div class="card"><h3>${escapeHtml(recipe.name)}</h3>${desc}${lvlNote}${renderCost(recipe.input)}<button data-action="craft" data-id="${escapeHtml(recipe.id)}" ${!canAfford(recipe.input) || gated ? 'disabled' : ''}>Fabricate</button></div>`;
  }).join('');
  return `${LEGACY_NOTE}<div class="card"><h3>Smelting</h3><p>Bars consume power and train Fabrication.</p></div>${smelt}<div class="card"><h3>Crafting</h3></div>${craft}`;
}

function renderResearch() {
  return `${LEGACY_NOTE}${RESEARCH.map((project) => {
    const done = !!state.research[project.id];
    const tierOpen = researchTierOpen(state, project.tier);
    return `<div class="card"><h3>${escapeHtml(project.name)}</h3><p>${escapeHtml(project.description)}</p>${renderCost(project.input)}<button data-action="research" data-id="${escapeHtml(project.id)}" ${done || !tierOpen || !state.built.lab || !canAfford(project.input) ? 'disabled' : ''}>${done ? 'Researched' : tierOpen ? 'Research' : `Tier ${project.tier} locked`}</button></div>`;
  }).join('')}`;
}

const TRAVEL_FUEL_COST = 1;

function renderTravel() {
  if (state.travel) {
    const region = REGIONS[state.travel.destRegion];
    const remainingMs = Math.max(0, state.travel.arrivalAt - Date.now());
    return `${LEGACY_NOTE}<div class="card"><h3>En Route</h3><p>Driving to ${escapeHtml(region?.name || state.travel.destRegion)} — arriving in about ${Math.ceil(remainingMs / 1000)}s.</p></div>`;
  }
  const rover = ROVERS[state.rover];
  const pilotLevel = state.skills.piloting?.level || 1;
  const cards = Object.entries(REGIONS).map(([id, region]) => {
    if (id === state.currentRegion) {
      return `<div class="card"><h3>${escapeHtml(region.name)}</h3><p>You are here.</p></div>`;
    }
    const gateOk = !region.gate || pilotLevel >= region.gate.lvl;
    const gateText = region.gate && !gateOk ? `Requires ${escapeHtml(SKILLS[region.gate.skill].name)} ${region.gate.lvl}.` : '';
    const hasFuel = (state.inventory.fuel || 0) >= TRAVEL_FUEL_COST;
    const eta = region.home ? 0 : previewTravelMs(region);
    return `<div class="card"><h3>${escapeHtml(region.name)}</h3>${gateText ? `<p>${gateText}</p>` : `<p>${Math.round(eta / 1000)}s by ${escapeHtml(rover.name)} · ${TRAVEL_FUEL_COST} Fuel Cell</p>`}<button data-action="travel" data-id="${escapeHtml(id)}" ${!gateOk || !hasFuel ? 'disabled' : ''}>Drive here</button></div>`;
  }).join('');
  return `${LEGACY_NOTE}<div class="card"><h3>Rover</h3><p>${escapeHtml(rover.name)} · Piloting L${pilotLevel} · ${state.inventory.fuel || 0} Fuel Cells in the pack.</p></div>${cards}`;
}

// Client-side preview only — the server (engine.mjs travelDurationMs) is authoritative
// and recomputes this itself when the travel command is applied.
function previewTravelMs(region) {
  const roverMult = ROVERS[state.rover]?.mult ?? 1;
  const pilotCut = Math.floor((state.skills.piloting?.level || 1) / 8);
  const ticks = Math.max(4, Math.round(region.baseTravelTicks * roverMult) - pilotCut);
  return ticks * 600;
}

function renderCost(cost) {
  const entries = Object.entries(cost || {});
  if (!entries.length) return '<div class="cost-list"><span class="pill ok">Prebuilt</span></div>';
  return `<div class="cost-list">${entries.map(([id, qty]) => `<span class="pill ${(state.inventory[id] || 0) >= qty ? 'ok' : 'no'}">${qty} ${escapeHtml(ITEMS[id].name)}</span>`).join('')}</div>`;
}

function renderLog() {
  el.eventLog.innerHTML = state.events.map((event) => `<p class="${event.tone}">${escapeHtml(event.text)}</p>`).join('');
}

function canAfford(cost = {}) {
  return Object.entries(cost).every(([id, qty]) => (state.inventory[id] || 0) >= qty);
}

function iso(x, y) {
  return projectGrid(x, y);
}

function drawTerrain(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const commissioned = commissionedCache.getTelemetry();
  renderTelemetry = {
    pixelMode,
    spritesDrawn: 0,
    commissionedDrawn: 0,
    legacySpritesDrawn: 0,
    proceduralDrawn: 0,
    bitmapCount: spriteCache.size + commissionedCache.size,
    commissionedBitmaps: commissioned.cachedBitmaps,
    commissionedIndexedAssets: commissioned.indexedAssets,
    commissionedWarnings: commissioned.warningKeys,
  };
  const texture = assetsReady ? assetLoader.get('terrain') : null;
  if (texture) {
    const pattern = ctx.createPattern(texture, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.globalAlpha = 0.07;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.globalAlpha = 1;
    }
  }

  ctx.save();
  ctx.translate(CANVAS_ORIGIN_X, CANVAS_ORIGIN_Y);
  drawBoardShadow(ctx);
  drawBoardSurface(ctx);
  for (let y = 0; y < BOARD_SIZE; y += 1) {
    for (let x = 0; x < BOARD_SIZE; x += 1) {
      drawTerrainCell(ctx, x, y);
    }
  }
  for (const node of visibleNodes().filter(nodeOnMap)) drawNodeModel(ctx, node);
  if (state.currentRegion === 'landing_basin') {
    for (const building of BUILDINGS) drawBuildingModel(ctx, building);
  }
  drawPlayerModel(ctx);
  drawBoardEdge(ctx);
  ctx.restore();
  const afterDraw = commissionedCache.getTelemetry();
  renderTelemetry.commissionedBitmaps = afterDraw.cachedBitmaps;
  renderTelemetry.commissionedIndexedAssets = afterDraw.indexedAssets;
  renderTelemetry.commissionedWarnings = afterDraw.warningKeys;
  renderTelemetry.bitmapCount = spriteCache.size + afterDraw.cachedBitmaps;
}

function commissionedTerrainId(x, y) {
  const variant = hash2(x, y);
  if (variant % 17 === 0) return 'disturbed_ground';
  if (variant % 5 === 0) return 'rocky_soil';
  return 'base_soil';
}

function drawTerrainCell(ctx, x, y) {
  const pos = iso(x, y);
  if (pixelMode && commissionedCache.draw(ctx, 'terrain', commissionedTerrainId(x, y), pos.x, pos.y, {
    state: 'active',
  })) {
    renderTelemetry.commissionedDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    return;
  }
  drawTile(ctx, x, y);
}

function drawBoardShadow(ctx) {
  const north = iso(0, 0);
  const east = iso(BOARD_SIZE - 1, 0);
  const south = iso(BOARD_SIZE - 1, BOARD_SIZE - 1);
  const west = iso(0, BOARD_SIZE - 1);
  ctx.beginPath();
  ctx.moveTo(north.x, north.y + 18);
  ctx.lineTo(east.x + 39, east.y + 24);
  ctx.lineTo(south.x, south.y + 54);
  ctx.lineTo(west.x - 39, west.y + 24);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fill();
}

// Base regolith under the tile faces, so the seams between the inset
// 66x34 faces read as grout instead of a black lattice.
function drawBoardSurface(ctx) {
  const north = iso(0, 0);
  const east = iso(BOARD_SIZE - 1, 0);
  const south = iso(BOARD_SIZE - 1, BOARD_SIZE - 1);
  const west = iso(0, BOARD_SIZE - 1);
  ctx.beginPath();
  ctx.moveTo(north.x, north.y - 21);
  ctx.lineTo(east.x + 42, east.y);
  ctx.lineTo(south.x, south.y + 21);
  ctx.lineTo(west.x - 42, west.y);
  ctx.closePath();
  ctx.fillStyle = '#8a4226';
  ctx.fill();
}

function drawTile(ctx, x, y) {
  const pos = iso(x, y);
  const variant = hash2(x, y);
  // Close-toned regolith so the ground reads as one surface, not a checkerboard.
  const fills = ['#9c4a2b', '#a2502e', '#a65431', '#984627', '#aa5834'];
  const fill = fills[variant % fills.length];
  diamond(ctx, pos.x, pos.y, RENDER_CONTRACT.tile.drawnWidth, RENDER_CONTRACT.tile.drawnHeight);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 32, 21, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Faint NW edge light — one global key light, per the render contract.
  ctx.beginPath();
  ctx.moveTo(pos.x - RENDER_CONTRACT.tile.drawnWidth / 2 + 2, pos.y);
  ctx.lineTo(pos.x, pos.y - RENDER_CONTRACT.tile.drawnHeight / 2 + 1);
  ctx.strokeStyle = 'rgba(255, 214, 150, 0.10)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (variant % 7 === 0) {
    ctx.beginPath();
    ctx.arc(pos.x + 8, pos.y + 2, 1.6, 0, Math.PI * 2);
    ctx.arc(pos.x - 12, pos.y + 7, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(48, 24, 16, 0.28)';
    ctx.fill();
  }
}

function drawNodeShadow(ctx, node) {
  const pos = iso(node.x, node.y);
  const nodeState = state.nodes[node.id] || {};
  const locked = node.requiresBuilding && !state.built[node.requiresBuilding];
  const depleted = nodeState.charges <= 0 || nodeState.cooldownUntil > Date.now();
  diamond(ctx, pos.x, pos.y + 7, 48, 20);
  ctx.fillStyle = locked || depleted ? 'rgba(0, 0, 0, 0.16)' : 'rgba(18, 12, 10, 0.38)';
  ctx.fill();
}

function drawNodeModel(ctx, node) {
  drawNodeShadow(ctx, node);
  const pos = iso(node.x, node.y);
  const nodeState = state.nodes[node.id] || {};
  const locked = node.requiresBuilding && !state.built[node.requiresBuilding];
  const depleted = nodeState.charges <= 0 || nodeState.cooldownUntil > Date.now();
  const alpha = locked || depleted ? 0.34 : 1;
  const visualState = locked || depleted ? 'disabled' : 'active';
  const commissionedId = COMMISSIONED_NODE_IDS[node.item];
  if (pixelMode && commissionedId && commissionedCache.draw(ctx, 'resource', commissionedId, pos.x, pos.y, {
    state: visualState,
    alpha: visualState === 'active' ? 1 : 0.7,
  })) {
    renderTelemetry.commissionedDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }
  // Board outcrop sprite first; the item icon is the legacy fallback.
  if (pixelMode && spriteCache.drawSprite(ctx, `node_${node.item}`, pos.x, pos.y + 12, {
    scale: 3,
    anchor: 'feet',
    alpha,
  })) {
    renderTelemetry.legacySpritesDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }
  if (pixelMode && spriteCache.drawSprite(ctx, node.item, pos.x, pos.y, {
    scale: 3,
    anchor: 'tile-centre',
    alpha,
  })) {
    renderTelemetry.legacySpritesDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }
  renderTelemetry.proceduralDrawn += 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  const color = ITEMS[node.item]?.color || '#d6d0c4';
  ctx.beginPath();
  ctx.moveTo(pos.x - 18, pos.y - 3);
  ctx.lineTo(pos.x - 5, pos.y - 23);
  ctx.lineTo(pos.x + 19, pos.y - 18);
  ctx.lineTo(pos.x + 28, pos.y + 3);
  ctx.lineTo(pos.x + 9, pos.y + 14);
  ctx.lineTo(pos.x - 15, pos.y + 10);
  ctx.closePath();
  ctx.fillStyle = '#423024';
  ctx.fill();
  ctx.strokeStyle = '#18100c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pos.x - 4, pos.y - 15);
  ctx.lineTo(pos.x + 13, pos.y - 12);
  ctx.lineTo(pos.x + 19, pos.y + 1);
  ctx.lineTo(pos.x + 4, pos.y + 7);
  ctx.lineTo(pos.x - 8, pos.y + 4);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha *= 0.4;
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y - 11);
  ctx.lineTo(pos.x + 13, pos.y - 8);
  ctx.strokeStyle = '#fff0c4';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
}

function drawBuildingPad(ctx, building) {
  const pos = iso(building.x, building.y);
  const online = !!state.built[building.id] && !state.fault[building.id];
  diamond(ctx, pos.x, pos.y + 5, 78, 34);
  ctx.fillStyle = online ? 'rgba(76, 156, 151, 0.10)' : 'rgba(230, 197, 129, 0.06)';
  ctx.fill();
  ctx.strokeStyle = online ? 'rgba(117, 213, 203, 0.28)' : 'rgba(229, 188, 116, 0.22)';
  ctx.stroke();
}

function drawBuildingModel(ctx, building) {
  drawBuildingPad(ctx, building);
  const pos = iso(building.x, building.y);
  const built = !!state.built[building.id];
  const faulted = !!state.fault[building.id];
  const online = built && !faulted;
  const visualState = faulted ? 'disabled' : built ? 'active' : 'blueprint';
  const commissionedId = COMMISSIONED_BUILDING_IDS[building.id];
  if (pixelMode && commissionedId && commissionedCache.draw(ctx, 'building', commissionedId, pos.x, pos.y, {
    state: visualState,
    alpha: visualState === 'active' ? 1 : 0.72,
  })) {
    renderTelemetry.commissionedDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }
  // bld_ namespace keeps building art from colliding with item ids ('water').
  if (pixelMode && spriteCache.drawSprite(ctx, `bld_${building.id}`, pos.x, pos.y + 18, {
    scale: 3,
    anchor: 'feet',
    alpha: visualState === 'active' ? 1 : 0.5,
  })) {
    renderTelemetry.legacySpritesDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }
  renderTelemetry.proceduralDrawn += 1;
  ctx.save();
  ctx.globalAlpha = online ? 1 : 0.36;
  const palette = {
    dome: ['#d8c39d', '#796449', '#2e5560'],
    array: ['#66b5bf', '#285c68', '#16313c'],
    tower: ['#b8d4d6', '#5e7674', '#2f4545'],
    foundry: ['#a06f49', '#463224', '#e09a4c'],
    glass: ['#b6edda', '#4a937b', '#2e5548'],
    scope: ['#d8c39d', '#554536', '#81d2d3'],
    reactor: ['#d8d4bd', '#5d5143', '#63c7e1'],
  }[building.model] || ['#d8c39d', '#796449', '#2e5560'];

  if (building.model === 'array') {
    drawPrism(ctx, pos.x - 18, pos.y - 26, 74, 18, palette[0], palette[1]);
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(pos.x - 44 + i * 18, pos.y - 26 + i * 1);
      ctx.lineTo(pos.x + 14 + i * 18, pos.y - 42 + i * 1);
      ctx.stroke();
    }
    ctx.restore();
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }

  if (building.model === 'glass') {
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - 18, 27, 18, 0, Math.PI, 0);
    ctx.lineTo(pos.x + 27, pos.y + 5);
    ctx.quadraticCurveTo(pos.x, pos.y + 18, pos.x - 27, pos.y + 5);
    ctx.closePath();
    ctx.fillStyle = palette[0];
    ctx.fill();
    ctx.strokeStyle = '#173c37';
    ctx.stroke();
    ctx.restore();
    if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
    return;
  }

  const height = building.model === 'reactor' || building.model === 'tower' ? 44 : 34;
  drawPrism(ctx, pos.x, pos.y - height / 2, 50, height, palette[0], palette[1]);
  ctx.fillStyle = palette[2];
  ctx.fillRect(pos.x - 9, pos.y - height / 2 + 12, 18, 12);
  ctx.strokeStyle = '#18100c';
  ctx.strokeRect(pos.x - 9, pos.y - height / 2 + 12, 18, 12);
  if (building.model === 'reactor' && online) {
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 27, 14, 0, Math.PI * 2);
    ctx.strokeStyle = '#63c7e1';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
  if (visualState !== 'active') drawStateTreatment(ctx, pos.x, pos.y, visualState);
}

function drawStateTreatment(ctx, x, y, visualState) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = 'square';
  if (visualState === 'blueprint') {
    ctx.setLineDash([6, 4]);
    diamond(ctx, x, y + 4, 72, 34);
    ctx.strokeStyle = RENDER_CONTRACT.palette.crystalLight;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x - 21, y + 10);
    ctx.lineTo(x - 21, y - 19);
    ctx.lineTo(x + 21, y - 2);
    ctx.lineTo(x + 21, y + 10);
    ctx.stroke();
  } else if (visualState === 'construction') {
    ctx.strokeStyle = RENDER_CONTRACT.palette.goldLight;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 12);
    ctx.lineTo(x - 16, y - 24);
    ctx.lineTo(x + 18, y + 9);
    ctx.moveTo(x + 26, y + 12);
    ctx.lineTo(x + 16, y - 24);
    ctx.lineTo(x - 18, y + 9);
    ctx.stroke();
  } else if (visualState === 'disabled') {
    ctx.strokeStyle = RENDER_CONTRACT.palette.steelLight;
    ctx.beginPath();
    ctx.arc(x, y - 10, 10, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.moveTo(x, y - 25);
    ctx.lineTo(x, y - 8);
    ctx.moveTo(x - 16, y + 8);
    ctx.lineTo(x + 16, y - 28);
    ctx.stroke();
  } else if (visualState === 'damaged') {
    ctx.fillStyle = RENDER_CONTRACT.palette.goldLight;
    ctx.strokeStyle = RENDER_CONTRACT.palette.outline;
    ctx.beginPath();
    ctx.moveTo(x, y - 35);
    ctx.lineTo(x + 14, y - 10);
    ctx.lineTo(x - 14, y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = RENDER_CONTRACT.palette.outline;
    ctx.fillRect(x - 1, y - 28, 3, 9);
    ctx.fillRect(x - 1, y - 16, 3, 3);
  }
  ctx.restore();
}

function drawPrism(ctx, x, y, width, height, light, dark) {
  const half = width / 2;
  ctx.beginPath();
  ctx.moveTo(x, y - height / 2);
  ctx.lineTo(x + half, y - height / 2 + 16);
  ctx.lineTo(x + half, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 16);
  ctx.lineTo(x - half, y + height / 2);
  ctx.lineTo(x - half, y - height / 2 + 16);
  ctx.closePath();
  ctx.fillStyle = light;
  ctx.fill();
  ctx.strokeStyle = '#1a100c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + half, y - height / 2 + 16);
  ctx.lineTo(x + half, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 16);
  ctx.lineTo(x, y - height / 2);
  ctx.closePath();
  ctx.fillStyle = dark;
  ctx.globalAlpha *= 0.82;
  ctx.fill();
  ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.82);
}

function drawPlayerModel(ctx) {
  const pos = iso(state.player.x, state.player.y);
  if (pixelMode && commissionedCache.draw(ctx, 'actor', 'astronaut', pos.x, pos.y, {
    state: 'active',
  })) {
    renderTelemetry.commissionedDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    return;
  }
  if (pixelMode && spriteCache.drawSprite(ctx, 'astro', pos.x, pos.y + 4, {
    scale: 3,
    anchor: 'feet',
  })) {
    renderTelemetry.legacySpritesDrawn += 1;
    renderTelemetry.spritesDrawn += 1;
    return;
  }
  renderTelemetry.proceduralDrawn += 1;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 8, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe9d4';
  ctx.strokeStyle = '#172d31';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pos.x - 10, pos.y - 29, 20, 30, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#173a44';
  ctx.fillRect(pos.x - 7, pos.y - 24, 14, 7);
  ctx.fillStyle = '#79d6df';
  ctx.fillRect(pos.x - 5, pos.y - 22, 10, 3);
  ctx.restore();
}

function drawBoardEdge(ctx) {
  for (let i = 0; i < BOARD_SIZE; i += 1) {
    const west = iso(0, i);
    const south = iso(i, BOARD_SIZE - 1);
    drawRim(ctx, west.x - 33, west.y, west.x, west.y + 17, west.x, west.y + 26, west.x - 33, west.y + 10);
    drawRim(ctx, south.x, south.y + 17, south.x + 33, south.y, south.x + 33, south.y + 10, south.x, south.y + 27);
  }
}

function drawRim(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fillStyle = '#4d2118';
  ctx.fill();
}

function diamond(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.moveTo(x, y - height / 2);
  ctx.lineTo(x + width / 2, y);
  ctx.lineTo(x, y + height / 2);
  ctx.lineTo(x - width / 2, y);
  ctx.closePath();
}

function hash2(x, y) {
  return Math.abs(Math.imul(x + 31, 73856093) ^ Math.imul(y + 17, 19349663));
}

async function apiPost(path, body, { timeoutMs = 0 } = {}) {
  const controller = timeoutMs > 0 && typeof AbortController === 'function' ? new AbortController() : null;
  let timedOut = false;
  const timer = controller ? setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs) : null;
  const timeoutError = () => {
    const error = new Error('The colony authority did not answer in time');
    error.code = 'AUTHORITY_TIMEOUT';
    return error;
  };
  let response;
  let data;
  try {
    response = await fetch(new URL(path, API_BASE), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    });
    // The timeout also covers a response whose body never finishes arriving.
    data = await response.json().catch((error) => {
      if (timedOut) throw error;
      return {};
    });
  } catch (error) {
    if (timedOut) throw timeoutError();
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (!response.ok) {
    const error = new Error(data?.error?.message || `API request failed (${response.status})`);
    error.status = response.status;
    error.code = data?.error?.code || 'API_ERROR';
    throw error;
  }
  return data;
}


function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function applyServerPayload(payload) {
  if (!payload?.state) throw new Error('Authority returned no state');
  sessionId = payload.sessionId || sessionId;
  state = publicState(payload.state);
  writeStorage(SESSION_KEY, sessionId);
  saveLocalSoon(true, payload.signature);
}

function saveLocalSoon(immediate = false, signature = '') {
  clearTimeout(saveTimer);
  const write = () => writeLocalEnvelope(signature).catch(() => {
    showToast('Save skipped', 'Local save signing failed. Server authority still owns online progress.');
  });
  if (immediate) return write();
  else {
    saveTimer = setTimeout(() => {
      if (window.requestIdleCallback) window.requestIdleCallback(write, { timeout: 1000 });
      else window.setTimeout(write, 250);
    }, 900);
  }
  return undefined;
}

async function writeLocalEnvelope(signature = '') {
  const envelope = {
    sessionId,
    mode,
    signature,
    savedAt: Date.now(),
    state: sanitizeState(state),
    pendingCommands: cleanPendingCommands(pendingCommands),
    hmacVersion: 1,
  };
  const payload = localEnvelopePayload(envelope);
  envelope.localHmac = await localSigner.sign(payload);
  envelope.checksum = checksum(payload);
  if (!writeStorage(STORAGE_KEY, JSON.stringify(envelope))) {
    throw new Error('Local save write failed');
  }
}

async function readLocalEnvelope() {
  const envelope = await readEnvelopeAt(STORAGE_KEY);
  if (envelope) return envelope;
  // One-time v3 read. The state runs through the canonical sanitizer downstream,
  // which upgrades the v3 shape, including its in-progress greenhouse crop.
  const legacy = await readEnvelopeAt(LEGACY_STORAGE_KEY);
  if (legacy) legacy.migratedFrom = 'v3';
  return legacy;
}

async function readEnvelopeAt(key) {
  try {
    const envelope = JSON.parse(localStorage.getItem(key) || 'null');
    if (!envelope?.state) return null;
    const valid = key === LEGACY_STORAGE_KEY
      ? await verifyLegacyLocalEnvelope(envelope)
      : await verifySavedEnvelope(envelope);
    if (!valid) return null;
    return envelope;
  } catch {
    return null;
  }
}

async function exportSave() {
  await saveLocalSoon(true);
  const data = localStorage.getItem(STORAGE_KEY) || '';
  window.prompt('Copy this MarsScape save envelope:', btoa(unescape(encodeURIComponent(data))));
}

// MS-104: validate the pasted code in stages so a malformed paste reports what is
// actually wrong instead of dropping the player into a half-parsed game state.
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function validateSaveCode(raw) {
  const trimmed = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!trimmed) return { ok: false, reason: 'That paste was empty. Copy the full save code from Export Save.' };
  if (!BASE64_PATTERN.test(trimmed) || trimmed.length % 4 !== 0) {
    return { ok: false, reason: 'That code is not valid base64. It was probably truncated or line-wrapped on the way over.' };
  }

  let decoded;
  try {
    decoded = decodeURIComponent(escape(atob(trimmed)));
  } catch {
    return { ok: false, reason: 'That code could not be decoded. Copy it again without adding or removing characters.' };
  }

  let envelope;
  try {
    envelope = JSON.parse(decoded);
  } catch {
    return { ok: false, reason: 'The decoded save is not valid JSON. The code is corrupted.' };
  }

  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    return { ok: false, reason: 'The decoded save is not a MarsScape envelope.' };
  }
  if (!envelope.state || typeof envelope.state !== 'object' || Array.isArray(envelope.state)) {
    return { ok: false, reason: 'That envelope has no colony state in it.' };
  }
  if (typeof envelope.localHmac !== 'string' || !envelope.localHmac) {
    return { ok: false, reason: 'That envelope is unsigned, so it cannot be trusted.' };
  }
  return { ok: true, envelope };
}

async function importSave() {
  const raw = window.prompt('Paste a MarsScape save envelope:');
  if (raw === null) return;

  const validation = validateSaveCode(raw);
  if (!validation.ok) {
    window.alert(`Import failed\n\n${validation.reason}`);
    showToast('Import failed', validation.reason);
    return;
  }

  const { envelope } = validation;
  try {
    const valid = await verifySavedEnvelope(envelope);
    if (!valid) {
      throw new Error('Unsigned or tampered envelope');
    }
    state = publicState(sanitizeState(envelope.state));
    sessionId = envelope.sessionId || getOrCreateSessionId(true);
    writeStorage(SESSION_KEY, sessionId);
    mode = 'offline';
    saveLocalSoon(true);
    render();
    showToast('Save imported', 'Imported locally. Authority will reconcile when the API is available.');
  } catch {
    const reason = 'That save was signed by another browser, or its contents were changed after signing.';
    window.alert(`Import failed\n\n${reason}`);
    showToast('Import failed', reason);
  }
}

function getOrCreateSessionId(force = false) {
  if (!force) {
    const legacy = localStorage.getItem(LEGACY_SESSION_KEY);
    if (legacy && localStorage.getItem(LEGACY_STORAGE_KEY) && !localStorage.getItem(STORAGE_KEY)) {
      writeStorage(SESSION_KEY, legacy);
      return legacy;
    }
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    // Adopt the v3 session so the player resumes their authority session rather
    // than being handed a new, empty one by the key bump.
    if (legacy) {
      writeStorage(SESSION_KEY, legacy);
      return legacy;
    }
  }
  const next = crypto.randomUUID();
  writeStorage(SESSION_KEY, next);
  return next;
}

function envelopeStateVersion(envelope) {
  return Number(envelope?.state?.version) || 0;
}

async function verifySavedEnvelope(envelope) {
  const version = envelopeStateVersion(envelope);
  if (version === 3) return verifyLegacyLocalEnvelope(envelope);
  if (version < 5) return verifyV4LocalEnvelope(envelope);
  return verifyLocalEnvelope(envelope);
}

async function verifyLocalEnvelope(envelope) {
  const payload = localEnvelopePayload(envelope);
  if (envelope.localHmac) return localSigner.verify(payload, envelope.localHmac);
  return !!envelope.checksum && envelope.checksum === checksum(payload);
}

async function verifyV4LocalEnvelope(envelope) {
  const payload = v4LocalEnvelopePayload(envelope);
  if (envelope.localHmac) return localSigner.verify(payload, envelope.localHmac);
  return !!envelope.checksum && envelope.checksum === checksum(payload);
}

async function verifyLegacyLocalEnvelope(envelope) {
  const payload = legacyLocalEnvelopePayload(envelope);
  if (envelope.localHmac) return localSigner.verify(payload, envelope.localHmac);
  return !!envelope.checksum && envelope.checksum === checksum(payload);
}

function localEnvelopePayload(envelope) {
  return JSON.stringify({
    sessionId: typeof envelope.sessionId === 'string' ? envelope.sessionId : '',
    mode: typeof envelope.mode === 'string' ? envelope.mode : '',
    signature: typeof envelope.signature === 'string' ? envelope.signature : '',
    state: sanitizeState(envelope.state),
    pendingCommands: cleanPendingCommands(envelope.pendingCommands),
  });
}

// v4 signed sanitizeState as it existed before the colony block. Re-sanitizing
// with v5 changes those bytes and rejects the save.
function v4LocalEnvelopePayload(envelope) {
  return JSON.stringify({
    sessionId: typeof envelope.sessionId === 'string' ? envelope.sessionId : '',
    mode: typeof envelope.mode === 'string' ? envelope.mode : '',
    signature: typeof envelope.signature === 'string' ? envelope.signature : '',
    state: v4SignedState(envelope.state),
    pendingCommands: cleanPendingCommands(envelope.pendingCommands),
  });
}

// v3 stored an already-sanitized state and signed that exact object with the v3
// command allowlist. Running it through the v4 sanitizer before verification changes
// the signed bytes and rejects every genuine old envelope.
function legacyLocalEnvelopePayload(envelope) {
  return JSON.stringify({
    sessionId: typeof envelope.sessionId === 'string' ? envelope.sessionId : '',
    mode: typeof envelope.mode === 'string' ? envelope.mode : '',
    signature: typeof envelope.signature === 'string' ? envelope.signature : '',
    state: envelope.state,
    pendingCommands: cleanPendingCommandsV3(envelope.pendingCommands),
  });
}

// Every field a command can carry, with its type. A queued offline command is
// replayed verbatim against the authority, so anything dropped here is silently
// lost: a `deposit` stripped of itemId/qty replays as a BAD_ITEM failure, and a
// `plant` stripped of plotIndex would replay against the wrong plot. Adding a
// command field means adding it here too — the offline-payload test enforces that.
const COMMAND_FIELDS = {
  id: 'string', type: 'string',
  nodeId: 'string', buildingId: 'string', recipeId: 'string', projectId: 'string',
  destRegion: 'string', cropId: 'string', itemId: 'string',
  colonistId: 'string', job: 'string',
  plotIndex: 'number', qty: 'number',
  useFertilizer: 'boolean', on: 'boolean',
};

function cleanPendingCommandsV3(commands) {
  if (!Array.isArray(commands)) return [];
  const fields = new Set(['id', 'type', 'nodeId', 'buildingId', 'recipeId', 'projectId', 'destRegion']);
  return commands.slice(-80).map((command) => {
    if (!command || typeof command !== 'object') return null;
    const clean = {};
    for (const [key, value] of Object.entries(command)) {
      if (fields.has(key) && typeof value === 'string') clean[key] = value.slice(0, 80);
    }
    return clean.id && clean.type ? clean : null;
  }).filter(Boolean);
}

function cleanPendingCommands(commands) {
  if (!Array.isArray(commands)) return [];
  return commands.slice(-80).map((command) => {
    if (!command || typeof command !== 'object') return null;
    const clean = {};
    for (const [key, value] of Object.entries(command)) {
      const kind = COMMAND_FIELDS[key];
      if (!kind) continue;
      if (kind === 'string' && typeof value === 'string') clean[key] = value.slice(0, 80);
      else if (kind === 'number' && Number.isFinite(value)) clean[key] = Math.trunc(value);
      else if (kind === 'boolean' && typeof value === 'boolean') clean[key] = value;
    }
    return clean.id && clean.type ? clean : null;
  }).filter(Boolean);
}

function labelCommand(type) {
  return type.replace(/[A-Z]/g, (match) => ` ${match.toLowerCase()}`);
}

function isInputBlocked() {
  return el.appShell.inert || el.appShell.getAttribute('aria-hidden') === 'true';
}

// The boot card reflects the colony being resumed, not a fresh landing.
function renderBootMission() {
  if (el.bootSol) el.bootSol.textContent = `Mission Sol ${state.sol}`;
  const resuming = Number(state.seq || 0) > 0 || Number(state.sol || 1) > 1;
  el.startButton.textContent = resuming ? 'Resume Expedition' : 'Start Expedition';
}

function setBootStatus(text) {
  el.bootStatus.textContent = text;
}

function showToast(title, message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.innerHTML = `<b>${escapeHtml(title)}</b><span>${escapeHtml(message)}</span>`;
  el.toastStack.appendChild(node);
  setTimeout(() => node.remove(), 4500);
}

function checksum(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function base64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function base64UrlToBytes(value) {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function readPixelMode() {
  try {
    return localStorage.getItem(PIXEL_MODE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function exposeTestHooks() {
  if (!LOCAL_HOSTS.has(window.location.hostname)) return;
  window.render_game_to_text = () => JSON.stringify({
    mode,
    coordinates: 'isometric board, x east, y south, origin top corner',
    sol: state.sol,
    meters: state.meters,
    player: state.player,
    plots: (state.farm?.plots || []).map((plot) => ({ crop: plot.crop, t: plot.t, disease: !!plot.disease })),
    colonyPlots: (state.colony?.grid || []).map((cell) => ({ crop: cell.crop, progress: cell.progress })),
    colonyAge: state.colony?.age || null,
    inventory: state.inventory,
    built: state.built,
    currentRegion: state.currentRegion,
    rover: state.rover,
    travel: state.travel,
    equip: state.equip,
    activeTab,
    rendering: { ...renderTelemetry },
    commissionedArt: commissionedCache.getTelemetry(),
    commissionedWarnings: commissionedWarnings.slice(-10),
    events: state.events.slice(0, 5),
    viewport: { ...viewTransform },
    skills: Object.fromEntries(Object.keys(SKILLS).map((id) => [id, skillProgress((state.skills[id] || {}).xp)])),
  });
  window.validateSaveCode = validateSaveCode;
  window.__marsTest = {
    cleanPendingCommands,
    setState(next) {
      state = publicState(sanitizeState(next));
      render();
      return window.render_game_to_text();
    },
  };
  window.advanceTime = (ms = 5000) => {
    state = publicState(advanceState({ ...state, lastTickAt: state.lastTickAt - ms }, Date.now()));
    render();
    return window.render_game_to_text();
  };
}
