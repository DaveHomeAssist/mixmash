var raisedPennants = 0;

function setLoadProgress(fraction, label) {
  var text = document.getElementById('loadbar-label');
  if (!text) return;
  if (fraction == null) {
    text.textContent = label;
    return;
  }

  var progress = Math.min(1, Math.max(0, fraction));
  var percent = Math.floor(progress * 100);
  var count = Math.floor(progress * 7);
  if (count !== raisedPennants) {
    document.querySelectorAll('.load-pennants span').forEach(function (pennant, index) {
      pennant.classList.toggle('is-raised', index < count);
    });
    raisedPennants = count;
  }
  text.textContent = label + ' · ' + percent + '%';
  text.setAttribute('aria-valuenow', percent);
  text.setAttribute('aria-valuetext', percent + '%');
}

function showLoadError(message) {
  var overlay = document.getElementById('loading');
  var error = document.getElementById('load-error');
  if (overlay && overlay.style.display !== 'none' && error) {
    document.getElementById('loadbar-label').hidden = true;
    error.textContent = message;
    error.hidden = false;
  } else {
    Module.setStatus(message);
  }
}

function hideLoadingOverlay() {
  var overlay = document.getElementById('loading');
  if (overlay) overlay.style.display = 'none';
  showStartHint();
}

function showStartHint() {
  var hint = document.getElementById('start-hint');
  // The design lobby (ui.js) has its own Start game button.
  var bridge = document.documentElement.dataset.empiresShell === 'bridge';
  if (hint && !bridge) hint.style.display = 'flex';

  // EM-102: once the canvas is live, surface the controls pill, and open the
  // guide itself on a player's first visit — before their first skirmish.
  var pill = document.getElementById('help-pill');
  if (pill) pill.classList.add('is-visible');
  if (window.__empiresShortcuts && !window.__empiresShortcuts.seen()) {
    window.__empiresShortcuts.open();
  }
}

function hideStartHint() {
  var hint = document.getElementById('start-hint');
  if (hint) hint.style.display = 'none';
}

function sendSpaceKey() {
  var canvas = document.getElementById('canvas');
  if (canvas && canvas.focus) canvas.focus();
  ['keydown', 'keyup'].forEach(function (type) {
    window.dispatchEvent(new KeyboardEvent(type, {
      code: 'Space', key: ' ', keyCode: 32, which: 32, bubbles: true,
    }));
  });
}

// ---------------------------------------------------------------------------
// EM-105: audio focus handling. The engine creates its own AudioContext deep
// inside SDL's glue, so rather than reach into internals we wrap the
// constructor (this file runs before aoe2-clone.js) and keep a handle on every
// context that gets built. Backgrounding the tab suspends them; refocusing
// resumes only the ones we suspended, so a deliberately muted context stays
// muted.
// ---------------------------------------------------------------------------
(function trackAudioContexts() {
  var contexts = [];
  var suspendedByUs = [];

  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Original = window[name];
    if (typeof Original !== 'function') return;
    function Tracked() {
      var ctx = new (Function.prototype.bind.apply(Original, [null].concat(
        Array.prototype.slice.call(arguments)
      )))();
      contexts.push(ctx);
      return ctx;
    }
    Tracked.prototype = Original.prototype;
    Object.keys(Original).forEach(function (key) {
      try { Tracked[key] = Original[key]; } catch (e) { /* read-only statics */ }
    });
    window[name] = Tracked;
  });

  function suspendAll() {
    suspendedByUs = [];
    contexts.forEach(function (ctx) {
      if (ctx.state !== 'running') return;
      suspendedByUs.push(ctx);
      try { ctx.suspend(); } catch (e) { /* context may already be closed */ }
    });
  }

  function resumeSuspended() {
    suspendedByUs.forEach(function (ctx) {
      if (ctx.state !== 'suspended') return;
      try { ctx.resume(); } catch (e) { /* context may already be closed */ }
    });
    suspendedByUs = [];
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') suspendAll(); else resumeSuspended();
  });
  window.addEventListener('blur', suspendAll);
  window.addEventListener('focus', resumeSuspended);

  window.__empiresAudio = {
    contexts: contexts,
    states: function () { return contexts.map(function (c) { return c.state; }); },
  };
})();

