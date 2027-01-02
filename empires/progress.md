Original prompt: Restore /empires/ as Age of Dave backed by the real aoe2-clone RTS instead of the old placeholder prototype.

## 2026-07-06

- Replaced the old EMPIRES Vite build with a static Age of Dave command-center page.
- Copied selected sprite atlases from `/Users/daverobertson/Desktop/Code/10-projects/active/aoe2-clone/assets/sprites` into `empires/assets/sprites`.
- The page exposes `window.render_game_to_text()` and `window.advanceTime(ms)` for browser verification.
- Current truth: Age of Dave is a native C++/SDL alpha; browser/WASM port is not shipped yet.
- Next suggested work: build the actual browser port from `aoe2-clone` instead of extending the launcher.

## 2026-07-07

- Built the suggested browser/WASM port: added an Emscripten CMake target to `aoe2-clone` (SDL3 vendored via FetchContent for the wasm toolchain, `net`/multiplayer excluded from the web build since raw sockets and subprocess spawning have no browser equivalent, main loop driven via `emscripten_set_main_loop_arg`).
- Replaced this launcher page with the real build: `empires/index.html` now loads `assets/aoe2-clone.js`/`.wasm` onto a full-bleed canvas; the game draws its own lobby/HUD, so the launcher's DOM status panel and sprite atlases are no longer used and were removed.
- Verified in an actual Chrome window: the civ-selection lobby renders correctly (not the old placeholder, not this launcher). Fixed one real browser-compat bug along the way — `ALLOW_MEMORY_GROWTH` backs wasm memory with a "resizable" `ArrayBuffer`, which this Chrome version's `TextDecoder.decode()` rejects outright; switched to a fixed `INITIAL_MEMORY` instead.
- Current truth: local skirmish vs AI works in the browser build; LAN/internet multiplayer remains desktop-only (SDL3 native app).

## 2026-10-14

