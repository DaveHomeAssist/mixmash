// Front of House browser client: the five phase panels, the board, playback and saves.
//
// Every number shown comes from engine.mjs; this file only presents state and turns
// clicks and keys into engine actions (docs/RULES.md). Saves go through the shared
// MixKit store under SAVE_NAMESPACE and are validated with normalizeState on load.

import * as D from './data.mjs';
import { equipmentCardInfo, SITE_CARD_TYPES } from './equipment-cards.mjs';
import {
  amenitySupply, applyAction, backupSave, inspectSave, artistFor, buzz, createGame, demand, doorRushPilot, evaluateVenue, findResponse, forecast, incidentAtFor, setTimeFor, festivalSupportFor, stageOpenersFor, stagePlanFor, stageForecastFor, festivalPolicyFor, festivalLineupFor, lineupEffectsFor, festivalZonesPolicyFor, festivalZonesFor, zonesForecastFor, overnightCostFor,
  careerProgress, completedShows, migrateSave, normalizeState, offersFor, presaleSplit, rollShow, settlementFor, liveServicesFor, liveIncidentMinute, liveArrivalPlan, liveAccessFor, liveEndMinute, liveServicesAvailable, liveServiceRule, liveCrewFor, liveClockFor, liveTicketsAtGate,
  settlementPayout, sanitationPlanFor, equipmentFor, equipmentPlanFor, careerLedgerFor, heldRunFor, seatingPlanFor, seatingForecastFor, ticketingPlanFor, ticketingForecastFor, researchFor, researchEffectsFor, researchNightFor, showPreview, sightlineTiles, termsFor, upfrontFor, validatePlacement, venueSpec,
  editionFor, advanceDay, weekendSettlement,
} from './engine.mjs';
import { heldRunQuote } from './held-run.mjs';
import { carryEffects } from './festival-weekend.mjs';
import { VENDOR_PLANS } from './festival-zones.mjs';
import { roomProfileFor } from './room-profile.mjs';
import { OWNERSHIP_COMMAND_LIMIT } from './ownership.mjs';
import { RESEARCH_COMMAND_LIMIT, researchRefundFor } from './research.mjs';
import { LOOK } from './board.js';
import { createSiteMap } from './site-map.mjs';
import { createBoardAdapter } from './board-adapter.mjs';
import { binding, matches, padIntent, PAD_BUTTONS } from './controls.mjs';
import { FRONT_OF_HOUSE_RELEASE } from './version.mjs';
import { advisoryFor, observedAmenityLines } from './advisory.mjs';
import { bandArt, venueArt } from './menu-art.mjs';
import { createOpening } from './opening.mjs';
import { bumpHint, clearPrefs, defaultPrefs, loadPrefs, rememberAct, rememberIncident, rememberRoom, rememberTab, savePrefs, setShowSpeed, setSuggest, setView, TAB_PHASES } from './prefs.mjs';
import { clockAt, createShowClock, pauseClock, resumeClock, seekClock, setClockSpeed, shiftClock } from './show-clock.mjs';
import { showTimeline, festivalDayTimeline, clockLabel } from './show-timeline.mjs';
import { lineupSlots, lineupSets, clashPenalty, genreFit, suggestLineup, sceneOf, actName, dayClock } from './festival-lineup.mjs';
import { bookSuggestions, buildSuggestion, hasPlacementRule, incidentSuggestion, legalTiles, nextShowPreview, promoteSuggestion } from './anticipate.mjs';

// Show night plays on one show clock (show-clock.mjs, D.SHOW_CLOCK): one game minute per second
// at 1x, so doors to curfew is four minutes in every room, with Pause, 1x/2x/4x and Skip to the
// next decision. After the incident the rest of the night plays on the same clock, so the act is
// seen through to curfew; the settlement window waits for it (or for Skip to curfew or Open the
// settlement). Presentation only: the engine has already decided the night.
const NIGHT = D.SHOW_CLOCK.nightMinutes;
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
// A2 (CT-DEC-43 A, 0.9.0): live services is on by default for new bookings in every room with a bar.
// ?live-services=0 starts with it off (the player's own choice in Promote always wins).
const liveServicesPilot = new URLSearchParams(window.location.search).get('live-services') !== '0';
const liveServicesOn = () => liveServicesAvailable(state) && (state.promotion.liveServices ?? liveServicesPilot);
const lotNightSlice = new URLSearchParams(window.location.search).get('night-slice') === '1';
const rendererQuery = new URLSearchParams(window.location.search).get('renderer');
const PLACEABLE = ['stage', 'pa-s', 'pa-m', 'lights', 'bar', 'restroom', 'gate', 'exit', 'food', 'trailer', 'delay', 'vip-deck', 'bus-compound', 'bar-tent', 'restroom-block', 'camp-zone', 'vendor-row', 'staff-zone'];
// Screen directions for each stage rotation (rotation 0 faces +y, the lower left on screen).
const FACING = ['the lower left', 'the upper left', 'the upper right', 'the lower right'];
const AD_LABELS = { flyers: 'Flyers and posters', social: 'Social ads', radio: 'Local radio' };
const PART_LABELS = { sound: 'Sound and light', sightlines: 'Sightlines', amenities: 'Bars and restrooms', flow: 'Entry flow', incident: 'Incident handling' };
const WEIGHTS = { sound: D.W_SOUND, sightlines: D.W_SIGHT, amenities: D.W_AMENITY, flow: D.W_FLOW, incident: D.W_INCIDENT };
const INCIDENT_TEXT = {
  rain: 'Rain rolls in as the doors open. Walk-up sales will suffer unless people have cover.',
  'pa-dropout': 'The PA cuts out in the middle of the set. The crowd is waiting.',
  'gate-jam': 'The entry gate jams and the line backs up down the block.',
  curfew: 'The venue has reached curfew. Decide how to end the set.',
};
// Consequences describe the existing responses; they do not invent repair times or new rules.
const RESPONSE_TEXT = {
  rain: { 'ride-out': 'No cover', ponchos: 'Personal cover', canopy: 'Shared shelter' },
  'pa-dropout': { wait: 'The crowd waits through the dropout', 'backup-amp': 'Restore sound with the backup' },
  'gate-jam': { 'ride-out': 'Queue backs up', 'second-lane': 'Restore entry flow' },
  curfew: { obey: 'Set ends early', appeal: 'Finish the song' },
};
const TIPS = {
  sound: 'Sound and light scored lowest. Check room coverage and lighting before renting extra gear.',
  sightlines: 'Sightlines scored lowest. Keep bars, restrooms and the light tower out of the cone in front of the stage.',
  amenities: 'Bars and restrooms scored lowest. Add service until both cover the whole crowd; each tool lists how many guests it serves.',
  flow: 'Entry flow scored lowest. Add a gate, or answer a gate jam by opening a second lane.',
  incident: 'Incident handling scored lowest. Compare the response cost, crowd result and act payout.',
};
// Suggestion copy (docs/ANTICIPATORY_UX.md). Suggestions highlight or pre-fill on a press; none
// books, places, opens doors, responds or signs.
// Build's booking confirmation (docs/HUD.md, FOH-QA-015): a board toast, not a card line.
const BOOKED_TEXT = {
  booked: 'Booked {act} on {deal}. Nothing is paid until the doors open; Back returns to booking.',
  unpaid: 'Nothing is paid until you open the doors.',
};
const SUGGEST_TEXT = {
  lastDeal: 'Last time',
  fitsCash: 'Fits your cash',
  lastResponse: 'Your last choice',
  lastTool: 'last used',
  weakTool: 'answers last night’s weakest part',
  weakest: 'Last night’s weakest:',
  pickExit: 'Pick Exit',
  repeat: 'Same as last time:',
  apply: 'Apply',
  applied: 'Applied last show’s price and ads. Nothing is paid until you open the doors.',
  backAddExits: 'Back to Build: add exits',
  get legalTiles() { return `Outlined tiles accept it; nothing is placed until you ${tapWord()} one.`; },
  phoneRenderer: 'Switch between 3D and 2D in Menu → Camera.',
  nextShow: 'Next:',
  forgot: 'Forgot suggestions and view settings. Your game is unchanged.',
  suggestOn: 'Suggestions: On',
  suggestOff: 'Suggestions: Off',
};
const WINS = {
  sound: 'Sound and lighting met this show’s needs.',
  sightlines: 'The crowd had a clear view of the stage.',
  amenities: 'Bars and restrooms had the highest category score.',
  flow: 'Guests moved through entry without a major loss.',
  incident: 'The show-night response protected the result.',
};

const $ = (sel) => document.querySelector(sel);
const money = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const adTotal = (ads) => D.AD_CHANNELS.reduce((s, c) => s + (ads[c] || 0), 0);
const label = (type) => D.OBJECT_TYPES[type].label;
// Save files are named by the player's own calendar day, not UTC's.
const localDateStamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// A label inside a sentence: 'Stage' becomes 'stage', but 'PA (small)' and 'VIP deck' keep their capitals.
const lowerLabel = (text) => /^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
const inline = (type) => lowerLabel(label(type));
// Touch screens tap; mice click. Copy that tells the player what to do uses the right verb.
const coarseQuery = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
const isTouch = () => coarseQuery.matches || (navigator.maxTouchPoints > 0 && window.matchMedia?.('(max-width: 680px)').matches);
const tapWord = (capital = false) => { const w = isTouch() ? 'tap' : 'click'; return capital ? w[0].toUpperCase() + w.slice(1) : w; };

const el = {
  panel: $('#panel'),
  canvas: $('#board'),
  boardStatus: $('#board-status'),
  cash: $('#meter-cash'),
  rep: $('#meter-rep'),
  rel: $('#meter-rel'),
  steps: [...document.querySelectorAll('.stepper li')],
  saveCode: $('#save-code'),
  saveStatus: $('#save-status'),
  topbar: $('.topbar'),
  menu: $('#menu'),
  menuBtn: $('#menu-btn'),
  fullscreen: $('#fullscreen'),
  win: $('#win'),
  winTitle: $('#win-title'),
  winBody: $('#win-body'),
  winFoot: $('#win-foot'),
};

$('#game-version').textContent = `v${FRONT_OF_HOUSE_RELEASE.version}`;

// Device preferences and the player's recent habits (prefs.mjs, docs/ANTICIPATORY_UX.md). They
// live outside the career save; a browser that blocks storage simply plays without them.
const prefsStorage = (() => { try { return window.localStorage; } catch { return null; } })();
let prefs = loadPrefs(prefsStorage);
function updatePrefs(next) {
  prefs = next;
  savePrefs(prefsStorage, prefs);
}

function rendererPreference() {
  if (rendererQuery === '2d' || rendererQuery === '3d') return rendererQuery === '3d';
  // A fresh session still defaults to 3D; only an explicit choice is stored.
  return prefs.view.renderer ? prefs.view.renderer === '3d' : true;
}

function rememberRendererPreference(enabled) {
  updatePrefs(setView(prefs, { renderer: enabled ? '3d' : '2d' }));
}

// The kit store writes the save. Reading goes through inspectSave (engine.mjs), which sorts the
// raw text into empty/ok/newer/corrupt/failed itself and also defers to the kit's loadResult()
// when the kit has it (see kitVerdict), so it is safe with both the old and the new kit.
const store = window.MixKitSave
  ? window.MixKitSave.createSaveStore(D.SAVE_NAMESPACE, { version: D.SCHEMA_VERSION, migrate: (saved) => migrateSave(saved) })
  : null;

function freshSeed() {
  const a = new Uint32Array(1);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
  else a[0] = Date.now();
  return (a[0] >>> 0) || 1;
}

// The stored text itself, read directly so the save guard sees exactly what the kit would load.
const saveStorage = (() => { try { return window.localStorage; } catch { return null; } })();
function readStoredSave() {
  try { return saveStorage ? saveStorage.getItem(D.SAVE_NAMESPACE) : null; } catch { return null; }
}

// A save this build cannot read (newer version, damaged, failed migration or failed
// normalization) is never loaded or overwritten: its text is copied to a backup key, autosave
// stays off and a notice offers Reload or Start new (inspectSave in engine.mjs, docs/SAVE_FORMAT.md).
let saveLock = null;
// The kit's loadResult() (MixKitSave after the 2026-11-25 contract) reports 'newer' or
// 'corrupt' itself. When it is there, either verdict also locks the save; when it is not (the
// older kit, whose load() reads both as "no save"), inspectSave alone decides. load() is never
// called, so its throw for those statuses can't be mistaken for an empty slot.
function kitVerdict() {
  if (!store || typeof store.loadResult !== 'function') return null;
  try {
    const result = store.loadResult();
    return result && (result.status === 'newer' || result.status === 'corrupt') ? result : null;
  } catch { return null; }
}
function inspectStored(text = readStoredSave()) {
  const result = inspectSave(text, { namespace: D.SAVE_NAMESPACE, schema: D.SCHEMA_VERSION, migrate: migrateSave, normalize: normalizeState, seed: freshSeed() });
  if (result.status !== 'ok' || text !== readStoredSave()) return result;
  const kit = kitVerdict();
  return kit ? { status: kit.status, reason: `shared save store: ${kit.error?.message || kit.error || kit.status}` } : result;
}
function lockSave(result, text) {
  const backup = backupSave(saveStorage, D.SAVE_NAMESPACE, text);
  saveLock = { status: result.status, reason: result.reason || '', backup, text };
  queueMicrotask(showSaveGuard);
}

function loadState() {
  const text = readStoredSave();
  const result = inspectStored(text);
  if (result.status === 'ok') return result.state;
  if (result.status !== 'empty') lockSave(result, text);
  return createGame(freshSeed());
}

let state = loadState();
let hadOpeningSave = !saveLock && readStoredSave() !== null;
let openingActive = false;
const ui = {
  tool: 'select', placeTool: 'stage', selection: null, dozing: false, rot: 0, cursor: { x: 11, y: 6 }, hover: null, focused: false, showClear: true,
  mounted: null, play: null, raf: 0, sightKey: '', sight: { clear: new Set(), blocked: new Set() }, confirmNew: false,
};

// A save can fail when the browser blocks or fills site storage. Say so once, rather than let
// a reload quietly return to an older game; a save code still carries the game elsewhere.
let saveWarned = false;
function persist() {
  if (saveLock) return; // an unreadable save stays untouched until the player chooses Start new
  if ((store && store.save(state)) || saveWarned) return;
  saveWarned = true;
  setSaveStatus('This browser is not keeping progress. Copy a save code to keep this game.');
  queueMicrotask(() => say('This browser is not saving progress. Open Menu and copy a save code to keep this game.', 'error'));
}

const SAVE_GUARD_TEXT = {
  newer: 'This save is from a newer version of Front of House. Reload to update. Your career has not been changed.',
  corrupt: "Your saved career couldn't be read, so it was not loaded or changed.",
  failed: "Your saved career couldn't be loaded by this version, so it was not loaded or changed.",
};
// The non-blocking notice for an unreadable save. Play continues in a temporary game that is not
// saved until the player picks Start new (which keeps the backup) or loads a code.
function showSaveGuard() {
  let box = document.getElementById('save-guard');
  if (!saveLock) { box?.remove(); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'save-guard';
    box.className = 'save-guard';
    box.setAttribute('role', 'alert');
    box.addEventListener('click', (e) => {
      const button = e.target.closest('[data-guard]');
      if (!button) return;
      const kind = button.dataset.guard;
      if (kind === 'reload') location.reload();
      else if (kind === 'download' && saveLock) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([saveLock.text + '\n'], { type: 'text/plain' }));
        link.download = `front-of-house-unreadable-save-${localDateStamp()}.txt`;
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } else if (kind === 'new' && saveLock) {
        if (!saveLock.backup) saveLock.backup = backupSave(saveStorage, D.SAVE_NAMESPACE, saveLock.text);
        if (!saveLock.backup && !saveLock.confirmErase) {
          saveLock.confirmErase = true;
          button.textContent = 'Press again to erase it';
          box.querySelector('.save-guard-backup').textContent = 'This browser would not keep a backup copy. Download the save first to keep it.';
          return;
        }
        startNewGame();
        say('Started a new game. The earlier save is kept as a backup in this browser.');
      }
    });
    document.body.append(box);
  }
  box.dataset.status = saveLock.status;
  box.innerHTML = `<p class="save-guard-text"></p><p class="save-guard-backup"></p>
    <div class="save-guard-actions"><button type="button" data-guard="reload">Reload</button><button type="button" data-guard="download">Download the save</button><button type="button" data-guard="new" class="danger">Start new</button></div>`;
  box.querySelector('.save-guard-text').textContent = SAVE_GUARD_TEXT[saveLock.status] || SAVE_GUARD_TEXT.corrupt;
  box.querySelector('.save-guard-backup').textContent = saveLock.backup
    ? 'A backup copy is kept in this browser. Progress here is not saved until you choose Start new.'
    : 'Progress here is not saved until you choose Start new.';
}

function say(text, kind = 'info') {
  const msg = $('#msg');
  if (!msg) return;
  msg.className = `message ${kind}`;
  msg.textContent = text;
}

// Build undo and redo: a copy of the layout before each change, kept in memory only, so a
// reload or leaving Build starts with none. Undo applies the copy through the engine's own
// setLayout, which checks it like any other layout. A bulldozer drag is one step.
const HISTORY_LIMIT = 50;
const LAYOUT_ACTIONS = ['place', 'remove', 'setLayout'];
const history = { undo: [], redo: [], restoring: false, drag: null };
const copyLayout = (objects) => objects.map((o) => ({ ...o }));

function resetHistory() {
  ui.selection = null;
  ui.tool = 'select';
  history.undo = [];
  history.redo = [];
  history.drag = null;
}

function recordLayout(objects) {
  if (history.drag && history.drag.recorded) return;
  history.undo.push(copyLayout(objects));
  if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
  history.redo = [];
  if (history.drag) history.drag.recorded = true;
}

function stepHistory(from, to, done, none) {
  if (state.phase !== 'build') return;
  if (!from.length) { say(none); return; }
  const current = copyLayout(state.venue.objects);
  const pressed = document.activeElement;
  history.restoring = true;
  const ok = act({ type: 'setLayout', objects: from[from.length - 1] }, { quiet: true });
  history.restoring = false;
  if (!ok) return;
  from.pop();
  to.push(current);
  say(done);
  updateBuild();
  // A button that just emptied its list is disabled; keep keyboard focus on its partner.
  if (pressed && pressed.disabled && (pressed.id === 'undo-btn' || pressed.id === 'redo-btn')) {
    const partner = $(pressed.id === 'undo-btn' ? '#redo-btn' : '#undo-btn');
    if (partner && !partner.disabled) partner.focus();
  }
}
const undoLayout = () => stepHistory(history.undo, history.redo, 'Undid the last change to the layout.', 'Nothing to undo.');
const redoLayout = () => stepHistory(history.redo, history.undo, 'Redid the change to the layout.', 'Nothing to redo.');

function act(action, { quiet = false } = {}) {
  const before = state;
  const { state: next, error } = applyAction(state, action);
  if (error) {
    say(error, 'error');
    return false;
  }
  if (next.phase !== before.phase) resetHistory();
  else if (before.phase === 'build' && !history.restoring && LAYOUT_ACTIONS.includes(action.type)) recordLayout(before.venue.objects);
  if (LAYOUT_ACTIONS.includes(action.type)) {
    ui.selection = null;
    if (win.kind === 'selection') closeWindow();
  }
  state = next;
  persist();
  if (!quiet) say('');
  // A new show starts from the whole lot: zoom, pan and the 3D orbit of the last night don't carry over.
  if (next.phase === 'book' && before.phase !== 'book') resetCamera();
  render();
  return true;
}

function sight() {
  const key = JSON.stringify([state.venue.id, state.venue.profile || null, state.venue.objects]);
  if (key !== ui.sightKey) {
    ui.sightKey = key;
    ui.sight = sightlineTiles(state.venue);
  }
  return ui.sight;
}
const clearSet = () => sight().clear;

// ---------------------------------------------------------------------------
// Rendering

function render() {
  document.body.dataset.phase = state.phase;
  renderTop();
  if (ui.mounted !== state.phase) {
    ui.mounted = state.phase;
    mount();
  }
  update();
  if (win.kind === 'advisory') refreshAdvisory();
  if (state.show?.serviceRecovered && state.phase !== 'show') say('Recovered an invalid service timeline. Recorded career cash and signed history were retained.', 'error');
  draw();
}