// Cap the canvas backbuffer density at 2x: SDL's HiDPI path reads
// window.devicePixelRatio, and 3x phones would otherwise pay 2.25x the fill
// cost for detail nobody can see.
(function capDevicePixelRatio() {
  try {
    var desc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') ||
               Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), 'devicePixelRatio');
    if (!desc || !desc.get) return;
    var realGet = desc.get;
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      get: function () { return Math.min(2, realGet.call(window) || 1); },
    });
  } catch (e) { /* leave native value */ }
})();

// Optional match setup from the URL. `?mapSize=medium` (or `large`) asks the
// app for a bigger skirmish map; medium and up include the shallows crossing
// so the shore autotiles are visible. Anything else keeps the small default.
var empiresArguments = (function () {
  var args = [];
  try {
    var size = (new URLSearchParams(window.location.search).get('mapSize') || '').toLowerCase();
    if (size === 'small' || size === 'medium' || size === 'large') {
      args.push('--map-size', size);
    }
  } catch (err) {
    // URLSearchParams missing or a malformed query: run with defaults.
  }
  return args;
})();

// Engine release identity (Q-013). The .js glue, .wasm and .data only work as
// one aoe2-clone build, so the page (index.html, #empires-engine) names the
// build and the hash of each file, and nothing runs unless all three match:
// the browser checks the .js through the script tag's integrity attribute, and
// this file checks the .wasm and .data. A cached or half-updated file from
// another build ends in the recovery message, never in a mixed engine.
var ENGINE_RECOVERY = 'Empires could not load a complete copy of the game. Check your connection, then reload the page.';
var engineRelease = (function () {
  try {
    return JSON.parse(document.getElementById('empires-engine').textContent);
  } catch (err) {
    return null; // a page cached before the release block existed
  }
})();
var engineLoadFailed = false;

function failEngineLoad(reason) {
  console.error('EMPIRES engine load failed', reason);
  engineLoadFailed = true;
  showLoadError(ENGINE_RECOVERY);
}

function engineUrl(path) {
  return './assets/' + path + '?v=' + (engineRelease ? engineRelease.build : 'unknown');
}

// Resolves with the same bytes once they match the page's hash. crypto.subtle
// needs a secure context; so does the service worker whose cache can hold
// another build, so a plain-http preview has nothing to check against.
function verifyEngineBytes(buffer, expected) {
  if (!engineRelease) return Promise.reject(new Error('the page names no engine release'));
  if (!window.crypto || !window.crypto.subtle) return Promise.resolve(buffer);
  return window.crypto.subtle.digest('SHA-256', buffer).then(function (digest) {
    var actual = 'sha256-' + btoa(String.fromCharCode.apply(null, new Uint8Array(digest)));
    if (actual !== expected) throw new Error('engine file is from another build: ' + actual);
    return buffer;
  });
}

// The generated glue fetches the .data package itself and offers no async hook,
// so check that one request here and hand the glue a response it can trust.
(function guardEngineData() {
  var realFetch = window.fetch;
  window.fetch = function (input) {
    var request = realFetch.apply(window, arguments);
    if (input !== engineUrl('aoe2-clone.data')) return request;
    return request.then(function (response) {
      if (!response.ok) throw new Error('game data returned HTTP ' + response.status);
      return response.arrayBuffer();
    }).then(function (buffer) {
      return verifyEngineBytes(buffer, engineRelease && engineRelease.data);
    }).then(function (buffer) {
      return new Response(buffer, { headers: { 'Content-Length': String(buffer.byteLength) } });
    }).catch(function (err) {
      failEngineLoad(err);
      throw err;
    });
  };
})();

// A script that is missing or fails its integrity check fires an error event
// on the tag only, which does not bubble: listen in the capture phase.
window.addEventListener('error', function (event) {
  var src = event.target && event.target.tagName === 'SCRIPT' ? event.target.src : '';
  if (src.indexOf('/aoe2-clone.js') !== -1) failEngineLoad('aoe2-clone.js');
}, true);

