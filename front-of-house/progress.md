Original prompt: Create the starter documentation for the Concert Tycoon game concept (Notion capture "Concert Tycoon Ideas") so the project is in good shape from the start, and record the document locations in Notion.

## 2027-01-01: Comparison reconciled and one booking carried into show two (Q-010)

Dave asked for a phased implementation plan, checking current source first and starting with a real booking through the new HUD, show, settlement and next-show cash. Read `cc771d8` (0.10.0, v115, schema 3), decisions, the current queue and existing implementation plan before edits. The October comparison is historical: the integrated 3D HUD, four rooms, live services, settlement, research pilot and Festival zones already exist. Added the bounded Q-010 brief, five-state mapping, six dependency-ordered phases and cash proof to `FEATURE_BRIEFS.md`; corrected the roadmap/current next-steps labels and updated the same Notion plan/hub. Q-009 is covered, Q-004 remains unclaimed, and CT-DEC-44/45 remain pending.

Played a fresh production booking through visible controls: Sodium Arcade at Oak St. Lot, $500 guarantee, Suggested layout, $20 tickets/no ads, $125 rain ponchos. Cash was $3,000 → $410 at doors → $285 after response → $2,391 after signing and at the next booking. $1,620 tickets + $486 bar − $2,215 show costs − $500 artist = −$609 net. Checkpoint/unsigned reloads preserve cash; the signed receipt is read-only. Booked show two on the displayed affordable door deal, retaining layout and relationship +5. One upstream reload transport failure recovered on one retry; no save loss observed.

Added `tools/booking-journey-smoke.mjs` and its release-checklist entry. It imports only a fresh seeded career, then uses real UI controls with default 3D/live services. At 1440×900 light and 375×812 touch/dark, seed 170 books Sodium Arcade on guarantee, pays $2,590 at doors and $100 for the backup amp, collects $2,600 tickets + $780 bar, earns $690 net and carries exactly $3,690 into the next booking and reload. Verifies all five states, Summary/Ledger pages, paid response, show checkpoint, unsigned/signed reload, double-click signing, one retained history record, read-only receipt, no visited-panel/page overflow and no same-origin/console errors. Screenshots inspected; software Chromium 158.0.8127.0 is not the calibrated CI browser, WebKit, a physical phone or a device-performance pass.

Local checks: 621/621 unit tests; 6/6 admin checks after indexing the new tool; 16/16 roadmap evals and 4/4 self-tests; generated docs and Lot balance baseline byte-unchanged. Initial harness attempts exposed a nonexistent system Chromium target, an unavailable managed-browser download, an assertion against an unset optional live-services field, and a title-screen Skip race in the existing ready helper. Used a temporary npm-provided Chromium outside the repository, verified the real Live services checkbox, and used the existing `?qa=booking-journey` route to skip only the unrelated intro. No runtime or dependency changes. The production journey exercised the ordinary opening separately.

Delivery: candidate branch `codex/foh-q010-booking-continuity`; exact-head CI must pass before updating `gh-pages`, which would publish the plan/roadmap without changing runtime version. Available connector cannot dispatch workflows, local git lacks a write credential and the browser is signed out; no PR or live implementation update claimed. Existing Notion records hold the plan and evidence. Private Mac-owned Next Steps Board and shared Agent Communications Page are unavailable from this cloud environment; no duplicate board/log created.

## 2026-12-28: Camping, vendors and staff zones (0.10.0, B3)

Queue task Q-003 (Dave's Dec 21 go-ahead, Sgt Pepper's Dec 28 relay). Implements CT-DEC-51 as written; the values stay provisional. New pure `festival-zones.mjs` (`zonesTerms`, `zoneSite`, `zoneDay`, `zonedWear`, `zonedOvernightCost`), `FEST_ZONES` and three `OBJECT_TYPES` (`camp-zone`, `vendor-row`, `staff-zone`, `zonesOnly`) in `data.mjs`. `engine.mjs`: the `zonesPolicy` booking marker, `validatePlacement(..., { zones })`, the `chooseVendorPlan` action, zone setup in the site costs, camping and vendor income in `stage-accounts.mjs` (`siteIncome`), zone satisfaction, weekend wear and overnight crew price, the extra live-services crew, and `zonesNotice` recovery. `game.js`: Build tools (C, E, S), the Promote deal row and coverage line, settlement lines and discounted crew prices. Models in `lot-models.mjs` and previews in `assets/equipment/`. Interpretations recorded in CT-DEC-51: distances are tile-centre Euclidean, a curated halving rounds down, camp share is 0 with no guests, and percentage cuts are whole points. Sims and baselines unchanged; no schema change.

## 2026-12-24: Roadmap rebuilt with checked evidence

Dave asked for the roadmap through the roadmap-builder skill and approved copying the tool from lasercube-control. `ROADMAP.md` now lists releases 0.4 to 1.0 with a status marker, evidence and an exit gate each; numbers after 0.9.1 are proposed. The earlier phase records moved unchanged to `docs/ROADMAP_HISTORY.md`, apart from relative links and one removed private link. `tools/roadmap` validates the file and renders `roadmap/index.html` (noindex); the Roadmap workflow checks both. No game code, rule, save or balance change.

One scope conflict is recorded for Dave: the 0.10 plan includes security posts, medical posts and overnight incidents, and CT-DEC-51 leaves them out.

## 2026-12-15: Quality-led Festival finale (0.9.1, FOH-BAL-02 C)

Dave set FOH-BAL-02 = C ("finale driven by quality") on Dec 15. `FEST_GOAL` gains `headliners: 4` and `headlineSatisfaction: 70`; `isHeadline` and the Festival tier `headliners` / `finale` in `engine.mjs`; the career card shows the count. Values picked on fresh workbench seeds 3001 to 3060 against the recovery study's pacing targets (competent median 4 / p90 5, was 2 / 3; adaptive median 7 / p90 14, was 2 / 5). Career and tier baselines regenerated (balance baseline unchanged). New unit test in `test-tier-career.mjs`. No schema change.

## 2026-12-15: Live services in every room and Split Acre gates (0.9.0, A2)

Dave decided CT-DEC-43 = A (live services default for new bookings in every room, saved shows not converted) and reconfirmed D12 = A with the Split Acre entry gates (FOH-FLOW-01, CT-DEC-37) on Dec 15. `engine.mjs`: `liveServiceRule`, `liveServicesAvailable`, `liveTicketsAtGate`; the live spec scales gates, bar units (a tent is 8) and a room crew (`LIVE_SERVICES.rooms`: 1/2/3/4) with 60-minute arrivals outside the Lot; Lot numbers unchanged so old checkpoints replay. Live settlement outside the Lot keeps the room's ticket rules and sold attendance; bar, entry and amenity parts come from the queues. Runs and weekends create a live clock per night. `FEST_STARTER` has 20 gates. `game.js` defaults Live services On in every room with a bar (`?live-services=0` for off); every aggregate-show smoke opens with that flag, and the live smoke adds Club, Loam Shell and Split Acre journeys. New `test-live-services.mjs`. Tier and career baselines move only through the extra gate staff. Not in this slice: per-station workers (services v2), per-stage Festival queues, live sims (KI-15).

## 2026-12-08: Festival weekends (0.8.0, B2)

Dave said "Continue the roadmap"; B2 of the implementation plan ([Notion](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38)) follows 0.7.0. New pure `festival-weekend.mjs` (`createEdition`, `editionTerms`, `carryEffects`, `dayWear`, `overnightCarry`, `weekendTotals`), `FEST_WEEKEND` in `data.mjs`, `editionFor`, `advanceDay` and `weekendSettlement` in `engine.mjs` (held-day terms reused from held nights; `acceptSettlement` takes `overnight`), save schema 3 (`edition`) with a pure 1→2→3 `migrateSave`, the Weekend window and day row in `game.js`. CT-DEC-50 provisional. Tests: `test-festival-weekend.mjs` (rules, day 1 equals a one-day booking, 3-day flow, reload at every day boundary, mid-weekend cancel, affordability, refusals, recovery, frozen `test/fixtures/save-v3.json`, migrations 1→3 and 2→3) and `test/front-of-house-weekend-smoke.mjs` (Chromium 1440×900 and 1024×700, WebKit 390×844 touch). Sims book one-day bills; baselines change only in their schema header. Next: B3 camping, vendors and staff zones.

## 2026-12-08: Festival lineup names (0.7.1)

The CI performance gate is loosened with Dave's approval (Dec 8): the CPU p95 floor goes from 1 ms to 2 ms, and crowd-scene frame p95 is reported as an advisory warning instead of failing. Frame mean stays enforced for every group, and empty-scene frame p95 stays enforced.

Long act names wrap in the lineup board (`white-space: normal; overflow-wrap: anywhere`). The Festival browser smoke checks a filled draft for clipped names. The Front of House browser smokes are steadier under CI load: the opening smoke waits for the title screen to leave `loading` before timing the intro menu, ticketing and held-run close `#win` with Escape after the journey viewport is restored, and the show-clock hidden-tab check reads the clock in the same page turn that unhides the tab. Cache v109. Rules, balance and save schema 2 unchanged.

## 2026-12-01: Festival day with a lineup draft (0.7.0, B1)

Dave asked (Dec 1) where the festival was and said to build it now. B1 of the implementation plan ([Notion](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38)) ships ahead of A2 to A7 on gh-pages after 0.5.0. New pure `festival-lineup.mjs` (`lineupSlots`, `draftLineup`, `clashPenalty`, `genreFit`, `lineupEffects`, `suggestLineup`), `festivalDayTimeline` in `show-timeline.mjs`, `draftLineup` and `festivalPolicy: 2` in `engine.mjs` (fees as `siteCosts.lineup`, day draw into demand, crowd-score effect in `evaluateShow`), the lineup board in `game.js`, `FEST_DAY`, `FEST_LINEUP`, `FEST_SCENES`, `FEST_ARTIST_SCENES` and `FEST_UNDERCARD` in `data.mjs`. CT-DEC-46 A, CT-DEC-47 A and CT-DEC-49 recorded as provisional. Sims still book version 1 bills, so baselines are byte-identical. Tests: `test-festival-lineup.mjs` (stage conservation across N acts, clashes, fit, riders, version 1 reload, paid fees, sponsor condition), day-timeline tests, and `test/front-of-house-lineup-smoke.mjs` (Chromium 1440×900 and 1024×700, WebKit 390×844 touch, no window scroll).

## 2026-11-30: Show clock (0.5.0, A1)