function renderTop() {
  syncToolKeys();
  $('#stages-menu').hidden = state.venue.id !== 'festival' && !state.stagesNotice;
  $('#lineup-menu').hidden = !festivalLineupFor(state);
  $('#seating-menu').hidden = !(seatingPlanFor(state) || state.seatingNotice || roomProfileFor(state.venue) || state.roomNotice || state.supportNotice || festivalSupportFor(state.venue) || state.venue.objects.some(o => o.type === 'delay'));
  $('#seating-menu').textContent = state.venue.id !== 'amphitheater' ? 'Sound and views' : 'Seats and lawn';
  $('#held-run-menu').hidden = !(state.booking.run || state.show?.run || state.runNotice || state.editionNotice);
  $('#held-run-menu').textContent = state.venue.id === 'festival' ? 'Weekend' : 'Held nights';
  $('#ticketing-menu').hidden = state.venue.id !== 'club';
  const artist = state.booking.artistId;
  renderCash();
  el.rep.textContent = `${state.reputation.venue}/100`;
  el.rel.textContent = signed(state.reputation.artists[artist] || 0);
  const current = state.phase === 'done' ? 'settle' : state.phase;
  const order = ['book', 'build', 'promote', 'show', 'settle'];
  el.steps.forEach((li) => {
    const i = order.indexOf(li.dataset.step);
    li.classList.toggle('done', i < order.indexOf(current));
    if (li.dataset.step === current) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
}

// The cash meter always shows cash in the bank. Before doors its tooltip says what the show
// will cost at the door; during Settle it reads "Cash now", matching the sheet's "Now" line
// beside "Cash after signing", so the strip never contradicts the settlement.
function renderCash() {
  const term = el.cash.previousElementSibling;
  const pending = state.phase === 'settle' ? settlementFor(state) : null;
  el.cash.textContent = money(state.cash);
  term.textContent = pending ? 'Cash now' : 'Cash';
  const due = ['build', 'promote'].includes(state.phase) ? upfrontFor(state) : 0;
  el.cash.title = pending ? `Cash now, before signing. ${money(state.cash + settlementPayout(pending, state.booking.deal))} after you sign the settlement.`
    : due ? `Cash in the bank. ${money(due)} is due when the doors open.` : 'Cash in the bank.';
}

// Build and Show float their controls in the lot's empty corners; the other phases use a
// sheet on the right (docs/HUD.md sections 3 and 4).
const HUD_PHASES = ['build', 'show'];

function mount() {
  if (state.phase === 'build') {
    ui.buildSuggest = true;
    const room = prefs.rooms[state.venue.id];
    if (prefs.suggest && typeof room?.sightlines === 'boolean') ui.showClear = room.sightlines;
  }
  const builders = { book: bookPanel, build: buildPanel, promote: promotePanel, show: showPanel, settle: settlePanel, done: donePanel };
  const html = builders[state.phase]();
  // The status toast belongs to the phase that wrote it; a new phase starts without one.
  el.boardStatus.textContent = '';
  const hud = HUD_PHASES.includes(state.phase);
  document.body.dataset.layout = hud ? 'hud' : 'sheet';
  el.panel.innerHTML = hud ? html : `<div class="plate at-sheet">${html}</div>`;
  setSheetSize('peek');
  closeWindow({ focus: false });
  const heading = el.panel.querySelector('h2');
  if (heading) heading.setAttribute('tabindex', '-1');
  if (state.phase === 'settle' && !ui.holdSettlement) openSettlement($('#open-settlement'));
  syncTabs(el.panel, state.phase);
  if (state.phase === 'build' && ui.pendingTool) {
    const type = ui.pendingTool;
    ui.pendingTool = null;
    if (toolOffered(type)) pickTool(type);
  } else if (state.phase === 'build' && phoneQuery.matches && prefs.hints.rendererSwitch < 3) {
    el.boardStatus.textContent = SUGGEST_TEXT.phoneRenderer;
    updatePrefs(bumpHint(prefs, 'rendererSwitch'));
  }
  if (state.phase === 'show') startPlayback();
  else if (state.phase !== 'settle') endPlayback();
  queueLayout();
}

// After a step the player chose, move focus to the new panel's heading so screen
// readers announce where they are. Never steals focus on load.
function focusHeading() {
  if (!el.win.hidden) { el.winTitle.focus(); return; }
  const heading = el.panel.querySelector('h2');
  if (heading) heading.focus();
}

function update() {
  if (state.phase === 'build') updateBuild();
  if (state.phase === 'promote') updatePromote();
  if (state.phase === 'show' && state.show.services) updateLiveServices();
}

// ---------------------------------------------------------------------------
// Book

// What each deal means. The Book sheet shows these under the deal buttons on the first show
// only; after that they are one click away in the deals window (docs/HUD.md decision 10).
const DEAL_HELP = {
  guarantee: 'Pay the agreed amount before doors. Keep every dollar left after costs. The act is happy however the night goes.',
  door: `The act gets ${Math.round(D.DOOR_SPLIT * 100)}% of tickets after show costs. Pay at settlement. Cheaper on a slow night. An act that expected its ask remembers a small payout.`,
  sponsor: `A sponsor pays ${money(D.SPONSOR_PAY)} before doors. Tickets stay at the usual price. You still pay the act's ask. Broadcast adds income if the grounds are big enough.`,
};

function dealHelpHtml() {
  const spec = venueSpec(state.venue), outdoor = ['amphitheater','festival'].includes(spec.id);
  const paragraphs = text => `<p>${esc(text).replaceAll('. ', '.</p><p>')}</p>`;
  return `
    <section ${outdoor ? 'data-tab="Guarantee" data-always-tabs' : ''}><h3>Pay the guarantee</h3>${paragraphs(DEAL_HELP.guarantee)}</section>
    <section ${outdoor ? 'data-tab="Door"' : ''}><h3>Offer a door deal</h3>${paragraphs(`${DEAL_HELP.door} Some acts refuse door deals when trust is low. Some only play for a guarantee.`)}</section>
    ${spec.sponsor ? `<section data-tab="Sponsor"><h3>Take a sponsor</h3>${paragraphs(DEAL_HELP.sponsor)}</section>` : ''}
    ${spec.id === 'festival' ? `<section data-tab="Rider"><h3>Touring requirements</h3><p>Place one VIP deck and one bus compound before doors.</p><p>Deck: ${money(D.FESTIVAL_SUPPORT.vipDeck)}, 4×3 tiles, 2kW.</p><p>Buses: ${money(D.FESTIVAL_SUPPORT.busCompound)}, 6×3 tiles, 6kW.</p><p>Shared site rentals, paid once at opening.</p><p>No additional tickets or income bonus.</p></section>` : ''}
    ${['amphitheater','festival'].includes(spec.id) ? '<section data-tab="Curfew"><h3>Set time</h3><p>Doors 19:00. Set 20:12 to 23:00.</p><p>A noise curfew can end the set early.</p><p>End now for free, or pay $400 for five more minutes.</p><p>Closing early reduces walk-ups and bar income.</p><p>Presales and the quoted guarantee stay paid.</p></section>' : ''}`;
}

// The action a Book deal button sends; the suggestions dry-run the same action.
function bookOpener() {
  const eligible = stageOpenersFor(state);
  return venueSpec(state.venue).secondStage ? (eligible.includes(state.booking.secondId) ? state.booking.secondId : eligible[0]) : null;
}
function dealAction(artistId, deal, secondId = bookOpener() || undefined) {
  const room = state.venue.id;
  return { type: 'chooseDeal', deal, artistId, secondId, nights: state.booking.nights || 1,
    ...(room === 'festival' ? { stagePolicy: 1, festivalPolicy: 2, roomPolicy: 1, curfewPolicy: 1, supportPolicy: 1, zonesPolicy: 1 } : {}),
    ...(room === 'club' ? { roomPolicy: 1 } : {}),
    ...(room === 'amphitheater' ? { seatingPolicy: 1, roomPolicy: 1, curfewPolicy: 1 } : {}),
    ...(['amphitheater', 'festival'].includes(room) && state.booking.nights > 1 ? { runPolicy: 1 } : {}) };
}

function bookPanel() {
  const spec = venueSpec(state.venue);
  const offers = offersFor(state);
  const hints = Object.fromEntries(bookSuggestions(state, prefs, (id, deal) => dealAction(id, deal)).map((h) => [h.artistId, h]));
  // The first show of a career (or the wet lot) teaches; Sandbox and later shows don't.
  const teach = state.history.length === 0 && state.mode !== 'sandbox';
  const rooms = D.VENUE_ORDER.map((id) => {
    const v = D.VENUES[id];
    const open = id === 'lot' || state.mode === 'sandbox' || state.unlocks[id];
    const on = state.venue.id === id;
    return `<button type="button" data-act="venue" data-venue="${id}" ${on ? 'class="primary"' : ''} ${open ? '' : 'disabled'}>${venueArt(id)}<span>${esc(v.name)}${open ? '' : ' <small>(locked)</small>'}</span></button>`;
  }).join('');
  const nights = spec.nights.length > 1 ? `<div class="row tight nights${spec.id === 'festival' ? ' compact' : ''}">${spec.nights.map((n) =>
    `<button type="button" data-act="nights" data-nights="${n}" ${(state.booking.nights || 1) === n ? 'class="primary"' : ''}>${n} ${spec.id === 'festival' ? 'day' : 'night'}${n > 1 ? 's' : ''}</button>`).join('')}${spec.id === 'festival' ? `<span class="nights-note">${state.booking.nights > 1 ? 'Same lineup daily · cancel: 25% per unplayed day' : 'One site ticket; both stage budgets.'}</span>` : ''}</div>` : '';
  const cards = offers.map((id) => {
    const a = artistFor(id);
    const rel = state.reputation.artists[id] || 0;
    const t = termsFor(id, rel);
    const lo = Math.round(a.drawMin * t.drawMult);
    const hi = Math.round(a.drawMax * t.drawMult);
    const mood = rel >= D.LOT_GOAL.loyalAct ? 'trusts you' : rel > 0 ? 'likes working with you'
      : rel === 0 ? 'new to you' : rel > D.REL_DOOR_FLOOR ? 'remembers a short payout' : 'wants money up front';
    const doorNote = a.guaranteeOnly ? `${esc(a.name)} only plays for a guarantee.`
      : `${esc(a.name)} will only play for a guarantee after another short payout.`;
    const eligible = stageOpenersFor(state);
    const opener = spec.secondStage ? (eligible.includes(state.booking.secondId) ? state.booking.secondId : eligible[0]) : null;
    const extra = opener ? ` data-second="${opener}"` : '';
    const hint = hints[id];
    // Highlights only: the remembered deal, and a deal that fits the cash when the guarantee would not.
    const deal = (kind, title, cost, note, disabled = false) => {
      const last = hint?.lastDeal === kind, fits = kind === 'door' && hint?.highlightDoor && !last;
      const short = hint?.short[kind] > 0 ? ` · short ${money(hint.short[kind])} at doors` : '';
      return `
      <button type="button" class="choice${last || fits ? ' suggested' : ''}" data-act="deal" data-deal="${kind}" data-artist="${id}" ${disabled || (spec.secondStage && (!opener || opener === id)) ? 'disabled' : ''}${extra}>
        <span class="choice-head"><strong>${title}</strong>${last ? ` <span class="hint-badge">${SUGGEST_TEXT.lastDeal}</span>` : fits ? ` <span class="hint-badge">${SUGGEST_TEXT.fitsCash}</span>` : ''} <span class="cost">${cost}${short}</span></span>
        ${note ? `<span class="choice-text">${note}</span>` : ''}
      </button>`;
    };
    return `
    <section class="card offer" aria-label="${esc(a.name)}" data-tab="${esc(a.name)}">
      <p class="eyebrow">Relationship ${signed(rel)} · ${mood}</p>
      <div class="artist-identity">${bandArt(id)}<p class="artist-name">${esc(a.name)}</p></div>
      <p class="facts">${esc(a.genre)} · draws ${lo} to ${hi} · usually ${money(a.fairPrice)}</p>
      <p class="lede">Asks ${money(t.ask)}${t.ask !== a.ask ? ` (${money(a.ask)} to a promoter they don't know)` : ''}.${spec.id === 'amphitheater' ? ' Seats and lawn sell separately. Shell rig included.' : spec.id === 'festival' ? ` Main sound included. Touring rentals: ${money(D.FESTIVAL_SUPPORT.vipDeck + D.FESTIVAL_SUPPORT.busCompound)}.` : spec.id === 'club' ? ' House PA and lights included.' : ''}</p>
      ${spec.id === 'amphitheater' && state.booking.nights > 1 ? `<p class="lede">Cancel after a night: ${money(Math.round(t.ask/4))} for each unplayed night (25% of ask).</p>` : ''}
      ${opener === id ? '<p class="lede">Selected for side stage. Choose another side act first.</p>' : opener ? `<p class="lede">Side: ${esc(artistFor(opener).name)} · door deal.</p>` : spec.secondStage ? '<p class="lede">No side act accepts a door deal. Choose another venue.</p>' : ''}
      ${deal('guarantee', 'Guarantee', `${money(t.ask)} up front`, teach ? 'Paid before doors. You keep the rest, and the act is happy either way.' : '')}
      ${deal('door', 'Door deal', `${Math.round(D.DOOR_SPLIT * 100)}% of the net`, !t.doorOk ? doorNote : teach ? `Cheaper on a slow night, but they expect ${money(t.ask)}.` : '', !t.doorOk)}
      ${spec.sponsor ? deal('sponsor', 'Sponsor', `+${money(D.SPONSOR_PAY)}`, `Tickets fixed at ${money(a.fairPrice)}.`) : ''}
    </section>`;
  }).join('');
  return `
    <div class="sheet-top">
      <div>
        <p class="eyebrow">Show ${completedShows(state) + 1} · ${esc(spec.name)}</p>
        <h2>Book the act</h2>
      </div>
      <button type="button" class="info-btn" data-act="deal-help" aria-label="Deals: how the deals work">ⓘ Deals</button>
      ${spec.secondStage ? '<button type="button" class="info-btn" data-act="stages-open" id="stage-bill">Stage bill</button>' : ''}
    </div>
    <p id="msg" class="message" aria-live="polite"></p>
    <div class="rooms">${rooms}</div>
    ${nights}
    ${spec.id === 'festival' ? '' : `<p class="lede">${spec.secondStage ? 'One site ticket; both stage budgets. Choose a main act and deal.' : teach && spec.id === 'lot' ? 'Your first night. Sodium Arcade is the safe booking. In Build, Suggested layout gives you a complete starter setup that you can change before locking.' : 'Two acts want this date. Pick one and a deal.'}</p>`}
    <div class="offers">${cards}</div>`;
}

// ---------------------------------------------------------------------------
// Build

const COSTS = {
  stage: 'with the lot',
  'vip-deck': money(D.FESTIVAL_SUPPORT.vipDeck),
  'bus-compound': money(D.FESTIVAL_SUPPORT.busCompound),
  'pa-s': money(D.PA_RENTAL.S),
  'pa-m': money(D.PA_RENTAL.M),
  lights: money(D.LIGHTS_RENTAL),
  bar: `${money(D.BAR_SETUP)} + ${D.BAR_STAFF_PER_BAR} staff`,
  'bar-tent': `${money(D.BAR_TENT.setup)} + ${D.BAR_TENT.staff} staff`,
  delay: `${money(D.FESTIVAL_DELAYS.rental + D.FESTIVAL_DELAYS.operator)} including operator`,
  trailer: `${money(D.SANITATION_COSTS.trailer)} + optional cleaner/utilities`,
  food: 'Vendor supplies staff and power',
  restroom: money(D.RESTROOM_UNIT),
  'restroom-block': money(D.RESTROOM_BLOCK.rent),
  gate: `${D.DOOR_STAFF_PER_GATE} door staff`,
  exit: 'free',
  'camp-zone': `${money(D.FEST_ZONES.camp.setup)}/day · camps ${D.FEST_ZONES.camp.capacity}`,
  'vendor-row': `${money(D.FEST_ZONES.vendor.setup)}/day · serves ${D.FEST_ZONES.vendor.serves}`,
  'staff-zone': `${money(D.FEST_ZONES.staff.setup)}/day · ${D.FEST_ZONES.staff.range}-tile reach`,
};

// Short names for the tool tiles; the full label, size and cost are read out with each.
const SHORT = { stage: 'Stage', 'pa-s': 'PA S', 'pa-m': 'PA M', lights: 'Lights', bar: 'Bar', restroom: 'Toilet', gate: 'Gate', exit: 'Exit', food: 'Food', trailer: 'Trailer', delay: 'Delay', 'vip-deck': 'VIP deck', 'bus-compound': 'Buses', 'bar-tent': 'Bar tent', 'restroom-block': 'Toilets', 'camp-zone': 'Camping', 'vendor-row': 'Vendors', 'staff-zone': 'Staff' };
// Guests each bar or restroom serves (R-09), shown with the tool and used for the settlement gap.
const SERVES = { bar: D.BAR_RATIO, 'bar-tent': D.BAR_TENT.serves, restroom: D.RESTROOM_RATIO, 'restroom-block': D.RESTROOM_BLOCK.serves };
// The rotation as an arrow on screen, in FACING order.
const ARROWS = ['↙', '↖', '↗', '↘'];

// Whether a tool is offered in this room, and its key (the tile order, or a letter).
function toolOffered(type) {
  const t = D.OBJECT_TYPES[type], spec = venueSpec(state.venue);
  return !(t.lotOnly && spec.id !== 'lot' || t.festivalOnly && spec.id !== 'festival' || t.venues && !t.venues.includes(spec.id)
    || t.supportOnly && !festivalSupportFor(state.venue) || t.zonesOnly && !festivalZonesPolicyFor(state));
}
// Tools past the ninth use a letter; A and W are the venue-scale bar tent and restroom (WC) block;
// C, E and S are the B3 camping zone, vendor (eats) row and staff compound.
const TOOL_LETTERS = { trailer: 'T', delay: 'D', 'vip-deck': 'V', 'bus-compound': 'U', 'bar-tent': 'A', 'restroom-block': 'W', 'camp-zone': 'C', 'vendor-row': 'E', 'staff-zone': 'S' };
function toolKey(type) {
  return TOOL_LETTERS[type] || String(PLACEABLE.indexOf(type) + 1);
}
// The menu's key list names only the keys this room's tool tiles show.
function syncToolKeys() {
  const dt = document.querySelector('#board-keys-build [data-binding="pick-tool"] dt');
  if (!dt) return;
  const keys = PLACEABLE.filter(toolOffered).map(toolKey);
  const numbers = keys.filter((k) => /^\d$/.test(k)), letters = keys.filter((k) => !/^\d$/.test(k));
  const text = [numbers.length ? `1 to ${numbers[numbers.length - 1]}` : '', ...letters].filter(Boolean).join(', ');
  if (dt.textContent !== text) dt.textContent = text;
}

// Where a tool may go, for the tool card: the rules the engine would otherwise only refuse.
function toolWhere(type) {
  const t = D.OBJECT_TYPES[type];
  if (t.edge) return `${tapWord(true)} a tile on the ${venueSpec(state.venue).id === 'lot' ? 'lot' : 'room'} edge.`;
  if (t.paTier) return `${tapWord(true)} a tile touching the stage.`;
  return `${tapWord(true)} a tile for its top corner.`;
}

function toolFacts(type) {
  const t = D.OBJECT_TYPES[type];
  return `${t.w}×${t.h} · ${COSTS[type]}${t.watts ? ` · ${t.watts / 1000} kW` : ''}${SERVES[type] ? ` · serves ${SERVES[type].toLocaleString('en-US')}` : ''}`;
}

// The Build HUD: the phase card top left, the lot's readouts top right, the tools bottom
// left and the actions bottom right, all clear of the lot at the fit.
function buildPanel() {
  const spec = venueSpec(state.venue);
  const where = spec.id === 'lot' ? 'lot' : 'room';
  const tiles = PLACEABLE.map((type) => {
    const t = D.OBJECT_TYPES[type];
    if (!toolOffered(type)) return '';
    const shortcut = toolKey(type);
    return `<label class="tile" title="${esc(t.label)} · ${esc(toolFacts(type))} · key ${shortcut}">
        <input type="radio" name="tool" value="${type}" data-input="tool" ${ui.tool === type ? 'checked' : ''} />
        <span class="tile-key" aria-hidden="true">${shortcut}</span>
        <img src="./assets/equipment/${type}.png" alt="" decoding="async" />
        <span class="tile-name" aria-hidden="true">${SHORT[type]}</span>
        <span class="sr-only">${esc(t.label)}, ${esc(toolFacts(type))}, key ${shortcut}<span class="tile-note"></span></span>
      </label>`;
  }).join('');
  return `
    <div class="plate at-tl card-plate">
      <p class="eyebrow">${esc(spec.name)} · ${spec.grid.w} × ${spec.grid.h} tiles</p>
      <h2>Build the ${where}</h2>
      <p class="hint" id="tool-info"></p>
      <p id="msg" class="message" aria-live="polite"></p>
    </div>
    <div class="plate at-tr status-plate" role="group" aria-label="The ${where}" data-tab="${where === 'lot' ? 'Lot' : 'Room'}">
      <dl class="readouts" id="venue-stats"></dl>
      <div id="venue-check"></div>
      <div class="row tight">
        <button type="button" data-act="fence" id="fence-btn"></button>
        <label class="toggle"><input type="checkbox" data-input="clear" ${ui.showClear ? 'checked' : ''} /> Sightlines</label>
        <button type="button" data-act="lot-details" id="details-btn">Details <span class="count" id="obj-count">0</span></button>
      </div>
    </div>
    <div class="plate at-bl tools-plate" role="group" aria-label="Object to place" data-tab="Tools">
      <div class="tiles"><button type="button" class="tile" data-act="select" id="select-btn" aria-pressed="false" title="Select · Escape cancels placement"><span class="tile-glyph" aria-hidden="true">↖</span><span class="tile-name">Select</span></button>${tiles}
        <button type="button" class="tile" data-act="bulldoze" id="doze-btn" aria-pressed="false" title="Remove · key ${binding('bulldoze').keysLabel}">
          <span class="tile-key" aria-hidden="true">${binding('bulldoze').keysLabel}</span><span class="tile-glyph" aria-hidden="true">✕</span><span class="tile-name">Remove</span>
        </button>
        <button type="button" class="tile" data-act="rotate" title="Rotate · key ${binding('rotate').keysLabel}">
          <span class="tile-key" aria-hidden="true">${binding('rotate').keysLabel}</span><span class="tile-glyph" id="rot-glyph" aria-hidden="true">${ARROWS[ui.rot]}</span><span class="tile-name" aria-hidden="true">Rotate</span>
          <span class="sr-only">Rotate, <span id="rot-label"></span></span>
        </button>
        <button type="button" class="tile" data-act="undo" id="undo-btn" title="Undo · ${binding('undo').keysLabel}" disabled>
          <span class="tile-glyph" aria-hidden="true">↶</span><span class="tile-name">Undo</span>
        </button>
        <button type="button" class="tile" data-act="redo" id="redo-btn" title="Redo · ${binding('redo').keysLabel}" disabled>
          <span class="tile-glyph" aria-hidden="true">↷</span><span class="tile-name">Redo</span>
        </button>
      </div>
    </div>
    <div class="plate at-br actions-plate" data-tab="Actions">
      <div class="row tight">
        <button type="button" data-act="starter">Suggested layout</button>
        <button type="button" data-act="clear-lot" aria-label="Clear the ${where}">Clear</button>
      </div>
      <div class="row tight">
        <button type="button" data-act="back" aria-label="Back to booking. ${esc(BOOKED_TEXT.unpaid)}" title="Back to booking. ${esc(BOOKED_TEXT.unpaid)}">Back</button>
        <button type="button" class="primary" data-act="confirm-build" id="confirm-build">Lock the layout</button>
      </div>
    </div>`;
}

// The guarantee the booked act was quoted (R-19), or its base ask for a booking made before
// the Lot career.
function quotedAsk() {
  return state.booking.terms ? state.booking.terms.ask : artistFor(state.booking.artistId).ask;
}

function costsSoFar() {
  const deal = state.booking.deal;
  const artistDue = deal === 'guarantee' || deal === 'sponsor' ? quotedAsk() : 0;
  const sponsor = deal === 'sponsor' ? D.SPONSOR_PAY : 0;
  return upfrontFor(state) - artistDue - adTotal(state.promotion.ads) + sponsor;
}

// What holds capacity under the permit, when it keeps out people the booked act could draw:
// the reason and the fix, for Build's readiness line, Details and Promote. Presentation only;
// the numbers are evaluateVenue's (RULES.md R-02).
const LIMIT_SHORT = { permit: 'permit', floor: 'floor limit', exits: 'exit limit' };
function capacityCap(v = evaluateVenue(state.venue)) {
  const spec = venueSpec(state.venue);
  if (!v.capacity || v.capacityLimit === 'permit' || v.capacity >= spec.permit) return null;
  const artist = state.booking.artistId ? artistFor(state.booking.artistId) : null;
  const mult = state.booking.terms ? state.booking.terms.drawMult : 1;
  const draw = artist ? Math.round(artist.drawMax * mult) : spec.permit;
  const room = Math.floor(v.density * v.openFloorTiles);
  const target = Math.min(spec.permit, draw, v.capacityLimit === 'exits' ? room : spec.permit);
  if (target <= v.capacity) return null;
  const who = artist ? `${artist.name} can draw up to ${draw}` : `the permit allows ${spec.permit}`;
  if (v.capacityLimit === 'exits') {
    const add = Math.max(1, Math.ceil(target / (spec.exitCapacity || D.EXIT_CAPACITY)) - v.exits);
    return { limit: 'exits', capacity: v.capacity, draw, add,
      short: `Exits cap capacity at ${v.capacity}; ${who}. Add ${add} exit${add === 1 ? '' : 's'} on the edge.`,
      promote: `Exits cap this show at ${v.capacity} people; ${who}. Go back to Build and add ${add} exit${add === 1 ? '' : 's'} to sell more.` };
  }
  return { limit: 'floor', capacity: v.capacity, draw,
    short: `Floor space caps capacity at ${v.capacity}; ${who}. Free up open floor.`,
    promote: `Floor space caps this show at ${v.capacity} people; ${who}. Go back to Build and free up open floor to sell more.` };
}

function updateBuild() {
  const v = evaluateVenue(state.venue);
  const spec = venueSpec(state.venue);
  const wattsCap = spec.watts;
  const density = spec.density || D.FLOOR_DENSITY;
  const load = Math.min(100, Math.round((v.watts / wattsCap) * 100));
  const cap = capacityCap(v);
  $('#venue-stats').innerHTML = `
    <div><dt>Capacity</dt><dd title="${v.capacityLimit === 'permit' ? `Permit cap ${spec.permit}` : `Limited by ${v.capacityLimit === 'exits' ? 'exits' : 'floor space'}; permit ${spec.permit}`}">${v.capacity} <small class="${cap ? 'warn' : ''}">${LIMIT_SHORT[v.capacityLimit]}</small></dd></div>
    <div><dt>Power</dt><dd class="${v.watts > wattsCap * 0.9 ? 'warn' : ''}">${(v.watts / 1000).toFixed(1)} / ${wattsCap / 1000} kW</dd>
      <span class="bar" aria-hidden="true"><span style="width:${load}%"></span></span></div>
    <div><dt>Clear view</dt><dd>${v.clearTiles} <small>fits ${Math.floor(v.clearTiles * density)}</small></dd></div>
    <div><dt>View blocked</dt><dd class="${v.blockedTiles ? 'bad' : ''}">${v.blockedTiles} tiles</dd></div>
    <div><dt>Staff</dt><dd>${v.staff}</dd></div>
    <div class="cost-readout"><dt>Show cost so far</dt><dd title="Current venue and equipment rentals. The artist and promotion are added when the doors open.">${money(costsSoFar())} <small>rentals</small></dd></div>`;
  const notes = [...v.missing, ...v.problems.map((p) => p.message)];
  $('#venue-check').innerHTML = notes.length
    ? `<p class="checklist"><span>${esc(notes[0])}.</span>${notes.length > 1 ? ` <span class="more">${notes.length - 1} more in Details.</span>` : ''}</p>`
    : cap ? `<p class="checklist warn">${esc(cap.short)}${cap.limit === 'exits' && toolOffered('exit') ? ` <button type="button" class="suggest-btn" data-act="suggest-tool" data-tool="exit" id="pick-exit">${SUGGEST_TEXT.pickExit}</button>` : ''}</p>`
    : roomProfileFor(state.venue) ? `<p class="checklist ${v.soundCapacity < v.capacity ? 'warn' : 'ok'}">Ready · ${v.housePa ? esc(roomProfileFor(state.venue).label) : 'portable PA'} for ${v.soundCapacity} people.</p>`
    : `<p class="checklist ok">✓ The ${spec.id === 'lot' ? 'lot' : 'room'} is ready for a show.</p>`;
  $('#obj-count').textContent = String(state.venue.objects.length);
  $('#details-btn').setAttribute('aria-label', `Details: readiness and the ${state.venue.objects.length} placed objects`);
  $('#rot-label').textContent = `faces ${FACING[ui.rot]}`;
  $('#rot-glyph').textContent = ARROWS[ui.rot];
  const fence = state.venue.objects.some((o) => o.type === 'fence');
  const fenceBtn = $('#fence-btn');
  // The fence kit is required and its cost is always in Show cost so far, so the button
  // must not promise an extra charge that never appears.
  fenceBtn.textContent = fence ? 'Fence ✓' : 'Add fence';
  fenceBtn.title = `Fence kit, required: ${money(D.FENCE_KIT)}, already in Show cost so far.`;
  fenceBtn.setAttribute('aria-label', fence ? 'Fence kit added. Remove the fence kit' : `Add fence: the required fence kit, ${money(D.FENCE_KIT)}, already in Show cost so far`);
  fenceBtn.setAttribute('aria-pressed', fence ? 'true' : 'false');
  $('#confirm-build').disabled = !v.ready;
  $('#undo-btn').disabled = !history.undo.length;
  $('#redo-btn').disabled = !history.redo.length;
  const dozing = ui.tool === 'bulldoze';
  const doze = $('#doze-btn');
  doze.classList.toggle('on', dozing);
  doze.setAttribute('aria-pressed', dozing ? 'true' : 'false');
  const selecting = ui.tool === 'select';
  $('#select-btn').setAttribute('aria-pressed', String(selecting));
  $('#select-btn').classList.toggle('on', selecting);
  $('#tool-info').textContent = selecting ? `Select: ${tapWord()} an object to inspect it. Choose a tool to place; Escape returns here.` : dozing
    ? `Removing: ${tapWord()} or drag across anything you want gone. B places again.`
    : `Placing the ${inline(ui.tool)}: ${toolFacts(ui.tool)}${ui.tool === 'stage' ? `, facing ${FACING[ui.rot]}` : ''}. ${toolWhere(ui.tool)}`;
  updateBuildSuggest();
  if (win.kind === 'lot') refreshWindow(lotDetailsHtml());
}

// Last night's weakest part replaces the Select hint on Build entry and rings the tools that
// answer it; otherwise the last tool used in this room is ringed. Pressing a ringed tile is the
// ordinary tool choice: nothing is placed. The text reuses the hint line, so the phase card
// gains no row (CT-DEC-12: the HUD covers at most 2% of the lot).
function buildHint() {
  const hint = ui.buildSuggest && ui.tool === 'select' && !history.undo.length && !history.redo.length ? buildSuggestion(state, prefs) : null;
  if (!hint) return null;
  return { ...hint, tools: hint.tools.filter((type) => toolOffered(type)).slice(0, 2) };
}
function updateBuildSuggest() {
  const info = $('#tool-info');
  if (!info) return;
  const hint = buildHint();
  if (hint) {
    const answer = hint.weakest === 'sightlines' ? (ui.showClear ? 'The Sightlines overlay shows blocked tiles.' : 'Turn on Sightlines to see blocked tiles.')
      : hint.tools.length ? `Ringed: ${hint.tools.map((type) => `${SHORT[type]} (${toolKey(type)})`).join(', ')}.` : '';
    info.textContent = `${SUGGEST_TEXT.weakest} ${PART_LABELS[hint.weakest]}. ${answer}`.trim();
  }
  const last = prefs.suggest ? prefs.rooms[state.venue.id]?.lastTool : null;
  const ringed = hint ? hint.tools : last ? [last] : [];
  const note = hint ? SUGGEST_TEXT.weakTool : SUGGEST_TEXT.lastTool;
  el.panel.querySelectorAll('.tools-plate label.tile').forEach((tile) => {
    const on = ringed.includes(tile.querySelector('input').value);
    tile.classList.toggle('ring', on);
    tile.querySelector('.tile-note').textContent = on ? `, ${note}` : '';
  });
}

// The tiles a gate, exit or PA would be accepted at, for the board's outline overlay.
let legalCache = { key: '', tiles: null };
function legalSet() {
  if (state.phase !== 'build' || !hasPlacementRule(ui.tool)) return null;
  const key = JSON.stringify([state.venue.id, state.venue.profile || null, state.venue.objects, ui.tool, ui.rot]);
  if (legalCache.key !== key) legalCache = { key, tiles: legalTiles(state.venue, ui.tool, ui.rot) };
  return legalCache.tiles;
}

// The Details window: everything the lot still needs, and every placed object by type, with
// a remove button each (the keyboard path to remove an object by name).
function lotDetailsHtml() {
  const v = evaluateVenue(state.venue);
  const notes = [...v.missing, ...v.problems.map((p) => p.message)];
  const cap = capacityCap(v);
  if (cap) notes.push(cap.short);
  const groups = new Map();
  state.venue.objects.forEach((o, i) => {
    if (!groups.has(o.type)) groups.set(o.type, []);
    groups.get(o.type).push({ o, i });
  });
  const place = (o) => (D.OBJECT_TYPES[o.type].kit ? 'around the lot' : `${o.x}, ${o.y}${o.type === 'stage' ? `, facing ${FACING[o.rot]}` : ''}`);
  const rows = [...groups].map(([type, list]) => `
      <li><span class="obj-name">${esc(label(type))} <span class="count">×${list.length}</span></span>
        <span class="obj-places">${list.map(({ o, i }) => `<button type="button" class="chip" data-act="remove" data-index="${i}" aria-label="Remove the ${esc(inline(type))} at ${place(o)}">${place(o)} ✕</button>`).join('')}</span></li>`).join('');
  return `
    <section aria-labelledby="ready-title">
      <h3 id="ready-title">Readiness</h3>
      ${notes.length ? `<ul class="checklist">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>${v.ready ? '<p class="lede">The layout can still be locked.</p>' : ''}` : '<p class="checklist ok">✓ Ready for a show.</p>'}
      ${roomProfileFor(state.venue) || state.venue.objects.some(o => o.type === 'delay') ? '<button data-act="room-open">Sound and views</button>' : ''}
      ${state.roomNotice ? `<p role="status">${esc(state.roomNotice)}</p>` : ''}${state.supportNotice ? `<p role="status">${esc(state.supportNotice)}</p>` : ''}
    </section>
    <section aria-labelledby="placed-title">
      <h3 id="placed-title">Placed objects (${state.venue.objects.length})</h3>
      ${rows ? `<ul class="obj-groups">${rows}</ul>` : '<p class="lede">Nothing is placed yet.</p>'}
    </section>`;
}

function objectIndexAt(x, y) {
  for (let i = state.venue.objects.length - 1; i >= 0; i -= 1) {
    const o = state.venue.objects[i];
    if (D.OBJECT_TYPES[o.type].kit) continue;
    const t = D.OBJECT_TYPES[o.type];
    const w = o.rot % 2 ? t.h : t.w; const h = o.rot % 2 ? t.w : t.h;
    if (x >= o.x && x < o.x + w && y >= o.y && y < o.y + h) return i;
  }
  return -1;
}

// A refusal belongs to the tool that was refused; leaving that tool clears it.
function clearRefusal() {
  const msg = $('#msg');
  if (ui.refusal && msg && msg.textContent === ui.refusal) say('');
  ui.refusal = null;
}

function selectTool() {
  clearRefusal();
  ui.tool = 'select';
  ui.selection = null;
  ui.dozing = false;
  history.drag = null;
  document.querySelectorAll('input[name="tool"]').forEach((input) => { input.checked = false; });
  el.boardStatus.textContent = 'Select an object to inspect it. Nothing will be placed.';
  updateBuild();
  draw();
}

function inspectAt(tile) {
  const index = objectIndexAt(tile.x, tile.y);
  ui.selection = index >= 0 ? index : null;
  ui.cursor = tile;
  draw();
  if (index < 0) { el.boardStatus.textContent = `${describeTile(tile)} Select places nothing; pick a tool to place.`; return; }
  const object = state.venue.objects[index];
  openWindow('selection', label(object.type),
    (object.type === 'lights' ? lightingEquipmentCard() : object.type.startsWith('pa-') ? paEquipmentCard(object.type) : siteEquipmentCard(object.type)) +
    '<p class="lede">Tile ' + object.x + ', ' + object.y + ' · ' + esc(toolFacts(object.type)) + '</p>' +
    '<p>Removal can be undone while you remain in Build.</p>', el.canvas,
    { foot: '<button type="button" data-act="remove-selected">Remove object</button><button type="button" class="primary" data-win="close">Done</button>' });
}

function ghostAt(tile) {
  const ghost = { type: ui.tool, x: tile.x, y: tile.y, rot: ui.rot };
  const { problems } = validatePlacement([...state.venue.objects, ghost], state.venue, { zones: !!festivalZonesPolicyFor(state) });
  const mine = problems.find((p) => p.index === state.venue.objects.length);
  return { ...ghost, valid: !mine, ...(mine ? { reason: mine.message } : {}) };
}

// Extra advice for an engine refusal the player can act on at once.
const REFUSAL_HINTS = [
  [/^Only one PA/, 'Remove the placed PA first.'],
  [/must touch the stage$/, 'Pick a tile right beside the stage.'],
  [/boundary$/, 'Use a tile on the outer edge.'],
];
function refusalText(error) {
  const hint = REFUSAL_HINTS.find(([pattern]) => pattern.test(error));
  return `${error}.${hint ? ` ${hint[1]}` : ''}`;
}

// Returns whether something was placed. A refused placement always says why, in the card
// and in the toast over the board, so it never fails silently.
function placeAt(tile) {
  if (state.phase !== 'build' || !tile) return false;
  if (ui.tool === 'select') { inspectAt(tile); return false; }
  if (ui.tool === 'bulldoze') { doze(tile); return false; }
  const type = ui.tool, blockedBefore = sight().blocked.size;
  const { error } = applyAction(state, { type: 'place', object: { type, x: tile.x, y: tile.y, rot: ui.rot } });
  if (error) {
    // The tool stays chosen, so the next tap can try a better tile.
    const text = refusalText(error);
    say(text, 'error');
    ui.refusal = text;
    el.boardStatus.textContent = text;
    document.querySelectorAll('input[name="tool"]').forEach((input) => { input.checked = input.value === ui.tool; });
    return false;
  }
  // The tile just filled is not a refusal: until the pointer moves on, the board says what was
  // placed instead of warning that the armed tool's ghost overlaps the new object.
  ui.justPlaced = { x: tile.x, y: tile.y };
  act({ type: 'place', object: { type, x: tile.x, y: tile.y, rot: ui.rot } }, { quiet: true });
  const blocked = sight().blocked.size - blockedBefore;
  const placed = `Placed the ${inline(type)} at ${tile.x}, ${tile.y}.`;
  say(`${placed}${blocked > 0 ? ` It blocks the stage view from ${blocked} more tile${blocked === 1 ? '' : 's'}.` : ''}`);
  el.boardStatus.textContent = placed;
  return true;
}

function doze(tile) {
  if (!tile) return;
  ui.cursor = tile;
  const i = objectIndexAt(tile.x, tile.y);
  if (i < 0) return;
  const type = state.venue.objects[i].type;
  if (act({ type: 'remove', index: i }, { quiet: true })) say(`Removed the ${inline(type)}.`);
}

function toggleBulldoze() {
  clearRefusal();
  ui.selection = null;
  if (ui.tool === 'bulldoze') ui.tool = ui.placeTool || 'stage';
  else {
    if (ui.tool !== 'bulldoze') ui.placeTool = ui.tool;
    ui.tool = 'bulldoze';
  }
  document.querySelectorAll('input[name="tool"]').forEach((input) => { input.checked = input.value === ui.tool; });
  el.boardStatus.textContent = ui.tool === 'bulldoze'
    ? `Remove tool. ${tapWord(true)} or drag across an object to remove it. B places again. The fence kit stays on its button.`
    : ui.tool === 'select' ? 'Select an object to inspect it.' : `Placing: ${label(ui.tool)}.`;
  if (state.phase === 'build') updateBuild();
  draw();
}

// Removal by pointer goes to the prop drawn under the pointer (a tall sprite rises well
// above its footprint), and to the ground tile when no prop is there.
function targetAt(e) {
  const { object: hit, blocked } = board.pickAt(e.clientX, e.clientY);
  if (blocked) return null;
  return hit ? { x: hit.x, y: hit.y } : board.tileAt(e.clientX, e.clientY);
}

function removeUnder(e) {
  const tile = targetAt(e);
  if (tile) removeAt(tile);
}

function removeAt(tile) {
  const i = objectIndexAt(tile.x, tile.y);
  if (i < 0) { say('Nothing to remove on that tile.'); return; }
  const type = state.venue.objects[i].type;
  if (act({ type: 'remove', index: i }, { quiet: true })) say(`Removed the ${inline(type)}.`);
}

function describeTile(tile) {
  const i = objectIndexAt(tile.x, tile.y);
  const k = `${tile.x},${tile.y}`;
  const what = i >= 0 ? label(state.venue.objects[i].type)
    : clearSet().has(k) ? 'open floor with a clear view'
      : sight().blocked.has(k) ? 'open floor, view of the stage blocked' : 'open floor';
  return `Tile ${tile.x}, ${tile.y}: ${what}.`;
}

// ---------------------------------------------------------------------------
// Promote

let capacityNoteShown = null;
function promotePanel() {
  const spec = venueSpec(state.venue);
  const sponsorPrice = festivalPolicyFor(state)?.sponsorPrice;
  const priceMax = spec.priceMax || D.PRICE_MAX;
  // Tick marks at the values last opened with this act; a mark is a reminder, never a setting.
  const memory = prefs.suggest ? prefs.acts[state.booking.artistId] : null;
  const tick = (id, value) => (Number.isInteger(value) ? `<datalist id="${id}-memory"><option value="${value}"></option></datalist>` : '');
  const listed = (id, value) => (Number.isInteger(value) ? ` list="${id}-memory"` : '');
  const sliders = D.AD_CHANNELS.map((c) => `
    <div class="slider">
      <label for="ad-${c}">${AD_LABELS[c]} <output id="ad-${c}-out" for="ad-${c}"></output></label>
      <input type="range" id="ad-${c}" min="0" max="${D.AD_SLIDER_MAX}" step="${D.AD_STEP}" data-input="ad" data-channel="${c}"${listed(`ad-${c}`, memory?.ads?.[c] || null)} />${tick(`ad-${c}`, memory?.ads?.[c] || null)}
    </div>`).join('');
  const seats = spec.seats ? `
    <div class="slider">
      <label for="seat-price">Seat price <output id="seat-out" for="seat-price"></output></label>
      <input type="range" id="seat-price" min="${D.PRICE_MIN}" max="${priceMax}" step="1" data-input="seat" />
    </div>
    <p class="lede">${seatingPlanFor(state) ? 'Each zone sells independently.' : `${spec.seats} seats sell first, then the lawn at the lawn price.`}</p>` : '';
  return `
    <p class="eyebrow">14 days out · ${esc(artistFor(state.booking.artistId).name)} · ${esc(spec.name)}</p>
    <div class="show-art-heading">${bandArt(state.booking.artistId, 'band-art-small')}<h2>Promote the show</h2></div>
    <p class="lede" id="promo-lede" data-default="${sponsorPrice !== undefined ? `The sponsor fixes ticket price. Set the ads. ${BOOKED_TEXT.unpaid}` : `Set the price and the ads. ${BOOKED_TEXT.unpaid}`}">${sponsorPrice !== undefined ? `The sponsor fixes ticket price. Set the ads. ${BOOKED_TEXT.unpaid}` : `Set the price and the ads. ${BOOKED_TEXT.unpaid}`}</p>
    <p id="msg" class="message" aria-live="polite"></p>
    <div class="cols">
      <div class="col" data-tab="Price and ads">
        <div class="slider">
          <label for="price">${sponsorPrice !== undefined ? 'Sponsor ticket price' : spec.seats ? 'Lawn price' : 'Ticket price'} <output id="price-out" for="price"></output></label>
          <input type="range" id="price" min="${D.PRICE_MIN}" max="${priceMax}" step="1" data-input="price" ${sponsorPrice !== undefined ? 'disabled' : ''}${sponsorPrice === undefined ? listed('price', memory?.price) : ''} />${sponsorPrice === undefined ? tick('price', memory?.price) : ''}
        </div>
        ${seats}
        <fieldset><legend>Ad spend</legend>${sliders}</fieldset>
        ${zonesPromo()}
      </div>
      <div class="col">
        <dl class="stats" id="promo-stats" data-tab="Forecast"></dl>
        <figure data-tab="Presales">
          <svg id="presale" class="chart" viewBox="0 0 280 96" role="img" aria-labelledby="presale-cap"></svg>
          <figcaption id="presale-cap"></figcaption>
        </figure>
      </div>
    </div>
    <div class="actions">
      <button type="button" data-act="back" id="promo-back">Back to Build</button>
      ${liveServicesAvailable(state) ? `<button type="button" data-act="live-settings" id="live-settings"${[seatingPlanFor(state), stagePlanFor(state), festivalLineupFor(state), spec.id === 'club', spec.id === 'lot'].filter(Boolean).length > 1 ? ' data-short="1"' : ''}>Live services: Off</button>` : ''}
      ${seatingPlanFor(state) ? '<button type="button" data-act="seating-open" id="seating-settings">Seats and lawn</button>' : ''}
      ${stagePlanFor(state) ? '<button type="button" data-act="stages-open" id="stage-settings">Stage accounts</button>' : ''}
      ${festivalLineupFor(state) ? `<button type="button" data-act="lineup-open" id="lineup-settings">Lineup ${lineupEffectsFor(state).filled}/${lineupSlots(state.venue).filter((x) => !x.closer).length}</button>` : ''}
      ${spec.id === 'club' ? '<button type="button" data-act="ticketing-open" id="ticketing-settings">Ticketing: Direct</button>' : ''}
      ${spec.id === 'lot' ? '<button type="button" data-act="food-settings" id="food-settings">Facilities</button>' : ''}
      <button type="button" class="primary" data-act="confirm-promo" id="confirm-promo">Open doors</button>
    </div>`;
}

// B3 (CT-DEC-51): Split Acre site zones in Promote: one row of vendor deals (with a vendor row
// placed) and a one-line coverage readout at the middle of the published attendance range.
const zonePct = (n) => `${Math.round(n * 100)}%`;
function zoneCoverageLine(fx) {
  return `Camp ${zonePct(fx.campShare)} · Vendors ${zonePct(fx.vendorCoverage)} · Staff ${zonePct(fx.staffCoverage)}`;
}
function zonesPromo() {
  const fx = zonesForecastFor(state);
  if (!fx) return '';
  const deals = fx.site.vendors ? `<div class="actions zone-deal" role="group" aria-label="Vendor deal">${VENDOR_PLANS.map((id) => `<button type="button" data-act="vendor-plan" data-plan="${id}" aria-pressed="${fx.vendorPlan === id}">${esc(D.FEST_ZONES.vendorPlans[id].label)}</button>`).join('')}</div>` : '';
  return `<div class="zone-promo" id="zone-promo">${deals}<p class="zone-coverage" id="zone-coverage">${zoneCoverageLine(fx)}</p></div>`;
}

function updatePromote() {
  const p = state.promotion;
  const coverage = $('#zone-coverage');
  if (coverage) {
    const fx = zonesForecastFor(state);
    if (fx) coverage.textContent = zoneCoverageLine(fx);
    document.querySelectorAll('[data-act="vendor-plan"]').forEach((b) => b.setAttribute('aria-pressed', String(fx?.vendorPlan === b.dataset.plan)));
  }
  const settings = $('#live-settings');
  // A2: with five Promote actions (Split Acre's stage accounts and lineup) the label shortens so the
  // row stays one line at 1024 x 700; the accessible name stays whole.
  if (settings) {
    const on = liveServicesOn() ? 'On' : 'Off';
    settings.textContent = `${settings.dataset.short ? 'Live' : 'Live services'}: ${on}`;
    settings.setAttribute('aria-label', `Live services: ${on}`);
  }
  const ticketingSettings = $('#ticketing-settings');
  if (ticketingSettings) ticketingSettings.textContent = `Ticketing: ${ticketingPlanFor(state)?.plan === 'platform' ? 'Platform' : 'Direct'}`;
  const foodSettings = $('#food-settings');
  if (foodSettings) foodSettings.textContent = 'Facilities';
  const a = artistFor(state.booking.artistId);
  const price = $('#price');
  if (document.activeElement !== price) price.value = String(p.price);
  $('#price-out').textContent = money(p.price);
  const seat = $('#seat-price');
  if (seat) {
    if (document.activeElement !== seat) seat.value = String(p.seatPrice || p.price);
    $('#seat-out').textContent = money(p.seatPrice || p.price);
  }
  for (const c of D.AD_CHANNELS) {
    const input = $(`#ad-${c}`);
    if (document.activeElement !== input) input.value = String(p.ads[c]);
    $(`#ad-${c}-out`).textContent = money(p.ads[c]);
  }
  const f = forecast(state);
  const seatingQuote = seatingForecastFor(state), stageQuote = stageForecastFor(state);
  const lowTickets = stageQuote?.ticketGross.low ?? seatingQuote?.low.ticketGross ?? f.low * p.price;
  const highTickets = stageQuote?.ticketGross.high ?? seatingQuote?.high.ticketGross ?? f.high * p.price;
  const upfront = upfrontFor(state);
  const short = state.mode !== 'sandbox' && upfront > state.cash;
  const cap = seatingQuote || stageQuote ? null : capacityCap();
  $('#promo-stats').innerHTML = `
    <div><dt>Forecast crowd</dt><dd>${f.low} to ${f.high} <span class="lede">of ${f.capacity}${cap ? `, ${LIMIT_SHORT[cap.limit]}` : ''}</span></dd></div>
    <div><dt>Buzz</dt><dd>×${buzz(p.ads).toFixed(2)}</dd></div>
    <div><dt>Ticket money</dt><dd>${money(lowTickets)} to ${money(highTickets)}</dd></div>
    <div><dt>Ad spend</dt><dd>${money(adTotal(p.ads))}</dd></div>
    <div><dt>Due before doors</dt><dd class="${short ? 'bad' : ''}">${money(upfront)}</dd></div>`;
  $('#confirm-promo').disabled = short;
  const doorOk = termsFor(state.booking.artistId, state.reputation.artists[state.booking.artistId]).doorOk;
  if (short) say(`This show needs ${money(upfront)} before doors and you have ${money(state.cash)}. Cut ads or rentals${state.booking.deal === 'guarantee' && doorOk ? ', or go back and offer a door deal' : ''}.`, 'error');
  else if (cap) say(cap.promote, 'info');
  else if ($('#msg').textContent.startsWith('This show needs') || $('#msg').textContent === capacityNoteShown) say('');
  capacityNoteShown = cap && !short ? cap.promote : null;
  const back = $('#promo-back');
  const addExits = cap?.limit === 'exits';
  back.textContent = addExits ? SUGGEST_TEXT.backAddExits : 'Back to Build';
  back.dataset.tool = addExits ? 'exit' : '';
  updatePromoteSuggest();

  // Presale chart: cumulative tickets sold over 14 days for the slowest and strongest draw.
  const totals = [a.drawMin, a.drawMax].map((draw) => {
    const dem = demand({ draw, price: p.price, fairPrice: a.fairPrice, ads: p.ads, venueRep: state.reputation.venue });
    return presaleSplit(dem, buzz(p.ads), f.capacity).presale;
  });
  if (seatingQuote) { totals[0] = seatingQuote.low.presale; totals[1] = seatingQuote.high.presale; }
  if (stageQuote) { totals[0] = stageQuote.presale.low; totals[1] = stageQuote.presale.high; }
  const ticketingQuote = ticketingForecastFor(state);
  if (ticketingQuote) { totals[0] = ticketingQuote.low.presale; totals[1] = ticketingQuote.high.presale; }
  const maxY = Math.max(1, f.capacity);
  const bars = [];
  for (let d = 1; d <= 14; d += 1) {
    const share = (d / 14) ** 1.6;
    const x = 8 + (d - 1) * 19;
    const hi = (totals[1] * share / maxY) * 80;
    const lo = (totals[0] * share / maxY) * 80;
    bars.push(`<rect x="${x}" y="${88 - hi}" width="14" height="${hi}" fill="rgba(0,240,255,0.25)" />`);
    bars.push(`<rect x="${x}" y="${88 - lo}" width="14" height="${lo}" fill="#00f0ff" />`);
  }
  $('#presale').innerHTML = `<line x1="4" y1="88" x2="276" y2="88" stroke="#475569" />${bars.join('')}`;
  $('#presale-cap').textContent = `Presales by show day: ${totals[0]} tickets on a slow draw, up to ${totals[1]} on a strong one. Walk-up sales come on the night.`;
}

// The remembered price and ads for this act replace the lede, with one Apply press. The press
// sends one setPromotion; nothing is paid until the doors open.
function updatePromoteSuggest() {
  const lede = $('#promo-lede');
  if (!lede) return;
  const hint = promoteSuggestion(state, prefs);
  const html = hint
    ? `${SUGGEST_TEXT.repeat} ${money(hint.price)} · ads ${money(hint.adTotal)} <button type="button" class="suggest-btn" data-act="promo-repeat">${SUGGEST_TEXT.apply}</button>`
    : esc(lede.dataset.default);
  lede.classList.toggle('suggest', !!hint);
  if (lede.innerHTML !== html) lede.innerHTML = html;
}

// ---------------------------------------------------------------------------
// Show night

// The Show HUD: the clock top left, the incident top right when it comes, the event feed
// bottom left and the crowd bottom right.
function showPanel() {
  if (state.show.services) return liveServicesPanel();
  return `
    <div class="plate at-tl card-plate">
      <p class="eyebrow">${weekendDay() || 'Show night'} · ${esc(venueSpec(state.venue).name)}</p>
      <h2>Show night</h2>
      <p class="timecode" id="clock" aria-label="Show clock">19:00</p>
      ${showStrip()}
      <p class="show-status" id="show-status"></p>
      <p id="msg" class="message" aria-live="polite"></p>
    </div>
    <div class="plate at-tr incident-plate" id="incident-box" data-tab="Problem" hidden></div>
    <div class="plate at-bl feed-plate" data-tab="Night"><ol class="feed" id="feed" aria-live="polite"></ol></div>
    <div class="plate at-br actions-plate" data-tab="Night">
      <div class="row">
        <p class="crowd-now"><span class="meta-label">In the ${venueSpec(state.venue).id === 'lot' ? 'lot' : 'room'}</span> <span id="crowd-now">0</span></p>
        <button type="button" data-act="locate-incident" id="locate-incident" hidden>Locate equipment</button>
      </div>
      <p class="hint" id="rush-now" hidden></p>
      ${showClockControls('show')}
    </div>`;
}

// The segment strip under the clock: doors, the set, and any curfew cut, 19:00 to 23:00, with a
// playhead. Drawn from the timeline (show-timeline.mjs); decorative, the clock text is the value.
function showStrip(timeline = ui.play?.timeline) {
  const segments = timeline ? timeline.segments : [{ id: 'doors', start: 0, end: D.SET_SCHEDULE.start, label: 'Doors' }, { id: 'set', start: D.SET_SCHEDULE.start, end: NIGHT, label: 'Set' }];
  const total = timeline?.minutes ?? NIGHT;
  const segs = (list) => list.map((g) => `<span class="seg seg-${g.id}${g.scene ? ` scene-${g.scene}` : ''}" style="width:${((g.end - g.start) / total * 100).toFixed(2)}%" title="${esc(g.label)}"></span>`).join('');
  // B1: a lineup day draws one thin row per stage (main above side) in the same strip height.
  if (timeline?.rows) return `<div class="show-strip day" id="show-strip" aria-hidden="true">${timeline.rows.map((row) => `<span class="strip-row row-${row.stage}">${segs(row.segments)}</span>`).join('')}<span class="playhead" id="show-playhead"></span></div>`;
  return `<div class="show-strip" id="show-strip" aria-hidden="true">${segs(segments)}<span class="playhead" id="show-playhead"></span></div>`;
}

// Play/Pause, 1x/2x/4x and the skip. In the show the skip goes to the next decision; in the
// wind-down after the answer it goes to curfew.
function showClockControls(context) {
  const skip = context === 'show'
    ? '<button type="button" data-act="skip" id="skip-btn">Skip to next decision</button>'
    : '<button type="button" data-act="skip-curfew" id="skip-curfew">Skip to curfew</button>';
  return `<div class="show-clock" role="group" aria-label="Show clock controls">
        <button type="button" data-act="show-play" id="show-play" aria-pressed="false">Pause</button>
        <span class="speed-set" role="group" aria-label="Show speed">${D.SHOW_CLOCK.speeds.map((n) => `<button type="button" data-act="show-speed" data-speed="${n}" aria-pressed="${n === showSpeed()}">${n}×</button>`).join('')}</span>
        ${skip}
      </div>`;
}

function showSpeed() {
  return D.SHOW_CLOCK.speeds.includes(prefs.show?.speed) ? prefs.show.speed : D.SHOW_CLOCK.defaultSpeed;
}

function facilitySettings() {
  const access = liveAccessFor(state), terms = state.promotion.sanitation;
  return `<section data-tab="Food" data-always-tabs>
    <label>Contract <select id="food-plan" data-input="food-plan"><option value="">Off</option><option value="standard">Standard · $8 meals</option><option value="premium">Premium · $12 meals</option></select></label>
    <p>Standard: 80 meals, one window, 2/min. Premium: 160 meals, two windows, 4/min.</p>
    <p>House earns 25% of sales. Vendor pays stock and wages; artist pay is unchanged. Guests have limited budgets and some decline higher prices.</p>
    <p>Needs live services and one connected Food stall. Connected: ${access.usableVendors}. Terms lock at doors.</p></section>
    <section data-tab="Sanitation" data-always-tabs class="facility-options">
    <label><input id="sanitation-enabled" data-input="sanitation" type="checkbox" ${terms ? 'checked' : ''}> Run sanitation visits</label>
    <label><input id="sanitation-cleaner" data-input="sanitation" type="checkbox" ${terms?.cleaner ? 'checked' : ''}> Dedicated cleaner · $80</label>
    <label><input id="sanitation-utilities" data-input="sanitation" type="checkbox" ${terms?.utilities ? 'checked' : ''}> Trailer utilities · $60</label>
    <p id="sanitation-quote" aria-live="polite"></p>
    <p class="hint">Trailer rental $240; three stalls need utilities. Connected portables work without utilities. Visits take 2m; after 12 uses a stall needs 3m cleaning. Missed visits lower amenities. Costs enter the door deal deduction basis.</p></section>
    <section data-tab="Artist" data-always-tabs class="facility-options">
    <h3>Optional quiet changing area</h3>
    <label><input id="sanitation-preference" data-input="sanitation" type="checkbox" ${terms?.preference ? 'checked' : ''}> Accept Sodium Arcade’s preference</label>
    <p id="sanitation-artist" aria-live="polite"></p>
    <p>Requires sanitation, a connected trailer, utilities and a cleaner. The changing area is separate from the three guest stalls.</p>
    <p>Fulfillment adds up to 2 relationship points within the existing limit. No change to artist pay. Leaving this unchecked declines without penalty. Terms lock at doors.</p></section>`;
}

function updateFacilitySettings() {
  const plan = sanitationPlanFor(state), access = liveAccessFor(state), placed = evaluateVenue(state.venue);
  for (const id of ['sanitation-cleaner', 'sanitation-utilities', 'sanitation-preference']) $('#' + id).disabled = !plan;
  $('#sanitation-quote').textContent = plan ? `${plan.usableStalls} usable stalls · ${access.restrooms.length}/${placed.restrooms} connected portables. Production total ${money(plan.cost)} before doors${plan.terms.trailer ? ' (includes $240 trailer)' : ''}.` : 'Off. Existing restroom capacity scoring applies. Enable live services for this trial.';
  $('#sanitation-artist').textContent = !plan ? 'Enable sanitation first.' : plan.preference.available ? `Package ready · preference ${plan.terms.preference ? 'accepted' : 'declined'}.` : 'Package not ready. Complete the requirements before accepting; otherwise opening doors is refused.';
}

function sanitationDetails(s, minute) {
  const t = s.totals;
  const worker = !s.terms.cleaner ? 'Not hired' : s.worker ? `Stall ${s.worker.stall + 1} · ${s.worker.completesAt - Math.min(minute, D.LIVE_SERVICES.closeAt)}m left` : 'No cleaning in progress';
  return `<dl class="live-readouts"><div><dt>Usable / dirty stalls</dt><dd>${t.usableStalls} / ${t.dirtyStalls}</dd></div>
    <div><dt>Waiting / in use</dt><dd>${t.waiting} / ${t.using}</dd></div><div><dt>Served / missed visits</dt><dd>${t.served} / ${t.lost}</dd></div>
    <div><dt>Completed cleanings</dt><dd>${t.cleanings}</dd></div><div><dt>Cleaner</dt><dd>${worker}</dd></div>
    <div><dt>Trailer / cleaner / utilities</dt><dd>${money(s.charges.trailer)} / ${money(s.charges.cleaner)} / ${money(s.charges.utilities)}</dd></div>
    <div><dt>Paid portables / package</dt><dd>${money(s.placedPortables * D.RESTROOM_UNIT)} / ${money(s.cost)}</dd></div><div><dt>Changing area preference</dt><dd>${!s.preference.accepted ? 'Declined · no penalty' : s.preference.fulfilled ? 'Fulfilled · up to +2 relationship' : 'Unfulfilled · no benefit'}</dd></div></dl>
    <p class="hint">Purple guests are waiting or using facilities. Eight-minute patience; missed visits reduce amenities, not attendance. Costs were paid before doors. Normal departure still follows closing.</p>`;
}

function foodDetails(food) {
  const t = food.totals;
  return `<dl class="live-readouts"><div><dt>Plan / stock left</dt><dd>${esc(food.terms.plan)} / ${food.stock}</dd></div>
    <div><dt>Food requests</dt><dd>${t.requested}</dd></div><div><dt>Waiting / served / lost</dt><dd>${t.waiting} / ${t.served} / ${t.lost}</dd></div>
    <div><dt>Price / budget declined</dt><dd>${t.declinedPrice} / ${t.declinedBudget}</dd></div>
    <div><dt>Vendor gross sales</dt><dd>${money(t.vendorGross)}</dd></div><div><dt>House income (25%)</dt><dd>${money(t.houseIncome)}</dd></div>
    <div><dt>Vendor stock / wages</dt><dd>${money(t.inventoryCost)} / ${money(t.wages)}</dd></div><div><dt>Vendor profit</dt><dd>${money(t.vendorProfit)}</dd></div></dl>
    <p class="hint">Only the house share reaches career cash, once at settlement. Green guests are waiting for food. Six-minute patience; stock and closing limit sales.</p>`;
}

// KI-15: every worker holds a post of their own. The Lot has one worker; bigger rooms have a crew, and
// Split Acre has a gate and bar queue for each stage. A show saved before 0.11 still moves its crew
// as one team (services version 1, no `workers` list).
const LIVE_SPEED = '<label>Clock speed <select id="live-speed" data-input="live-speed"><option value="1">1×</option><option value="4">4×</option><option value="12">12×</option></select></label>';
const STAGE_NAMES = { main: 'Main', second: 'Side' };
const liveLines = (r) => r.lines || [{ id: 'main', gate: r.gate, bar: r.bar }];
function postName(r, line, station) {
  if (r.lines) return `${STAGE_NAMES[line]} ${station}`;
  return station === 'gate' ? 'Admission' : 'Bar';
}
function liveCrewControls() {
  const r = liveServicesFor(state);
  if (!r?.workers || r.workers.length === 1) return '<div class="row"><button data-act="live-worker" data-station="gate">Help admission</button><button data-act="live-worker" data-station="bar">Return to bar</button></div>';
  return `<div class="live-selects"><label>Send <select id="live-crew" data-input="live-crew"></select></label>${LIVE_SPEED}</div>
      <div class="row live-posts">${liveLines(r).flatMap((l) => ['gate', 'bar'].map((station) => `<button data-act="live-worker" data-station="${station}" data-stage="${l.id}"></button>`)).join('')}</div>`;
}
function updateCrewControls(r) {
  const crew = r.workers, picked = ui.liveWorker === null || ui.liveWorker === undefined ? null : crew[ui.liveWorker];
  const options = [['', 'next free worker'], ...crew.map((w) => [String(w.id), `worker ${w.id + 1} · ${w.destination ? 'to ' : ''}${postName(r, w.line, w.destination || w.station).toLowerCase()}`])];
  const select = $('#live-crew'), key = JSON.stringify(options);
  // Rebuilt only when a worker moves, so an open menu is not closed by the clock.
  if (select.dataset.key !== key) { select.innerHTML = options.map(([value, label]) => `<option value="${value}">${label}</option>`).join(''); select.dataset.key = key; }
  select.value = picked ? String(picked.id) : ''; select.disabled = r.serviceClosed || r.closed;
  for (const b of el.panel.querySelectorAll('[data-act="live-worker"]')) {
    const at = (w) => w.line === b.dataset.stage && w.station === b.dataset.station, here = crew.filter(at).length, name = postName(r, b.dataset.stage, b.dataset.station);
    b.innerHTML = `<span>${name}</span> <b>${here}</b>`;
    b.setAttribute('aria-label', `Send ${picked ? `worker ${picked.id + 1}` : 'the next free worker'} to ${name.toLowerCase()}, ${here} there now`);
    b.disabled = r.closed || (picked ? !!picked.destination || at(picked) : !crew.some((w) => !w.destination && !at(w)));
  }
  const moving = crew.filter((w) => w.destination), next = Math.min(...moving.map((w) => w.arrivesAt - r.minute));
  $('#live-worker').textContent = moving.length ? `${moving.length} of ${crew.length} workers travelling · next arrives in ${next}m. No service in transit.`
    : `${crew.length} workers at their posts · a move takes ${D.LIVE_SERVICES.travelMinutes}m.`;
}

function liveServicesPanel() {
  const crew = liveServicesFor(state)?.workers?.length > 1;
  return `
    <div class="plate at-tl card-plate">
      <p class="eyebrow">Live services · ${esc(venueSpec(state.venue).name)}</p>
      <h2>Run the show</h2><p class="timecode" id="clock" aria-label="Show clock"></p>
      <p class="show-status" id="show-status"></p><p id="msg" class="message" aria-live="polite"></p>
    </div>
    <div class="plate at-tr incident-plate" id="incident-box" data-tab="Problem" hidden></div>
    <div class="plate at-bl status-plate" data-tab="Services">
      <div class="food-heading"><h3 id="live-heading">Service pressure</h3>${state.show.food ? '<button type="button" data-act="food-receipt">Food</button>' : ''}${state.show.sanitation ? '<button type="button" data-act="sanitation-receipt">Facilities</button>' : ''}</div><dl class="live-readouts" id="live-queues"></dl>
      <p class="hint" id="live-hint">Wait estimates use current staffing; new arrivals can change them.</p>
      <p class="hint" id="live-money"></p>
    </div>
    <div class="plate at-br actions-plate live-controls" data-tab="Controls">
      <p class="hint" id="live-worker" aria-live="polite"></p>
      ${liveCrewControls()}
      <div class="row"><button data-act="live-play" id="live-play">Play</button><button data-act="live-step">+5 min</button><button data-act="live-next">Next event</button></div>
      ${crew ? '' : LIVE_SPEED}
      <p class="hint"><span id="crowd-now">0</span> <span id="crowd-label">admitted</span> · samples ≤180.</p>
      <button data-act="locate-incident" id="locate-incident" hidden>Locate equipment</button>
    </div>`;
}

function updateLiveServices() {
  ui.services = liveServicesFor(state, { events: true });
  const r = ui.services, play = ui.play;
  if (!r || !play) return;
  $('#live-hint').hidden = !!(r.food || r.sanitation);
  if (win.kind === 'food-receipt' && r.food) el.winBody.innerHTML = foodDetails(r.food);
  if (win.kind === 'sanitation-receipt' && r.sanitation) el.winBody.innerHTML = sanitationDetails(r.sanitation, r.minute);
  play.p = r.minute / playMinutes(play);
  $('#clock').textContent = playClock(play, r.minute);
  $('#show-status').textContent = r.departure?.active ? `${play.paused ? 'Paused' : 'Running'} · ${r.inside} inside · ${r.departed} departed` : `${play.paused ? 'Paused' : 'Running'} · ${r.admitted} admitted · ${r.abandoned} left the queue`;
  const row = (name, v) => `<div><dt>${name}</dt><dd>${v}</dd></div>`;
  const queue = q => `${q.waiting} queued · oldest ${q.oldestWait}m`;
  const wait = q => q.estimatedMinutes === null ? 'unavailable' : q.estimatedMinutes + 'm';
  $('#live-queues').innerHTML = (r.lines
    ? r.lines.flatMap((l) => ['gate', 'bar'].map((station) => row(postName(r, l.id, station), `${l[station].waiting} queued · ${l[station].rate}/m · wait ${wait(l[station])}`))).join('')
    : row('Admission', queue(r.gate)) + row('Bar', queue(r.bar)) + row('Rate per minute', `Gate ${r.gate.rate} · Bar ${r.bar.rate}`) + row('Wait estimate', `Gate ${wait(r.gate)} · Bar ${wait(r.bar)}`)) + row('Bar requests', `${r.barServed} served · ${r.barLost} lost`);
  $('#live-heading').textContent = r.departure?.active ? 'Normal departure' : 'Service pressure';
  $('#live-hint').textContent = r.departure?.active ? 'Service is closed. Guests leave through connected exits; receipts are unchanged.' : 'Wait estimates use current staffing; new arrivals can change them.';
  if (r.departure?.active) $('#live-queues').innerHTML = row('Still inside', r.inside) + row('Departed', r.departed) + row('Usable exits', r.departure.exits) + row('Per minute', r.departure.rate) + row('Time remaining', r.departure.blocked ? 'Route blocked' : `${r.departure.duration - r.departure.minute}m`);
  $('#live-money').textContent = liveTicketsAtGate(state) ? `Held ticket receipts ${money(r.ticketCash)} (refunds ${money(r.refunds)}) · Bar ${money(r.barCash)}. Paid to the career at settlement.`
    : `Bar ${money(r.barCash)}, paid at settlement. Tickets settle on this room's own sale rules.`;
  if (r.workers?.length > 1) updateCrewControls(r);
  else {
    $('#live-worker').textContent = r.departure?.active ? 'Service staff are finished. Connected exits set the departure rate.' : r.worker.destination ? `Travelling to ${r.worker.destination === 'gate' ? 'admission' : 'the bar'} · ${r.worker.arrivesAt - r.minute}m left. No service in transit.` : `${!r.workers && liveServiceRule(state.venue.id).crew > 1 ? `Bar crew of ${liveServiceRule(state.venue.id).crew}` : 'Worker'} at ${r.worker.station === 'gate' ? 'admission' : 'the bar'} · transfer takes ${D.LIVE_SERVICES.travelMinutes}m.`;
    for (const b of el.panel.querySelectorAll('[data-act="live-worker"]')) b.disabled = r.serviceClosed || !!r.worker.destination || b.dataset.station === r.worker.station;
  }
  for (const b of el.panel.querySelectorAll('[data-act="live-worker"], #live-crew')) b.parentElement.hidden = !!r.serviceClosed;
  if (r.departure?.active) $('#locate-incident').hidden = true;
  const waiting = !state.show.responseId && r.minute >= liveIncidentMinute(state);
  $('#live-play').textContent = play.paused ? 'Play' : 'Pause';
  $('[data-act="live-next"]').textContent = r.departure?.active ? 'Finish departure' : state.show.responseId ? 'Close show' : 'Next event';
  for (const b of el.panel.querySelectorAll('[data-act="live-play"], [data-act="live-step"], [data-act="live-next"]')) b.disabled = waiting;
  $('#live-speed').value = String(play.speed);
  $('#crowd-now').textContent = r.inside ?? r.admitted;
  $('#crowd-label').textContent = r.departure ? 'inside' : 'admitted';
  if (state.show.serviceRecovered) say('Recovered an invalid service timeline. Paid costs and career cash were retained.', 'error');
  if (waiting && $('#incident-box').hidden) { play.paused = false; reachIncident(); }
}

function stepLive(minute) {
  const play = ui.play;
  if (!play?.live || state.phase !== 'show') return;
  act({ type: 'advanceLive', minute: Math.min(liveEndMinute(state), minute) }, { quiet: true });
  if (state.phase === 'show' && !state.show.responseId && ui.services.minute >= liveIncidentMinute(state)) {
    play.paused = true;
    $('#live-play').textContent = 'Play';
  }
}

// The feed keeps its last four lines on screen.
const FEED_LINES = 4;

function feedLine(text) {
  const feed = $('#feed');
  if (!feed) return;
  const li = document.createElement('li');
  li.textContent = text;
  feed.appendChild(li);
  while (feed.children.length > FEED_LINES) feed.firstElementChild.remove();
}

function clock(p) {
  const minutes = 19 * 60 + Math.round(p * 240);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
// The playback clock text: a festival lineup day counts from 12:00 gates, a night from 19:00 doors.
const playMinutes = (play = ui.play) => play?.timeline?.minutes ?? NIGHT;
const playClock = (play = ui.play, minute = play.p * playMinutes(play)) => clockLabel(minute, play?.timeline?.base ?? 19 * 60);

// B1: the show's timeline. A version 2 lineup plays the whole Split Acre day (festivalDayTimeline);
// every other show plays the 19:00 to 23:00 night. Night facts (set time, incident) are shared.
function playTimeline(incidentNightMinute, incidentLabel = null) {
  const lineup = festivalLineupFor(state), setTime = setTimeFor(state);
  if (lineup) return festivalDayTimeline({ sets: lineupSets(lineup), setTime, incidentMinute: incidentNightMinute, incidentLabel });
  return showTimeline({ actName: artistFor(state.booking.artistId).name, setTime, incidentMinute: incidentNightMinute, incidentLabel });
}

function startPlayback() {
  stopPlayback();
  if (state.show.services) {
    const { closeAt, offset, base } = liveClockFor(state);
    ui.liveWorker = null;
    ui.play = { live: true, paused: true, timeline: { minutes: closeAt, offset, base }, p: state.show.services.minute / closeAt,
      at: liveIncidentMinute(state) / closeAt, speed: 1, last: performance.now() };
    updateLiveServices();
    return;
  }
  // Each night of a run rolls from its own seed, as incidentFor does (R-11a).
  const night = state.show && state.show.night > 1 ? state.show.night : 1;
  const roll = rollShow(night > 1 ? ((state.seed ^ night) >>> 0) : state.seed, state.booking.artistId);
  const preview = showPreview(state);
  // The incident shown is the room's (incidentFor), so time it by that incident's window.
  const at = state.show ? incidentAtFor(state.show.incidentId, roll.timing) : roll.incidentAt;
  const timeline = playTimeline(at * NIGHT, D.INCIDENTS[state.show?.incidentId]?.label);
  ui.play = { clock: newShowClock(0, performance.now(), timeline.minutes), timeline, at, atMinute: (timeline.offset || 0) + at * NIGHT, endMinute: timeline.end, minute: 0, shown: -1,
    p: 0, beats: 0, preview: preview.attendance, outlook: preview.satisfaction, after: null, userPaused: false };
  const strip = $('#show-strip'); if (strip) strip.outerHTML = showStrip(timeline);
  updateShowClock();
  $('#show-status').textContent = `Crowd outlook ${preview.satisfaction}/100 · before incidents`;
  feedLine(timeline.base !== undefined ? `Gates open at ${dayClock(timeline.base)}. ${preview.presale} people already hold tickets.` : `Doors open. ${preview.presale} people already hold tickets.`);
  if (state.show && state.show.pilotCrew === null) { reachDoorsChoice(); return; }
  if (state.show && (state.show.pilotCrew === 'bar' || state.show.pilotCrew === 'gate')) {
    const r = preview.doorRush;
    const rush = $('#rush-now');
    if (rush && r) { rush.hidden = false; rush.textContent = `Projected rush: ${r.waiting} queued · ${r.lostWalkups} leave · Bar cap: ${r.barCapacity}`; }
  }
  if (reduceMotion) {
    setShowMinute(ui.play, ui.play.atMinute);
    reachIncident();
    return;
  }
  syncShowClock();
  loop();
}

function newShowClock(minute, now = performance.now(), minutes = NIGHT) {
  return createShowClock({ minutes, secondsPerMinute: D.SHOW_CLOCK.secondsPerMinute, speed: showSpeed(), now, minute, paused: true });
}

// The clock's reading now, held at the decision or curfew (frames may lag behind it).
function liveShowMinute(play) {
  const minute = clockAt(play.clock, performance.now()).minute;
  if (state.phase === 'show' && !play.paused) return Math.min(play.atMinute, minute);
  if (windingDown(play)) return Math.min(play.endMinute, minute);
  return play.minute;
}

// The wind-down after the incident answer is still running (the settlement is held or not).
const windingDown = (play = ui.play) => !!(play && !play.live && play.after && !play.after.done);

// The clock runs unless a decision is open (play.paused), the player paused it, or the night is over.
function syncShowClock(now = performance.now()) {
  const play = ui.play;
  if (!play || play.live || !play.clock) return;
  const run = !play.userPaused && ((state.phase === 'show' && !play.paused) || windingDown(play));
  play.clock = run ? resumeClock(play.clock, now) : pauseClock(play.clock, now);
  updateShowClock();
}

// Move the presentation to a minute: share, feed beats, clock text (only when the minute changes).
function setShowMinute(play, minute) {
  play.minute = minute;
  play.p = minute / playMinutes(play);
  const beats = play.timeline.beats;
  while (play.beats < beats.length && minute >= beats[play.beats].minute) {
    const b = beats[play.beats];
    if (b.text && state.phase === 'show' && b.id !== 'incident' && b.id !== 'curfew') feedLine(b.text);
    play.beats += 1;
  }
  if (Math.floor(minute) !== play.shown) { play.shown = Math.floor(minute); updateShowClock(); }
}

// Clock text, playhead and control states. Runs on a new minute or a control change, not per frame.
function updateShowClock() {
  const play = ui.play;
  if (!play || play.live) return;
  const c = $('#clock'); if (c) c.textContent = playClock(play);
  const head = $('#show-playhead'); if (head) head.style.left = `${(Math.min(1, play.p) * 100).toFixed(2)}%`;
  const deciding = state.phase === 'show' && play.paused;
  const over = state.phase !== 'show' && !windingDown(play);
  const pause = $('#show-play');
  if (pause) {
    pause.textContent = play.userPaused ? 'Play' : 'Pause';
    pause.setAttribute('aria-pressed', String(!!play.userPaused));
    pause.disabled = deciding || over;
  }
  for (const b of el.panel.querySelectorAll('[data-act="show-speed"]')) b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === play.clock.speed));
  const skipCurfew = $('#skip-curfew'); if (skipCurfew) skipCurfew.disabled = over;
  const wind = $('#wind-down');
  if (wind && over) wind.hidden = true;
  const status = $('#show-status');
  if (status && state.phase === 'show' && !deciding) status.textContent = `${play.userPaused ? 'Paused' : `Running ${play.clock.speed}×`} · crowd outlook ${play.outlook}/100 before incidents`;
  const windStatus = $('#wind-status');
  if (windStatus && windingDown(play)) windStatus.textContent = `${play.userPaused ? 'Paused' : `Playing to curfew at ${play.clock.speed}×`} · ends ${playClock(play, play.endMinute)}`;
}

function toggleShowPause() {
  const play = ui.play;
  if (!play || play.live || (state.phase === 'show' && play.paused) || (state.phase !== 'show' && !windingDown(play))) return;
  play.userPaused = !play.userPaused;
  syncShowClock();
  say(play.userPaused ? 'Show paused.' : `Show playing at ${play.clock.speed}×.`);
  if (!ui.raf) loop();
}

function setShowSpeedTo(speed) {
  if (!D.SHOW_CLOCK.speeds.includes(speed)) return;
  updatePrefs(setShowSpeed(prefs, speed));
  const play = ui.play;
  if (play && !play.live && play.clock) play.clock = setClockSpeed(play.clock, speed, performance.now());
  updateShowClock();
  say(`Show speed ${speed}×.`);
}

function stepShowSpeed(step) {
  const speeds = D.SHOW_CLOCK.speeds, at = speeds.indexOf(ui.play?.clock?.speed ?? showSpeed());
  setShowSpeedTo(speeds[Math.min(speeds.length - 1, Math.max(0, at + step))]);
}

// After the answer: play the rest of the night at once and open the held settlement.
function skipToCurfew() {
  const play = ui.play;
  if (!windingDown(play)) return;
  play.clock = seekClock(play.clock, play.endMinute, performance.now());
  play.after.start = -Infinity; // an explicit skip needs no minimum wind-down
  if (!ui.raf) loop();
}

// Show-night clocks run on wall time; while the tab is hidden no frames run, so the hidden time
// is added back on return and the night continues where it was instead of jumping ahead.
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = performance.now(); return; }
  if (hiddenAt === null) return;
  const away = performance.now() - hiddenAt;
  hiddenAt = null;
  const play = ui.play;
  if (!play || !(away > 0)) return;
  if (play.live) { if (Number.isFinite(play.last)) play.last += away; }
  else if (play.clock) play.clock = shiftClock(play.clock, away);
  if (play.after && !play.after.done && Number.isFinite(play.after.start)) play.after.start += away;
});