var Module = {
  arguments: empiresArguments,
  // Runs after main() has started the engine loop: apply the hidden-tab pause
  // if the tab went to the background during load (setupVisibilityPause).
  postRun: [function () {
    if (window.__empiresVisibility) window.__empiresVisibility.sync();
    if (typeof reassertTitle === 'function') reassertTitle();
  }],
  canvas: document.getElementById('canvas'),
  // The glue resolves side files (aoe2-clone.data sprite package) against the
  // page URL; they live next to the script in ./assets/.
  locateFile: engineUrl,
  print: function (text) { console.log(text); },
  printErr: function (text) { console.error(text); },
  setStatus: function (text) {
    var el = document.getElementById('status');
    if (el) el.textContent = text;
    // The generated glue calls setStatus("Running...") right before handing
    // off to the app's own main loop — that's our signal the canvas is live.
    if (text === 'Running...') hideLoadingOverlay();
  },
  // Emscripten's default wasm loader doesn't expose download progress; fetch
  // the binary ourselves (with a real byte counter) and hand the bytes back.
  instantiateWasm: function (imports, successCallback) {
    fetch(engineUrl('aoe2-clone.wasm'))
      .then(function (response) {
        if (!response.ok) throw new Error('WebAssembly download returned HTTP ' + response.status);
        // Fetch exposes decoded bytes while Content-Length may describe an
        // encoded response. Only compare bytes measured in the same units.
        var encoding = response.headers.get('Content-Encoding');
        var total = !encoding || encoding === 'identity' ? Number(response.headers.get('Content-Length')) : 0;
        if (!response.body || !total) {
          setLoadProgress(null, 'Loading Empires');
          return response.arrayBuffer();
        }
        var reader = response.body.getReader();
        var received = 0;
        var chunks = [];
        return reader.read().then(function pump(result) {
          if (result.done) {
            var bytes = new Uint8Array(received);
            var offset = 0;
            chunks.forEach(function (chunk) { bytes.set(chunk, offset); offset += chunk.length; });
            return bytes.buffer;
          }
          chunks.push(result.value);
          received += result.value.length;
          setLoadProgress(received / total, 'Loading Empires');
          return reader.read().then(pump);
        });
      })
      .then(function (buffer) {
        return verifyEngineBytes(buffer, engineRelease && engineRelease.wasm);
      })
      .then(function (buffer) {
        setLoadProgress(1, 'Opening the lobby');
        return WebAssembly.instantiate(buffer, imports);
      })
      .then(function (output) {
        successCallback(output.instance, output.module);
      })
      .catch(function (err) {
        failEngineLoad(err);
      });
    return {}; // tells Emscripten we're handling instantiation asynchronously
  },
};

window.addEventListener('error', function () {
  if (engineLoadFailed) return; // keep the more useful message
  showLoadError('Something went wrong. Reload the page to try again.');
});

// ---------------------------------------------------------------------------
// EM-104: capability probe. The build needs WebAssembly and a working WebGL
// context; SIMD is a performance path, not a hard requirement, so it is
// reported separately. The notice is advisory — the player can dismiss it and
// try anyway rather than being locked out on a false negative.
// ---------------------------------------------------------------------------
function hasWasm() {
  return typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
}

function hasWasmSimd() {
  if (!hasWasm() || typeof WebAssembly.validate !== 'function') return false;
  // Minimal module whose body is `i32.const 0; i8x16.splat; drop` — the splat
  // opcode (0xfd 0x0f) only validates on engines with the SIMD proposal.
  try {
    return WebAssembly.validate(new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0,   // magic + version
      1, 4, 1, 96, 0, 0,             // type section: () -> ()
      3, 2, 1, 0,                    // function section: one func of type 0
      10, 9, 1, 7, 0,                // code section: one body, 7 bytes, no locals
      65, 0,                         // i32.const 0
      253, 15,                       // i8x16.splat
      26,                            // drop
      11,                            // end
    ]));
  } catch (e) {
    return false;
  }
}

// Probe on a throwaway canvas, then release the context straight away so the
// page keeps a single live WebGL context (the game's) instead of two.
function releaseContext(gl) {
  try {
    var ext = gl && gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  } catch (e) { /* best effort */ }
}

