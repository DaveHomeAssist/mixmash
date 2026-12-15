// EMPIRES design screens over the canvas: the banner civ picker, the in-match
// HUD and the victory and defeat scroll from the Empires Medieval design.
//
// The engine (aoe2-clone, docs/web_shell_bridge.md) stays the only source of
// truth. This file opts into its web shell bridge, renders the snapshots the
// engine pushes, and sends picks and button presses back as command codes.
// An engine without the bridge never calls ready(), so the page keeps the
// classic canvas lobby and HUD (and the start hint in shell.js) unchanged.
// `?shell=classic` forces the classic screens on a bridge engine too.
(function () {
  'use strict';

  var BRIDGE_VERSION = 1;
  var CMD = { pick: 1, start: 2, rematch: 3, lobby: 4, action: 5, help: 6, cancel: 7 };
  var AGES = ['', 'Dark', 'Feudal', 'Castle'];

  // Banner art per civilization id (sim::CivId order). The names and bonus
  // lines come from the engine; only the heraldry lives here.
  var AR = '#efe6cf', OR = '#e0b84a', SA = '#2b2116', T = 'transparent';
  function band(deg, o, a, b) {
    return 'linear-gradient(' + deg + ', ' + T + ' ' + a + '%, ' + o + ' ' + a + '% ' + b + '%, ' + T + ' ' + b + '%)';
  }
  function quarters(o) {
    return 'conic-gradient(' + o + ' 25%, ' + T + ' 25% 50%, ' + o + ' 50% 75%, ' + T + ' 75%)';
  }
  var HERALDRY = [
    { c: '#4a5560', metal: AR, field: band('180deg', AR, 40, 60), size: 'auto',
      icon: 'M4 4l12 12M20 4L8 16M14 18l4-4M6 14l4 4M4 20l3-3M20 20l-3-3' },
    { c: '#9c2a22', metal: AR, field: band('90deg', AR, 42, 58) + ', ' + band('180deg', AR, 38, 62), size: 'auto',
      icon: 'M5 3c9 1 15 8 16 18M5 3l16 18M3 21l11-11M14 10h-4M14 10v4' },
    { c: '#24509c', metal: OR, field: 'repeating-linear-gradient(90deg, ' + OR + ' 0 14.2857%, ' + T + ' 14.2857% 28.5714%)', size: 'auto',
      icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z' },
    { c: '#1f6570', metal: AR, field: band('135deg', AR, 40, 60), size: 'auto',
      icon: 'M12 7v14M12 7a2 2 0 100-4 2 2 0 000 4zM5 13a7 7 0 0014 0M8 11h8' },
    { c: '#7a4e00', metal: OR, field: band('45deg', SA, 43, 57) + ', ' + band('135deg', SA, 43, 57), size: 'auto',
      icon: 'M7 21v-9a5 5 0 0110 0v9M5 21h4M15 21h4' },
    { c: '#6b2d8c', metal: OR, field: quarters(OR), size: 'auto',
      icon: 'M6 21V9H4V4h3v2h3V4h4v2h3V4h3v5h-2v12zM10 21v-5a2 2 0 014 0v5' },
    { c: '#2f6b2f', metal: AR, field: quarters(AR), size: '38px 38px',
      icon: 'M12 3l6 8h-3l4 6H5l4-6H6l6-8zM12 17v4' },
  ];
  function heraldry(id) { return HERALDRY[id] || HERALDRY[0]; }

  var STRIPS = 25;

  var ACTION_NAMES = {
    'build-house': 'House', 'build-farm': 'Farm', 'build-barracks': 'Barracks', 'build-mill': 'Mill',
    'build-lumber-camp': 'Lumber camp', 'build-mining-camp': 'Mining camp', 'build-blacksmith': 'Blacksmith',
    'train-villager': 'Train villager', 'train-militia': 'Militia', 'train-archer': 'Archer',
    'train-scout': 'Scout', 'train-spearman': 'Spearman',
    'research-forging': 'Forging', 'research-fletching': 'Fletching', 'research-scale-mail': 'Scale Mail',
  };
  var MENU_NAMES = {
    build: 'Build menu', 'town-center': 'Town Center', barracks: 'Barracks',
    blacksmith: 'Blacksmith', group: 'Building group',
  };
  var ENTITY_NAMES = {
    villager: ['villager', 'villagers'], militia: ['militia', 'militia'], archer: ['archer', 'archers'],
    scout: ['scout', 'scouts'], spearman: ['spearman', 'spearmen'], 'town-center': ['Town Center', 'Town Centers'],
    house: ['House', 'Houses'], barracks: ['Barracks', 'Barracks'], mill: ['Mill', 'Mills'],
    'lumber-camp': ['Lumber camp', 'Lumber camps'], 'mining-camp': ['Mining camp', 'Mining camps'],
    blacksmith: ['Blacksmith', 'Blacksmiths'], farm: ['Farm', 'Farms'],
  };
  var STATE_NAMES = {
    idle: 'Idle', moving: 'Moving', gathering: 'Gathering', returning: 'Returning with resources',
    building: 'Building', attacking: 'Attacking', training: 'Training', researching: 'Researching', dead: 'Fallen',
  };

  var params = (function () {
    try { return new URLSearchParams(window.location.search); } catch (e) { return null; }
  })();
  var classicForced = !!(params && params.get('shell') === 'classic');

  var shell = {
    bridge: classicForced ? 0 : BRIDGE_VERSION,
    queue: [],
    mode: 'classic',
    version: 0,
    civs: null,
    last: null,
    sent: [],
  };
  shell.send = function (type, a, b) {
    var code = type * 10000 + ((a || 0) % 100) * 100 + ((b || 0) % 100);
    shell.queue.push(code);
    shell.sent.push(code);
    if (shell.sent.length > 64) shell.sent.shift();
  };

  // --- test-only debug bridge (?debug=1) -------------------------------------
  // aoe2-clone docs/web_shell_bridge.md "Debug bridge". Only with ?debug=1 (and
  // the design screens, since the engine needs the shell bridge attached) does
  // the page ask the engine for it and expose window.__empires.debug, so a
  // script can select, preview and place buildings and end a match through the
  // engine's own end path. Players never get this object, and without the flag
  // the engine sees exactly the same Module.empiresShell as before.
  // An engine with the gate off (or an older engine) never replies, so every
  // call has a timeout and a timeout means "no debug bridge".
  var debugRequested = !classicForced && !!(params && params.get('debug') === '1');
  if (debugRequested) {
    shell.debug = 1;
    var debugPending = {};
    var debugSeq = 1;
    var DEBUG_TIMEOUT_MS = 5000;
    var debugApi = { version: 1, last: null, timeoutMs: DEBUG_TIMEOUT_MS };
    shell.debugResult = function (reply) {
      if (!reply || typeof reply !== 'object') return;
      debugApi.last = reply;
      var entry = reply.seq == null ? null : debugPending[reply.seq];
      if (!entry) return;                     // seq:null (missing seq) or a late reply
      delete debugPending[reply.seq];
      clearTimeout(entry.timer);
      if (reply.ok) { entry.resolve(reply); return; }
      var err = new Error('empires debug ' + (reply.cmd || entry.cmd) + ': ' + (reply.error || 'failed') +
        (reply.detail ? ' (' + reply.detail + ')' : ''));
      err.code = reply.error || 'failed';
      err.detail = reply.detail || '';
      err.reply = reply;
      entry.reject(err);
    };
    var debugRequest = function (cmd, fields, timeoutMs) {
      return new Promise(function (resolve, reject) {
        var seq = debugSeq++;
        var req = { debug: 1, seq: seq, cmd: cmd };
        if (fields) {
          Object.keys(fields).forEach(function (k) { if (fields[k] !== undefined) req[k] = fields[k]; });
        }
        var wait = timeoutMs || debugApi.timeoutMs;
        debugPending[seq] = {
          cmd: cmd, resolve: resolve, reject: reject,
          timer: setTimeout(function () {
            delete debugPending[seq];
            var err = new Error('empires debug ' + cmd + ': no reply in ' + wait + ' ms (no debug bridge)');
            err.code = 'timeout';
            reject(err);
          }, wait),
        };
        shell.queue.push(req);
      });
    };
    var opt = function (o) { return o || {}; };
    // Each method resolves with the engine's reply ({ ok, error, detail, state })
    // and rejects with err.code set to the engine's error ('bad-args',
    // 'wrong-phase', 'not-found', 'no-villager-selected', 'not-placing',
    // 'invalid-tile', 'already-over', 'cannot-build', 'unknown-command') or
    // 'timeout' when no reply came.
    debugApi.select = function (id, o) {
      return debugRequest('select', { id: id, center: opt(o).center }, opt(o).timeout);
    };
    debugApi.selectNearest = function (type, o) {
      o = opt(o);
      return debugRequest('selectNearest', { type: type, own: o.own, anchor: o.anchor, center: o.center }, o.timeout);
    };
    debugApi.deselect = function (o) { return debugRequest('deselect', null, opt(o).timeout); };
    debugApi.previewBuild = function (building, o) {
      o = opt(o);
      return debugRequest('previewBuild', { building: building, x: o.x, y: o.y, input: o.input, center: o.center }, o.timeout);
    };
    debugApi.place = function (x, y, o) {
      o = opt(o);
      return debugRequest('place', { x: x, y: y, input: o.input }, o.timeout);
    };
    debugApi.finish = function (result, o) { return debugRequest('finish', { result: result }, opt(o).timeout); };
    debugApi.state = function (type, o) { return debugRequest('state', { type: type || undefined }, opt(o).timeout); };
    debugApi.send = function (cmd, fields, o) { return debugRequest(cmd, fields, opt(o).timeout); };
    // Resolves true once the engine answers a state readback, false on timeout.
    debugApi.available = function (timeoutMs) {
      return debugRequest('state', null, timeoutMs || 2000).then(function () { return true; }, function (e) {
        if (e && e.code === 'timeout') return false;
        return true;                          // any engine reply means the bridge is there
      });
    };
    window.__empires = window.__empires || {};
    window.__empires.debug = debugApi;
  }

  // --- small helpers ---------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function plural(n, pair) { return n + ' ' + (n === 1 ? pair[0] : pair[1]); }
  function capFirst(text) { return text ? text.charAt(0).toUpperCase() + text.slice(1) : text; }

  // The engine's HUD strings are upper case for its bitmap font. Turn them
  // into the sentence case the design uses, keeping proper names.
  function prose(text) {
    if (!text) return '';
    var s = String(text).toLowerCase().replace(/\s*\|\s*/g, ' · ').replace(/ {2,}/g, ' · ');
    s = s.replace(/(^|[.!?]\s+|·\s+)([a-z])/g, function (m, lead, ch) { return lead + ch.toUpperCase(); });
    s = s.replace(/\btown center(s?)\b/gi, 'Town Center$1')
      .replace(/\bai\b/gi, 'AI')
      .replace(/\b(dark|feudal|castle) age\b/gi, function (m, a) { return capFirst(a) + ' Age'; })
      .replace(/\b(f5|f9|esc|wasd)\b/gi, function (m) { return m === 'esc' || m === 'Esc' ? 'Esc' : m.toUpperCase(); })
      .replace(/(^|\s)h(\s+toggle)/gi, '$1H$2')
      .replace(/\bsave\.bin\b/gi, 'save.bin')
      .replace(/\btap cancel\b/gi, 'tap Cancel');
    return s;
  }

  // Touch wording. The engine words its hints for the input it last saw,
  // but on this page taps on the banners and HUD buttons never reach it,
  // so a phone player could be told to left-click. The page knows the
  // pointer, so it rewords the engine's mouse hints the way the engine's
  // own touchHint() does (aoe2-clone src/app/main.cpp).
  var input = { touch: false };
  try { input.touch = window.matchMedia('(pointer: coarse)').matches; } catch (e) { /* old browser */ }
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType) input.touch = e.pointerType === 'touch';
  }, true);
  var TOUCH_HINTS = {
    'LEFT CLICK SELECT  RIGHT CLICK COMMAND  ACTION PANEL LOWER RIGHT  H TOGGLE HELP':
      'TAP TO SELECT OR COMMAND  DRAG TO PAN  PINCH TO ZOOM  HOLD AND DRAG TO BOX SELECT',
    'SELECT A UNIT WITH LEFT CLICK. USE THE ACTION PANEL OR HOTKEYS. RIGHT CLICK TO MOVE OR GATHER.':
      'TAP A UNIT TO SELECT IT. TAP GROUND OR A RESOURCE TO MOVE OR GATHER. USE THE ACTION PANEL.',
    'BUILD PREVIEW ACTIVE. LEFT CLICK TO PLACE. RIGHT CLICK OR ESC TO CANCEL.':
      'BUILD PREVIEW ACTIVE. TAP A TILE, THEN TAP THE SAME TILE AGAIN TO PLACE. HOLD OR TAP CANCEL TO STOP.',
    'BUILD PREVIEW ACTIVE. MOVE TO A PASSABLE TILE OR FIX THE REQUIREMENT, THEN LEFT CLICK TO PLACE.':
      'BUILD PREVIEW ACTIVE. TAP A PASSABLE TILE OR FIX THE REQUIREMENT, THEN TAP IT AGAIN.',
    'LEFT CLICK PLACE  |  RIGHT CLICK CANCEL':
      'TAP A TILE, THEN TAP IT AGAIN TO PLACE  |  HOLD OR TAP CANCEL TO STOP',
  };
  function touchWords(text) {
    if (!text || !input.touch) return text || '';
    var raw = String(text);
    if (TOUCH_HINTS[raw]) return TOUCH_HINTS[raw];
    return raw.replace(/BOX DRAG TO GROUP/g, 'HOLD AND DRAG TO GROUP')
      .replace(/LEFT CLICK|RIGHT CLICK/g, 'TAP')
      .replace(/ OR USE HOTKEYS/g, '')
      .replace(/ OR ESC\b/g, '');
  }

  function costText(cost) {
    var parts = [];
    ['food', 'wood', 'gold', 'stone'].forEach(function (r) {
      if (cost && cost[r] > 0) parts.push(cost[r] + ' ' + r);
    });
    return parts.length ? parts.join(' · ') : 'Free';
  }

  function blockText(action) {
    switch (action.block) {
      case 'age': return 'Needs the ' + (AGES[action.needAge] || 'next') + ' Age';
      case 'population': return 'Population is capped, build a house';
      case 'learned': return 'Already learned';
      case 'food': case 'wood': case 'gold': case 'stone': return 'Not enough ' + action.block;
      default: return action.enabled ? '' : 'Not available now';
    }
  }

  function actionName(action) {
    if (action.key === 'advance-age') return 'Advance to ' + (AGES[action.targetAge] || 'next age');
    return ACTION_NAMES[action.key] || capFirst(String(action.title || '').toLowerCase());
  }

  function civName(id) {
    var c = shell.civs && shell.civs[id];
    return c ? c.name : '';
  }

  function clockText(seconds) {
    var s = Math.max(0, seconds | 0);
    var m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
  }

  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  // Torn parchment edge, deterministic per scroll (seeded like the design).
  function tearPolygon(seed, rows, depth) {
    var right = [], left = [];
    var rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (var i = 0; i <= rows; i++) {
      var y = (i / rows * 100).toFixed(2) + '%';
      right.push((100 - rnd() * depth - (i % 11 === 5 ? depth * 0.7 : 0)).toFixed(2) + '% ' + y);
      left.unshift((rnd() * depth + (i % 13 === 7 ? depth * 0.75 : 0)).toFixed(2) + '% ' + y);
    }
    return 'polygon(' + right.concat(left).join(', ') + ')';
  }

  function fillBunting(row, count) {
    if (!row || row.childElementCount) return;
    for (var i = 0; i < count; i++) {
      var flag = el('span');
      flag.style.background = HERALDRY[(i % 6) + 1].c;
      row.appendChild(flag);
    }
  }

  function shieldSvg(fill, stroke, icon, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 37');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'shield');
    if (size) { svg.setAttribute('width', size); svg.setAttribute('height', Math.round(size * 37 / 32)); }
    var body = document.createElementNS(ns, 'path');
    body.setAttribute('d', 'M3 2h26v15c0 9-6 14-13 18C9 31 3 26 3 17z');
    body.setAttribute('fill', fill);
    body.setAttribute('stroke', stroke);
    body.setAttribute('stroke-width', '1.6');
    var g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', 'translate(6 5) scale(0.83)');
    g.setAttribute('fill', 'none');
    g.setAttribute('stroke', stroke);
    g.setAttribute('stroke-width', '1.7');
    g.setAttribute('stroke-linecap', 'round');
    g.setAttribute('stroke-linejoin', 'round');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', icon);
    g.appendChild(p);
    svg.appendChild(body);
    svg.appendChild(g);
    return svg;
  }

  // --- banner cloth: 25 strips that skew into a wave --------------------------
  function bannerFace(civ, h) {
    var face = el('span', 'face');
    var field = el('span', 'field');
    field.style.backgroundImage = h.field;
    field.style.backgroundSize = h.size;
    field.style.borderBottomColor = h.metal;
    field.appendChild(shieldSvg(h.c, h.metal, h.icon));
    face.appendChild(field);
    face.appendChild(el('span', 'banner-name', civ.name));
    var ledger = el('span', 'ledger');
    (civ.bonuses || []).forEach(function (line) { ledger.appendChild(el('span', null, line)); });
    face.appendChild(ledger);
    return face;
  }

  function buildCloth(cloth, civ, h) {
    cloth.style.setProperty('--tincture', h.c);
    for (var i = 0; i < STRIPS; i++) {
      var strip = el('span', 'strip');
      strip.style.setProperty('--i', i);
      strip.appendChild(bannerFace(civ, h));
      cloth.appendChild(strip);
    }
  }

  // Waves follow the design: amplitude grows down the cloth and eases in and
  // out; strips are sheared so their edges stay joined.
  var waves = new Map();
  function waveOn(button) {
    if (reducedMotion()) return;
    var w = waves.get(button);
    if (w) { w.target = 1; return; }
    w = { amp: 0, target: 1, raf: 0, t0: performance.now() };
    waves.set(button, w);
    var strips = button.querySelectorAll('.strip');
    function step(now) {
      var cloth = button.querySelector('.banner-cloth');
      var H = cloth ? cloth.clientHeight : 400;
      var h = H / STRIPS;
      var scale = Math.max(0.35, H / 400);
      var A = 9 * scale, L = 190 * scale, P = 2200;
      w.amp += (w.target - w.amp) * 0.07;
      if (w.target === 0 && w.amp < 0.01) {
        strips.forEach(function (s) { s.style.transform = ''; });
        waves.delete(button);
        return;
      }
      var f = function (y) { return A * w.amp * Math.pow(y / H, 1.3) * Math.sin(2 * Math.PI * (y / L - (now - w.t0) / P)); };
      strips.forEach(function (s, i) {
        var a = f(i * h), b = f((i + 1) * h);
        s.style.transform = 'matrix(1,0,' + ((b - a) / h).toFixed(4) + ',1,' + a.toFixed(2) + ',0)';
      });
      w.raf = requestAnimationFrame(step);
    }
    w.raf = requestAnimationFrame(step);
  }
  function waveOff(button) {
    var w = waves.get(button);
    if (w) w.target = 0;
  }
  function stopAllWaves() {
    waves.forEach(function (w, button) {
      cancelAnimationFrame(w.raf);
      button.querySelectorAll('.strip').forEach(function (s) { s.style.transform = ''; });
    });
    waves.clear();
  }

  // --- lobby -----------------------------------------------------------------
  var lobby = { side: 0, built: false, picks: [0, 0], noteTimer: 0 };

  // Fit the banners to the scroll with no page scroll: pick a column count,
  // size the 25 strips to the cloth, then drop the bonus ledger (and shrink
  // the field) only when the cloth is too short to show it.
  function sizeBanners() {
    var grid = $('lobby-banners');
    if (!grid || !grid.childElementCount || grid.offsetParent === null) return;
    var w = grid.clientWidth;
    var count = grid.childElementCount;
    // One row on wide screens and on short wide ones (landscape phones),
    // otherwise two rows of four or three rows of three.
    var cols = (w >= 1000 || (w >= 640 && grid.clientHeight < 360)) ? count : (w >= 620 ? 4 : 3);
    grid.style.setProperty('--cols', cols);
    var first = grid.querySelector('.banner');
    var colw = first ? first.clientWidth : w / cols;
    grid.style.setProperty('--name-size', Math.max(12, Math.min(20, (colw - 22) / 7)).toFixed(1) + 'px');
    grid.classList.toggle('is-narrow-cols', colw < 170);
    var cloth = grid.querySelector('.banner-cloth');
    if (!cloth) return;
    var H = Math.max(40, Math.floor(cloth.clientHeight));
    grid.style.setProperty('--bh', H + 'px');
    grid.style.setProperty('--sh', (H / STRIPS) + 'px');
    grid.classList.remove('is-short', 'is-tiny');
    var overflows = function (selector, notch) {
      return Array.prototype.some.call(grid.querySelectorAll('.banner-cloth'), function (c) {
        var node = c.querySelector('.strip ' + selector);
        if (!node) return false;
        var top = c.getBoundingClientRect().top;
        return node.getBoundingClientRect().bottom > top + H - notch;
      });
    };
    if (overflows('.ledger', 44)) grid.classList.add('is-short');
    if (overflows('.banner-name', 26)) grid.classList.add('is-tiny');
    var screen = $('lobby');
    if (screen) screen.classList.toggle('is-compact', cols < count || grid.classList.contains('is-short'));
  }

  function buildLobby() {
    var grid = $('lobby-banners');
    if (!grid || lobby.built || !shell.civs) return;
    lobby.built = true;
    shell.civs.forEach(function (civ) {
      var h = heraldry(civ.id);
      var button = el('button', 'banner');
      button.type = 'button';
      button.dataset.civ = civ.id;
      button.style.setProperty('--tincture', h.c);
      var tags = el('span', 'banner-tags');
      tags.appendChild(el('span', 'tag tag-p1', 'P1'));
      tags.appendChild(el('span', 'tag tag-ai', 'AI'));
      button.appendChild(tags);
      button.appendChild(el('span', 'banner-rod'));
      var cloth = el('span', 'banner-cloth');
      cloth.setAttribute('aria-hidden', 'true');
      buildCloth(cloth, civ, h);
      button.appendChild(cloth);
      button.addEventListener('click', function () { choose(civ.id); });
      button.addEventListener('mouseenter', function () { waveOn(button); });
      button.addEventListener('mouseleave', function () { if (!button.matches(':focus-visible')) waveOff(button); });
      button.addEventListener('focus', function () { if (button.matches(':focus-visible')) waveOn(button); });
      button.addEventListener('blur', function () { if (!button.matches(':hover')) waveOff(button); });
      grid.appendChild(button);
    });
    document.querySelectorAll('#lobby .ribbon-switch').forEach(function (b) {
      b.addEventListener('click', function () {
        lobby.side = Number(b.dataset.side) || 0;
        renderLobby();
      });
    });
    $('lobby-start').addEventListener('click', startMatch);
    $('lobby-controls').addEventListener('click', function () {
      if (window.__empiresShortcuts) window.__empiresShortcuts.open();
    });
    if (typeof ResizeObserver === 'function') new ResizeObserver(sizeBanners).observe(grid);
    window.addEventListener('resize', sizeBanners);
  }

  function choose(civ) {
    lobby.picks[lobby.side] = civ;
    shell.send(CMD.pick, lobby.side, civ);
    hideNote('lobby-note');
    renderLobby();
  }

  function startMatch() {
    // Picks already live in the engine; send them again so Start always
    // matches what the banners show.
    shell.send(CMD.pick, 0, lobby.picks[0]);
    shell.send(CMD.pick, 1, lobby.picks[1]);
    shell.send(CMD.start);
    showNote('lobby-note', 'The heralds are sent · ' + matchupText());
  }

  function matchupText() {
    return 'P1 ' + civName(lobby.picks[0]) + ' · AI ' + civName(lobby.picks[1]);
  }

  function showNote(id, text) {
    var note = $(id);
    if (!note) return;
    note.textContent = text;
    note.hidden = false;
  }
  function hideNote(id) { var note = $(id); if (note) note.hidden = true; }

  function renderLobby() {
    var current = lobby.picks[lobby.side];
    document.querySelectorAll('#lobby-banners .banner').forEach(function (b) {
      var id = Number(b.dataset.civ);
      var civ = shell.civs[id];
      var isP1 = lobby.picks[0] === id, isAi = lobby.picks[1] === id;
      b.classList.toggle('is-p1', isP1);
      b.classList.toggle('is-ai', isAi);
      b.classList.toggle('is-selected', id === current);
      b.setAttribute('aria-pressed', id === current ? 'true' : 'false');
      b.setAttribute('aria-label', civ.name + '. ' + (civ.bonuses || []).join('. ') + '.' +
        (isP1 ? ' Player 1.' : '') + (isAi ? ' AI.' : ''));
    });
    document.querySelectorAll('#lobby .ribbon-switch').forEach(function (b) {
      var side = Number(b.dataset.side) || 0;
      b.setAttribute('aria-pressed', side === lobby.side ? 'true' : 'false');
      var civ = b.querySelector('.civ');
      if (civ) civ.textContent = civName(lobby.picks[side]);
    });
    $('lobby-prompt').textContent = lobby.side === 0
      ? 'Pick a civilization for Player 1.'
      : 'Pick a civilization for the AI opponent.';
    $('lobby-matchup').textContent = matchupText();
    var selected = shell.civs[current];
    $('lobby-bonus').textContent = selected ? selected.name + ': ' + (selected.bonuses || []).join(' · ') : '';
  }

  function focusLobby() {
    var target = document.querySelector('#lobby-banners .banner.is-selected') || $('lobby-start');
    if (target) target.focus({ preventScroll: true });
  }

  // --- HUD -------------------------------------------------------------------
  var hud = { localToast: '', localToastUntil: 0, actionsKey: '' };

  function hudToast(text) {
    hud.localToast = text;
    hud.localToastUntil = performance.now() + 2400;
    renderHud(shell.last);
    setTimeout(function () { if (shell.last) renderHud(shell.last); }, 2450);
  }

  function selectionTitle(sel) {
    if (!sel || !sel.count) return '';
    var names = ENTITY_NAMES[sel.type] || [sel.type || 'unit', sel.type || 'units'];
    if (sel.count === 1) return capFirst(names[0]);
    if (sel.villagers === sel.count) return sel.count + ' villagers';
    if (sel.military === sel.count) return sel.count + ' soldiers';
    if (sel.buildings === sel.count) return sel.count + ' buildings';
    return sel.count + ' selected';
  }

  function selectionDetail(sel) {
    if (!sel || !sel.focus) return '';
    if (sel.count > 1) {
      var parts = [];
      if (sel.villagers) parts.push(plural(sel.villagers, ['villager', 'villagers']));
      if (sel.military) parts.push(sel.military + ' military');
      if (sel.buildings) parts.push(plural(sel.buildings, ['building', 'buildings']));
      if (parts.length > 1) return parts.join(' · ');
    }
    if (sel.progress === 'train') return 'Training · ' + sel.progressPct + '%';
    if (sel.progress === 'research') return 'Researching · ' + sel.progressPct + '%';
    if (sel.progress === 'build') return 'Under construction · ' + sel.progressPct + '%';
    return STATE_NAMES[sel.state] || capFirst(sel.state || '');
  }

  function setText(id, text) {
    var node = $(id);
    if (node && node.textContent !== String(text)) node.textContent = text;
  }

  function renderActions(s) {
    var panel = $('hud-actions');
    var grid = $('hud-action-grid');
    var actions = s.actions || [];
    var placing = s.placing;
    panel.hidden = !actions.length && !placing;
    if (panel.hidden) { hud.actionsKey = ''; return; }
    setText('hud-actions-title', placing
      ? 'Placing a ' + ((ENTITY_NAMES[placing.type] || ['building'])[0]).toLowerCase()
      : (MENU_NAMES[s.menu] || 'Actions'));
    $('hud-cancel').hidden = !placing;
    var key = JSON.stringify(actions);
    if (key === hud.actionsKey) return;
    hud.actionsKey = key;
    grid.textContent = '';
    actions.forEach(function (a) {
      var b = el('button', 'action' + (a.enabled ? '' : ' is-off'));
      b.type = 'button';
      b.dataset.action = a.id;
      b.dataset.key = a.key;
      if (!a.enabled) b.setAttribute('aria-disabled', 'true');
      var cap = el('span', 'keycap', a.hotkey || '');
      cap.setAttribute('aria-hidden', 'true');
      b.appendChild(cap);
      var words = el('span', 'action-words');
      words.appendChild(el('span', 'action-name', actionName(a)));
      var why = blockText(a);
      var note = costText(a.cost) + (a.count > 1 ? ' · all ' + a.count : '') + (why ? ' · ' + why : '');
      words.appendChild(el('span', 'action-note', note));
      b.appendChild(words);
      b.title = actionName(a) + (a.hotkey ? ' (' + a.hotkey + ')' : '');
      b.addEventListener('click', function () {
        if (a.enabled) {
          shell.send(CMD.action, a.id);
        } else {
          hudToast(actionName(a) + ' is not available · ' + (why || 'not now').toLowerCase());
        }
        returnFocusToMap();
      });
      grid.appendChild(b);
    });
  }

  function renderHud(s) {
    if (!s || s.phase === 'lobby') return;
    var you = s.you || {};
    var me = (s.players || []).find(function (p) { return p.id === s.local; }) || {};
    setText('hud-food', you.food != null ? you.food : 0);
    setText('hud-wood', you.wood != null ? you.wood : 0);
    setText('hud-gold', you.gold != null ? you.gold : 0);
    setText('hud-stone', you.stone != null ? you.stone : 0);
    setText('hud-pop', (you.pop || 0) + '/' + (you.popCap || 0));
    var pct = you.popCap ? Math.min(100, Math.round((you.pop || 0) * 100 / you.popCap)) : 0;
    $('hud-pop-bar').style.width = pct + '%';
    $('hud-pop-meter').setAttribute('aria-label', (you.pop || 0) + ' of ' + (you.popCap || 0) + ' population used');
    setText('hud-age', (AGES[you.age] || 'Dark') + ' Age');
    setText('hud-techs', plural(you.techs || 0, ['tech learned', 'techs learned']));
    setText('hud-villagers', me.villagers || 0);
    setText('hud-military', me.military || 0);
    setText('hud-buildings', me.buildings || 0);
    setText('hud-civ', you.civName ? you.civName + ' · local skirmish' : 'Local skirmish');

    var placing = s.placing;
    var hint = placing ? prose(touchWords(placing.detail)) : prose(touchWords(s.hint));
    setText('hud-hint', hint || 'Select something of yours on the map to see what it can do.');
    $('hud-hint').classList.toggle('is-warning', !!(placing && !placing.valid));
    var hover = s.hoverTitle ? prose(s.hoverTitle) + (s.hoverDetail ? ' · ' + prose(s.hoverDetail) : '') : '';
    setText('hud-hover', hover);
    $('hud-hover').hidden = !hover;

    var help = $('hud-help');
    help.hidden = !s.help;
    $('hud-help-toggle').setAttribute('aria-pressed', s.help ? 'true' : 'false');

    var toastText = performance.now() < hud.localToastUntil ? hud.localToast : prose(touchWords(s.toast));
    var toast = $('hud-toast');
    toast.hidden = !toastText;
    setText('hud-toast', toastText || '');
    toast.dataset.severity = performance.now() < hud.localToastUntil ? 'warning' : (s.toastSeverity || 'neutral');

    var sel = s.selection || {};
    var selPanel = $('hud-selection');
    selPanel.hidden = !(sel.count > 0 && sel.focus);
    if (!selPanel.hidden) {
      setText('hud-sel-title', selectionTitle(sel));
      var tag = $('hud-sel-tag');
      tag.textContent = sel.own ? 'You' : 'Enemy';
      tag.classList.toggle('is-enemy', !sel.own);
      var label = sel.farmFood ? 'Food' : 'HP';
      setText('hud-sel-hp', label + ' ' + sel.hp + '/' + sel.maxHp);
      var hpPct = sel.maxHp ? Math.max(0, Math.min(100, Math.round(sel.hp * 100 / sel.maxHp))) : 0;
      $('hud-sel-hp-bar').style.width = hpPct + '%';
      $('hud-sel-meter').setAttribute('aria-label', (sel.farmFood ? 'Food ' : 'Hit points ') + sel.hp + ' of ' + sel.maxHp);
      setText('hud-sel-detail', selectionDetail(sel));
      var h = heraldry(sel.own ? you.civ : ((s.players || []).find(function (p) { return p.id !== s.local; }) || {}).civ);
      var holder = $('hud-sel-shield');
      var key = (sel.own ? 'own' : 'enemy') + ':' + h.c;
      if (holder.dataset.key !== key) {
        holder.dataset.key = key;
        holder.textContent = '';
        holder.appendChild(shieldSvg(h.c, '#2b2116', h.icon, 56));
      }
    }
    renderActions(s);
  }

  function returnFocusToMap() {
    var canvas = $('canvas');
    if (canvas && canvas.focus) canvas.focus({ preventScroll: true });
  }

  // --- end of match ----------------------------------------------------------
  var ending = { key: '' };

  function renderEnd(s) {
    var players = s.players || [];
    var me = players.find(function (p) { return p.id === s.local; }) || players[0] || {};
    var foe = players.find(function (p) { return p.id !== s.local; }) || {};
    var key = [s.result, s.winner, s.tick].join(':');
    var fresh = key !== ending.key;
    ending.key = key;
    var title = s.result === 'victory' ? 'Victory' : (s.result === 'defeat' ? 'Defeat' : 'Draw');
    setText('end-title', title);
    var mine = me.civName || 'Player 1', theirs = foe.civName || 'the AI';
    var line = s.result === 'victory' ? 'The ' + mine + ' hold the field. The ' + theirs + ' are broken.'
      : s.result === 'defeat' ? 'The ' + theirs + ' hold the field. The ' + mine + ' are broken.'
      : 'Neither side holds the field.';
    setText('end-line', line);
    [['end-p1', me, 'P1', s.result === 'victory'], ['end-ai', foe, 'AI', s.result === 'defeat']].forEach(function (row) {
      var node = $(row[0]);
      var p = row[1];
      var wins = row[3];
      var h = heraldry(p.civ);
      node.style.setProperty('--tincture', h.c);
      node.classList.toggle('is-victor', wins);
      node.classList.toggle('is-fallen', !wins && s.result !== 'draw');
      node.querySelector('.tag').textContent = wins ? 'Victor' : (s.result === 'draw' ? 'Draw' : 'Fallen');
      node.querySelector('.who').textContent = row[2];
      node.querySelector('.civ').textContent = p.civName || '';
      node.querySelector('.fate').textContent = wins ? 'Holds the field'
        : (s.result === 'draw' ? 'Stands, but cannot act' : (p.townCenter ? 'Broken in the field' : 'Town Center lost'));
    });
    setText('end-time', clockText(s.seconds));
    var rows = [
      ['Age reached', AGES[me.age] || '', AGES[foe.age] || ''],
      ['Techs learned', me.techs || 0, foe.techs || 0],
      ['Villagers', me.villagers || 0, foe.villagers || 0],
      ['Military', me.military || 0, foe.military || 0],
      ['Buildings standing', me.buildings || 0, foe.buildings || 0],
    ];
    var body = $('end-tally');
    body.textContent = '';
    rows.forEach(function (r) {
      var tr = el('tr');
      var th = el('th', null, r[0]);
      th.scope = 'row';
      tr.appendChild(th);
      tr.appendChild(el('td', null, String(r[1])));
      tr.appendChild(el('td', null, String(r[2])));
      body.appendChild(tr);
    });
    if (fresh) hideNote('end-note');
    return fresh;
  }

  // --- screens ---------------------------------------------------------------
  var screen = '';

  // The MixMash hub bar (src/kit/nav.js) opens expanded and spans the top of
  // the screen, right where the lobby and end scroll headings sit on a phone
  // on its side. Fold it to its handle whenever one of those scrolls is up.
  // The bar is built on DOMContentLoaded, which a fast engine can beat, so
  // this also runs once the page has loaded (see wiring below).
  function tuckNav() {
    var nav = window.__mixmashNav;
    if (!nav || (screen !== 'lobby' && screen !== 'end')) return;
    if (!nav.isCollapsed()) nav.collapse();
  }

  function show(name) {
    if (name === screen) return false;
    screen = name;
    document.body.dataset.empiresScreen = name;
    $('lobby').hidden = name !== 'lobby';
    $('lobby').classList.toggle('is-open', name === 'lobby');
    $('hud').hidden = name !== 'hud';
    $('match-end').hidden = name !== 'end';
    $('match-end').classList.toggle('is-open', name === 'end');
    if (name !== 'lobby') stopAllWaves();
    tuckNav();
    return true;
  }

  shell.ready = function (version, civs) {
    if (version !== BRIDGE_VERSION || !Array.isArray(civs) || !civs.length) {
      console.warn('[empires] unsupported shell bridge version', version);
      return;
    }
    shell.version = version;
    shell.civs = civs;
    shell.mode = 'bridge';
    document.documentElement.dataset.empiresShell = 'bridge';
    var hint = $('start-hint');
    if (hint) hint.style.display = 'none';
    rewordGuide();
    buildLobby();
  };

  // The Command Basics guide describes the classic canvas lobby; with the
  // banner lobby the lobby rows change.
  function rewordGuide() {
    var keys = $('guide-lobby-keys');
    if (keys) keys.innerHTML = '<kbd>&larr;</kbd> <kbd>&rarr;</kbd> / <kbd>Enter</kbd>';
    var keysText = $('guide-lobby-keys-text');
    if (keysText) keysText.textContent = 'In the lobby: choose P1 or AI at the top, move between banners, then assign one.';
    var touch = $('guide-lobby-touch');
    if (touch) touch.textContent = 'Tap P1 or AI at the top, then tap a banner to assign it. Tap Start game to begin.';
  }

  shell.state = function (s) {
    if (shell.mode !== 'bridge' || !s) return;
    shell.last = s;
    if (s.phase === 'lobby') {
      lobby.picks = [s.lobby ? s.lobby.player : 0, s.lobby ? s.lobby.ai : 0];
      var entered = show('lobby');
      renderLobby();
      sizeBanners();
      if (entered) {
        hideNote('lobby-note');
        requestAnimationFrame(sizeBanners);
        if (!guideOpen()) focusLobby();
      }
    } else if (s.phase === 'playing') {
      if (show('hud')) returnFocusToMap();
      renderHud(s);
    } else if (s.phase === 'over') {
      var opened = show('end');
      var fresh = renderEnd(s);
      if ((opened || fresh) && !guideOpen()) {
        var again = $('end-again');
        if (again) again.focus({ preventScroll: true });
      }
    }
  };

  function guideOpen() {
    var g = $('shortcuts');
    return !!(g && g.classList.contains('is-open'));
  }

  shell.focusTarget = function () {
    if (screen === 'lobby') return document.querySelector('#lobby-banners .banner.is-selected') || $('lobby-start');
    if (screen === 'end') return $('end-again');
    return null;
  };

  // --- keyboard --------------------------------------------------------------
  // Window capture runs before SDL's listeners (this file loads before the
  // glue). On the lobby and end screens no key reaches the engine; the page
  // handles them. In play, keys aimed at a HUD button stay with the page.
  function onKey(e) {
    if (shell.mode !== 'bridge' || !screen) return;
    if (e.code === 'F3') return;            // shell telemetry overlay
    if (guideOpen()) return;                // the guide guards its own keys
    var target = e.target;
    if (screen === 'hud') {
      if (target && target.closest && target.closest('#hud')) e.stopImmediatePropagation();
      return;
    }
    e.stopImmediatePropagation();
    if (e.type !== 'keydown' || screen !== 'lobby') return;
    var banners = Array.prototype.slice.call(document.querySelectorAll('#lobby-banners .banner'));
    var here = target && target.closest ? target.closest('.banner') : null;
    var move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      var at = banners.indexOf(here);
      var next = at < 0 ? Math.max(0, lobby.picks[lobby.side]) : (at + move + banners.length) % banners.length;
      if (banners[next]) banners[next].focus();
      return;
    }
    var onOtherButton = target && target.closest && target.closest('button') && !here;
    if (e.code === 'Space' && !onOtherButton) {
      e.preventDefault();
      startMatch();
    }
  }
  ['keydown', 'keyup', 'keypress'].forEach(function (type) {
    window.addEventListener(type, onKey, true);
  });

  // --- wiring ----------------------------------------------------------------
  window.addEventListener('DOMContentLoaded', function () {
    // nav.js registered its DOMContentLoaded builder first, so the bar exists now.
    tuckNav();
    fillBunting($('lobby-bunting'), 18);
    fillBunting($('end-bunting'), 18);
    document.querySelectorAll('[data-tear]').forEach(function (node) {
      node.style.clipPath = tearPolygon(Number(node.dataset.tear) || 41, 44, 1.3);
    });
    var helpToggle = $('hud-help-toggle');
    if (helpToggle) helpToggle.addEventListener('click', function () { shell.send(CMD.help); returnFocusToMap(); });
    var helpClose = $('hud-help-close');
    if (helpClose) helpClose.addEventListener('click', function () { shell.send(CMD.help); returnFocusToMap(); });
    var controls = $('hud-controls');
    if (controls) controls.addEventListener('click', function () {
      if (window.__empiresShortcuts) window.__empiresShortcuts.open();
    });
    var top = document.querySelector('.hud-top');
    var syncTop = function () {
      if (top && top.offsetHeight) document.documentElement.style.setProperty('--hud-top', top.offsetHeight + 'px');
    };
    if (top && typeof ResizeObserver === 'function') new ResizeObserver(syncTop).observe(top);
    window.addEventListener('resize', syncTop);
    var cancel = $('hud-cancel');
    if (cancel) cancel.addEventListener('click', function () { shell.send(CMD.cancel); returnFocusToMap(); });
    $('end-again').addEventListener('click', function () {
      shell.send(CMD.rematch);
      showNote('end-note', 'The heralds are sent · ' + matchupText());
    });
    $('end-change').addEventListener('click', function () {
      shell.send(CMD.lobby);
      showNote('end-note', 'Back to the lobby to choose civilizations');
    });
  });

  if (typeof Module === 'object' && Module) {
    Module.empiresShell = shell;
  }
  shell.input = input;
  window.__empiresShell = shell;
})();