function stopPlayback() {
  if (ui.raf) cancelAnimationFrame(ui.raf);
  ui.raf = 0;
}

// Leaving show night (signing the sheet mid wind-down, for one) finishes the
// crowd transition, so the board rests on the signed attendance.
function endPlayback() {
  stopPlayback();
  ui.holdSettlement = false;
  if (ui.play && ui.play.after) {
    ui.play.after.done = true;
    ui.play.p = ui.play.endMinute / playMinutes(ui.play);
    ui.play.minute = ui.play.endMinute;
  }
}

function loop() {
  if (openingActive) { ui.raf = 0; return; }
  ui.raf = requestAnimationFrame(() => {
    const play = ui.play;
    if (!play) return;
    if (play.live) {
      if (state.phase === 'show' && !play.paused) {
        const now = performance.now(), minutes = Math.floor((now - play.last) * play.speed / 1000);
        if (minutes > 0) { play.last += minutes * 1000 / play.speed; stepLive(ui.services.minute + minutes); }
      }
      draw();
      if (state.phase === 'show' && !play.paused) loop();
      return;
    }
    const now = performance.now(), minute = clockAt(play.clock, now).minute;
    if (state.phase === 'show' && !play.paused) {
      setShowMinute(play, Math.min(play.atMinute, minute));
      if (minute >= play.atMinute) reachIncident();
    }
    if (windingDown(play)) {
      const span = play.endMinute - play.atMinute, at = Math.min(play.endMinute, minute);
      setShowMinute(play, at);
      play.after.progress = span > 0 ? Math.min(1, (at - play.atMinute) / span) : 1;
      if (at >= play.endMinute && now - play.after.start >= D.SHOW_CLOCK.minWindDownSeconds * 1000) {
        play.after.done = true;
        play.after.progress = 1;
        updateShowClock();
      }
    }
    draw();
    if (state.phase === 'show' || (play.after && !play.after.done)) loop();
    else {
      ui.raf = 0;
      releaseSettlement();
    }
  });
}

function reachDoorsChoice() {
  const play = ui.play;
  play.paused = true;
  $('#show-status').textContent = 'Paused · choose the doors crew';
  setSheetSize('peek');
  const v = evaluateVenue(state.venue);
  const preview = showPreview(state);
  const keep = doorRushPilot(v, preview.attendance, preview.presale, 'bar');
  const move = doorRushPilot(v, preview.attendance, preview.presale, 'gate');
  const box = $('#incident-box');
  box.innerHTML = `
    <div class="incident" role="group" aria-labelledby="incident-title">
      <h3 id="incident-title">Doors rush: where should one bar worker go?</h3>
      <p>Projected rush, before an incident: ticket holders wait, while some walk-ups leave a long line.</p>
      <button type="button" class="choice" data-act="choose-crew" data-choice="bar">
        <span class="choice-head"><strong>Keep bar service</strong><span class="cost">free</span></span>
        <span class="choice-effect">${keep.waiting} waiting; ${keep.lostWalkups} walk-ups leave · bar serves up to ${keep.barCapacity}</span>
      </button>
      <button type="button" class="choice" data-act="choose-crew" data-choice="gate">
        <span class="choice-head"><strong>Help at admission</strong><span class="cost">free</span></span>
        <span class="choice-effect">${move.waiting} waiting; ${move.lostWalkups} walk-ups leave · bar serves up to ${move.barCapacity}</span>
      </button>
    </div>`;
  box.hidden = false;
  syncTabs(el.panel, 'show', 'Problem');
  const skip = $('#skip-btn'); if (skip) skip.hidden = true;
  box.querySelector('[data-act="choose-crew"]').focus();
  draw();
}