function detectWebgl() {
  var probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  var gl = null;
  var kind = null;
  try { gl = probe.getContext('webgl2'); } catch (e) { /* fall through to webgl1 */ }
  if (gl) {
    kind = 'webgl2';
  } else {
    try { gl = probe.getContext('webgl') || probe.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (gl) kind = 'webgl';
  }
  releaseContext(gl);
  return kind;
}

function checkCapabilities() {
  var report = { wasm: hasWasm(), simd: hasWasmSimd(), webgl: detectWebgl() };
  var problems = [];

  if (!report.wasm) {
    problems.push('This browser has no WebAssembly support, which EMPIRES needs to run at all.');
  }
  // The engine is linked with -sUSE_WEBGL2=1 and has no WebGL 1 fallback, so
  // anything short of WebGL 2 cannot draw (bug pass 2026-11-25).
  var blocking = !report.wasm;
  if (!report.webgl) {
    blocking = true;
    problems.push('No WebGL context is available, so the game cannot draw. Hardware acceleration may be disabled.');
  } else if (report.webgl === 'webgl') {
    blocking = true;
    problems.push('Only WebGL 1 is available, and EMPIRES needs WebGL 2, so the game cannot draw in this browser. Try a current Chrome, Edge, Firefox or Safari, or turn on hardware acceleration.');
  }
  if (report.wasm && !report.simd) {
    problems.push('WebAssembly SIMD is unavailable, so simulation-heavy moments may run slower.');
  }

  var notice = document.getElementById('capability-notice');
  var detail = document.getElementById('capability-detail');
  var dismiss = document.getElementById('capability-dismiss');
  if (problems.length && notice && detail) {
    detail.textContent = problems.join(' ');
    if (blocking) {
      var title = notice.querySelector('b');
      if (title) title.textContent = 'Not supported in this browser';
      if (dismiss) dismiss.textContent = 'Dismiss';
    }
    notice.classList.add('is-visible');
    if (dismiss) {
      dismiss.addEventListener('click', function () { notice.classList.remove('is-visible'); });
    }
  }

  window.__empiresCapabilities = report;
  return report;
}

// ---------------------------------------------------------------------------
// EM-103: performance telemetry overlay (F3). Frame timings come from our own
// rAF sampler, which tracks the same vsync the engine's main loop is driven by.
// This build has no networked lockstep — multiplayer is desktop-only — so the
// overlay reports the simulation as local rather than inventing a latency
// figure.
// ---------------------------------------------------------------------------
function setupTelemetry() {
  var panel = document.getElementById('telemetry');
  if (!panel) return;

  var visible = false;
  var narrow = window.matchMedia('(max-width: 599px)');
  function syncDock() {
    var docked = visible && narrow.matches;
    if (document.body.classList.contains('telemetry-docked') === docked) return;
    document.body.classList.toggle('telemetry-docked', docked);
    // Let SDL/emscripten pick up the new canvas size.
    window.dispatchEvent(new Event('resize'));
  }
  if (narrow.addEventListener) narrow.addEventListener('change', syncDock);
  var frames = 0;
  var worst = 0;
  var lastSample = 0;
  var lastFrame = 0;
  var fps = 0;
  var avgMs = 0;

  function sample(now) {
    if (lastFrame) {
      var delta = now - lastFrame;
      frames++;
      if (delta > worst) worst = delta;
    }
    lastFrame = now;

    if (!lastSample) lastSample = now;
    if (now - lastSample >= 500) {
      var elapsed = now - lastSample;
      fps = (frames * 1000) / elapsed;
      avgMs = frames ? elapsed / frames : 0;
      if (visible && narrow.matches) {
        panel.textContent =
          'FPS ' + fps.toFixed(0) + ' · ' + avgMs.toFixed(1) + ' ms (peak ' + worst.toFixed(1) + ') · ' +
          (window.__empiresCapabilities ? window.__empiresCapabilities.webgl || 'none' : '?') + ' · local sim';
      } else if (visible) {
        panel.textContent =
          'FPS ' + fps.toFixed(0) +
          '\nframe ' + avgMs.toFixed(1) + ' ms (peak ' + worst.toFixed(1) + ')' +
          '\nsim lockstep local — no network' +
          '\nrenderer ' + (window.__empiresCapabilities ? window.__empiresCapabilities.webgl || 'none' : '?') +
          '\nsimd ' + (window.__empiresCapabilities && window.__empiresCapabilities.simd ? 'yes' : 'no');
      }
      frames = 0;
      worst = 0;
      lastSample = now;
    }
    if (visible && !document.hidden) {
      rafId = requestAnimationFrame(sample);
    } else {
      rafId = 0;
    }
  }

  // The sampler only runs while the F3 panel is open and the tab is visible,
  // so a closed panel costs no per-frame work.
  var rafId = 0;
  function startSampling() {
    if (rafId || !visible || document.hidden) return;
    frames = 0; worst = 0; lastSample = 0; lastFrame = 0;
    rafId = requestAnimationFrame(sample);
  }
  function stopSampling() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopSampling(); else startSampling();
  });

  function toggle() {
    visible = !visible;
    panel.classList.toggle('is-visible', visible);
    syncDock();
    if (visible) {
      panel.textContent = narrow.matches ? 'FPS — sampling...' : 'FPS —\nsampling...';
      startSampling();
    } else {
      stopSampling();
    }
  }

  window.addEventListener('keydown', function (e) {
    if (e.code === 'F3') {
      e.preventDefault();
      toggle();
    }
  });

  window.__empiresTelemetry = {
    toggle: toggle,
    isVisible: function () { return visible; },
    read: function () { return { fps: fps, avgFrameMs: avgMs }; },
  };
}