- Published aoe2-clone `main` at `338a61b` (PRs #2–#7): shaded 2.5D sprite atlases now ship in the web build (`aoe2-clone.data`, 812 KB preloaded), primitives batched (in-match draws/frame 1,462 → 63 desktop, 438 → 39 mobile), HiDPI canvas capped at 2x, narrow-screen HUD (menu clearance, wrapped resource grid, hints hidden < 600 px).
- Shell: `locateFile` points side files at `./assets/`, `devicePixelRatio` capped at 2, F3 panel moved top-right.
- Publish = `tools/build_web.sh` in aoe2-clone, then copy `build-web/src/app/aoe2-clone.{js,wasm,data}` into `empires/assets/`.
- Later the same day: replaced the `338a61b` build with the 2x realistic sprite pass from aoe2-clone PR #13 (branch `claude/sprites-2x-realistic-1014`): atlases authored at twice the on-screen resolution (`sourceScale` 2, `aoe2-clone.data` 2.3 MB), layered grass without the per-tile repeat, caustic water, clumped canopies, faceted rocks, plaster and mossy-roof buildings with lit windows, cloth-textured units with rim light and baked contact shadows, and sprites for the shallows, hills and road tiles that still rendered as grey diamonds. Shell unchanged. Verified in headless Chromium: lobby, Space to skirmish, no page errors.
- Follow-up build from the same engine branch (`b9ac353`): unit rigs 1.3x larger (a villager is about 32 px tall on screen, the scout 40), `shallows_<mask>` shoreline autotiles so fords dry out toward their banks, and 2x UI icons with the magenta fringe removed from team regions. `aoe2-clone.data` is now 3.0 MB. Re-verified in headless Chromium with no page errors.

## 2026-10-17

- Published aoe2-clone `main` at `207a4e3` (PRs #14, #16, #10, #11 since the last build): sprite ground shadows drawn in one pre-pass before the sprites (web draws/frame 63 → 41) at #13's lighter shadow alphas, `--map-size` option, and the status naming change. Files come from main's CI `web-build` artifact (run 39035880192), which #11 now produces and smoke-tests in headless Chrome on every push. `aoe2-clone.data` is byte-identical to the previous build; `.wasm` 1,274,009 bytes. Shell unchanged.
- Verified locally in headless Chromium: lobby, Start Skirmish, no page errors or failed requests.
- Same day, second update: published aoe2-clone `main` at `95952be`, which adds #8 (AI stalemates resolved so matches actually end) and #9 (soft trampled-earth pads under buildings, `aoe2-clone.data` 3.09 MB). Built on the box with emsdk 6.0.12 via `tools/build_web.sh`, not hosted Actions; aoe2-clone's `tools/web_smoke/smoke.mjs` passed on the output (696 frames, no problems). Shell unchanged.

## 2026-11-28 | Medieval web shell brief

Players need a clear path from loading to choosing a civilization and starting a skirmish. Apply the Medieval scroll, parchment notice and keycap ledger to the existing HTML shell. Show measured progress when the browser supplies a total, retain the capability probe's supported and unsupported states, and let Continue close Command Basics without starting the match. The lobby's existing start control remains available after dismissal.

The scope is the loading, compatibility and Command Basics shell, including keyboard focus and light and dark palettes. The C++ canvas, game rules, key bindings and managed saves have no migration. Theme preference is browser local. The shell uses the existing Emscripten lifecycle and retains serif fallbacks when web fonts are unavailable. Verify both portrait mobile and desktop for viewport overflow, keyboard dismissal, and explicit lobby start. Use the existing WebGL 1 regression check and verify the advisory SIMD case.

## 2026-11-30 | aoe2-clone bc573b3 (touch controls), draft

- Published aoe2-clone `main` at `bc573b3` (#30: tap to command, one-finger pan, pinch zoom, hold-drag box select, two-tap build placement, touch lobby). Files come from main's self-hosted CI `web-build` artifact, run 46246341556: `aoe2-clone.wasm` 1,308,393 B, `.js` 216,398 B, `.data` 4,018,018 B (sha256 in the PR). Replaces the stale #210 copy (`e55e46a`).
- Shell: removed the Order switch (`setupTouchOrders`), which withheld canvas touches and replayed taps as right clicks, and while armed swallowed multi-finger touches. The engine now reads SDL finger events itself, so the shell adds no touch listeners and the canvas has `touch-action: none`. Agreed with Scaler (3D), Nov 30.
- Shell: the page title is held by a MutationObserver on `<head>` plus a reassert in `Module.postRun`, replacing the 500 ms timer that lost to SDL's "AoE2 Clone" window title.
- Shell: engine side files load with `?v=bc573b3` (`EMPIRES_ENGINE_BUILD` in `shell.js`, and the script tag in `index.html`). Cache v105, because Front of House 0.4.8 (#219, v101), 0.4.9 (#220, v103) and 0.5.0 (#221, v104) all landed on gh-pages first. The #221 show-clock and show-timeline precache entries are kept.
- Shell: on touch devices the start banner says "Tap to start"; desktop still says "Click or press Space to start". Agreed with Scaler (3D), Nov 30.
- Shell: on touch phones the start banner no longer overlaps the Controls ribbon. Portrait stacks the banner above the ribbon; landscape sits it to the right. Desktop layout is unchanged.
- Shell: on touch devices Command Basics leads with the touch rows and hides the key/mouse rows. The overlay and card use `touch-action: pan-y` so a pinch does not zoom the page; the card still scrolls. Desktop rows are unchanged. Agreed with Scaler (3D), Nov 30.
- The lobby civ-picker footer ("Up/Down select Enter confirm / Tab player/AI") is drawn by the aoe2-clone engine (`src/render/renderer.cpp`, `lobby.touch` from `src/app/main.cpp`), not this shell. Not patched here.
- Command Basics: touch rows now describe the #30 gestures; the "lobby civ choice still needs a keyboard" note is gone. Desktop bindings unchanged.

## 2026-12-06 | aoe2-clone 67e805a (lobby touch hints), draft

- Refreshed the Empires engine copy from `bc573b3` to aoe2-clone `main` at `67e805a`, which includes #31 (`fff7481`): the lobby touch hint copy now survives a finger down and the shell's synthetic Space, which previously cleared `lobbyTouch` and flipped phones back to the keyboard footer. Files come from main's self-hosted CI `web-build` artifact, run 47617781615 (green): `aoe2-clone.wasm` 1,308,651 B, `.js` 216,560 B, `.data` 4,018,018 B (unchanged from `bc573b3`).
- Shell: `EMPIRES_ENGINE_BUILD` and the script tag now use `?v=67e805a`. No other shell or page change; the #218 touch fixes stay as merged.
- Cache v107 (gh-pages was at v106 after #218, #215 and #217).

## 2026-12-06 | Full Medieval design: banner lobby, HUD, victory and defeat

Brief. Players should meet the whole Empires Medieval design, not only the loading scroll: choose a civilization from waving heraldic banners, play with a parchment HUD, and end on a victory or defeat scroll that shows the tally and offers a rematch. Smallest scope: the three screens in HTML over the canvas, all fed by the engine. Exclusions: game rules, balance, key bindings, saves, multiplayer (local skirmish only). Data: no new storage; the engine holds the lobby picks so a rematch or the next match reuses them. Dependency: aoe2-clone web shell bridge (#32). Risk: a stale engine build without the bridge, handled by keeping the classic canvas screens until `ready()` arrives. Acceptance: the lobby, HUD and end scroll fit 1280x800, 1440x900, 390x844 and 844x390 with no page scroll; picks reach the engine; Start reaches play; an action press issues the engine's own command; a blocked action says why; reduced motion leaves banners still; touch targets stay at least 44 px.

- `empires/assets/ui.js` opts into the bridge (`Module.empiresShell`), renders the snapshots and sends command codes. `test/empires-shell-smoke.mjs` section 5 checks the page against the bridge contract with a stand-in engine; section 6 drives a real skirmish once a bridge build is published (classic builds log and pass).
- Engine side: aoe2-clone PR #32. Publishing it here needs that PR's CI `web-build` artifact copied into `empires/assets/` with the build id bumped, as for #227.


### Release handoff for the bridge engine (eca6fa9)

- The page and the engine ship as one unit. `empires/assets/engine.json` records the build, the CI run, and the byte size and SHA-256 of `aoe2-clone.js`, `.wasm` and `.data`. `test/empires-engine.test.mjs` (in `npm test`) fails if those files, `EMPIRES_ENGINE_BUILD` in `shell.js` or the `aoe2-clone.js?v=` tag in `index.html` disagree, so the tag cannot move without the files and the files cannot move without the tag.
- This branch still ships the `67e805a` engine and tag (run 47617781615). Bumping the tag to `eca6fa9` here without the files would label old files as new, which the test now rejects.
- Release, once Dave approves merging aoe2-clone #32 and publishing: unzip the `web-build` artifact from the engine's CI (pre-merge preview: artifact 15978404114, run 47628413062, `eca6fa9`; prefer the post-merge `main` run and its sha), then run `node empires/tools/release-engine.mjs --from <unzipped dir> --build <sha> --run <run id> --artifact <id>`. It copies all three files, writes `engine.json`, sets both `?v=` tags and bumps `sw.js` VERSION by one, so a returning browser refetches the precached shell and page and then requests the engine files under the new tag. Then `npm run admin:index`, a CHANGELOG line, `npm test` and `npm run smoke:mobile` (section 6 drives the real bridge engine).
- Preview evidence (Mixmash Multiviewer, Dec 6): `eca6fa9` from artifact 15978404114 with shell `c3a935d`; the bridge reported Town Center 300/300 HP and an idle villager at 25 HP; 29 private screenshots of the lobby before and after tap, HUD selections, build menu, help and controls at 1280x800, 390x844 and 844x390. End of match still under test.

### Preview QA fixes (Dec 6, real eca6fa9 engine)

- Lobby touch hint: shown on touch screens at every size as one line ("Tap P1 or AI, then tap a banner"); the decorative bunting is dropped on phones to make room.
- Placement and hints on touch: the engine words hints for the input it last saw, and taps on the page's banners and HUD buttons never reach it, so a phone could be told to left-click. `ui.js` tracks the page's own pointer and rewords the engine's mouse hints, placement detail and toasts the way the engine's `touchHint()` does.
- Action labels: hotkey keycaps are hidden on touch screens; phone portrait gives the action panel the full width above the minimap row, with the selection beside the minimap (engine minimap: 128 px below 600 px wide, 184 px otherwise, 16 px margin).
- Help: Close moved into the heading row, so nothing covers the last line; tighter rows so the desktop list fits; touch screens get touch rows instead of hotkey rows.
- Phone landscape: one bottom row beside the 184 px minimap, three action columns, a fixed 200 px selection column, so the build menu stays below the top bar and names fit. Command Basics gets a wider, tighter card with no sub line, so all five touch rows show above Continue.
- Victory and defeat: banners and tally share one body; the tally never shrinks (the banner cloth gives way instead) and sits beside the banners from 640 px wide, so the buttons never sit on the results.
- Hub bar: the MixMash bar collapses to its handle when the lobby or end scroll opens, and the scroll headings keep clear of the handle and the theme switch. The bar is built on DOMContentLoaded, which a fast engine (the smoke stub) beats, so `ui.js` also folds it once the page has loaded; before that fix the 844x390 lobby heading sat under the expanded bar (Mickey retest of 93dd103).
- Hub bar opened by hand (Mickey retest of 25a82a5, real 844x390 lobby): the open bar spans the top 56 px (x12 to 521) and covered 22 px of the title. In short landscape the bunting now keeps that band and the heading starts at about 60 px; 10 px rollers, 6 px scroll gaps and 1 px tally row padding pay for it. Section 5 opens the bar by its handle over the lobby and the end scroll at every size and checks the heading and side ribbons stay clear, then closes it.
- Placement copy: desktop keeps the engine's own detail, "Left click place · Right click cancel"; touch shows "Tap a tile, then tap it again to place · Hold or tap Cancel to stop". The smoke asserts both strings exactly.
- Checks (`test/empires-shell-smoke.mjs` section 5, every size): lobby touch hint visible and not cut; title and side ribbons clear of the hub bar and theme switch; lobby and end scrolls do not overflow; Command Basics shows every touch row above Continue; HUD panels stay below the top bar and off the minimap; no action or selection name clips (including "Barracks" and "Mining camp"); placement speaks touch on phones and mouse on desktop; help list fully visible with Close clear of it; tally fully above the buttons for victory and defeat.

### One complete build or a recovery message (Q-013, 2027-01-01)

- `index.html` is now the only file that names the engine build. `#empires-engine` holds the build and the `.wasm` and `.data` hashes, and the `aoe2-clone.js` tag carries `?v=` and `integrity`. `EMPIRES_ENGINE_BUILD` is gone from `shell.js`, so a cached shell cannot disagree with the page. `release-engine.mjs` writes all of it; the release steps above are otherwise the same.
- `shell.js` runs the engine only when all three files match those hashes. Anything else shows the recovery message. `sw.js` (cache v116) matches `?v=` files by exact build when offline.
- `test/empires-offline-build-smoke.mjs` publishes two builds and drops the network at each point of the update. On the code before this change, 8 of its 11 cases failed.