function chooseDoorCrew(choice) {
  const play = ui.play;
  if (!play || !act({ type: 'chooseDoorCrew', choice })) return;
  const r = showPreview(state).doorRush;
  play.preview = showPreview(state).attendance;
  play.outlook = showPreview(state).satisfaction;
  feedLine(`Projected doors rush: ${r.waiting} in line after ${D.LOT_PILOT_RUSH_MINUTES} minutes; ${r.lostWalkups} walk-ups may leave. Bar can serve ${r.barCapacity}.`);
  const box = $('#incident-box'); if (box) box.hidden = true;
  const rush = $('#rush-now');
  if (rush) { rush.hidden = false; rush.textContent = `Projected rush: ${r.waiting} queued · ${r.lostWalkups} leave · Bar cap: ${r.barCapacity}`; }
  syncTabs(el.panel, 'show', 'Night');
  play.paused = false;
  const skip = $('#skip-btn'); if (skip) { skip.hidden = false; skip.focus(); }
  if (reduceMotion) { setShowMinute(play, play.atMinute); reachIncident(); }
  else { syncShowClock(); if (!ui.raf) loop(); }
}

function reachIncident() {
  const play = ui.play;
  if (play.paused) return;
  play.paused = true;
  if (!play.live && play.clock) { play.clock = seekClock(play.clock, play.atMinute, performance.now()); syncShowClock(); }
  $('#show-status').textContent = 'Paused · incident response needed';
  setSheetSize('peek');
  const c = $('#clock'); if (c) c.textContent = playClock(play);
  const id = state.show.incidentId;
  const incident = D.INCIDENTS[id];
  feedLine(`${playClock(play)}: ${incident.label}.`);
  const effect = (r) => {
    const bits = [];
    const time = id === 'curfew' ? setTimeFor(state, r.id) : null;
    if (time) bits.push(`Ends ${clock(time.end / 240)}`);
    else if (r.walkupMult !== undefined) bits.push(`walk-ups ${Math.round(r.walkupMult * 100)}%`);
    if (r.flowMult !== undefined) bits.push(`entry flow ${Math.round(r.flowMult * 100)}%`);
    bits.unshift(RESPONSE_TEXT[id]?.[r.id] || 'Respond to the incident.');
    if (id === 'pa-dropout' && r.id === 'backup-amp' && researchEffectsFor(state).patchScore) bits.push('Patch standards: 95% response');
    return bits.join(' · ');
  };
  const box = $('#incident-box');
  const lastResponse = incidentSuggestion(state, prefs);
  box.innerHTML = `
    <div class="incident" role="group" aria-labelledby="incident-title">
      <h3 id="incident-title">${esc(incident.label)}</h3>
      <p>${esc(INCIDENT_TEXT[id] || incident.label)}</p>
      ${incident.responses.map((r) => `
        <button type="button" class="choice${r.id === lastResponse ? ' suggested' : ''}" data-act="respond" data-response="${r.id}" ${r.cost > state.cash ? 'disabled' : ''}>
          <span class="choice-head"><strong>${esc(r.label)}</strong>${r.id === lastResponse ? ` <span class="hint-badge">${SUGGEST_TEXT.lastResponse}</span>` : ''} <span class="cost">${r.cost ? money(r.cost) : 'free'}${r.cost > state.cash ? ' · not enough cash' : ''}</span></span>
          <span class="choice-effect">${effect(r)}</span>
        </button>`).join('')}
    </div>`;
  // Rain affects the whole venue; the other incidents have a specific piece of equipment.
  const affected = incidentObject();
  const locate = $('#locate-incident');
  locate.hidden = !affected;
  locate.textContent = id === 'pa-dropout' ? 'Locate PA' : id === 'gate-jam' ? 'Locate gate' : 'Locate stage';
  box.hidden = false;
  syncTabs(el.panel, 'show', 'Problem');
  const skip = $('#skip-btn'); if (skip) skip.hidden = true;
  const first = el.panel.querySelector('[data-act="respond"]:not([disabled])');
  if (first && win.kind !== 'advisory') first.focus();
  if (win.kind === 'advisory') refreshAdvisory();
  draw();
}

// Skip to next decision: jump the clock to the incident (A1 has one decision per night).
function skipToIncident() {
  if (!ui.play || ui.play.paused || ui.play.live || state.phase !== 'show') return;
  setShowMinute(ui.play, ui.play.atMinute);
  reachIncident();
}

function incidentObject() {
  const id = state.show?.incidentId;
  const types = id === 'pa-dropout' ? ['pa-s', 'pa-m'] : id === 'gate-jam' ? ['gate'] : id === 'curfew' ? ['stage'] : [];
  return state.venue.objects.find((o) => types.includes(o.type))
    || (id === 'pa-dropout' && venueSpec(state.venue).housePa ? state.venue.objects.find((o) => o.type === 'stage') : null);
}

function locateIncident() {
  const object = incidentObject();
  if (!object || state.phase !== 'show' || !ui.play?.paused) return;
  const t = D.OBJECT_TYPES[object.type];
  board.centerOn(object.x + t.w / 2, object.y + t.h / 2);
  updateZoomButtons();
  el.boardStatus.textContent = `${label(object.type)} at ${object.x}, ${object.y}. Incident response still required.`;
}

function respond(responseId) {
  const play = ui.play;
  const incidentId = state.show?.incidentId;
  // The wind-down plays before the settlement window opens; mount() checks this flag.
  ui.holdSettlement = !!play && !play.live && !reduceMotion;
  if (!act({ type: 'respond', responseId })) { ui.holdSettlement = false; return; }
  if (state.phase !== 'settle') ui.holdSettlement = false;
  updatePrefs(rememberIncident(prefs, incidentId, responseId));
  stopPlayback();
  if (play?.live) {
    play.paused = true;
    const box = $('#incident-box'); if (box) box.hidden = true;
    if (state.phase === 'show') { syncTabs(el.panel, 'show', 'Controls'); updateLiveServices(); $('#live-play').focus(); }
    return;
  }
  if (play) {
    // The answer can end the set early (curfew): re-lay the night from the engine's set time.
    play.timeline = playTimeline(play.atMinute - (play.timeline.offset || 0));
    play.endMinute = Math.max(play.atMinute, play.timeline.end);
    const strip = $('#show-strip'); if (strip) strip.outerHTML = showStrip(play.timeline);
  }
  if (play && !reduceMotion) {
    play.after = { start: performance.now(), done: false, progress: 0 };
    play.userPaused = false;
    syncShowClock();
    if (!ui.raf) loop();
  } else if (play) {
    setShowMinute(play, play.endMinute);
  }
  focusHeading();
}

// ---------------------------------------------------------------------------
// Settle and done

function settlementRevenue(r) {
  return r.ticketGross + r.bar + (r.foodIncome || 0) + (r.sponsor || 0) + (r.broadcast || 0)
    + (r.second ? r.second.cash : 0) + (r.zones?.incomeTotal || 0) - (r.ticketing?.fee || 0);
}

// Use measured service when available and installed capacity for aggregate scoring.
function amenityGap(r, v) {
  const { attendance } = r, observed = observedAmenityLines(r);
  const supply = amenitySupply(v), count = (n) => n.toLocaleString('en-US');
  const line = (name, capacity, unit) => {
    if (capacity >= attendance) return `${name} capacity covers all ${count(attendance)} guests`;
    const n = Math.ceil((attendance - capacity) / SERVES[unit]);
    const { label, w, h } = D.OBJECT_TYPES[unit];
    const floorCapacity = Math.floor((v.openFloorTiles - n * w * h) * v.density);
    const addition = `${n} more ${lowerLabel(label)}${n === 1 ? '' : 's'}`;
    const recommendation = floorCapacity < attendance ? `${addition} needed, but would cut ticket capacity` : `add ${addition}`;
    return `${name} capacity ${count(capacity)} of ${count(attendance)} · ${recommendation}`;
  };
  const bar = observed.bar ?? line('Bar', supply.bar, toolOffered('bar-tent') ? 'bar-tent' : 'bar');
  const restroom = observed.restroom ?? line('Restroom', supply.restroom, toolOffered('restroom-block') ? 'restroom-block' : 'restroom');
  return `${bar}; ${restroom}`;
}

function settlementSummary(r, v) {
  const keys = Object.keys(WEIGHTS);
  const strongest = keys.reduce((best, key) => r.parts[key] > r.parts[best] ? key : best, keys[0]);
  const soldOut = r.attendance === v.capacity;
  const profitable = r.net >= 0;
  const crowdHappy = r.satisfaction >= D.PASS_SATISFACTION;
  const verdict = profitable && crowdHappy ? soldOut ? 'Profitable sellout' : 'Successful show'
    : !profitable ? 'Show finished at a loss' : 'Crowd result needs work';
  const line = profitable && crowdHappy
    ? `A ${soldOut ? 'sold-out' : 'profitable'} show. ${PART_LABELS[strongest]} led the night; ${PART_LABELS[r.weakest].toLowerCase()} is the clearest next improvement.`
    : !profitable
      ? `${r.attendance} guests attended, but the night did not cover every show cost and artist payment.`
      : `The show finished in the black, but crowd satisfaction held the result back.`;
  const priorityDetail = r.weakest === 'amenities'
    ? amenityGap(r, v)
    : r.weakest === 'flow' && r.doorRush
      ? `${r.doorRush.rushAdmitted}/${r.doorRush.rushArrivals} admitted during the rush · ${r.doorRush.lostWalkups} left`
      : `${Math.round(r.parts[r.weakest] * 100)}% in this category`;
  let priorityTip = TIPS[r.weakest];
  if (r.weakest === 'amenities') {
    if (r.services) priorityTip = 'Review queues, staffing and usable facilities where service fell short.';
    else if (r.doorRush?.choice === 'gate') priorityTip = 'Review the trade-off between staffing the bar and helping admission during the rush.';
  }
  return { strongest, verdict, line, priorityTip, priorityDetail };
}

// Settlement is a calm summary first and an exact accounting document second. All values
// still come from settlementFor; this layer only groups and explains them.
function sheetParts(r, { signed: done }) {
  const v = evaluateVenue(state.venue);
  const deal = state.booking.deal;
  const response = findResponse(state.show.incidentId, state.show.responseId);
  const incident = D.INCIDENTS[state.show.incidentId];
  const cashAfter = done ? (state.history.at(-1)?.cashAfter ?? state.cash) : state.cash + settlementPayout(r, deal);
  const cashBefore = cashAfter - r.net + (done && state.show?.cancelled ? heldRunFor(state).penalty : 0);
  const cost = (n) => `<td class="num neg">${money(-n)}</td>`;
  const rows = [
    ['Lot lease and permit', 'Site', r.costs.lot + r.costs.permit],
    ['Fence kit', 'Site', r.costs.fence],
    ...(r.costs.vipDeck ? [['VIP deck', 'Touring', r.costs.vipDeck]] : []),
    ...(r.costs.busCompound ? [['Bus compound', 'Touring', r.costs.busCompound]] : []),
    ...(r.costs.zones ? [['Site zones', 'Site', r.costs.zones]] : []),
    r.equipment ? ['Owned PA operation', 'Audio', r.costs.equipmentOperation] : [`PA rental (${v.paTier === 'M' ? 'medium' : 'small'})`, 'Audio', r.costs.pa],
    ['Light tower', 'Lighting', r.costs.lights],
    ...(r.costs.delays ? [[`Delays + operators (${v.delays})`, 'Main stage', r.costs.delays]] : []),
    [`Bars (${v.bars}${v.barTents ? ` + ${v.barTents} tent${v.barTents === 1 ? '' : 's'}` : ''})`, 'Hospitality', r.costs.bars],
    r.facilities ? ['Facilities', 'Sanitation', r.costs.restrooms + r.costs.facilities] : [`Restrooms (${v.restrooms}${v.restroomBlocks ? ` + ${v.restroomBlocks} block${v.restroomBlocks === 1 ? '' : 's'}` : ''})`, 'Site', r.costs.restrooms],
    [`Crew (${v.staff} staff)`, 'Labour', r.costs.staff],
    ...(r.stageAccounts ? [['Main production crew (2)', 'Main stage', r.costs.mainCrew], ['Side PA, lights and crew', 'Side stage', r.costs.secondProduction]] : []),
    ['Ads', 'Promotion', r.costs.ads],
    [`Incident: ${response.label}`, incident.label, r.costs.incident],
  ];
  const pool = r.stageAccounts ? r.stageAccounts.main.artistBasis : r.ticketGross - r.costs.total;
  const split = deal === 'door'
    ? `<p>${r.stageAccounts ? `Main stage eligible ticket balance: <strong>${money(pool)}</strong>` : `Net ticket pool: ${money(r.ticketGross)} ticket gross − ${money(r.costs.total)} show costs = <strong>${money(Math.max(0, pool))}</strong>${pool < 0 ? ' (nothing to split)' : ''}`}</p>
       <p>Artist share: ${Math.round(D.DOOR_SPLIT * 100)}% of the pool = <strong>${money(r.artistPay)}</strong></p>`
    : `<p>Flat guarantee: <strong>${money(r.artistPay)}</strong>, paid before doors.</p>`;
  const parts = Object.keys(WEIGHTS).map((k) => {
    const pct = Math.round(r.parts[k] * 100);
    return `<div class="sat-row"><span>${PART_LABELS[k]}</span><span class="bar" aria-hidden="true"><span style="width:${pct}%"></span></span><span class="num">${pct}%</span></div>`;
  }).join('');
  const pass = r.result === 'pass';
  const summary = settlementSummary(r, v);
  const showNumber = String(completedShows(state) + (done ? 0 : 1)).padStart(3, '0');
  const ended = r.setTime ? clock(r.setTime.end / D.SET_SCHEDULE.close) : clock(1);
  const context = `<p class="settlement-context">Show ${showNumber} · ${r.setTime ? `<button class="receipt-link" data-act="set-time">${ended} set ended</button>` : `${ended} curfew`} · ${deal === 'door' ? `Door ${Math.round(D.DOOR_SPLIT * 100)}%` : deal === 'sponsor' ? 'Sponsor' : 'Guarantee'}</p>`;
  const serviceReceipts = r.services ? `<p class="hint">Prepaid ${money(r.services.prepaidCash)} + walk-ups ${money(r.services.walkupCash)} − refunds ${money(r.services.refunds)} = ${money(r.ticketGross)} ticket receipts. ${r.services.cancelledWalkups} future walk-ups cancelled; ${r.services.abandoned} guests left admission.</p>` : '';
  const rushReceipt = r.doorRush ? `<p class="hint">Door rush: ${r.doorRush.waiting} queued · ${r.doorRush.lostWalkups} left · bar cap ${r.doorRush.barCapacity}. ${r.doorRush.choice === 'gate' ? 'One bar worker opened a second entry lane.' : 'The full bar crew stayed on service.'}</p>` : '';
  const revenue = `
    <div class="ledger">
      <div class="ledger-title">SECTION A · GROSS REVENUE</div>
      <table>
        <thead><tr><th scope="col">Source</th><th scope="col">Units</th><th scope="col" class="num">Total</th></tr></thead>
        <tbody>
          <tr><td>${r.stageAccounts ? '<button class="receipt-link" data-act="stages-open">Site tickets</button>' : r.seating ? '<button class="receipt-link" data-act="seating-open">Seats and lawn</button>' : 'Tickets (presale and gate)'}</td><td>${r.seated ? `${r.seated} seats × ${money(r.seatPrice)}, ${r.attendance - r.seated} lawn × ${money(r.stageAccounts?.sales.price ?? r.seating?.lawn.price ?? state.promotion.price)}` : `${r.attendance} × ${money(r.stageAccounts?.sales.price ?? r.seating?.lawn.price ?? state.promotion.price)}`}</td><td class="num pos">${money(r.ticketGross)}</td></tr>
          ${r.ticketing ? `<tr><td><button class="receipt-link" data-act="ticketing-open">Ticket collection</button></td><td>${r.ticketing.terms.plan === 'platform' ? '4% of presales' : 'Direct'}</td><td class="num neg">${money(-r.ticketing.fee)}</td></tr>` : ''}
          <tr><td>Bar</td><td>${r.services ? `${r.services.barServed} served · ${r.services.barLost} lost` : `${r.attendance} guests`}</td><td class="num pos">${money(r.bar)}</td></tr>
          ${r.sponsor ? `<tr><td>Sponsor</td><td>Site deal</td><td class="num pos">${money(r.sponsor)}</td></tr>` : ''}
          ${r.broadcast ? `<tr><td>Broadcast</td><td>${r.attendance} viewers</td><td class="num pos">${money(r.broadcast)}</td></tr>` : ''}
          ${r.zones?.income.camping ? `<tr><td>Camping</td><td>${r.zones.campCovered} campers × ${money(D.FEST_ZONES.camp.perHead)}</td><td class="num pos">${money(r.zones.income.camping)}</td></tr>` : ''}
          ${r.zones?.income.vendors ? `<tr><td>Vendors</td><td>${esc(D.FEST_ZONES.vendorPlans[r.zones.vendorPlan].label)} deal · ${r.zones.vendorServed} served</td><td class="num pos">${money(r.zones.income.vendors)}</td></tr>` : ''}
          ${r.second ? `<tr><td>${esc(r.second.name)} (second stage)</td><td>${r.second.attendance} people</td><td class="num pos">${money(r.second.cash)}</td></tr>` : ''}
          ${r.food ? `<tr><td><button class="receipt-link" data-act="food-receipt">Food</button></td><td>25% house share</td><td class="num pos">${money(r.foodIncome)}</td></tr>` : '<tr class="faint"><td>Merch</td><td>No merch tent yet</td><td class="num">$0</td></tr>'}
        </tbody>
        <tfoot><tr><td colspan="2">${r.ticketing ? 'After collection' : 'Total revenue'}</td><td class="num pos">${money(settlementRevenue(r))}</td></tr></tfoot>
      </table>
    </div>`;
  const productionCategory = category => ['Audio','Lighting','Main stage','Side stage'].includes(category);
  const costs = `
    <div class="ledger">
      <div class="ledger-title">SECTION C · PRODUCTION AND SITE COSTS</div>
      ${(r.costs.delays || r.costs.vipDeck || r.costs.busCompound) ? '<div class="actions" role="group" aria-label="Cost categories"><button data-act="cost-page" data-cost="site" aria-pressed="true">Site</button><button data-act="cost-page" data-cost="production" aria-pressed="false">Production</button>' + ((r.costs.vipDeck || r.costs.busCompound) ? '<button data-act="cost-page" data-cost="touring" aria-pressed="false">Rider</button>' : '') + '</div>' : ''}
      <table>
        <thead><tr><th scope="col">Line</th><th scope="col">Category</th><th scope="col" class="num">Total</th></tr></thead>
        <tbody>${rows.filter((row) => row[2] > 0).map((row) => `<tr${(r.costs.delays || r.costs.vipDeck || r.costs.busCompound) ? ` data-cost-group="${row[1] === 'Touring' ? 'touring' : productionCategory(row[1]) ? 'production' : 'site'}"${productionCategory(row[1]) || row[1] === 'Touring' ? ' hidden' : ''}` : ''}><td>${row[0] === 'Facilities' ? '<button class="receipt-link" data-act="sanitation-receipt">Facilities</button>' : esc(row[0])}</td><td>${esc(row[1])}</td>${cost(row[2])}</tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="2">Total show costs</td>${cost(r.costs.total)}</tr></tfoot>
      </table>
    </div>`;
  const dealPart = `
    <div class="calc">
      <div class="ledger-title" style="padding:0;background:none;border:0">SECTION B · DEAL</div>
      ${split}${r.stageAccounts ? `<p>Side artist: ${money(r.stageAccounts.second.artistPay)}, withheld at signing.</p><button data-act="stages-open">Stage accounts</button>` : ''}
    </div>`;
  const crowd = `
    <div>
      <h3>Crowd satisfaction ${r.satisfaction}/100</h3>
      <div class="meters-sat">${parts}</div>${r.seating ? `<p class="hint">Shared quality ${r.seating.sharedSatisfaction}/100. Seat value ${r.seating.scores.seats}; lawn value ${r.seating.scores.lawn}. Attendance weights the final score.</p>` : ''}${rushReceipt}${serviceReceipts}
    </div>`;
  const financialRows = `
    <dl class="settlement-bridge">
      <div><dt>Total revenue</dt><dd class="pos">${money(settlementRevenue(r))}</dd></div>
      <div><dt>Total show costs</dt><dd class="neg">${money(-r.costs.total)}</dd></div>
      <div><dt>${r.stageAccounts ? (deal === 'door' ? 'Artist payouts at signing' : 'Artist payouts (guarantee before doors)') : deal === 'door' ? 'Artist payout at signing' : 'Guarantee paid before doors'}</dt><dd class="neg">${money(-(r.artistTotal ?? r.artistPay))}</dd></div>
      <div class="settlement-bridge-total"><dt>Promoter result</dt><dd class="${r.net >= 0 ? 'pos' : 'neg'}">${money(r.net)}</dd></div>
    </dl>`;
  const summaryView = `
    <section class="settlement-summary" data-tab="Summary" data-always-tabs>
      ${context}
      <div class="settlement-verdict">
        <div><span class="meta-label">Promoter ${r.net >= 0 ? 'profit' : 'loss'}</span><strong class="settlement-profit ${r.net >= 0 ? 'pos' : 'neg'}">${money(r.net)}</strong></div>
        <div class="settlement-secondary"><span><small>Attendance</small><strong>${r.attendance} / ${v.capacity}</strong></span><span><small>Crowd satisfaction</small><strong>${r.satisfaction} / 100</strong></span></div>
        <p>${esc(summary.line)}</p>
        <span class="settlement-stamp ${pass ? 'pass' : 'retry'}">${esc(summary.verdict)}</span>
      </div>
      <div class="settlement-summary-grid">
        <section aria-labelledby="settlement-financial-heading"><h3 id="settlement-financial-heading">Financial result</h3>${financialRows}</section>
        <div class="settlement-coaching">
          <section class="settlement-note positive"><h3>What worked</h3><p>${esc(WINS[summary.strongest])}</p><small>${PART_LABELS[summary.strongest]} · ${Math.round(r.parts[summary.strongest] * 100)}%</small></section>
          <section class="settlement-note priority"><h3>Next priority: ${esc(PART_LABELS[r.weakest])}</h3><p>${esc(summary.priorityTip)}</p><small>${esc(summary.priorityDetail)}</small></section>
        </div>
      </div>
    </section>`;
  const ledgerView = `
    <section class="settlement-ledger" data-tab="Ledger" data-always-tabs>
      ${context}
      <div class="settlement-ledger-tabs" role="tablist" aria-label="Ledger pages">
        ${['Revenue', 'Costs', 'Deal', 'Crowd'].map((name, index) => `<button type="button" role="tab" id="settlement-ledger-tab-${name.toLowerCase()}" data-settlement-page="${name}" aria-controls="settlement-ledger-${name.toLowerCase()}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${name}</button>`).join('')}
      </div>
      <section id="settlement-ledger-revenue" role="tabpanel" aria-labelledby="settlement-ledger-tab-revenue" data-settlement-panel="Revenue">${revenue}</section>
      <section id="settlement-ledger-costs" role="tabpanel" aria-labelledby="settlement-ledger-tab-costs" data-settlement-panel="Costs" hidden>${costs}</section>
      <section id="settlement-ledger-deal" role="tabpanel" aria-labelledby="settlement-ledger-tab-deal" data-settlement-panel="Deal" hidden>${dealPart}</section>
      <section id="settlement-ledger-crowd" role="tabpanel" aria-labelledby="settlement-ledger-tab-crowd" data-settlement-panel="Crowd" hidden>${crowd}</section>
    </section>`;
  return {
    body: `${summaryView}${ledgerView}`,
    foot: `
      <div class="settlement-change"><span class="meta-label">Venue reputation</span><strong class="${r.repDelta >= 0 ? 'pos' : 'neg'}">${signed(r.repDelta)}</strong></div>
      <div class="settlement-change"><span class="meta-label">Band relationship</span><strong class="${r.relDelta >= 0 ? 'pos' : 'neg'}">${signed(r.relDelta)}</strong></div>
      <div class="settlement-change cash"><span class="meta-label">${done && state.history.at(-1)?.cashAfter === undefined ? 'Cash on hand' : 'Cash after signing'}</span><strong>${money(cashAfter)}</strong><small>${done && state.history.at(-1)?.cashAfter === undefined ? 'Historical cash not recorded' : `Started at ${money(cashBefore)}`}</small></div>`,
  };
}

function setTimeHtml(time) {
  const field = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  if (!time) return `<p role="status">${esc(state.curfewNotice || 'Original set rules apply.')}</p><button data-act="food-back">Back to settlement</button>`;
  return `<section data-tab="Time"><h3>Set time</h3><dl class="live-readouts">${field('Started',clock(time.start / 240))}${field('Ended',clock(time.end / 240))}${field('Played',`${time.played} minutes`)}${field('Lost',`${time.lost} minutes`)}</dl><p>Planned end 23:00.</p><p>Walk-ups use elapsed admission time.</p><p>Bar income uses the played set share.</p><p>Presales and guarantees stay paid.</p>${state.curfewNotice ? `<p role="status">${esc(state.curfewNotice)}</p>` : ''}<button data-act="food-back">Back to settlement</button></section>`;
}

// The settlement window: the sheet, with the stamp, the tip and the signature in its footer
// (docs/HUD.md decision 9). Signed, it is the read-only copy the Done screen reopens.
// The wind-down after the incident has finished: open the held settlement window.
function releaseSettlement() {
  if (!ui.holdSettlement) return;
  ui.holdSettlement = false;
  if (state.phase === 'settle' && el.win.hidden) { openSettlement($('#open-settlement')); focusHeading(); }
}

function openSettlement(opener, { signed: done = false } = {}) {
  ui.holdSettlement = false;
  const r = settlementFor(state);
  if (!r) return;
  const { body, foot } = sheetParts(r, { signed: done });
  const run = heldRunFor(state);
  const action = !done && run?.remaining ? '<button type="button" class="primary" data-act="held-run-open">Sign &amp; Continue</button>'
    : done ? (state.show?.cancelled ? '<button data-act="held-run-open">Cancellation receipt</button>' : editionFor(state) ? '<button data-act="held-run-open">Weekend receipt</button>' : '') : '<button type="button" class="primary" data-act="accept">Sign &amp; Continue</button>';
  const title = `${done ? 'Last show: ' : ''}${artistFor(state.booking.artistId).name} at ${venueSpec(state.venue).name}`;
  openWindow('settlement', title, body, opener, {
    wide: true,
    foot: `${foot}${action}`,
  });
}

// The Settle sheet is a short summary; the sheet itself opens in its own window.
function settlePanel() {
  const r = settlementFor(state);
  return `
    <p class="eyebrow">${r.setTime ? `Set ended ${clock(r.setTime.end / 240)}` : 'Curfew'} · ${esc(venueSpec(state.venue).name)}${weekendDay() ? ` · ${weekendDay()}` : ''}</p>
    <h2>Settlement</h2>
    <p id="msg" class="message" aria-live="polite"></p>
    <p class="lede">${r.attendance} people came. The promoter's net is <strong class="${r.net < 0 ? 'neg' : 'pos'}">${money(r.net)}</strong>.</p>
    ${ui.holdSettlement && ui.play && !ui.play.live ? `<div class="wind-down" id="wind-down"><p class="timecode" id="clock" aria-label="Show clock">${playClock(ui.play)}</p>${showStrip()}<p class="show-status" id="wind-status" aria-live="polite">Playing to curfew</p>${showClockControls('wind-down')}</div>` : ''}
    <div class="actions"><button type="button" class="primary" data-act="open-settlement" id="open-settlement">Open the settlement</button></div>`;
}

function careerHtml() {
  const p = careerProgress(state);
  const spec = venueSpec(state.venue);
  const row = (ok, text) => `<li class="${ok ? 'met' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${text}</li>`;
  const club = p.tier.club;
  const amp = p.tier.amphitheater;
  const fest = p.tier.festival;
  const clubName = D.VENUES.club.name;
  const ampName = D.VENUES.amphitheater.name;
  const festName = D.VENUES.festival.name;
  const block = spec.id === 'club'
    ? `${row(club.sellouts >= club.goal.sellouts, `Sell out ${clubName} (${D.VENUES.club.permit}): ${club.sellouts}`)}
       ${row(p.venueRep >= club.goal.venueRep, `Reputation ${club.goal.venueRep}: now ${p.venueRep}`)}
       ${row(p.cash >= club.goal.cash, `${money(club.goal.cash)} banked: ${money(p.cash)}`)}
       ${row(club.loyalAct >= club.goal.loyalAct, `A hall act at +${club.goal.loyalAct}: best ${signed(club.loyalAct)}`)}`
    : spec.id === 'amphitheater'
      ? `${row(amp.sellouts >= amp.goal.sellouts, `Sell out ${ampName} (${D.VENUES.amphitheater.permit}): ${amp.sellouts}`)}
         ${row(p.venueRep >= amp.goal.venueRep, `Reputation ${amp.goal.venueRep}: now ${p.venueRep}`)}
         ${row(p.cash >= amp.goal.cash, `${money(amp.goal.cash)} banked: ${money(p.cash)}`)}
         ${row(amp.loyalAct >= amp.goal.loyalAct, `A shell act at +${amp.goal.loyalAct}: best ${signed(amp.loyalAct)}`)}`
      : spec.id === 'festival'
        ? `${row(fest.attendance >= fest.goal.attendance, `A day of ${fest.goal.attendance}: best ${fest.attendance}`)}
           ${row(p.cash >= fest.goal.cash, `${money(fest.goal.cash)} banked: ${money(p.cash)}`)}
           ${row(fest.loyalAct >= fest.goal.loyalAct, `A grounds act at +${fest.goal.loyalAct}: best ${signed(fest.loyalAct)}`)}
           ${row(fest.headliners >= fest.goal.headliners, `${fest.goal.headliners} headline shows (a pass at satisfaction ${fest.goal.headlineSatisfaction}+), ending on one: ${fest.headliners} so far`)}`
        : `${row(p.met.sellouts, `Sell out the Lot (${D.PERMIT_CAP} people): ${p.sellouts} so far`)}
           ${row(p.met.venueRep, `Venue reputation ${D.LOT_GOAL.venueRep}: now ${p.venueRep}`)}
           ${row(p.met.cash, `${money(D.LOT_GOAL.cash)} in the bank: now ${money(p.cash)}`)}
           ${row(p.met.loyalAct, `An act that trusts you (relationship +${D.LOT_GOAL.loyalAct}): best is ${signed(p.loyalAct)}`)}`;
  const title = p.complete ? 'The career is complete' : p.festivalUnlocked ? `${festName} is open` : p.amphitheaterUnlocked ? `${ampName} is open` : p.clubUnlocked ? `${clubName} is open` : `Goal: unlock ${clubName}`;
  return `
    <section class="card career" aria-labelledby="career-title">
      <p class="eyebrow">Tier ${spec.tier} · ${esc(spec.name)}</p>
      <h3 id="career-title">${title}</h3>
      <ul class="goal">${block}</ul>
      <p class="hint">${p.clubUnlocked ? 'Book the next show, then pick the room on the Book screen.' : 'A guarantee builds trust. A door deal builds more when the share beats the ask.'}</p>
    </section>`;
}

function donePanel() {
  const last = state.history[state.history.length - 1];
  const r = settlementFor(state);
  const pass = last && last.result === 'pass';
  const p = careerProgress(state);
  const needsVenue = state.venue.id === 'festival' && !stageOpenersFor(state).length;
  const next = needsVenue
    ? '<button type="button" class="primary" data-act="next">Choose another venue</button>'
    : p.canAffordAShow
    ? '<button type="button" class="primary" data-act="next">Book the next show</button>'
    : `<button type="button" class="primary" disabled>Book the next show</button>`;
  const preview = p.canAffordAShow && !needsVenue ? nextShowPreview(state) : null;
  // Shares the result line, so the Done sheet gains no row (CT-DEC-12: no panel scrolls).
  const previewText = preview?.length ? `<span id="next-preview" title="${esc(preview.map((o) => `${o.name}: relationship ${signed(o.relationship)}`).join(' · '))}">${SUGGEST_TEXT.nextShow} ${preview.map((o) => `${esc(o.name)} ${money(o.ask)}`).join(' · ')}</span>` : '';
  const result = last ? `Show ${last.showId}${last.edition ? ` day ${last.night}/${last.edition}` : last.night > 1 ? ` night ${last.night}` : ''}: ${last.deal === 'door' ? 'door deal' : last.deal === 'sponsor' ? 'sponsor' : 'guarantee'} · ${last.attendance} people · net ${money(last.net)} · ${last.result === 'pass' ? 'pass' : 'retry'}` : '';
  return `
    <h2>${pass ? `A good night at ${esc(venueSpec(state.venue).name)}` : 'A rough night'}</h2>
    <p id="msg" class="message" aria-live="polite"></p>
    <p class="lede">${needsVenue ? 'No side act accepts a door deal. Return to booking and choose another venue; cash and history carry over.' : pass
      ? 'The show made money and kept the crowd happy. Cash, reputation and every relationship carry into the next show.'
      : p.canAffordAShow
        ? 'The night lost money or left the crowd unhappy. The career goes on: cash, reputation and relationships carry over.'
        : `Basic next show, no ads: ${money(p.nextShowCost)}. Cash: ${money(state.cash)}. Kept rentals can cost more. Start over to try again.`}</p>
    <div class="actions">
      <button type="button" data-act="retry">Start over</button>${next}
    </div>
    ${careerHtml()}
    ${result || previewText ? `<p class="result-line">${esc(result)}${result && previewText ? '. ' : ''}${previewText}</p>` : ''}
    <div class="row tight">
      <button type="button" data-act="last-sheet" ${r ? '' : 'disabled'}>Last settlement</button>
      <button type="button" data-act="history">Show history (${state.history.length})</button>
      <button type="button" data-act="development">Development</button>
    </div>`;
}

const DEPARTMENT_NAMES = { production: 'Production', guestServices: 'Guest services', admissions: 'Admissions', venueOperations: 'Venue operations' };
const DEVELOPMENT_BENEFITS = {
  patch: 'Backup amp response improves from 80% to 95%. Still needs a PA and the $100 response.',
  service: 'The transferable worker serves one extra bar guest per minute while at the bar. Requires the live Lot clock.',
  admission: 'Each connected gate admits one extra guest per minute. Requires the live Lot clock; capacity stays fixed.',
};