// ---------------------------------------------------------------------------
// EM-102: pre-match shortcut guide. Shown once per browser before the first
// skirmish, and reachable afterwards from the "? Controls" pill.
// ---------------------------------------------------------------------------
var SHORTCUTS_SEEN_KEY = 'empires.shortcutsSeen.v1';

function setupShortcutGuide() {
  var modal = document.getElementById('shortcuts');
  var pill = document.getElementById('help-pill');
  var closeBtn = document.getElementById('shortcuts-close');
  var ledger = document.getElementById('shortcuts-ledger');
  if (!modal || !pill || !closeBtn || !ledger) return;

  var returnFocus;
  function open() {
    if (modal.classList.contains('is-open')) return;
    returnFocus = document.activeElement;
    modal.classList.add('is-open');
    ledger.scrollTop = 0;
    closeBtn.focus();
  }
  function close() {
    modal.classList.remove('is-open');
    // On the design screens (ui.js) focus goes back to the lobby or end
    // screen, not to the canvas underneath.
    var screenTarget = window.__empiresShell && window.__empiresShell.focusTarget
      ? window.__empiresShell.focusTarget() : null;
    var target = returnFocus === pill ? pill : (screenTarget || document.getElementById('canvas'));
    if (target) target.focus();
  }

  function markSeen() {
    try { localStorage.setItem(SHORTCUTS_SEEN_KEY, '1'); } catch (e) { /* private mode */ }
  }

  function seen() {
    try { return localStorage.getItem(SHORTCUTS_SEEN_KEY) === '1'; } catch (e) { return false; }
  }

  pill.addEventListener('click', open);
  closeBtn.addEventListener('click', function () { markSeen(); close(); });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) { markSeen(); close(); }
  });
  // While the guide is open, no key reaches the engine underneath: SDL treats
  // Space as "start skirmish" in the lobby, so a Space press used to start the
  // match behind the still-open dialog (bug pass 2026-11-25). Window capture
  // runs before SDL's own listeners (this file loads before the glue). Default
  // actions are kept for the dialog's own buttons so Tab/Enter/Space still
  // work on them; Space elsewhere is also kept from scrolling the page.
  function guardKeysWhileOpen(e) {
    if (!modal.classList.contains('is-open')) return;
    // Shell-level keys keep working over the guide (EM-103 F3 telemetry).
    if (e.code === 'F3') return;
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && e.code === 'Escape') {
      markSeen();
      close();
      return;
    }
    if (e.type === 'keydown' && e.code === 'Tab') {
      e.preventDefault();
      (document.activeElement === closeBtn ? ledger : closeBtn).focus();
      return;
    }
    var onDialogControl = e.target && e.target.closest && e.target.closest('#shortcuts button, #shortcuts a');
    if (e.code === 'Space' && !onDialogControl) e.preventDefault();
  }
  ['keydown', 'keyup', 'keypress'].forEach(function (type) {
    window.addEventListener(type, guardKeysWhileOpen, true);
  });

  window.__empiresShortcuts = { open: open, close: close, seen: seen };
  return { open: open, seen: seen };
}

// ---------------------------------------------------------------------------
// Touch input. The engine (aoe2-clone #30 and later) reads SDL finger events
// itself: tap to select or command, one-finger drag to pan, pinch to zoom,
// hold then drag to box select, and a tappable lobby. The shell used to add an
// "Order" switch that withheld canvas touches and replayed taps as right
// clicks; with native tap-to-command that only fought the engine for the same
// touches (and swallowed multi-finger input while armed), so it is gone. The
// shell adds no touch listeners: every finger reaches SDL unmodified, and
// `touch-action: none` on the canvas keeps the browser from claiming pinch or
// pan as page zoom/scroll.
// ---------------------------------------------------------------------------

