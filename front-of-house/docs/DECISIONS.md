# Front of House Decision Log

This file records Front of House decisions that affect more than one part of the game. IDs use the `CT-DEC-NN` prefix, from the working title Concert Tycoon, so they don't collide with MarsScape's `DEC-NN` series. A decision's status is one of **Open**, **Proposed**, **Accepted**, **Superseded** or **Rejected**. Dave may accept a decision directly or explicitly delegate the choice to Codex. Delegated decisions record their decider, authority and rationale; recommendations alone are not acceptance.

| ID | Decision | Status |
| --- | --- | --- |
| [CT-DEC-01](#ct-dec-01-core-scope) | Structured tycoon with Sandbox and Scenario modes | Accepted |
| [CT-DEC-02](#ct-dec-02-engine-and-art) | Browser engine using the MarsScape split; isometric pixel art later | Accepted |
| [CT-DEC-03](#ct-dec-03-artists-and-venues) | Fictional artists and venues | Accepted |
| [CT-DEC-04](#ct-dec-04-platform) | Desktop browser first | Accepted |
| [CT-DEC-05](#ct-dec-05-multiplayer) | No multiplayer in v1 | Accepted |
| [CT-DEC-06](#ct-dec-06-name-and-route) | Named Front of House; route `front-of-house/`, save key `front_of_house_v1` | Accepted |
| [CT-DEC-07](#ct-dec-07-documentation-source-of-truth) | This folder is canonical; Notion links to it | Accepted |
| [CT-DEC-08](#ct-dec-08-standalone-game) | A standalone game, outside the MIXMASH universe | Accepted |
| [CT-DEC-09](#ct-dec-09-career-tier-ladder) | Four career tiers from the art: Lot, Club, Amphitheater, Festival Grounds | Accepted |
| [CT-DEC-10](#ct-dec-10-the-lot-career) | The Lot career: a roster, terms that follow the relationship, a four-part goal, and carrying on after a bad night | Proposed |
| [CT-DEC-11](#ct-dec-11-rooms-after-the-lot) | Rooms after the Lot: Fathom Hall, Loam Shell, Split Acre, Sandbox and a wet-lot scenario | Proposed |
| [CT-DEC-12](#ct-dec-12-hud-layout) | HUD layout: the board fills the window and the controls float in the lot's empty corners | Accepted |
| [CT-DEC-13](#ct-dec-13-research-and-upgrade-progression) | Research and upgrade progression | Proposed |
| [CT-DEC-14](#ct-dec-14-expansion-sequence) | 3D Lot first, then live operations | Accepted |
| [CT-DEC-15](#ct-dec-15-crowd-model) | Aggregate service simulation with representative animated guests (D3 A) | Accepted |
| [CT-DEC-16](#ct-dec-16-select-and-safe-removal) | Select, Escape cancellation, undo and bulk Clear confirmation (D4 A) | Accepted |
| [CT-DEC-17](#ct-dec-17-performance-acceptance) | Stable CI regression scenes and declared real-device targets (D5 A) | Accepted |
| [CT-DEC-18](#ct-dec-18-realistic-3d-art-direction) | More realistic 3D visual target (D2 B) | Accepted |
| [CT-DEC-19](#ct-dec-19-delegated-milestone-decisions) | Autonomous D6–D11 A selections and delegated decision authority | Accepted |
| [CT-DEC-20](#ct-dec-20-live-service-pilot-rules-and-compatibility) | Live service pilot rules and compatibility | Accepted experiment |
| [CT-DEC-21](#ct-dec-21-measured-ci-regression-policy) | Paired CI timing limits, retained full-client evidence and render batching | Accepted engineering policy |
| [CT-DEC-22](#ct-dec-22-fixed-scenery-editing-and-legacy-compatibility) | Fixed scenery editing and legacy compatibility | Accepted engineering policy |
| [CT-DEC-28](#ct-dec-28-representative-guest-poses) | Restrained walking and queue poses using existing representative actors | Accepted presentation policy |
| [CT-DEC-29](#ct-dec-29-source-authored-sample-surfaces) | Source-authored guest faces and distinct surface response | Accepted presentation policy |
| [CT-DEC-30](#ct-dec-30-source-authored-guest-anatomy) | Shared clothed guest anatomy refinement | Accepted presentation policy |
| [CT-DEC-31](#ct-dec-31-projected-guest-detail) | Projected guest geometry detail | Accepted presentation policy |

## CT-DEC-01: Core scope

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: game modes, the first playable, the systems list in the design doc

### Context

The Notion capture listed this as the blocking question: an open-world sandbox sim, or a structured tycoon with a Sandbox mode. Its own mode list (Career, Sandbox, Scenario) already describes a structured tycoon.

### Decision

Build a structured tycoon: a Career with objectives, plus Sandbox and Scenario as modes running on the same systems.

### Consequences

- Sandbox is the Career systems with the budget limits removed, so it adds little cost.
- No world streaming or world simulation is needed.
- **Risk:** in this genre, building is what people share. If the venue builder isn't fun, the management layer won't make up for it, so the first playable has to make building enjoyable as well as the money decisions.
- **Revisit if:** the main goal becomes a creative building toy rather than a management game.

## CT-DEC-02: Engine and art

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: tooling, repository location, saves, testing, art pipeline

### Context

The Notion page listed Unity, Godot and Unreal Engine 5 to evaluate. Every MixMash Studio game runs in the browser (MIXMASH, MarsScape, PITCH RIOT, and Empires through WebAssembly). MarsScape already keeps its rules in `mars/engine.mjs`, tested with `node --test`, separate from a canvas isometric client. The studio save store already exists as `src/kit/save.js`.

### Decision

1. Plain JavaScript modules in the browser, with no build step: a rules engine with no DOM access (`front-of-house/engine.mjs`), content and adjustable values (`front-of-house/data.mjs`), and a canvas client (`front-of-house/game.js`).
2. Isometric presentation. The first playable uses placeholder tiles drawn in code.
3. Commission isometric pixel art only after the loop is fun, and only once a render contract and art direction document exist (see MarsScape DEC-79).
4. Treat the crowd as density values per tile, not individual simulated people.

*Note, 2026-10-01 (a record, not a change to this decision):* item 2 said the first playable draws placeholder tiles in code. Since commit `252833b` the board also draws eight provisional stand-in sprites from `front-of-house/sprites/`, with the code-drawn boxes as the fallback. They are not the commissioned pixel art item 3 governs (`ART_DIRECTION.md` section 7 calls them stand-ins). Their geometry lives in one table, `PROPS` in `board.js`, which serves as the interim render contract until the contract item 3 requires is written; markers, beams and click hit-testing read from it. Whether the stand-ins stay before that contract is Dave's call.

### Consequences

- No install is needed, and the game can share the studio's hosting, CI and save store.
- Deterministic seeded rules allow exact tests and balance simulations.
- **Revisit if:** a Steam or console release, 3D venues, or individually simulated crowds of tens of thousands become goals. In that case, evaluate Godot.

## CT-DEC-03: Artists and venues

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: content, marketing, legal exposure

### Context

Using real artists and venues would need licensing. A tycoon game attaches fees, cancellations and bad reviews to its artists, which is riskier than MIXMASH's real-name parody roster (MIXMASH roadmap D1).

### Decision

Use fictional artists, venues and markets built on recognizable genre types. Record every name check in `docs/WORLD.md` once that document exists.

### Consequences

- No licensing cost and no risk of portraying real people badly.
- **Settled by CT-DEC-08:** the game is standalone, so fictional artists stand and MIXMASH's real-name parody roster (MIXMASH D1) stays out of it.

### Name checks (2026-10-01)

Moved to [`WORLD.md`](WORLD.md#name-checks), which now holds every name check. The first round, for reference: a web search for each name in quotes, with "band".

| Name | Result | Outcome |
| --- | --- | --- |
| Velvet Static | A real four-piece indie band from Nottinghamshire, UK, with releases on [Apple Music](https://music.apple.com/us/artist/velvet-static/1773921533) and [Bandcamp](https://velvetstatic2.bandcamp.com/) | Not usable; the first playable's act is renamed |
| Sodium Arcade | No act by that name (bands named Sodium and Arcade exist separately) | Used for the first playable's indie rock act (`sodium-arcade`) |
| Copper Wren | A real acoustic band from Tucson, Arizona ([site](https://copperwrenband.wixsite.com/copperwren)) | Not usable |
| Brasswick | A real annual brass band festival in Brooklyn run by the L Train Brass Band ([site](https://ltrainbrassband.com/brasswick)) | Not usable |
| Cobalt Porchlight, Tin Lantern Choir | No act by either name (Porch Light and Tin Bird Choir exist) | Held for the Phase 4 roster after a closer check |

## CT-DEC-04: Platform

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson

### Decision

Desktop browser first, with mouse and keyboard. Touch layouts come after v1. Console is out of scope.

### Consequences

- The isometric board and HTML panels are designed for at least 1024 pixels of width first. Screens below 680 pixels keep every control reachable but may show the board in a reduced view.

## CT-DEC-05: Multiplayer

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson

### Decision

No real-time or online multiplayer in v1. Challenge mode, when it arrives, stores best scores on the device, following MIXMASH's approach (roadmap D3: replays stored on the device, no server).

### Consequences

- No server, accounts or privacy scope in v1.
- **Revisit if:** co-promotion becomes a core pillar.

## CT-DEC-06: Name and route

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: the game's name, its route, its folder, the save namespace in `SAVE_FORMAT.md`, the hub card and marketing

### Context

"Concert Tycoon" was the working title, and the folder was `tycoon/` until this decision. Renaming after launch would change URLs and save keys and break existing saves, so the name had to be settled before the first public playable.

### Decision

| | |
| --- | --- |
| Name | **Front of House** (FOH is also the front-of-house mix position, which fits the production-realism pitch) |
| Route | `mixmash.games/front-of-house/` |
| Folder | `front-of-house/` |
| Save namespace | `front_of_house_v1` (`SAVE_NAMESPACE` in `data.mjs`) |

### Title check: Front of House (2026-10-01)

| Title | Platform | How close |
| --- | --- | --- |
| [Front of the House](https://cryocannon9.itch.io/front-of-the-house) | itch.io | Nearly the same name; a small bakery-serving game |
| [FRONT of HOUSE (FOH)](https://play.google.com/store/apps/datasafety?id=com.timeless.foh&hl=en_GB) | Google Play | Same words; a utility app, not a game |
| [PlateUp!](https://store.steampowered.com/app/1599600/PlateUp/) | Steam | Uses "front of house" as a restaurant term, not as a title |

No major game uses the name. No trademark search was done; do one before any paid promotion.

### Title check: Concert Tycoon (2026-10-01)

A web search found these existing titles:

| Title | Platform | How close |
| --- | --- | --- |
| [Idle Concert Tycoon](https://play.google.com/store/apps/details?id=com.idle.concert.tycoon.inc&hl=en_US) | Google Play | Almost the same name; a casual idle game about running concerts |
| [Concert Kings: Idle Music Tycoon](https://www.bigbluebubble.com/home/games/concert-kings/) | Android, iOS | Similar name; idle band and tour management |
| [Festival Tycoon](https://store.steampowered.com/app/1326270/Festival_Tycoon/) | Steam | Different name, closest concept: design festival grounds, then run the event live, with career and sandbox modes |
| [Rock God Tycoon](https://store.steampowered.com/app/410840/Rock_God_Tycoon/), [Music Band Manager](https://store.steampowered.com/app/730410/Music_Band_Manager/), [Band Tycoon](https://www.bandtycoon.io/), [OFFBEAT](https://store.steampowered.com/app/4468030/OFFBEAT/) | Steam, web | Band or studio management rather than promotion |

No trademark search was done.

The recommendation was a distinct name that points at what sets the game apart from Festival Tycoon: promoter money decisions (deal types, settlement) and production realism.

## CT-DEC-07: Documentation source of truth

- Date: 2026-10-01
- Status: Accepted (Dave asked for this document set to be created and indexed in Notion on 2026-10-01)
- Owner: Dave Robertson

### Decision

1. `front-of-house/` in this repository is the canonical home for Front of House design, rules, decisions and save format.
2. The Notion page "Concert Tycoon Ideas" (DB | Capture) remains the place ideas come in and links to these files.
3. Adjustable values move into code (`front-of-house/data.mjs`) as soon as that file exists. After that, documents use the value names, not the numbers.
4. Generated documents carry a "do not edit by hand" header and a CI check that they match the code.

### Consequences

- An idea written in Notion does not count as design until it is merged here.
- The two drafts on the Notion page were combined into `GDD.md` on 2026-10-01.

### Evidence and links

- `front-of-house/README.md`
- Notion: https://app.notion.com/p/3ec255fc8f4480a6873adfdfa2b2c53b

## CT-DEC-08: Standalone game

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: content, artists, cross-promotion with MIXMASH

### Decision

Front of House is a standalone game. It does not share the MIXMASH DJ and festival universe, its roster or its parody names.

### Consequences

- CT-DEC-03 (fictional artists and venues) stands without conflict.
- The game can still sit in the MixMash Studio catalog and reuse its save store and conventions.

## CT-DEC-09: Career tier ladder

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01)
- Owner: Dave Robertson
- Affects: progression ([GDD section 5](GDD.md#5-progression)), the future `ROADMAP.md`, art scope

### Context

The GDD had five tiers, from a 100 to 300 club up to an arena or stadium. The tier ladder image in the art direction ([`ART_DIRECTION.md`](ART_DIRECTION.md)) has four, under the line "One venue. Endless nights."

### Decision

The career uses the four tiers from the art:

| Tier | Capacity |
| --- | --- |
| 1. The Lot | 50 to 150 |
| 2. The Club | 150 to 600 |
| 3. The Amphitheater | 600 to 2,500 |
| 4. The Festival Grounds | 2,500 to 25,000+ |

### Consequences

- The arena or stadium tier is cut; the festival grounds are the end state. GDD sections 1, 3, 5, 6 and 9 follow this.
- `ROADMAP.md`, when it starts, has four career phases, and the art needs four venue looks.
- The first playable's Oak St. Lot was permitted for 300 and its artist drew 150 to 260, above the Lot's ceiling of 150. Phase 3 retuned tier 1 (2026-10-01): the permit is 150, the draw 75 to 130, and every per-person and money value was halved, so every balance verdict still passes and the worked example halved with it. Version 1 saves convert to the new scale (`SAVE_FORMAT.md`).

## CT-DEC-10: The Lot career

- Date: 2026-10-01
- Status: Proposed (built in Phase 4 so it can be played; every value is in `data.mjs`, and Dave may change any of them)
- Owner: Dave Robertson
- Affects: booking, relationships, progression, the balance simulator ([RULES.md](RULES.md#the-lot-career) R-19 to R-21)

### Context

Tier 1 was one night. The GDD's career needs a run of shows on the Lot with a reason to care about each act, and an open balance question needed an answer: the door deal pays more than the guarantee on almost any single night at the fair price. Prototyping in the simulator showed that with only a sellout, reputation and cash goal, the door-only habit reached the Club fastest (median 3 shows against 6), so relationships did nothing.

### Decision

1. **A roster of three fictional acts** (`ROSTER`): Gravel Hymnal (folk, small and cheap), Sodium Arcade (indie rock, the first playable's act) and Juniper Switchboard (funk and soul, the biggest draw). The first show always offers Sodium Arcade and one more; later shows offer two of the three, chosen by the seed.
2. **Terms follow the relationship.** Each point takes 0.5% off the ask and adds 0.5% to the draw. At a relationship of −20 or below an act only plays for a guarantee. Juniper Switchboard is guarantee-only: an established act that never plays for the door, which also means a promoter needs cash before booking the act most likely to sell out the Lot.
3. **The Lot goal unlocks the Club:** one sellout of the Lot, venue reputation 60, $6,000 in the bank, and one act at a relationship of +20. A guarantee builds it by +5 a show. A door deal builds it faster when the act's share beats its ask and wears it down when the share falls well short (R-17): on the suggested layout the share never reached the ask in the paired comparisons, and on the budget layout it did on about 38% of door shows. The unlock stays once earned.

   *Correction, 2026-10-01 (after the Phase 4 merge):* this item said the +20 relationship is one "which only fair guarantees build". That was wrong. R-17 scores what the act is paid against its quoted ask whatever the deal, so a door deal that pays above the ask builds more than a guarantee. The rule is unchanged; only this description was corrected. The decision stays Proposed.
4. **A bad night does not end the career.** Next show is open after any settlement unless cash is below the cheapest show the next acts on offer will take ($1,025 on a door deal; more when both want a guarantee). Start over is always open and begins a new career with only the layout kept.

### Consequences

- In the simulator (300 seeds, up to 12 shows), careful play reaches the Club on 100% of seeds in a median of 7 shows (never fewer than 5), and careless play (first offer, door when allowed, suggested layout, free responses) on about 42%. Every act gets booked, and no careful career runs out of money. These are verdicts in the balance baseline, so a tuning change that breaks them fails CI.
- The relationship now matters across a run, which answers the single-night door-deal question without changing the single-show rules or the worked example.
- No save version bump: `booking.terms` and `unlocks` are optional fields with defaults, so a version 2 save from Phase 3 keeps playing exactly as it was booked.
- The careful strategy always prefers the budget layout at the Lot's scale, which suggests the light tower and the medium PA are rarely worth their cost on the Lot. Left as is for now; it is a balance question for Dave.

## CT-DEC-11: Rooms after the Lot

- Date: 2026-10-01
- Status: Proposed (built so it can be played; every value is in `data.mjs`, and Dave may change any of them)
- Owner: Dave Robertson
- Affects: the Club, the Amphitheater, the Festival Grounds, Sandbox, one scenario ([FUTURE.md](FUTURE.md), [WORLD.md](WORLD.md))

### Context

[FUTURE.md](FUTURE.md) listed gates before Phase 5, including a playtest sign-off and accepting CT-DEC-10. Those gates are still open for a public release. The build on 2026-10-01 was an explicit request to implement the planned phases anyway, keep `noindex`, and leave the hub card off. This decision records the calls that file left open, so the code is not an unspoken change.

### Decision

1. **The Club is a grid**, the same builder as the Lot. Not a fixed floor plan, and not both.
2. **The Lot stays bookable** after the unlock. Each room keeps its own layout. Offers, the permit and the goal do not reset when the player changes rooms.
3. **House PA.** Fathom Hall, Loam Shell and Split Acre have a house rig (`housePa: 'M'`). A rented PA is optional there and costs nothing when it is not placed. The Lot still rents one.
4. **Pillars.** Fathom Hall has four pillars. They occupy tiles and block sightlines with the same overlay as a restroom.
5. **Loam Shell.** 400 seats sell first, at their own price, then the lawn. A hold is 1, 2 or 3 nights. Each night has its own attendance, incident and sheet. Reputation and the relationship move once, on the last night. Each night charges its upfront cost again. A curfew is an incident on the shell and on the grounds, not on the Lot.
6. **Split Acre.** A second stage is a door-deal opener capped at `secondCap` (500). The site is not charged twice. A sponsor deal pays `SPONSOR_PAY` before doors and the ask is still paid to the act. Broadcast pays `BROADCAST_PER_HEAD` per head at settlement. The career is complete when the festival goal is met, and another day can still be booked.
7. **Goals** are `CLUB_GOAL`, `AMP_GOAL` and `FEST_GOAL` in `data.mjs`. They are not invented in the client.
8. **Modes.** Sandbox starts with `SANDBOX_CASH`, every room open, and no cash gate. The one scenario is a wet Lot: the suggested layout, `SCENARIO_CASH`, and rain forced.
9. **Saves stay on schema 2.** The new fields are optional. A Lot save from before this phase still plays. `normalizeState` fills the defaults.

### Not in this pass

A ticketing platform, a real slope (the shell is a grid with seats, not a hillside model), cancelling a remaining night, owning gear, a calendar, crew skills, Challenge and Endless. The Lot's numbers and the balance baseline are unchanged. The new tiers have engine tests and no simulator verdicts in CI yet. Art is a floor tint on the same prop sprites, not four venue looks. `noindex` stays, and there is no hub card, until Dave signs off the first playable.

### Consequences

- Name checks for the new acts and rooms are in [WORLD.md](WORLD.md). Cinder Meridian is a real act and is not used. Relay Hall was too close to Relay Town Hall. Marrow Shell was too close to the band Marrow.
- The cheapest Lot show is still $1,025. Careful Lot careers in the baseline are unchanged.

## CT-DEC-12: HUD layout

- Date: 2026-10-01
- Status: Accepted (Dave, 2026-10-01: every recommendation in [HUD.md](HUD.md) section 9, with the minimap deferred and kept on the roadmap)
- Owner: Dave Robertson
- Affects: the client layout (`index.html`, `styles.css`, `game.js`) and the board camera (`board.js`); not the rules, the engine or saves

### Context

The board is a column beside a long panel. The lot covers 8.6% to 24.3% of the window at desktop sizes and 7.8% on a phone, and most phases scroll the page ([HUD.md](HUD.md) section 1).

### Decision

1. **The board fills the window** in every phase, and a camera fits the lot to the space the HUD leaves, with zoom and pan.
2. **A corner HUD.** Panels anchor in the four corner triangles the lot's diamond leaves empty, under a slim top strip. In Build and Show they cover no more than 2% of the lot at the default zoom.
3. **Sheets for forms and documents.** Book, Promote, Settle and Done open a sheet on the right over the dimmed map, and the lot re-fits beside it.
4. **Phones** get a compact strip, the board on top and a bottom sheet, within [CT-DEC-04](#ct-dec-04-platform).
5. **Kept:** every rule, the engine, saves, the smoke rail's selectors and hooks, the production-desk look, and the interaction rules in `ART_DIRECTION.md` section 5.

### Settled on 2026-10-01

Dave accepted all seven recommendations in [HUD.md](HUD.md) section 9:

1. A corner HUD, not a docked drawer.
2. Sheets open on the right.
3. The mouse wheel zooms.
4. The MixMash nav keeps hub and mute in the top strip; fullscreen and the GitHub link move into the menu.
5. Phones get a bottom sheet.
6. **The minimap is deferred**, and it stays on the canonical roadmap as step 7 of the HUD build order ([ROADMAP.md](ROADMAP_HISTORY.md#hud-layout-ct-dec-12)).
7. Near-opaque floating backplates join the production-desk look.

### Settled on 2026-10-02: panels never scroll

After step 2 shipped, Dave asked that the panels not scroll either. He agreed to all five recommendations ("I agree with your assessment"), recorded in [HUD.md](HUD.md) section 9:

8. No panel scrolls at 1024 × 700 and up; the smoke rail enforces it.
9. The settlement opens in its own wide window.
10. Deal explanations and introductions show on the first show only, then behind an info button.
11. Show history gets its own window, the only one allowed to scroll.
12. Phones get tabs in the bottom sheet.
13. This is built inside steps 3 and 4.

### Consequences

- The build order is in [HUD.md](HUD.md) section 10 and [ROADMAP.md](ROADMAP_HISTORY.md#hud-layout-ct-dec-12). Step 1, the board camera, is next.
- The done criteria in [HUD.md](HUD.md) section 11 are checked by the smoke rail as each step lands.

### Evidence and links

- [HUD.md](HUD.md), with four mockups in `docs/hud/` laid over real board captures

## CT-DEC-13: Research and upgrade progression

- Date: 2026-10-03
- Status: Proposed (Dave requested an Age of Empires inspired research/unlock design; the detailed mechanics below are recommendations, not accepted tuning or implemented behavior)
- Owner: Dave Robertson
- Affects: career progression, production, guest services, staffing, security, venue development, future economy and saves

### Context

The career currently unlocks rooms through show milestones. The GDD lists later production, staff and facility systems without a shared mechanism for choosing which capability to develop next. Dave asked to expand gameplay dynamics with research unlocking production systems, bars, restrooms, vendors, door staff, security and venues.

### Proposed decision

1. Keep the four tiers in CT-DEC-09. They expose research bands without replacing the current venue goals or removing existing room access.
2. Use the eight branches and cross-branch prerequisites in [RESEARCH.md](RESEARCH.md). Research teaches procedures or opens supplier/installation options; equipment, staff and infrastructure still need deployment and funding.
3. Use cash, cumulative department experience and initially one development slot. Eligible settled nights advance research; no real-time waiting. Knowledge persists across the career, installed works stay with the venue, and show configurations remain booking-specific.
4. Offer meaningful specialization through costs, dependencies and operating constraints. Baseline sanitation, security, accessible provision and exits are available from the start. No upgrade grants unlimited service or removes occupancy limits.
5. Start with an opt-in Lot experiment: Patch standards, Service training and Admission lanes. Keep the current rules, balance baseline and doors experiment unchanged when research is off. Extend only after accounting, persistence, strategy comparisons and player understanding are validated.
6. Treat ownership, permanent works and a transaction ledger as dependent proposals. Research spending must not silently become an artist-deductible show expense. Write exact rules, costs and save compatibility before implementation.

### Consequences

- [RESEARCH.md](RESEARCH.md) owns the proposed mechanics, tree, UI and acceptance criteria; [GDD.md](GDD.md#research-and-operational-development-proposed) summarizes the design and [ROADMAP.md](ROADMAP_HISTORY.md#research-and-upgrades-proposed-development-track) scopes the possible slices.
- CT-DEC-10 and CT-DEC-11 keep their existing statuses. Previously unlocked venues and current facilities are not retroactively research-gated.
- The organizational research tree extends the earlier future-plan scope. It does not require an individual employee skill tree, new renderer or individually simulated crowd.
- This documentation does not change code, tuning, schema, service-worker behavior or public-launch status. Values and human playtest acceptance remain open.

## CT-DEC-14: Expansion sequence

- Date: 2026-10-04
- Status: Accepted (Dave selected D1 A: “3D Lot prototype first, then live operations”)
- Owner: Dave Robertson
- Affects: sequencing of [FB-01](FEATURE_BRIEFS.md#fb-01-continuous-orbit-and-camera-presets) and [FB-04](FEATURE_BRIEFS.md#fb-04-live-arrivals-and-temporary-staffing)

### Decision

Lead with a bounded 3D Oak St. Lot prototype, then the live arrivals and temporary staffing slice. Ordinary phone/layout defects remain independent work. This records milestone order, not approval of the renderer's art treatment, crowd model, performance thresholds, later research or ownership scope. At the time of D1 acceptance those remained open. D3–D5 were subsequently accepted in CT-DEC-15 through CT-DEC-17 and D2 B in CT-DEC-18; D6–D11 were subsequently selected A under delegated authority in CT-DEC-19. Existing saves, balance and public-release gates are unchanged.

### Consequences

The first prototype should prove camera movement, picking and engine parity before expanding to all venues. Gameplay-depth work follows that proof. Feature briefs are specifications for review, not claims of implementation or blanket execution authorization.

## CT-DEC-15: Crowd model

- Date: 2026-10-04
- Status: Accepted (Dave: “accept A for d3 d4 d5”; D3 A)
- Owner: Dave Robertson
- Affects: [FB-03](FEATURE_BRIEFS.md#fb-03-crowd-service-behavior), FB-04 and subsequent service features

### Decision

Simulate aggregate service demand, queues and outcomes; animate representative people from those real totals. Do not give every attendee a saved individual AI/path model. Visuals must explain service state without inventing attendance, purchases or departures. This extends CT-DEC-02's aggregate-crowd principle to service behavior; D2 still owns art treatment.

### Consequences

Animation and camera changes cannot alter money or service results. Specify cohorts, service rates, patience, deterministic timing and save compatibility under FB-04 before implementation. A representative figure may stand for several guests; expose the ratio when relevant. This accepts the model, not completed crowd behavior or balance values.

## CT-DEC-16: Select and safe removal

- Date: 2026-10-04
- Status: Accepted (Dave: “accept A for d3 d4 d5”; D4 A)
- Owner: Dave Robertson
- Affects: [FB-07](FEATURE_BRIEFS.md#fb-07-select-mode-and-safe-removal), controls and screen flow

### Decision

Add an explicit Select tool. Escape closes an open dialog first; otherwise it cancels placement or bulldozing and returns to Select. Single-object removal uses existing undo without a confirmation dialog; bulk Clear asks once before changing the layout. Reuse the existing 50-step history, including one undo step per bulldozer gesture.

### Consequences

Selection must not place or remove objects. Preserve keyboard, pointer and touch access, editing shortcuts and focus after deletion or cancelled dialogs. Existing shipped controls stay documented as implemented until FB-07 lands; accepting this behavior does not claim it is already in the game.

## CT-DEC-17: Performance acceptance

- Date: 2026-10-04
- Status: Accepted (Dave: “accept A for d3 d4 d5”; D5 A)
- Owner: Dave Robertson
- Affects: [HUD performance](HUD.md#6-performance), roadmap step 6 and the [performance contract](FEATURE_BRIEFS.md#performance-and-delivery-contract)

### Decision

Use stable CI regression scenes plus declared real-device targets of 60fps for the desktop tier and 30fps for the low-power tier. Fix measurement thresholds after representative baselines. This supersedes the earlier absolute headless p95-under-16ms requirement as the sole design acceptance criterion; headless timings remain regression evidence, not proof of physical-device frame rate.

### Consequences

Record device/browser, scene/save/seed, crowd size, resolution/DPR, warm-up, sample length and foreground state. Establish a repeatable runner baseline and explicit regression limit; the suggested 20% alert is still a proposal. Translate the accepted frame-rate targets into documented frame-time/stall criteria before signing off. Device roster, sample protocol and exact statistical limits remain to be specified; none has passed by this approval. Existing checks remain until a tested replacement is delivered. No CI workflow, renderer or quality setting changes in this documentation update.

## CT-DEC-18: Realistic 3D art direction

- Date: 2026-10-04
- Status: Accepted (Dave explicitly selected “Choose B — more realistic 3D”; D2 B)
- Owner: Dave Robertson
- Affects: [FB-01](FEATURE_BRIEFS.md#fb-01-continuous-orbit-and-camera-presets), FB-02 and [ART_DIRECTION.md](ART_DIRECTION.md)

### Decision

Use more realistic 3D as the visual target: closer-to-life venue and equipment proportions, detailed materials, people, clothing and convincing lighting that hold up in closer camera views. Both art options supported continuous 360° movement; this selects the visual treatment, not a different simulation model. D3 remains aggregate service simulation with representative animated guests.

For the new 3D renderer, this replaces the earlier isometric pixel-sheet production direction in CT-DEC-02. It does not change that decision's engine separation or require a particular framework or engine. The existing 2D artwork remains the playable implementation until a replacement passes its acceptance checks.

### Consequences

Start with the Lot under CT-DEC-14. Define and review a representative realistic art sample and renderer contract before expanding the asset set: consistent scale, ground contact, materials, lighting, selection readability and close-view detail. Technical placeholder geometry may establish integration, but is not final art acceptance. Validate source/provenance and runtime before reusing the supplied archive; its simplified models are reference/prototype material, not automatically the chosen final look.

Meet CT-DEC-17's accepted performance model; realistic styling does not waive device targets or establish a budget without measurement. If quality and measured performance conflict, evaluate and document a concrete trade-off under CT-DEC-19’s delegated authority while preserving the realistic direction and measured device targets. Existing saves and economy remain unchanged; CT-DEC-19 settles D8 library disposition and D11 launch sequencing while retaining release gates. No asset purchase, commissioning, deletion or implementation completion is implied by this design choice.

## CT-DEC-19: Delegated milestone decisions

- Date: 2026-10-04
- Status: Accepted (Codex selected D6–D11 A under Dave’s explicit instruction to make decisions autonomously and stop asking again)
- Owner: Dave Robertson
- Decider: Codex, under delegated authority
- Affects: [decision packet](DECISION_PACKET.md), FB-02, FB-04, FB-05, FB-06, art retention, progression evidence and public promotion

### Decision

| Choice | Selected scope | Rationale |
| --- | --- | --- |
| D6 A | Three-project Lot research pilot after live services are measurable: Patch standards, Service training, Admission lanes | Research benefits need actual service constraints. Specify costs, durations and save compatibility within this scope before implementation. |
| D7 A | Rentals for the first live-show slice; ownership and career ledger afterward | Prove show-level consequences before adding persistent inventory, migration and accounting. |
| D8 A | Inventory provenance now, retain existing sprites through the prototype, archive unused art after replacement acceptance | Preserve the working renderer and traceable source history while the realistic replacement develops. No asset deletion or purchase is part of this decision update. |
| D9 A | Keep Lot numbers experimental; run paired strategy tests and a human career before accepting the tuning | Current simulation evidence does not establish enjoyable career balance. CT-DEC-10 remains Proposed by deliberate choice. |
| D10 A | Keep implemented later-room mechanics experimental while venue art and tier-specific tests develop | Avoid treating implemented behavior as proven design. CT-DEC-11 remains Proposed by deliberate choice. |
| D11 A | Public promotion follows the realistic 3D Lot, live-operations pilot and existing release gates | Present a coherent playable scope with provenance, technical and human acceptance evidence. |

### Authority and consequences

Dave delegated decision making; Codex selected these options. Do not attribute six literal A answers to Dave. D1–D11 are settled; do not present them again as unanswered choices or approval requests. Make subsequent routine product and implementation decisions autonomously within the accepted scope and record material trade-offs. Resolve research values, ledger rules and measurement criteria through scoped briefs and evidence rather than another product questionnaire.

CT-DEC-13’s broader research tree remains Proposed; D6 accepts the bounded pilot and sequence, not every branch or unmeasured value. CT-DEC-10 and CT-DEC-11 retain Proposed status because D9 and D10 deliberately require evidence. Those statuses are no longer unanswered selection questions. CT-DEC-14 through CT-DEC-18 remain accepted.

This update records decisions; it does not implement the pilots or certify unperformed human/device tests. Archive rights, renderer parity, real-device measurements and human acceptance remain evidence requirements. Obtain available evidence, use owned or independently authored alternatives where reuse rights cannot be established, and report exact missing evidence without reopening settled product choices. Public visibility remains gated under D11.

## CT-DEC-20 Live service pilot rules and compatibility

**Status:** Accepted for an opt-in experiment, selected autonomously by Codex under Dave's delegated phase-execution authority, 2026-10-04. This is not public-launch or human-playtest acceptance.

Use the bounded deterministic minute model in R-LIVE-01, with explicit Promote selection and a saved show checkpoint. The initial 6/36-minute arrival patterns, two-minute transfers, 12-minute patience, station-specific worker rates and one bar request per admitted guest are experimental values in data.mjs. Preserve the existing career and doors-snapshot paths when unselected. Incident responses change future arrivals/service only; real receipts replace forecasts only in the pilot. Hold all service income until one-time career settlement. Older clients require a forward fix after opt-in because they cannot interpret the checkpoint. Test paired Lot outcomes and browser/reload behavior before delivery; representative queue animation and human readability/balance proof remain separate work.

## CT-DEC-21 Measured CI regression policy

- Date:2026-10-04
- Status:Accepted engineering policy, selected by Codex under CT-DEC-19; implementation verification and device/human acceptance remain separate.
- Evidence:[full calibration and repeated hardware diagnostics](PERFORMANCE.md), calibrated source6ed7b7c, CI run37205343575; [full native HUD results](../performance/2026-10-04-native-hud.json) at aa5f6a3.

Compare a pinned calibrated revision and the candidate sequentially on the same CI runner with the same browser, rendered fixtures and quality. Require all18 full windows per revision, audit the raw evidence, and compare median-of-three per scene/viewport. Frame mean/p95 may increase by the larger of25% or8ms; CPU submission p95 by the larger of50% or1ms. These exceed observed within-calibration variation and tolerate measurement noise while flagging substantial regressions. They are not device frame-rate thresholds and do not automatically accept a new baseline. Recalibration is explicit when browser, fixture, camera/reporting or quality changes.

Prove the gate with20ms of actual isolated-harness CPU work and require numeric rejection of valid full samples. Do not equate a flag, invalid evidence or a quick sample with slowdown detection. Existing correctness checks remain mandatory. Full live paired/fault proof is still pending at this decision revision.

The native full client records47.58–59.98Hz across six valid windows; retain every result and exact engine-state replay. It does not meet a claim of sustained60fps. Coalesce application camera/scene updates into one scheduled render without reducing quality; keep standalone rendering synchronous for stable contracts and measurement semantics. Fewer renders prove less submitted work; only repeated measured evidence can support a cadence claim. Thermal/shared-host noise, low-power/phone and human acceptance remain separate.

## CT-DEC-22 Fixed scenery editing and legacy compatibility

**Status:** Accepted engineering policy, selected by Codex under CT-DEC-19 on2026-10-04. Technical previews do not establish human art approval or public-launch acceptance.

Extend the explicit preview one room at a time from existing venue metadata. Fathom Hall uses its20×14 grid, four pillar tiles and medium house PA, with a cutaway roof/edges for management visibility. The engine remains authoritative for capacity, services and money. Fixed opaque scenery prevents pointer selection/removal of objects behind it, while keyboard/list inspection remains available.

Browser verification exposed a pre-existing inconsistency: pillar tiles reduced usable floor and blocked sightlines but new equipment could overlap them. Reject such new placement/replacement commands and use the same rule for the ghost. Preserve normalization, existing layouts and historical evaluation to avoid silently removing gear or changing older show outcomes. A legacy conflict can be removed normally; unrelated safe edits remain possible. No save fields or schema changes.

Loam Shell extends this policy in FOH-V02r2: its cutaway shell stays behind the build area, and seating/lawn floor guides are expressly illustrative and pick-through. The engine's400 aggregate seats do not imply a newly calibrated physical seating plan. No build restriction, capacity or save change is introduced.


## CT-DEC-23 Zoomed site overview

- Date: 2026-10-04
- Status: Implemented under Dave's autonomous execution direction and CT-DEC-19; delivery and performance/device acceptance remain separately verified.
- Scope: FB-08 and HUD step7 for Split Acre.

Zoomed side-stage and arbitrary-yaw views remove much of the main yard from view, so retain the planned desktop overview. Derive the visible ground from the active renderer: clip the perspective frustum to the site plane and floor regions, rather than showing a misleading rectangle at low pitch. The map rotates with the view, has pointer and keyboard pan controls, preserves zoom and carries no saved state. Fit and phone layouts hide it; compact windows hide it when no unobstructed HUD margin fits. Other venues keep their current navigation. No gameplay, physical scale or final art policy changes.

## CT-DEC-24 Outdoor curfew timing

Status: Accepted implementation decision by Codex under Dave's autonomous execution direction and CT-DEC-19,2026-10-04. Delivery and device acceptance are separately verified.

New Amphitheater/Festival bookings carry optional version1 set timing. Doors19:00, set20:12–23:00; obey ends at the seeded curfew minute, appeal costs the existing$400 and ends five minutes later, capped at23:00. Uniform scheduled walk-up demand is multiplied by elapsed admission time. Bar income is multiplied by the played fraction of the168-minute set and rounded once. All presales and guarantees remain paid; door artists receive the usual net-ticket share. This is an aggregate outdoor rule, not the Lot's individual arrival queue. Unmarked saves retain their exact arithmetic; invalid optional terms preserve money/history and disclose lost timing authority.

## CT-DEC-25 Included Club lighting

Status: Accepted implementation decision by Codex under Dave's autonomous execution direction and CT-DEC-19,2026-10-04. Release proof remains separate.

New Club bookings select the version1 room profile. The medium house PA retains250-person sound supply; rent includes house lighting. A placed light tower remains an optional$175 rental with8kW draw and no duplicate lighting bonus. The60kW equipment budget continues to cover placed equipment, consistent with the existing included PA. Keep the existing pillar/sightline rules and360 permit. Suggested layout omits the redundant tower only for marked bookings; existing layouts/caches and unmarked saved arithmetic stay intact. Imported derived coverage/cost fields confer no benefit; malformed optional source preserves paid money/history with recovery feedback. Club scale and career verdicts follow as separate acceptance.

## CT-DEC-26 Tier simulator acceptance

Status: Accepted validation decision by Codex under CT-DEC-19,2026-10-04; verdicts are measured separately.

Use100 deterministic ordinary-career seeds, preserve the existing Lot baseline, and require90% careful later-tier progression within20 Club shows,12 Amphitheater holds and8 Festival days. Exercise at least five Club shows with carried state, each hold length, cancellation, stage/site/cash conservation and booking after completion. Careless Club play must not unlock on every seed. Strategies use public ranges before doors and only visible incidents afterward. Record all failed seeds and cohort limits. Do not tune thresholds after observing the cohort or call missing Festival infrastructure complete. Physical/human acceptance remains independent.

Amended by Dave, 2026-10-12 ([CT-DEC-36](#ct-dec-36-venue-scale-bars-and-restrooms), D16): the careless-play guard now reads "Careless Festival play must not unlock on every seed." The Club Suggested layout meets its amenity guideline, so careless Club play unlocks on every seed; the other requirements and limits are unchanged.

Tier cohort clarification: both later-tier strategies earn the Lot unlock with the same existing careful plan, then diverge at Club. The ten-seed diagnostic showed that carrying only survivors of careless Lot play selected unusually strong starting reputations. Matched, genuinely earned starts isolate later-tier choices without injecting money or unlocks; the original Lot report retains its own careless cohort. The declared thresholds and show limits are unchanged.

## CT-DEC-27: Festival touring support on the existing grid

Status: Accepted implementation decision by Codex under Dave's autonomous execution direction and CT-DEC-19,2026-10-04. Implementation and release evidence remain separate.

Choose **A: placeable touring requirements** over B: fixed scenery or C: a new VIP ticket market. New marked Festival bookings require a4×3 VIP deck (600 rental,2kW) and6×3 bus compound (900 rental,6kW); one of each, both movable with existing rotation/undo rules. Their footprints and obstruction make placement matter. Charge both once as shared-site costs and allocate to the two stage accounts using existing conservation. Do not invent extra admissions or a VIP revenue bonus. Preserve every unmarked booking and paid save. Suggested layout adds the fixtures only for marked terms. The supplied prop references inform source-authored technical models; they do not establish human acceptance or change D2 B.

## CT-DEC-28: Representative guest poses

**Status:** Accepted presentation decision by Codex under CT-DEC-19, 2026-10-04.

Moving service representatives use a restrained opposing hip/shoulder gait; queued representatives use planted legs and relaxed arms. The pose consumes existing movement/zone/time only. Keep the same authored geometry, material instance batches, representative count, routes and all engine/save/accounting rules. Reduced motion keeps a static pose. This completes a bounded sample movement task; it does not establish final realistic-art, physical calibration or device-performance acceptance.


## CT-DEC-29: Source-authored sample surfaces

**Accepted 2026-10-04 by Codex under Dave's CT-DEC-19 delegated authority.** Advance the existing realistic Lot sample with bounded shared head/hair geometry and deterministic face, hair and fabric maps. Preserve guest batch counts, palettes, limb joints, representative limits, simulation and saves. Use smoother metal and distinct cloth/skin response. No downloaded assets or new dependencies are needed. This delivers a reviewable sample refinement under FOH-V01d; it does not substitute for physical calibration, device qualification or Dave's final art/camera acceptance.


## CT-DEC-30: Source-authored guest anatomy

**Accepted 2026-10-05 by Codex under Dave's CT-DEC-19 delegated authority.** Refine the existing guest silhouette with shaped chest/waist/shoulders, rounded sleeve caps and tapered arms/legs. Keep sixteen shared part batches, all existing animation pivots, reference height, palette, ground contact and representative limits. Use source-owned indexed geometry with a bounded vertex budget; no new textures, imported art or dependencies. This addresses the concrete model12 close-view anatomy gap under FOH-V01e without changing routes, simulation or saves. Final realistic style, physical calibration and supported-device acceptance remain separate.

## CT-DEC-31: Projected guest detail

**Accepted 2026-10-05 by Codex under CT-DEC-19 delegated authority.** Keep model14 anatomy and surface detail for close guests. Small figures use the same authored contours, sculpt, materials, joints and poses with fewer radial/sphere subdivisions. Select by conservative projected physical pixel size with80px promotion and64px demotion hysteresis; never by frame rate, runner identity or benchmark detection. Each guest belongs to exactly one detail level. This extends CT-DEC-30's sixteen shared parts into two sets of sixteen instanced batches, bounded at32 allocated batches; attendance and representative limits do not change. Camera-only, resize/DPR and pose updates must refresh detail and shadows correctly. Final art, native/device performance and physical calibration remain separate gates; retain the unchanged paired CI baseline and limits.

## CT-DEC-32: Settlement summary and authoritative ledger

**Accepted 2026-10-06 by Dave through the supplied Front of House Settlement Redesign plan.** Settlement opens on a presentation-only Summary derived from the existing result: one promoter result, attendance, satisfaction, one generated verdict, one strongest dimension and one priority. Exact accounting and receipt links remain authoritative in four contained Ledger pages: Revenue, Costs, Deal and Crowd. The fixed footer carries reputation, relationship, cash after signing and one **Sign & Continue** action. Signed settlements reopen read-only in the same design. Preserve settlement formulas, one-time signing, held-run flow, saves, balance and public APIs.

## CT-DEC-33: Default 3D view and independent 0.x releases

**Accepted by Dave, 2026-10-07.** Fresh sessions open in the existing 3D view.
The 2D view remains a first-class option, and an explicit 2D or 3D selection is
remembered independently of the game save. Renderer failure continues to fall
back to the playable classic board without changing simulation or saved state.

Front of House now uses its own `0.x` product version alongside the shared
MixMash package. `0.1.0` is the first explicitly numbered early-playable
release; it is not the first-ever build and does not imply 1.0, public-launch,
human, device, calibration or rights acceptance. Compatible fixes increment the
patch number; new player-facing capability increments the minor number while
the product remains in `0.x`. Save schema and service-worker cache versions are
separate compatibility and delivery contracts and only change for their own
reasons. Each numbered release gets dated release notes and an immutable
`front-of-house-v<version>` tag after the exact deployed merge is verified.

## CT-DEC-34: Playtest clarity before system expansion

**Accepted by Codex under Dave's autonomous execution direction and CT-DEC-19,
2026-10-07.** Apply the handwritten playtest feedback in bounded order. First,
clarify the current show cost, guide the first booking toward the editable
Suggested layout and limit placement tiles to Build. Keep the established
Book → Build → Promote → Show → Settle loop; do not silently skip Build or add
rules to solve an onboarding problem.

Reconcile the remaining notes against shipped systems before expanding them:
continuous orbit, multiple venues, representative crowds, equipment
purchase/rent, room profiles and several deal types already exist. The next
candidate is a producer/advisory desk derived from existing venue-health
evidence. Open world, cutscenes/story, alternate event uses, calendars,
additional deal formulas, contest mechanics and individual band/crowd
simulation remain separately scoped proposals. Background treatment must be
source-owned or have verified redistribution rights. This decision authorizes
the bounded presentation patch, not every brainstormed system or full-launch
acceptance.

## CT-DEC-35: Explicit Advisory desk from existing evidence

**Accepted by Dave, 2026-10-09.** Implement the recommended FOH-U05 desk after its PR140 brief. Use functional Overview, Ticketing, Talent and Operations pages, explicit check-in and one deterministic current priority. Review routes to the existing control or receipt and returns focus. Forecasts remain forecasts; Show reveals only observable incidents/services; signed results are Last show and reopen read-only.

Keep this a presentation layer with no new economics, simulation, staff entity, payroll, portraits, proactive interruption, manager relationships, saved desk state or public API. Broader staff/story/calendar/open-world/deal proposals remain separate. Existing settlement and game rules remain authoritative. Version0.2.0 follows the new-capability policy in CT-DEC-33; cachev76 and save schema2 are independent. Separate PR141 engine/save QA remains under its owner. Automated delivery does not accept physical devices, human review, calibration or rights.

## CT-DEC-36: Venue-scale bars and restrooms

**Accepted by Dave, 2026-10-12**, in answer to D13–D15 after he reported that "the bathroom logic and bar logic seem a bit flawed". The Lot's service rates (one bar per 125 guests, one restroom unit per 40) applied at every venue, so a sold-out Split Acre could never meet its amenity guideline and Loam Shell could not meet it at full capacity.

- **D13 = C:** add festival-size objects rather than per-venue rates, density scaling or a text-only fix. A Bar tent (3×2, serves 1,000, $500 plus 6 bar staff, 4 kW) and a Restroom block (2×2, serves 500, $600) add to the existing supply. Small-unit rates and every existing layout's result stay unchanged.
- **D14 = C:** update the Suggested layout of every venue above the Lot to provide its guideline supply.
- **D15 = A:** offer the new objects at Loam Shell and Split Acre. Fathom Hall keeps small units; its Suggested layout gets as close as its floor allows without losing capacity (about 94%).
- **D16 = A:** with the new Suggested layouts, careless play in the 100-seed tier cohort unlocks Fathom Hall on every seed (was 69), Loam Shell on every seed (was 69) and Split Acre on 91 (was 66); careful play is unchanged. Rather than keep a weaker Club layout or drop the guard, CT-DEC-26's careless-play guard moves from the Club to the Festival. Difficulty for Fathom Hall and Loam Shell that comes from player decisions rather than a weak Suggested layout is a separate follow-up.

Scope and acceptance are in [FOH-V02b16](FEATURE_BRIEFS.md#foh-v02b16--venue-scale-bars-and-restrooms). Object values are experimental gameplay values in `data.mjs`. This is new player-facing capability, so it takes the next minor version under CT-DEC-33; save schema 2 is unchanged. Human balance review, final art and device acceptance remain separate.

## Homepage visibility sign-off (2026-10-05)

Dave approved HOME-02 A and explicitly signed off the first playable for the
MixMash homepage. List Front of House as **Early playable**. This supersedes
the historical no-hub-card hold, including that portion of earlier phase notes.
Keep `noindex` and the sitemap exclusion unchanged. This does not approve
search indexing or certify separate final-art, hardware or performance gates.

## Performer presentation (2026-10-18, Accepted)

Under Dave's direct instruction and CT-DEC-19 autonomy, retain existing act illustration palettes and lineup sizes as cosmetic identities. Use compact source-authored 3D ensembles plus matching classic sprites, with instrument silhouettes and reduced-motion support. No artist attributes, simulation, rules or saved fields change. This is a visual patch, not acceptance of final human art quality or physical-device performance.

## CT-DEC-37: Conditional early access and retained single-player replay

**Accepted by Dave, 2026-10-19**, through the global decision-table **D9 (FOH launch)** and his explicit confirmation, "Approve them, subject to listed conditions." Global D9 is not the local decision packet's D9 or D12; the semantic mapping below identifies each affected local item.

- **Early access:** approve promotion only after the referenced launch prerequisites ("items 7-8") are verified. The source aggregation identifies the FOH manual desktop and real-phone Book-to-Done playtest with a midway reload, career review and dated visual sign-off, and the legacy-image/3D-archive source and licence evidence. Its displayed section numbering restarts, so the original numbered 7-8 reference remains to be reconciled before launch. No promotion, public indexing or outreach is performed by this decision record. Existing noindex and sitemap controls remain unchanged.
- **KI-01 and KI-14:** accept the documented incident-stakes and performance limitations as known issues for conditional early access. This is risk acceptance, not a retune or a claim of measured device/performance qualification. Preserve the original failed measurements and remaining physical-device, readability and calibration evidence.
- **KI-02 and KI-03:** defer the Lot deal and Suggested-layout balance decisions until after the manual playtest; do not retune now.
- **Seeded replay:** allow it. This resolves **local D12 = A / FOH-QA-013** by its exact subject: keep seeded nights reproducible and permit restoring a save code to try a different response. Do not reseed on reload/import or lock imports/tab changes. Existing one-time settlement and no-cash-duplication safeguards remain authoritative. The only needed implementation in this slice is explaining the existing behavior in the manual.
- **Festival entry:** choose more gates in the Suggested Split Acre layout. This accepts that narrow option from FOH-FLOW-01; it does not approve a new plaza object, per-venue gate-rate changes, new economics or unrelated flow mechanics. Layout placement and capacity validation remain implementation work, not delivered by this decision. **Delivered in 0.9.0 (2026-12-15), after Dave reconfirmed D12 = A and the gates that day:** the Suggested layout (`FEST_STARTER`) has 20 gates along the south boundary (x 10 to 29), so `GATE_RATE × DOORS_MINUTES` covers the 6,000 permit; each gate adds one door staffer. The cheapest layout keeps one gate.

Ownership at the source review (`45227d9`): open PR177 owns NEXT_STEPS, KNOWN_ISSUES, QA_AUDIT and its locked-room normalization changes. This slice leaves those files and runtime untouched; their older D12/FLOW01 pending labels must be reconciled by the current owner against this accepted ruling. PR176 remains delivered at `b5f46da` with its final and postmerge CI, Pages and hosted-document proof intact. No new approval is needed for the choices above; proof and exact-file ownership remain separate gates.

## CT-DEC-38: Opening title sequence

Dave approved the eleven-second empty-lot-to-show sequence and explicitly made implementation a goal. Use the existing renderer with pinned GSAP choreography and optional synchronized sound. Source inspection confirms continuous yaw, pitch and zoom for the restrained reveal. The intro is a separate presentation scene with Skip, Replay, Continue/New game, reduced motion, mute and returning-visit behavior; no game/save-schema migration or equipment producer change. The approved storyboard is captured in FEATURE_BRIEFS.md. Synthesized sound and optional browser soundcheck avoid new media dependencies. Human audio and visual acceptance remain separate from automated delivery.

## CT-DEC-39: Lot surroundings and dusk atmosphere

**Accepted by Dave, 2026-10-23**, through the explicit request to extend the
ground beyond the fence with inexpensive gravel/grass, a service road, loading
area, trees and distant industrial silhouettes, and replace the flat grey with
a dusk gradient, horizon and restrained fog. Warm venue lighting connects this
setting to the existing opening. The fence remains the clear playable boundary.

Apply this to the Lot and its opening only. Keep existing camera controls,
logical bounds, placement, picking, saves, economy, other rooms and classic
fallback. Use source-authored static geometry and shared resources. Under
CT-DEC-19, measured rendering optimizations use baked vertex tint, a merged
scenery batch, a depth-ordered sky, ground rings omitting hidden surfaces and
scenery-only haze. Diffuse subdivided Lot asphalt retains its grid, warm light
pools and shadow reception. These are presentation choices, with unchanged
renderer regression limits and no adaptive quality or device qualification.
Compatible visual correction uses0.4.1 under CT-DEC-33; cachev89 and schema2 are
separate. Source, automated tests, merge, deployment and human/device acceptance
remain separate proof lanes.

The decorative setting uses a fixed half-dimension render target, without MSAA,
composited behind the native-resolution work area. It follows the same real3D
camera and caches between view/palette changes. The native board, equipment,
crowd, controls and shadow quality remain unchanged. This is an explicit fixed
decorative budget, never adaptive resolution or an undisclosed board downgrade.

## CT-DEC-40: Explicit expanded-scene performance calibration

**Selected by Codex under CT-DEC-18/19, 2026-10-23. Calibration qualified.**

Freeze841269997a2b4b112871b7560abf1c8670e850de as the reference for
subsequent scenery regression comparisons. CT-DEC-39 intentionally adds the
rendered exterior and fixed half-resolution decorative target absent from the
original6ed7b7c reference. This changes the scene workload and its quality
contract. It warrants an explicit calibration, not an assertion that scenery
costs nothing. Four valid comparisons against6ed7b7c failed and remain failed.
The latest fails3/18 metrics; preserve every raw artifact and source audit.

Bounded rendering alternatives did not establish an acceptable correction.
The retained appearance passed functional/viewport/camera/picking/save checks
and18 sustained Intel HD630 windows (10s warmup,30s measurement,3 repeats per
scene/viewport), approximately60fps with worst framep9516.8ms. This supports
that configuration only, not phone, full-HUD or human acceptance. The decision
accepts measured added scenery cost under delegated engineering authority; it
does not claim an optimization or a pass against the old reference.

Keep CT-DEC-21's same-host/browser protocol,18 windows per side, median-of-three
groups, frame tolerance max(25%,8ms), CPU tolerance max(50%,1ms), raw/source
audits and quality guards. Require a full paired run and full valid20ms CPU
fault run with numerical rejection before this policy qualifies for merge.
No fixture, camera, native quality, adaptive resolution or timing-limit change.
Correctness, exact-head CI/review, deployment, hosted behavior and applicable
device/human gates remain separate. The reference is frozen, not moved to
each future candidate.

FOH-PERF-01 was an unnecessary approval question given CT-DEC-19. Retire the
request without attributing optionB or any answer to Dave; preserve its options
and unanswered history. This decision is an explicit engineering selection,
not permission inferred from silence.

2026-10-23 qualification: CI39933460388 at7b7233a passes full functional,
normal comparison and valid20ms CPU-fault rejection. Independent audit verifies
54raw windows,33source digests, fixtures/statistics and exact candidate/fault
trees. Horseshoes39933468289 passes. Current delivery8a1f692 integrated via
dbf0682 without Front of House source changes; combined-head CI and release
remain pending. Old6ed comparisons remain failures; device/human proof separate.

Qualification evidence: CI39933460388 includes the full normal comparison and
valid measured20ms CPU-fault rejection; independent audit verifies54windows
and33source digests. Final source29ad882 passes full functional/mobile CI and
paired39957245252 attempt2 with independent36-window/22-source/tree audit;
Horseshoes39957245218 passes. Initial attempts remain valid failed records.
PR183 merges asbb87e31 with exact tested-tree equality; delivery CI39970727780
and Pages39970718650 succeed. All48served runtime/integration hashes and live
three-viewport scenery/camera/fence/reload checks pass. Full hosted gameplay verification passes: thirteen original hosted suites plus
a same-assertion live numbering adapter; the original local counter test also
passes. Immutable front-of-house-v0.4.1 peels to deployed merge bb87e31.
CT-DEC-33 keeps broader human/device/full-launch acceptance separate.

Second qualification (gh-pages re-check, 2026-10-23): MixMash Gamerbot's
single fault-injection dispatch CI39987286316
(https://github.com/DaveHomeAssist/mixmash/actions/runs/39987286316) re-qualified the 8412699 pin against gh-pages bc63597. The normal
pair passed all six groups (tightest: 2560x720-crowd frameP95 566.6 ms vs
645.9 ms limit; 375x812-crowd cpuP95 4.2 ms vs 5.9 ms limit), and the 20 ms
CPU fault was rejected on cpuP95 in all six groups. This is the second
qualification after CI39933460388 at 7b7233a; limits and protocol are unchanged.


## CT-DEC-41: Recovery controls before Festival tuning

**Accepted by Dave, 2026-10-25. Investigation only.**

FOH-BAL-01 option A is approved for adaptive beginner and earlier earned venue
recovery comparisons on fresh matched seeds, followed by recommendations for
explicit Festival pacing targets. Keep game balance and completion rules
unchanged. Preserve the six original policies, version 1 evidence and unanswered
D12. The bounded controls use real legal actions, public forecasts and earned
unlocks only. No engine continuation refusal may be bypassed.

See [the scoped brief](FEATURE_BRIEFS.md#balance-recovery-controls-2026-10-25)
and [recovery findings](BALANCE_RECOVERY_FINDINGS.md). Target ranges are proposals
for a later product decision, not authorization to retune or change the meaning
of career completion.


## CT-DEC-42: Show length at 1× (provisional)

**Provisional, chosen 2026-11-30 under Dave's Nov 30 execute instruction ("execute when ready"); Dave can override.**

Option A of the [implementation plan](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38): at 1× the show clock runs one game minute per real second, so a Lot night (19:00 doors to 23:00 curfew, 240 game minutes) lasts 4 minutes. Every room uses the same pace, so a room's night is as long as its timeline: 4 minutes to curfew in the Lot, Club, Loam Shell and Split Acre, shorter when an outdoor curfew ends the set early (`setTiming`). This matches the Live services trial's 1× pace. Presentation only: `SHOW_CLOCK` in `data.mjs` is never read by the engine, the save or the sims, and the balance, tier and career baselines are unchanged. Rejected for now: B (8 minutes, half speed) and C (2 minutes).

## CT-DEC-48: Show time controls (provisional)

**Provisional, chosen 2026-11-30 under Dave's Nov 30 execute instruction; Dave can override.**

Option C: Pause, 1×, 2×, 4× plus **Skip to next decision** (and **Skip to curfew** after the answer). Space pauses, [ and ] step the speed, N skips, in the show and its wind-down only; a controller's X and Y do the same there. The last speed is a device preference (`front_of_house_prefs`, `show.speed`), not part of the save. The opt-in Live services trial keeps its 1×/4×/12× clock and +5 min step until A2 folds it into the same clock. Rejected for now: A (no skip) and B (the trial's 1×/4×/12× for every show).


## CT-DEC-46: Where the festival lives (provisional)

**Provisional, chosen 2026-12-01 under Dave's Dec 1 instruction to start the festival now; Dave can override.**

Option A of the [implementation plan](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38): inside Front of House as Split Acre days and, from B2, weekends, with a module boundary (`festival-lineup.mjs`) that keeps a spin-off possible. The spin-off question is revisited at B4. Rejected for now: B (a separate MixMash game now) and C (both in parallel).

## CT-DEC-47: When the save schema changes (provisional)

**Provisional, chosen 2026-12-01 with CT-DEC-46; Dave can override.**

Option A: versioned optional markers on schema 2 until B2; schema 3 arrives with weekend editions. B1 adds only the optional `booking.festival` version 2 marker.

## CT-DEC-49: Festival B1 scope, a day with a lineup draft (provisional)

**Provisional, chosen 2026-12-01 under Dave's Dec 1 instruction ("now"); Dave can override.** Track B was planned to start after A7; Dave asked for the festival first, so B1 ships before A2 to A7 and uses only the 0.5.0 show clock from Track A.

- New Split Acre bookings (the player's Book buttons) use `festivalPolicy: 2`: `booking.festival = { version: 2, slots, sponsorPrice? }`. Each stage's last slot is its closer: the booked main act (main, 20:12 to 23:00) and the booked side act (side, 19:15 to 22:30). Main has four day slots of 75 minutes from 12:30, side three of 90 minutes from 13:00 (`FEST_LINEUP` in `data.mjs`).
- Day acts (`FEST_UNDERCARD`, fictional; bounded name check in WORLD.md) take a flat fee and have a scene, a day draw and an optional rider (`vip-deck` or `bus-compound`, the CT-DEC-27 objects). No relationship is tracked for day slots.
- Money: fees are one more shared site cost (`siteCosts.lineup`), paid at opening and allocated across stages by attendance like the other site costs. Day draw (halved by a clash or a missing rider) is added to the main act's draw before `demand`, so price, ads, presale and capacity still apply. The stage split still follows the two closers' draws.
- Crowd score: + scenes beyond the closers' (cap 4), + a matching warm-up right before each closer (cap 2), − 3 per clash (same scene, overlapping, different stages, closers included), − 1 per missing rider; applied to the shared satisfaction before bar income, result and reputation.
- Empty slots are house DJs with no fee and no effect, so a closers-only lineup settles exactly like a version 1 bill.
- The show clock plays the day from 12:00 (`festivalDayTimeline`); every rule and the incident stay in the 19:00 to 23:00 evening model.
- Version 1 bills and every sim keep their exact results; baselines are unchanged. FOH-BAL-02 (Festival pacing) stays open for A7, which will measure lineup play.
- Not in B1: multi-day editions, overnight phases, act requests beyond the two rider objects, per-stage live queues, day-slot relationships (B2 onward).

## 2026-12-08: Performance gate loosened for FOH 0.7.1 (Dave)

- Dave approved on Dec 8 2026 ("Go, loosen the gate and ship 0.7.1"), after #234's foh-regression job (CI run 48078606179) failed only on 2560x720-empty CPU p95: baseline 1.1 ms, candidate 2.2 ms, limit 2.1 ms. Every other metric was flat or faster.
- CPU submission p95 tolerance is now max(50%, 2 ms), up from max(50%, 1 ms).
- Frame p95 on the crowd groups (ids ending in -crowd) is advisory: it is still reported in the comparison JSON and printed as a warning, but it does not fail the gate.
- Frame mean stays enforced for every group, and frame p95 stays enforced for the empty groups.
- The pinned baseline 8412699, the raw/source audits, the same-host/browser protocol and the 20 ms CPU fault rejection are unchanged. The cause of the noise stays unconfirmed.

## CT-DEC-50: Festival B2 scope, weekend editions (provisional)

**Provisional, chosen 2026-12-08 under Dave's instruction to continue the roadmap; Dave can override.** B2 of the [implementation plan](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38), the schema 3 change promised by CT-DEC-47 A.

- Split Acre bookings offer 1, 2 or 3 days (`FEST_WEEKEND.days`). A 2- or 3-day booking needs the lineup (festivalPolicy 2) and held-day terms (`runPolicy: 1`, the held-night model): the same closers and the same day lineup play every day, contracts fixed at doors.
- Each day pays its full opening, as a held night does. The overnight crew (skeleton $0, standard $3,000, full $7,500; standard preselected) is chosen when a day is signed (`acceptSettlement(state, { overnight })`) and paid with the next day's opening, journaled under the show opening. It is a choice at signing, not a new engine phase.
- Carry: cleanliness and stock start at 100 and fatigue at 0. A day wears 60 cleanliness and 70 stock at a full house (scaled by attendance share) and adds 10 + 20 × share fatigue; the crew restores its amounts. Effects: up to −15 crowd score from dirt and −10 from fatigue, up to −20% draw from fatigue, and bar income scaled by stock (×0.5 when empty).
- Reputation earned on a day sets the next day's venue reputation at Split Acre; the career gets the weekend's reputation once. The side act's relationship change comes from the last played day.
- Cancel after any day: 25% of both closers' asks per unplayed day (`heldRunQuote`), no day-act fees owed.
- Save schema 3: `edition: { version: 1, days, day, carry, log }`; `migrateSave` is pure (1→2→3); damaged editions recover to a fresh carry or are removed with a notice. Older clients cannot read schema 3; the 0.4.6 save-safety backup covers a downgrade.
- APIs: `editionFor(state)`, `advanceDay(state, plan)` (preview of the next day's carry and crew cost), `weekendSettlement(state)`.
- Not in B2: camping, vendors and staff zones (B3), site scale (B4), festival brand career (B5), different lineups per day.

## CT-DEC-43: Live operations for every show

**Decided by Dave, 2026-12-15 (5:21 PM ET): A.** Live services is the default for new bookings in every room; saved shows are not converted. Option B (keep the Lot opt-in) and option C (replace and convert saved shows) were declined. This is A2 of the [implementation plan](https://app.notion.com/p/428255fc8f44812a8ff5de7dafa93b38), delivered in 0.9.0.

- **Default:** Promote's **Live services** setting starts On for a new booking in any room with a bar or bar tent; the player can turn it Off before doors and the choice is kept with the career (`promotion.liveServices`, now kept in every room). A room without a bar or bar tent keeps the aggregate show. The engine API is unchanged: `confirmPromotion` runs live only when the client asks (`services: true`), so sims and older scripted callers keep their behaviour.
- **Scale (implementation choices under the plan, Dave can override):** the Lot keeps its trial numbers exactly. Club, Loam Shell and Split Acre bring a bar crew of 2, 3 and 4 that moves between bar and admission as one team (crew × worker rates), and spread arrivals over 60 minutes (a 20-minute rush every third seed) instead of the Lot's 36 (6). A bar tent counts as 8 bars of service (`BAR_TENT.serves / BAR_RATIO`). Values live in `LIVE_SERVICES.rooms` in `data.mjs`.
- **Money (implementation choice):** only the Lot takes ticket money at the live gate (held presales, admitted walk-ups, refunds). Club, Loam Shell and Split Acre keep their own ticket rules (ticketing, seats and lawn, stage accounts); live services sets their queues, bar income and the entry and amenity parts of the crowd score.
- **Runs and weekends:** each night of a held run or day of a weekend booked live gets its own live clock. The Lot's departure, food and sanitation trial stays with its first night.
- **Save compatibility:** no schema change (still 3). `show.services` is the existing version 1 checkpoint; it may now appear in any room with a bar or bar tent, and its spec is rebuilt from the booked show on load. Lot checkpoints from 0.3 to 0.8 replay unchanged. A saved show without `show.services` stays aggregate (not converted). A saved booking still in Promote with no recorded choice opens doors live, as any new booking does. Older clients that load a 0.9.0 save with live services in another room drop the live clock and settle that show on the aggregate rules.
- **Not in this slice:** separately assignable workers per room and the `show.services.version: 2` checkpoint, one queue set per Festival stage, the Festival live-services foh-regression scene, and live-service policies in the balance, tier, career and workbench sims (they still measure the aggregate show; A7 rebaselines). A Split Acre lineup day still plays the 240-minute service clock (19:00 to 23:00) rather than the 12:00 day timeline when live.

### Q-004 build, 2027-01-02 (KI-15, for 0.11)

This finishes the list above. Dave's A ruling stands; the values here are implementation choices he can change.

| Choice | Built | Why |
| --- | --- | --- |
| Crew | The same 1, 2, 3 and 4 workers (plus staff compounds), each with a post of their own, at the same rate per worker | Totals match the old team when everyone stands together |
| Opening posts | Everyone starts at the bar; at Split Acre the crew divides between the two bars by expected crowd | The old team started at the bar |
| Stage queues | Split Acre has a gate queue and a bar queue per stage. The site's gates and bars divide by expected crowd; workers can cross stages | The layout has no per-stage gates or bars to read |
| Lineup day | A live lineup day runs 660 minutes from 12:00. A day act's share of the crowd arrives in the 60 minutes before its set; the rest arrive from 19:00 | Matches the day timeline that the non-live show already plays |
| Time to play | 11 minutes at 1×, under 3 at 4×, under 1 at 12×; Next event skips ahead | One minute a second, as CT-DEC-42 A |
| Old saves | A version 1 show keeps its version 1 rules to the end, team moves included | Replay must not change a paid show |

Balance was not tuned. In the sims, moving workers toward the longest wait earns more than leaving them at the bar in every room: see [BALANCE_BASELINE.md](BALANCE_BASELINE.md#live-services-by-crew-policy). At Split Acre the gain is small, because four workers add little to 20 gates.

## FOH-BAL-02: Festival pacing, a quality-led finale

**Decided by Dave, 2026-12-15 (5:21 PM ET): C, "finale driven by quality".** Options A (gradual pacing through Festival income and cost) and B (keep the fast finale, guidance only) were declined. Dave's choice is the explicit approval of a completion-rule change that option C required. Delivered in 0.9.1 as the FOH-BAL-02 part of A7.

- **Rule:** the Split Acre goal (`FEST_GOAL`) keeps 5,000 attending, $80,000 banked and a grounds act at +10, and adds **4 headline shows**. A headline show is a signed Split Acre show that passes (net at least $0 and satisfaction at least 60) with satisfaction at least **70** (`FEST_GOAL.headliners`, `headlineSatisfaction`; `isHeadline` in `engine.mjs`). The career completes only on a headline show, so it never ends on a retry-quality night. Each day of a weekend is its own signed show.
- **Defaults (implementation choices under C, Dave can change):** 4 headline shows and a 70 bar, picked on fresh workbench seeds 3001 to 3060 (held-out check 3041 to 3060) against the FOH-BAL-02 pacing targets: competent median 4 to 6 signed shows after Festival entry with p90 at most 8, adaptive beginner median 6 to 10 with p90 at most 15, competent completion at least 90%. Measured: competent median 4 (aggressive 5), p90 5, 60/60 complete; adaptive beginner median 7, p90 14, 54/55 entrants complete. Before: competent median 2, p90 3 to 4; adaptive beginner median 2, p90 5. Sweeps of 3 to 5 shows at bars of 60, 65, 70 and 75 are in [BALANCE_RECOVERY_FINDINGS.md](BALANCE_RECOVERY_FINDINGS.md#foh-bal-02-c-quality-led-finale-091); a bar of 75 strands most adaptive beginners.
- **Economy unchanged:** no income, cost or cash-goal change. The $80,000 goal stays nonbinding on Festival entry (every competent entrant already has it); option A's cash-gate target is not part of C.
- **Saves:** no schema change (still 3). A saved career that is already complete stays complete; a saved Festival career counts the headline shows in its retained history.
- **Not in this slice:** live-services policies in the sims (KI-15; they still measure the aggregate show), the rest of A7 (energy spread, incident spend share), human playtest.

## CT-DEC-51: Festival B3 scope, camping, vendors and staff zones (provisional)

**Provisional, authored 2026-12-21 under Dave's Dec 21 execution go-ahead; Dave can override.** B3 of the festival track following B1 (CT-DEC-49) and B2 (CT-DEC-50), keeping save schema 3.

- **Boundary:** Pure `festival-zones.mjs` module (no DOM, no RNG, no state mutation), Split Acre (`festival`) only, gated on optional `booking.festival.zonesPolicy: 1`. Unmarked saves, earlier venues, and all existing balance/tier/career sims keep byte-for-byte identical results.
- **Three placeable Split Acre objects on the existing `40×24` grid** (so placement, collision, watts, layout caching, and 50-step Build undo/redo reuse the standard engine):
  - **Camping zone (`camp-zone`):** `6×4`, `2000W`, max `2`, `blocksSight: false`, `$2,500`/day site setup. Each zone covers `600` attendees (max `1,200`). Active on 2- and 3-day weekend editions (`edition` present; 1-day bookings allow placement for prep with `$0` camping revenue): pays `$8` per covered attendee per played day (`siteIncome.camping`), reduces overnight fatigue gain by up to `30%` scaled by `campShare = min(1, campCapacity / attendance)`, and adds `round(10 × campShare)` cleanliness wear to `dayWear`. Zero camp zones incurs no penalty.
  - **Vendor row (`vendor-row`):** `4×2`, `3000W`, max `4`, `blocksSight: true` (height `1.8`), `$1,500`/day site setup. Each row serves `800` attendees. Promote offers a `vendorPlan` choice (`flat`, `split` default, `curated`) when at least one row is placed:
    - `flat`: `$3,200`/row/day guaranteed, `$0` per-head, `+0` satisfaction.
    - `split` (default): `$1,200`/row + `$3.50` per served attendee (capped at `min(attendance, rows × 800)`), `+1` satisfaction per `25%` vendor coverage (cap `+3` at `75%+`).
    - `curated`: `$0`/row + `$2.50` per served attendee, `+2` satisfaction per `25%` coverage (cap `+5` at `75%+`), halved satisfaction bonus if no `restroom-block` sits within `10` tiles of any vendor row.
  - **Staff compound (`staff-zone`):** `4×3`, `2000W`, max `2`, `blocksSight: true` (height `1.6`), `$1,800`/day site setup. Covers service stations (`bar-tent`, `bar`, `restroom-block`, `restroom`, `vendor-row`) within `12` Euclidean tiles of its center (`staffCoverage`, `0..1`). Cuts weekend overnight crew cost by `round(20% × staffCoverage)`, reduces weekend cleanliness and stock wear by `round(15% × staffCoverage)`, adds `round(2 × staffCoverage)` satisfaction on any Split Acre day, and grants `+1` live-services crew member per staff zone covering a bar/bar-tent (cap `+2`) without changing `show.services` v1 checkpoints.
- **Accounting & save compatibility:** Stays on **save schema 3**. `booking.festival` adds optional `zonesPolicy: 1` and `vendorPlan`. All income (`siteIncome.camping`, `siteIncome.vendors`) and setup costs (`siteCosts.zones`) are deterministic integers derived from authoritative attendance, layout, and validated terms; imported derived totals are ignored; invalid markers recover with a `zonesNotice`. Older schema 3 saves load and settle unchanged.
- **Implemented in 0.10.0 (2026-12-28, Q-003):** values as above in `FEST_ZONES` (`data.mjs`) and `festival-zones.mjs`. Where the text left room: distances run tile centre to tile centre; `campShare` is 0 with no guests; percentage cuts are whole points (`round(20 × staffCoverage)` % of the crew price, `round(15 × staffCoverage)` % of the wear, `round(30 × campShare)` % of the fatigue gain); the curated halving rounds down and applies when no vendor row has a restroom block within 10 tiles; zone setup is a shared site cost each played day and camping and vendor income are shared site income paid at signing.
- **Not in B3:** bigger site / >2 stages / spin-off decision (B4), festival brand career (B5), per-station live worker assignment (`show.services` v2, KI-15), or A7 sim rebaselining. See [the scoped brief](FEATURE_BRIEFS.md#festival-b3--camping-vendors-and-staff-zones-provisional-2026-12-21).