function openDevelopment(opener) {
  const r = researchFor(state), editable = ['book', 'done'].includes(state.phase);
  if (!r) {
    const allowed = editable && (state.history.length > 0 || state.mode === 'sandbox');
    openWindow('development', 'Development', `<p>Learn Patch standards, Service training and Admission lanes. One project at a time, advanced by eligible signed nights.</p>
      <p>${state.mode === 'sandbox' ? 'Sandbox enables all three projects free.' : 'Starting pays from career cash. Experience is earned from future shows; past shows are not counted.'}</p>
      <p>${allowed ? 'Enable between bookings, then choose a project. Development is optional.' : 'Settle your first show, then return here between bookings.'}</p>
      <button data-act="research-enable" ${allowed ? '' : 'disabled'}>Enable development</button>`, opener);
    return;
  }
  const frozen = researchEffectsFor(state).learned, full = r.commands.length >= RESEARCH_COMMAND_LIMIT;
  const pages = Object.entries(D.RESEARCH_PROJECTS).map(([id,rule]) => {
    const project = r.projects[id], xp = r.experience[rule.department], available = editable && !full;
    const button = (kind,label,enabled) => `<button data-act="research-command" data-command="${kind}" data-project="${id}" ${available && enabled ? '' : 'disabled'}>${label}</button>`;
    const actions = project.status === 'available' ? button('start',`Start · ${money(rule.cost)}`,!r.active && state.cash >= rule.cost)
      : project.status === 'active' ? button('pause','Pause',true) + button('cancel',`Cancel · refund ${money(researchRefundFor(r,id))}`,true)
      : project.status === 'paused' ? button('resume','Resume · free',!r.active) + button('cancel',`Cancel · refund ${money(researchRefundFor(r,id))}`,true) : '';
    return `<section data-tab="${id === 'patch' ? 'Patch' : id === 'service' ? 'Service' : 'Admission'}" data-always-tabs>
      <h3>${rule.label}</h3><p>${DEVELOPMENT_BENEFITS[id]}</p>
      <dl class="live-readouts"><div><dt>Status</dt><dd>${project.status}</dd></div><div><dt>${DEPARTMENT_NAMES[rule.department]} experience</dt><dd>${xp} / ${rule.experience} required</dd></div>
      <div><dt>Eligible nights</dt><dd>${project.progress} / ${rule.nights}</dd></div><div><dt>Cost</dt><dd>${money(rule.cost)}</dd></div></dl>
      <p class="hint">${project.status === 'researched' ? frozen.includes(id) ? 'Included in this booking. Equipment and live-service requirements still apply.' : 'Learned. Included when you book your next show.' : `Progress requires a signed night with ${id === 'patch' ? 'an audience and PA' : id === 'service' ? 'actual live bar service' : 'actual live admission'}. Experience is cumulative, never spent.`}</p>
      <div class="actions">${actions}</div>${project.status === 'available' && state.cash < rule.cost ? '<p>Not enough career cash.</p>' : ''}</section>`;
  }).join('');
  const night = researchNightFor(state), recorded = night && r.settledNights.includes(night.id);
  const receipt = night ? `<p class="hint">${recorded ? 'Recorded for this night' : 'On signing this night'}: ${Object.entries(night.departments).filter(([,yes])=>yes).map(([id])=>DEPARTMENT_NAMES[id]+' +1').join(', ') || 'no eligible experience'}.</p>` : '';
  const ledger = `<section data-tab="Ledger" data-always-tabs><h3>Development ledger</h3><dl class="live-readouts">
    <div><dt>Paid for research</dt><dd>${money(r.spent)}</dd></div><div><dt>Cancellation refunds</dt><dd>${money(r.refunded)}</dd></div><div><dt>Net development cost</dt><dd>${money(r.spent-r.refunded)}</dd></div>
    ${Object.entries(r.experience).map(([id,xp])=>`<div><dt>${DEPARTMENT_NAMES[id]} experience</dt><dd>${xp}</dd></div>`).join('')}</dl>
    <p class="hint">Separate from show costs and artist deductions. Loading never pays or refunds again. Cancelling refunds only unfinished eligible nights.</p>${receipt}</section>`;
  openWindow('development', 'Development', `<p class="development-summary">Cash ${money(state.cash)} · Active: ${r.active ? D.RESEARCH_PROJECTS[r.active].label : 'none'}</p>
    ${state.researchNotice ? `<p role="status">${esc(state.researchNotice)}</p>` : ''}${full ? '<p>History is full. Shows can still settle; new development is unavailable.</p>' : ''}
    ${!editable ? '<p class="hint">Booked knowledge is fixed. Change projects between bookings.</p>' : ''}${pages}${ledger}`, opener);
}

function openStages(opener) {
  const terms = stagePlanFor(state), editable = state.phase === 'book' && state.venue.id === 'festival';
  const policy = festivalPolicyFor(state);
  const eligible = stageOpenersFor(state), selected = eligible.includes(state.booking.secondId) ? state.booking.secondId : eligible[0];
  const result = settlementFor(state), receipt = result?.stageAccounts, quote = terms && state.phase === 'promote' ? stageForecastFor(state) : null;
  const field = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const bill = `<section data-tab="Bill" data-always-tabs><h3>The Festival bill</h3>${editable ? eligible.length ? `
    <div class="stage-choice"><label for="stage-side-select">Side stage act</label><select id="stage-side-select">${eligible.map(id => `<option value="${id}" ${selected === id ? 'selected' : ''}>${esc(artistFor(id).name)}</option>`).join('')}</select></div>
    <button data-act="stage-select">Use this act</button><p>Selection is free. Book the main act next.</p><p>The side act gets 70% of its eligible ticket balance.</p>`
    : '<p>No side act accepts a door deal.</p><p>Choose another venue to rebuild relationships.</p>'
    : terms ? `<p>Main: ${esc(artistFor(state.booking.artistId).name)}</p><p>Side: ${esc(artistFor(state.booking.secondId).name)}</p><p>Both acts are fixed for this booking.</p>` : '<p>Original stage rules apply to this saved show.</p>'}
    ${editable ? `<p>Earlier-tier headliners need relationship +${D.FEST_HEADLINE_RELATIONSHIP}.</p>` : policy?.sponsorPrice !== undefined ? `<p>Sponsor tickets stay at ${money(policy.sponsorPrice)}.</p>` : ''}
    ${state.stagesNotice ? `<p role="status">${esc(state.stagesNotice)}</p>` : ''}</section>`;
  const stages = [['main','Main',state.booking.artistId],['second','Side',state.booking.secondId]].map(([id, label, artistId]) => {
    const a = receipt?.[id], range = quote?.[id];
    const content = a ? `<p>${esc(artistFor(artistId).name)}</p><dl class="live-readouts">
      ${field('Audience',`${a.attendance} / ${a.capacity}`)}${field('Ticket allocation',money(a.ticketGross))}${field('Own production',money(a.production.total))}${a.production.delays ? field('Included delay deployment',money(a.production.delays)) : ''}
      ${field('Allocated site cost',money(a.allocatedSiteCost))}${field('Artist ticket basis',money(a.artistBasis))}${field('Artist payment',money(a.artistPay))}${field('Stage balance',money(a.net))}</dl>
      <p>Artist relationship ${signed(id === 'main' ? result.relDelta : result.secondRelDelta)} on signing.</p>`
      : range ? `<p>${esc(artistFor(artistId).name)}</p><dl class="live-readouts">${field('Likely audience',`${range.low} to ${range.high}`)}</dl><p>Published draw ranges only.</p><p>Actual stage receipts follow the show.</p>`
      : '<p>Forecasts open in Promote.</p><p>Actual receipts follow the show.</p>';
    return `<section data-tab="${label}" data-always-tabs><h3>${label} stage</h3>${content}</section>`;
  }).join('');
  const cashAfter = receipt ? state.phase === 'done' ? state.history.at(-1)?.cashAfter ?? state.cash : state.cash + settlementPayout(result, state.booking.deal) : null;
  const site = receipt ? `<dl class="live-readouts">
    ${field('One site audience',receipt.sales.attendance)}${field('Ticket income',money(receipt.sales.ticketGross))}${field('Bar income',money(receipt.bar))}
    ${field('Sponsor income',money(receipt.sponsor))}${field('Broadcast income',money(receipt.broadcast))}${field('Both artist payments',money(receipt.artistPay))}
    ${field('Production and site costs',money(receipt.costs))}${field('Site net',money(receipt.net))}</dl>`
    : quote ? `<dl class="live-readouts">${field('Site capacity',quote.capacity)}${field('Likely attendance',`${quote.attendance.low} to ${quote.attendance.high}`)}${field('Opening cost',money(upfrontFor(state)))}</dl><p>Bar and broadcast are paid once per site.</p>` : '<p>Site forecasts open in Promote.</p><p>Cash receipts follow the show.</p>';
  openWindow('stages','Stage accounts',`<p class="development-summary">Two stages · one paid audience</p>${bill}${stages}${roomProfileHtml()}
    <section data-tab="Site" data-always-tabs><h3>Whole site</h3>${site}</section>
    <section data-tab="Cash" data-always-tabs><h3>Cash movements</h3>${receipt ? `<dl class="live-readouts">${field('Cash before the day',money(cashAfter-receipt.net))}${field('Opening outflow',money(receipt.upfront))}
      ${field('Response paid',money(receipt.siteCosts.incident))}${field('Signing income',money(settlementPayout(result,state.booking.deal)))}${field('Cash after signing',money(cashAfter))}</dl><p>Response costs were already paid.</p>` : '<p>Cash receipts follow the show.</p>'}${receipt ? '<button data-act="food-back">Back to settlement</button>' : ''}</section>
    <section data-tab="Rules" data-always-tabs><h3>One ticket per guest</h3><p>The main act sets site demand.</p><p>The side act redistributes that audience.</p><p>Each stage pays its own production.</p><p>Shared site costs divide by attendance.</p><p>Empty shows divide costs by capacity.</p><p>Each door act gets 70% of its own positive balance.</p><p>Stage ranges are separate bounds.</p><p>Site quality uses the shared show model.</p></section>`,opener);
}

// B1 lineup board (CT-DEC-49): stages as rows, the day as columns (Two Point timeline pattern).
// Tap a day slot, then tap an act (or drag an act onto a slot); closers are the booked acts.
const LINEUP_STEP = 15; // minutes per board column
const lineupKey = (stage, start) => `${stage}@${start}`;
const lineupEditable = () => ['build', 'promote'].includes(state.phase) && !!festivalLineupFor(state);
function lineupPicks(lineup = festivalLineupFor(state)) {
  return lineupSets(lineup).filter((x) => !x.closer).map(({ stage, start, artistId }) => ({ stage, start, artistId }));
}
function lineupDraft(picks, { announce = null } = {}) {
  if (!lineupEditable()) return false;
  const ok = act({ type: 'draftLineup', slots: picks }, { quiet: true });
  if (ok) { if (win.kind === 'lineup') openLineup(win.opener, { keepFocus: true }); if (announce) say(announce); }
  return ok;
}
function lineupSelect(key) {
  if (!lineupEditable()) return;
  ui.lineupSlot = ui.lineupSlot === key ? null : key;
  openLineup(win.opener, { keepFocus: true });
  const slot = lineupSlots(state.venue).find((x) => lineupKey(x.stage, x.start) === ui.lineupSlot);
  if (slot) say(`${slot.stage === 'main' ? 'Main' : 'Side'} stage ${dayClock(slot.start)} selected. Choose a day act.`);
}
// Place an act in the selected slot (or the first open one); null empties the selected slot. An
// act already on the bill moves; an act in the target slot swaps into the mover's old slot.
function lineupPick(artistId, key = ui.lineupSlot) {
  if (!lineupEditable()) return;
  const open = lineupSlots(state.venue).filter((x) => !x.closer);
  let picks = lineupPicks();
  const at = (k) => picks.find((x) => lineupKey(x.stage, x.start) === k);
  const target = key || (artistId ? open.map((x) => lineupKey(x.stage, x.start)).find((k) => !at(k)) : null);
  if (!target) { say(artistId ? 'Every day slot is full. Select a slot to replace its act.' : 'Select a day slot first.'); return; }
  const [stage, start] = [target.split('@')[0], Number(target.split('@')[1])];
  const from = artistId ? picks.find((x) => x.artistId === artistId) : null, current = at(target);
  picks = picks.filter((x) => x !== from && x !== current);
  if (artistId) picks.push({ stage, start, artistId });
  if (from && current && lineupKey(from.stage, from.start) !== target) picks.push({ stage: from.stage, start: from.start, artistId: current.artistId });
  ui.lineupSlot = null;
  lineupDraft(picks, { announce: artistId ? `${actName(artistId)} booked ${stage === 'main' ? 'main' : 'side'} stage ${dayClock(start)}.` : `${stage === 'main' ? 'Main' : 'Side'} stage ${dayClock(start)} left to the house DJs.` });
}
function lineupSuggest() {
  if (!lineupEditable()) return;
  const site = evaluateVenue(state.venue);
  const budget = state.mode === 'sandbox' ? Infinity : Math.max(0, state.cash - (upfrontFor(state) - (lineupEffectsFor(state)?.fees || 0)));
  const picks = suggestLineup(state, { budget, site });
  ui.lineupSlot = null;
  lineupDraft(picks, { announce: picks.length ? `Suggested ${picks.length} day act${picks.length === 1 ? '' : 's'} with no new clashes.` : 'No day act fits the cash on hand.' });
}
function lineupHtml() {
  const lineup = festivalLineupFor(state), editable = lineupEditable();
  if (!lineup) return '<section><h3>Lineup</h3><p>This booking uses the original one-act-per-stage bill.</p><p>New Festival bookings draft a full day.</p></section>';
  const fx = lineupEffectsFor(state), sets = lineupSets(lineup), field = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const clashing = new Set(fx.clashes.flatMap((c) => [c.a, c.b])), unmet = new Set(fx.unmet);
  const gates = D.FEST_DAY.gates, cols = (D.FEST_DAY.close - gates) / LINEUP_STEP;
  const col = (minute) => Math.round((minute - gates) / LINEUP_STEP) + 1;
  const sceneLabel = (id) => D.FEST_SCENES[sceneOf(id)] || '';
  const rows = ['main', 'second'].map((stage) => {
    const slots = lineupSlots(state.venue).filter((x) => x.stage === stage);
    const cells = slots.map((slot) => {
      const key = lineupKey(slot.stage, slot.start), set = sets.find((x) => x.stage === stage && x.start === slot.start);
      const flags = [set && clashing.has(set.artistId) ? 'Clash' : '', set && unmet.has(set.artistId) ? 'Rider missing' : ''].filter(Boolean);
      const label = `${stage === 'main' ? 'Main' : 'Side'} stage ${dayClock(slot.start)} to ${dayClock(slot.end)}: ${set ? `${set.name}, ${sceneLabel(set.artistId)}${slot.closer ? ', booked closer' : ''}` : 'open, house DJs'}${flags.length ? `, ${flags.join(', ')}` : ''}`;
      return `<button type="button" class="lineup-slot${slot.closer ? ' closer' : ''}${set ? ` filled scene-${set.scene}` : ''}${flags.length ? ' warn' : ''}" style="grid-column:${col(slot.start)} / ${col(slot.end)}"
        ${slot.closer || !editable ? 'aria-disabled="true"' : `data-act="lineup-slot" data-slot="${key}" aria-pressed="${ui.lineupSlot === key}"`} aria-label="${esc(label)}" data-drop="${slot.closer ? '' : key}">
        <b>${dayClock(slot.start)}</b><span class="lineup-name">${set ? esc(set.name) : 'House DJs'}</span><small>${slot.closer ? 'Closer' : set ? esc(sceneLabel(set.artistId)) : 'Open'}${flags.length ? ` · ${flags.join(' · ')}` : ''}</small></button>`;
    }).join('');
    return `<div class="lineup-row row-${stage}" role="group" aria-label="${stage === 'main' ? 'Main' : 'Side'} stage"><span class="lineup-stage">${stage === 'main' ? 'Main' : 'Side'}</span><div class="lineup-track" style="--cols:${cols}">${cells}</div></div>`;
  }).join('');
  const axis = [720, 900, 1080, 1260].map((m) => `<span style="grid-column:${col(m)} / span 8">${dayClock(m)}</span>`).join('');
  const booked = new Map(sets.filter((x) => !x.closer).map((x) => [x.artistId, x]));
  const acts = Object.entries(D.FEST_UNDERCARD).map(([id, a]) => {
    const on = booked.get(id), rider = a.request ? (a.request === 'vip-deck' ? 'VIP deck' : 'Bus compound') : null, riderShort = a.request ? (a.request === 'vip-deck' ? 'VIP' : 'Buses') : null;
    return `<button type="button" class="lineup-act scene-${a.scene}" ${editable ? `data-act="lineup-pick" data-artist="${id}" draggable="true"` : 'aria-disabled="true"'} ${on ? 'aria-current="true"' : ''}
      aria-label="${esc(`${a.name}, ${D.FEST_SCENES[a.scene]}, fee ${money(a.fee)}, day draw ${a.draw}${rider ? `, needs ${rider}` : ''}${on ? `, booked ${on.stage === 'main' ? 'main' : 'side'} ${dayClock(on.start)}` : ''}`)}">
      <span class="lineup-name">${esc(a.name)}</span><small>${D.FEST_SCENES[a.scene]} · ${money(a.fee)} · +${a.draw}${riderShort ? ` · ${riderShort}` : ''}</small>${on ? `<small class="lineup-on">${on.stage === 'main' ? 'Main' : 'Side'} ${dayClock(on.start)}</small>` : ''}</button>`;
  }).join('');
  const selected = ui.lineupSlot ? lineupSlots(state.venue).find((x) => lineupKey(x.stage, x.start) === ui.lineupSlot) : null;
  const status = `Fees ${money(fx.fees)} · Day draw +${fx.draw} · Fit ${signed(fx.fit.points)} · ${fx.clashes.length} clash${fx.clashes.length === 1 ? '' : 'es'} · Crowd ${signed(fx.satisfaction)}`;
  const quote = state.phase === 'promote' ? stageForecastFor(state) : null;
  const clashList = fx.clashes.length ? `<ul class="lineup-issues">${fx.clashes.map((c) => `<li>${esc(actName(c.a))} and ${esc(actName(c.b))} split the ${D.FEST_SCENES[c.scene]} crowd, ${dayClock(c.start)} to ${dayClock(c.end)}.</li>`).join('')}</ul>` : '<p>No clashes: no two sets in one scene overlap.</p>';
  return `<p class="development-summary" id="lineup-status" aria-live="polite">${status}</p>
    <section data-tab="Board" data-always-tabs class="lineup-board-tab">
      <div class="lineup-board${editable ? '' : ' fixed'}">
        <div class="lineup-axis" aria-hidden="true" style="--cols:${cols}">${axis}</div>
        ${rows}
      </div>
      ${editable ? `<div class="row tight lineup-tools">
        <span class="hint">${selected ? `${selected.stage === 'main' ? 'Main' : 'Side'} ${dayClock(selected.start)} selected: tap an act` : 'Tap a slot, then an act.<span class="drag-hint"> Or drag an act onto a slot.</span>'}</span>
        <button type="button" data-act="lineup-clear" ${selected ? '' : 'disabled'}>Clear slot</button>
        <button type="button" data-act="lineup-suggest" id="lineup-suggest">Suggest</button>
        <button type="button" data-act="lineup-reset" ${fx.filled ? '' : 'disabled'}>Clear day</button></div>`
        : '<p class="hint">The lineup is fixed once the gates open.</p>'}
      <div class="lineup-acts" role="group" aria-label="Day acts">${acts}</div>
    </section>
    <section data-tab="Day" data-always-tabs><h3>The day</h3><dl class="live-readouts">
      ${field('Day acts', `${fx.filled} of ${fx.filled + fx.open} slots`)}${field('Day fees', money(fx.fees))}${field('Extra day demand', `+${fx.draw}`)}
      ${field('Scenes', fx.fit.scenes.map((x) => D.FEST_SCENES[x]).join(', ') || 'none')}${field('Genre fit', `${fx.fit.score}/100 · ${signed(fx.fit.points)}`)}
      ${field('Crowd score', signed(fx.satisfaction))}${quote ? field('Likely attendance', `${quote.attendance.low} to ${quote.attendance.high}`) + field('Opening cost', money(upfrontFor(state))) : ''}</dl>
      ${clashList}${fx.unmet.length ? `<p class="lineup-issues">Rider missing: ${fx.unmet.map((id) => esc(actName(id))).join(', ')}. Place the VIP deck and bus compound in Build.</p>` : ''}
      ${quote ? '' : '<p>Attendance forecasts open in Promote.</p>'}</section>
    <section data-tab="Rules" data-always-tabs><h3>Festival day</h3><p>Gates 12:00. Evening doors 19:00. Curfew 23:00.</p><p>Your booked acts close each stage.</p><p>Day acts take a flat fee, paid at opening.</p><p>Each adds day demand; capacity still caps tickets.</p>
      <p>Same scene, overlapping, on both stages: a clash. Both acts draw half and the crowd loses ${D.FEST_LINEUP.clashPoints}.</p>
      <p>Each new scene adds 1 (up to ${D.FEST_LINEUP.sceneBonusMax}). A matching warm-up before a closer adds 1.</p><p>Riders need the VIP deck or bus compound. Missing: half draw, −${D.FEST_LINEUP.unmetRequestPoints}.</p><p>Empty slots go to house DJs: no fee, no effect.</p></section>`;
}
function openLineup(opener, { keepFocus = false } = {}) {
  const focus = keepFocus && document.activeElement && el.win.contains(document.activeElement)
    ? (document.activeElement.dataset.slot ? `[data-slot="${CSS.escape(document.activeElement.dataset.slot)}"]` : document.activeElement.dataset.artist ? `[data-artist="${CSS.escape(document.activeElement.dataset.artist)}"]` : document.activeElement.id ? `#${CSS.escape(document.activeElement.id)}` : null) : null;
  const tab = keepFocus && win.kind === 'lineup' ? el.winBody.querySelector('.tabbar [aria-selected="true"]')?.dataset.tabName : null;
  openWindow('lineup', 'Festival lineup', lineupHtml(), opener, { wide: true });
  if (tab && tab !== 'Board') syncTabs(el.winBody, 'win:lineup', tab);
  if (focus) el.win.querySelector(focus)?.focus({ preventScroll: true });
}
// Drag an act chip onto a day slot (pointer devices); tapping does the same on touch.
document.addEventListener('dragstart', (e) => {
  const chip = e.target.closest?.('.lineup-act[data-artist]');
  if (!chip) return;
  e.dataTransfer.setData('text/plain', chip.dataset.artist);
  e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragover', (e) => { if (e.target.closest?.('.lineup-slot[data-drop]:not([data-drop=""])')) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  const slot = e.target.closest?.('.lineup-slot[data-drop]:not([data-drop=""])');
  if (!slot) return;
  e.preventDefault();
  const artistId = e.dataTransfer.getData('text/plain');
  if (D.FEST_UNDERCARD[artistId]) lineupPick(artistId, slot.dataset.drop);
});

function roomProfileHtml() {
  const profile = roomProfileFor(state.venue);
  const v = evaluateVenue(state.venue), field = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const support = festivalSupportFor(state.venue) || v.vipDecks || v.busCompounds || state.supportNotice ? `<section data-tab="Rider" data-always-tabs><h3>Touring support</h3><dl class="live-readouts">${field('VIP deck', `${v.vipDecks || 0} / 1 · ${money(v.vipDeckCost || 0)}`)}${field('Bus compound', `${v.busCompounds || 0} / 1 · ${money(v.busCompoundCost || 0)}`)}</dl><p>Both required before doors on new bookings.</p><p>Deck 4×3 · 2kW. Buses 6×3 · 6kW.</p><p>Move and rotate them in Build.</p><p>They use floor space and block views.</p><p>Shared rentals; no extra ticket income.</p>${state.supportNotice ? `<p role="status">${esc(state.supportNotice)}</p>` : ''}</section>` : '';
  if (!profile) return (v.delays ? `<section data-tab="Room" data-always-tabs><h3>Original room rules</h3><dl class="live-readouts">${field('Delay towers',v.delays)}${field('Delay deployment',money(v.delayCost))}</dl><p>Delays need the Festival room profile.</p><p>Rental and operators still cost money.</p><p>New bookings include the profile.</p></section>` : '') + support;
  return `<section data-tab="Room" data-always-tabs><h3>${state.venue.id === 'festival' ? 'Festival sound and views' : profile.houseLights ? 'House sound and lights' : 'Shell sound and slope'}</h3><dl class="live-readouts">
    ${field('System', v.housePa ? profile.label : 'Portable PA')}${field('Sound capacity', `${v.soundCapacity} people`)}
    ${field('Room capacity', `${v.capacity} people`)}${field('Clear-view tiles', v.clearTiles)}${field('Blocked-view tiles', v.blockedTiles)}</dl>
    <p>The house system is included in rent. A placed PA replaces it.</p>${profile.houseLights ? '<p>House lights are included. Pillars still block views.</p>' : '<p>Lights are still needed for full sound-and-light quality.</p>'}
    ${state.venue.id === 'festival' ? '<p>Flat ground; raised main stage. Tall objects block views.</p><p>Main rig covers half the permit. Shared site quality.</p>' : profile.houseLights ? '' : '<p>The lawn rises behind the seats. Higher ground sees over low objects; tall objects can still block views.</p>'}</section>
    ${profile.houseLights ? `<section data-tab="Lighting" data-always-tabs><h3>Included house lights</h3><dl class="live-readouts">${field('House lighting', 'Included')}${field('Extra towers', v.rentedLights)}${field('Extra rental', money(v.rentedLights ? D.LIGHTS_RENTAL : 0))}</dl><p>An optional tower costs ${money(D.LIGHTS_RENTAL)} and draws 8kW.</p><p>It adds no extra quality bonus.</p><p>The 60kW budget covers placed equipment.</p></section>` : ''}
    ${state.venue.id === 'festival' ? `<section data-tab="Delay" data-always-tabs><h3>Delay coverage</h3><dl class="live-readouts">${field('Delay towers',v.delays || 0)}${field('Extra covered tiles',v.delayTiles || 0)}${field('Delay deployment',money(v.delayCost || 0))}</dl><p>Place up to two towers in Build.</p><p>Each costs ${money(D.FESTIVAL_DELAYS.rental + D.FESTIVAL_DELAYS.operator)}, operator included.</p><p>Overlaps count once.</p><p>Extra supply stops at room capacity.</p><p>${v.delays && !v.delayActive ? 'Inactive: use the house PA and room profile.' : 'Uses the house PA and room profile.'}</p></section>` : ''}${support}`;
}