// SDL_CreateWindow("AoE2 Clone", ...) sets document.title on the web backend,
// clobbering the page's own <title>. A one-shot timer raced the engine start
// (headless runs often ended on "AoE2 Clone"), so watch <head> and put the
// page title back whenever anything changes it, and reassert once the engine
// is running (Module.postRun). Idempotent: it only writes when the title
// differs, so it cannot loop.
var EMPIRES_TITLE = 'EMPIRES — MixMash Studio';
function reassertTitle() {
  if (document.title !== EMPIRES_TITLE) document.title = EMPIRES_TITLE;
}
(function guardTitle() {
  reassertTitle();
  if (typeof MutationObserver !== 'function') return;
  var target = document.head || document.documentElement;
  new MutationObserver(reassertTitle).observe(target, {
    subtree: true, childList: true, characterData: true,
  });
  window.__empiresTitle = { title: EMPIRES_TITLE, reassert: reassertTitle };
})();

// The lobby is keyboard-only (SPACE starts a local skirmish) with no
// clickable DOM button, which isn't discoverable on the web. Give people an
// obvious button that sends the same key, and get out of the way once
// they've engaged with the game by any means.
// Pause the engine's main loop while the tab is hidden (browsers throttle rAF
// but do not stop it in every case, e.g. background iframes or occluded
// windows) and resume when it comes back.
function setupVisibilityPause() {
  var paused = false;
  function sync() {
    var M = window.Module;
    if (!M || typeof M.pauseMainLoop !== 'function') return;
    if (document.hidden && !paused) {
      M.pauseMainLoop();
      paused = true;
    } else if (!document.hidden && paused) {
      M.resumeMainLoop();
      paused = false;
    }
  }
  document.addEventListener('visibilitychange', sync);
  // A tab hidden while the wasm/data is still downloading never saw a usable
  // visibilitychange, so the main loop would start (and run) in the
  // background. Module.postRun (below) calls sync() once main() has installed
  // the loop.
  window.__empiresVisibility = { paused: function () { return paused; }, sync: sync };
}

// The shell starts in light mode. Keep a choice independently of game saves.
function setupShellTheme() {
  var toggle = document.getElementById('empires-theme');
  if (!toggle) return;
  var key = 'empires.shellTheme.v1';
  var dark = false;
  try { dark = localStorage.getItem(key) === 'dark'; } catch (e) { /* private mode */ }

  function render() {
    document.documentElement.dataset.empiresTheme = dark ? 'dark' : 'light';
    toggle.textContent = dark ? 'Light mode' : 'Dark mode';
  }
  toggle.addEventListener('click', function () {
    dark = !dark;
    render();
    try { localStorage.setItem(key, dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
  });
  render();
}

// Touch devices should see "Tap to start" on the lobby start banner.
// pointer: coarse is the primary signal; ontouchstart alone is true in
// desktop Chrome, so it only counts together with maxTouchPoints.
function isTouchPrimary() {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (e) { /* ignore */ }
  return ('ontouchstart' in window) && ((navigator.maxTouchPoints || 0) > 0);
}

function applyStartHintLabel() {
  var hint = document.getElementById('start-hint');
  var button = hint && hint.querySelector('button');
  if (button && isTouchPrimary()) button.textContent = 'Tap to start';
}

window.addEventListener('DOMContentLoaded', function () {
  checkCapabilities();
  setupShellTheme();
  setupVisibilityPause();
  setupTelemetry();
  setupShortcutGuide();
  applyStartHintLabel();

  var hint = document.getElementById('start-hint');
  if (!hint) return;
  hint.addEventListener('click', function () {
    sendSpaceKey();
    hideStartHint();
  });
  var canvas = document.getElementById('canvas');
  if (canvas) canvas.addEventListener('mousedown', hideStartHint, { once: true });
  // SDL cancels the touch default, so a phone tap never produces a mousedown;
  // pointerdown still fires. Passive and observe-only: the touch reaches SDL.
  if (canvas) canvas.addEventListener('pointerdown', hideStartHint, { once: true, passive: true });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && e.target === canvas) hideStartHint();
  });
});