Dave asked (Nov 30) for concerts that last much longer and are more playable, then said "execute when ready" on the implementation plan ([Notion](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38)). This is its first slice, A1, stacked on 0.4.9. Measured on 0.4.8: a show lasted 12.4 to 13.7 s (`PLAY_SECONDS = 12`, 20 game minutes per second) with one decision in it. New pure `show-clock.mjs` (createShowClock, clockAt, pauseClock, resumeClock, setClockSpeed, shiftClock, seekClock, msUntil; frozen records re-anchored on every change so the minute never jumps) and `show-timeline.mjs` (segments and beats from SET_SCHEDULE, ACT_ON_STAGE_AT, DOORS_MINUTES and the engine's set time). `game.js` drops PLAY_SECONDS, AFTER_SECONDS and afterSecondsFor; startPlayback, the non-live loop, reachIncident, skipToIncident, the doors crew resume, the hidden-tab handler, the opening resume and the wind-down in respond all read the clock. The 0.4.8 settlement hold stays (ui.holdSettlement, released when the wind-down ends, at least `SHOW_CLOCK.minWindDownSeconds` = 3 s) and Open the settlement still opens at once. Controls: Play/Pause, 1×/2×/4× and Skip to next decision on the Show card; Skip to curfew in the Settle sheet during the wind-down; Space, [, ], N (controls.mjs show-* bindings, phases show and settle, used only while the show or its wind-down runs); controller X/Y via `onShow` in PAD_BINDINGS. Speed in prefs (`show.speed`, validated against SHOW_CLOCK.speeds). `render_game_to_text().playback.clock` reports the live minute, speed and state for tests. Provisional product calls under Dave's instruction: CT-DEC-42 A and CT-DEC-48 C (DECISIONS.md). Live services trial untouched (A2). No rule, money or save change; baselines byte-identical.

## 2026-11-30: Aesthetics, controller and phone CLS (0.4.9)

Ported from #200 (written Nov 25 as 0.4.7) onto gh-pages after 0.4.8; supersedes #200. Notes below are from the original pass.

Dave's standing direction (Nov 1) asked for an aesthetics pass, a shortcut pass and a privacy link. The phone Book sheet shifted on every load (CLS 0.2677 in the Oct 29 Core Web Vitals audit): the boot note lived inside #panel, which on phones is a 44dvh sheet that then grew into the Book sheet. The note now sits outside the panel and the phone panel stays out of layout until the first phase mounts, so the sheet appears once (CLS 0 at 375 and 390 px). The look pass is paint-only in CSS (vignette layer that never takes a click, plate edges and fades, house-light strip line, tabular digits) plus colour-only changes in the 3D renderer: deeper night background, moonlight sky and key, exposure 1.06 at night, and a one-write-per-frame stage wash while an act plays. A standard gamepad maps onto the key binding table (controls.mjs PAD_BINDINGS, checked for shared buttons and for keys their binding would not match), is polled only while connected, and is listed in the menu. The menu footer links https://mixmash.games/privacy/ (hub PR #192). This lands as 0.4.7 on top of shipped 0.4.6 save safety. Cache v96; rules, balance and save schema 2 unchanged.

## 2026-11-30: First-time-player journey fixes (0.4.8)

A first-time-player walkthrough of live 0.4.6 (Chromium 1440×900, WebKit 390×844 touch) found seven clear bugs; Dave approved patching them (Nov 25) and, on Nov 30, rebuilding them on current gh-pages without #200. This branch supersedes #211 (which was stacked on #200) and keeps #212's measured amenity advice. Root causes: (1) `respond` moves the engine to Settle synchronously, so `mount()` opened the settlement window over the 3-second wind-down before a frame showed, in any browser. The window is held (`ui.holdSettlement`) until the wind-down ends, and the wind-down plays the rest of the night at the pre-incident pace (`afterSecondsFor`, at least 3 s). (2) After a successful place the armed tool's ghost at the same tile overlapped the new object and `draw()` wrote that refusal to the status; the just-placed tile skips the ghost until the pointer moves. (3) The engine always charges the required fence kit, so "Fence +$150" never changed the readout; the button no longer promises a charge. (4) A refusal outlived its tool; leaving the tool clears it. (5) The suggestion ring used the selection's inset style; it is dashed now. (6) `toLowerCase()` lowered "PA" (also in #212's amenity advice, now `lowerLabel`); copy picks tap or click by pointer type; the Deals aria-label contains "Deals"; Bulldozer became Remove; save names use the local date. (7) `fitBrand()` shows a compact name after the hub pills below 1600 px when the strip does not overflow. Dave's #211 follow-ups are included: docs generation fix, steadier Advisory Desk incident assertion, light-theme settlement button contrast. #200's gamepad rows are not included (0.4.9). Cache v101; rules, balance and save schema 2 unchanged.

## 2026-11-27: Settlement amenity advice (0.4.7)

Settlement explains measured bar service and restroom visits, uses effective bar capacity after a doors-rush reassignment, and flags when adding a facility would cut ticket capacity. Bar revenue, scoring and save schema 2 are unchanged.

## 2026-11-25: Save safety (0.4.6)

A read-only audit of live 0.4.4 found that loading a save this build cannot read replaced it: a save from a newer version, a damaged save, or one whose conversion failed was dropped and a fresh $3,000 game was written over it on the first autosave, and a second tab holding such a save wrote its own game back. `inspectSave` in `engine.mjs` now reads the stored text before anything is written and sorts it into empty, readable, newer, damaged or failed. Anything unreadable is copied to `front_of_house_v1.backup` (a timestamped key when that one already holds a different copy), autosave stops, and a non-blocking notice offers Reload, Download the raw save, and Start new; Start new backs up first and asks twice if no backup could be kept. A save code this build cannot read is refused without changing anything. Resizing no longer rebuilds an open window unless the compact layout changes (a short paged window re-pages in place), and a rebuild keeps its scroll, focus and choices. The Start new confirmation disarms when the menu closes, and time spent in a hidden tab no longer plays the night forward on return. `version.mjs` now names cache v95 to match the live service worker (hub PR #206); `sw.js` and `src/kit/save.js` are unchanged and belong to the Multiviewer lane. Rules, balance and save schema 2 are unchanged. New checks: `test-save-guard.mjs` (ten cases) and `test/front-of-house-save-safety-smoke.mjs` (newer, damaged, two-tab and resize in Chromium).

## 2026-10-28: Live 0.4.2 playtest fixes (0.4.4)

A full show night on the live 0.4.2 build found five problems. After the wind-down the board left the crowd standing in a dark lot on Settle; Settle and Done now draw the lot in day lighting with a settled, representative crowd that never exceeds the signed attendance and matches the per-stage festival audience, while the settlement and the automation crowd keep the signed attendance. On a 390 px phone the Settle sheet took the whole height under the strip (the board's clear area ended at the strip); Book, Promote, Settle and Done sheets now grow with their content up to that height, so the lot stays visible above a short sheet and nothing scrolls. The quick renderer button read "2D" and was pressed while 3D showed; it is now a two-part 2D/3D switch with the view on screen lit, pressed meaning 3D. Save and load moved to the top of the Menu, with Download save file and Load a save file beside the save code. A PA away from the stage already refused with a message on a tap; the red ghost now says why while hovering, a 3D drag says so on release, the refusal adds a hint, and the PA tool stays chosen. Cache v92 and patch 0.4.4 keep rules, balance and save schema 2.

## 2026-10-23: Settlement reconciliation and browser race fixes (0.4.2)

The settlement Summary omitted the prepaid artist guarantee while including it in the promoter result. Every deal now shows its artist payment, with payment timing in the label and the combined total for multi-stage accounts. The main browser journey checks the guarantee amount and adds the displayed revenue, costs and payment to verify the displayed result; it also checks Summary and Ledger fit at desktop and phone sizes.

The opening test checks and presses Skip in one browser task, so an early incident may already have replaced it. Both research reloads wait for pending requests to finish instead of discarding cancelled-download failures. No shared failure filter is weakened. Cache v90 and patch version 0.4.2 preserve rules, balance and schema 2. Test, CI and delivery evidence is tracked in NEXT_STEPS.json; desktop/physical-phone and listening acceptance remain open.

## 2026-10-17: Booking confirmation as a toast (0.3.3)

Fixes FOH-QA-015. The booking confirmation is now a board toast that fades, instead of a line in Build's card plate. At 1024 × 700, Build covers 0.4% of the lot right after booking, down from 4.3%. Adding a persistent 'nothing is paid' line to the Actions plate measured 2.6% in the main smoke's Build state, so that text sits on Back's label and in Promote's lede beside Open doors instead. The suggestions smoke now asserts at most 2% right after a booking press, and no longer clears the message line before measuring.

## 2026-10-17: Anticipatory suggestions (0.3.2)

Dave asked for anticipatory UX: predict intent, pre-fill common inputs, highlight likely selections and keep preferences in local storage, all without a backend. He approved the spec ([ANTICIPATORY_UX.md](docs/ANTICIPATORY_UX.md)) and its build order. `prefs.mjs` adds one versioned device key, `front_of_house_prefs`, outside the save: validated on read, at most 2 KB, cleared from the menu, and absorbing the renderer and theme keys. `anticipate.mjs` holds pure readers that dry-run engine actions on the current state and discard the result.

The client outlines legal gate, exit and PA tiles in both renderers, and adds Pick Exit to the readiness line when exits cap capacity. It names last night's weakest part and rings the tools that answer it, marks the last deal and short guarantees in Book, offers Same as last time in Promote, marks the last incident response, previews the next offers on Done and remembers phone tabs. No suggestion books, places, opens doors, responds or signs.

Measuring the plan against CT-DEC-12 changed two placements (see the spec's As built section). The weakest-part line uses the Select hint instead of new buttons, and the next-show preview shares the result line. This also found a pre-existing HUD overflow from PR 129's booking message at 1024 × 700 (FOH-QA-015). Rules, balance and save schema 2 are unchanged. Cache v81.

## 2026-10-12: Venue-scale bars and restrooms (0.3.0)

Dave reported that bar and restroom logic looked flawed: a sold-out Split Acre asked for 47 bars and 146 restrooms. Every venue used the Lot's rates (125 and 40 guests per unit), so meeting the guideline would have pushed Split Acre below its 6,000 permit and Loam Shell below 700. Dave chose D13–D16 (CT-DEC-36): a Bar tent and Restroom block at Loam Shell and Split Acre, guideline-meeting Suggested layouts above the Lot, and moving CT-DEC-26's careless-play guard to the Festival. Amenity supply now adds small and large units (R-09, R-10, R-13); the Build tools list guests served and the settlement priority names the remaining gap in the room's largest unit. Lot and existing-layout outcomes are unchanged. Tier cohort: careful play unchanged; careless play now passes Fathom Hall and Loam Shell on all 100 seeds and Split Acre on 91.

## 2026-10-05: Playtest HUD and UX fixes

A Lot playtest (Sodium Arcade on a $500 guarantee) found HUD and UX problems; this pass fixes them without changing any rule, balance number, save format or accepted decision. Capacity now names its limit and, when exits or floor space cap it under both the permit and the act's top draw, Build, Details and Promote say so and how many exits to add. Every refused placement explains itself in the card and the board toast; the tool card says where gates, exits and PAs go; Select on empty floor says it places nothing; a prop that blocks the stage view says by how many tiles. Cash shows the bank balance throughout, with the at-doors amount in its tooltip and Costs so far, and Settle reads Cash now / Cash after signing. Board toasts clear on phase change. Space+drag and right-drag pan (a Space tap still places on release; a right click still removes). The menu's object keys follow the room. Booking confirms the act and deal in Build. In 3D a tap focuses the board for keys, 0 and Fit return the camera home, and a new show or game resets it. A 3D/2D button sits in the camera group (phones keep it in the menu) and the strip was tightened so it still fits at 1024px. Book's dim was softened from 55% to 85%. The daytime 3D fence is darker and firmer and the 3D night slightly brighter (lot-assets.json regenerated). Settlement sections are lettered A revenue, B deal, C costs.

Skipped by instruction: the three-second show length and the grey placeholder art. Checks: Node 22 `npm test`, performance tests, build, art, sim, tiers, career and docs regeneration pass with no baseline changes; local Chromium Playwright checks covered each fix in 2D and 3D; the repository smokes run in CI.

## 2026-10-05: Current source camera review packet prepared

At deployed records revision87f8300/model15, Walter Edge154.0.4258.53/NVIDIA RTX3070Laptop/D3D11 captured eight actual game/HUD views through the real Camera menu and eight controlled renderer references at native1000×676/DPR1. Four presets cover natural daylight Build and paused Show at service minute65. Natural Build has no guests; ten controlled reference guests expose daylight anatomy without changing the actual game fixture. All114source/43served hashes match immutable Git blobs, all16PNG hashes/dimensions/native guards pass, and both game fixtures independently replay exactly from engine actions. All16images inspected and private artifacts retained. Walter's source is clean, original measured sourceb746258 preserved, and this session's claim/reservation released.

The packet retains HUD overlap in close/Plan views, FOH crowd stage occlusion and limited unlit night detail. Static images prepare human review; no walking/gestures, physical calibration, performance/device matrix or human acceptance is inferred. No new timing windows, production runtime/save changes or public images. D1–D11 remain settled. Existing RELEASE checklist and next-step evidence updated; all phase acceptance states and original rights inventory preserved. Scoped record validation, final-head CI, merge, exact Pages and board delivery follow.


## 2026-10-05: Current native diagnostics and release review preparation

PR126 delivery records mergedb746258 after mandatory CI37368795577 attempt3; Pages built22:30:57Z, all44 checked hosted files/eightchanged docs match, and postmergeCI37382914441 passes. No Front of House runtime changed. On Walter the existing complete isolated-renderer protocol records six valid30s model15 windows on Chrome154/NVIDIA RTX3070/D3D11 at1008×673/DPR1, about60Hz. Source/raw hashes match and crowd capture inspected; final crowd uses150distant/0full guests, so this is not full-HUD/close-view/device-matrix qualification.

Walter full-HUD Chrome setup attempts fail before timing on captured WebGL context creation blocked; original dependency omission/readiness timeout and two short harness validations are retained separately. Duncan Chrome likewise cannot create WebGL in its short probes. Existing Duncan Edge154/AMD RX5700XT supplies actual hardware capability, then six running-Lot and six paused-Festival full-HUD windows on frozenb746258 at1000×676/DPR1. Explicit private Windows/browser/stable-before-3D adaptation preserves15s stable setup,10s warmup/30s sampling, three fixed/three moving repeats and all native density/page-fit/state/pointer/focus/resize/context guards. Independent hashes, canonical fixture recreation, metrics and every exact final state/overview repaint assertion pass. Actual fixed/moving Lot and Festival/HUD/overview images inspected. First Festival fixed59.7358Hz/max33.4ms/five>33.3ms intervals remains valid and retained; other windows are about60Hz. No global sustained60fps, physical display/phone/low-power/current-Mac or human pass inferred.

Prepared the existing RELEASE checklist for exact current art/camera views, saved-career protection, actual desktop/phone Book-to-Done and reload, performance matrix, calibration and provenance. All acceptance boxes stay open. CT-DEC-19 autonomous decision authority is reconciled without reopening D1–D11. KI-14 and next-step evidence reflect current measurements while preserving old sources, failures and limits. Concurrent Garden/Mars changes fast-forward into this document branch with Front of House/runtime/SW bytes unchanged. Scoped documentation verification, mandatory CI and exact deployed record delivery follow.

## 2026-10-05: Crowd buffer reuse after valid CPU rejection

Model15's AMD pair37278816549 passed an independent36-window audit. Finalbc89 CI37280046410 passed general checks but its Intel pair rejected ultrawide crowd CPU P95:8.8ms against8.55ms. All frame-time limits pass. Both records are retained; no unchanged retry or threshold change.

Dominic instrumentation found2400 unnecessary matrix and2400 color writes on each camera-only move with unchanged guest detail. Cache69 separates detail selection from packing, reuses unchanged camera-only buffers and refreshes colors only with actor/detail changes. Full geometry, poses, materials, shadows and rules remain intact.20 camera tests and768 exact prior/corrected presentation snapshots pass. Instrumentation confirms zero redundant camera writes and no unchanged-color writes during animation. Dominic also passes439 repository tests/build, backend eight views/context recovery/20 disposals, actual3D controls/fallback/reload/settlement parity, batching, DPR/resolution and all Festival geometry/legacy/versioned settlement/reload checks. FOH show capture inspected. Supplied action client produced two valid Build states/captures without console errors; final capture inspected. Generated references and unchanged Lot simulation pass. CI37283959269 stopped before measurement because the generated asset manifest still held the previous presentation-source digest. Regenerated the manifest on Dominic; asset drift validation and generated references pass. No runtime change or performance retry occurred in that failed run. New full CI and hosted qualification remain pending; native/device/human acceptance stays separate.


## 2026-10-05: Distance detail after retained model14 rejection

CI37274607801 general checks pass, but the independently audited36-window pair rejects five crowd-frame metrics. All empty-scene and CPU submission limits pass. The crowd draws506610 triangles against290610 in the baseline, at the same165 calls. Original failures remain recorded; no blind retry, baseline or threshold change.

Model15/cache68 retains full anatomy close to the camera and adds source-owned distant geometry with every authored clothing contour and the same sculpt/materials/joints. Projected physical pixel size with80/64 hysteresis chooses detail independently for each representative, including camera-only and DPR changes. Sixteen parts per tier allocate at most32 batches; no duplicated actors, save changes, simulation changes or removed shadows. Dominic passes439 tests/build,20 geometry/camera checks, backend and actual3D parity/recovery, batching and resolution. Full and distant72px front/angled/side comparisons have no silhouette mismatch beyond2px and were inspected; close/action captures were also inspected. Six short diagnostic windows pass validity only. Festival geometry and eight exact settlements/reloads plus four navigation journeys also pass. New full paired CI and hosted qualification remain pending. Integrated the delivered homepage covers, preserved their precache entries with cache68, and restored mandatory catalog coverage for the six cover files and README. Integrated439 tests/build, assets, references and unchanged Lot simulation pass on Dominic. No local browser or focus action.


## 2026-10-05: Retained crowd regression and contour correction

Integrated412bb00 passed438 tests/build and the complete independent Dominic player suite. CI37271315330 general checks pass, but the full paired renderer gate rejects mean/p95 crowd-frame intervals at all three viewports. Independent raw/source/fixture/statistics audit validates all36 windows. No blind retry or threshold change: PR122 remains unmerged.

Model14/cache67 uses the exact authored contour rings instead of uniform height subdivisions and shares each cap's center vertex. Radial detail, closed surfaces, smooth texture seams, guest reference height, sixteen part batches, textures, animation and simulation remain intact. Tightened geometry budget and contour-preservation checks precede new remote visual/runtime validation and final paired CI. Short exploratory diagnostics are not qualification. Dominic passes438 tests/build,19 camera/model checks, eight backend views/context recovery/20 disposals and actual3D controls/fallback/reload/settlement parity on the correction. Supplied action-client captures and the full-figure close view were inspected, with no visible holes; block-shaped shoes and simplified anatomy remain explicit. The figure now has2348 vertices,16 parts and4 textures. Full paired CI is still required.


## 2026-10-05: Homepage release integration

Integrated delivered records3aaaa81 and the concurrent homepage release without changing guest geometry, engine or saves. Preserved both CT-DEC-30 and the homepage visibility sign-off. Homepage assets and offline precache remain intact; cache66 distinguishes the anatomy candidate from the homepage's cache65. Earlier435-test and remote browser evidence retains source1ef69b8 attribution; combined-head CI and hosted acceptance follow.


## 2026-10-05: Runner placement and native setup evidence

The complete twelve-script player regression passed at823db8f. Two full native Mac attempts invalidated their first window on resize during warmup; raw evidence is retained and no new native performance claim is made. Native setup now requires fifteen seconds of stable dimensions, screen, density and focus before importing the fixture, with a sixty-second deadline. Timed resize/focus/context rejection and the ten-second warmup/thirty-second measurement are unchanged. Syntax and seven statistics/evaluator checks pass. A quick setup check completed its fixed sample at59.98Hz with no50ms stalls; the next page closed, so the overall check is incomplete and never counts as full qualification.

Dominic isolated Linux validation passed all435 repository tests, build, syntax and seven performance statistics/evaluator tests using the existing Playwright1.61.1 image and lockfile-identical dependencies.

Dave directed further browser and sustained checks to Dominic to keep his Mac responsive. No further local headed browser runs are authorized by this phase. Linux/software diagnostics will be identified by their actual host/backend, separately from native Mac and supported physical-device evidence.



## 2026-10-05: Source-owned guest anatomy refinement

FOH-V01e/CT-DEC-30 addresses the inspected model12 barrel torso, flat shoulders and tube limbs with shared clothed profiles. Model13/cache65 retains sixteen part batches, four textures, original animation pivots, guest height, routes and simulation. Initial close captures inspected; source geometry/attachment/budget checks supplement existing pose and disposal checks. The first normal assertion included unused sphere seam/pole vertices; restricting it to indexed, rendered vertices preserves the actual surface invariant. 435 repository tests, build, asset verification, generated references and unchanged Lot balance pass. Nineteen camera/model tests, backend/context/disposal and actual3D controls/recovery/settlement parity pass. Close view and eight actual HUD/view/light captures inspected; moving/reduced-motion pixels pass. Full player regression, current native measurements, CI and hosted checks remain required. Model12 measurements retain their original source attribution.


## 2026-10-05: Anatomy final-source delivery verification

PR122 final head9ce8a9e passes both required jobs in CI37359157706. Independent raw audit on Dominic validates all36 windows and18 metrics, source/fixture/raw hashes and recomputed statistics with unchanged baseline and limits. Earlier model13/model14 numerical rejections, the bc89 Intel CPU rejection and the corrected manifest mismatch remain retained in PERFORMANCE.md. The actual delivered merge8e723ed has the tested source tree; Pages built2026-10-05T19:27:12Z. All42 checked hosted files match before and after the complete twelve-script player suite,3D offline signing/settlement/reload, gestures/context/module recovery, Festival geometry/eight exact settlement comparisons, four navigation journeys and two supplied action/state bursts. Actual Show, receipts, phone and3D recovery captures were inspected. Offline seed3786835978 conserves1500 touring rent,1350 delay costs,225251net and1225251 signed/journal cash. Four controlled crowd-motion scenarios are local fixtures; the corresponding four client journeys are hosted. PostmergeCI37362776702 also passes.

Model12 native evidence retains its frozen source attribution. Final model15 native/device performance, realistic style/camera, physical calibration, human career and original image provenance remain separate open gates. This record update changes no runtime, save, gameplay formula, performance threshold, asset or public visibility.

## 2026-10-05: Deployed sample and release evidence reconciliation

PR120 merged 51a8b9678b08670ccb8fbb4c64adbb8d6fb928bf; Pages built 2026-10-05T05:28:24Z. Final-head general tests and renderer diagnostic repeat pass. All 42 hosted files match before and after the complete player suite; classic/3D journeys, moving/reduced-motion pixels and 3D offline signing/reload pass. The original Intel renderer rejection remains recorded in PERFORMANCE.md. Full suite coverage includes core controls, live services, food, sanitation, research, equipment, ticketing, held bookings, seating, Festival stages and curfew. The controlled crowd-motion subchecks use local fixtures; hosted client journeys are identified separately. Current name screening covers all fifteen act/room names and retains related catalog matches and search limitations. No runtime, economy or save changes accompany this record refresh. Final realistic-style, physical scale, phone/low-power, human career and legacy image provenance gates remain open.

Earlier pending statements below are historical checkpoints superseded only where explicit later delivery evidence applies.

## 2026-10-05: Combined sample evidence delivery

Preserved the concurrentbe34a18 correction to the delivered touring slice's remaining-evidence field and integrated native evidence32bc302 into the same PR120. Runtime remains byte-identical tob8bfe08, so the six native windows and review captures retain their original source attribution. The initial renderer regression job111609049469 passed in CI37261347354; final combined-head checks remain independently required. The old watch process was absent after interruption and was not treated as a running merge. This combined delivery avoids publishing runtime and its frozen native report in separate releases.


## 2026-10-05: Sample review and native proof

At frozenb8bfe08, all six full native running-Lot/HUD windows pass source/raw/fixture hashes, statistics and exact minute25→65 engine replay. Apple M4/Metal, Chrome154, actual5120×1286/DPR1;59.9439–59.9772Hz, no intervals over50ms, no focus/visibility/resize/context errors. No other local browser/build/test work from this task overlapped the windows. This supports the current available-host sample, not all-device or human qualification.

Eight actual HUD/view/light captures and a67.4-second orbit/live-motion/reduced-motion recording freeze the candidate. All eight stills and neutral guest close views were inspected. Nearby guests can obscure eye-level FOH; simplified anatomy and provisional dimensions remain explicit. The private material swatches use actual source materials. Final art/physical/phone/human acceptance is not fabricated.

The new report initially failed the catalog-description check after staging; explicit public-safe report metadata was added and the six catalog checks rerun. No acceptance check was relaxed.

PR119's full hosted suite, moving versus static reduced-motion pixels and offline sponsor signing/reload are terminal passes: seed4278227298, touring1500 and cash/journal1437148. Superseded PR109/111/114 are closed after verifying implementation ancestry and preservation of the Club-light fixture correction; branches remain. PR120 CI37261347354 is still running. Its first watcher requested configured required checks, which this repository does not expose; the corrected watcher explicitly requires successful test and foh-regression jobs before merging the unchangedb8bfe08 head.


## 2026-10-04: Authored face and material sample, delivery reconciliation

FOH-V01d and CT-DEC-29 add a bounded shared head/jaw/nose and hairline, deterministic face/hair/fabric maps, and distinct skin/metal roughness. Guest palettes, sixteen instance batches, limb poses, actor routes, caps and all simulation/save rules are unchanged. Model12/cache64 identify this candidate. Eighteen camera/model tests and all434 repository tests pass, along with build, asset and documentation checks. Actual3D controls, viewport fit, fallback/recovery and complete settlement parity pass. Backend checks pass all eight review views, reduced motion, immutable input, constant instance counts and20 disposal cycles. Close front/side captures inspected; final CI and hosted sample delivery remain pending.

Retained tooling failures: the first cache edit targeted a nonexistent subdirectory service worker, then corrected the existing root sw.js. An incorrect backend test filename failed to resolve; the registered smoke:front-of-house-lot command passes. The supplied action runner's own Playwright version has no installed browser; a private copy uses the repository's installed Playwright import, preserving its action logic. No dependency was installed and no test assertion or timeout was relaxed.

PR117 passed CI37256822385, merged761d2d0ec8207e0e26eccf359d8cb2dfd684e38c and Pages built03:20:23Z.35 exact hosted files, the complete player suite, Festival geometry/eight exact settlement pairs, four navigation journeys and sixteen prop picks pass. Offline touring rent1500 and cash/journal1404274 match through reload/signing. PR119 passed CI37258873878, mergedbb44ccb245e6d89bc2f6e7cfaf9b65f6a8be5acd and Pages built03:46:34Z. Its first byte check ran while Pages was building and found five stale files; the retained post-build retry matches all35. Independent hosted100 compact help cases and four crowd journeys pass; four controlled movement checks are explicitly local fixtures. Root's remaining hosted119 full-player, pose and offline checks continue separately. Technical phase labels now reflect delivery; final art, physical calibration, supported low-power devices and human career acceptance remain open.

## 2026-10-04 — Combined release fixture reconciliation

The combined release retained the current touring requirements and player guide but reintroduced an extra Club light tower in the career fixture. The actual Suggested layout omits it when house lights are included. Restoring that filter and regenerating the report preserves 30 completed careers, 515 signed shows and 30 exact every-action save/reload pairs, with updated cash results. Festival deck/buses, their $1,500 opening rental and two delay towers remain included. All 432 repository tests, build, asset checks and six catalog checks pass; all 100 compact help-page cases pass again on the combined runtime. Duplicate FOH-V02d tracker rows were consolidated without losing historical evidence. Player runtime, styles and service worker remain identical to combined release eb490ae. Final CI and hosted report acceptance remain pending.

## 2026-10-04 — Independent compact Deal Help verification

CI at source 2b3248a reported 165px of Deal Help content inside a 156px panel. Corrected parent 33fc9f9 preserves the terms with shorter statements and repairs phone meter placement. One hundred complete help-tab/browser/theme/viewport cases now pass at 1440x900, 375x812, 320x256, 375x390 and 2560x720, including all paged content, unclipped labels and 44px touch targets. All eight existing stage-player journeys also pass, including exact accounting and signing/reload. The verification branch uses the parent runtime unchanged. Final Linux CI and hosted acceptance remain pending; automated emulation does not establish physical-device or human acceptance.

## 2026-10-04: Linux compact copy and phone meter correction

Linux CI37255270879 failed the320×256 Deals window by9px after five Chromium player journeys passed. Short complete statements retain all deal terms;20 local browser/theme/size combinations pass on the corrected source. Phone screenshot review also found the navigation inset clipping the meters; their second row now uses the full width, with explicit label/value bounds assertions. All28 player checks and20 actual Festival meter combinations pass; the rendered phone scene and all meters are visible. Final CI and hosted controls remain required.

## 2026-10-04: Combined release verification and copy corrections

Combined model/client verification passes: Festival geometry at three sizes, eight exact classic/3D legacy/versioned settlement/reload comparisons, full3D gesture/inspection/fallback/recovery smoke and four site navigation journeys. The complete touring player regression and20 compact Deal terms combinations pass. Four remaining copy issues are corrected: explicit Act relationship labeling, neutral Show night heading, honest incident/room advice and a basic no-ad affordability estimate. The first longer Act trust label overflowed the strip by16px; Act plus tooltip/accessible name preserves meaning and all28 browser checks pass. No rule, timing, price or save changed; cachev61 identifies the final runtime. Required final-head CI and hosted integration acceptance remain pending.

PR115 passed CI37253894483, mergedc14c661011fe7092d22df3ba2f8d6cf0de987639 at02:34:26Z and Pages built02:34:47Z. Seven hosted runtime/spec files match. Both Chromium and WebKit execute the hosted core through marked guarantee/sponsor and unmarked legacy bookings with exact1500/0 touring costs, stage allocations, cash/journal and signed normalization parity. Player-control publication is a separate gate.

## 2026-10-04: Touring release integration

Integrated committed delay preview52b9fdd and complete-career verification802b3c2 with touring controls2b3248a. Both career commands and CI report-drift gates are retained. The stricter replay now selects current Club room and Festival touring policies, includes both support fixtures and their1500 rental, and passes30 complete careers/515 signed shows/30 exact every-action reload pairs. Model revision10 retains delay/deck/coach geometry and all rotated footprint tests; cachev60 distinguishes the combined runtime. The player guide now explains touring controls and costs. Initial repository verification found only the stale generated catalog; it was regenerated before final checks. Combined CI, runtime browser and hosted proof remain pending.

PR113 passed CI37253221986 and merged7908a67440d9958054554e686327362f3c4ce5e5 at02:24:41Z; Pages built02:25:05Z. Hosted tier report, simulator, test, README and catalog match the merged source. This report release does not establish human tier acceptance.

## 2026-10-04: Touring compact CI correction

Linux CI37255270879 found a9px overflow in the320×256 Deals window after the five full Chromium journeys passed. The explanations now use shorter complete statements with unchanged terms. Separately, actual3D phone screenshot review found the navigation inset clipping the meters; the second row now uses the full available width, and the phone smoke explicitly checks all three labels/values. No assertion or timeout was relaxed. Fresh local and CI checks are required before merge.

## 2026-10-04: Festival touring player verification

Festival touring controls and source-authored deck/coach models are implemented.432 repository tests,77 final targeted checks, build/docs/assets and the100-seed earned tier cohort pass; careful completion remains99/100 with every completed career settling another day. Both browsers select both3D props at37/135 degrees on desktop and touch phone. Actual full orbit/zoom, screenshots, supplied action runner and offline1500 touring rental/stage/journal replay pass. Chromium player journeys pass; final both-browser, full regression, CI and hosted acceptance are still running or pending.

Compact validation found an extra tab row, a fourth phone toolbar row, and overflowing combined site costs. The account tabs now fit two rows, the expanded Festival toolbar uses three phone rows, and Rider costs have a separate contained receipt page. Desktop/phone inspection reused the already committed PR111 touch-click suppression after reproducing the same pointerup/dialog click issue. The private picking harness initially used an ambiguous Close selector; it now targets the actual header close button and all16 prop/angle/browser/size picks pass. No assertion or timeout was relaxed. The expanded pre-booking check also exposed a compressed Guarantee label in the five-tab phone Deals window; its tabs now use two three-column rows. Short-window pagination also required sentence-sized deal paragraphs and a shorter Deal terms title; every existing sentence is retained. All20 browser/theme/viewport combinations pass every Deals page, including320×256. Final-source regression continues.

Club lighting PR112 passed required CI, merged355fe9d7a7c6da050979223cc0defd1bbd102df3 and Pages built02:13:26Z. Ten affected hosted files match. Seven hosted Chromium/WebKit player journeys pass, including actual desktop/phone3D Club play. Warmed-cache offline signing/reload preserves included house lights, zero light rental,1380 net and1001380 cash with exact journal and signed-receipt parity.

## 2026-10-04: Festival touring core and curfew delivery

Version1 Festival touring-support core passes432 repository tests, five dedicated integration cases, build/docs/catalog/assets and unchanged Lot simulator. Both fixtures use normal placement, consume30 tiles and8kW, require readiness on marked bookings and add exactly1500 once to shared-site opening costs. All legal deal paths, stage/site/journal/signing/reload, malformed-marker recovery and960 unmarked transitions/120 receipts pass. Player controls and detailed models follow; core CI/Pages/hosted acceptance remains pending.

PR110 passed CI37251718667, merged4dee773b11fca9a201206798b6cd9cb3d3692097; Pages built2026-10-05T02:00:26Z. Nine affected hosted files match. Eight Chromium/WebKit player journeys pass both outdoor rooms, deals/responses, compact sizes/themes and signed replay. Offline appeal preserves148 played minutes,20 lost,400 fee,27752 net and1027752 cash/journal. Actual hosted Set time capture inspected.

The supplied archive passed ZIP integrity/path checks:34 JPEGs,32 visually corresponding library props and two title images. Existing prepared PNGs are retained; no opaque/magenta originals or private source paths are published. CT-DEC-27 fixes the bounded gameplay choice before implementation. Generated reference validation initially rejected missing rental labels; source-derived labels were added and regeneration passed. Parallel PR114 adds complementary strict complete-career replay; its tracking evidence is preserved.

## 2026-10-04: Full tier career validation

The100-seed matched ordinary-career cohort passes all declared automated thresholds:100/100 careful Club and Amphitheater progression,99/100 Festival completion and another settled Festival day for all99; careless Club progression69/100. Failed seeds are retained, including careful Festival seed10. Every reached Club cohort plays at least five shows. Actual one/two/three-night holds, cancellation copies, deferred reputation, cash/journal/signing and normalized receipt checks run throughout. This is current-mechanics regression proof; new Festival VIP/bus infrastructure must rerun it. No gameplay value or goal is retuned.

The initial harness tried to enable the cash journal before the first show, and correctly hit the existing eligibility refusal. It now enables Equipment only after the first ordinary settlement. A10-seed diagnostic exposed survivor bias when the careless later-tier group also used careless Lot play; both later-tier groups now start from the same genuinely earned careful Lot career. Thresholds and show limits stayed fixed. Two new integration tests pass repeated full-career replay and matched-start control assertions. All427 repository tests, build, docs, generated catalog validation and the unchanged Lot baseline pass. The100-seed report was regenerated and all seven verdicts pass. Required CI and deployed report verification remain pending.


## 2026-10-04 — Delay preview integrated with Club lighting

Preserved delivered355fe9d house lighting and current Club terms while retaining the source-owned Festival delay masts, elevated speaker picking and touch inspection correction. Cachev58r2 distinguishes this combined runtime. Final combined checks and hosted acceptance remain separate.

## 2026-10-04 — Guide aligned with delivered Club lighting

Reconciled the guide delivery with355fe9d without changing its runtime. Documented included Fathom Hall lights, suggested-layout behavior, optional tower costs, portable PA replacement and preserved older booking terms. Source validation, final-head CI and deployed document readback are tracked separately.

## 2026-10-04: Included Club lighting

FOH-V02b12 and CT-DEC-25 add optional house lighting to new Club bookings. Suggested layout omits the hired tower; Room and Lighting pages disclose included250-person sound, pillar obstructions and optional$175/8kW tower. Existing tower layouts retain exact receipts and unmarked saves retain their rules. Two additional integration tests cover house/portable/owned rigs, no duplicate bonus, both deals/ticket plans, cash/journal/reload and malformed source recovery. Classic and3D show lighting now follows the included rig without requiring a placed tower. Club house lighting passes425 repository tests,40 final room/camera/catalog checks, build, asset/docs checks and unchanged Lot baseline. Seven Chromium/WebKit player journeys cover both deals, optional tower placement/undo, Room/Lighting pages, both themes, compact sizes, classic/3D, ticketing, signing and reload.960 unmarked transitions and120 receipts match12a501a. Offline signing preserves zero light rental and1001380 cash/journal balance. Actual classic/3D night, full HUD, phone and supplied action-client images inspected. CI and hosted release acceptance remain pending.

Curfew full regression resumed at the screenshot timeout: the unchanged food-vendor rail now passes all six journeys, and sanitation passes all seven. Remaining rails and PR110 checks are running. This records the failed capture and successful retry without changing a gameplay assertion or test timeout.

## 2026-10-04: Complete career verification

FOH-V02d adds a separate deterministic four-room career simulator and generated [CAREER_BASELINE.md](docs/CAREER_BASELINE.md). Normal starting cash and earned unlocks are preserved. Published ranges and quotes drive booking; strongest affordable incident responses do not preview hidden outcomes. Thirty fixed seeds compare uninterrupted careers with reload after every action, full receipts/journals/history/relationships, affordable charges and duplicate-signing refusal. Thirty careers complete with515 signed shows; all thirty uninterrupted/reload pairs and five verdicts pass. 416 repository tests, build, generated references and the unchanged eleven Lot simulator verdicts pass. CI and delivery remain pending. Existing Lot balance targets and production runtime are unchanged; human career and balance acceptance remain separate.

## 2026-10-04: Loam Shell technical scene

Six full native Shell renderer windows at clean47f680e pass independent source/fixture/raw digest, exact fixture replay and timing audits. Apple M4 Metal, Chrome154.0.8037.97, actual5120×1286/DPR1; cadence59.9734–59.9798Hz, 0 intervals over50ms. Three empty/three700-person rain repeats preserve scene quality and180 representatives. Renderer-only; full game, human and low-power acceptance remain separate.

Held-run source7a111c2 integrated:353 tests/build/assets/docs and unchanged simulation pass. The held-run browser suite adds actual3D desktop/phone continuation/cancellation; all integrated player checks pass, including eight held-run journeys and the repeated Shell two-night suite. Native evidence below retains the clean frozen revision.

FOH-V02r2 adds a source-owned cutaway shell, house PA and pick-through seating/lawn guides to the existing28×18 room. No new collision, pricing, capacity or save fields. Two geometry/camera tests and desktop/phone/ultrawide camera, placement, switching, recovery and fit checks pass. Four classic/3D desktop/phone rain-show journeys retain identical two-night receipts,400-seat allocation and final state. The initial phone harness missed the existing Actions tab; corrected navigation passes. 341 repository tests/build/assets/docs/unchanged simulation and seven performance tests pass. Club/Lot backend/coalescing/full3D regressions pass. Native performance and delivery remain pending. Technical scenery is not final art/human acceptance.

## 2026-10-04: Fathom Hall technical preview

## 2026-10-04 — Club integrated and native verification

Held-run delivery633f60a is integrated.351 tests/build/assets, six held-run journeys, Club room/recovery/parity smoke, generated docs and unchanged balance simulation pass. Native Club measurement5330eb3 is retained unchanged; replacement CI and hosted verification remain required.

Ticketing controls368edba integrated with339 passing tests/build/assets. The inherited ticketing smoke expected Club fallback; the new preview requires active3D and adds a phone3D journey. All seven ticketing journeys now pass, including desktop/phone3D, followed by a passing Club camera/room/recovery/settlement suite; balance simulation remains unchanged.

Six full native Club renderer windows at clean5330eb3 pass independent source/fixture/raw digest and timing audits. Apple M4 Metal, Chrome154.0.8037.97, actual5120×1286/DPR1; cadence59.9734–59.9788Hz, 0 intervals over50ms. Existing360-person fixture/180 representatives, fixed scenery and quality unchanged across three empty/three crowd repeats. Renderer-only evidence excludes HUD and human/low-power acceptance. Integrated333 tests/build/assets and complete player journeys pass; room smoke also passes after integration. Source5330eb3 is committed/pushed. Current required CI, merge and hosted checks remain separate.

FOH-V02r1 authors a source-owned20×14 cutaway, fixed pillar cells and suspended house PA; the explicit preview now switches between Lot/Club dimensions and resources. Three geometry/camera/crowd tests and a legacy-compatible editing test pass.328 repository tests/build/assets/vendor checks and unchanged balance simulation pass. Desktop/phone journeys verify all four views, arbitrary-yaw picking, room-switch cleanup, real context recovery, reload and exact classic/3D settlement parity.

The first browser run exposed pre-existing pillar-overlap placement; new commands/ghosts now refuse it while older layouts/accounting are retained. Further checks exposed ground-selection fallthrough behind fixed scenery and a phone status overlay intercepting taps; both are corrected and covered. One incorrect promotion selector was repaired in the harness. Lot coalescing/lifecycle/backend regressions pass; remaining full-client, required CI and hosted delivery proof is tracked separately. CT-DEC-22 records the compatibility choice; final art/physical/human acceptance remains open.


## 2026-10-04: Full native HUD gap and render batching

- PR92 CI37208943333 failed its generated-asset check after integration with equipment career116a743. Regenerated the stale renderer source digest; measured bounds and asset content are unchanged. Vendor/asset checks pass. All324 tests/build/docs/simulation had passed on the integrated source. Frozen5f47c4a measurement metadata retains its original stale manifest entry and independently correct renderer hash; no historical evidence is rewritten. Cache v44r1 distinguishes this delivery from concurrent v44 work. Replacement CI and hosted verification remain required.

- Six native full3D/HUD windows at aa5f6a3 are valid, exact engine replay passes and all digests verify. Cadence47.58–59.98Hz, three intervals over50ms. Retained lower repeats; this does not establish sustained60fps. Camera movement roughly doubles submitted renders compared with the show loop alone.
- Added application-only deferred rendering, preserving immediate scene/camera/picking state and synchronous standalone semantics. The focused browser check passes single-render coalescing, cancellation, real context recovery and disposal; backend/resolution rails pass. Full player and candidate timing evidence remain separate.
- Published a native HUD reproduction command and recorded the delegated CI measurement policy as CT-DEC-21. Catalog validation initially rejected a string-shaped metadata note; corrected it to the required title/description object and regenerated.


## 2026-10-04: Paired performance gate implemented

- The paired gate's real negative control is complete: CI37207123068 passes36 windows; manual37207121746 passes its normal pair and numerically rejects18 valid CPU-fault windows. Independent source/fixture/raw/statistics audits cover all90 windows. Concurrent equipment controls4600649 are reconciled with preserved gameplay records;324 tests/build/asset checks pass. Current-head CI and hosted delivery remain pending.

- Added pinned-baseline/current comparisons on the same Ubuntu24.04 runner, with complete18-window protocols, raw/source/fixture audit and median frame/CPU limits. Existing correctness checks remain unchanged; timing runs for relevant changes or manual dispatch.
- Four new evaluator tests cover complete/invalid evidence, median/boundary behavior, incomparable environments/quality and diagnostic fault semantics. All seven reporting/evaluator tests pass. The validator also audits the actual18-window calibration artifact.
- A20ms isolated CPU fault provides a measured negative control; short local fault checks validate the harness only. Full live paired/fault execution, CI and delivery remain pending.


## 2026-10-04: CI calibration and native display evidence

- PR81 and PR82 passed required CI, merged and reached Pages; measurement/procedure files match their tested source. Full CI run37205343575 passed, with all18 source/fixture/raw hashes and recomputed statistics verified. Software crowd cadence1.91–3.06Hz remains distinct from device targets.
- Six full native visible Chrome154 windows on Apple M4 are valid at5120×1286/DPR1, cadence59.9764–59.9812Hz and zero intervals over50ms. Corrected the inherited graphics-label suffix transparently while retaining original private bytes and attribution.
- The actual full client passed fixed-CSS-size display moves DPR1→2→1, unchanged state, picking and containment. Added reproducible isolated native and manual display commands; phone, low-power, human acceptance and measured CI regression limits remain open. No runtime or game rules change.
- Preserved the separate sanitation, research and ownership branch records; their local checks do not imply delivery.


## 2026-10-04: CI calibration workflow prepared

- Added an explicit manual performance option to the existing CI workflow. A separate Ubuntu24.04 job runs the full standard18-window SwiftShader protocol and retains only synthetic JSON fixtures/results plus an allowlist of runner metadata.
- Normal PR correctness gates remain unchanged. No timing budget is invented from the Mac diagnostic; the next gate requires retrieved CI samples and an intentional-regression check.
- YAML parses and the three reporting/deadline/camera tests pass locally. GitHub workflow execution, artifact retention and measured limits remain pending.

## 2026-10-04: Resolution delivery verified

- PR78 passed CI 37203818090 and merged at 36bbbf3. Pages built at 13:13:51Z; all eight checked live files match the tested source.
- Hosted checks pass for actual desktop/phone/ultrawide backing sizes, CSS-coordinate picking, density event and redraw paths, context recovery and disposal. The complete DPR2 application passes gestures, inspection, fallback, viewport fit, reload and identical classic/3D settlement.
- Physical monitor transitions, human readability, low-power hardware and declared CI timing limits remain open. The available-host measurement is retained at its frozen 5532852 source. Parallel sanitation records remain intact and keep their separate pending delivery gates.

## 2026-10-04: Floor delivery and full high-density diagnostic

- PR74 passed CI37203293180, mergedba43ea5, and Pages built13:00:45Z. Eight live runtime files match; exact hosted Chromium/WebKit cached/direct pixels and lifecycle plus six full vendor journeys pass. GitHub marks PR73 merged through the included evidence ancestry.
- Eighteen requested-DPR2 Metal windows at frozen clean5532852 are valid. Actual desktop/phone/ultrawide backings and all source/fixture/raw/report hashes verify; cadence59.20–60.00Hz, no intervals over50ms. Full HUD, physical devices and GPU completion remain separate lanes.
- Added explicit public reproduction flags, verified in six short harness windows after the full measurement. Preserved the parallel sanitation record from PR79 without claiming its pending CI or hosted gates complete.

## 2026-10-04: 3D backing resolution verified locally

- Applied the existing HUD density rule to the 3D backend; density changes rearm a disposable media listener and redraw detects changes when a browser omits the event. Explicit DPR1 benchmark controls remain fixed. Service worker v39.
- Actual backing/buffer sizes, threshold/ultrawide/phone resize, CSS-coordinate picking, density emulation, explicitly dispatched media events, context recovery and disposal pass. Full DPR2 application gestures, reload and identical settlement pass; the existing backend rail including 20 disposal cycles passes.
- 276 repository tests, build and manifest checks pass. These are local correctness checks; CI/deployment/hosted proof and physical monitor/device readability remain separate. The 12 full-HUD and 36 Metal renderer windows keep their earlier frozen sources.

## 2026-10-04: Preserve food-control delivery with floor evidence

- Reconciled PR75 food controls at ffcd59f without changing its simulation or accounting. Retained all 12 measured windows at their frozen 2a00f7a source and added food-stall layout coverage to the cache parity check. Service worker v38.
- Integrated checks pass: 276 repository tests, build, both-browser exact pixels including the food stall, four corrected short HUD windows, and six full vendor journeys through reload and signed income.
- Shared project-record and generated-catalog conflicts are reconciled; measurements are historical evidence for their exact source, with subsequent integration checks kept separate. PR74 owns the combined delivery.

## 2026-10-04: Corrected full HUD comparison complete

- All 12 direct/cached, fixed/panning windows on frozen clean 2a00f7a are valid with 10s warmup and 30s sampling at 1920×1080, requested DPR2 and effective1.5. The current flow-version-1 show advances from minute25 to65 while the actual HUD runs.
- The pan path verifies camera coordinates throughout timing; cache counters record repeated rebuilds under motion and reuse at a fixed camera. The previous d080da8 unsupported-zoom attempt remains separately identified as an invalid comparison. No physical-device, display or frame-rate improvement claim is inferred.
- Published the summary with source, fixture, raw and private-report hashes after verifying all digests against the frozen Git revision. PR74 owns runtime CI and delivery; its original/integrated shadow evidence also preserves PR73’s documentation.

## 2026-10-04: Integrate departure and food core for cache verification

- Preserved production PR71 departure controls and PR72 finite-food core at a04b4a1, including their saved timelines, tests and model metadata. Reconciled project records with the original/integrated shadow reports and floor-cache work. Service worker v37.
- PR73 documentation CI passed, but concurrent project-record changes prevented its merge. Its complete evidence is retained in the integrated PR74 branch; required CI and delivery will use the reconciled revision.
- Integrated validation: 272 repository tests, build, eight service/departure journeys and full application settlement parity pass.
- Corrected full-HUD camera measurement uses the actual middle-drag event handler and requires motion in the timed window. All four short validation windows pass; the original unsupported-zoom attempt is retained as an invalid comparison.

## 2026-10-04: Classic floor cache and full HUD harness

- Added one-image classic floor caching with explicit layout/view/sprite/overlay invalidation, original post-prop sightline placement, direct fallback and backing disposal. Dynamic guests, lighting, incidents and selection remain live. No rules, saves or economy change.
- Exact cached/direct pixel and picking diagnostics pass in Chromium and WebKit across all rooms, facings, camera changes, overlays, incidents and DPR resizing. Chromium readback uses a consistent raster path to avoid automatic backend switching. Full application 3D/classic settlement, fallback, gesture and reload checks pass; 261 repository plus 3 performance-statistics tests and build pass.
- Added the real-client 1920×1080 full-HUD comparison harness. All four quick validation windows complete with the real running clock; full 10s/30s repeated comparison, CI and deployment remain pending. Counter review invalidated the first moving-camera protocol because continuous zoom values are unsupported by the classic renderer; the corrected middle-drag path asserts actual movement. Original attempt retained separately. No physical-device or art acceptance is inferred.

## 2026-10-04: Performance delivery and complete integrated comparison

- PR67 delivered at f258625 after CI 37200315506, with Pages build 1259380379 built. Eight deployed runtime files match; hosted backend shadow/queue/worker invalidation, exact context restoration, disposal and actual-client gesture/reload/settlement parity pass.
- All 18 integrated Metal windows at frozen daebe36 are valid. Original fixture hashes and visual quality remain unchanged; no interval exceeded 50 ms. The public comparison keeps every repeat, counters and source/raw hashes. CPU variations across the shared host are descriptive; no GPU-completion or device acceptance is inferred. The interrupted seven-window a6b1767 attempt remains separately identified.
- PR68 hosted proof now includes all four client and two controlled movement journeys. PR70 core delivery has successful CI, Pages and source-byte proof; preserve PR71's separate player-integration work. The next performance slice is the scoped classic floor cache and full-HUD measurement; this closes neither FOH-P01 nor the overall phase goal.

## 2026-10-04: Shadow and guest-transition integration

- PR69 passed CI and merged into the PR67 performance branch. Reconciled production PR66/68 at 1059e22; preserved service projection, guest transitions and concurrent departure-core records. Shadow invalidation follows actual instance buffers, including paused queue changes and a worker with no guests. Service worker v35.
- Verification: 258 repository tests, build/generated-document checks, backend shadow work/recovery checks, full-client 3D settlement parity, four classic/3D queue journeys and two controlled guest-motion journeys. Both prior branch CI runs passed; the combined revision requires its own CI and hosted verification.
- The optimized benchmark stopped after seven valid windows and an unfinished eighth. Retained the partial attempt and exact source attribution; the original 18-window uncached baseline remains the complete baseline. No physical/human acceptance is inferred.

## 2026-10-04: Static shadow reuse and concurrent service delivery

- Reconciled PR62's live service pilot with the performance branch, preserving both test suites and one authoritative service implementation. The separate unshipped model was superseded. PR62 is deployed at 3698c0a / Pages build1259285752; seven runtime files match, and all four hosted Chromium/WebKit desktop/phone journeys pass transfers, clock, incident, reload and one-time settlement. Representative queue movement remains open.
- Reuse unchanged directional shadows while the camera or non-shadow presentation changes. Layout/guest transforms and context restoration invalidate the map; paused/hidden rendering retains pending work. No visual quality, service, engine or save change; service worker v33.
- Local checks: 251 repository tests, build/asset checks, expanded backend tests for shadow reuse/invalidation plus exact restoration and 20 disposal cycles, and actual-client 3D gestures/fallback/reload/settlement parity. The original 18-run table remains the earlier uncached renderer; this change does not rewrite historical performance evidence or certify device targets. CI, merge and hosted shadow proof follow the delivery PR.

## 2026-10-04: Hardware renderer baseline and scene delivery

- Added a reproducible renderer-only harness, frozen production fixtures, raw-sample retention, timing validity checks and independently tested percentile/stall reporting. All 18 full windows on Apple M4 Metal at DPR 1 completed; the public summary preserves every repeat and raw/source digests. No runtime quality, rules, economy or save changes.
- PR64 delivered at 1e4d34b; PR65 delivered at eda0754, Pages build1259263511. Eight live scene files match and hosted backend/game rails pass, including gestures, recovery, reduced motion and complete settlement parity.
- Verification: 234 repository tests, syntax/build checks and generated indexes. Full HUD/high-DPI/native/low-power testing, CI timing limits, software-rendering mitigation, close-up art and human acceptance remain open. Continue rendering optimization and the scoped aggregate operations implementation.


## 2026-10-04: Lot scene and authored reference

- Added fence/opening and grid presentation, current-object incident markers, static reduced-motion rain/crowd cues and instanced guest parts. Scene inputs remain presentation-only; the complete game settlement parity rail still passes.
- Authored a consistent provisional two-metres-per-tile reference, with measured guest/equipment bounds and stage-relative eye positions. The source-owned manifest freezes nine samples and SHA-256 source/content digests. This is not physical calibration or final realistic-art approval.
- Verification: 231 repository tests, build checks, expanded backend smoke (scene cues, instancing, live reduced motion, eight captures, restoration and disposal) and the actual-client 3D smoke passed. Inspection corrected texture aliasing and dominant fence lines. Service worker v31.
- Backend PR63 delivered at merge 756246b and Pages build1259227598; seven live files and the hosted backend behavior match. PR64 integration remains in delivery. Performance measurements, close-up art, physical devices and human acceptance remain separate work.


## 2026-10-04: 3D application integration

- Menu → Camera enables an explicit Lot preview. The facade preserves the latest scene and input canvas, selects the classic board for other rooms/failures and resumes the same show after context restoration. Focusable presets and orbit/pitch controls supplement mouse/touch gestures. No engine, save or economy change. Service worker v30.
- Local verification: 229 repository tests, build checks, all 28 existing game smoke checks, and a new full-client 3D rail covering gesture cancellation, single placement/Undo, inspection, fallback, viewport fit, mid-show reload and complete settlement/state parity. Screenshots inspected; stale recovery feedback found and fixed.
- Select controls delivered in PR61, merge a4042d7 and Pages build1259218204; four live runtime files match and phone Clear/cancel/Undo/containment pass. Backend PR63 remains a separate delivery.
- Complete scene parity, realistic art, calibrated views, performance and human/physical-device acceptance remain required; this preview is not FOH-V01 completion.


## 2026-10-04: Isolated Lot backend

- FOH-F01 delivered in PR60, merge c43dff4, successful CI and Pages build1259205127. Live CSS/service worker bytes match; Book fits 360/375/390px with no browser errors.
- FOH-V01b now has a pinned locally served Three.js backend, arbitrary-yaw camera, procedural equipment/guest samples and explicit context/resource ownership. The production client still uses the existing board; integration follows as a separate bounded slice.
- Camera/footprint tests and real WebGL smoke passed locally, including eight view/light captures and 20 disposal cycles. Technical geometry is not realistic-art acceptance. FOH eye height, complete scene parity, input/fallback integration, settlement comparison and physical-device proof remain required.



## 2026-10-04: Lot controls — Select and safe removal

- FOH-V01a / FB-07: Build starts in Select. Click, touch or Enter inspects an object without placing; a dashed footprint identifies it. Inspection has a named dialog and Remove action; Escape closes the dialog first, then cancels placement or bulldozing. Single removal uses Undo; Clear counts objects and confirms once. Deletion and dialog cancellation restore focus.
- Selection is transient, invalidated on layout/phase/load/history changes, and exposed in the text-state diagnostic. The 50-step history remains the sole undo implementation. Tool controls keep two rows on desktop and use three readable rows on phones.
- Local verification: 28 full-game browser checks, including keyboard/touch selection, modal precedence, clear cancellation/confirmation, undo and focus; 225 repository tests (including 44 engine/key-table tests); build/reference generation; screenshots inspected. Final CI/Pages/live proof belongs to the delivery PR. The 3D adapter/sample remains the next slice.

## 2026-10-04: Remaining phase execution — foundation

- Dave authorized continuing through all remaining phases. Added the active, dependency-ordered execution table to [ROADMAP.md](ROADMAP.md), with stable FOH item IDs and matching evidence state in [NEXT_STEPS.json](docs/NEXT_STEPS.json). D1–D11 remain settled under delegated authority.
- FOH-F01 / MXS-06: reproduced a 580px Book sheet inside a 390px phone panel despite zero page overflow. The mobile breakpoint now resets the phase-specific Book and Promote width. The browser smoke rail checks sheet bounds, internal horizontal overflow and visible controls in every tab at 360/375/390px.
- Runtime change is CSS only; game rules and saves stay compatible. Service worker cache advances for returning clients. Local full-game smoke: 26 checks passed, including all new phone cases; no browser errors. Existing skill action client ran with the repository’s installed Playwright runtime, and screenshots were inspected. CI and delivery follow the phase PR; physical phone acceptance remains separate.

## 2026-10-04: Autonomous milestone decisions

Delivery and mandatory checks: [PR #59](https://github.com/DaveHomeAssist/mixmash/pull/59).

- Dave explicitly delegated decision making and instructed Codex not to ask again. Codex selected D6–D11 A in [CT-DEC-19](docs/DECISIONS.md#ct-dec-19-delegated-milestone-decisions): services before research, rentals before ownership, preserve existing art through replacement, keep tuning and later rooms experimental while collecting evidence, and promote after the Lot and operations pilots plus release gates.
- Updated the packet, dependent briefs, art/renderer references, topic index and next-steps projection. Removed all six questions from the active board projection and recorded the decider and authority separately from Dave’s direct D1–D5 answers. Earlier progress entries remain historical snapshots.
- Remaining work concerns implementation and evidence; it is not an unanswered D6–D11 questionnaire. CI, delivery and board parity are verified on the delivery PR. No gameplay, assets, saves or release visibility changed.

## 2026-10-04: Realistic 3D Lot preflight

Delivery and mandatory checks: [PR #58](https://github.com/DaveHomeAssist/mixmash/pull/58).

- Verified production baseline [`522f3f2`](https://github.com/DaveHomeAssist/mixmash/commit/522f3f2f49de6dcf74fa22fa51b900684dd54360), its successful Pages build and byte parity of the four deployed runtime modules. Delivery changes only this game's documentation and the public admin catalog.
- Expanded [prototype review](docs/PROTOTYPE_REVIEW.md): archive digest/CRC/path checks; eight declared dependency hashes matched; fresh isolated Chromium contexts exercised orbit, zoom, four presets, resize and reduced motion with verified module replay and blocked external fonts. No archive source or images were published. Observed Spin under reduced motion, missing camera bounds, elevated FOH and tilted Plan; lifecycle/disposal and source-rights gaps remain.
- Added the [renderer contract](docs/RENDER_CONTRACT.md), tracing the existing scene and board operations to source and labeling new adapter, picking, camera, input, recovery and parity behavior as proposed. No persisted object IDs exist; physical scale calibration remains explicit and pending.
- Updated [FB-01 and performance procedure](docs/FEATURE_BRIEFS.md) and [art direction](docs/ART_DIRECTION.md#realistic-lot-sample-specification) with stage, PA, bar, restroom and guest; eight camera/light review combinations; separate placeholder, final-art and device gates. Completed nine 10-second-warm-up/30-second diagnostic runs on the named M4 host using headless/software graphics. Prototype p95 RAF intervals were 100.0, 100.0 and 117.3 ms at half resolution; hardware-device targets remain unverified. Existing-board diagnostics exposed 200 drawn dots for 150 attendees, recorded without changing behavior.
- Local delivery checks: Node 22.22.1; `npm test` 225 passed, zero failed/skipped; `npm run vercel-build` passed; `npm run docs:front-of-house` and `npm run sim:front-of-house` passed with no generated reference or balance drift. `npm run admin:index` registered the contract and refreshed only Front of House catalog metadata. Local link/privacy/diff checks passed. PR CI/merge and independent Pages delivery belong to provider records; local checks alone do not establish them.
- [Next steps](docs/NEXT_STEPS.json) retain CT-DEC-14 through CT-DEC-18 and unanswered D6–D11. Remaining gates: archive rights, physical calibration, adapter/save/settlement parity, supported-device roster/statistical limits, realistic sample and Dave's art/camera/physical-device acceptance. Notion and other chats were not changed. Board refresh follows merge through the registered scoped updater, with parity and unrelated-entry preservation checks.

## 2026-10-04: D1–D5 settled; realistic 3D selected

- Recorded Dave's acceptance of A for D3 (aggregate services with representative guests), D4 (Select, Escape cancellation, undo and bulk Clear confirmation), and D5 (stable CI regressions plus 60fps desktop / 30fps low-power device targets) in CT-DEC-15 through CT-DEC-17.
- Explained stylized versus more realistic 3D in the decision packet; Dave then explicitly selected D2 B. CT-DEC-18 records more realistic 3D while preserving the current renderer until replacement acceptance. Both options support continuous orbit. Updated dependent briefs, HUD performance wording, roadmap, topic index and the board projection without changing runtime, saves, CI workflows or public-release status.
- Existing knowledge-reconciliation reports remain dated snapshots; the decision log and current packet own subsequent answers.

## 2026-10-04: Knowledge reconciliation and planning delivery

- [PR #53](https://github.com/DaveHomeAssist/mixmash/pull/53) delivered the decision packet, eleven proposed feature briefs, prototype source review and next-steps projection. CT-DEC-14 records Dave's accepted 3D Lot first, then live operations sequence; D2–D11 remain open.
- Reconciled the document index, roadmap and feature plan with that accepted sequence. Preserved the original build order as historical, distinguished shipped phone layouts from physical-device acceptance, and linked the art specification to the pending replacement decisions.
- Source review uses production revision `bcc773b`; it does not treat prototype screenshots, archive code or older session claims as proof of deployed 3D. No gameplay, saves, art, decision statuses or launch gates changed. Delivery checks are recorded on the reconciliation PR.

## 2026-10-03: One key table, and undo in Build

- Every key binding now lives in `controls.mjs`. Both key handlers in `game.js` read it, the menu's key list is one row per binding, and `test-engine.mjs` fails when two bindings could fire on one key press, when a binding takes a key the browser owns, or when the menu list and the table differ. No existing key changed what it does.
- Build has Undo and Redo: tiles after Rotate, Ctrl+Z or ⌘Z, and Ctrl+Shift+Z, Ctrl+Y or ⌘⇧Z. Each place, remove, Suggested layout or Clear is one step, a bulldozer drag is one step, and undo applies the earlier copy through the engine's `setLayout`. The list is kept in memory only (50 steps) and clears when the phase changes or a game is started or loaded; saves and balance are unchanged.
- The tool grid is six columns so the new tiles fit without a new row; the corner HUD measured 1.40% of the lot at 1024 × 700 against the 2% limit. Service worker v26.

## 2026-10-02: Split view and prop occlusion

- Dave's screenshots showed Build controls extending beyond the status card and restrooms appearing on top of the bar. The status row now uses bounded grid columns; split-view meters wrap to a second header row. The occlusion repaint is restricted to PAs hidden by the stage, so amenities follow normal draw order.
- Added browser regressions for status controls and header containment at 760, 900 and 1024 px, plus a bar with two restrooms immediately behind it. Existing PA visibility and removal checks remain in place. Service worker v22.
- Recorded the requested continuous 360° camera direction in HUD.md, including dimensional props, tilt, picking and control separation. The art treatment remains an open choice; this patch does not ship a new renderer or claim to provide continuous orbit.
- Local and deployment verification results are recorded on the delivery PR. Human camera/art acceptance remains separate from automated checks.

## 2026-10-01: Pre-production documents

- Created `front-of-house/README.md`, `docs/GDD.md`, `docs/DECISIONS.md`, `docs/RULES.md` and `docs/SAVE_FORMAT.md`. No game code, route, hub card or sitemap entry was added.
- `GDD.md` combines both drafts from the Notion page (Draft B was cut off partway through "Production Stack, Audio") with the one-page design for the first playable loop. Section 9 records each choice made where they differed.
- Decisions CT-DEC-01 to CT-DEC-05 are **Proposed**, CT-DEC-06 (name and route) is **Open**, and CT-DEC-07 (this folder is canonical; Notion links here) is **Accepted**.
- Corrections to the earlier one-page draft that was shared in chat:
  - The fail rule "cash below $0 after settlement" could never trigger, because R-12 blocks a show whose upfront costs exceed cash. It is replaced by **Retry when net is below $0 or satisfaction is below 60**.
  - The bar threshold changed from 1 bar per 150 people to `BAR_RATIO` 250, so the worked example's single bar has enough capacity, as its cost assumed.
  - The worked example is now computed from every rule instead of an assumed satisfaction of 75. Satisfaction comes out at 85, so the guarantee nets +$495 and the door deal +$1,341, against +$345 and +$1,191 in the earlier draft.
- Checked: the worked example in `RULES.md` was recomputed by a Node script from the starting values table.

## 2026-10-01: Decisions accepted

- Dave accepted CT-DEC-01 to CT-DEC-05. CT-DEC-06 (name, route and save namespace) stays open. The MIXMASH-universe question stays open; CT-DEC-03 now records what joining that universe would mean.

## 2026-10-01: Phase 1, the rules engine

- Added `front-of-house/data.mjs` (every adjustable value and content table), `front-of-house/engine.mjs` (rules R-01 to R-18, actions, forecast, settlement, `normalizeState`), `front-of-house/test-engine.mjs` (19 tests, including `R-WORKED-01`), `front-of-house/sim/` (reference fixtures and the balance simulator) and the frozen save `front-of-house/test/fixtures/save-v1.json`.
- `npm test` now runs the engine tests. `npm run sim:front-of-house` writes `docs/BALANCE_BASELINE.md`; CI runs it and fails on a FAIL verdict or a stale committed copy. The CI push filter now includes `front-of-house/**`.
- `RULES.md` no longer lists starting values; `data.mjs` owns them (CT-DEC-07).
- Rule changes found while implementing and simulating:
  - **R-10 bar revenue had a cliff.** One person past a bar's capacity cut the takings for everyone by 40%, so net fell as attendance rose (guarantee net $720 at draw 200, $403 at draw 210). Only the overflow now buys at the reduced rate. A new simulator verdict fails if more demand ever lowers net.
  - **R-03 sightlines punished big lots.** Dividing clear tiles by all open floor meant an empty corner lowered the score. Sightlines now measure whether the crowd fits in clear-view tiles: `min(1, clearTiles × FLOOR_DENSITY / attendance)`. The worked example now states 50 clear-view tiles, which gives the same 0.6.
  - **The light tower did nothing.** It cost $350 and 8 kW with no effect on any score. Without it, the sound part is now multiplied by `NO_LIGHTS_MULT`.
  - **R-18 placement rules** were implied but unwritten: boundary-only gates and exits, a PA touching the stage, one of each rig item, and what Build needs before it can be confirmed.
- What the simulator shows (`docs/BALANCE_BASELINE.md`): at $20 tickets the door deal nets the promoter more at every draw; the guarantee only wins at high draws with tickets of $25 or more. The guarantee with free incident responses passes 58.2% of seeds and the door deal 88.4%. Every seed has at least one passing strategy.
- Worked example numbers are unchanged (250 attending, satisfaction 85, +$495 and +$1,341).

## 2026-10-01: Named Front of House

- Dave named the game **Front of House** and made it a standalone game (CT-DEC-06 and the new CT-DEC-08, both accepted). A title check found no major game with the name; the nearest are a small itch.io bakery game called "Front of the House" and a utility app called "FRONT of HOUSE (FOH)".
- Renamed the folder `tycoon/` to `front-of-house/`, the script `sim:tycoon` to `sim:front-of-house`, and the save namespace to `front_of_house_v1` (`SAVE_NAMESPACE` in `data.mjs`). CI paths follow. Decision IDs keep the `CT-` prefix.

## 2026-10-01: Phase 2, the first playable

- Added the page (`index.html`, `styles.css`), the client (`game.js`) and the canvas board (`board.js`); the route is `mixmash.games/front-of-house/`, `noindex`, with no hub card yet. The studio README, CHANGELOG and service worker (v4 precache) list it.
- Added `docs/ART_DIRECTION.md` from Dave's art direction and concept sheets (drafted with Gemini), with corrections: figures from the superseded draft replaced by engine values, real company names removed, CSP-safe fonts and handlers, and a lighter small-text colour for contrast. Conflicts between the sheets are listed there for settling before Phase 2 art.
- Added `test/front-of-house-smoke.mjs` (`npm run smoke:front-of-house`, now in CI) and `node --check` for `game.js` and `board.js` in `vercel-build`.
- Engine additions: `STARTER_LAYOUT` in `data.mjs` (the suggested layout, also the simulator's reference layout, so the baseline is unchanged), a `setLayout` action, `showPreview`, `sightlineTiles` (clear and blocked tiles) and `blockedTiles` in `evaluateVenue` for the sightline occlusion overlay.
- **Bug found by the smoke test:** after signing, the finished-show sheet was recomputed with the reputation the show had just earned, so it showed a different crowd and net than the night actually had (the cash was right). The show now records the venue reputation it was sold with (`show.venueRep`), and an engine test checks that the signed sheet replays exactly. The version 1 save fixture was regenerated to include it; no version 1 saves existed outside tests.
- Deliberate differences from the GDD for the first playable: show night plays for 12 seconds to curfew instead of about two minutes, and the presale chart is drawn at once instead of playing 14 days over a minute.
- Review fix (Codex): signing the sheet during the three-second wind-down after the incident froze the board's crowd partway between the preview and the signed attendance. Leaving show night now finishes the transition, and a smoke check pins a rain seed (where the two numbers differ) to cover it.
- Dave chose the art's four-tier career ladder: the Lot, the Club, the Amphitheater and the Festival Grounds (CT-DEC-09). The GDD's arena or stadium tier is cut.

## 2026-10-01: Phase 3, tier 1 (the Lot)

- Retuned the first playable to the Lot's 50 to 150 people (CT-DEC-09). `PERMIT_CAP` is 150 and the act draws 75 to 130. Every per-person value (`FLOOR_DENSITY`, `EXIT_CAPACITY`, `PA_COVERAGE`, `BAR_RATIO`, `RESTROOM_RATIO`, `SECURITY_PER`) and every money value (`START_CASH`, rentals, `STAFF_RATE`, the artist's ask, incident responses, `AD_SATURATION` and the ad limits) was halved, so demand, attendance and money scale together.
- Why halve everything rather than retune piece by piece: the six balance verdicts were verified at the old scale, and a uniform halving keeps that shape. All six still pass; the guarantee's pass rate with free responses moved from 58.2% to 58.6%. The worked example halved with it: 125 attend, satisfaction 85, guarantee +$248, door +$671.
- `FLOOR_DENSITY` is now 1.5 people per tile, so capacity rounds down (R-01). The ad slider's step and range come from `AD_STEP` and `AD_SLIDER_MAX`, and the tips quote `BAR_RATIO`, `RESTROOM_RATIO` and `PA_COVERAGE` instead of fixed numbers.
- Saves move to schema version 2. `migrateSave` converts version 1: cash, ad spend and history money and attendance halve; a show in progress converts exactly; a finished show is closed with Next show or Retry so an old sheet is never replayed. The client migrates on load and accepts version 1 save codes. New frozen fixture `test/fixtures/save-v2.json`; version 1 stays frozen.
- **Renamed the artist.** A name check while planning Phase 4 found that Velvet Static is a real four-piece indie band from Nottinghamshire, UK, with releases on Apple Music and Bandcamp. CT-DEC-03 requires fictional artists, so the act is now Sodium Arcade (id `sodium-arcade`); a search found no act by that name. The version 1 migration moves the id and its relationship. The checks are recorded under CT-DEC-03.
- Started `ROADMAP.md`. Service worker v5.
- Checked: the same seed 42 show on both scales gives 270 and 135 attending, +$945 and +$472 net, so the conversion is exact apart from rounding.

## 2026-10-01: Phase 4, a Lot career

- The Lot is now a run of shows (CT-DEC-10, Proposed; R-19 to R-21). Two new fictional acts join Sodium Arcade: Gravel Hymnal (folk, draws 55 to 100, $15, asks $300) and Juniper Switchboard (funk and soul, draws 95 to 150, $25, asks $800, guarantee only). Name checks are in the new `docs/WORLD.md`.
- Engine: `offersFor`, `termsFor`, `cheapestShowCost`, `careerProgress`; `chooseDeal` takes an `artistId`, checks the offer and the door rule, and stores the quoted terms; `evaluateShow` takes `ask` and `drawMult`; `nextShow` is open after any settlement unless cash is below the cheapest show; the Club unlock is recorded at settlement and stays.
- Tuning, from a career prototype run before the simulator verdicts were written: with a goal of a sellout, reputation 50 and $5,000, every strategy reached the Club on every seed and the door-only habit was fastest (median 3 shows against 6). Making Juniper Switchboard guarantee-only, raising the goal to reputation 60 and $6,000, and adding an act at +20 gives careful play 100% in a median of 7 shows (never fewer than 5) and careless play about 42%.
- Client: the Book screen shows two offer cards with each act's relationship, terms and door rule; the Done screen shows the goal's progress and keeps Book the next show open after a rough night. `render_game_to_text()` reports the booked act, the offers and career progress. Service worker v6.
- Tests: 27 engine tests (5 new for R-19 to R-21), 11 balance verdicts (5 new), and a smoke check that the next show offers two acts and carries the cash.
- Review fixes (Codex, three findings, each reproduced on the old engine first):
  - **A pasted save with a quoted ask of $0** reached settlement and set the act's relationship to `NaN` (R-17 divides the pay by the ask). `normalizeState` now drops terms whose ask is below $1, and `evaluateShow` ignores such an ask.
  - **Start over kept the old career's history,** so an earlier sellout counted toward the new goal and the first show's offer was skipped. Start over now keeps only the layout. Because of that, a finished version 1 save is now closed with Next show after any night (as R-21 allows) and with Start over only when the next show is unaffordable, so the migration keeps its history.
  - **The next-show check assumed a door deal.** When both acts on the next show's offer want a guarantee (Juniper Switchboard and an act soured past the door rule), a player with between $1,025 and the cheapest guarantee could book nothing. `nextShowCost(state)` prices the next show's actual offers; the Done screen and the simulator use it. The balance baseline is unchanged.

## 2026-10-01: Phase 4 post-merge verification

- PR #25 merged at 08:24 UTC (reviewed head `fec8a37`, merge `a6dab5f`; PR CI run #76 passed). This pass works on a follow-up branch; nothing here is merged or deployed, and CT-DEC-10 stays Proposed.
- **Correction:** the Phase 4 entry above, CT-DEC-10 and the PR said the +20 relationship is one "only fair guarantees build". R-17 scores what the act is paid against its quoted ask whatever the deal: a guarantee always gives +5, and a door deal gives less, nothing or more (up to +10) as its share falls below or rises above the ask. The rule is unchanged; CT-DEC-10, `RULES.md` R-17, `WORLD.md` and the Done screen's hint ("door deals ... sour an act") now say what it does. New engine tests pin door payouts below, at and above the ask.
- **Rechecked the three review fixes** and added tests where coverage was missing: a negative ask through `evaluateShow`; Start over resetting cash, venue reputation, relationships and the Club unlock while keeping the layout; `careerProgress().canAffordAShow` agreeing with `nextShow` on 160 states; a broke version 1 save starting over without its history; and the frozen version 2 save carrying on or starting over. 32 engine tests.
- **New defect, fixed:** when neither act on offer takes a door deal, the Promote screen still advised "go back and offer a door deal". It now suggests that only when the booked act takes one. A new smoke check covers the out-of-money stop and this message, and fails on the merged build.
- **Browser walkthrough** (scripted Chromium 141 at 1280 × 900 and 390 × 844 on `a6dab5f`, not a human playthrough): a show on the door deal, the next show from an offer card, a reload mid-show, a losing night carried on, Start over, the out-of-money stop, version 1 and 2 save codes; no console or page errors. It also showed that the Done screen's "needs at least" figure assumes the cheapest layout with no ads: a player who carries the suggested layout ($2,640 against $1,575 in the walkthrough) has to cut rentals before the show can be booked.
- **Paired comparisons** (`front-of-house/sim/paired.mjs`, scripted policies on 300 seeds, up to 12 shows; not in CI): from a baseline of the suggested layout, door deal when allowed and free responses (42.3% reach the Club), the budget layout raises the rate to 80.7% (no seed unlocks with the suggested layout but not the budget one) at about 12 points of satisfaction a show; always taking the guarantee gives 37.3% on the suggested layout but 94.0% against 80.7% on the budget layout; paid responses add 0.3 to 4.4 points. No run went bankrupt; runs on the suggested layout often stopped because no offer was affordable with that layout. Door shares never reached the ask on the suggested layout and did on 38% of door shows on the budget layout. Nothing was retuned.

## 2026-10-01: Sprite review fixes

- A review of the sprite push (`252833b`) and the feature plan (`264b63c`) found `gh-pages` CI red: the catalog was not regenerated, so `npm test` failed and nothing after it ran. The catalog and admin fixes went in first (PR #29).
- Board fixes, all in `board.js`: sprites follow rotation (a quarter turn the other way draws mirrored; a stage facing away keeps the code-drawn box and its arrow); the build ghost fills its footprint; a sprite mostly hidden behind a later, taller one is drawn again at 60% right after the last of those sprites (the suggested layout's PA behind the stage); the PAs are sized by height, so the medium PA draws taller (the small PA's art is the taller image); markers and the wash beam anchor to the drawn sprite (the lamp head at 10% of the tower image); right-click and Shift+click remove the prop under the pointer by the sprite's opaque pixels; each crowd dot and sightline tile is drawn right after the last prop covering it on screen that it stands in front of, so a dot in front of the PA but behind the stage lands between the two (behind wins when the order cannot honour both); the eight images switch on together after decoding, with one redraw and no lingering listener. `FIT` and the box heights became one `PROPS` table.
- The view turn (`cb6555`, Q and the Turn the view button) landed while this was in review. The fixes follow it: what decides mirrored, as drawn or box is the prop's rotation on screen (its own rotation less the view's quarter turns), sprites sit on their footprint's screen corners in every view, and the in-front test runs in view coordinates.
- The sprites left the service worker's precache (v11, after the rooms' v10) and are cached on first use. CT-DEC-02 has a dated note that the stand-ins exist and that `PROPS` is the interim render contract; whether they stay before the real contract is Dave's call.
- New smoke check: one redraw on load, mirrored and box stages by rotation and by view turn, the PA swap visibly changes the board, the medium PA draws taller, the PA-dropout marker sits above the drawn PA, the wash starts at the lamp head, and a right-click on the stage roof removes the stage.
- Merged with the rooms after the Lot (`40da936`): the board keeps each room's size, floor tint and pillars. Pillars are code-drawn boxes in the same paint order, so crowd dots and sightline tiles are placed against them and a click on a pillar finds the pillar, not a prop behind it.

## 2026-10-01: Mode button fix

- The Career, Sandbox and Wet lot buttons called an undefined `save()` (from the rooms push, `40da936`), which threw before the redraw, so the page kept showing the old game until the next action. They now call `persist()` and redraw at once. A smoke check clicks each button and checks the cash meter right away and after a reload. Service worker v12.

## 2026-10-01: Room choice fix

- Choosing a room or the nights on the Book screen changed the state but not the panel, which is rebuilt only on a phase change. The panel kept the previous room's acts, and booking one failed with "That act is not on offer for this show". The fix in #31 exposed it in Sandbox; before that, the mode buttons' crash happened to force a rebuild. The panel is now rebuilt on those choices, with focus back on the button pressed. A smoke check switches rooms and nights in Sandbox and books a deal. Service worker v13.

## 2026-10-01: HUD layout spec

- Dave asked to spec a HUD-like interface with a much larger map before more features land. Measured the live layout first: the lot covers 8.6% to 24.3% of the window at desktop sizes and 7.8% on a phone, the header takes 156 px, and every phase but Show scrolls.
- Drafted [`docs/HUD.md`](docs/HUD.md) and proposed CT-DEC-12. The board fills the window, a camera fits the lot (fit, zoom, pan), and the HUD sits in the four corner triangles the lot's diamond leaves empty. Book, Promote and Settle use a sheet on the right. Phones get a bottom sheet.
- Four mockups in `docs/hud/`, laid over real full-window board captures from seed 170. In Build the lot covers about 36% of a 1440 × 900 window (17% today), and the HUD covers 0.2% of it. Seven open questions for Dave, each with a recommendation. Nothing is built.

## 2026-10-01: HUD layout accepted

- Dave accepted every recommendation in `docs/HUD.md` section 9: a corner HUD, sheets on the right, wheel zoom, hub and mute kept in the top strip, a phone bottom sheet, and near-opaque backplates. CT-DEC-12 is Accepted.
- The minimap is deferred, and at Dave's request it is on the canonical roadmap: step 7 of the HUD build order in `ROADMAP.md`, with what it shows, where it sits, when it starts (after the camera ships and Split Acre is played zoomed in) and its done line.
- Next: step 1, the board camera.

## 2026-10-01: HUD step 1, the board camera

- `board.js` has a camera: zoom steps of fit, 1.5, 2 and 3, a centre kept in world tiles (so a view turn or a resize keeps what the player looked at), zoom about the pointer, panning clamped to the lot, and a follow that keeps the build cursor on screen. Every screen position still goes through `iso()` and `tileAt()`, so hit-testing, placement order, markers, beams and the ghost follow it unchanged.
- Controls, behind today's layout: minus, Fit and plus buttons beside Turn the view; `=`, `-` and `0` on the focused board; Shift with the arrow keys and a middle-button drag pan (a plain drag pans outside Build); Ctrl or Cmd with the wheel zooms, because the page still scrolls until step 2. Space can't pan, since it places in Build; `HUD.md` says so now.
- New smoke check: buttons and keys, every on-screen tile maps back to itself at every zoom and view turn (4,192 tiles in the probe), Shift-arrow and middle-drag panning, the clamp, a turn that keeps the zoom, the cursor follow, Ctrl and the wheel keeping the tile under the pointer, and a right-click on the zoomed stage. Service worker v14.

## 2026-10-01: HUD step 2, the page never scrolls

- Dave, on the live camera build: "absolutely no full frame scroll". The page no longer scrolls at any size. The board's canvas covers the window; the header is a fixed top strip (the MixMash hub and mute pills, the name, the phase stepper, the meters and a Menu button); the phase panel docks on the right and scrolls inside itself; on phones it is a bottom sheet under the board.
- The lot is fit, by width and by height, into the part of the window the strip and the panel leave clear (`setClear()` in `board.js`), and the zoom, pan and cursor follow centre on that part. A canvas over 6 megapixels at 2x drops to 1.5x.
- The menu (`?` or the Menu button) holds full screen and the source link (moved from the MixMash nav), the keys, save and load, and the credit. Escape or a click outside closes it, and loading a save or starting a new game closes it.
- The plain mouse wheel zooms now that the page doesn't scroll. The camera buttons float in the lot's empty bottom-left corner with the board's status line.
- Interim size: the lot covers 15% to 26% of the window in Build (it was 9% to 24%, and needed a scroll). The 30% and 35% targets need step 3, when the panel splits into the corners.
- New smoke checks: in every phase at 1024 × 700, 1024 × 768, 1280 × 800, 1440 × 900 and 1920 × 1080 the document has nothing to scroll, the canvas fills the window, the panel fits on screen and the whole lot is clear of the strip and the panel; the phone has no scroll either way, a bottom sheet that scrolls inside itself, and a board at least 45% of the height; the menu opens and closes; the plain wheel zooms without scrolling. Service worker v15.

## 2026-10-02: HUD step 3, the Build and Show corner HUD

- Dave agreed that no panel scrolls at 1024 × 700 and up (five decisions, recorded in `docs/HUD.md` section 9 and CT-DEC-12).
- Build: the phase card top left, the readouts top right, ten tool tiles bottom left (eight objects with their sprites and keys 1 to 8, Bulldoze and Rotate), the actions bottom right. Details opens a window with the full readiness list and every placed object, each removable by name.
- Show: the clock top left, the incident card top right, the last four feed lines bottom left, the crowd count and Skip bottom right.
- The lot is fit to the whole window below the strip, with 3 tile heights above it and half of one below. The camera buttons moved into the strip; the game's name hides below 1440 px wide so the strip fits.
- Measured: the lot covers 31.8% to 37.8% of the window at the fit (36.3% at 1280 × 800, 37.8% at 1440 × 900), and the plates cover at most 1.31% of it. No plate scrolls.
- New smoke checks: lot share, HUD coverage, no plate scrolls or leaves the window, and the strip fits, in Build and Show at five desktop sizes; keys 1 to 8; the Details window removes an object and keeps focus. The zoomed-stage check now zooms about the stage, as a player would, so the corner plates don't catch the click. Service worker v16.
- Next: step 4, the sheets and windows for Book, Promote, Settle and Done.

## 2026-10-02: HUD step 4, the sheets and windows

- Book: the two offer cards side by side, the rooms in one row, the nights below. Deal explanations show under the buttons on a career's first show (and the wet lot) only; the Deals window (ⓘ) has them after that. Career, Sandbox and Wet lot moved into the menu's New game section, and on a game under way the first press asks before erasing it.
- Promote: two columns, price and ads beside the forecast and the presale chart. Cash left the forecast; it is in the strip.
- Settle: a short summary, and the settlement in its own window in three columns with the stamp, the tip and the signature in the footer. Done: the career card, one line on the last show, and windows for the last settlement and the show history (the only window allowed to scroll).
- The map dims behind Book, Settle and Done.
- Measured: nothing scrolls in any phase at five desktop sizes, nor in any room's Book sheet or Promote with seats or a sponsor at 1024 × 700. The worst settlement there needs 490 of 510 px.
- New smoke checks: no panel or window scrolls in every phase at five sizes; every room's Book and Promote at 1024 × 700 in Sandbox; the settlement opens in a window; Last settlement and Show history open as windows; the Deals window; the mode buttons in the menu and their second press. Service worker v17.
- Next: step 5, tabs in the phone's bottom sheet.

## 2026-10-02: HUD step 5, phone tabs

- On a phone the sheet and the settlement window never scroll (decision 12). Groups marked `data-tab` share one space a tab at a time: Lot, Tools and Actions in Build; Problem and Night in Show (the incident brings its tab forward); a tab per act on Book; Price and ads, Forecast and Presales on Promote; Revenue, Costs, Payout and Crowd in the settlement. Arrow keys move between tabs, and a wider window drops them.
- Build and Show keep a peek sheet with the phase card as its header; Book, Promote and Done take the height under the strip.
- Measured at 390 × 844: every tab fits (the rain incident fills the Problem tab exactly), and the board takes 46% of the height in Build and Show.
- The strip keeps two rows (nav, phase and menu; then the meters) instead of moving the meters into the menu; HUD.md section 8 says so.
- New smoke check: a whole show on a phone, every tab of every phase and of the settlement window, the incident's tab, the 45% board, and the tabs dropping at a wider window. Service worker v18.
- Next: step 6, performance.

## 2026-10-02: Mockup review refinement

- Applied Dave's accepted review to the already built HUD steps 1 to 5. Show distinguishes its pre-incident crowd outlook from paused decisions; response copy explains consequences rather than the handling score. Locate centres the affected PA, gate or stage without answering the incident.
- Phone Build and Show sheets can expand, reduce, hide and restore through 44 px buttons or an optional swipe on the controls. Collapsed content is inert; new decisions restore the sheet. Phone tabs use 44 px targets and tool shortcut badges hide.
- Added light controls by default and a persistent dark toggle, preserving the map palette. Idle navigation remains visible. Service worker v20.
- Extended the real-browser smoke rail for sheet controls, touch gestures, theme persistence, 375 px and ultrawide layouts, and equipment location. The optional doors crew flow remains covered. Verification results belong to the PR and deployment receipt; human/device acceptance is still outstanding.
- Next: HUD step 6, performance. The minimap is deferred, and public promotion still waits on Dave's playtest sign-off.

## TODO

- Dave: play Lot Night and sign off the first playable (or list what to change). On sign-off: hub card on the landing page (with a gameplay preview and its provenance), sitemap entry, and remove `noindex`.
- D9/D10 A deliberately retain experimental CT-DEC-10/11 behavior while paired career and tier-specific evidence develops; these are settled choices under CT-DEC-19.
- Not built with the rooms: a ticketing platform, a hillside model, cancelling a held night, simulator verdicts for the Club and later, and four venue art looks.
- Balance: careful play always picks the budget layout on the Lot, so the light tower and the medium PA rarely pay for themselves at this scale. The paired comparisons confirm it across every pairing; the question for Dave, after a playtest, is whether satisfaction should cost more on the Lot. No retune until then.
- The Done screen's out-of-money figure assumes the cheapest layout with no ads. Consider saying so there, or pointing to Cut ads or rentals (Dave, with the playtest).
- The simulator's careful strategy picks each incident response by computing its settlement, which uses the seed's hidden draw, so its verdicts are an upper bound on informed play; `paired.mjs` uses only what the screen shows.
- Balance questions for the playable build: the door deal is the better money choice at the fair price for every draw, so the guarantee's only pull is the artist relationship until later shows reward it; and the reference layout scores satisfaction near 100 when nothing goes wrong.

## 2026-10-01: Phases 5 to 7, Sandbox, and one scenario

- Built the rooms after the Lot in one pass, on an explicit request to implement the planned phases through testing and deploy. The public-release gates were not cleared: `noindex` stays, there is no hub card, and CT-DEC-10 stays Proposed. The calls that [FUTURE.md](docs/FUTURE.md) left open are now [CT-DEC-11](docs/DECISIONS.md#ct-dec-11-rooms-after-the-lot) (Proposed).
- **Fathom Hall** (Club, permit 360, house PA, four pillars). **Loam Shell** (permit 700, 400 seats, holds of 1 to 3 nights, curfew). **Split Acre** (permit 6,000, sponsor, broadcast, a second stage capped at 500). The Lot stays bookable. Layouts are stored per room. Schema stays 2.
- **Sandbox** starts with $1,000,000 and no cash gate. **Wet lot** starts on the suggested layout with $2,600 and rain forced.
- Name checks are in [WORLD.md](docs/WORLD.md). Cinder Meridian is a real act and was not used. Relay Hall and Marrow Shell were too close to a real hall and a real band.
- The Lot balance baseline was regenerated and is unchanged: cheapest show $1,025, all 11 verdicts pass. 36 engine tests. Not in this pass: a ticketing platform, a hillside model, cancelling a held night, new-tier simulator verdicts, and four venue art looks (the board tints the floor).
- Service worker cache is v10. The strategy is still network-first, so an online refresh picks this up; a hard refresh covers a stuck worker.

## 2026-10-01: Feature plan

- Added `docs/FUTURE.md`. It orders the work after the Lot: four gates, then the Club (two decisions first), then the Amphitheater, then the Festival Grounds, with each later system assigned to the first tier that needs it. Sandbox and one scenario wait until the Club plays. The painted prop sprites stay a stand-in until a render contract and the style anchor replace them.
- `ROADMAP.md` now marks Phases 0 to 4 shipped and points the next phase at that plan. `ART_DIRECTION.md` records the stand-in sprites so they are not mistaken for art Phase 2.
- No rules, numbers, or saves changed.

## 2026-10-02: Incident timing and the reference documents

- Audit of `ddbc50e` (engine tests, simulator, smoke rail and a scripted playthrough at 1440 × 900 and 390 × 844; the live domain was not reachable from the audit sandbox, so the same commit was served locally). Findings are now rows in [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md).
- **Fixed: incidents ignored their own timing.** `rollShow` placed every incident at a random 20% to 80% of the night, so "PA dropout mid-set" fired at 20:01 with the doors still open. Each incident now has a `window` in `INCIDENTS` ([R-11a](docs/RULES.md#r-11a-incident-timing)): rain 19:12 to 19:36, gate jam 19:12 to 19:48, PA dropout 20:36 to 22:12, curfew 22:31 to 22:48. `ACT_ON_STAGE_AT` moved into `data.mjs`. The client times the incident it actually shows (`incidentAtFor`), and each night of a run rolls its timing from that night's seed, as `incidentFor` already did. The draw order is unchanged and timing affects no number, so the balance baseline is unchanged. One new engine test (39).
- **Added the reference documents** that back the design: generated [`ASSETS.md`](docs/ASSETS.md) (asset manifest, from the new register `sprites/manifest.mjs`), [`CATALOG.md`](docs/CATALOG.md) (phases, actions, refusals, a transition grid played through the engine, rooms, incidents, objects, acts, saved state) and [`STRINGS.md`](docs/STRINGS.md) (copy tables and labels), written by `npm run docs:front-of-house` and checked in CI like the balance baseline; hand-written [`SCREENS.md`](docs/SCREENS.md), [`KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md), [`RELEASE.md`](docs/RELEASE.md) and [`GLOSSARY.md`](docs/GLOSSARY.md). `board.js` exports `SPRITE_FIT` for the manifest. Service worker v21.
- Not changed: balance, incident weights, copy, the Band label. Those are KI-01 to KI-06, waiting on Dave's playtest.

## 2026-10-02: Reference pack review corrections

- Corrected the rollback runbook: check save compatibility before preparing a revert; update the service worker and records before final CI and merge; verify the actual Pages revision afterward.
- Aligned the release checklist with SAVE_FORMAT.md: optional fields use normalization defaults and compatibility tests; only breaking changes require a schema bump and migration.
- Replaced KI-01's claim that a free PA response always wins with a scoped balance question and a paired engine example. At draw 125 with the suggested layout and a $20 door deal, the backup amp produces $828 net versus $821 for waiting, and +19 reputation versus +17. These are controlled inputs, not a universal strategy.
- No additional gameplay, balance or save changes. Verification and deployment evidence will be recorded on the PR; human playtest and device acceptance remain outstanding.

## 2026-10-03: Research and upgrade dynamics proposal

- Added [RESEARCH.md](docs/RESEARCH.md): eight development branches within the four career tiers, prerequisites, cash and experience, research timing, rental/ownership boundaries, department interactions, venue infrastructure, modes, interface and acceptance criteria.
- Recorded [CT-DEC-13](docs/DECISIONS.md#ct-dec-13-research-and-upgrade-progression) as Proposed and linked the design from the GDD, future plan, roadmap and README. Corrected the GDD header's claim that every logged decision was accepted.
- Proposed a first Lot experiment with Patch standards, Service training and Admission lanes. No research mechanic, economy, balance, save or renderer changes are implemented in this documentation update.
- Delivery checks and deployment evidence are recorded on the associated pull request. Human acceptance of the design and existing public-launch gates remain open.

## 2026-10-04: FOH-O01a deterministic services prerequisite

- Added an independent, experimental admission/bar engine: finite prepaid/walk-up cohorts, FIFO patience, a travelling worker, stable causal events and replayable checkpoints. This engine-only prerequisite can progress while the renderer develops; the live game and old optional doors experiment are unchanged.
- Hand-calculated fixtures: quiet bar staffing earns $100 versus $80 with the worker absent; surge transfer/return admits 10 versus 6 and earns $240 versus $150; busy-bar transfer loses eight sales ($40). Numbers are test-fixture choices, not a silent production retune.
- Ten targeted tests cover counts/cash conservation, refunds, closing, no dual duty, immutable inputs, transfer refusal/return, frame-batching independence, reload during travel/backlog and malformed checkpoints. Full repository/build/simulation and required delivery checks are recorded with the phase PR.
- FOH-O01 remains incomplete: controls, authoritative game clock, career save/settlement adapter, forecasts and representative crowd are FOH-O01b. Human playtesting and device proof remain separate.

## 2026-10-04: FOH-O01b live Lot integration

- Connected an explicit Promote opt-in to a saved, engine-owned minute clock, admission/bar queues, temporary staffing, prospective incident effects and one-time career settlement. Added paused start, Play/Pause, speed, +5 min and event/closing controls, with Services/Controls/Problem phone tabs.
- Tests cover response timing, transfer/reload, derived-spec validation, cash reconciliation, signed-save recovery and speed-independent engine stepping. Paired actual Lot fixtures favor different policies: seed 1 stays at the bar ($831 vs $819); seed 3 benefits from temporary admission ($230 vs −$186), while losing bar service. Legacy balance remains separately unchanged.
- Chromium and WebKit desktop/phone journeys exercise the real controls through signing and reload. Their first run exposed phone queue-panel overflow and live settlement Revenue scrolling; compact service rows and a separate Deal tab fix those issues. Final checks and deployment proof follow the PR.
- The live board now respects integer admitted counts. Distinct queue movement and 3D integration remain FOH-O01c; physical-device/human readability and balance acceptance remain unverified.

- Final pre-integration validation: 246 repository tests, build, unchanged legacy simulation, 28 legacy browser checks and four live Chromium/WebKit desktop/phone journeys pass. Warmed offline reload preserves a travelling worker and cash. The game action client also reaches live minute 5 using its coordinate input payload. The Promote option now opens a settings window so short desktop and phone layouts fit. Combined 3D preview validation follows the merge reconciliation.

- Linux CI exposed 5px vertical overflow in the phone Costs tab, despite all four macOS live journeys passing. Mobile ledger cell padding now leaves space for the different font metrics without reducing text size or changing the no-scroll assertion. The failed run is retained on PR62; final CI must pass.

## 2026-10-04: FOH-O01c service crowd projection

- Added one presentation model for admission, bar and floor zones in both renderers. Bar waiting remains a subset of admitted attendance; guest samples are capped at 180 (outside markers at 40) while numeric HUD totals remain exact. A separately colored worker follows the saved transfer interval on a bounded route around placed equipment. Missing visual routes leave service rules unchanged and expose a diagnostic.
- Camera/render quality never enters service calculations. Paused/reduced-motion frames use the logical minute; reload reconstructs the same zone and worker positions. The classic view uses the same positions as the instanced 3D actors.
- Three model tests and four classic/3D desktop/phone browser journeys cover conservation, sample bounds, routes, camera state and transfer/reload. Screenshots show a surge with both admission and bar queues. Full CI, deployed behavior and physical readability remain distinct gates.
- Shortened the guest-sample hint and stabilized worker status height after a fast-play browser run exposed shifting control positions. Unchanged legacy careers remain the separate regression baseline.

- Final local checks: 251 repository tests and build pass; all four Chromium/WebKit live journeys pass with manual Pause at 1× and automatic incident stopping at 12× tested separately. The supplied action client reaches a surge with exact outside/bar/floor totals and the worker at admission; its screenshot and text diagnostics were inspected. A dedicated 3D pause probe confirms stable button bounds and a successful real click.

- PR62 delivery verified: merge `3698c0a`, full CI run37197151483 passed, Pages build1259285752 built and eight runtime files match. Four production Chromium/WebKit desktop/phone journeys and two production 3D journeys pass. The first production WebKit-phone run hit the old 12× manual-Pause timing assumption; the separated manual 1× / automatic 12× assertions pass and preserve both behaviors.
- PR66 implements zone samples and worker travel. FB-03 still requires animated representative guest transitions and visible admission-abandonment departures; these remain explicit FOH-O01d work. Neither this projection nor static queue groups close the whole live-operations phase.


## 2026-10-04: FOH-O01d recorded guest transitions

- Reconstruct cosmetic FIFO guest identities from service events and animate representative samples through the actual gate, bar and free floor cells. Admission abandonment produces bounded grey departures; bar abandonment returns guests to the floor. No transactions, checkpoint fields or service formulas change.
- Both renderers consume one projection. Paused/reduced-motion frames show the committed outcome, and reload reconstructs it. Missing visual routes retain endpoint samples with a diagnostic. Normal end-of-show departure remains FOH-O02.
- Pure checks cover conservation, same-minute arrival/admission/sale, batched clocks, reload, obstacle paths and the 6,000-guest bound. Four real-client renderer/viewport journeys and controlled visible-motion checks are the browser acceptance rail; delivery evidence follows the PR.

- Local evidence: 255 repository tests and build pass; four renderer/viewport client journeys and two controlled motion journeys pass. The initial isolated harness omitted canvas resize, causing a frame-comparison failure; explicit resize fixes the harness and both rendered motion/frozen-frame assertions now pass. Desktop motion and phone queue captures were inspected.


## 2026-10-04: FOH-O02a access and normal departure core

- Added a pure largest-connected-floor model with explicit usable/blocked gate and exit routes. It respects rotated equipment footprints and leaves the existing capacity formula unchanged. The normal departure checkpoint conserves admitted guests, drains a bounded per-exit rate and reconstructs events after reload; it has no money fields.
- Six targeted tests cover quiet/surge/zero demand, blocked exits, partial throughput, batching, reload and malformed checkpoints. This core is not yet called by the client. FOH-O02b must add pre-doors explanation/refusal, preserve older checkpoints, connect the saved clock and exit animation, and gate settlement before FB-11 is complete.
- PR66 delivered at fc93b98 after full CI37198084252; Pages built at 11:31:17Z, eleven runtime files match and eight production control/queue journeys pass. PR68's event-derived movement passes 255 tests, six motion/zone journeys, six full control/settlement journeys, action-client input and warmed offline reload locally. Its separate CI/merge/deployed gates remain pending.

- Core validation: 261 repository tests, build, manifest verification and legacy simulation pass; generated balance/docs remain unchanged. Initial repository checks caught the missing admin entries and test description; regeneration plus a source description resolved both, and the final full suite passes.


## 2026-10-04: FOH-O02b playable normal departure

- New client-opened live Lot shows check connected admission, bars and exits before charging. A versioned additive flow marker preserves older live checkpoints. Service closes at minute 240; the existing controls then drain the admitted population through connected exits before settlement. Current inside counts stay distinct from cumulative signed attendance and receipts.
- Presentation placement stays on the main connected audience floor. Recorded departure events route representative guests through their actual exits; pause/reduced motion and reload use committed outcomes. Staffing controls and incident-location controls hide after service closes, fixing a phone overflow caught by the new browser sequence.
- Local evidence: 265 repository tests, build, four Chromium/WebKit control/settlement journeys and eight zone/motion journeys pass. Normal-departure screenshots were inspected in 3D and on the phone. Full 3D/offline/action-client checks and delivery are tracked separately.
- PR68 delivered at 1059e22 after CI37198897404; Pages built, twelve files match, and eight production control/zone journeys pass. PR70 core delivered at 6976dec after CI37199319876; thirteen live files match and the hosted departure module verifies three exits and conserved 75/75 backlog at minute 5. FOH-O01 is engineering-delivered; final human/device acceptance remains a release gate.

- Final local evidence: two full 3D departure journeys, warmed offline reload at departure minute 2, and the supplied action client also pass; screenshots inspected. The first offline attempt received connection refused from the stopped preview server; a new verified listener and rerun pass. Preserved the concurrent PR67 performance record when refreshing the scoped project projection.

- CI37200726884 failed in the legacy wind-down signing test: the natural clock reached the incident before the unconditional Skip click. The test now accepts either route to that same incident while retaining signing assertions; all 28 legacy checks pass locally. Expanded departure controls coverage also passes in four Chromium/WebKit and two full 3D journeys, exercising actual 1× Play/Pause and resumed 12× completion. Required CI on the corrected head remains pending.

## 2026-10-04: FOH-O02c1 finite concessions core

- Added engine-side FIFO identity reconstruction, discretionary budgets shared with bar purchases, one-way bar-abandonment alternatives, price acceptance, finite vendor stock, staffing throughput, access refusal, queue expiry and closing. Standard/premium contracts separate gross sales, promoter share and vendor inventory/wage profit. No career or UI integration is enabled by this core.
- Seven targeted tests pass: every-minute conservation, exact source identity, quiet/surge policy differences, stockout/access/patience/closing, checkpoint/batching/transfer replay, unadmitted guests, malformed input and the6000-guest bound. Full repository and delivery verification follow.

- All 272 repository tests and build pass; generated game documentation remains unchanged. Quiet24-guest and surge960-guest fixtures favor different house-income choices. These core fixtures do not constitute playable or final balance acceptance.

## 2026-10-04: FOH-O02c2 playable food vendor

- Connected one visible Lot stall, pre-doors standard/premium settings and locked saved contracts to shared finite spending, food requests/queue/stock, renderer projection and separate vendor/house ledgers. Only house income reaches career settlement; artist cost basis and pay remain unchanged for both deals. Food receipts open in a dedicated window from Services and settlement, with a return to settlement.
- Four integration tests pass, including connected-access refusal before payment, save recovery, repeated-signing protection and every-minute four-zone conservation through normal departure. All 276 repository tests and build pass. A quiet test fixture served requests immediately; the surge/temporary-admission fixture supplies a real queue. Browser tests caught phone Services height and an ellipsized Revenue tab; a redundant hint was removed and tab padding reduced while retaining 44px touch height. Both-renderer browser and delivery verification follow.

- Final local evidence: all 276 tests and build, six complete browser journeys and all 28 legacy checks pass. Screenshots of the 3D stall/queues and WebKit phone vendor receipt were inspected. Warmed offline reload preserves minute 15 with three food requests waiting, 70 stock, $80 vendor gross and $20 house income. A short-desktop Promote overflow was fixed with compact action padding; desktop tool tiles widened to retain legible WebKit labels. The supplied action client places the stall and reaches live minute 5; its native-select sequence leaves food Off, so enabled contract acceptance is proved by the separate six browser journeys, not that action-client run.

## 2026-10-04: FOH-O02d1 sanitation replay

- Added finite delayed restroom visits after bar/food resolution, portable/trailer access and utilities, two-minute stall visits, twelve-use condition, three-minute cleaning by one exclusive worker, eight-minute queue patience and complete closing resolution. Replay derives queues, visits and ongoing cleaning without guest duplication, refunds, show departures or financial side effects.
- Seven targeted tests pass, including the6000-guest bound. Client facilities, servicing costs, measurable satisfaction and one negotiated artist preference remain the next slice.
- PR71 is delivered: CI37201292853 passed; merge719e0f5, built Pages, fourteen matching live files and six production browser journeys. PR72 core is delivered: CI37201342806 passed; merge a04b4a1, built Pages, fifteen matching files and hosted quiet/surge income pairs. PR75 playable food is pushed and in required CI.

- Sanitation core final local validation: all 283 repository tests and build pass. Generated game documentation remains unchanged; the admin index includes the new module/tests. No playable sanitation or artist-preference acceptance is claimed by this core.

- PR75 food integration delivered: full CI37202280052 passed; merged ffcd59f, Pages built12:41:40Z and eighteen deployed files match. Six production vendor journeys and warmed offline queue/stock/cash reload pass. Actual Lot policy fixtures also confirm useful choices: seed1/bar staffing favors standard house income $102 vs $51; seed3/temporary admission favors premium $81 vs $76. The native-select arrow sequence also remains Off in a minimal page without game code, confirming the action-harness limitation separately from game acceptance.

## 2026-10-04: FOH-O02d2 sanitation contract

- Optional live Lot sanitation contract locks trailer rental ($240), cleaner ($80), utilities ($60) and accepted/declined quiet changing-area terms before charging. Connected portables remain independent of research and utilities. Trailer occupies3×2 and consumes1,500W; source-owned 3D geometry and labeled classic fallback cover valid imports.
- Costs enter the existing promoter production and door artist basis. Amenities use completed visit demand; accepted fulfilled Sodium Arcade preference adds up to two relationship points without artist pay or cash changes. Damaged geometry cannot earn fulfillment; a valid locked quote remains intact. Older absent fields retain legacy results.
- Five integration tests cover refusal before payment, locking/recovery, actual visit satisfaction, both deals, one-time signing, food ordering and cleaning reload. All288 repository tests and build pass. Required CI/hosted proof pending; player controls, guest projection and production journeys remain FOH-O02d3.

- PR #77 first CI run caught a missing trailer cost entry in the documentation generator. Added the explicit rental/optional-services entry and regenerated the catalog; retained the failed run as evidence. Four local Chromium classic/3D desktop/phone import probes render the trailer without page errors; inspected screenshots show the footprint and both source-owned appearances.

## 2026-10-04: FOH-O02d3 playable sanitation

- Lot Build adds the trailer on T; 0 retains Fit. Promote Facilities pages expose food, sanitation/cleaner/utilities and explicit optional artist preference. Live/settlement receipts show actual visits, dirty stalls, exclusive cleaning progress and separate portable/package costs. Short desktop settlement uses existing tabs, retaining the full-width document when height permits.
- Shared renderer projection adds purple waiting/in-use sanitation samples with stable source identities, food-first requests, free-floor routes and one normal departure per guest. Six contract/projection tests pass, including every-minute five-zone conservation and reload/midpoint movement.
- Seven actual-player browser journeys pass across Chromium classic/3D desktop/phone, WebKit classic desktop/phone and a short dark desktop. Placement, enabled terms, quote, preference, visits, closure and signed costs are exercised. Initial tab selector and phone/short-desktop settlement overflow failures were corrected and retained as evidence. The supplied action client places/enables the trailer package and reaches live minute5. Warmed offline reload at minute27 preserves an in-progress cleaning ending at30; an offline step completes it with cash/projection conserved. CI, deployment and live journeys remain pending.

- Final local controls verification: all289 npm tests/build,28 legacy checks, six food regression journeys and seven sanitation journeys pass. Sanitation journeys exercise T and keyboard page switching, light/dark, phone and short desktop. Compact tool labels preserve the original HUD footprint and44px minimum targets. A Skip test now accepts a naturally reached incident atomically while retaining response/signing assertions; the observed timing failure is retained. The final action client repeats the enabled trailer/preference through minute5.

## 2026-10-04: FOH-R01a research authority

- Implemented the accepted three-project pilot as a pure prerequisite: Patch standards, Service training and Admission lanes, one slot, cumulative unspent department experience, eligible distinct nights, explicit pause/resume and partial cancellation refunds. Versioned commands replay project status and separate development ledger; no career spending is applied on load. Sandbox has all knowledge; career/scenario start empty.
- Seven targeted tests pass: project eligibility/affordability, one slot, eligible-night progress and all-night deduplication, pause/resume/cancel, no cash-creation loops, untrusted-field replay, modes, malformed imports and bounded2,048-command history. This module has no career/UI integration or deployed research benefit yet; that remains FOH-R01b.

- Sanitation integration at f5408fc preserves the merged floor cache: Chromium/WebKit cached/direct pixel and invalidation checks plus all seven player journeys pass. Actual Lot seed3 produces48/61/85 completed visits for unserviced portables/serviced portables/full trailer package; net114/34/−266 demonstrates the explicit cost tradeoff. Research core full-suite evidence follows below.

- Research core final local validation: all296 npm tests, build and generated documentation pass. No gameplay effect or historical career spending was introduced by this prerequisite.

### 2026-10-04 research career adapter

FOH-R01b1 now connects the pilot to career cash, signed-night department experience and versioned booking prefixes. Seven integration checks cover actual outcomes, frozen held nights, separate development cash, paid Patch response, finite live capacity, legacy recovery and full-history signing. All303 npm tests and build pass. Development costs remain outside show/artist costs; old careers are unchanged until opt-in. Player research controls, required delivery and production proof remain open.

### 2026-10-04 sanitation delivery correction

PR79 CI run37204614730 passed the original28 checks, four live-service journeys, eight crowd/movement journeys and six food journeys, then caught a 13px vertical overflow in the phone settlement Costs page. Compact settlement now flattens inactive column wrappers on phones as well as short desktops, removing empty grid tracks without hiding content or reducing controls. The facilities smoke now visits every settlement tab before signing. Integrated delivered resolution PR78 (36bbbf3) and reserved cache v40; source models and resolution behavior are both preserved. Required CI and production sanitation acceptance remain pending.

### 2026-10-04 playable development

The menu and completed-show surface open Development: Patch, Service, Admission and Ledger pages. Controls expose eligibility, progress, start cost, exact cancel refund and booked versus learned knowledge; in-flight bookings are read-only. The paid backup response states its95% researched outcome. Seven local browser journeys cover actual opt-in/start/pause/resume/cancel, live-night learning, next booking and cash/reload on desktop, phone, short dark desktop, Chromium/WebKit and both renderers. Offline reload preserves progress/cash, and offline pause/resume/cancel refunds120 exactly once.

All303 tests and build pass. PR83 CI caught missing generated action notes/payloads, corrected in1a9f074; generated reference now passes. Controlled Sandbox pairs retain staffing tradeoffs: quiet seed1 gains nothing; surge seed3 with the worker at bar improves admissions85→102 and service84→102, net114→562 before career development expenditure. With the worker at the gate, admission remains115 and bar sales23→22, net201→195. No blanket profit guarantee or hardware/human acceptance is claimed. Required CI, hosted research journeys and phase closeout remain pending.

- Development closeout checks:28 existing viewport/player checks also pass, including ultrawide and all phone controls. The supplied coordinate action client successfully enables free Sandbox knowledge and opens all development pages; its separate first-show attempt stopped at departure, so that artifact is not claimed as career proof. The seven selector-driven actual player journeys establish career spending and progression. Phone development and action-client canvas screenshots were inspected.

### 2026-10-04 ownership authority

FOH-E01a implements one small-PA asset family as a pure prerequisite. Six targeted tests pass: affordability/one-unit limit, transaction idempotency, sale/rebuy identity and money conservation, strict replay/import, malformed commands and bounded capital history. Buy1200/sale600 and a proposed later20/night operating charge are explicit game values. No ownership is inferred from layouts, no rental is yet waived and no general career cash ledger or equipment controls are claimed.

- Ownership core: all309 repository tests, build and generated documentation pass. Required CI and hosted core proof remain pending.

- Sanitation full CI37205244572 passed at81a0cc7 on2026-10-04 13:38:27Z. Concurrent merged performance evidence bc5ed37 required documentation reconciliation before delivery; both evidence histories are preserved. Runtime files are unchanged by this merge. Current-head CI and production acceptance remain pending.

- PR85 now combines playable sanitation, development and the pure ownership prerequisite with delivered performance evidence bc5ed37. Additional dark phone touchscreen-tap checks pass on Chromium3D and WebKit classic, retaining44px targets and exact120 refunds. Current-head CI and production acceptance remain pending.

### 2026-10-04 career cash journal authority

FOH-E01a2 supplies the bounded cash journal needed before equipment enters the career. Recent128 rows retain identity and references; earlier movements remain exact category totals. Six targeted tests pass, including mixed capital/research/show reconciliation, more than four compactions, retained/archived retries, corrupted sources and safe-integer arithmetic. Loading pays nothing and no career cash path is connected yet. This is not a claim that ownership is playable.

- Cash journal prerequisite: all315 repository tests, build and generated documentation pass. It remains isolated from career cash until the next adapter slice.

- PR87 original CI37206825027 passed; a concurrent career delivery prevented a clean merge. Reconciled193c54c, retaining both briefs, current gameplay records and measured-source attribution. All315 tests/build/docs/simulation and actual display transitions pass locally; corrected-head CI remains required.

- Full native batching comparison at clean5f47c4a: six valid windows,55.91–59.84Hz, two intervals over50ms, exact baseline/candidate game states and unchanged quality. Moving render calls fall from3918–4843 to2211–2381 per warm-up/measurement span. Shared-host timing does not prove sustained60fps. Full legacy/live/crowd/food rails pass; reconciled current career source without relabeling frozen measurements.

- Reconciled cf74906/193c54c with both feature briefs and current career records intact. All315 tests/build/docs/simulation, batching lifecycle, actual attached-display moves and complete3D client parity pass on the integrated source. Cache version44; required CI and hosted delivery remain pending.

### 2026-10-04 owned PA and career cash adapter

FOH-E01b1 adds explicit enablement, purchase/sale, Build assignment and frozen per-night deployment. The small PA replaces its200 rental with20 operating cost only when assigned; capital1200/resale600 never enter artist deductions. The optional journal reconciles every cash path, including research refunds, paid incidents and separate held-night payout/opening. Nine adapter tests and all324 repository tests pass, alongside build and generated reference. Version43 precaches both new engine dependencies. The first targeted run exposed incorrect medium/house-PA fixtures, then a zero-versus-negative-zero assertion; both were corrected without changing production rules. Controls, browser/offline proof, required CI and production delivery remain open.

### 2026-10-04 sanitation and development hosted acceptance

PR85 passed full CI37206555693 and merged1cf9d7e at13:59:03Z; Pages built13:59:27Z. All21 checked hosted runtime files match that merge. Seven sanitation and seven development player journeys pass on production across Chromium/WebKit, desktop/phone, classic/3D and short dark desktop. Hosted core execution verifies sanitation conservation/cleaning, Patch purchase/completion and ownership buy/retry/sale deltas. Warmed offline sanitation reload preserves the minute27 cleaning and completes it at30; offline development reload/pause/resume/cancel preserves progress and refunds120 once. Parent PR76/77/79/80/83/84 are all merged. These operation and research slices are delivered; physical/human acceptance stays separate.

### 2026-10-04 equipment control verification

Initial seven player journeys and offline buy-state reload/sale600 pass. The new receipt bridge caught that post-show capital could alter displayed historical cash; new history rows now freeze cashAfter and import preserves it. Existing rows retain their prior fallback. Short844x390 and320x256 windows initially clipped the Equipment pages; a contained content pager addresses this without ordinary-content scrolling. Final all-part layout checks, browser rerun and delivery remain in progress. The adapter catalog omitted its newly tracked test; corrected in3bf6fd1 after local post-commit catalog verification exposed it.

- Equipment controls final local evidence: all324 repository tests/build/generated reference,28 legacy player checks and seven equipment journeys pass. Capital buttons keep separate stable positions so double-clicks cannot buy then accidentally sell; actual double-click tests conserve cash. Both-theme window checks include every content part at1440x900,375x812,844x390,320x256 and3840x1080;38 initial page/part checks plus the permanent two-theme regression pass. Screenshots of phone history, short landscape and320x256 purchase/sale controls inspected. Warmed offline ownership/journal reload and sale600 preserve exact cash; supplied action client confirms the1200 Sandbox purchase and all pages. Its installed Playwright lacked its expected browser, so the unchanged supplied runner was resolved to the repository's existing Playwright instead. The canvas-only shot is not claimed as a HUD screenshot; full-page browser captures establish the dialog appearance.

- Controlled equipment policy pairs at seeds1/3/6 retain attendance: operation reduces200 rental to20, with door net gains166/124/180 and guarantee gains180. Purchase1200 and resale600 remain separate capital. PR86 passed full CI37206776118 and merged193c54c; Pages built and hosted journal source/replay pass600 movements with128 retained/472 archived, exact4400 balance from5000 opening. Equipment adapter/controls CI and production proof remain open.

### 2026-10-04 Club ticketing authority

FOH-V02a begins the remaining venue mechanics with strict optional Direct/Platform terms, a bounded presale split and a collection receipt. Platform increases the presale share20 points (uplift capped90%) and retains4% of presale gross, rounded once; it neither creates guests nor alters ticket price. Five targeted tests and all329 repository tests/build/generated reference pass, including malformed/unsafe inputs and exact integer rounding. The100-person/$20 hand fixture gives quiet direct/platform cash2000/1952, versus1400/1552 when half of later walk-ups are lost. This is isolated ticket collection, not career show profit or a delivered UI. The Club-only adapter, frozen save terms, artist-basis exclusion, journal reconciliation and player controls are next.

### 2026-10-04 Club ticketing career adapter

FOH-V02a2 connects Club-only promotion selection to frozen show terms, presale protection and collection receipts. The fee is withheld once on signing, outside production deductions and opening cash. Five integration checks pass legacy/Direct parity in all six phases, both deals, useful quiet/loss outcomes, one-time payout and journal reconciliation, locked imports and recovery/room isolation. All334 repository tests, build and generated reference pass; cache v45 includes the new engine dependency. This adapter does not yet expose a player ticketing control; UI, browser/offline and delivery evidence remain open.

- Equipment adapter PR89 passed CI37207764232 and merged116a743; Pages built14:19:17Z. Hosted engine/ownership/journal/worker files match the merge. Isolated hosted engine actions prove buy/retry/assignment/sign/sale/reload: operation20, rental0, net509,600 resale and999909 cash equal to the journal. This is hosted engine evidence; Equipment UI acceptance still awaits PR90.

### 2026-10-04 playable Club ticketing locally verified

FOH-V02a3 adds Club Plan/Forecast/Receipt controls, an honest public draw-range quote and a separate ticket collection deduction on settlement. Terms remain fixed after doors; next show defaults to Direct. Shared compact-window paging preserves Equipment behavior. All335 repository tests, build and generated docs pass; six Chromium/WebKit desktop/phone player journeys cover both deals, reload, locked terms, signing, signed receipt and next show. Both themes and every ticketing content part fit five viewport sizes through320x256 and3840x1080. Seven Equipment journeys and28 legacy checks pass. Warmed offline choice, receipt, one-time signing and journal agree (fee147, cash1001615).

The final browser rerun explicitly verifies that a 3D request falls back to classic in Club. The first attempt hit local Python preview image connection resets; the same checks pass against the repository test server without suppressing request failures. Required CI and hosted UI acceptance remain open. Held-night cancellation is the next venue slice.

- Supplied action runner executes a fresh Sandbox Club booking, Platform choice and public forecast (108–228 presales, fee121–255, unchanged1000000 cash) without console errors on the repository server. Canvas-only capture under its virtual clock was blank/headed floor-only, so it is not used as visual UI proof. A headed rerun used installed Chrome because the matching headed Playwright binary is absent; no dependency was installed. Actual full-page Chromium/WebKit dialog captures were inspected, including the375px signed receipt, and show all controls/readouts correctly. The private Next Steps Board matches this source; other projects, global metadata and surrounding HTML were preserved.

### 2026-10-04 Equipment hosted acceptance

PR90 passed CI37208474473 and merged4600649 at14:34:34Z; Pages built14:34:57Z. All22 checked deployed runtime files match. Seven hosted Chromium/WebKit classic/3D desktop/phone journeys pass actual purchase, assignment, live settlement, sale, reload and cash journal; both-theme compact/ultrawide checks remain in that rail. Hosted offline ownership reload and sale600 preserve exact999400 cash. The first byte check received503; retry passed all files without suppressing errors. Equipment is delivered. PR91 ticketing authority also passed CI and merged8e76f4f; ticketing UI remains in delivery.

### 2026-10-04 held-night cancellation implementation

FOH-V02b adds optional source terms, exact cancellation quote, frozen per-run booking/show terms, explicit signing choice and separate journal category. Eleven targeted tests and all346 repository tests/build/docs pass. Completed-night history/net and earned reputation remain intact; unplayed nights never open or earn progress. Insufficient continuation is refused before mutation; explicit cancellation can retain honest debt. Legacy unmarked runs and seven-category journals still load and play.

Book quotes terms before choice; Menu and settlement expose Terms/Continue/Cancel/Receipt with exact cash outcomes. Six initial Chromium/WebKit journeys pass both deals, continuation then cancellation, phone/desktop/short dark layouts, all parts at five sizes and both themes. Smallest-window copy initially exceeded available height by8px; splitting the terms into short paragraphs fixed it. The phone door fixture initially tried the guarantee-only act's tab; the test now chooses the offered act that accepts a door deal. Seven Equipment regression journeys pass the added journal category and shared paging. Offline booking/reload/show/cancel/reload passes with6000 fee for two unplayed nights and1021246 cash reconciled to the journal. Final full-hold/debt browser branches, legacy/ticketing regression and release checks follow. Seating/stage accounting and distinct room scenes remain open.

- Held-run final evidence:347 tests/build/generated docs, six complete browser journeys plus alternate full-hold and controlled-debt signing branches pass. Every visible dialog part and Book panel fits; cancellation is also recorded in signed Show history. Seven Equipment, six ticketing and28 legacy regressions pass. Seed3 now fixes the test's fresh career before the Sandbox UI is selected: random offers could otherwise contain only guarantee acts, making a requested door fixture unavailable. The actual offered door act is chosen on its tab. Unpaid room/night changes clear obsolete run quotes. The text probe correctly reports zero completed nights before doors. Supplied action runner's fresh booking/page tour passes without console errors; canvas and full-page dialog screenshots were inspected. Board parity and preservation verified. CI, Pages and hosted cancellation acceptance remain pending.

- PR93 ticketing adapter passed CI37208947770, mergedbc929d7 at14:43:22Z and Pages built14:43:44Z. Three hosted runtime files match. Hosted browser-engine both-deal signing/retry/reload verifies fee147 and exact journal cash1001458 door /1001615 guarantee. This is engine evidence; PR94 player controls remain in delivery.

### 2026-10-04 Club ticketing hosted acceptance

PR94 passed CI37209643148 and merged368edba at14:54:07Z; Pages built14:54:31Z. All23 checked hosted runtime files match. Six hosted Chromium/WebKit both-deal player journeys pass choice/public forecast/frozen terms/signing/signed reopen/reload/next defaults; both-theme five-size checks remain in the rail. Hosted offline choice, show, signing and reload preserve fee147 and1001615 cash equal to the journal. The phone receipt was inspected. A probe started before Pages finished saw the prior assets; the source and player checks were repeated after the built deployment and passed. Ticketing is delivered; held-run PR95 remains in delivery.

### 2026-10-04 independent seat sales implementation

FOH-V02b3–b5 add strict source policy, independent seat/lawn price response and presale/walkup caps, exact gross and separate value scores weighted by actual attendance. Doors freeze both prices; held nights, artist basis, one-time payout and journal remain exact. Imported derived counts are ignored; invalid source prices are rejected with cash-preserving feedback. The night-accounting review found that playback varied draw by night while settlement reused night1; marked runs now evaluate the same per-night seed in both. Legacy unmarked saves remain numerically unchanged.

Twelve new core/adapter tests and all359 repository tests/build/docs pass. The first both-deal test used random-offer seeds whose acts both refuse door deals; eligible seeds2/3/5 correct that fixture without changing offers. Seats/Lawn/Rules pages expose public range forecasts and actual locked receipts, and the main forecast/chart use the same model. Initial six Chromium/WebKit journeys and offline signing/cancellation/journal proof pass (gross50000,400 seats/300 lawn, cancellation6000 and1025215 cash in the offline fixture). Short320x256 terms initially exceeded the content atom height by8px; shorter paragraphs fix it. An added Book disclosure pushed a disabled offer below a700px WebKit window; combining the disclosure with its ask fixes the held-run regression. Supplied action runner and actual full-page phone/desktop dialog screenshots inspected. Final both-price browser rerun and delivery remain in progress; slope geometry, separate stage accounts and room scenes are still open.

- Final seating local evidence: both price sliders independently change only their zone forecast across all six Chromium/WebKit player journeys; frozen receipts, both deals, held cancellation and reload pass. Both-theme/five-size window checks and actual phone/desktop screenshots pass. The held-run regression passes six journeys plus full-hold/debt branches, and all28 legacy checks pass. All359 tests/build/generated docs pass. Supplied action runner confirms public zone counts/gross with unchanged cash; its canvas capture is not used as HUD proof. Offline zone receipt/cancellation/journal parity passes. Required CI and hosted seating acceptance remain open.

### 2026-10-04 held-night cancellation hosted acceptance

PR95 passed CI37210505399 and merged633f60a at15:01:20Z; Pages built15:02:12Z. All24 checked deployed runtime files match. Six hosted Chromium/WebKit player journeys plus alternate full-hold and controlled-debt branches pass, including both themes/five-size compact paging, signed history and reload. Hosted offline cancellation records two unplayed nights,4000 fee and1018940 cash exactly equal to the journal. This is a fresh offline fixture with its own booked ask, not a comparison to the earlier local6000-fee fixture. Cancellation is delivered; seating PR97 and stage accounting remain separate work.

## 2026-10-04: Seating Linux layout correction

- PR97 CI37211585196 caught a three-pixel Amphitheater Promote overflow at1024x700 despite the passing Mac browser rail. Shortened the repeated zone explanation; the Seats and lawn window retains the complete demand/value rules.
- All28 legacy browser checks, six Chromium/WebKit seating journeys and build/generated docs pass again. Fresh Linux CI is pending. Source, hosted acceptance and physical/human evidence remain separate.

## 2026-10-04: Festival stage accounting authority

- Added a version1 pure model for one site admission, bounded stage audience allocation, distinct PA/lights/crew budgets and one shared site cost pool. Stage artist payouts, sponsorship, broadcast, opening cash and signing reconcile exactly. An exact integer ratio prevents a floating-point half-dollar payout error caught by the hand-calculated fixture.
- Eleven new tests cover both main deals, sponsorship, admission/presale/capacity conservation, zero/free shows, production, odd/large allocations and strict input recovery. All370 repository tests and build/generated docs pass.
- This is a core implementation only; no existing game math or saved career is switched yet. Career integration, player receipts, required CI and hosted proof remain separate.

## 2026-10-04: Festival career cash and save integration

- Connected optional version1 stage terms to Festival opening, preview, settlement, signing and source replay. Both production budgets enter opening cash; incident response remains an immediate payment and is not deducted again at signing. Owned-PA operation substitutes for rental, and invalid provisional hardware keeps an explicit before-doors refusal.
- Frozen ticket price/ad spend and both booked act terms reproduce signed receipts. Single-site admissions, total artist history and each act's relationship reconcile once. Public ranges use published draw corners. Distinct acts and side-door eligibility are enforced; unmarked careers keep their earlier math.
- All379 repository tests, build/generated docs and28 legacy browser checks pass. Chromium/WebKit browser-engine runs reconcile both legal main deals with paid incidents and signed reload; Chromium also repeats with the shell/module cache warmed, offline. Current headliners offer guarantee/sponsor; the generic door path uses a labeled imported eligible-act fixture. Required CI and hosted proof remain pending. Player booking and receipt controls are the next slice, so this is not complete Festival gameplay.

## 2026-10-04: Seating and Festival core hosted acceptance

- Seating PR97 passed corrected CI37211941185 and merged a11a11d at15:30:29Z. Pages built15:30:54Z;25 deployed runtime files match. Six hosted seating journeys and six held-run journeys plus full-hold/debt branches pass. Hosted warmed-cache offline seating/cancellation records gross50000,400 seated/300 lawn,6000 cancellation and1025340 journal cash. Actual phone receipts inspected. A later review found the Promote headline ticket estimate still used lawn-only pricing; its correction and visible regression assertion are included with Festival controls below, not claimed fixed in PR97.
- Festival core PR98 passed CI37212225285 and merged e37ab28 at15:32:32Z. Pages built15:32:57Z. Hosted core/data bytes match; a browser hand fixture reconciles100 admissions,60/40 stages,5653 artist pay,1825 opening,4447 signing and2622 net. This proves the pure module, not player integration. Adapter PR99 remains pending its own release gates.

## 2026-10-04: Playable Festival bill and receipts

- Added free, persistent side-act selection before booking; new Festival player bookings disclose one site ticket and both stage budgets, then use the conserved accounting policy. Six contained pages expose bill, stage forecasts/receipts, site totals, exact cash movements and rules. Settlement now includes both production budgets and artist payments. The next Festival opening quote includes production and sponsorship.
- Corrected the shared Promote ticket estimate to use seat/lawn gross instead of pricing every guest at the lawn rate. Festival presales use the same published bounds as Stage accounts. Added visible cash-bridge assertions and a seating estimate regression.
- Final six Chromium/WebKit journeys and both-theme/five-size checks pass, including side selection/reload, both legal main deals, signing and journal.28 legacy browser checks,382 repository tests/build and generated docs pass; visible cash-bridge assertions and all six seating regressions pass. Real offline player continuation and signed receipt/journal pass. Supplied action client reaches all six pages with expected cash and no errors; actual full-page and canvas captures inspected. Source/CI/Pages/hosted controls acceptance remains pending.


## 2026-10-04 — Split Acre scene implementation

Six full native Festival renderer windows at cleanbdfd5ea pass independent source/fixture/raw digest, exact fixture replay and timing audits. Apple M4 Metal, Chrome154.0.8037.97, actual5120×1286/DPR1; cadence59.9746–59.9812Hz, 0 intervals over50ms. Three empty/three6000-person two-stage repeats preserve scene quality and180 representatives. Renderer-only; full game, human and low-power acceptance remain separate.

FOH-V02r3 adds a source-owned side-stage annex outside the existing editable yard. The 52 × 24 presentation extent is a provisional camera convention, not physical calibration or added capacity. Desktop, phone and ultrawide geometry, yaw picking, forbidden annex placement, keyboard Side stage camera, all-room switching and context recovery pass. Two new geometry/allocation tests pass. Complete accounting journeys, integrated source verification, performance and delivery remain pending. Classic remains default; final art and physical-device acceptance remain open.

- Integrated delivered seating/stage core plus pending career/control branches for combined acceptance. All390 repository tests, build, generated docs and simulator verdicts pass. Three geometry sizes and eight full legacy/versioned classic/3D show, settlement and reload comparisons pass. The browser rail now also exercises actual seating and Festival booking/receipt controls in desktop/phone 3D. Native measurement, CI and hosted delivery remain pending.

- Full combined local player rail passes all28 legacy checks plus live services, crowd/movement, food, sanitation, research, equipment, ticketing, held runs and eight seating/eight stage-control journeys. The latter include real desktop/phone3D price, bill, sponsor, receipt and reload controls. Club and Shell scene regressions also pass, including four exact two-night legacy comparisons. Native timing uses the clean pushed bdfd5ea source; hosted delivery still requires current-head CI, merge and Pages verification.


## 2026-10-04 — Split Acre site overview

FOH-U01a implements the scoped desktop minimap. Source projection checks cover arbitrary yaw, low/high pitch, Plan/FOH/Stage and zoom, while four classic/3D desktop journeys verify pan targets, placement isolation, keyboard/focus, Fit/phone hiding, resize, real context recovery, reload, HUD gaps and exact complete-show settlement/state parity. Screenshots were inspected. All392 repository tests, build, generated docs and unchanged simulator pass after restoring the board's leading description comment for the admin index. An extended test first zoomed before the asynchronous3D backend had finished reopening; waiting for its ready state corrects that harness sequence. Renderer toggle and the full player regression are being completed; CI, hosted delivery and integrated performance/device acceptance remain pending.

- Overview native diagnostic setup now supports the actual paused Festival client and a visibility-only comparison. Both fixed/moving quick modes pass with unchanged state and verified repaint/reuse counts. Corrected an initial harness assumption about visible arrivals: the early gate pause shows1267 of6000 total attendees, still using180 representative models. These short runs validate the harness only and ran alongside other checks; full isolated measurements remain pending.

## 2026-10-04: Festival adapter hosted acceptance and booking constraints

- PR99 career adapter passed CI37212876178, merged9d0050327e3bd82db0c9081cad26296ad1f5b81b at15:46:33Z; Pages built15:47:02Z. Hosted engine/data/core/SW bytes match. Chromium/WebKit browser-engine guarantee/sponsor receipts, paid incidents, signing/reload and Chromium offline replay pass; player controls remain the separate PR101 release.
- Festival booking conditions implemented: new sponsor tickets fixed at the main usual price; earlier-tier headliners need relationship+20, with unchanged draw/ask scaling. Distinct-side controls and free venue recovery when no side act qualifies. Six new integration tests;388 repository tests/build/docs and unchanged Lot simulator baseline pass. Six Chromium/WebKit journeys plus trusted-headline/no-side cases, five-size/both-theme checks, six seating regressions, offline sponsor signing and supplied action runner pass.28 legacy browser checks pass. CI and hosted policy acceptance remain pending.
- An initial full-suite failure exposed the offer helper's supported missing-venue input. Restored its existing default-room behavior; all388 tests then passed. Actual phone venue-recovery and full-page/action screenshots inspected. Source-owned Festival geometry, advanced site sound, Amphitheater time-of-day and physical/human acceptance remain separate work.

## 2026-10-04: Festival controls hosted acceptance

- PR101 passed CI37213803528 and merged0c9288d994084262866bebc69012944bc9a6f6da at16:02:30Z. Pages built16:02:52Z;26 hosted runtime files match. Six Chromium/WebKit Festival player journeys and six seating regressions pass. Real warmed-cache offline Festival booking/signing/reload records1199 admissions split926/273, net29904 and1029904 cash, matching the journal. Actual hosted phone cash receipt inspected. This includes the seating headline estimate correction; PR103 sponsor/headliner conditions remain in release checks.

## 2026-10-04: Amphitheater sound and slope profile

- New Amphitheater bookings use a version1 room profile: included700-person shell sound, explicit100/250 portable replacement, fixed lawn rise and level rear concourse, true height-aware obstacle rays and shared overlay/settlement geometry. Nine new tests cover source validation, exact rays, rotations, house/rental/owned costs, legacy replay, three-night cash/reputation and recovery.397 repository tests/build/docs and unchanged Lot baseline pass. Final six Chromium/WebKit seating/room journeys cover placement/undo, identical-layout profile import cache, compact pages and profile-only next booking; six held-run/full-hold/debt journeys,28 legacy checks, offline signing/cancellation and supplied action runner pass. CI and hosted profile acceptance remain pending.
- Controlled30-seed Amphitheater starter comparison at usual prices and best responses: old satisfaction37–43,0/30passes; marked profile67–73,30/30passes. Capacity and opening costs unchanged. This is diagnostic evidence, not a full career or balance acceptance; Festival-scale quality and all dimensional room scenes remain open.
- Actual phone Room page and full-page/action captures inspected. House sound is included in existing rent; smaller placed rigs retain their own capacity and charge. The current fallback drawing is still flat, so this is not final Amphitheater art acceptance.

## 2026-10-04: Festival booking rules hosted acceptance

- PR103 booking rules passed CI37214732478, merged8d715b07fb21a9110049194d34d44b022996d87a at16:16:49Z; Pages built16:17:14Z.26 hosted runtime files match. Six Chromium/WebKit Festival journeys plus trusted-headline/same-act/no-side recovery cases pass. Hosted offline sponsorPrice90,5702admissions split5407/295,455533net and1455533cash match the signed receipt/journal. Actual phone receipt inspected.
- Amphitheater profile source remains c538daa; this follow-up updates release evidence only. Its own CI/Pages/hosted acceptance and remaining venue work are still open.

## 2026-10-04 — Overview comparison and combined integration

Twelve full native overview windows at clean ca1f1a7 pass independent source/raw/fixture digests, exact fixture replay and timing audits. Apple M4 Metal, Chrome154.0.8037.97, actual5120×1286/DPR1: visible 59.44–59.98 Hz, hidden 59.51–59.98 Hz, zero intervals over50ms. Each mode has three fixed/three actual pointer-pan repeats with10s warmup/30s measurement. All preserve6000 total attendance,1267 displayed arrivals and180 representatives. Visible moving windows repaint; fixed and hidden windows reuse the image. Sequential descriptive results overlap; no causal improvement, running-Lot KI-14 closure, phone/low-power or human acceptance inferred.

Full player, Festival and 3D navigation/toggle regressions passed before integration. Combined source now includes delivered Festival booking conditions and pending PR104 Shell sound/sightlines, preserving both the newer rules checks and desktop/phone3D journeys. Combined checks, current-head CI and hosted acceptance remain pending. The native report remains tied to its original source.

Combined source verification passes407 repository tests, build, asset validation, generated docs and unchanged simulator. All four overview journeys pass after the rules integration; remaining player/venue checks are running before delivery.

## 2026-10-04 — Camera fit reuse

FOH-P01j retains the most recent unzoomed fit distance while panning or zooming. The key includes venue extent, angle, viewport, HUD safe area and lens; authored eye cameras retain their existing path. Camera fit reuse preserves3852 exact prior-source pose/matrix/projection/picking/overview comparisons across all rooms, three viewports, yaw/pitch/zoom/pan, four presets and lens changes. All16 camera tests pass, including repeated invalidation versus a freshly fitted camera. Five alternating Node CPU repetitions of20000 pans: baseline1870.64–2362.12ms, candidate84.80–119.53ms on Apple M4/Node22.22.1. This is helper CPU evidence only; full native game/HUD timing and delivery remain pending.

Camera fit source passes408 repository tests, build, asset validation, generated documentation and unchanged simulator. Browser and native comparison remain separate gates.

## 2026-10-04: Festival room profile local acceptance

- Added brief FOH-V02b9 before implementation. New Festival player bookings select version1 room terms: included3,000-person Main system, flat site with raised main-stage sightlines and the existing portable replacement/cost rules. Neither capacity nor opening costs increase. Older unmarked saves keep their arithmetic.
- Build exposes current sound capacity and a Sound and views report; Stage accounts includes a Room page through Promote/Show/settlement. Both-browser testing found cramped seven-tab labels and a short-window overflow; two phone rows and removal of the redundant summary in very short windows resolve both while preserving all account pages and44px controls.
-401 repository tests, build/docs and unchanged Lot simulator baseline pass. New tests cover exact Festival obstruction rays, all stage rotations, sound/cost/light limits, three deal receipts and malformed-marker recovery.180 unmarked transitions and complete receipts match the prior8d715b0 implementation. Six Festival and six Amphitheater player journeys, trusted-headline/no-side branches,28 legacy browser checks, five-size/two-theme compact pages, portable placement/undo and paid reload pass.
- Offline player booking/settlement retains Main3000,592clear/8blocked tiles with exact overlay parity; cash1257430 equals the journal after a257430 net show. Supplied action runner passes after binding its import to the repository's installed Playwright; its default dependency pointed at a missing browser binary. Full HUD, canvas and WebKit phone receipt images inspected.
-30 paired starter seeds improve satisfaction14–22 to42–67 and passes0/30 to3/30. This is diagnostic only: spatial delays, facilities, VIP/bus functions, dimensional scenes and full career balance remain. The footprint/height rules are authored game units, not physical calibration. Required CI, merge/Pages and hosted proof are still pending.

## 2026-10-04: Amphitheater room profile delivered

- PR104 passed CI37216547248 and merged33bdc63a261b11180effaa03143e912d6ba239de at16:42:52Z; Pages built16:43:26Z. All27 checked hosted runtime files match. Six hosted Chromium/WebKit seating/Room journeys and six held-run journeys with full-hold/debt branches pass. Hosted offline cancellation preserves700 sound capacity and294clear/6blocked tiles;41560 ticket gross,2750 cancellation and1027440 cash reconcile with the journal and signed receipt. Actual hosted WebKit phone Room image inspected.
- Festival base profile PR106 has its own active CI; spatial delays continue as the next implementation. No dimensional-art, physical-device or whole-career completion is inferred.

## 2026-10-04: Festival profile compact CI correction

- PR106 CI37217349921 found9px of overflow in the320×256 Festival account window on Linux. Shortened the flat-ground and shared-quality explanations without removing either rule.
- Six Chromium/WebKit Festival journeys, edge cases, both themes and all compact sizes pass after correction; build/docs pass. Fresh CI and hosted acceptance remain pending.

## 2026-10-04: Festival delay towers local acceptance

- Festival delay towers implemented with spatial union coverage, two-tower limit, house-system activation, explicit portable/legacy inactivity and exact rental/operator production costs. 405 repository tests,28 targeted tests, build/docs, unchanged Lot simulator, six Chromium/WebKit Festival journeys plus edge cases, six seating journeys and28 legacy browser checks pass. Both themes/five sizes, actual pointer selection, inactive portable/legacy controls and Site/Production receipt totals pass. Warmed-cache offline two-tower signing/reload preserves6000 sound,467 extra tiles,1350 delay cost and1194656 journal cash. Supplied action runner and actual phone/desktop captures inspected. CI and hosted delivery remain pending.
- Radius and overlap hand fixtures, occupied-floor exclusion, capacity caps, rotations, all three deals, exact one-time production charge, paid layout immutability and cached booking recovery pass. Initial Room and Costs compact overflows were resolved with Delay and Site/Production pages; no checks waived.
- Thirty paired starter seeds improve satisfaction42–67/3passes to59–67/29passes;180 zero-tower transitions and complete receipts match the prior engine. This is diagnostic evidence, not whole-career balance acceptance.

- PR108 CI37218847146 caught the Lot manifest generator treating Festival-only towers as Lot assets and generating its generic fallback prop. Restricted the Lot manifest to supported room types; the Festival tower stays an explicit provisional Canvas model. The unchanged Lot manifest passes regeneration/check; fresh CI follows.

## 2026-10-04 — Stack integration with delivered Festival work

Merged gh-pages `f6532a2` (PR106 Festival profile, PR108 delay towers) into the PR87–PR107 camera-fit/overview stack. Six conflicts were resolved by keeping both sides: overview and Festival account styles, both brief sets, both progress records, delivered release evidence in NEXT_STEPS.json, and the stages smoke keeps the newer Room checks alongside the 3D journeys. The service worker cache moves to `v55`. Local checks on the merge: 416 repository tests, 7 performance tests, vendor/asset checks, build, unchanged Lot simulator, generated docs unchanged, and stages, navigation, Festival, Shell, Club and seating browser journeys. Current-head CI, Pages and hosted acceptance follow.

## 2026-10-04 — Integrated release evidence and player guide

PR107 headbacebdd passed CI37242898789 test and renderer regression gates and merged eadaafe. Pages137db3a built. All32 checked deployed runtime files match137db3a. Hosted core player checks28 and overview journeys4 pass; warmed-cache classic/3D reload, overview panning and signing preserve the exact save and cash/journal1297350. Remaining full-player and venue suites continue. The Club, standalone3D and resolution harnesses use local source even when the hosted URL environment variable is set; their results are local proof.

Twelve native full-client running-Lot windows compare clean388d4c8 and3ce752c on Apple M4/Metal/Chrome154, actual5120×1286/DPR1. Independent audit verifies all source/raw hashes, recreated fixtures, exact final-state replay and identical initial scene quality. Baseline57.57–59.98Hz with11 intervals over50ms; camera-fit reuse58.28–59.65Hz withnone. Only camera source and its generated asset digest differ. Shared-host ranges overlap; no causal frame-rate improvement, sustained60fps, low-power or human acceptance inferred. KI-14 remains open.

FOH-L01a adds a source-checked player guide, including the session-only preview toggle, explicit preview entry, venue controls and portable save backup. Earlier offline harness attempts incorrectly assumed persistent preview mode and an automatically enabled cash journal; corrected setup passes classic/3D reload, overview pan, signing and exact saved cash/journal recovery on the earlier overview source. The current hosted offline run independently passes these paths. Local416 tests, build, asset validation, generated references and unchanged simulator also pass.

## 2026-10-04 — Delay preview and touch inspection

FOH-V02r4 replaces the generic gate used for Festival delay towers with a source-owned mast and speaker cluster. Its one-cell bounds and four-unit logical height agree in all rotations; the manifest records Festival-only props separately. No coverage, costs, saves or engine rules change.

The elevated-speaker touch check reproduced a compatibility click retargeted onto the dialog opened by pointerup. It could close the backdrop or reach a newly exposed control. Consuming that gesture click at document capture preserves the modal; the next pointer press resets suppression for normal controls. Removing explicit pointer release alone did not fix the retargeting and was discarded. Exact selected coordinates and fresh Close taps are checked at both camera yaws. Source checks pass416 tests, build, assets, generated references and unchanged simulator; browser verification and delivery continue. New tower hardware and final art acceptance remain separate.

Elevated-speaker touch selection, exact coordinates and fresh Close taps now pass at1440,375 and2560px with both camera yaws and both tower rotations. Context recovery and room switching preserve state. Full3D gesture/fallback/reload/settlement checks pass; remaining overview, core and Festival settlement journeys continue. Actual desktop/phone captures inspected; no human acceptance inferred.

Final local delay correction checks pass:28 core player checks, full3D gesture/inspection/recovery/fallback/reload/settlement,4 overview journeys, three-size Festival elevated-speaker picking and8 exact legacy/versioned classic/3D settlement/reload comparisons with two towers. Integrated the documentation-only PR109 source, preserving both briefs and progress entries. Generated references and Lot balance output remain unchanged. CI and hosted correction verification follow; v57 avoids the concurrent curfew cache version.

## 2026-10-04: Festival profiles and delay towers delivered

- PR106 passed CI37218320926, merged2b128e10b60ad06c8db3b865c9f29a40825f8eb2 and Pages built2026-10-04T17:12:08Z. PR108 passed corrected CI37218906500, mergedf6532a2585d08e27416b4c023adc95b5f5c19d47 and Pages built17:25:44Z. Fresh combined-production acceptance at137db3a (Pages built2026-10-05T00:16:18Z):27 runtime files match, eight Festival and eight seating Chromium/WebKit journeys pass, including 3D player paths. Warmed-cache offline two-tower sponsor signing/reload preserves6000 sound capacity,467 extra tiles,1350 delay cost and1479282 journal cash. Actual hosted phone Delay receipt inspected.
- The current source also contains the parallel Club/Shell/Festival scenes and desktop overview. Their source and rendering work is preserved; full tier simulator and final art/device acceptance remain distinct.

## 2026-10-04: Outdoor curfew timing local acceptance

- Version1 curfew timing implemented under CT-DEC-24: end at seeded minute or five-minute paid extension, timed aggregate walk-ups/bar income, frozen held-night terms and readable Set time receipts.423 repository tests, seven dedicated accounting/recovery tests, build, assets/docs and unchanged Lot simulator pass. Eight Chromium/WebKit player journeys cover both outdoor rooms, deals/responses, normal/reduced playback, compact sizes/both themes and signed replay.960 unmarked transitions/120 receipts exactly match137db3a. Real offline appeal preserves148 played minutes,20 lost,400 response fee and1027752 journal cash. Supplied action client and actual full/phone screenshots inspected. Full browser regression, CI and hosted acceptance pending.
- Initial save tests used forced incidents in Sandbox, which normalization correctly re-derives. Fixtures now find natural seeded incidents, including all held nights, and replay checks pass. Initial compact Set time overflow exposed inherited scroll offset in window pagination; resetting scroll before measuring pages fixes it without dropping content. Full regression is running on this shared-window correction.

## 2026-10-04 — Guide reconciliation with delivered curfew

PR110 merged4dee773 and Pages built at02:00:26Z. Reconciled the guide/native evidence branch with that release, preserving all curfew source, four conflicting append-only documentation records and both phase histories. The guide now explains the existing Set time controls, free ending and$400five-minute appeal. Previous137db3a completed the full hosted player suite plus navigation/offline proof; source-specific physical/human and KI-14 gates stay open. Integrated repository checks and replacement final-head CI precede guide delivery.

## 2026-10-04 — Delay correction reconciliation with delivered curfew

Integrated guide sourcecf3865b and deployed curfew4dee773 into the delay/touch branch. Both appended briefs/progress histories are preserved; the document-capture fix coexists with the new curfew controls. Cachev58r1 distinguishes this source from curfewv56 and concurrent house-lightingv57. Earlier65fc08e completed the entire local player suite; new integrated source checks and actual Festival/modal/curfew journeys precede replacement CI and hosted proof. No independent rule or balance change is introduced by this correction.

The integrated source passes423repository tests, build, asset validation, generated references and the unchanged11Lot verdicts. Festival selection/scene checks pass at1440,375and2560 with both tower rotations/camera yaws, followed by8exact legacy/versioned classic/3D show/reload comparisons. Dedicated curfew journeys are running; final-head CI and hosted correction proof remain required. An initial command used a nonexistent npm alias; invoking the existing curfew smoke file fixes the harness invocation without a product change.

## 2026-10-04 — Career replay integration with curfew

Integrated parent5794977, retaining the delivered curfew/guide and delay inspection correction. The strict career booking policy now explicitly selects current outdoor curfew terms as well as room profiles. Thirty full uninterrupted/reload pairs are being regenerated against this integrated source; earlier515show results remain source04d7408 evidence. No runtime formula or goal change. Final source verification, replacement CI and delivery follow.

Final current-policy replay passes30/30careers and515signed shows, with30exact uninterrupted/every-action-reload pairs. Full normalized saves, receipts and journals match; a repeat is byte-identical.423repository tests, build, generated references/catalog and the unchanged11Lot verdicts pass. Runtime remains exactly parent5794977. CI, stacked merge and deployed report proof follow; broader100-seed peer tier/held-night evidence is preserved separately.

## 2026-10-04 — Representative walking and queue pose candidate

Scoped FOH-V01c/CT-DEC-28 before implementation. Model11 adds restrained opposing hip/shoulder rotation to moving service guests and a planted queue resting pose. Reuses existing geometry/material instance batches; idle crowds avoid joint work. Routes, totals, engine rules and saves are unchanged; reduced motion is static. Cachev63 identifies this runtime.

433 repository tests/build/generated assets/references pass. Dedicated geometry invariants verify attachments, ground contact, representative space, unchanged batches/counts and input immutability. Actual renderer walking frames differ, reduced-motion pixels match, and day/night captures were inspected. Full3D application gestures, inspection, recovery/fallback, resize, reload and complete settlement parity pass. A follow-up crowd invocation used a nonexistent filename; no game failure occurred, and the actual registered service-crowd rail passes all eight player/motion/departure journeys. Final player regression, CI/Pages and hosted acceptance remain pending.

Reconciled the duplicated FOH-V02d career entry by preserving the union of all historical evidence under its existing stable ID. Broader art refinement and physical/human acceptance remain open.

## 2026-10-04 — Coordinated career fixture integration

Integrated PR118 source2498ae2 under Dave's explicit coordination request. Retained both appended changelog/progress records and all distinct compact-screen/career history; no duplicated phase IDs. The simulator now omits the redundant Club light tower exactly as Suggested layout does, while preserving Festival touring support and delay costs. Current replay reproduces30/30careers,515signedshows and30exact full-save/receipt/journal pairs with no report drift. Player runtime, model11/cache63 and the pose implementation are byte-identical tocf6aa46. Final combined CI and hosted acceptance remain pending.

The first integrated full test repeat hit an unrelated Mars API startup deadline under concurrent host load (432pass/1fail); Mars source is unchanged. Its isolated five checks passed immediately, then the full repeat passed all433tests. Build and asset validation also pass. The failed log is retained; no timeout or assertion was changed.

## 2026-10-05: Classic crowd conservation correction

Current clean5b443f6 revalidation on Walter Edge154 reproduced200 classic dots for150 engine attendees, with integer-density controls at150, immutable scene input and exact source/served/image/fixture audit. Walter is released; AV owns its next sustained work. Duncan remains reserved for GTA. No unchanged diagnostic or timing window was repeated.

Implementation50ee2de reuses cumulative integer tile capacity in the legacy classic path, retaining the existing1600 cap and actual service actors/worker. Cachev70 identifies this presentation correction; no engine, balance, save, career or Three geometry changes. On Dominic Node24.17.0,439 repository tests/build/vendor/assets/generated references and unchanged Lot simulation pass. Chromium/WebKit pass42 density/count cases on both cached/direct boards plus full existing floor parity, picking, lifecycle and resize checks. Corrected Chromium149 fixture draws150 for150; screenshot inspected and three changed-file hashes match the implementation. Supplied action client reaches Build and the established legacy Show with150 attendees, paused at the incident, no service state and no console errors; actual canvas/state captures inspected. The private Show preparation first violated the existing inline-script CSP; an external same-origin fixture module corrected the harness without altering game policy. Full player regression continues.

The initial full player invocation reached Show and stopped at its unchanged30s screenshot timeout. Retain that attempt; retry the same suite with more available container capacity, without changing checks. Mandatory final-head CI, Pages, hosted count/save/settlement proof and board delivery refresh remain pending. All human/device, measured calibration and40-image provenance gates stay open.

## 2026-10-05: Classic crowd player proof and review-packet delivery

The complete twelve-script Front of House player suite passes on Dominic after the retained unchanged screenshot timeout; no assertion or timeout was relaxed. At clean27113d5, final-head build/generated references pass without drift. Four Chromium149/WebKit26.5 journeys at1440×900 and375×812 draw150dots for the established150-attendee unmarked Show, preserve the complete state across mid-Show reload, exactly match frozen5b443f6 full receipts and signed state inside each browser, and retain3947cash/one history row after signed reload. Full HUD screenshots were inspected; the initial WebKit phone capture shows camera controls overlapping the topbar and is retained separately from functional save/count proof. A separate bounded layout-readiness capture places those controls correctly between the topbar and sheet, with unchanged engine state and zero overflow; the earlier overlap cause remains unverified. Human and physical-device acceptance remain open.

Private legacy preparation first compared the compact text summary to the full receipt, then encountered Node/browser derived-demand floating-point differences. Retain both errors; the final verifier compares the actual full receipt and signed state to the immutable original engine inside the same browser, preserving exact equality rather than rounding values. Engine/data bytes remain unchanged.

PR128 head5b443f6 passed mandatory CI37393558770 and mergedef47093b203c60701480985e382db3cd3ba921a9. Pages1263033297 built2026-10-06T00:52:54Z; Pages Actions37396257527 succeeded. Exact candidate tree/four changed documents and all40 checked hosted paths match, with runtime byte-identical to qualified PR122. Existing review observations and every human/physical/calibration/rights gate remain open.

Classic implementation50ee2de/cachev70 remains unchanged. The crowd correction's mandatory final-head CI, merge/Pages and hosted count/save/settlement checks remain pending; prior200-dot/source/native performance evidence and all remaining acceptance gates remain intact.

### 2026-10-05 — Classic crowd correction and playtest HUD integration

PR129 merged300c365 while PR130 verification was active. Preserve all delivered HUD/camera/material changes and the whole-guest legacy crowd correction, resolve documentation additions from both histories, and advance the shared cache fromv70 tov71. The unchanged engine/data/save modules retain their original contracts. Combined-source floor, full player and exact legacy save/sign checks are required before final-head CI and hosted delivery; earlier source-bound results and failures are retained, not relabelled as integrated proof. Human, physical-device, calibration, sustained-target and image-rights gates remain open.

### 2026-10-05 — Combined regression and bounded Intel qualification

Clean1b1d82d/cachev71 passes all439 tests, build/vendor/assets/generated docs and the unchanged eleven-verdict Lot simulator on Dominic. Chromium/WebKit floor rails retain168 density/count observations, exact cached/direct pixels, picking and lifecycle checks. Complete twelve-script player regression,3D gestures/context/module recovery/settlement parity, four navigation journeys and resolution/backing/DPR checks pass without changed assertions. Four frozen-browser legacy journeys preserve150 guests, mid-show state, full receipts, signed states,3947cash and one history row; all15 frozen module digests and32 canonical source digests independently match. All four legacy captures are inspected. The initial WebKit phone image retains its topbar overlap; a separate stable queued-layout image clears topbar/sheet with exact state and no overflow/errors. Its earlier cause remains unverified; no physical-phone result is inferred.

The first Intel/Vulkan attempt fails WebGL context creation with BindToCurrentSequence errors and classic fallback; read-only cached inventory has no Vulkan ICD manifests. A distinct EGL route, using existing Intel OpenGL drivers, confirms ANGLE/Mesa Intel HD Graphics630 and actual3D HUD rendering at emulated1000x676/DPR1, with exact state after yaw37/135 camera changes and no page errors. The actual hardware HUD image is inspected. Both attempts are retained; no install, global group/driver/service change or timings were added. The result is headless hardware capability only. Existing measurement-procedure enablement and all native/physical/sustained/human/calibration/rights gates remain open.

Old candidate dcaca903 CI37398462751 succeeded, and PR129 final CI37396866335 general/renderer succeeded before merge300c365. Neither is final integrated-head CI. Source-owned runtime and earlier source-bound failures/measurements/camera packet remain preserved; final integrated-head CI, Pages and hosted/offline delivery must still pass.

### 2026-10-06 — Settlement summary redesign candidate

FOH-U02/cachev72 replaces the dense three-column settlement presentation with Summary and Ledger while retaining the existing settlement result, action handlers and receipt routes. Summary presents one promoter result, attendance, satisfaction, one verdict, a compact financial bridge, one strongest dimension and one priority. Ledger contains Revenue, Costs, Deal and Crowd pages. Reputation, relationship, cash after signing and the single Sign & Continue action stay in the fixed footer; signed sheets reopen read-only.

Dominic Chromium passes the complete28-check player smoke, including exact signing/reload, held-run and receipt paths, keyboard navigation, both themes, contrast and zero settlement-window scrolling at1440×900,1024×700,390×844,375×812 and360px. Desktop and phone captures were inspected; the final phone tab bar is at the top and the stamp stays in normal flow. All439 repository tests, build/vendor/assets checks, generated references and unchanged11-verdict Lot simulator pass.

The final twelve player scripts collectively pass on the same candidate across Chromium/WebKit, desktop/phone/compact, classic/3D, live services, food, sanitation, research, equipment, ticketing, held runs, seating, Festival stage accounting and outdoor curfew. The first full attempt exposed a9px sanitation overflow; compact spacing corrected it and all seven sanitation journeys passed. Subsequent attempts exposed three stale assertions for the removed presentation structure in Equipment, Festival and Curfew; each was redirected to the new footer or Ledger/context surface without changing runtime behavior, then its complete browser matrix passed. Engine, data, save, balance and public APIs remain unchanged. CI, Pages and hosted proof follow.

PR132's first CI run37424445984 passed FOH regression,439 tests, build, simulation, generated-reference and asset checks, then retained a 360×800 Summary overflow29px under the runner's font metrics. The phone verdict now shares its first row between the promoter result and secondary metrics, preserving every value and44px control. Dominic's repeated28-check core journey and inspected360px capture pass after the correction. Final-head CI replaces the failed attempt; merge and hosted proof remain pending.

### 2026-10-07 — Settlement summary redesign delivered

PR132 passed final-head CI37569431470 and merged as7b99bbc. Post-merge CI37572085279 and Pages37572084871 pass. Hosted `game.js`, `styles.css` and `sw.js` match the merge exactly. On Dominic, the complete twelve-script Chromium/WebKit player matrix passes against `https://mixmash.games/front-of-house/`, covering desktop, phone, compact, classic and3D paths plus Summary/Ledger, one-time signing, held runs and read-only reopening. The redesign changes presentation only; engine rules, balance, saves and public APIs remain unchanged. Physical-device, human, calibration and rights acceptance remain separate and open.

### 2026-10-07 — Dominic EGL renderer diagnostic

Harness source `0585823` adds an explicit recorded `--gpu=egl` mode and verified-runner source provenance for isolated containers. A first six-window validation exposed and corrected unknown Git provenance; its timing is not qualification evidence. The final clean run on Dominic records all18 unchanged renderer-only Lot windows with Intel/Mesa EGL,10s warm-up,30s samples and three repeats. Fixture/raw digests and recomputed statistics pass: cadence60.0021–60.0025Hz, frame p9516.7–16.8ms, CPU submission p950.5–4.9ms. This closes the prepared automated diagnostic only; full HUD, native/physical/supported-device, sustained-target, calibration, human and release acceptance remain open.
## 2026-10-07 — Default 3D and initial product version candidate

CT-DEC-33 makes the existing 3D venue view the default when the player has not
chosen a view. Explicit 2D and 3D choices persist in a presentation-only browser
preference; query overrides support deterministic diagnostics without replacing
that preference. Missing modules, WebGL failure and unsupported rooms retain the
classic fallback without changing the show or save. Front of House begins its
independent `0.x` line at0.1.0/cachev73 with dated release notes and visible menu
metadata. Save schema remains2; engine, balance, career and accounting are
unchanged. Final-head CI, Pages, exact live readback and the immutable
`front-of-house-v0.1.0` tag follow before delivery is claimed.

PR136 head `2123f1b` passed general CI37581857021 and its paired calibrated
regression job, then merged as `a3677b858cc0c22be260417cc8f9d5e2890ff11d`.
Pages37584561999 and post-merge CI37584562751 pass. Hosted `game.js`,
`index.html`, `version.mjs`, `RELEASE_NOTES.md` and `sw.js` match the merge
exactly. A fresh live Dominic session opens active3D, displays v0.1.0 and keeps
an explicit2D choice through reload; the current live capture was inspected.
Annotated tag `front-of-house-v0.1.0` resolves to the exact release merge.
Automated delivery is complete; human/device, calibration and rights gates are
not inferred.

# 2026-10-07 — Handwritten playtest clarity candidate

Dave's two handwritten Front of House feedback pages were reconciled against
the delivered0.1.0 roadmap. The bounded0.1.1/cachev74 candidate renames and
emphasizes the Build running cost, guides the first booking toward the complete
editable Suggested layout and hides placement tiles outside Build in both
renderers. CT-DEC-34 and FOH-U04 preserve the broader feedback as scoped future
work rather than implying that open world, story, staff, calendar, alternate
events or new deal systems already exist. Engine, balance, accounting and save
schema2 are unchanged. Tests, delivery and live verification remain required.

PR138 head `48d2a6d` passed general CI37605094884 and paired regression attempt2,
then merged as `3fbe3bbd07839e608a74294561c5eb4871bc63ba`. Pages37611711384 and
post-merge CI37611712008 pass. Hosted `game.js`, `board.js`,
`lot-renderer.mjs`, `styles.css`, `version.mjs`, `lot-assets.json` and `sw.js`
match the merge exactly. Dominic live checks pass classic and3D at1440x900 and
375x812: v0.1.1 displays, Build shows the grid, Show hides it, the revised cost
copy renders and no page error occurs. Annotated tag `front-of-house-v0.1.1`
resolves to the deployed merge. Automated0.1.1 delivery is complete; broader
proposals and human/device, calibration and rights gates remain separate.

## 2026-10-09: Approved Advisory desk implementation

FOH-U05 is explicitly approved after the PR140 brief. Base ad039109; Menu → Advisory desk provides one deterministic current priority and Ticketing/Talent/Operations pages using existing engine readers. Review routes and Back to advisory reuse existing windows. Forecasts, visible incidents/services and signed Last show receipts remain phase-gated; no engine, save schema, economics or simulation change. Separate PR141 QA ownership is preserved.

Duncan verifies six source tests and35 browser checks across all phases/rooms, five viewports and both themes, immutable state/save bytes, focus/tab behavior and one-time signing. Phone Operations label spacing is corrected after actual capture review. Generated docs and catalog pass after normalizing the isolated Windows clone to canonical LF. Initial Node20 broad checks lacked node:sqlite; portable checksum-verified Node22.20.0 resolves those assertions. Node22 broad suite has445 passing tests and one unrelated Windows SQLite cleanup EBUSY hook; Linux CI remains the full-suite delivery gate. Build, final responsive/contrast, existing player regressions, CI/Pages and hosted verification continue. No physical-device or human acceptance inferred.

PR142 review identified two short-window gaps before delivery: Advisory content clipping and the return control being dropped when linked receipts repaginated. Reuse the existing compact pager below560px, account for Advisory flex gaps, keep Refresh and the receipt-return control across part/tab changes, and return focus to the selected category. Add844×390/320×256 containment and every-part reachability plus four linked receipt return paths. At320px the Operations label uses the UI font so it remains complete. Source CI on the earlier head passed its tests/build/docs before being cancelled as superseded; final source verification and new exact-head CI remain required.

Duncan passes48 Advisory checks including all compact parts, both themes and four linked receipt routes at both short sizes. Local offline cachev76 check retains exact game/envelope content through signing and reload, preserves the existing savedAt refresh, and leaves save bytes unchanged during advice reads. Actual capture review adds width for the full Operations label at320px; a Range-based text-width assertion now guards labels beyond scroll-size checks. Earlier hidden-save metadata assertion and initial shortened-label capture are retained as harness/review corrections.

Follow-up screenshot inspection found the narrow tab flex override lost CSS specificity. Strengthen only those Advisory selectors and assert intrinsic label width with a temporary max-content span (Range can reflect ellipsis). Duncan repeats all48 checks successfully and the320px capture shows Operations in full. Finish and release this bounded runner reservation before any further sustained work; shared Duncan coordination now requires a fresh capacity/ownership check.

Final-head Linux CI62058d5 passes source/build/docs and the twelve original player scripts, then the strengthened Advisory check rejects Overview and Operations label widths at320px under Linux fallback fonts. Use intrinsic content widths for narrow Advisory tabs instead of fixed proportional shares, and copy explicit computed font properties in the label probe. Preserve the failed CI evidence; focused runner verification awaits GTA’s active Godot work on Duncan.

Current2072e82 passes all48 Advisory checks on both Duncan and Linux CI37898777324, including full320px tab labels. CI then rejects the existing 3D smoke’s stale hardcoded v0.1.1 expectation while the approved new-capability release displays v0.2.0. Bind that display assertion to the canonical FRONT_OF_HOUSE_RELEASE metadata; retain all renderer/recovery/gesture/signing checks and the failed run log. No engine/save/renderer change.

Duncan verifies the corrected full3D application smoke: renderer preferences/version display, gestures, inspection, accessible controls, context/module fallback, viewport fit, reload and exact complete settlement parity. The brief owned reservation is released; final-head CI/publication/hosted proof remain required.

## 2026-10-07 — QA audit and 0.1.2 integrity fixes

An adversarial audit of production `ad03910` (0.1.1) tried to break the one-booking invariant from Book to the next booking ([QA_AUDIT.md](docs/QA_AUDIT.md)). An engine harness reconciled 20 fixed-seed shows dollar for dollar against rules recomputed from `data.mjs`, checked that every accepted action in 600 adversarial careers (240,000 actions, 2,002 signed shows) reloads unchanged, and probed exact-cash edges, room rotation, held runs, malformed saves, inherited-name ids, geometry edges and a 230-show career. A browser campaign played the loop in Chromium, Firefox and WebKit with double-clicks and reloads at eight checkpoints, then attacked Back/Forward, two tabs, storage, corrupt saves, keyboard use and 90 phase-by-viewport layouts.

No P0 was found: nothing paid or charged twice, skipped a phase or disagreed with a signed sheet. Three P1 defects were fixed: rebooking after Back pushed the Loam Shell seat price above its ceiling and a reload then removed the paid seat contract; Start over from a later room began the new career inside that locked room; and a Lot food plan carried through a room switch blocked Fathom Hall doors with no control to clear it. Also fixed: a reload deleting a PA left by a removed stage, no game when storage is blocked, inherited-name ids crashing a load, a stale tab overwriting newer progress, silent save failures, and room settings and the 200-show history changing on reload. Open: zoomed short viewports hide Promote's Open doors below the panel fold (FOH-QA-012), seeded save-and-replay (D12, recommendation A) and edited saves in a locked room.

Checks on the Linux runner: `npm test` with the new `test-qa-integrity.mjs` (fails on 0.1.1, passes on 0.1.2), version, vendor, asset and performance tests, `vercel-build`, the Lot, tier and career simulations with byte-identical baselines, and regenerated CATALOG and STRINGS for the three new refusals. Release 0.1.2, cache v75. Human playtest, real Safari and devices remain open.

## 2026-10-09: QA and Advisory integration preparation

Reconciled the independent PR141 QA fixes and cumulative numbering follow-up with PR142. Engine and shared save implementation match the QA head; Advisory keeps version0.2.0/cachev76 and canonical version assertions. Both QA and Advisory source/browser suites remain in the scripts. Both release notes and planning evidence are retained. The integration includes the exact PR141 QA head 787aa222. PR141 final-head CI and merge remain pending; the PR142 base diff will refresh after that merge, before Advisory release. All existing Advisory final-head CI, Pages, hosted acceptance and human/device/calibration/rights requirements remain open. Shared workspace rules, communications page and Next Steps Board/updater are unavailable here.

## 2026-10-09: Advisory0.2.0 hosted acceptance

PR142 final cf2c8e0 passes CI37916548234 general and paired regression and merged94c69a5a2c8d3c8003a4dc7394ab25c3a3ba4ae6. Pages37928177752 publishes that exact merge. Duncan matches71 hosted files and passes48 live Advisory checks across all phases/four rooms/both themes/seven sizes, linked-receipt return/focus and one-time signing. Combined local and hosted cachev76 unsigned/signed offline reloads preserve exact state and envelope content, advice leaves save bytes unchanged and signed receipts are read-only. Annotated front-of-house-v0.2.0 resolves to the deployed merge. Postmerge CI37928178712 remains active at this record timestamp. Original failures and physical-device/screen-reader/human/calibration/image-rights gates remain open; the private Next Steps Board is unavailable and not synchronized.

The independent QA production merge was reconciled by fast-forwarding only the clean Advisory checkout. The canonical QA checkout and its claim were preserved. Current runtime equals the452-test/numbering/player/48-Advisory-qualified integrated tree. Both PR142 review threads are resolved; the immutable product tag identifies the exact deployed runtime. Hosted320px and dark375px captures were inspected. No engine/save changes, new simulation, live Notion write, delegated agent or other-owner cleanup occurred.

## 2026-10-12: Menu artwork visual pass

Direct user request authorizes this project work (workspace intake exception). FOH-V12 adds original code-authored, decorative SVG band lineups for eleven acts and venue illustrations for all four rooms. Booking, Promote and Menu carry consistent artist identity. Short desktop screens place artwork beside the artist name to preserve the Festival deal controls. Release metadata is 0.3.1/cache v79 (after 0.3.0/v78); no engine, balance, save schema, world renderer or dependencies change.

Duncan focused browser checks cover both themes at six viewport sizes, all four booking rooms, deal selection and the Menu/Promote illustrations. Initial 1024×700 Lot/Festival overflows were corrected; a test's repeated Save disclosure toggle was fixed. All 28 existing full-game smoke checks pass on Duncan, including all-room Book/Promote containment, contrast, save/reload, signing, keyboard and touch. The skill client also ran; its canvas-only capture is supplemented by the inspected full-page UI screenshots. CI and hosted release checks remain pending. The private Next Steps Board is unavailable; no synchronization claimed. Older physical/human/rights gates remain open.

The user's live screenshot exposed an additional catalog defect: the file named `foh.jpg` contains the MixMash fighter poster. The real 3D Build capture from the earlier unpublished detail repair is reused as `foh-venue.jpg`, with accurate alt text and FOH-only contain styling. The other worktree's uncommitted changes are preserved. CI38284073453 rejected the initial visual pass because Linux Festival Promote overflowed by 19px at 1024×700; the short-window Promote illustration is reduced from57 to32px, preserving the original layout assertions.

Review corrections: Menu shows venue art until an actual booking exists, rather than displaying the initialized default artist. The focused browser regression checks unbooked venue artwork and booked band artwork. Added the matching0.2.1 release notes; the existing version/cache alignment test now runs explicitly in CI. No review findings are dismissed without a source fix and check.

375px repair: CI38285947920 passed paired regression but rejected the held-run Book panel by19px. Phone artist rows are compact and booking tabs retain44px targets. Duncan passes all eight existing Chromium/WebKit/3D held-run journeys and the expanded all-room390/375/360px booking-tab checks. The expanded test first caught an additional Festival360px overflow; the final compact header fixes it without weakening assertions. PR145 owns the cover/layout; its merge must precede PR144 integration.

Integration: retain PR145's canonical FOH cover (assets/covers/foh.jpg), catalog mapping, detail layout and scroll restoration. Remove PR144's competing FOH venue asset. Resolve the four shared-file conflicts without force-pushing or changing game rules. Prepare combined source checks while PR145 remains first in the public merge order.

## 2026-10-13: Menu artwork hosted release

PR145 merged first atd9110eda41de377279fdf04b204bc199daa1bb21. PR144 retained its cover/layout and the independently merged0.3.0 amenities base; final e37dbb97e15beba4748847bf67397946b75f66ed passes CI38327150693 general and calibrated baseline/candidate regression audit. Optional manual calibration/fault injection was not requested, so its skip is expected. PR144 merged50d495c06032ad8c4350a812238771b25352fb1c; Pages38350747856 published that exact tree. Duncan verifies12 hosted runtime/hub/cover byte matches, correct decoded cover and viewport containment at three sizes, cachev79 offline reload with exact state, and eight hosted Chromium/WebKit held-run journeys including375px classic/3D booking, signing/cancellation and reload. No engine, balance or save changes relative to the0.3.0 base. Previous failures remain in history; current release is0.3.1. Physical/device/human/provenance gates remain separate. The private Next Steps Board is missing and was not synchronized.

## 2026-10-18: FOH-QA-012 short-window phase actions (0.3.8)

Picked the open known issue with a written fix and no product, art, playtest or device decision. Reproduced at 960×600, 910×512, 720×450 and 683×384 CSS px (150% and 200% zoom of 1440×900 and 1366×768) in 2D and 3D: Promote's **Open doors** sat 82 to 333 px below the sheet's visible bottom, and Book's door-deal button was cut off at every size. Below the 1024×700 gate, CSS now keeps Promote's action row sticky at the sheet's bottom edge, lists Book's acts before the room choice and intro line, and puts each act's deal buttons straight under its name. Under 560 px tall the deal notes shorten to one line; under 420 px the act art is hidden. Sizes at 1024×700 and up, and phones, are unchanged. A new block in `test/front-of-house-smoke.mjs` checks that every enabled Lot deal and Open doors are on screen and hit-testable with the sheet unscrolled at the four zoomed sizes. No rule, number, string or save change; cache v86.

CI on the merged branch failed only `npm run art:visual`, the same failure as gh-pages `71a17f6` (CI 39104739930): the hub's new `<script src="/assets/last-game.js">` in `mars/index.html` got the SPA fallback HTML from `mars/server.mjs`. The MarsScape server now serves `assets/last-game.js` from the repository root like its other shared files; `art:visual` passes locally and fails without that line.

## 2026-10-18: Paused Show header at 375px (0.3.9)

`smoke:front-of-house` failed "the paused Show controls fit at 375px" (also on a3476b4) with `plate at-tl card-plate: 22 in 20`. Measured in the failing state: the phone HUD card plate has no padding and lays out as a baseline-aligned row, and its clock used `line-height: 1` at 1.2rem (a 19.2px line box). Chrome's scrollable overflow includes each text fragment's full font box, and JetBrains Mono's ascent plus descent is about 1.32em (25.3px), so the box spilled about 2 px under the plate. Not a stray element: a real line box smaller than its font, made visible wherever the installed monospace face is tall. Fixed by giving the phone clock a 1.4 line height (plate 20.4px to 26.9px, scrollHeight equals clientHeight). That cost 6.5px in the wet-lot rain sheet, whose old margin was only 2.5px because "Hand out ponchos" with "$125 · not enough cash" filled the 331px choice row and wrapped to two lines; phone incident costs now use 0.8rem, every choice is one line, and the rain sheet has about 22px spare. Assertions unchanged. CSS only; no rule, number, string or save change; cache v87.


## 2026-10-19 Opening sequence 0.4.0 in progress

Original prompt: Implement the approved eleven-second empty-lot-to-show title sequence using the game renderer, GSAP choreography and synchronized sound; preserve saves and support skip, replay, return, reduced motion and phones.

Continuous camera capability confirmed in lot-camera.mjs. Separate renderer scene and menu implemented; GSAP 3.15.0 vendored from official npm with retained license header and source hash. No engine/save schema edits. ECP-1.0 revision 1.0 consumer-only presentation uses unchanged equipment IDs and models.

Dominic container: 21 camera/release tests passed. First browser failure found a UMD-as-module startup error; fixed with classic script loading. Second run passed four viewport entry/replay/save cases, but software WebGL extended the natural timeline beyond the test timeout. Frame submission is now coalesced, idle animation throttled and GSAP lag smoothing disabled for the authored clock. Rerun required before delivery. Desktop and 375px screenshots inspected; human visual/audio and device acceptance pending.


Verification follow-up: Dominic passed all 493 repository tests, asset checks, build checks and the opening's five-viewport/save/replay/fallback scenarios. The broader player journey exposed a pre-existing 683×384 Book cutoff: the second deal ended at375px against a372px sheet bottom, reproduced identically on unchanged2db3f6c. The existing <=420px Book rule now reduces choice padding from6px to4px, recovering8px across two choices without shrinking text or44px targets. The same journey and final opening checks must pass before merge.


Final input/lifecycle review added immediate loading-state Skip focus, isolation from global Build/undo shortcuts, saved Show playback resume with title time excluded, and focus restoration to an existing settlement. Shader haze now fades its edge/end instead of drawing hard cone silhouettes. Camera motion uses a smooth glide and menu controls fade in before the eleven-second finish; they stay inert until ready. Cold offline entry/reload and WebKit phone/save checks passed on Dominic; final source must pass the complete opening/player rails and required CI before delivery. Superseded candidate CI runs were cancelled rather than left consuming runner time.


Final local candidate passed all13 opening scenarios (including real saved Build undo isolation, saved Show resume/time exclusion and saved settlement focus), WebKit phone/save, cold offline entry/reload and the required web-game client. The player rail passed all29 checks after the bounded Book correction. Renderer-specific source/unit checks and source asset manifest pass; required final-head CI and hosted release proof remain pending. The silent engineering preview is a browser capture, not an audio or physical-device acceptance claim.

### 2026-10-19 — Opening sound and reduced motion audit

Distinct source-generated latch/switch, equipment wheels/clamps/cables, scanner, footsteps, crowd swell, downbeat and menu tones now follow the authored beats. Skip fades transient effects into the menu bed; mute and teardown suspend/close the owned context. Reduced motion uses a static venue and short opacity reveal. Dominic opening rail passes with measured nonzero audio output, mute and context cleanup, plus save isolation and renderer-fallback checks. Final hosted CI and live delivery remain pending; human listening and physical-device acceptance remain open.

### 2026-10-19 — Opening review edge cases

The title refreshes Continue/New game when another tab advances the save, and uses ordinary resize events when ResizeObserver is unavailable. Dominic passes15 opening scenarios and the complete3D application smoke, which now enters through the title before testing default renderer preferences. CI31c0d8d retained a genuine older-test overlay failure and one CPU regression measurement (9ms versus8.4ms budget); no measurement limits changed. Final integrated-source CI and live proof remain pending.

### 2026-10-20 — Opening 0.4.0 deployed and automatically verified

PR #181 merged as 44209d76ab8f0bed62989adfd8b0a105ec935cb2 after required CI 39360805379 and Horseshoes 39360805369 passed. Tested merge 38f082a and delivered merge have identical tree 414c1c5ee619a858dffcbbbed65ced9bdffafa06. Pages build 1298868065 succeeded; Dominic matched 18 hosted runtime files and passed 15 live opening scenarios, 29 complete player checks, full-phone animation/touch, cold offline first entry/reload and WebKit phone save/entry. Immutable front-of-house-v0.4.0 peels to that deployed merge. Original failed CPU measurements remain recorded with unchanged thresholds; normal reload savedAt refresh is distinguished from career-state preservation. This is an early-playable engineering delivery, not human visual/listening or physical-device acceptance. Next action is the required desktop and phone hand-play/feedback; unrelated findings stay open.

The records follow-up also removes an expensive screenshot before the first timed Skip click in the opening smoke. A software-renderer capture can finish after the eleven-second intro, leaving no Skip button to click. Menu captures and all six dedicated skip-beat checks remain. The focused15-scenario rail passes on Dominic after this test-only correction; game runtime and the immutable release tag are unchanged.

## 2026-10-23 — Lot surroundings and dusk atmosphere

Dave approved grass/gravel beyond the fence, service road/loading area, trees,
industrial horizon and a dusk gradient with restrained fog. The Lot and opening
share an owned decorative scene with instanced geometry and no extra shadow map.
The existing camera, pickables, engine and schema2 remain unchanged; other rooms
and classic fallback keep their existing presentation. Dominic passes494 repository tests/build, the Lot boundary/picking/context/20-disposal-cycle rail, and complete3D gesture/reload/settlement parity. Three responsive game captures (1440x900,375x812,2560x720), four orbit quadrants and all four presets preserve exact game state with no application errors. Final opening checks and unchanged paired performance/CI gates remain pending. The skill client captured only the existing localhost Cloudflare analytics CORS noise; the application-aware collector reports no app errors. ECP-1.0 revision1.0: no equipment producer/consumer changes.

Review correction: environment teardown now emits each InstancedMesh disposal
event before releasing shared resources, and the ownership test requires all
instance buffers as well as geometry/material/texture disposal. The final local
opening rail also passed; exact revised-head CI remains required.

The first paired CI39904452996 failed sustained frame-time limits (five of six
viewport/attendance groups); source551aee4 full CI39904477584 and Horseshoes
39904521103 passed. Retained full36 raw windows and comparison: no thresholds
changed. Same-host diagnostic A/B points to per-pixel lit decoration and hidden
surface overdraw. Decoration now uses unlit colors with a fixed night palette;
the sky draws after opaque depth, and grass/gravel rings omit hidden ground below
the playable floor. Scenery, fog, camera, attendance and simulation are retained.
Quick probes are diagnostic only; revised visual/player and full paired gates
remain required before merge.

Final optimization candidate: all static scenery is merged into one vertex-color
mesh plus the sky. Color conversion and faceted tint are baked once; a small
shader applies gravel grain, night tint and distant haze. Fog stays out of the
playable materials, and the rough Lot asphalt uses a subdivided diffuse material
with its original grid, warm point-light pools and shadow reception. Other rooms
and all gameplay remain unchanged. Same-host short probes improved markedly but
are not release acceptance. Dominic passes the updated ownership/ground-hole
tests, responsive visual/state checks, Lot boundary/context/20-cycle disposal and
full3D gesture/reload/settlement parity; final opening/full CI/paired limits remain
required. Failed CI evidence independently audits36 raw windows and21 source
digests; five failed groups are retained with unchanged limits.

Second full pair39910675684 improved all crowd frame metrics but still rejected
empty-frame means and desktop crowd CPU. The revised fixed decorative backdrop
uses a half-dimension non-MSAA render target and the actual3D camera, with cached
view/palette/resize invalidation. Native venue/backing/crowd/shadows and timed
limits remain unchanged. The performance record explicitly declares this layer;
evaluator tests reject smaller/adaptive decorative backing or changed native
backing. Both full rejection artifacts remain retained. Backdrop visual/state,
context restore and20-cycle disposal checks pass; updated cache/backing tests
and exact final-head gates remain required.

Third full pair39915912455 (76fa274) passes16of18metrics but rejects ultrawide
empty mean96.62ms against90.90ms and crowd CPU10.2ms against9.3ms. Independent
audit validates36raw windows and21source hashes; rejection retained. Native full
job was cancelled during browser install and Horseshoes screenshot timed out;
runners went offline then recovered. A bounded compositor correction draws the
fixed-resolution backdrop after opaque venue geometry with depth testing, so
covered pixels can be rejected. Scenery, layer dimensions and native venue
quality remain unchanged. Quick component probes remain diagnostic only; the
final probe overlapped visual capture and is excluded from acceptance. All
release checks remain required; no merge/deploy performed.

Source8412699 passed native full CI (test job in39919907393), hosted full
CI39919916136 and Horseshoes39919907346. The paired job in39919907393 failed
three of18metrics:375emptyCPU1.6>1.4ms,2560emptymean61.32>50.25ms,
2560crowdCPU6.6>6.3ms. Independent audit confirms36raw windows,21source
digests and tree equality. Later texture, clear/sky, native-draw, shadow,
browser-composition and vertex-shading diagnostics supplied no qualifying
correction; all experimental source was restored. Six short Intel HD630
windows hold approximately60fps, with11runtime source hashes matching8412699;
these are preliminary isolated-renderer diagnostics, not device qualification
or a substitute for the rejected gate. FOH-PERF-01 remains an unanswered
strategy question. No baseline/limit change, merge, deployment or tag performed.
This tracking checkpoint changes no runtime bytes.

Sustained native diagnostic at clean frozen8412699 completed18windows on
IntelHD630/MesaEGL with the standard10second warmup,30second samples and
three repeats at1440x900,375x812 and2560x720, empty and150representatives.
Independent audit verifies18raw windows,11source digests, both fixture hashes,
statistics and backing/quality guards. All cadence samples are about60fps;
worst framep95 is16.8ms and CPUp95 is7.1ms. This remains standalone isolated
renderer evidence: no software-gate pass, replacement baseline, full-HUD,
physical-phone or human acceptance follows. Owned runner claim released and
source remains clean. FOH-PERF-01 is unanswered; CT-DEC-21 stays authoritative.
No runtime bytes, timing limits, baseline, merge, deployment or tag changed.

## 2026-10-23 scenery release delivered

PR #183 source 29ad882 merged as bb87e31 with exact tested-tree equality.
Full functional/mobile CI and Horseshoes pass. Paired 39957245252 attempt 2
independently audits 36 windows, 22 source digests and the tested tree, with
all 18 metrics passing. Prior rejected attempts remain failed records.
Pages 39970718650 and delivery CI 39970727780 pass. All 48 served hashes match;
live scenery, camera, fence and reload checks pass at 1440x900, 375x812 and
2560x720. Thirteen original hosted suites plus a same-assertion hosted numbering
adapter pass; original local numbering also passes. The first private adapter
import error was corrected without changing application code or assertions.
Immutable front-of-house-v0.4.1 peels to the verified deployed merge.

Preserved the delivery branch's coarse-pointer footer fix. Retired FOH-PERF-01
remains unanswered history, archived outside active Decisions for Dave.
Technical scenery delivery does not certify physical phones, human final art,
full careers or public launch. Release records and existing board are reconciled
within this scoped documentation follow-up; no game runtime changes.

## 2026-10-23: Balance workbench and measured tuning review

Dave requested six player strategies, bulk simulations and tuning recommendations
before any balance changes. Added the headless workbench and integrity tests,
source-bound JSON replay, generated tables, compact baseline and findings. Walter
Node22.22.1 completed600careers/10183signed shows on100matched seeds per policy,
with80development/20held-out seeds. Eight workbench tests and14trace replays pass.
All source digests match. Beginner58%, random61%, four stronger policies100%
completion; policy stops and bounded-grid limits are explicit. Festival scale and
completion-quality mismatch are proposed investigations, not changes. Rules/data,
legacy baselines, saves, renderer and product version remain unchanged. A prior
Dominic run lost connectivity; its completion and remaining baseline checks are
not claimed. Required repository CI and delivery are separate provider evidence.


## 2026-10-25: Adaptive booking and earlier venue recovery study

Approved investigation CT-DEC-41 adds four policy controls to the existing six.
Fresh seeds 2001 through 2100 produce 1,000 careers and 17,472 signed shows on
Dominic, Node 24.17.0. Adaptive beginner completes 83/100 versus 53/100 original;
held out 15/20 versus 11/20. Random recovery completes 75/100 versus 65/100;
held out 16/20 versus 14/20. All 31 Shell recovery shows are profitable, across
16 careers. Beginner downshift controls execute none because booking stops are
at the Lot. Engine Next show refusals remain unchanged and are not bypassed.
Eleven integrity tests, 18 original-policy parity careers and 26 exact fresh
replays pass. Full unit/build, three legacy simulators/baseline drift and generated
docs checks pass on Dominic. Game rules, data, saves and browser code unchanged.
[Recovery findings](docs/BALANCE_RECOVERY_FINDINGS.md) propose Festival pacing
ranges for FOH-BAL-02; these are not a retune or completion-rule change.