function openSeating(opener) {
  const terms = seatingPlanFor(state);
  if (!terms) { openWindow('seating', 'Room profile', roomProfileHtml() || `<p>${esc(state.roomNotice || state.seatingNotice || 'Original seat sales rules apply to this booking.')}</p>`, opener); return; }
  const quote = state.phase === 'promote' ? seatingForecastFor(state) : null, result = settlementFor(state);
  const field = (label,value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const zones = [['seats','Seats'],['lawn','Lawn']].map(([id,label]) => {
    const actual = result?.seating?.[id], low = quote?.low[id], high = quote?.high[id];
    const content = actual ? `<dl class="live-readouts">${field('Capacity',actual.capacity)}${field('Ticket price',money(actual.price))}${field('Tickets sold',actual.attendance)}${field('Ticket receipts',money(actual.gross))}${field('Value satisfaction',`${result.seating.scores[id]}/100`)}</dl><p>Shared show quality: ${result.seating.sharedSatisfaction}/100.</p><p>This zone's price can lower its value score.</p>`
      : quote ? `<dl class="live-readouts">${field('Capacity',low.capacity)}${field('Ticket price',money(low.price))}${field('Likely tickets',`${low.attendance} to ${high.attendance}`)}${field('Presale tickets',`${low.presale} to ${high.presale}`)}${field('Ticket gross before incidents',`${money(low.gross)} to ${money(high.gross)}`)}</dl><p>Public draw range only. Later incidents can reduce walk-ups.</p>`
      : '<p>Forecasts are available in Promote. Actual zone receipts appear after the night.</p>';
    return `<section data-tab="${label}" data-always-tabs><h3>${label} sales</h3>${content}</section>`;
  }).join('');
  openWindow('seating', 'Seats and lawn', `<p class="development-summary">Separate sales · one settlement</p>${zones}${roomProfileHtml()}
    <section data-tab="Rules" data-always-tabs><h3>Price and value</h3>${state.seatingNotice ? `<p role="status">${esc(state.seatingNotice)}</p>` : ''}
      ${state.roomNotice ? `<p role="status">${esc(state.roomNotice)}</p>` : ''}${state.supportNotice ? `<p role="status">${esc(state.supportNotice)}</p>` : ''}
      <p>Audience splits by zone capacity.</p><p>Each price changes its own demand. Unsold places do not transfer.</p>
      <p>Fair value is the act's usual price on lawn, plus ${money(10)} for seats.</p>
      <p>Above fair value, each extra fair-price multiple costs 10 satisfaction points.</p><p>The penalty stops at 20. Discounts add no points.</p>
      <p>Actual attendance weights both zone scores. Prices stay fixed after doors.</p>
      ${result ? '<button data-act="food-back">Back to settlement</button>' : ''}</section>`, opener);
}

function openHeldRun(opener) {
  if (state.venue.id === 'festival') { openWeekend(opener); return; }
  const q = heldRunFor(state), terms = q?.terms;
  if (!terms) { openWindow('held-run', 'Held nights', `<p>${esc(state.runNotice || 'No held-run cancellation terms recorded.')}</p>`, opener); return; }
  const settled = state.phase === 'settle', cancelled = state.phase === 'done' && state.show?.cancelled;
  const result = settled ? settlementFor(state) : null;
  const signing = result ? state.cash + settlementPayout(result, state.booking.deal) : null;
  const opening = settled ? upfrontFor(state) : null;
  const canContinue = settled && q.remaining > 0 && (state.mode === 'sandbox' || signing >= opening);
  const field = (label,value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const locked = '<p>Finish the current night to choose. A completed run cannot be signed again.</p>';
  const receipt = cancelled ? `<dl class="live-readouts">${field('Completed nights',q.completed)}${field('Cancelled nights',q.remaining)}${field('Cancellation paid',money(q.penalty))}${field('Cash after signing',money(state.history.at(-1)?.cashAfter ?? state.cash))}</dl><p>The completed show keeps its earnings. No next-night opening was charged.</p>`
    : '<p>No cancellation has been signed for this run.</p>';
  openWindow('held-run', 'Held nights', `<p class="development-summary">${terms.nights} nights · ${money(terms.ask)} nightly ask</p>
    <section data-tab="Terms" data-always-tabs><h3>Ending a hold early</h3>${state.runNotice ? `<p role="status">${esc(state.runNotice)}</p>` : ''}
      <p>After a night, cancel the rest for ${money(q.feeEach)} each.</p><p>That is 25% of the booked ask, rounded per night.</p>
      <p>Completed nights keep earnings and reputation.</p><p>The cancellation expense never reduces the completed artist deal.</p>
      <p>Terms stay fixed after doors. Unplayed nights earn no money or progress.</p></section>
    <section data-tab="Continue" data-always-tabs><h3>Play the next night</h3>${settled && q.remaining ? `<dl class="live-readouts">${field('Cash after this show',money(signing))}${field('Next night opening',money(opening))}${field('Cash after opening',money(signing-opening))}</dl>
      <p>${canContinue ? 'Sign this show and pay the next opening once. The booked terms remain fixed.' : 'There is not enough cash to open the next night. Open Cancel to end the hold with its quoted fee.'}</p>
      <button data-act="held-run-sign" ${canContinue?'':'disabled'}>Sign and open night ${q.completed+1}</button>` : locked}</section>
    <section data-tab="Cancel" data-always-tabs><h3>End the hold</h3>${settled && q.remaining ? `<dl class="live-readouts">${field('Unplayed nights',q.remaining)}${field('Cash after this show',money(signing))}${field('Cancellation fee',money(q.penalty))}${field('Cash after cancellation',money(signing-q.penalty))}</dl>
      <p>No next-night opening is charged.${signing-q.penalty<0 ? ' This leaves debt; starting over may be necessary.' : ''}</p>
      <button data-act="held-run-sign" data-cancel="true">Sign and cancel ${q.remaining} night${q.remaining===1?'':'s'}</button>` : locked}</section>
    <section data-tab="Receipt" data-always-tabs><h3>Cancellation receipt</h3>${receipt}${['settle','done'].includes(state.phase)?'<button data-act="food-back">Back to settlement</button>':''}</section>`, opener);
}

// B2: "Day 2 of 3" while a Festival weekend is in force, else ''.
function weekendDay() {
  const e = editionFor(state);
  return e ? `Day ${e.day} of ${e.days}` : '';
}

// B2: the Festival weekend window: overnight crew, day receipts, cancellation and rules. Same
// window kind as held nights, so it shares their compact pagination.
function openWeekend(opener) {
  const e = editionFor(state), q = heldRunFor(state), W = D.FEST_WEEKEND;
  if (!e || !q) { openWindow('held-run', 'Weekend', `<p>${esc(state.editionNotice || state.runNotice || 'No weekend is in force. Book Split Acre for 2 or 3 days.')}</p>`, opener); return; }
  const settled = state.phase === 'settle', done = state.phase === 'done';
  const plan = W.overnight[ui.overnightPlan] ? ui.overnightPlan : W.defaultOvernight;
  const result = settled ? settlementFor(state) : null;
  const signing = result ? state.cash + settlementPayout(result, state.booking.deal) : null;
  const tomorrow = settled && q.remaining ? advanceDay(state, plan) : null;
  const opening = tomorrow ? upfrontFor(state) : 0;
  const canContinue = tomorrow && (state.mode === 'sandbox' || signing >= opening + tomorrow.cost);
  const field = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const notices = [state.editionNotice, state.runNotice].filter(Boolean).map(n => `<p role="status">${esc(n)}</p>`).join('');
  const locked = `<p>${done ? 'This weekend is signed.' : 'Finish today to choose.'}</p>`;
  const plans = Object.entries(W.overnight).map(([id, p]) => `<button data-act="overnight-plan" data-plan="${id}" aria-pressed="${id === plan}">${esc(p.label)} · ${money(overnightCostFor(state, id))}</button>`).join('');
  const fx = tomorrow ? carryLine(tomorrow.carry) : '';
  const overnight = tomorrow ? `<table class="weekend-carry"><thead><tr><th></th><th>Tonight</th><th>Day ${tomorrow.day}</th></tr></thead><tbody>
      ${[['Cleanliness', 'cleanliness'], ['Stock', 'stock'], ['Crowd fatigue', 'fatigue']].map(([label, k]) => `<tr><th>${label}</th><td class="num">${tomorrow.wear[k]}</td><td class="num">${tomorrow.carry[k]}</td></tr>`).join('')}</tbody></table>
      <div class="actions overnight-plans">${plans}</div>
      <p class="weekend-effect">${fx}</p>
      <dl class="live-readouts">${field('Crew + day opening', money(tomorrow.cost + opening))}${field('Cash after opening', money(signing - opening - tomorrow.cost))}</dl>
      <button data-act="held-run-sign" data-overnight="${plan}" ${canContinue ? '' : 'disabled'}>Sign and open day ${tomorrow.day}</button>` : locked;
  const t = weekendSettlement(state);
  const rows = t.log.map(row => `<tr><th>Day ${row.day}</th><td class="num">${row.attendance}</td><td class="num">${row.satisfaction}</td><td class="num ${row.net < 0 ? 'neg' : ''}">${money(row.net)}</td><td class="num">${row.overnightCost ? money(-row.overnightCost) : '—'}</td></tr>`).join('');
  const days = `<table class="weekend-days"><thead><tr><th></th><th>People</th><th>Score</th><th>Net</th><th>Crew</th></tr></thead><tbody>${rows || `<tr><td colspan="5">Day 1 has not been signed yet.</td></tr>`}</tbody>
      <tfoot><tr><th>Weekend</th><td class="num">${t.attendance}</td><td class="num">${t.satisfaction ?? '—'}</td><td class="num ${t.net < 0 ? 'neg' : ''}">${money(t.net)}</td><td class="num">${t.overnight ? money(-t.overnight) : '—'}</td></tr>
        <tr><th colspan="3">Total${t.overnight ? ' after crew' : ''}${t.cancellation ? ' and cancellation' : ''}</th><td class="num ${t.total < 0 ? 'neg' : ''}">${money(t.total)}</td><td></td></tr></tfoot></table>
      ${t.cancelled ? `<p>Cancelled ${t.unplayed} unplayed day${t.unplayed === 1 ? '' : 's'} for ${money(t.cancellation)}.</p>` : ''}`;
  const cancel = settled && q.remaining ? `<dl class="live-readouts">${field('Unplayed days', q.remaining)}${field('Cash after today', money(signing))}${field('Cancellation fee', money(q.penalty))}${field('Cash after cancellation', money(signing - q.penalty))}</dl>
      <p>No overnight crew or opening is charged.${signing - q.penalty < 0 ? ' This leaves debt; starting over may be necessary.' : ''}</p>
      <button data-act="held-run-sign" data-cancel="true">Sign and cancel ${q.remaining} day${q.remaining === 1 ? '' : 's'}</button>` : locked;
  openWindow('held-run', 'Weekend', `<p class="development-summary">${weekendDay()} · ${e.signed && done ? 'signed' : settled ? 'day settled' : 'in progress'}</p>
    <section data-tab="Overnight" data-always-tabs><h3>Overnight crew</h3>${notices}${overnight}</section>
    <section data-tab="Days" data-always-tabs><h3>Weekend receipt</h3>${days}${['settle', 'done'].includes(state.phase) ? '<button data-act="food-back">Back to settlement</button>' : ''}</section>
    <section data-tab="Cancel" data-always-tabs><h3>End the weekend</h3>${cancel}</section>
    <section data-tab="Rules" data-always-tabs><h3>Weekend rules</h3><p>The same lineup plays every day. Each day pays its own opening.</p>
      <p>Each day wears the site: cleanliness and stock fall, crowd fatigue rises.</p><p>Low cleanliness and high fatigue cost crowd score. Fatigue lowers the day's draw. Low stock cuts bar income.</p>
      <p>Reputation earned on a day sells the next one. The career gets it when the weekend ends.</p><p>Cancel after a day for ${money(q.feeEach)} per unplayed day (25% of both closers' asks).</p></section>`, opener);
}

// Tomorrow's carry-over effect in one line (the engine's own carryEffects numbers).
function carryLine(carry) {
  const fx = carryEffects(carry);
  return `Crowd score −${-fx.satisfaction} · bar ${Math.round(fx.barMult * 100)}% · draw −${Math.round((1 - fx.drawMult) * 100)}%`;
}

function openTicketing(opener) {
  if (state.venue.id !== 'club') return;
  const terms = ticketingPlanFor(state) || { version: 1, plan: 'direct' };
  const editable = state.phase === 'promote', quote = ticketingForecastFor(state), result = settlementFor(state);
  const receipt = result?.ticketing, field = (label,value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const receiptBody = receipt ? `<dl class="live-readouts">${field('Presale tickets',receipt.presale)}${field('Presale gross',money(receipt.gross))}${field('Collection fee',money(receipt.fee))}${field('Presales after collection',money(receipt.remitted))}${field('All ticket cash after collection',money(result.ticketGross-receipt.fee))}</dl>
    <p>Fee withheld once at signing. Excluded from artist production deductions and opening cash.</p>`
    : `<p>${result ? 'No optional ticketing contract was recorded for this show. Original direct-sale rules apply.' : 'The actual receipt is available after the show. Forecasts are not guaranteed sales.'}</p>`;
  openWindow('ticketing', 'Club ticketing', `<p class="development-summary">${terms.plan === 'platform' ? 'Ticket platform · 4% of presales' : 'Direct · no collection fee'}</p>
    <section data-tab="Plan" data-always-tabs><h3>Choose how to sell</h3>
      ${state.ticketingNotice ? `<p role="status">${esc(state.ticketingNotice)}</p>` : ''}
      <p>Direct keeps the usual presale share, free. Platform raises it by 20 percentage points, up to 90%.</p>
      <p>Platform retains 4% of presale gross, rounded once per show. Demand and capacity do not increase.</p>
      <div class="actions capital-actions"><button data-act="ticketing-plan" data-plan="direct" aria-pressed="${terms.plan==='direct'}" ${editable&&terms.plan!=='direct'?'':'disabled'}>Use Direct</button><button data-act="ticketing-plan" data-plan="platform" aria-pressed="${terms.plan==='platform'}" ${editable&&terms.plan!=='platform'?'':'disabled'}>Use Platform</button></div>
      <p class="hint">${editable ? 'Changing this choice costs nothing now. Doors lock it for this show.' : 'Change the plan in Promote, before doors. This show keeps its agreed terms.'}</p></section>
    <section data-tab="Forecast" data-always-tabs><h3>Before incidents</h3>
      ${editable ? `<dl class="live-readouts">${field('Presale tickets',`${quote.low.presale} to ${quote.high.presale}`)}${field('Collection fee',`${money(quote.low.fee)} to ${money(quote.high.fee)}`)}${field('Presales after collection',`${money(quote.low.remitted)} to ${money(quote.high.remitted)}`)}</dl>
      <p>Range uses the act's published draw, booked terms, ads and available capacity. It cannot predict the night's incident.</p>` : '<p>Forecasts are shown in Promote. Open Receipt for the completed show.</p>'}
      <p class="hint">Direct earns more when the extra presale protection is unused. Platform can help when later walk-ups are lost.</p></section>
    <section data-tab="Receipt" data-always-tabs><h3>Ticket collection</h3>${receiptBody}
      ${result ? '<button data-act="food-back">Back to settlement</button>' : ''}</section>`, opener);
}

const CASH_LABELS = { acquisition: 'Equipment purchases', disposal: 'Equipment sales', development: 'Development', developmentRefund: 'Development refunds', showOpening: 'Show opening', incident: 'Incident responses', settlement: 'Settlements', cancellation: 'Held-night cancellation' };
function cashReference(entry) {
  if (entry.reference.startsWith('show_')) {
    const [,seed,night] = entry.reference.split('_');
    const signed = state.history.find(h => h.seed === Number(seed) && h.night === Number(night));
    return signed ? `Show ${signed.showId} · night ${night}` : `Current show · night ${night}`;
  }
  if (entry.reference.startsWith('research_')) return D.RESEARCH_PROJECTS[entry.reference.split('_')[1]]?.label || 'Development';
  return 'Career equipment';
}
let equipmentPage = 0;
// Short windows page ordinary content instead of turning the dialog into a scroll area.
function paginateCompactWindow(step = 0) {
  if (!['equipment', 'site-equipment', 'ticketing', 'held-run', 'seating', 'stages', 'set-time', 'deals', 'advisory'].includes(win.kind) || innerHeight > 560) return;
  el.winBody.scrollTop = 0;
  const panel = el.winBody.querySelector('[data-tab]:not(.tab-off)') || el.winBody;
  if (!panel._compactAtoms) {
    for (const list of [...panel.children].filter(e => e.matches('dl,ol'))) {
      const parts = [...list.children].map(child => { const part = list.cloneNode(false); part.append(child); return part; });
      list.replaceWith(...parts);
    }
    panel._compactAtoms = [...panel.children].filter(e => !e.matches('.tabbar, .development-summary'));
  }
  const atoms = panel._compactAtoms;
  atoms.forEach(e => { e.hidden = false; });
  const bottom = el.winBody.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el.winBody).paddingBottom);
  const height = bottom - (panel === el.winBody ? el.winBody.getBoundingClientRect().top + parseFloat(getComputedStyle(el.winBody).paddingTop) : panel.getBoundingClientRect().top);
  const gap = ['advisory', 'site-equipment'].includes(win.kind) ? parseFloat(getComputedStyle(panel).rowGap) || 0 : 0;
  const pages = [[]]; let used = 0;
  for (const atom of atoms) {
    const style = getComputedStyle(atom), size = atom.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
    if (used && used + gap + size > height) { pages.push([]); used = 0; }
    pages.at(-1).push(atom); used += size + (used ? gap : 0);
  }
  panel._compactPage = Math.min(pages.length - 1, Math.max(0, (panel._compactPage || 0) + step));
  atoms.forEach(e => { e.hidden = !pages[panel._compactPage].includes(e); });
  el.winFoot.innerHTML = `<button data-act="window-part" data-step="-1" ${panel._compactPage ? '' : 'disabled'}>Back</button><span>Part ${panel._compactPage+1} / ${pages.length}</span><button data-act="window-part" data-step="1" ${panel._compactPage+1<pages.length ? '' : 'disabled'}>More</button>`;
  if (win.kind === 'advisory') el.winFoot.insertAdjacentHTML('beforeend', '<button data-act="advisory-refresh" aria-label="Refresh advice">Refresh</button>');
  else if (advisoryReturn) el.winFoot.insertAdjacentHTML('beforeend', advisoryBackButton(true));
}

// Static previews are rendered from the same PA geometry as the venue; no extra WebGL context.
function paEquipmentCard(type = 'pa-s') {
  const medium = type === 'pa-m';
  return `<figure class="pa-equipment-card"><img src="./assets/equipment/${type}.png" width="640" height="400" alt="${medium ? 'Four subwoofers and two pole-mounted speaker tops' : 'Two subwoofers and two pole-mounted speaker tops'}" decoding="async"><figcaption><span class="pa-card-eyebrow">Portable sound</span><h3>${medium ? 'Medium PA' : 'Small PA'}</h3><span>ZLX tops · EKX subs</span><small>Equipment model illustration</small></figcaption></figure>`;
}

function lightingEquipmentCard() {
  return `<figure class="pa-equipment-card"><img src="./assets/equipment/lights.png" width="640" height="400" alt="Lighting crossbar with two twin-lens J-Six fixtures and a central Vertigo effect fixture" decoding="async"><figcaption><span class="pa-card-eyebrow">Rental lighting</span><h3>Light tower</h3><span>J-Six · Vertigo Tri LED</span><small>Equipment model illustration</small></figcaption></figure>`;
}
function lightingEquipmentPage() {
  const placed = state.venue.objects.some(o => o.type === 'lights');
  const house = !!roomProfileFor(state.venue)?.houseLights;
  return `<section data-tab="Lights" data-always-tabs>${lightingEquipmentCard()}<dl class="live-readouts"><div><dt>Tower rental / show</dt><dd>${money(D.LIGHTS_RENTAL)}</dd></div><div><dt>Power / tower</dt><dd>${D.OBJECT_TYPES.lights.watts / 1000} kW</dd></div><div><dt>This venue</dt><dd>${house ? placed ? 'House lights + tower placed' : 'House lights included' : placed ? 'Tower placed' : 'No tower placed'}</dd></div></dl><p>Place a light tower from the Build toolbar. Lighting remains rental equipment.</p><p class="hint">${house ? 'An extra tower adds rental and power use, with no extra quality bonus.' : 'The existing lighting quality and rental rules apply.'}</p></section>`;
}

let siteEquipmentType = 'stage';
function siteEquipmentCard(type) {
  const card = equipmentCardInfo(type);
  if (!card) return '';
  return `<figure class="pa-equipment-card"><img src="${card.image}" width="640" height="400" alt="${esc(card.label)} equipment model"><figcaption><span class="pa-card-eyebrow">Stage & site</span><h3>${esc(card.label)}</h3><span>${esc(card.role)}</span></figcaption></figure>`;
}
function openSiteEquipment(opener) {
  if (!SITE_CARD_TYPES.includes(siteEquipmentType)) siteEquipmentType = 'stage';
  const card = equipmentCardInfo(siteEquipmentType);
  const available = card.venues.includes(state.venue.id);
  openWindow('site-equipment', 'Stage & site equipment',
    `<section data-tab="Catalog"><label class="equipment-model-choice">Equipment model<select data-input="equipment-model">${SITE_CARD_TYPES.map(type => `<option value="${type}" ${type === siteEquipmentType ? 'selected' : ''}>${esc(D.OBJECT_TYPES[type].label)}</option>`).join('')}</select></label>
    ${siteEquipmentCard(siteEquipmentType)}
    <dl class="live-readouts"><div><dt>Footprint</dt><dd>${card.footprint.join(' × ')} tiles</dd></div><div><dt>Power</dt><dd>${card.watts / 1000} kW</dd></div><div><dt>Venues</dt><dd>${card.venues.map(id => esc(D.VENUES[id].name)).join(' · ')}</dd></div></dl>
    <p>${available ? 'Use the existing Build controls to place this equipment.' : 'This equipment is for other venues in your career.'}</p><p class="hint">Browsing does not place, purchase or rent equipment.</p></section>`, el.menuBtn);
}

function openEquipment(opener) {
  // The menu closes behind this window; return to its visible toggle.
  if (opener && el.menu.contains(opener)) opener = el.menuBtn;
  const owned = equipmentFor(state), editable = ['book', 'done'].includes(state.phase);
  if (!owned) {
    const allowed = editable && (state.history.length > 0 || state.mode === 'sandbox');
    openWindow('equipment', 'Equipment', `<section data-tab="Asset" data-always-tabs>${paEquipmentCard()}<button data-act="site-equipment-open">Stage & site equipment</button><p>Buy one small PA, then assign it to a placed small system in Build. Rentals and house rigs remain available.</p>
      <p>Purchase $1,200 · resale $600 · operation $20 per assigned night. Buying does not place equipment.</p>
      <p>${allowed ? 'Enable to open a cash journal at your current balance. Earlier shows stay in Show history.' : 'Settle your first show, then return between bookings.'}</p>
      <button data-act="equipment-enable" ${allowed ? '' : 'disabled'}>Enable equipment</button></section>${lightingEquipmentPage()}`, opener);
    return;
  }
  const asset = owned.assets[0], rule = D.OWNED_EQUIPMENT['small-pa'], journal = careerLedgerFor(state);
  const plan = equipmentPlanFor(state), venue = evaluateVenue(state.venue), full = owned.commands.length >= OWNERSHIP_COMMAND_LIMIT;
  const canAssign = state.phase === 'build' && state.booking.equipment && asset && !venue.housePa && venue.paTier === 'S';
  const id = `capital_${Date.now()}_${owned.commands.length}`;
  const pages = Math.max(1, Math.ceil(journal.entries.length / 3));
  equipmentPage = Math.min(Math.max(0, equipmentPage), pages - 1);
  const entries = journal.entries.slice().reverse().slice(equipmentPage * 3, equipmentPage * 3 + 3);
  const field = (label, value) => `<div><dt>${label}</dt><dd>${money(value)}</dd></div>`;
  openWindow('equipment', 'Equipment', `<p class="development-summary">Cash ${money(state.cash)} · ${asset ? '1 small PA owned' : 'No owned PA'}</p>
    <section data-tab="Asset" data-always-tabs>${paEquipmentCard()}
      ${state.equipmentNotice ? `<p role="status">${esc(state.equipmentNotice)}</p>` : ''}
      <dl class="live-readouts">${field('Purchase',rule.purchase)}${field('Resale',rule.resale)}${field('Operation / assigned night',rule.operation)}</dl>
      <p>${asset ? 'Owned. Assign in Build to replace the small PA rental.' : 'Buying pays once from career cash. It does not place or assign the PA.'}</p>
      <p class="hint">Capital is separate from show costs and artist deductions. House and medium systems cannot use this asset.</p>
      <div class="actions capital-actions"><button data-act="equipment-capital" data-command="buy" data-transaction="${id}" ${editable && !full && !asset && state.cash >= rule.purchase ? '' : 'disabled'}>Buy for ${money(rule.purchase)}</button><button data-act="equipment-capital" data-command="sell" data-transaction="${id}" ${editable && !full && asset ? '' : 'disabled'}>Sell for ${money(rule.resale)}</button></div>
      <p class="hint">${full ? 'Equipment transaction history is full.' : !editable ? 'Buy and sell between bookings.' : !asset && state.cash < rule.purchase ? 'Not enough cash. Rental remains available.' : 'Closing this quote costs nothing.'}</p></section>
    <section data-tab="Deploy" data-always-tabs><button data-act="site-equipment-open">Stage & site equipment</button><h3>This show</h3>${!venue.housePa && ['S', 'M'].includes(venue.paTier) ? paEquipmentCard(venue.paTier === 'M' ? 'pa-m' : 'pa-s') : ''}
      <p>${plan ? `Owned PA assigned · ${money(plan.cost)} operation per night.` : venue.housePa ? 'House PA included with this room.' : 'PA rental applies until an owned unit is assigned.'}</p>
      <p>${state.phase === 'build' ? canAssign ? 'The placed small PA can use your owned unit.' : 'Buy between bookings and place a small PA before assigning it.' : 'Assignment is available in Build. Doors lock it for the full run.'}</p>
      <div class="actions"><button data-act="equipment-assign" data-owned="yes" ${canAssign && !plan ? '' : 'disabled'}>Use owned PA</button>
      <button data-act="equipment-assign" data-owned="no" ${state.phase === 'build' && plan ? '' : 'disabled'}>Return to rental</button></div>
      <p class="hint">Power, staff, placement and capacity rules still apply. An unused owned PA has no nightly charge.</p></section>
    ${lightingEquipmentPage()}
    <section data-tab="Cash" data-always-tabs><h3>Cash reconciliation</h3>
      <dl class="live-readouts">${field('Opening cash',journal.openingCash)}${Object.entries(journal.totals).map(([key,value])=>field(CASH_LABELS[key],value)).join('')}${field('Available cash',journal.balance)}</dl>
      <p class="hint">Opening plus all movements equals available cash. Show opening includes any sponsor credit.</p></section>
    <section data-tab="History" data-always-tabs><h3>Cash movements</h3>
      <ol class="equipment-events">${entries.map(e=>`<li>${e.sequence}. ${CASH_LABELS[e.category]} · <strong>${money(e.cashDelta)}</strong><small>${esc(cashReference(e))}</small></li>`).join('') || '<li>No movements since the opening balance.</li>'}</ol>
      <div class="actions"><button data-act="equipment-page" data-step="-1" ${equipmentPage ? '' : 'disabled'}>Newer</button><span>Page ${equipmentPage+1} / ${pages}</span><button data-act="equipment-page" data-step="1" ${equipmentPage+1<pages ? '' : 'disabled'}>Older</button></div>
      <p class="hint">${journal.archived.through ? `${journal.archived.through} earlier movements retained in Cash totals; the latest128 have itemized rows.` : 'Only movements since equipment enablement are itemized.'} Loading never pays again.</p></section>`, opener);
}

function historyHtml() {
  return `<ul class="history">${state.history.slice().reverse().map((h) => {
    const cancelled = h.runCancellation ? heldRunQuote(h.runCancellation.terms, h.runCancellation.completed) : null;
    return `<li>Show ${h.showId}${h.edition ? ` day ${h.night}/${h.edition}` : h.night > 1 ? ` night ${h.night}` : ''}: ${h.deal === 'door' ? 'door deal' : h.deal === 'sponsor' ? 'sponsor' : 'guarantee'} · ${D.VENUES[h.venueId] ? D.VENUES[h.venueId].name : 'Oak St. Lot'} · ${h.attendance} people · ${money(h.net)} · ${h.result === 'pass' ? 'pass' : 'retry'}${cancelled ? `<p>Cancelled ${cancelled.remaining} remaining night${cancelled.remaining===1?'':'s'} · ${money(cancelled.penalty)} separate fee · cash after signing ${h.cashAfter === undefined ? 'not recorded' : money(h.cashAfter)}</p>` : ''}</li>`;
  }).join('')}</ul>`;
}

// ---------------------------------------------------------------------------
// Board

let rendererStatusKey = '';
const classicBoardHelp = $('#board-help').textContent;
let mapRefreshQueued = false;
const board = createBoardAdapter(el.canvas, {
  onView: () => { if (!mapRefreshQueued) { mapRefreshQueued = true; queueMicrotask(() => { mapRefreshQueued = false; siteMap.refresh(); }); } },
  enabled: rendererPreference(),
  onStatus: updateRendererStatus,
});
const siteMap = createSiteMap($('#site-map'), board, draw);

function updateRendererStatus(status) {
  const note = $('#renderer-status');
  const message = status.reason || (status.state === 'loading' ? 'Opening 3D…' : status.active ? '3D room preview. Camera and art are still being tested.' : 'Classic view.');
  if (note && note.textContent !== message) note.textContent = message;
  const toggle = $('[data-act="renderer-toggle"]');
  if (toggle) { toggle.textContent = status.enabled ? 'Use classic view' : 'Try 3D preview'; toggle.setAttribute('aria-pressed', String(status.enabled)); }
  const quick = $('#renderer-btn');
  // A two-part switch: the lit half is the view on screen, and pressed means 3D is on.
  const mode = status.enabled ? '3d' : '2d';
  if (quick.dataset.mode !== mode) {
    quick.dataset.mode = mode;
    quick.innerHTML = `<span class="renderer-seg" data-seg="2d"${mode === '2d' ? ' data-on' : ''}>2D</span><span class="renderer-seg" data-seg="3d"${mode === '3d' ? ' data-on' : ''}>3D</span>`;
  }
  quick.setAttribute('aria-pressed', String(status.enabled));
  quick.setAttribute('aria-label', '3D view');
  quick.title = status.enabled ? 'Showing the 3D view. Click for the classic 2D view.' : 'Showing the classic 2D view. Click for the 3D view (camera presets are in Menu, Camera).';
  document.querySelectorAll('[data-camera-preset], [data-camera-orbit]').forEach(button => { button.disabled = !status.active; });
  const help = status.active ? 'Select: tap to inspect, drag to orbit. Place: tap to place; dragging only previews. Two fingers pan and pinch; a middle-button drag, or holding Space and dragging, pans. 0 or Fit resets the camera; the 2D button returns to the classic view. Camera presets are in the menu.' : classicBoardHelp;
  if ($('#board-help').textContent !== help) $('#board-help').textContent = help;
  const key = status.state + ':' + status.reason;
  if (key !== rendererStatusKey && status.reason) { cancelLotGesture(); el.boardStatus.textContent = status.reason; }
  if (key !== rendererStatusKey && status.active && rendererStatusKey.startsWith('fallback:')) el.boardStatus.textContent = '3D view restored. Your show is unchanged.';
  rendererStatusKey = key;
}

function openCamera(opener) {
  openWindow('camera', 'Camera', `<p id="renderer-status" class="lede" aria-live="polite"></p>
    <div class="row"><button type="button" data-act="renderer-toggle">Try 3D preview</button><button type="button" data-act="renderer-retry">Retry 3D</button></div>
    <div class="lot-camera-controls" role="group" aria-label="3D camera presets">${['wide', 'foh', 'stage', 'plan'].map(p => `<button type="button" data-camera-preset="${p}">${p === 'foh' ? 'FOH' : p[0].toUpperCase() + p.slice(1)}</button>`).join('')}${state.venue.id === 'festival' ? '<button type="button" data-camera-preset="side">Side stage</button>' : ''}</div>
    <div class="lot-camera-controls" role="group" aria-label="Orbit camera"><button type="button" data-camera-orbit="left">Orbit left</button><button type="button" data-camera-orbit="right">Orbit right</button><button type="button" data-camera-orbit="up">Look down</button><button type="button" data-camera-orbit="down">Look forward</button></div>
    <button type="button" data-act="camera-mode" aria-pressed="${!!ui.cameraMode}">Drag camera while placing: ${ui.cameraMode ? 'on' : 'off'}</button>
    <p class="hint">Select: tap to inspect, drag to orbit. Two fingers pan and pinch. FOH and Stage use provisional authored eye heights.</p>`, el.menuBtn);
  updateRendererStatus(board.status());
}

// Fit: the whole lot. In 3D it also undoes any orbit, so 0 and Fit always return home.
function fitView() {
  if (board.status().active) { board.preset('wide'); showZoom(1); return; }
  zoomStep(-board.camera().zooms.length);
}
// A new show (or a new game) starts with the camera at home in either view.
function resetCamera() {
  if (board.status().active) board.preset('wide');
  else board.zoomBy(-board.camera().zooms.length);
  updateZoomButtons();
}

function crowdNow() {
  if (state.show?.flow && state.phase !== 'show') return liveServicesFor(state)?.inside || 0;
  if (state.phase === 'show') {
    if (state.show.services) return ui.services?.inside ?? ui.services?.admitted ?? 0;
    const play = ui.play;
    if (!play) return 0;
    return Math.round(play.preview * Math.min(1, play.p / 0.45));
  }
  if (state.phase === 'settle' || state.phase === 'done') {
    const r = settlementFor(state);
    const final = r ? r.attendance : 0;
    const play = ui.play;
    if (play && play.after && !play.after.done) {
      const k = play.after.progress ?? 0;
      return Math.round(play.preview + (final - play.preview) * k);
    }
    return final;
  }
  return 0;
}

let stageAudienceSource = null, stageAudienceSnapshot = null;
function stageAudienceForScene() {
  if (state.venue.id !== 'festival' || !state.show) return null;
  if (stageAudienceSource !== state) {
    const sales = (settlementFor(state) || showPreview(state))?.stageAccounts?.sales;
    stageAudienceSnapshot = sales ? { main: sales.main.attendance, second: sales.second.attendance } : null;
    stageAudienceSource = state;
  }
  return stageAudienceSnapshot;
}

// Once the show is over (Settle after the wind-down, and Done) the lot is lit for day
// again and holds a settled, representative crowd: never more than the signed attendance,
// split by stage as sold. During the wind-down the crowd still eases from the forecast to
// the signed attendance.
function showOver() {
  if (state.phase !== 'settle' && state.phase !== 'done') return false;
  const after = ui.play?.after;
  return !(after && !after.done);
}

function draw() {
  const over = showOver();
  const services = state.show?.services && !over ? (state.phase === 'show' ? ui.services : liveServicesFor(state, { events: true })) : null;
  const night = ['show', 'settle', 'done'].includes(state.phase) && !over;
  const settled = over ? Math.max(0, settlementFor(state)?.attendance || 0) : 0;
  const scene = {
    objects: state.venue.objects,
    grid: state.venue.grid,
    floor: state.venue.id,
    pillars: venueSpec(state.venue).pillars,
    density: venueSpec(state.venue).density || D.FLOOR_DENSITY,
    clearSet: clearSet(),
    blockedSet: sight().blocked,
    showClear: state.phase === 'build' && ui.showClear,
    showGrid: state.phase === 'build',
    legalSet: legalSet(),
    cursor: null,
    ghost: null,
    selection: state.phase === 'build' && ui.selection !== null ? state.venue.objects[ui.selection] : null,
    crowd: over ? settled : night ? crowdNow() : 0,
    artistId: state.booking.artistId,
    performing: state.phase === 'show' && (ui.play?.live ? ((ui.services?.minute ?? 0) - ui.play.timeline.offset) / NIGHT : ui.play?.p ?? 0) >= D.ACT_ON_STAGE_AT,
    ...(state.venue.id === 'festival' ? { stageAudience: night || over ? stageAudienceForScene() : null, secondaryStage: { artistId: state.booking.secondId, booked: !!state.booking.secondId, artist: state.booking.secondId ? artistFor(state.booking.secondId).name : null } } : {}),
    serviceProgress: state.phase === 'show' && !reduceMotion && ui.play?.live && !ui.play.paused ? Math.min(1, Math.max(0, (performance.now() - ui.play.last) * ui.play.speed / 1000)) : 1,
    serviceMinute: services ? services.minute + (state.phase === 'show' && !reduceMotion && ui.play?.live && !ui.play.paused ? Math.min(0.999, Math.max(0, (performance.now() - ui.play.last) * ui.play.speed / 1000)) : 0) : 0,
    services,
    incident: night && state.show && (!state.show.services || state.show.services.minute >= liveIncidentMinute(state)) ? state.show.incidentId : null,
    night,
    lightTower: state.venue.objects.some((o) => o.type === 'lights'),
    houseLights: !!roomProfileFor(state.venue)?.houseLights,
    t: night && !reduceMotion && ui.raf && (!ui.play?.live || !ui.play.paused) && !ui.play?.userPaused ? performance.now() / 1000 : 0,
  };
  if (state.phase === 'settle' || state.phase === 'done') {
    if (state.show && state.show.incidentId !== 'rain') scene.incident = null;
    if (over) scene.incident = null;
  }
  if (state.phase === 'build') {
    const at = ui.hover || (ui.focused ? ui.cursor : null);
    const fresh = at && ui.justPlaced && at.x === ui.justPlaced.x && at.y === ui.justPlaced.y;
    if (!fresh) ui.justPlaced = null;
    if (at) {
      scene.cursor = at;
      scene.cursorColor = ui.tool === 'bulldoze' ? '#ef4444' : null;
      if (ui.tool !== 'bulldoze' && ui.tool !== 'select' && !fresh) scene.ghost = ghostAt(at);
    }
  } else ui.justPlaced = null;
  // A red ghost says why before the tap, not only after it.
  const ghostReason = scene.ghost && !scene.ghost.valid && ui.hover ? refusalText(scene.ghost.reason) : '';
  if (ghostReason !== ui.ghostReason) {
    ui.ghostReason = ghostReason;
    if (ghostReason) el.boardStatus.textContent = ghostReason;
  }
  el.canvas.style.cursor = state.phase === 'build' && ui.tool === 'bulldoze' ? 'crosshair' : '';
  ui.lastScene = { phase: state.phase, night: scene.night, crowd: scene.crowd, services: !!scene.services, incident: scene.incident };
  board.draw(scene);
  siteMap.update(scene);
  const worker = $('#live-worker');
  if (worker) worker.title = board.info().serviceCrowd?.diagnostic || '';
  updateZoomButtons();
  const crowd = $('#crowd-now');
  if (crowd) crowd.textContent = String(crowdNow());
}

// The page never scrolls (docs/HUD.md): the canvas fills the window, and the lot is fit
// into the part the top strip and the panel leave clear. On a phone the panel is a sheet
// across the bottom, so the clear part is above it.
let laidOut = '';
// Below 1600 px the strip has no room for the full name and tagline. When the hub pills and
// the strip's own controls leave room, a compact name sits after the pills (never under them);
// when they don't, the name stays read out only.
function fitBrand() {
  const bar = el.topbar;
  if (window.innerWidth >= 1600 || phoneQuery.matches) { delete bar.dataset.brand; return; }
  bar.dataset.brand = 'compact';
  const brand = bar.querySelector('.brand').getBoundingClientRect();
  const nav = window.__mixmashNav && window.__mixmashNav.element;
  const clearOfNav = !nav || brand.left >= nav.getBoundingClientRect().right;
  if (bar.scrollWidth > bar.clientWidth + 1 || !clearOfNav || brand.height > 40) delete bar.dataset.brand;
}
function layoutBoard() {
  const root = document.documentElement.style;
  const nav = window.__mixmashNav && window.__mixmashNav.element;
  if (nav) root.setProperty('--nav-room', `${Math.ceil(nav.getBoundingClientRect().right) + 12}px`);
  fitBrand();
  const strip = Math.ceil(el.topbar.getBoundingClientRect().bottom);
  root.setProperty('--strip-h', `${strip}px`);
  const width = window.innerWidth;
  const height = window.innerHeight;
  const phone = window.matchMedia('(max-width: 680px)').matches;
  const side = el.panel.querySelector('.at-sheet');
  let clear = { x: 0, y: strip, w: width, h: height - strip };
  let bottom = 0;
  if (phone) {
    const top = el.panel.getBoundingClientRect().top;
    bottom = Math.max(0, Math.round(height - top));
    clear = { x: 0, y: strip, w: width, h: Math.max(120, top - strip) };
  } else if (side) {
    clear = { x: 0, y: strip, w: Math.max(240, side.getBoundingClientRect().left), h: height - strip };
  }
  root.setProperty('--board-bottom', `${bottom}px`);
  root.setProperty('--clear-cx', `${Math.round(clear.x + clear.w / 2)}px`);
  root.setProperty('--clear-w', `${Math.round(clear.w)}px`);
  siteMap.layout();
  const key = [width, height, clear.x, clear.y, clear.w, clear.h].join();
  if (key === laidOut) return;
  laidOut = key;
  board.setClear(clear);
  board.resize();
  draw();
}

let statusTimer = 0;
new MutationObserver(() => {
  el.boardStatus.classList.remove('quiet');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.boardStatus.classList.add('quiet'), 5000);
}).observe(el.boardStatus, { childList: true, characterData: true, subtree: true });

// Resize callbacks wait a frame, so laying out never loops inside one.
let layoutQueued = false;
function queueLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; layoutBoard(); });
}

// The camera (docs/HUD.md section 5). Zoom keeps the point under the pointer still;
// the status line says how to move a zoomed view.
function zoomStep(steps, px, py) {
  const before = board.camera().zoom;
  const zoom = board.zoomBy(steps, px, py);
  if (zoom !== before) showZoom(zoom);
}

function showZoom(zoom) {
  el.boardStatus.textContent = zoom === 1
    ? 'Zoom: the whole lot.'
    : `Zoom ${zoom}x. Hold Space and drag, drag with the middle or right button, or use Shift and the arrows to move the view. 0 shows the whole lot.`;
  updateZoomButtons();
}

function updateZoomButtons() {
  const { zoom, zooms } = board.camera();
  $('#zoom-out').disabled = zoom === zooms[0];
  // An orbited 3D camera can be away from home at zoom 1, so Fit stays available there.
  $('#zoom-fit').disabled = zoom === zooms[0] && !board.status().active;
  $('#zoom-in').disabled = zoom === zooms[zooms.length - 1];
}

