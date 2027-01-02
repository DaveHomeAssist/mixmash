# Front of House

**Status:** early playable at `mixmash.games/front-of-house/`. The career runs from the Oak St. Lot through Fathom Hall, Loam Shell and Split Acre, with Sandbox and a wet-lot scenario ([CT-DEC-11](docs/DECISIONS.md#ct-dec-11-rooms-after-the-lot), Proposed). Phases are in [`ROADMAP.md`](ROADMAP.md). Dave signed off the first playable for homepage promotion on 2026-10-05. The hub lists it as **Early playable**. Its `noindex` and sitemap exclusion remain unchanged; search promotion is a separate decision.
The name was decided on 2026-10-01 ([CT-DEC-06](docs/DECISIONS.md#ct-dec-06-name-and-route)); "Concert Tycoon" was the working title, and this folder was `tycoon/` until then. It is a standalone game ([CT-DEC-08](docs/DECISIONS.md#ct-dec-08-standalone-game)).

Front of House is a management game in the tradition of RollerCoaster Tycoon and Zoo Tycoon, set in concert promotion and live production. The player builds a venue, books an artist, sells the show, gets through show night and settles the money. A career starts with a rented parking lot and a PA, and ends with the player running their own festival grounds.

Equipment/model work follows the [ECP-1.0 contract](../docs/EQUIPMENT_PLATFORM_CONTRACT.md)
and [FOH adapter guidance](docs/EQUIPMENT_PLATFORM_ADAPTER.md).
Instruction adoption does not implement asset reuse or change gameplay.

## Documents

Start new feature planning with the [multiple-choice decision packet](docs/DECISION_PACKET.md), [feature briefs](docs/FEATURE_BRIEFS.md), and [next steps record](docs/NEXT_STEPS.json). D1–D11 are settled; CT-DEC-19 delegates subsequent routine choices to Codex.

The [2027-01-01 six-phase implementation plan and booking proof](docs/FEATURE_BRIEFS.md#foh-q010--one-booking-through-the-integrated-hud-2027-01-01) reconcile the October comparison with 0.10.0. Start with one real booking through the current HUD and exact next-show cash. Repeat the acceptance journey with `node front-of-house/tools/booking-journey-smoke.mjs`; the release roadmap keeps the later dependencies and decisions.

The set follows the usual game-production paperwork: a design document (GDD), rules spec, world bible and decision log for what the game is; a screen flow, string table and glossary for what the player sees; an asset manifest, game catalogue and save schema for how it is built; and a roadmap, release checklist, known-issues list and dev log for how it ships. Four of them are generated from the code and checked in CI, so they cannot drift.

| File | Owns | Status |
| --- | --- | --- |
| [`docs/MANUAL.md`](docs/MANUAL.md) | Player guide to shows, venue controls, cameras and save recovery | Source-checked against the integrated release; engineering verification remains separate from human acceptance |
| [`docs/CAREER_BASELINE.md`](docs/CAREER_BASELINE.md) | Generated full career feasibility, per-tier results and exact save/accounting comparisons | Fixed seed engineering checks; balance and human acceptance remain separate |
| [`docs/DECISION_PACKET.md`](docs/DECISION_PACKET.md) | Multiple-choice product decisions and recommendations | D1 and D3–D11 accepted A; D2 accepted B; D6–D11 selected by Codex under delegated authority |
| [`docs/FEATURE_BRIEFS.md`](docs/FEATURE_BRIEFS.md) | Eleven bounded feature proposals, dependencies and acceptance | Proposed slices; sequence, realistic 3D target, crowd model, Select behavior and performance approach accepted separately |
| [`docs/NEXT_STEPS.json`](docs/NEXT_STEPS.json) | Evidence-dated project projection for the workspace board | Current projection; does not grant implementation approval |
| [`docs/PROTOTYPE_REVIEW.md`](docs/PROTOTYPE_REVIEW.md) | Archive/dependency integrity, isolated runtime evidence, provenance and reuse limits | Runtime checked with verified dependency replay; archive rights and device/human acceptance pending |
| [`docs/RENDER_CONTRACT.md`](docs/RENDER_CONTRACT.md) | Source-traced Lot adapter, coordinates, picking, cameras, lifecycle, fallback and parity cases | Historical specification against 522f3f2; Lot adapter now deployed; remaining art/device acceptance tracked separately |
| [`docs/LOT_BACKEND.md`](docs/LOT_BACKEND.md) | Isolated camera, WebGL backend, dimensional sample and verification commands | Backend and explicit preview deployed and live-verified; final art/device acceptance pending |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Frozen fixtures, full HUD/high-density/native Metal measurements, CI calibration and attached-display checks | Measured CI regression limits implemented; native evidence recorded separately from low-power and human acceptance |
| [`docs/LOT_SAMPLE.md`](docs/LOT_SAMPLE.md) | Source-owned dimensional candidate, scene cues and manifest | Technical candidate deployed; close-up art and physical/human acceptance remain open |
| [`docs/GDD.md`](docs/GDD.md) | The design: pillars, modes, the first playable loop, progression, and what each system includes now versus later | Draft |
| [`docs/RESEARCH.md`](docs/RESEARCH.md) | Gameplay dynamics for research, prerequisites, upgrade branches, operating costs, venue development and the first experiment | Broader progression remains proposed (CT-DEC-13); accepted three-project Lot pilot is delivered |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Decision log, CT-DEC-01 to CT-DEC-31 | Accepted and delegated engineering policies; CT-DEC-10 (the Lot career), CT-DEC-11 (rooms after the Lot) and CT-DEC-13 (research progression) proposed |
| [`docs/WORLD.md`](docs/WORLD.md) | The fictional acts and venues, and every name check | Active |
| [`docs/RULES.md`](docs/RULES.md) | Rules specification: every formula with its inputs, outputs and adjustable value names, plus a worked example | Implemented in `engine.mjs` |
| [`docs/CATALOG.md`](docs/CATALOG.md) | Game catalogue: the phases, every engine action with its refusals, the action-by-phase transition grid, modes, rooms, incidents with their timing windows, objects, acts and the saved state's shape | Generated by `npm run docs:front-of-house`; never edit by hand |
| [`docs/SCREENS.md`](docs/SCREENS.md) | Screen flow: every screen, window and edge path, what each control sends to the engine, the show-night timeline and the keys | Active; hand-written |
| [`docs/STRINGS.md`](docs/STRINGS.md) | String table: the copy tables in `game.js` and the labels in `data.mjs` | Generated by `npm run docs:front-of-house`; never edit by hand |
| [`docs/ASSETS.md`](docs/ASSETS.md) | Asset manifest: every sprite (measured), the library, what is drawn in code, other files and sound, from the register in `sprites/manifest.mjs` | Generated by `npm run docs:front-of-house`; never edit by hand |
| [`docs/GLOSSARY.md`](docs/GLOSSARY.md) | One meaning per term, linked to its rule | Active |
| [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) | Open and fixed issues with severity, evidence and next step | Active from 2026-10-02 |
| [`docs/QA_AUDIT.md`](docs/QA_AUDIT.md) | Adversarial QA audit of 0.1.1: methods, defects FOH-QA-001 to 014, release gate and what was not covered | 2026-10-07; fixes shipped in 0.1.2; human and device review open |
| [`docs/RELEASE.md`](docs/RELEASE.md) | Release checklist: every change, rollback, and the one-time public launch | Active from 2026-10-02 |
| [`docs/TIER_BASELINE.md`](docs/TIER_BASELINE.md) | Later-tier ordinary-career cohort, hold/cash/replay assertions and progression verdicts | Generated by `npm run sim:front-of-house-tiers`; Festival touring requirements included; human/device acceptance remains separate |
| [`docs/BALANCE_BASELINE.md`](docs/BALANCE_BASELINE.md) | Balance tables and pass/fail verdicts from the simulator | Generated by `npm run sim:front-of-house`; never edit by hand |
| [`docs/SAVE_FORMAT.md`](docs/SAVE_FORMAT.md) | Save schema version 2, the save namespace, validation, the migration policy and the version 1 to 2 migration | Draft; namespace `front_of_house_v1` is fixed |
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | Visual pillars, palette, lighting phases, the production-desk UI, draft sprite specs and the conflicts to settle before any art is commissioned | Historical renderer reference plus realistic five-subject Lot sample specification under CT-DEC-18; visual acceptance pending |
| [`ROADMAP.md`](ROADMAP.md) | Releases, exit gates and next work, checked by `tools/roadmap` and rendered at [`roadmap/`](roadmap/index.html) | Current from 2026-12-24 |
| [`docs/ROADMAP_HISTORY.md`](docs/ROADMAP_HISTORY.md) | Phase records up to 0.9.1 | Archived, not updated |
| [`docs/HUD.md`](docs/HUD.md) | The HUD layout: a full-window board, a corner HUD, sheets, the camera, phones, the open questions and the done criteria, with mockups in `docs/hud/` | Accepted 2026-10-01 (CT-DEC-12). Build steps 1 to 7, including the deferred minimap, are on the roadmap |
| [`docs/FUTURE.md`](docs/FUTURE.md) | Historical expansion scope and later-system proposals | Original build order superseded by CT-DEC-14; unapproved feature details remain proposals |
| [`progress.md`](progress.md) | Log of each work session | Active |

### Documents that start later

| File | Starts when |
| --- | --- |
| Renderer expansion | The [Lot adapter](docs/LOT_BACKEND.md) is implemented; additional venues follow the bounded Lot validation and their own acceptance evidence. |

## Source-of-truth rules

**Knowledge reconciliation, 2026-10-04:** this index routes current topics to their owners. Production behavior is established by the deployed code; accepted design by the decision log; unapproved feature scope by the briefs. Dated session notes, exports, mockups and prototype screenshots are supporting history, not release evidence. Keep historical names such as Concert Tycoon on source artifacts; use Front of House for current project records. Do not replace accepted decisions with a newer draft.

1. **Numbers live in code.** `front-of-house/data.mjs` owns every adjustable value and content table. The documents use the value's name (for example `DOOR_SPLIT`), not the number, apart from worked examples, which are labeled as such and checked by tests.
2. **Generated documents say so.** Any generated file starts with a "do not edit by hand" header, and CI fails if it doesn't match the code.
3. **This folder is canonical.** The Notion page "Concert Tycoon Ideas" (DB | Capture) is where ideas come in, and it links here. If the two disagree, this folder wins.
4. **The design points to decisions.** Design text cites decision IDs (`CT-DEC-NN`), so changing a decision shows which parts of the design need another look.

## Architecture (CT-DEC-02)

This follows the MarsScape split in `mars/`:

- `front-of-house/engine.mjs` (exists): the game rules, with no DOM access, no `Math.random` and no clock. `applyAction(state, action)` returns `{ state, error }`; `evaluateVenue`, `evaluateShow`, `forecast`, `upfrontFor` and `settlementFor` give the screens their numbers; `migrateSave` converts older save versions and `normalizeState` validates every load and import. All randomness comes from a seeded generator, so the same seed and the same choices always produce the same result.
- `front-of-house/data.mjs` (exists): adjustable values and content tables (objects, artists, incidents, balance targets).
- `front-of-house/test-engine.mjs` (exists): rule-by-rule tests, the worked example, determinism, save validation and a save-code round trip through `src/kit/save.js`. Frozen saves live in `front-of-house/test/fixtures/`.
- `front-of-house/tools/docs.mjs` and `front-of-house/sprites/manifest.mjs` (exist): the reference generator and the hand-kept asset register it reads.
- `front-of-house/sim/` (exists): `simulate.mjs` writes `docs/BALANCE_BASELINE.md`; `reference.mjs` holds the layouts and strategies the tests and simulator share; `paired.mjs` prints paired comparisons of layouts, deals and incident responses on the same seeds (scripted policies, not in CI).
- `front-of-house/controls.mjs` (exists): every key binding in one table, read by both key handlers in `game.js`, matched word for word by the menu's key list, and checked for clashes by `test-engine.mjs`.
- `front-of-house/index.html`, `styles.css`, `game.js` (exist): the page, the production-desk theme, and the client. HTML panels for Book, Build, Promote, Show night and Settle; keyboard building on the board; show-night playback (12 seconds to curfew, skipped under reduced motion); the settlement sheet; save codes. The client turns input into engine actions and shows engine numbers; it computes no rules itself.
- `front-of-house/board.js` (exists): the isometric canvas. Stand-in prop sprites in `sprites/` draw over each footprint once all of them load, and the code-drawn boxes remain the fallback (and the only art for a stage turned away from the viewer). One table, `PROPS`, holds each prop's box and sprite geometry; incident markers, the light tower's beam and click removal follow the drawn sprite. The sprites are cached on first use, not precached. The lot, the sightline overlay, the cursor and ghost, and at night the overlay, additive beams, crowd dots and incident markers are still drawn in code.
- Saves go through the shared `src/kit/save.js` store under `front_of_house_v1` (see `docs/SAVE_FORMAT.md`). Save codes are checked for the namespace and schema before anything is written, so a bad code can't replace a good save.
- `window.render_game_to_text()` (the MIXMASH and MarsScape convention) and `window.__frontOfHouse` let the smoke test play the loop.

## Balance workbench

The [balance workbench](docs/BALANCE_WORKBENCH.md) compares six public-information
player policies through real engine actions, with matched seeds, held-out cohorts,
outcome distributions and exact replay. Run `npm run sim:front-of-house-workbench`.
Its reports diagnose tuning candidates without changing balance or legacy baselines.
Read the [600-career findings](docs/BALANCE_WORKBENCH_FINDINGS.md) for the measured
comparison and proposed investigations.

## Verification

| Command | Checks |
| --- | --- |
| `npm test` (includes `front-of-house/test-engine.mjs`) | Every rule in `docs/RULES.md`, the worked example to the dollar, determinism, save validation |
| `npm run docs:front-of-house` | Regenerates `docs/ASSETS.md`, `docs/CATALOG.md` and `docs/STRINGS.md`, and exits non-zero if the asset register, the engine's actions or the phases disagree with the code; CI then fails if the committed copies differ |
| `npm run sim:front-of-house-tiers` | Regenerates100-seed later-tier progression verdicts and fails on a broken accounting/replay assertion or threshold; CI checks generated drift |
| `npm run sim:front-of-house` | Regenerates `docs/BALANCE_BASELINE.md` (single shows and Lot careers on 300 seeds) and exits non-zero on a FAIL verdict; CI then fails if the committed copy differs |
| `npm run smoke:front-of-house-floor` | Exact classic floor cache/direct pixel and picking parity, invalidation, DPR, allocation fallback and disposal in Chromium and WebKit |
| `npm run perf:front-of-house-hud` | Full classic client/HUD fixed and moving camera diagnostics with a real service clock; use an empty private output directory |
| `npm run smoke:front-of-house` | Plays Book through Settle in Chromium through the real interface, then checks reload, save codes (a bad code changes nothing, and a version 1 code converts), the next show, the out-of-money stop and Start over, keyboard building, undo and redo by key, button and bulldozer drag, reduced motion, the board camera (zoom, pan, view turns, and tiles and clicks exact at every zoom), no page scroll in any phase from 1024 × 700 to 1920 × 1080, the Build and Show corner HUD (lot share, HUD coverage, no plate scrolls), keys 1 to 8 and the Details window, no sheet or window scrolling in any phase or room, the settlement, history and deals windows, the menu and its New game buttons, a whole show on a phone with every tab fitting, a 390px phone and small-text contrast, with no console errors |

## Publication note

This repository is public, and `gh-pages` is served as it is (`.nojekyll`), so everything here can be read at `mixmash.games/front-of-house/...`. Dave approved an **Early playable** homepage listing on 2026-10-05. The game page remains `noindex` and excluded from the sitemap; that separate search-promotion decision is still open. The service worker precaches the page shell for offline play.


### Live Lot departure trial

In Promote, open Live services and enable arrivals/queues. The settings show connected gates, bars and exits; a disconnected provider needs a clear path to the main audience floor. Doors refuse before charging if a required provider is unavailable. Menu → Camera enables the optional 3D Lot view.

After the incident response, Close show ends admission and bar service. Play/Pause, clock speed and +5 min then control normal departure; Finish departure advances to the last exit. The readout separates guests still inside from those departed. Settlement unlocks when the site clears, retaining cumulative attendance and the same receipts. Reload starts paused at the saved point. Older live shows imported without the new flow marker keep their original closing behavior.

### Food vendor trial

On the Lot, place one Food stall in Build (key 9). In Promote, enable Live services and open Facilities → Food to select Standard or Premium. The stall needs a clear route to the main floor. Its staff, power, stock and wages are vendor supplied; the promoter receives 25% of actual sales. Terms lock when doors open.

Standard sells $8 meals, stocks 80 and serves 2/minute; Premium sells $12 meals, stocks 160 and serves 4/minute. Guests share limited spending money with the bar, some decline higher prices, and food requests expire after six minutes. Green samples show the food queue. Open Food from Services for current demand/stock and the vendor ledger, or from settlement Revenue for the final receipt. Only house income enters career cash. Existing shows without a food contract keep their old finances.

### Sanitation trial

On the Lot, use connected portable units or place one Facility trailer (T). In Promote, enable Live services, then open Facilities → Sanitation. The trailer rents for $240 and adds three guest stalls when its $60 utility package is enabled; a dedicated cleaner costs $80. The quoted costs are paid once before doors and are production deductions under a door deal. Portable rentals remain separate and require no utilities or research. The trailer occupies3×2 tiles and draws1,500W.

Each guest makes one two-minute visit after their bar/food stop. Waiting expires after eight minutes. After twelve uses a stall waits for three minutes of cleaning; one cleaner handles one stall at a time. Purple samples show waiting/in-use guests. Facilities in Services shows visits, dirty stalls and cleaning progress; the same receipt opens from settlement Costs. Missed visits reduce restroom amenities without removing attendees or refunding tickets.

Facilities → Artist offers Sodium Arcade an optional quiet changing area, separate from guest stalls. Accepting needs a connected powered trailer and cleaner. Fulfillment adds up to two relationship points, with no artist-pay change; declining has no penalty. All terms lock at doors. Old shows without the trial retain their previous rules.

Native overview measurements: [`performance/2026-10-04-navigation-native.json`](performance/2026-10-04-navigation-native.json) records all twelve frozen-source full-client visible/hidden windows; interpretation and limitations are in [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).


### Recovery controls and pacing study

[Recovery findings](docs/BALANCE_RECOVERY_FINDINGS.md) compare adaptive beginner
and earlier venue strategies on fresh matched seeds. The
[workbench guide](docs/BALANCE_WORKBENCH.md) documents all ten controls and replay.
The original six-policy [findings](docs/BALANCE_WORKBENCH_FINDINGS.md) and source
baseline remain historical evidence. Pacing recommendations change no game rules.