// The 3D gesture owner consumes pointer events before legacy placement handlers.
const lotPointers = new Map();
let lotGesture = null;
let swallowLotClick = false;
// A touch click can target a dialog opened by pointerup, outside the canvas.
// Consume that gesture's click; a new press must still work on any UI control.
document.addEventListener('pointerdown', () => { swallowLotClick = false; }, true);
document.addEventListener('click', (event) => {
  if (!swallowLotClick || event.detail === 0) return;
  swallowLotClick = false;
  event.preventDefault(); event.stopImmediatePropagation();
}, true);
function cancelLotGesture() {
  lotPointers.clear(); lotGesture = null; ui.dozing = false; ui.pan = null; history.drag = null;
}
function pairGeometry() {
  const [a, b] = [...lotPointers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
}
el.canvas.addEventListener('pointerdown', (event) => {
  if (!board.status().active) { swallowLotClick = false; return; }
  swallowLotClick = true;
  event.preventDefault(); event.stopImmediatePropagation();
  if (!el.win.hidden || !el.menu.hidden || ![0, 1].includes(event.button)) return;
  // preventDefault above stops the browser focusing the board; focus it so its keys work.
  if (document.activeElement !== el.canvas) el.canvas.focus({ preventScroll: true });
  if (ui.space) ui.space.dragged = true;
  lotPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (lotPointers.size === 1) lotGesture = { x: event.clientX, y: event.clientY, moved: false, multi: false, button: ui.space ? 1 : event.button };
  else if (lotGesture) { lotGesture.multi = true; lotGesture.moved = true; }
  try { el.canvas.setPointerCapture(event.pointerId); } catch { cancelLotGesture(); }
}, true);
el.canvas.addEventListener('pointermove', (event) => {
  if (!board.status().active || !lotPointers.has(event.pointerId) || !lotGesture) return;
  event.preventDefault(); event.stopImmediatePropagation();
  const previous = lotPointers.get(event.pointerId), before = lotPointers.size > 1 ? pairGeometry() : null;
  lotPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (before) {
    const after = pairGeometry(), rect = el.canvas.getBoundingClientRect();
    board.panBy(after.x - before.x, after.y - before.y);
    board.zoomTo(board.camera().zoom * after.distance / before.distance, after.x - rect.left, after.y - rect.top);
    updateZoomButtons(); return;
  }
  if (Math.hypot(event.clientX - lotGesture.x, event.clientY - lotGesture.y) > 6) lotGesture.moved = true;
  if (!lotGesture.moved) return;
  const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
  if (lotGesture.button === 1) board.panBy(dx, dy);
  else if (lotGesture.multi || ui.cameraMode || ui.tool === 'select' || state.phase !== 'build') {
    const camera = board.camera(); board.setCamera({ yaw: camera.yaw - dx * 0.35, pitch: camera.pitch + dy * 0.25 });
  } else { ui.hover = board.tileAt(event.clientX, event.clientY); draw(); }
}, true);
el.canvas.addEventListener('pointerup', (event) => {
  if (!board.status().active || !lotPointers.has(event.pointerId)) return;
  event.preventDefault(); event.stopImmediatePropagation();
  const tap = lotPointers.size === 1 && lotGesture && !lotGesture.moved && !lotGesture.multi && lotGesture.button === 0;
  const previewDrag = lotPointers.size === 1 && lotGesture && lotGesture.moved && !lotGesture.multi && lotGesture.button === 0 && !ui.cameraMode && !['select', 'bulldoze'].includes(ui.tool);
  lotPointers.delete(event.pointerId);
  if (!lotPointers.size) cancelLotGesture();
  if (el.canvas.hasPointerCapture(event.pointerId)) el.canvas.releasePointerCapture(event.pointerId);
  if (tap && state.phase === 'build' && el.win.hidden && el.menu.hidden) {
    const tile = ui.tool === 'select' || ui.tool === 'bulldoze' ? targetAt(event) : board.tileAt(event.clientX, event.clientY);
    if (tile) { ui.cursor = tile; placeAt(tile); }
  } else if (previewDrag && state.phase === 'build' && el.win.hidden && el.menu.hidden) {
    // A drag with a placement tool only previews; say so, and why that tile would be refused.
    const tile = board.tileAt(event.clientX, event.clientY), ghost = tile ? ghostAt(tile) : null;
    el.boardStatus.textContent = ghost && !ghost.valid ? `${refusalText(ghost.reason)} Dragging only previews; ${tapWord()} to place.` : `Dragging only previews; ${tapWord()} a tile to place.`;
  }
}, true);
for (const name of ['pointercancel', 'lostpointercapture']) el.canvas.addEventListener(name, () => { if (board.status().active) cancelLotGesture(); }, true);
for (const name of ['click', 'contextmenu']) el.canvas.addEventListener(name, (event) => { if (board.status().active || swallowLotClick) { event.preventDefault(); event.stopImmediatePropagation(); if (name === 'click') swallowLotClick = false; } }, true);

const FIT_PAN_NOTE = 'The whole lot is in view. Zoom in (+ or the wheel) to move the view.';
el.canvas.addEventListener('pointerdown', (e) => {
  // Holding Space turns a left drag into a pan, and its click never places or inspects.
  const spacePan = !!ui.space && e.button === 0;
  ui.swallowClick = spacePan;
  if (spacePan) ui.space.dragged = true;
  const pan = e.button === 1 || spacePan || (e.button === 0 && state.phase !== 'build');
  if (pan && board.camera().zoom !== 1) {
    e.preventDefault();
    ui.pan = { x: e.clientX, y: e.clientY };
    try { el.canvas.setPointerCapture(e.pointerId); } catch { /* the drag still works inside the canvas */ }
    return;
  }
  if (spacePan) { el.boardStatus.textContent = FIT_PAN_NOTE; return; }
  // A right drag pans; a right click without a drag still removes (see finishRightClick).
  if (e.button === 2 && state.phase === 'build') {
    ui.rdrag = { x: e.clientX, y: e.clientY, start: { clientX: e.clientX, clientY: e.clientY }, moved: false, up: false, menu: false };
    try { el.canvas.setPointerCapture(e.pointerId); } catch { /* the drag still works inside the canvas */ }
    return;
  }
  if (state.phase !== 'build' || ui.tool !== 'bulldoze' || e.button !== 0) return;
  ui.dozing = true;
  history.drag = { recorded: false };
  try { el.canvas.setPointerCapture(e.pointerId); } catch { /* the drag still works inside the canvas */ }
  doze(targetAt(e));
});
// The drag's undo step stays open through the click that follows pointerup in the same task.
const endDrag = () => { ui.dozing = false; ui.pan = null; setTimeout(() => { history.drag = null; }, 0); };
el.canvas.addEventListener('pointerup', endDrag);
el.canvas.addEventListener('pointercancel', endDrag);
// A middle-button press would start the browser's autoscroll instead of a pan.
el.canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
el.canvas.addEventListener('pointermove', (e) => {
  if (ui.rdrag && !ui.rdrag.up && (e.buttons & 2)) {
    if (!ui.rdrag.moved && Math.hypot(e.clientX - ui.rdrag.start.clientX, e.clientY - ui.rdrag.start.clientY) > 6) {
      ui.rdrag.moved = true;
      if (board.camera().zoom === 1) el.boardStatus.textContent = FIT_PAN_NOTE;
    }
    if (ui.rdrag.moved && board.camera().zoom !== 1) board.panBy(e.clientX - ui.rdrag.x, e.clientY - ui.rdrag.y);
    ui.rdrag.x = e.clientX; ui.rdrag.y = e.clientY;
    return;
  }
  if (ui.pan) {
    board.panBy(e.clientX - ui.pan.x, e.clientY - ui.pan.y);
    ui.pan = { x: e.clientX, y: e.clientY };
    return;
  }
  if (state.phase !== 'build') return;
  const tile = board.tileAt(e.clientX, e.clientY);
  if (ui.dozing) doze(targetAt(e));
  const key = tile ? `${tile.x},${tile.y}` : '';
  const old = ui.hover ? `${ui.hover.x},${ui.hover.y}` : '';
  if (key === old) return;
  ui.hover = tile;
  draw();
});
el.canvas.addEventListener('pointerleave', () => { ui.hover = null; draw(); });
el.canvas.addEventListener('click', (e) => {
  if (ui.swallowClick) { ui.swallowClick = false; return; }
  if (state.phase !== 'build') return;
  const tile = board.tileAt(e.clientX, e.clientY);
  if (tile) ui.cursor = tile;
  // Removal hit-tests the sprites first: a tall prop's top can sit above the ground grid.
  if (e.shiftKey) removeUnder(e);
  else if (ui.tool === 'select') { const target = targetAt(e); if (target) inspectAt(target); }
  else if (tile) placeAt(tile);
});
// The context menu arrives before the button's release on some systems and after it on
// others, so a right click removes once both have happened and the pointer did not drag.
function finishRightClick() {
  const r = ui.rdrag;
  if (!r || !r.up || !r.menu) {
    if (r && r.up && !r.menu) setTimeout(() => { if (ui.rdrag === r) ui.rdrag = null; }, 600);
    return;
  }
  ui.rdrag = null;
  if (!r.moved && state.phase === 'build') removeUnder(r.start);
}
el.canvas.addEventListener('pointerup', (e) => {
  if (e.button !== 2 || !ui.rdrag) return;
  ui.rdrag.up = true;
  finishRightClick();
});
el.canvas.addEventListener('pointercancel', () => { ui.rdrag = null; });
el.canvas.addEventListener('contextmenu', (e) => {
  if (state.phase !== 'build') return;
  e.preventDefault();
  if (!ui.rdrag) { removeUnder(e); return; }
  ui.rdrag.menu = true;
  finishRightClick();
});
// The page doesn't scroll, so the wheel zooms about the pointer (docs/HUD.md decision 3).
// Line and page deltas (Firefox's wheel) are scaled to pixels.
el.canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  ui.wheel = (ui.wheel || 0) + e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
  if (Math.abs(ui.wheel) < 40) return;
  const rect = el.canvas.getBoundingClientRect();
  zoomStep(ui.wheel < 0 ? 1 : -1, e.clientX - rect.left, e.clientY - rect.top);
  ui.wheel = 0;
}, { passive: false });
el.canvas.addEventListener('focus', () => { ui.focused = true; draw(); });
el.canvas.addEventListener('blur', () => { ui.focused = false; draw(); });
// Keys on the board come from the binding table (controls.mjs); the conditions that are not
// about the key itself (zoomed, the phase) stay here.
el.canvas.addEventListener('keydown', (e) => {
  if (matches('turn-view', e)) {
    e.preventDefault();
    const step = board.turnView();
    el.boardStatus.textContent = board.status().active ? `3D view: ${Math.round(board.camera().yaw)} degrees.` : `View quarter ${step + 1} of 4. Props keep the original painted side.`;
    return;
  }
  if (matches('zoom-in', e)) { e.preventDefault(); zoomStep(1); return; }
  if (matches('zoom-out', e)) { e.preventDefault(); zoomStep(-1); return; }
  if (matches('zoom-fit', e)) { e.preventDefault(); fitView(); return; }
  const pans = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] };
  if (matches('pan', e) && board.camera().zoom !== 1) {
    e.preventDefault();
    if (board.panBy(pans[e.key][0] * 80, pans[e.key][1] * 80)) el.boardStatus.textContent = 'Moved the view.';
    return;
  }
  if (state.phase !== 'build') return;
  const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (matches('move-cursor', e)) {
    e.preventDefault();
    const g = state.venue.grid;
    ui.cursor = {
      x: Math.min(g.w - 1, Math.max(0, ui.cursor.x + moves[e.key][0])),
      y: Math.min(g.h - 1, Math.max(0, ui.cursor.y + moves[e.key][1])),
    };
    ui.hover = null;
    board.follow(ui.cursor.x, ui.cursor.y);
    el.boardStatus.textContent = describeTile(ui.cursor);
    draw();
  } else if (matches('place', e)) {
    e.preventDefault();
    // Space waits for its release: held with a drag it moves the view instead (see panKeys).
    if (e.key === ' ') { if (!e.repeat) ui.space = { dragged: false }; return; }
    placeFromKeys();
  } else if (matches('remove', e)) {
    e.preventDefault();
    removeAt(ui.cursor);
    el.boardStatus.textContent = describeTile(ui.cursor);
  } else if (matches('rotate', e)) {
    e.preventDefault();
    rotate();
  } else if (matches('bulldoze', e)) {
    e.preventDefault();
    toggleBulldoze();
  }
});

function placeFromKeys() {
  const tile = ui.cursor;
  if (placeAt(tile) || ui.tool === 'select' || ui.tool === 'bulldoze') el.boardStatus.textContent = describeTile(tile);
}

// Space+drag pans (the common convention); a Space tap still places or inspects at the cursor.
el.canvas.addEventListener('keyup', (e) => {
  if (e.key !== ' ' || !ui.space) return;
  const { dragged } = ui.space;
  ui.space = null;
  e.preventDefault();
  if (!dragged && state.phase === 'build' && el.win.hidden && el.menu.hidden) placeFromKeys();
});
el.canvas.addEventListener('blur', () => { ui.space = null; });

function rotate() {
  ui.rot = (ui.rot + 1) % 4;
  const r = $('#rot-label'); if (r) r.textContent = `faces ${FACING[ui.rot]}`;
  const g = $('#rot-glyph'); if (g) g.textContent = ARROWS[ui.rot];
  el.boardStatus.textContent = `Rotation: facing ${FACING[ui.rot]}.`;
  draw();
}

function selectSettlementPage(name, { focus = false } = {}) {
  const root = el.winBody.querySelector('.settlement-ledger');
  if (!root) return;
  const buttons = [...root.querySelectorAll('[data-settlement-page]')];
  const panels = [...root.querySelectorAll('[data-settlement-panel]')];
  if (!buttons.some(button => button.dataset.settlementPage === name)) return;
  buttons.forEach(button => {
    const selected = button.dataset.settlementPage === name;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected && focus) button.focus();
  });
  panels.forEach(panel => { panel.hidden = panel.dataset.settlementPanel !== name; });
}

el.win.addEventListener('click', event => {
  const preset = event.target.closest('[data-camera-preset]'), orbit = event.target.closest('[data-camera-orbit]');
  const settlementPage = event.target.closest('[data-settlement-page]');
  if (settlementPage) selectSettlementPage(settlementPage.dataset.settlementPage);
  if (preset && !preset.disabled) board.preset(preset.dataset.cameraPreset);
  if (orbit && !orbit.disabled) {
    const c = board.camera(), direction = orbit.dataset.cameraOrbit;
    board.setCamera({ yaw: c.yaw + (direction === 'left' ? -15 : direction === 'right' ? 15 : 0), pitch: c.pitch + (direction === 'up' ? 10 : direction === 'down' ? -10 : 0) });
  }
  if (preset || orbit) updateZoomButtons();
});
el.win.addEventListener('keydown', event => {
  const current = event.target.closest('[data-settlement-page]');
  if (!current || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const buttons = [...current.closest('[role="tablist"]').querySelectorAll('[data-settlement-page]')];
  const index = buttons.indexOf(current);
  const next = event.key === 'Home' ? buttons[0] : event.key === 'End' ? buttons.at(-1)
    : buttons[(index + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
  event.preventDefault();
  selectSettlementPage(next.dataset.settlementPage, { focus: true });
});

$('#zoom-in').addEventListener('click', () => zoomStep(1));
$('#zoom-out').addEventListener('click', () => zoomStep(-1));
$('#zoom-fit').addEventListener('click', fitView);
$('#renderer-btn').addEventListener('click', () => { cancelLotGesture(); const enabled = !board.status().enabled; rememberRendererPreference(enabled); void board.setEnabled(enabled); });
$('#turn-view').addEventListener('click', () => {
  const step = board.turnView();
  el.boardStatus.textContent = board.status().active ? `3D view: ${Math.round(board.camera().yaw)} degrees.` : `View quarter ${step + 1} of 4. Props keep the original painted side.`;
});

// ---------------------------------------------------------------------------
// Panel events

// Click and Enter book the same way; the Build card then confirms what was booked, and Back
// returns to booking before anything is paid.
function bookDeal(target, action) {
  if (!act(action) || state.phase !== 'build') return;
  const name = artistFor(state.booking.artistId).name;
  const deal = state.booking.deal === 'door' ? 'a door deal' : state.booking.deal === 'sponsor' ? 'a sponsored show' : `a ${money(quotedAsk())} guarantee`;
  // The confirmation is a board toast that fades, so it never grows the card plate (FOH-QA-015);
  // Back's label keeps the 'nothing is paid' line in Build, and Promote's lede states it beside
  // Open doors, where the money is spent.
  el.boardStatus.textContent = BOOKED_TEXT.booked.replace('{act}', name).replace('{deal}', deal);
}

function onAct(e) {
  const target = e.target.closest('[data-act]');
  if (!target || target.disabled) return;
  const a = target.dataset.act;
  if (a === 'advisory-open') { openAdvisory(target); return; }
  if (a === 'advisory-refresh') { refreshAdvisory(); return; }
  if (a === 'advisory-review') { reviewAdvisory(target.dataset.advisoryCategory); return; }
  if (a === 'advisory-back') { const opener = advisoryReturn; advisoryReturn = null; openAdvisory(opener, { returning: true }); return; }
  if (a === 'stages-open') { openStages(target); return; }
  if (a === 'lineup-open') { openLineup(target); return; }
  if (a === 'lineup-slot') { lineupSelect(target.dataset.slot); return; }
  if (a === 'lineup-pick') { lineupPick(target.dataset.artist); return; }
  if (a === 'lineup-clear') { lineupPick(null); return; }
  if (a === 'lineup-suggest') { lineupSuggest(); return; }
  if (a === 'lineup-reset') { lineupDraft([]); return; }
  if (a === 'stage-select') {
    ui.mounted = null;
    if (act({ type: 'chooseSideAct', artistId: $('#stage-side-select').value })) { openStages($('#stage-bill')); $('#stage-side-select')?.focus(); }
    return;
  }
  if (a === 'seating-open') { openSeating(target); return; }
  if (a === 'cost-page') { const ledger = target.closest('.ledger'); ledger.querySelectorAll('[data-cost-group]').forEach(row => { row.hidden = row.dataset.costGroup !== target.dataset.cost; }); ledger.querySelectorAll('[data-act="cost-page"]').forEach(button => button.setAttribute('aria-pressed', String(button === target))); return; }
  if (a === 'room-open') { openSeating(target); $('#win [data-tab-name="Room"]')?.click(); return; }
  if (a === 'held-run-open') { openHeldRun(target); return; }
  if (a === 'held-run-sign') {
    const overnight = target.dataset.overnight;
    if (act({ type: 'acceptSettlement', cancelRemaining: target.dataset.cancel === 'true', ...(overnight ? { overnight } : {}), at: new Date().toISOString() })) { closeWindow(); focusHeading(); }
    return;
  }
  if (a === 'vendor-plan') {
    if (act({ type: 'chooseVendorPlan', plan: target.dataset.plan })) document.querySelector(`[data-act="vendor-plan"][data-plan="${target.dataset.plan}"]`)?.focus();
    return;
  }
  if (a === 'overnight-plan') {
    ui.overnightPlan = target.dataset.plan;
    openWeekend(win.opener);
    el.winBody.querySelector(`[data-plan="${target.dataset.plan}"]`)?.focus();
    return;
  }
  if (a === 'ticketing-open') { openTicketing(target); return; }
  if (a === 'ticketing-plan') {
    if (act({ type: 'setPromotion', ticketing: { version: 1, plan: target.dataset.plan } })) { openTicketing($('#ticketing-settings')); el.winBody.querySelector('[role=tab][aria-selected=true]')?.focus(); }
    return;
  }
  if (a === 'site-equipment-open') { openSiteEquipment(target); return; }
  if (a === 'equipment-open') { equipmentPage = 0; openEquipment(target); return; }
  if (a === 'window-part') { paginateCompactWindow(Number(target.dataset.step)); const button = el.winFoot.querySelector(`[data-step="${target.dataset.step}"]`); (button.disabled ? el.winFoot.querySelector('button:not(:disabled)') : button)?.focus(); return; }
  if (a === 'equipment-page') { equipmentPage += Number(target.dataset.step); openEquipment(el.menuBtn); el.winBody.querySelector('[role=tab][aria-selected=true]')?.focus(); return; }
  if (['equipment-enable', 'equipment-capital', 'equipment-assign'].includes(a)) {
    const action = a === 'equipment-enable' ? { type: 'enableEquipment' }
      : a === 'equipment-assign' ? { type: 'assignEquipment', assetId: target.dataset.owned === 'yes' ? equipmentFor(state).assets[0]?.id : null }
      : { type: 'equipment', command: { id: target.dataset.transaction, kind: target.dataset.command, family: 'small-pa', assetId: equipmentFor(state).assets[0]?.id } };
    if (act(action)) { equipmentPage = 0; openEquipment(el.menuBtn); el.winBody.querySelector('[role=tab][aria-selected=true]')?.focus(); }
    return;
  }
  if (a === 'development') { openDevelopment(target); return; }
  if (a === 'research-enable' || a === 'research-command') {
    if (act(a === 'research-enable' ? {type:'enableResearch'} : {type:'research',command:{kind:target.dataset.command,project:target.dataset.project}})) {
      openDevelopment(el.menuBtn); el.winBody.querySelector('[role=tab][aria-selected=true]')?.focus();
    }
    return;
  }
  if (a === 'camera-open') { openCamera(target); return; }
  if (a === 'renderer-toggle') { cancelLotGesture(); const enabled = !board.status().enabled; rememberRendererPreference(enabled); void board.setEnabled(enabled); return; }
  if (a === 'renderer-retry') { cancelLotGesture(); rememberRendererPreference(true); void board.retry(); return; }
  if (a === 'camera-mode') { ui.cameraMode = !ui.cameraMode; target.setAttribute('aria-pressed', String(ui.cameraMode)); target.textContent = `Drag camera while placing: ${ui.cameraMode ? 'on' : 'off'}`; return; }
  if (a === 'deal') bookDeal(target, dealAction(target.dataset.artist, target.dataset.deal, target.dataset.second));
  else if (a === 'suggest-tool' && state.phase === 'build') { if (toolOffered(target.dataset.tool)) pickTool(target.dataset.tool); }
  else if (a === 'promo-repeat' && state.phase === 'promote') {
    const hint = promoteSuggestion(state, prefs);
    if (hint && act({ type: 'setPromotion', price: hint.price, ads: hint.ads }, { quiet: true })) { say(SUGGEST_TEXT.applied); $('#price')?.focus(); }
  }
  else if (a === 'venue' || a === 'nights') {
    // The Book panel lists the room's own acts and nights, so it is rebuilt; focus
    // returns to the button that was pressed.
    const again = `[data-act="${a}"][data-${a}="${target.dataset[a]}"]`;
    ui.mounted = null;
    if (a === 'venue') act({ type: 'chooseVenue', venueId: target.dataset.venue });
    else { state.booking.nights = Number(target.dataset.nights); delete state.booking.run; render(); }
    const button = el.panel.querySelector(again);
    if (button) button.focus();
  }
  else if (a === 'mode') {
    // A new game erases this one, so a game with any progress asks for a second press.
    const mode = target.dataset.mode;
    if ((state.history.length || state.phase !== 'book') && ui.confirmMode !== mode) {
      resetModeButtons();
      ui.confirmMode = mode;
      target.textContent = 'Press again to erase this game';
      return;
    }
    resetModeButtons();
    state = mode === 'career' ? createGame(state.seed) : createGame(state.seed, { mode, scenario: 'wet-lot' });
    resetHistory();
    resetCamera();
    ui.mounted = null;
    persist();
    render();
    setMenu(false);
  }
  else if (a === 'rotate') rotate();
  else if (a === 'locate-incident') locateIncident();
  else if (a === 'lot-details') openWindow('lot', 'Lot details', lotDetailsHtml(), target);
  else if (a === 'deal-help') openWindow('deals', 'Deal terms', dealHelpHtml(), target);
  else if (a === 'set-time') openWindow('set-time', 'Set time', setTimeHtml(setTimeFor(state)), target);
  else if (a === 'open-settlement') openSettlement(target);
  else if (a === 'last-sheet') openSettlement(target, { signed: true });
  else if (a === 'history') openWindow('history', `Show history (${state.history.length})`, historyHtml(), target, { scrolls: true });
  else if (a === 'select') selectTool();
  else if (a === 'bulldoze') toggleBulldoze();
  else if (a === 'undo') undoLayout();
  else if (a === 'redo') redoLayout();
  else if (a === 'fence') {
    const i = state.venue.objects.findIndex((o) => o.type === 'fence');
    if (i >= 0) act({ type: 'remove', index: i });
    else act({ type: 'place', object: { type: 'fence', x: 0, y: 0, rot: 0 } });
  } else if (a === 'starter') {
    if (act({ type: 'setLayout', objects: [...venueSpec(state.venue).starter.filter(o => !roomProfileFor(state.venue)?.houseLights || o.type !== 'lights'), ...(festivalSupportFor(state.venue) ? D.FESTIVAL_SUPPORT_LAYOUT : [])] }, { quiet: true })) say('Placed the suggested layout. Change anything you like.');
  } else if (a === 'clear-lot') {
    if (!state.venue.objects.length) { say('The lot is already clear.'); return; }
    openWindow('clear', 'Clear the layout?', '<p>Remove all ' + state.venue.objects.length + ' placed objects? Undo can restore this layout while you remain in Build.</p>', target,
      { foot: '<button type="button" data-win="close">Cancel</button><button type="button" class="primary" data-act="confirm-clear">Clear all objects</button>' });
  } else if (a === 'confirm-clear' && win.kind === 'clear' && state.phase === 'build') {
    closeWindow();
    if (act({ type: 'setLayout', objects: [] }, { quiet: true })) say('Cleared the lot. Undo restores the layout.');
  } else if (a === 'remove-selected' && win.kind === 'selection' && state.phase === 'build') {
    const index = ui.selection;
    closeWindow();
    if (index !== null && state.venue.objects[index]) act({ type: 'remove', index });
  } else if (a === 'remove') {
    const i = Number(target.dataset.index);
    const type = state.venue.objects[i] && state.venue.objects[i].type;
    if (act({ type: 'remove', index: i }, { quiet: true }) && type) say(`Removed the ${inline(type)}.`);
  } else if (a === 'back') {
    // Promote's Back can carry the Exit tool into Build when exits cap the show; it picks, never places.
    if (state.phase === 'promote' && target.dataset.tool) ui.pendingTool = target.dataset.tool;
    if (!act({ type: 'back' })) ui.pendingTool = null;
  }
  else if (a === 'confirm-build') act({ type: 'confirmBuild' });
  else if (a === 'confirm-promo') {
    const services = liveServicesOn();
    const opened = { artistId: state.booking.artistId, deal: state.booking.deal, price: state.promotion.price, ads: { ...state.promotion.ads } };
    // Remembered only once the player opens the doors, so an abandoned plan is never suggested.
    if (act({ type: 'confirmPromotion', services, ...(services && state.venue.id === 'lot' ? { flow: 1 } : {}), pilot: lotNightSlice && !services })) updatePrefs(rememberAct(prefs, opened.artistId, opened));
  }
  else if (a === 'skip') skipToIncident();
  else if (a === 'skip-curfew') skipToCurfew();
  else if (a === 'show-play') toggleShowPause();
  else if (a === 'show-speed') setShowSpeedTo(Number(target.dataset.speed));
  else if (a === 'live-settings' && state.phase === 'promote') {
    const access = liveAccessFor(state), placed = evaluateVenue(state.venue);
    const lot = state.venue.id === 'lot', crew = liveCrewFor(state);
    openWindow('live-settings', 'Live services', `<label class="live-optin"><input id="live-services" type="checkbox" data-input="services" ${liveServicesOn() ? 'checked' : ''} /> Run live arrivals and bar queues</label>
      <p>${crew > 1 ? `Send each of your ${crew} workers to admission or the bar${stagePlanFor(state) ? ', for either stage' : ''}.` : 'Move one bar worker to admission and back.'} ${lot ? "Served demand, lost sales and ticket refunds change this show's settlement." : "Bar sales and the entry score come from the live queues; tickets settle on this room's own sale rules."} On by default for new bookings; needs a bar or bar tent.</p>
      ${lot ? `<p>Connected gates ${access.usableGates}/${placed.gates} · exits ${access.usableExits}/${placed.exits} · bars ${access.usableBars}/${placed.bars}. Keep a path to the main floor. After service closes, finish guest departure before settlement.</p>` : `<p>Gates ${placed.gates} · bars ${placed.bars} · bar tents ${placed.barTents || 0}. Each gate admits ${D.GATE_RATE} guests a minute.</p>`}
      <p>${liveArrivalPlan(state).label} over ${liveArrivalPlan(state).minutes} minutes. ${festivalLineupFor(state) ? 'The clock runs the whole day from 12:00, and day acts bring their own crowd. ' : ''}It starts paused; your choice is saved with this show.</p><p>Blue: admission queue. Gold: bar queue. Orange: worker. Grey: departing admission guests. Up to 180 guest samples illustrate the totals; bar customers are already admitted.</p>`, target, { foot: '<button data-win="close">Done</button>' });
  }
  else if (a === 'food-settings' && state.phase === 'promote') {
    openWindow('food-settings', 'Facilities', facilitySettings(), target, { foot: '<button data-win="close">Done</button>' });
    $('#food-plan').value = state.promotion.foodPlan || '';
    updateFacilitySettings();
  }
  else if (a === 'sanitation-receipt') {
    const service = liveServicesFor(state);
    if (service?.sanitation) openWindow('sanitation-receipt', 'Facilities', sanitationDetails(service.sanitation, service.minute), target, { foot: state.phase === 'settle' || state.phase === 'done' ? '<button data-act="food-back">Back to settlement</button>' : '<button data-win="close">Done</button>' });
  }
  else if (a === 'food-receipt') {
    const food = liveServicesFor(state)?.food;
    if (food) openWindow('food-receipt', 'Food vendor', foodDetails(food), target, { foot: state.phase === 'settle' || state.phase === 'done' ? '<button data-act="food-back">Back to settlement</button>' : '<button data-win="close">Done</button>' });
  }
  else if (a === 'food-back') openSettlement($('#open-settlement'), { signed: state.phase === 'done' });
  else if (a === 'live-worker') act({ type: 'assignLiveWorker', station: target.dataset.station,
    ...(target.dataset.stage ? { stage: target.dataset.stage } : {}), ...(target.dataset.stage && ui.liveWorker !== null ? { worker: ui.liveWorker } : {}) });
  else if (a === 'live-play' && ui.play?.live) { stopPlayback(); ui.play.paused = !ui.play.paused; ui.play.last = performance.now(); updateLiveServices(); if (!ui.play.paused) loop(); }
  else if (a === 'live-step') stepLive(ui.services.minute + 5);
  else if (a === 'live-next') stepLive(ui.services.departure?.active ? liveEndMinute(state) : state.show.responseId ? liveClockFor(state).closeAt : liveIncidentMinute(state));
  else if (a === 'choose-crew') chooseDoorCrew(target.dataset.choice);
  else if (a === 'respond') respond(target.dataset.response);
  else if (a === 'accept') act({ type: 'acceptSettlement', at: new Date().toISOString() });
  else if (a === 'next') act({ type: 'nextShow' });
  else if (a === 'retry') act({ type: 'retry' });
  if (['deal', 'back', 'confirm-build', 'confirm-promo', 'accept', 'next', 'retry'].includes(a)) focusHeading();
}
el.panel.addEventListener('click', onAct);
el.win.addEventListener('click', (e) => {
  if (e.target === el.win || e.target.closest('[data-win="close"]')) { closeWindow(); return; }
  onAct(e);
});

el.panel.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.input === 'price') act({ type: 'setPromotion', price: Number(t.value) }, { quiet: true });
  else if (t.dataset.input === 'seat') act({ type: 'setPromotion', seatPrice: Number(t.value) }, { quiet: true });
  else if (t.dataset.input === 'ad') act({ type: 'setPromotion', ads: { [t.dataset.channel]: Number(t.value) } }, { quiet: true });
});

el.win.addEventListener('change', e => {
  if (e.target.dataset.input === 'equipment-model') { siteEquipmentType = e.target.value; openSiteEquipment(el.menuBtn); el.winBody.querySelector('[data-input=equipment-model]')?.focus(); return; }
  if (e.target.dataset.input === 'services') act({ type: 'setPromotion', services: e.target.checked }, { quiet: true });
  else if (e.target.dataset.input === 'food-plan') act({ type: 'setPromotion', foodPlan: e.target.value || null }, { quiet: true });
  else if (e.target.dataset.input === 'sanitation') {
    const enabled = $('#sanitation-enabled').checked;
    const sanitation = enabled ? { version: 1, cleaner: $('#sanitation-cleaner').checked,
      utilities: $('#sanitation-utilities').checked, preference: $('#sanitation-preference').checked } : null;
    act({ type: 'setPromotion', sanitation }, { quiet: true }); updateFacilitySettings();
  }
});

el.panel.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.input === 'services') act({ type: 'setPromotion', services: t.checked }, { quiet: true });
  else if (t.dataset.input === 'live-crew') { ui.liveWorker = t.value === '' ? null : Number(t.value); updateLiveServices(); }
  else if (t.dataset.input === 'live-speed' && ui.play?.live) { ui.play.speed = Number(t.value); ui.play.last = performance.now(); }
  else if (t.dataset.input === 'tool') pickTool(t.value);
  else if (t.dataset.input === 'clear') {
    ui.showClear = t.checked;
    if (prefs.suggest) updatePrefs(rememberRoom(prefs, state.venue.id, { sightlines: t.checked }));
    updateBuildSuggest();
    draw();
  }
});

function pickTool(type) {
  if (type !== ui.tool) clearRefusal();
  ui.selection = null;
  ui.tool = type;
  ui.placeTool = type;
  ui.buildSuggest = false;
  document.querySelectorAll('input[name="tool"]').forEach((input) => { input.checked = input.value === type; });
  const outlined = hasPlacementRule(type) && prefs.hints.legalTiles < 3;
  el.boardStatus.textContent = `Placing: ${label(type)}.${outlined ? ` ${SUGGEST_TEXT.legalTiles}` : ''}`;
  if (outlined) updatePrefs(bumpHint(prefs, 'legalTiles'));
  if (prefs.suggest && state.phase === 'build') updatePrefs(rememberRoom(prefs, state.venue.id, { lastTool: type }));
  updateBuild();
  draw();
}

// ---------------------------------------------------------------------------
// Phone tabs (docs/HUD.md decision 12): on a narrow screen the groups marked data-tab share
// one space, one tab at a time, so the bottom sheet and the windows never scroll. On wider
// screens every group shows and the tab bar is removed.

const phoneQuery = window.matchMedia('(max-width: 680px)');
const shortWindowQuery = window.matchMedia('(max-height: 760px)');
ui.tabs = { ...prefs.phone.tabs };

function setSheetSize(size) {
  document.body.dataset.sheetSize = size;
  const hud = HUD_PHASES.includes(state.phase);
  const collapsed = phoneQuery.matches && hud && size === 'collapsed';
  el.panel.inert = collapsed;
  $('#sheet-controls').hidden = !hud;
  $('#sheet-expand').setAttribute('aria-expanded', String(size === 'expanded'));
  $('#sheet-expand').setAttribute('aria-label', size === 'expanded' ? 'Reduce controls' : 'Expand controls');
  $('#sheet-collapse').setAttribute('aria-expanded', String(!collapsed));
  $('#sheet-collapse').setAttribute('aria-label', collapsed ? 'Show controls' : 'Hide controls');
  $('#sheet-expand').textContent = size === 'expanded' ? '↙' : '↗';
  $('#sheet-collapse').textContent = collapsed ? '↑' : '↓';
  queueLayout();
}

$('#sheet-expand').addEventListener('click', () => setSheetSize(document.body.dataset.sheetSize === 'expanded' ? 'peek' : 'expanded'));
$('#sheet-collapse').addEventListener('click', () => setSheetSize(document.body.dataset.sheetSize === 'collapsed' ? 'peek' : 'collapsed'));
// Only the handle owns the gesture, so a slider, tab or board drag cannot resize the sheet.
let sheetStart = null;
$('#sheet-grip').addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
$('#sheet-grip').addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  sheetStart = event.clientY;
  event.currentTarget.setPointerCapture(event.pointerId);
});
$('#sheet-grip').addEventListener('pointerup', (event) => {
  if (sheetStart === null || !event.isPrimary) return;
  const delta = event.clientY - sheetStart;
  sheetStart = null;
  if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  if (Math.abs(delta) < 35) return;
  setSheetSize(delta < 0 ? 'expanded' : 'collapsed');
});
$('#sheet-grip').addEventListener('pointercancel', () => { sheetStart = null; });

function syncTabs(root, key, pick) {
  const old = root.querySelector(':scope > .tabbar, .tabbar');
  if (old) old.remove();
  const all = [...root.querySelectorAll('[data-tab]')];
  all.forEach((g) => { g.classList.remove('tab-off'); g.removeAttribute('role'); g.removeAttribute('aria-labelledby'); });
  const groups = all.filter((g) => !g.hidden);
  const names = [...new Set(groups.map((g) => g.dataset.tab))];
  const compactSettlement = root === el.winBody && win.kind === 'settlement' && shortWindowQuery.matches;
  if ((!phoneQuery.matches && !compactSettlement && !root.querySelector('[data-always-tabs]')) || names.length < 2) return;
  if (pick) ui.tabs[key] = pick;
  const current = names.includes(ui.tabs[key]) ? ui.tabs[key] : names[0];
  const bar = document.createElement('div');
  bar.className = 'tabbar';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Sections');
  names.forEach((name, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `tab-${key.replace(/\W/g, '-')}-${i}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(name === current));
    tab.tabIndex = name === current ? 0 : -1;
    tab.dataset.tabName = name;
    tab.textContent = name;
    bar.append(tab);
    groups.filter((g) => g.dataset.tab === name).forEach((g) => {
      if (key === 'win:advisory') { g.id = `advisory-panel-${name.toLowerCase()}`; tab.setAttribute('aria-controls', g.id); }
      g.setAttribute('role', 'tabpanel');
      g.setAttribute('aria-labelledby', tab.id);
      g.classList.toggle('tab-off', name !== current);
    });
  });
  const keep = (name) => { if (root === el.panel && TAB_PHASES.includes(key)) updatePrefs(rememberTab(prefs, key, name)); };
  bar.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (!tab) return;
    keep(tab.dataset.tabName);
    syncTabs(root, key, tab.dataset.tabName);
    const again = root.querySelector(`.tabbar [data-tab-name="${CSS.escape(tab.dataset.tabName)}"]`);
    if (again) again.focus();
  });
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = names.indexOf(current);
    const next = names[(i + (e.key === 'ArrowRight' ? 1 : names.length - 1)) % names.length];
    keep(next);
    syncTabs(root, key, next);
    const again = root.querySelector(`.tabbar [data-tab-name="${CSS.escape(next)}"]`);
    if (again) again.focus();
  });
  const first = groups[0];
  (first.parentElement === root ? first : first.parentElement).before(bar);
  if (root === el.winBody && ['equipment', 'site-equipment', 'ticketing', 'held-run', 'seating', 'stages', 'set-time', 'deals', 'advisory'].includes(win.kind)) paginateCompactWindow();
}

shortWindowQuery.addEventListener('change', () => {
  if (!el.win.hidden) syncTabs(el.winBody, `win:${win.kind}`);
});
phoneQuery.addEventListener('change', () => {
  setSheetSize('peek');
  syncTabs(el.panel, state.phase);
  if (!el.win.hidden) syncTabs(el.winBody, `win:${win.kind}`);
});

// ---------------------------------------------------------------------------
// Windows: a document the player opens on purpose, over the dimmed board. Escape, the
// Close button or a click outside closes it, and focus goes back to what opened it.

const win = { kind: null, opener: null };
let advisoryReturn = null;
function advisoryBackButton(compact = false) {
  return `<button type="button" data-act="advisory-back" aria-label="Back to advisory">${compact ? 'Advisory' : 'Back to advisory'}</button>`;
}

function currentAdvice() {
  return advisoryFor(state, {
    incidentPrompt: state.phase === 'show' && !$('#incident-box')?.hidden ? $('#incident-title')?.textContent : null,
    liveServicesEnabled: liveServicesOn(),
  });
}

function advisoryHtml(model) {
  const page = (name, section, category) => `<section class="advisory-page" data-tab="${name}" data-always-tabs>
    <p class="advisory-context">${model.previous ? 'Last show' : esc(state.phase === 'settle' ? 'Awaiting signature' : model.phase)} · ${esc(model.venue)}</p>
    ${name === 'Overview' ? `<span class="meta-label">Current priority · ${category}</span>` : ''}
    <h3>${esc(section.title)}</h3><p class="advisory-detail">${esc(section.detail)}</p>
    ${section.rows.length ? `<dl class="advisory-evidence">${section.rows.map(r => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`).join('')}</dl>` : ''}
    ${section.lock ? `<p class="advisory-lock">${esc(section.lock)}</p>` : ''}
    ${section.action ? `<button type="button" class="primary" data-act="advisory-review" data-advisory-category="${category}">${esc(section.action.label)}</button>` : ''}
  </section>`;
  return page('Overview', model.priority, model.priority.category) + Object.entries(model.sections).map(([name, section]) => page(name, section, name)).join('');
}

function openAdvisory(opener, { returning = false } = {}) {
  if (!returning) ui.tabs['win:advisory'] = 'Overview';
  advisoryReturn = null;
  const origin = opener && el.menu.contains(opener) ? el.menuBtn : opener;
  openWindow('advisory', 'Advisory desk', advisoryHtml(currentAdvice()), origin,
    { foot: '<button type="button" data-act="advisory-refresh">Refresh advice</button>' });
  if (returning) el.winBody.querySelector('[role="tab"][aria-selected="true"]')?.focus();
}

function refreshAdvisory() {
  if (win.kind !== 'advisory') return;
  const active = document.activeElement;
  const part = el.winBody.querySelector('.advisory-page:not(.tab-off)')?._compactPage || 0;
  const tab = active?.dataset.tabName, category = active?.dataset.advisoryCategory, refresh = active?.dataset.act === 'advisory-refresh';
  el.winBody.innerHTML = advisoryHtml(currentAdvice());
  syncTabs(el.winBody, 'win:advisory');
  if (part && innerHeight <= 560) { el.winBody.querySelector('.advisory-page:not(.tab-off)')._compactPage = part; paginateCompactWindow(); }
  const next = tab ? el.winBody.querySelector(`[data-tab-name="${CSS.escape(tab)}"]`)
    : category ? el.winBody.querySelector(`.advisory-page:not(.tab-off) [data-advisory-category="${CSS.escape(category)}"]`) : refresh ? el.winFoot.querySelector('[data-act="advisory-refresh"]') : null;
  if (category && next && innerHeight <= 560) {
    while (!next.getClientRects().length && el.winFoot.querySelector('[data-step="1"]:not([disabled])')) paginateCompactWindow(1);
  }
  next?.focus();
}

function reviewAdvisory(category) {
  const section = currentAdvice().sections[category];
  if (!section?.action) return;
  const opener = win.opener, target = section.action.target;
  if (target === 'phase') {
    closeWindow();
    focusHeading();
    const control = state.phase === 'show' ? $('#incident-box button:not([disabled])')
      : state.phase === 'promote' ? $('#price') : state.phase === 'build' ? $('#details-btn') : null;
    control?.focus();
    return;
  }
  advisoryReturn = opener;
  if (target === 'deals') openWindow('deals', 'Deal terms', dealHelpHtml(), opener);
  else if (target === 'held-run') openHeldRun(opener);
  else if (target === 'ticketing') openTicketing(opener);
  else if (target === 'seating') openSeating(opener);
  else if (target === 'stages') openStages(opener);
  else if (target === 'lineup') openLineup(opener);
  else if (target === 'settlement') openSettlement(opener, { signed: state.phase === 'done' });
}
// A resize rebuilds an open window only when its compact layout actually changes (the 560px
// height pagination, the phone width, or the settlement's narrow Back button), so the mobile
// URL bar and an on-screen keyboard don't reset it; a paged window just re-pages in place. The
// rebuild keeps scroll, focus and unapplied select choices.
const windowLayoutKey = () => `${innerHeight <= 560}|${innerWidth <= 680}|${innerHeight <= 760}`;
let windowLayout = windowLayoutKey();
window.addEventListener('resize', () => {
  const key = windowLayoutKey(), changed = key !== windowLayout;
  windowLayout = key;
  if (el.win.hidden) return;
  if (!changed) { if (innerHeight <= 560) paginateCompactWindow(0); return; }
  const active = document.activeElement && el.win.contains(document.activeElement) ? document.activeElement : null;
  const focusKey = active ? (active.id ? `#${CSS.escape(active.id)}` : active.dataset.act ? `[data-act="${CSS.escape(active.dataset.act)}"]` : null) : null;
  const scroll = el.winBody.scrollTop;
  const selects = [...el.winBody.querySelectorAll('select')].map((sel, i) => [sel.id || i, sel.value]);
  reopenWindowForLayout();
  const now = [...el.winBody.querySelectorAll('select')];
  for (const [id, value] of selects) {
    const sel = typeof id === 'string' ? now.find(n => n.id === id) : now[id];
    if (sel && [...sel.options].some(o => o.value === value)) sel.value = value;
  }
  el.winBody.scrollTop = scroll;
  if (focusKey) el.win.querySelector(focusKey)?.focus({ preventScroll: true });
});
function reopenWindowForLayout() {
  if (win.kind === 'equipment') openEquipment(win.opener);
  if (win.kind === 'site-equipment') openSiteEquipment(win.opener);
  if (win.kind === 'ticketing') openTicketing(win.opener);
  if (win.kind === 'held-run') openHeldRun(win.opener);
  if (win.kind === 'seating') openSeating(win.opener);
  if (win.kind === 'stages') openStages(win.opener);
  if (win.kind === 'lineup') openLineup(win.opener);
  if (win.kind === 'set-time') openWindow('set-time', 'Set time', setTimeHtml(setTimeFor(state)), win.opener);
  if (win.kind === 'deals') openWindow('deals', 'Deal terms', dealHelpHtml(), win.opener);
  if (win.kind === 'advisory') refreshAdvisory();
}

// wide: the settlement's three columns. scrolls: only show history may scroll (decision 11).
function openWindow(kind, title, html, opener, { foot = '', wide = false, scrolls = false } = {}) {
  cancelLotGesture();
  setMenu(false, { focus: false });
  win.kind = kind;
  win.opener = opener || document.activeElement;
  el.winTitle.textContent = title;
  el.winBody.innerHTML = html;
  if (['equipment', 'site-equipment', 'ticketing', 'held-run', 'seating', 'stages', 'set-time', 'deals', 'advisory'].includes(kind) && innerHeight <= 560) foot = '<button disabled>Back</button><span>Part 1</span><button>More</button>';
  el.winFoot.innerHTML = foot;
  el.winFoot.hidden = !foot;
  el.win.dataset.kind = kind;
  el.win.classList.toggle('wide', wide);
  el.win.classList.toggle('scrolls', scrolls);
  el.win.hidden = false;
  el.winBody.scrollTop = 0;
  syncTabs(el.winBody, `win:${kind}`);
  if (['equipment', 'site-equipment', 'ticketing', 'held-run', 'seating', 'stages', 'set-time', 'deals', 'advisory'].includes(kind)) paginateCompactWindow();
  if (advisoryReturn && kind !== 'advisory' && !el.winFoot.querySelector('[data-act="advisory-back"]')) {
    el.winFoot.insertAdjacentHTML('beforeend', advisoryBackButton(innerHeight <= 560 || kind === 'settlement' && (innerWidth <= 680 || innerHeight <= 760)));
    el.winFoot.hidden = false;
  }
  (el.winFoot.querySelector('.primary') || el.win.querySelector('[data-win="close"]')).focus();
}

// Redraws an open window after a change, keeping focus on the same control when it remains.
function refreshWindow(html) {
  const active = document.activeElement;
  const key = active && el.win.contains(active) && active.dataset.index !== undefined ? Number(active.dataset.index) : null;
  el.winBody.innerHTML = html;
  if (key === null) return;
  const chips = [...el.winBody.querySelectorAll('[data-act="remove"]')];
  const next = chips.find((c) => Number(c.dataset.index) >= key) || chips[chips.length - 1];
  (next || el.win.querySelector('[data-win="close"]')).focus();
}

function closeWindow({ focus = true } = {}) {
  if (el.win.hidden) return;
  el.win.hidden = true;
  advisoryReturn = null;
  win.kind = null;
  el.winBody.innerHTML = '';
  el.winFoot.innerHTML = '';
  if (focus && win.opener && document.contains(win.opener)) win.opener.focus();
  win.opener = null;
}

// ---------------------------------------------------------------------------
// The menu: full screen, the source link, the keys, save and load, the credit.

function resetModeButtons() {
  ui.confirmMode = null;
  // An armed "Start a new game" disarms when the menu closes, so a later single press can't erase.
  if (ui.confirmNew) {
    ui.confirmNew = false;
    const button = el.menu.querySelector('[data-save="new"]');
    if (button) button.textContent = 'Start a new game';
  }
  el.menu.querySelectorAll('[data-act="mode"]').forEach((b) => { b.textContent = b.dataset.label; });
}

function setMenu(open, { focus = true } = {}) {
  if (open === !el.menu.hidden) return;
  if (!open) resetModeButtons();
  if (open) { cancelLotGesture(); $('#menu-art').innerHTML = state.phase !== 'book' && state.booking.deal ? bandArt(state.booking.artistId) : venueArt(state.venue.id); }
  el.menu.hidden = !open;
  el.menuBtn.setAttribute('aria-expanded', String(open));
  if (!focus) return;
  if (open) el.fullscreen.focus();
  else el.menuBtn.focus();
}

el.menuBtn.addEventListener('click', () => setMenu(el.menu.hidden));
el.menu.addEventListener('click', onAct);
$('#mode-note').textContent = `Career climbs from the ${D.VENUES.lot.name}. Sandbox opens every room with ${money(D.SANDBOX_CASH)}. Wet lot: rain is coming, the suggested layout is set, and you have ${money(D.SCENARIO_CASH)}.`;
$('#menu-close').addEventListener('click', () => setMenu(false));
const typing = (target) => !!target.closest('textarea, select, input:not([type="radio"]):not([type="checkbox"]):not([type="button"])');
// Keys anywhere on the page come from the binding table (controls.mjs). An open window takes
// only Escape and its own Tab loop.
document.addEventListener('keydown', (e) => {
  if (!el.win.hidden) {
    if (matches('close', e)) { e.preventDefault(); closeWindow(); return; }
    if (e.key === 'Tab') {
      const stops = [...el.win.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled])')].filter(e => e.getClientRects().length && e.tabIndex >= 0);
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  if (matches('close', e) && !el.menu.hidden) { e.preventDefault(); setMenu(false); return; }
  if (matches('menu', e) && !e.target.closest('input, textarea, select')) { e.preventDefault(); setMenu(el.menu.hidden); return; }
  if (el.menu.hidden && !typing(e.target) && showKey(e)) return;
  if (state.phase !== 'build' || !el.menu.hidden || typing(e.target)) return;
  if (matches('close', e)) { e.preventDefault(); selectTool(); return; }
  if (matches('pick-tool', e)) {
    e.preventDefault();
    const tool = Object.keys(TOOL_LETTERS).find(type => TOOL_LETTERS[type] === e.key.toUpperCase()) || PLACEABLE[Number(e.key) - 1];
    if (toolOffered(tool)) pickTool(tool);
  } else if (matches('undo', e)) {
    e.preventDefault();
    undoLayout();
  } else if (matches('redo', e)) {
    e.preventDefault();
    redoLayout();
  }
});
document.addEventListener('pointerdown', (e) => {
  if (!el.menu.hidden && !el.menu.contains(e.target) && !el.menuBtn.contains(e.target)) setMenu(false, { focus: false });
});

// Show clock keys (controls.mjs show-*): during the show and its wind-down only. A real Space on
// a focused button outside the clock controls still presses that button.
function showKey(e) {
  const play = ui.play;
  if (!play || play.live || !(state.phase === 'show' || windingDown(play))) return false;
  const id = ['show-pause', 'show-slower', 'show-faster', 'show-next'].find((b) => matches(b, e));
  if (!id) return false;
  if (id === 'show-pause' && e.isTrusted && e.target.closest?.('button, a[href], summary, label') && !e.target.closest('.show-clock')) return false;
  e.preventDefault();
  if (id === 'show-pause') toggleShowPause();
  else if (id === 'show-slower') stepShowSpeed(-1);
  else if (id === 'show-faster') stepShowSpeed(1);
  else if (state.phase === 'show') skipToIncident();
  else skipToCurfew();
  return true;
}

function syncFullscreen() {
  const on = !!document.fullscreenElement;
  el.fullscreen.setAttribute('aria-pressed', String(on));
  el.fullscreen.textContent = on ? 'Leave full screen' : 'Full screen';
}
if (!document.documentElement.requestFullscreen) el.fullscreen.hidden = true;
el.fullscreen.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => { /* the browser said no */ });
});
document.addEventListener('fullscreenchange', syncFullscreen);

// ---------------------------------------------------------------------------
// Save and load

function setSaveStatus(text) { el.saveStatus.textContent = text; }

// Export the visible career even when the latest storage write failed.
function currentSaveCode() {
  return window.MixKitSave
    ? window.MixKitSave.encodeCode(JSON.stringify({ ns: D.SAVE_NAMESPACE, v: D.SCHEMA_VERSION, savedAt: new Date().toISOString(), state })) : null;
}

// A save file holds the same save code as text, so a file and a pasted code load alike.
function downloadSave() {
  const code = currentSaveCode();
  if (!code) { setSaveStatus('Nothing saved yet.'); return; }
  const stamp = localDateStamp();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain' }));
  link.download = `front-of-house-save-${stamp}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  setSaveStatus(`Downloaded ${link.download}. Load it with Load a save file in any browser.`);
}

$('#save-file').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let text = '';
  try { text = await file.text(); } catch { text = ''; }
  // A raw save (JSON) loads too, as if it were its code.
  const trimmed = text.trim();
  const code = trimmed.startsWith('{') && window.MixKitSave ? window.MixKitSave.encodeCode(trimmed) : trimmed;
  if (importCode(code)) setSaveStatus(`Loaded ${file.name}.`);
  else setSaveStatus(`${file.name} isn't a Front of House save file. Nothing was changed.`);
});

document.querySelector('.savebar').addEventListener('click', (e) => {
  const target = e.target.closest('[data-save]');
  if (!target) return;
  const kind = target.dataset.save;
  if (kind === 'download') {
    downloadSave();
  } else if (kind === 'export') {
    const code = currentSaveCode();
    el.saveCode.value = code || '';
    el.saveCode.select();
    setSaveStatus(code ? 'Copy this code to move your game to another browser.' : 'Nothing saved yet.');
  } else if (kind === 'forget-prefs') {
    clearPrefs(prefsStorage);
    prefs = defaultPrefs();
    ui.tabs = {};
    syncSuggestToggle();
    rerenderPanel();
    setSaveStatus(SUGGEST_TEXT.forgot);
  } else if (kind === 'import') {
    importCode(el.saveCode.value);
  } else if (kind === 'new') {
    if (!ui.confirmNew) {
      ui.confirmNew = true;
      target.textContent = 'Press again to erase this game';
      setSaveStatus('This erases the current game in this browser.');
      return;
    }
    ui.confirmNew = false;
    target.textContent = 'Start a new game';
    startNewGame();
    setSaveStatus('Started a new game.');
    setMenu(false);
  }
});

// Start new: the only path, with Load a code, that may replace a save this build cannot read.
// The unreadable text was backed up when it was found; the backup is retried here first.
function startNewGame() {
  if (saveLock) {
    if (!saveLock.backup) saveLock.backup = backupSave(saveStorage, D.SAVE_NAMESPACE, saveLock.text);
    saveLock = null;
    showSaveGuard();
  }
  state = createGame(freshSeed());
  resetHistory();
  resetCamera();
  persist();
  stopPlayback();
  ui.play = null;
  ui.mounted = null;
  render();
}

// Checks the code before anything is written, so a bad code can't replace a good save.
// Codes from an older save version are converted with migrateSave (SAVE_FORMAT.md).
function importCode(code) {
  let parsed = null;
  try { parsed = JSON.parse(window.MixKitSave.decodeCode(String(code || '').trim())); } catch { parsed = null; }
  const schema = parsed && parsed.state ? parsed.state.schema : null;
  if (!parsed || parsed.ns !== D.SAVE_NAMESPACE || !Number.isInteger(schema) || schema < 1 || schema > D.SCHEMA_VERSION) {
    setSaveStatus("That code isn't a Front of House save. Nothing was changed.");
    return false;
  }
  let next = null;
  try { next = normalizeState(migrateSave(parsed.state), freshSeed()); } catch { next = null; }
  if (!next || next.schema !== D.SCHEMA_VERSION) {
    setSaveStatus("That code couldn't be read by this version. Nothing was changed.");
    return false;
  }
  state = next;
  if (saveLock) {
    if (!saveLock.backup) saveLock.backup = backupSave(saveStorage, D.SAVE_NAMESPACE, saveLock.text);
    saveLock = null;
    showSaveGuard();
  }
  resetHistory();
  persist();
  stopPlayback();
  ui.play = null;
  ui.mounted = null;
  render();
  setSaveStatus('Loaded the save code.');
  setMenu(false, { focus: !el.menu.hidden });
  return true;
}

// ---------------------------------------------------------------------------
// Automation hooks (the MIXMASH and MarsScape convention)

window.render_game_to_text = () => {
  const held = heldRunFor(state);
  const serviceView = board.info().serviceCrowd;
  const v = evaluateVenue(state.venue);
  const r = settlementFor(state);
  return JSON.stringify({
    game: 'front-of-house',
    opening: document.querySelector('.opening') ? { state: document.querySelector('.opening').dataset.state, seconds: Number(document.querySelector('.opening').dataset.seconds || 0) } : null,
    phase: state.phase,
    build: state.phase === 'build' ? {
      tool: ui.tool, selected: ui.selection === null ? null : state.venue.objects[ui.selection], cursor: ui.cursor,
      coordinates: 'logical tiles; origin at grid minimum; x right, y toward stage front at rotation 0',
      dialog: win.kind, undo: history.undo.length, redo: history.redo.length,
    } : null,
    cash: state.cash,
    deal: state.booking.deal,
    artist: state.booking.artistId,
    offers: state.phase === 'book' ? offersFor(state) : null,
    career: (({ shows, sellouts, venueRep, loyalAct, goalMet, clubUnlocked, nextShowCost, canAffordAShow }) =>
      ({ shows, sellouts, venueRep, loyalAct, goalMet, clubUnlocked, nextShowCost, canAffordAShow }))(careerProgress(state)),
    venue: { objects: state.venue.objects.length, capacity: v.capacity, ready: v.ready, missing: v.missing },
    touring: festivalSupportFor(state.venue) || v.vipDecks || v.busCompounds ? { version: state.venue.support?.version ?? null, vipDecks: v.vipDecks, busCompounds: v.busCompounds, cost: v.vipDeckCost + v.busCompoundCost, notice: state.supportNotice || null } : null,
    room: roomProfileFor(state.venue) || v.delays ? { version: state.venue.profile?.version ?? null, house: v.housePa, ...(v.houseLights ? { houseLights: true, rentedLights: v.rentedLights } : {}), soundCapacity: v.soundCapacity ?? D.PA_COVERAGE[v.paTier] ?? 0, ...(v.delays ? { delays: v.delays, delayTiles: v.delayTiles, delayCost: v.delayCost, delayActive: v.delayActive } : {}), clearTiles: v.clearTiles, blockedTiles: v.blockedTiles, overlayClearTiles: sight().clear.size, overlayBlockedTiles: sight().blocked.size, notice: state.roomNotice || null } : null,
    promotion: state.promotion,
    show: state.show,
    setTime: setTimeFor(state),
    playback: ui.play ? { progress: Number(ui.play.p.toFixed(3)), paused: !!ui.play.paused, after: ui.play.after ? { progress: Number((ui.play.after.progress || 0).toFixed(3)), done: !!ui.play.after.done } : null, settlementHeld: !!ui.holdSettlement,
      ...(ui.play.clock ? { clock: { minute: Number(liveShowMinute(ui.play).toFixed(2)), speed: ui.play.clock.speed, running: !ui.play.clock.paused, userPaused: !!ui.play.userPaused, incidentMinute: Number(ui.play.atMinute.toFixed(2)), endMinute: ui.play.endMinute, minutes: playMinutes(ui.play), startsAt: playClock(ui.play, 0) } } : {}) } : null,
    crowd: crowdNow(),
    services: liveServicesFor(state),
    serviceView: serviceView ? { coordinates: 'logical tiles; admission samples outside the grid', totals: serviceView.totals, shown: serviceView.shown, worker: serviceView.worker, representative: serviceView.representative, transitions: serviceView.transitions, diagnostic: serviceView.diagnostic } : null,
    stages: state.venue.id === 'festival' ? { terms: stagePlanFor(state), bookingPolicy: festivalPolicyFor(state), eligibleOpeners: state.phase === 'book' ? stageOpenersFor(state) : null, forecast: state.phase === 'promote' ? stageForecastFor(state) : null, receipt: r?.stageAccounts || null, notice: state.stagesNotice || null, lineup: festivalLineupFor(state), lineupEffects: lineupEffectsFor(state) } : null,
    zones: festivalZonesPolicyFor(state) || state.zonesNotice ? { terms: festivalZonesPolicyFor(state), site: festivalZonesFor(state), forecast: state.phase === 'promote' ? zonesForecastFor(state) : null, receipt: r?.zones || null, notice: state.zonesNotice || null } : null,
    seating: seatingPlanFor(state) ? { terms: seatingPlanFor(state), forecast: state.phase === 'promote' ? seatingForecastFor(state) : null, receipt: r?.seating || null, notice: state.seatingNotice || null } : null,
    heldRun: held ? { terms: held.terms, feeEach: held.feeEach, completedNights: state.show ? state.show.night - (['settle', 'done'].includes(state.phase) ? 0 : 1) : 0, cancellationAfterCurrentNight: state.show ? { remaining: held.remaining, penalty: held.penalty } : null, cancelled: state.show?.cancelled === true, notice: state.runNotice || null } : null,
    weekend: editionFor(state) ? { ...editionFor(state), effects: lineupEffectsFor(state)?.carry || null, tomorrow: state.phase === 'settle' ? advanceDay(state, D.FEST_WEEKEND.overnight[ui.overnightPlan] ? ui.overnightPlan : D.FEST_WEEKEND.defaultOvernight) : null, totals: weekendSettlement(state), notice: state.editionNotice || null } : (state.editionNotice ? { notice: state.editionNotice } : null),
    ticketing: state.venue.id === 'club' ? { terms: ticketingPlanFor(state), forecast: state.phase === 'promote' ? ticketingForecastFor(state) : null, receipt: r?.ticketing || null, notice: state.ticketingNotice || null } : null,
    equipment: state.equipment ? { assets: equipmentFor(state).assets, deployment: equipmentPlanFor(state), journal: careerLedgerFor(state), notice: state.equipmentNotice || null } : null,
    development: state.research ? { ...researchFor(state), booked: researchEffectsFor(state).learned } : null,
    settlement: r ? { attendance: r.attendance, satisfaction: r.satisfaction, net: r.net, result: r.result, doorRush: r.doorRush } : null,
    history: state.history.length,
    suggestions: suggestionsSnapshot(),
  });
};

// What the suggestions show now, for the smoke rail; reading it changes nothing.
function suggestionsSnapshot() {
  const legal = legalSet();
  return {
    enabled: prefs.suggest,
    book: state.phase === 'book' ? bookSuggestions(state, prefs, (id, deal) => dealAction(id, deal)) : null,
    build: state.phase === 'build' ? { weakest: buildSuggestion(state, prefs), shown: !!buildHint(), ringed: [...el.panel.querySelectorAll('.tools-plate label.tile.ring input')].map((i) => i.value), pickExit: !!$('#pick-exit'), legalTiles: legal ? legal.size : null } : null,
    promote: state.phase === 'promote' ? promoteSuggestion(state, prefs) : null,
    incident: state.phase === 'show' ? incidentSuggestion(state, prefs) : null,
    next: state.phase === 'done' ? nextShowPreview(state) : null,
  };
}
// Controller (controls.mjs, PAD_BINDINGS). Each button sends the key its binding names, so the
// pad obeys the same phases and window rules as the keyboard. Polled once a frame only while a
// pad is connected; with none connected nothing runs.
const pad = { raf: 0, held: new Map(), presses: 0, connected: false };
const PAD_REPEAT = { delay: 320, every: 120 };
const PAD_REPEATS = new Set(['up', 'down', 'left', 'right', 'lt', 'rt']);
const PAD_AXES = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] };
function padFocusables() {
  const scope = document.querySelector('.opening') || (!el.win.hidden ? el.win : !el.menu.hidden ? el.menu : document);
  return [...scope.querySelectorAll('button:not([disabled]), a[href], summary, label.button, input:not([disabled]):not([type="file"]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])')]
    .filter(n => n.getClientRects().length && n.tabIndex >= 0 && !n.closest('[hidden], [inert]'));
}
function padFire(button) {
  const intent = padIntent(button, { boardFocused: document.activeElement === el.canvas, build: state.phase === 'build', show: !!ui.play && !ui.play.live && (state.phase === 'show' || windingDown()) });
  if (!intent) return;
  pad.presses += 1;
  if (intent.focus === 'board') { el.canvas.focus(); return; }
  if (intent.focus) {
    const list = padFocusables();
    if (!list.length) return;
    const at = list.indexOf(document.activeElement), step = intent.focus === 'next' ? 1 : -1;
    const next = list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length];
    next.focus(); next.scrollIntoView?.({ block: 'nearest' });
    return;
  }
  const active = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  if (intent.click) { active?.click?.(); return; }
  const target = intent.to === 'board' ? el.canvas : (active || document.body);
  for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key: intent.key, bubbles: true, cancelable: true }));
}
function padPoll(now) {
  pad.raf = 0;
  const gp = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected !== false);
  if (pad.connected !== !!gp) {
    pad.connected = !!gp;
    document.body.dataset.pad = gp ? 'on' : 'off';
    $('#pad-status').textContent = gp ? 'A controller is connected. Standard layout (Xbox names; on PlayStation A is ✕, B is ○, X is □, Y is △).' : 'Connect a controller and press any button. Standard layout (Xbox names; on PlayStation A is ✕, B is ○, X is □, Y is △).';
  }
  if (!gp) { pad.held.clear(); return; }
  for (const [name, index] of Object.entries(PAD_BUTTONS)) {
    const b = gp.buttons?.[index], axis = PAD_AXES[name];
    const down = !!(b && (b.pressed || b.value > 0.5)) || (!!axis && (gp.axes?.[axis[0]] || 0) * axis[1] > 0.6);
    const held = pad.held.get(name);
    if (!down) { pad.held.delete(name); continue; }
    if (!held) { pad.held.set(name, { next: now + PAD_REPEAT.delay }); padFire(name); }
    else if (PAD_REPEATS.has(name) && now >= held.next) { held.next = now + PAD_REPEAT.every; padFire(name); }
  }
  if (!document.hidden) pad.raf = requestAnimationFrame(padPoll);
}
function padStart() { if (!pad.raf) pad.raf = requestAnimationFrame(padPoll); }
window.addEventListener('gamepadconnected', padStart);
document.addEventListener('visibilitychange', () => { if (!document.hidden && pad.connected) padStart(); });

window.__frontOfHouse = {
  gamepad: () => ({ connected: pad.connected, presses: pad.presses, polling: !!pad.raf }),
  state: () => JSON.parse(JSON.stringify(state)),
  prefs: () => JSON.parse(JSON.stringify(prefs)),
  suggestions: () => suggestionsSnapshot(),
  act: (action) => act(action),
  skip: () => skipToIncident(),
  importCode,
  saveGuard: () => (saveLock ? { status: saveLock.status, reason: saveLock.reason, backup: saveLock.backup } : null),
  buildTools: () => ({ tool: ui.tool, selection: ui.selection, undo: history.undo.length, redo: history.redo.length }),
  board: () => board.info(),
  scene: () => (ui.lastScene ? { ...ui.lastScene } : null),
  rendererStatus: () => board.status(),
  siteMap: () => siteMap.info(),
  rendererRetry: () => board.retry(),
  boardCamera: (value) => value ? board.setCamera(value) : board.camera(),
  boardPreset: (name) => board.preset(name),
  boardPlace: (x, y) => board.placeOf(x, y),
  boardZoom: (zoom, px, py) => board.zoomTo(zoom, px, py),
  boardClientOf: (x, y, z) => board.clientOf(x, y, z),
  boardTileAt: (clientX, clientY) => board.tileAt(clientX, clientY),
};

// ---------------------------------------------------------------------------
// Boot

function setTheme(theme, { remember = true } = {}) {
  document.documentElement.dataset.theme = theme;
  $('#theme-toggle').setAttribute('aria-pressed', String(theme === 'dark'));
  if (remember) updatePrefs(setView(prefs, { theme }));
}
setTheme(prefs.view.theme, { remember: false });
$('#theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

// Suggestions on or off (off also forgets the remembered deals, prices, ads, tools and responses).
function syncSuggestToggle() {
  const button = $('#suggest-toggle');
  button.setAttribute('aria-pressed', String(prefs.suggest));
  button.textContent = prefs.suggest ? SUGGEST_TEXT.suggestOn : SUGGEST_TEXT.suggestOff;
}
function rerenderPanel() {
  if (state.phase === 'show') { update(); draw(); return; } // never restart show-night playback
  ui.mounted = null;
  render();
}
syncSuggestToggle();
$('#suggest-toggle').addEventListener('click', () => {
  updatePrefs(setSuggest(prefs, !prefs.suggest));
  syncSuggestToggle();
  rerenderPanel();
});

persist();
// Another tab saving this game replaces the copy shown here, so a stale tab cannot sign, book or
// build over newer progress; a page restored from the back-forward cache reloads the save too.
function adoptStoredGame(message) {
  const text = readStoredSave();
  const result = inspectStored(text);
  if (result.status === 'empty') return;
  // A save this tab cannot read (a newer version in another tab, or damage) is never replaced by
  // this tab's copy: stop autosaving and show the notice instead.
  if (result.status !== 'ok') {
    if (!saveLock || saveLock.text !== text) lockSave(result, text);
    return;
  }
  const next = result.state;
  const wasLocked = !!saveLock;
  if (wasLocked) { saveLock = null; showSaveGuard(); }
  if (!wasLocked && JSON.stringify(next) === JSON.stringify(normalizeState(JSON.parse(JSON.stringify(state)), state.seed))) return;
  state = next;
  hadOpeningSave = true;
  resetHistory();
  stopPlayback();
  ui.play = null;
  ui.mounted = null;
  closeWindow();
  render();
  say(message);
}
window.addEventListener('storage', (e) => {
  if (e.key === D.SAVE_NAMESPACE && e.newValue) adoptStoredGame('This game changed in another tab. Showing the latest save.');
});
window.addEventListener('pageshow', (e) => { if (e.persisted) adoptStoredGame('Showing the latest save.'); });
window.addEventListener('resize', queueLayout);
if ('ResizeObserver' in window) {
  const watch = new ResizeObserver(queueLayout);
  watch.observe(el.topbar);
  watch.observe(el.panel);
}
// The shared nav is built when the document finishes parsing; the strip makes room for it.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queueLayout, { once: true });
layoutBoard();
render();
// Existing explicit renderer/QA routes remain direct game entries.
if (!new URLSearchParams(location.search).has('renderer') && !new URLSearchParams(location.search).has('qa')) {
  const resumeOpeningGame = () => {
    openingActive = false;
    render();
    const play = ui.play;
    if (play && (state.phase === 'show' || (play.after && !play.after.done))) {
      const now = performance.now();
      if (play.live) play.last = now;
      else if (play.clock) { play.clock = seekClock(play.clock, play.minute, now); syncShowClock(now); }
      if (play.after && !play.after.done) play.after.start = now;
      if (!ui.raf) loop();
    }
    focusHeading();
  };
  const showOpening = (replay = false) => {
    openingActive = true;
    stopPlayback();
    void createOpening({ replay, hasSave: () => hadOpeningSave || state.phase !== 'book' || state.history.length > 0, enter: resumeOpeningGame,
      newGame: () => { resumeOpeningGame(); setMenu(true); el.menu.querySelector('[data-mode="career"]')?.focus(); },
      theme: () => $('#theme-toggle').click(),
    });
  };
  $('#intro-replay').addEventListener('click', () => { setMenu(false); showOpening(true); });
  showOpening();
} else $('#intro-replay').hidden = true;
