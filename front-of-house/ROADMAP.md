# Front of House Roadmap
Project: Front of House, a concert promoter and producer simulator
Stage: 0.10.0, early playable
Last updated: 2027-01-01
Repo: https://github.com/DaveHomeAssist/mixmash/tree/gh-pages/front-of-house
Live: https://mixmash.games/front-of-house/

## Vision
Start with a rented parking lot and a PA. End running your own festival grounds. Every choice is one a real promoter makes, and the money follows real settlement logic.

### Facts
- Shipped: 0.10.0 on 2026-12-28, including camping, vendors and staff zones ([#252](https://github.com/DaveHomeAssist/mixmash/pull/252)); cache v115, save schema 3
- Current slice: [Q-010 booking continuity and six implementation phases](https://github.com/DaveHomeAssist/mixmash/blob/gh-pages/front-of-house/docs/FEATURE_BRIEFS.md#foh-q010--one-booking-through-the-integrated-hud-2027-01-01), reconciled against current source before expanding the game
- Next feature: 0.11 station crews, stage queues and live simulation policies (Q-004, KI-15); Q-005 measures Festival length
- Numbering: versions after 0.10.0 are proposed; phase order is dependency based, not a delivery-date commitment
- History: earlier phase records are in docs/ROADMAP_HISTORY.md

### Advantages
- **Real settlement math**: Guarantees, door splits, prepaid costs and stage accounts reconcile to the dollar on every signed show.
- **Reproducible nights**: Seeded shows replay exactly from a save code, so rules, balance and recovery can all be tested.
- **Nothing to install**: It runs in the browser with 3D and 2D views, keyboard, touch and controller input.

## Release 0.4: Career foundation
status: 🔘
goal: Carry a promoter from the Lot to Split Acre with real deals, rooms, services and settlements.

### Career and money
- [✅] **Four room career**: The Lot, Fathom Hall, Loam Shell and Split Acre play through with saved progress. <!-- evidence: front-of-house/docs/CAREER_BASELINE.md 40da936 -->
- [✅] **Settlement Summary and Ledger**: One result, one win and one priority up front, with every receipt in the Ledger ([#132](https://github.com/DaveHomeAssist/mixmash/pull/132)).
- [✅] **Venue scale bars and restrooms**: Bar tents and restroom blocks make large rooms servable ([#146](https://github.com/DaveHomeAssist/mixmash/pull/146)).
- [✅] **Save safety**: A save this build cannot read is never overwritten ([#208](https://github.com/DaveHomeAssist/mixmash/pull/208)).

### View and controls
- [🔘] **3D view by default**: Free orbit with four presets is live; final art, scale and camera acceptance stay in 1.0 ([#136](https://github.com/DaveHomeAssist/mixmash/pull/136)).
- [✅] **Site overview**: A zoomed site gets a bounded overview that moves the camera ([#107](https://github.com/DaveHomeAssist/mixmash/pull/107)).
- [🔘] **Performance gate**: Paired CI limits are live; phone, low power and current Mac qualification stay in 1.0. <!-- evidence: front-of-house/docs/PERFORMANCE.md -->

### Exit gate
- [✅] Thirty fixed career seeds finish with exact save and reload parity. <!-- evidence: front-of-house/docs/CAREER_BASELINE.md -->
- [✅] The careful tier cohort completes at least 99 of 100 seeds. <!-- evidence: front-of-house/docs/TIER_BASELINE.md -->

## Release 0.5: Show clock
status: ✅
goal: Make a show last minutes instead of 12 seconds, with time under the player's control.

### Show time
- [✅] **Clock and set timeline**: One game minute per second at 1×, drawn as doors, act and curfew segments ([#221](https://github.com/DaveHomeAssist/mixmash/pull/221)).
- [✅] **Time controls**: Pause, 1×, 2×, 4×, skip to next decision and skip to curfew on keys, touch and controller ([#221](https://github.com/DaveHomeAssist/mixmash/pull/221)).

### Exit gate
- [✅] A Lot night runs 4 minutes at 1× with zero change to the balance baselines ([#221](https://github.com/DaveHomeAssist/mixmash/pull/221)).

## Release 0.7: Festival day
status: ✅
goal: Let the player draft and run a full festival day at Split Acre.

### Festival day
- [✅] **Lineup draft**: Seven day slots across two stages, with fees, riders, scene fit and clashes ([#223](https://github.com/DaveHomeAssist/mixmash/pull/223)).
- [✅] **Day timeline**: Split Acre plays 12:00 to 23:00 with one strip row per stage ([#223](https://github.com/DaveHomeAssist/mixmash/pull/223)).

### Exit gate
- [✅] A lineup with only the two closers settles with zero difference from the earlier bill ([#223](https://github.com/DaveHomeAssist/mixmash/pull/223)).

## Release 0.8: Weekend editions
status: ✅
goal: Turn a festival day into a 2 or 3 day weekend with consequences that carry overnight.

### Weekend
- [✅] **Overnight carry**: Cleanliness, stock, fatigue and reputation move between days, with a crew choice at signing ([#236](https://github.com/DaveHomeAssist/mixmash/pull/236)).
- [✅] **Save schema 3**: Schema 1 and 2 saves migrate on load ([#236](https://github.com/DaveHomeAssist/mixmash/pull/236)).

### Exit gate
- [✅] Every older save schema loads and migrates, checked by frozen fixtures ([#236](https://github.com/DaveHomeAssist/mixmash/pull/236)).

## Release 0.9: Live services and finale
status: ✅
goal: Run queues live in every room and make the career end on a good show.

### Shipped in 0.9
- [✅] **Live services by default**: New bookings in every room with a bar run live queues; saved shows are not converted ([#239](https://github.com/DaveHomeAssist/mixmash/pull/239)).
- [✅] **Split Acre entry gates**: The Suggested layout has 20 gates, enough for the 6,000 permit ([#239](https://github.com/DaveHomeAssist/mixmash/pull/239)).
- [✅] **Quality led finale**: The career needs 4 headline shows at satisfaction 70 and ends on one ([#240](https://github.com/DaveHomeAssist/mixmash/pull/240)).

### Exit gate
- [✅] Competent play finishes in a median of 4 to 6 Festival shows, with at least 90% completing. <!-- evidence: front-of-house/docs/BALANCE_RECOVERY_FINDINGS.md -->
- [✅] The live site serves 0.9.1, checked 2026-12-21. <!-- evidence: 12f92eb front-of-house/QUEUE.md -->

## Release 0.10: Camping, vendors and staff zones
status: 🔘
goal: Make the Split Acre field a layout problem with real multi day trade offs.

### Build (Q-003)
- [✅] **Scope and defaults**: CT-DEC-51 and the B3 brief fix sizes, prices, save fields and tests ([#245](https://github.com/DaveHomeAssist/mixmash/pull/245)).
- [✅] **Camping zones**: Up to 2 zones earn per covered guest, ease fatigue and add mess (0.10.0). <!-- evidence: front-of-house/test-festival-zones.mjs -->
- [✅] **Vendor rows**: Up to 4 rows on a flat, split or curated deal chosen in Promote (0.10.0). <!-- evidence: test/front-of-house-zones-smoke.mjs -->
- [✅] **Staff zones**: Up to 2 compounds cut crew cost and wear for stations within 12 tiles (0.10.0). <!-- evidence: front-of-house/test-festival-zones.mjs -->
- [✅] **Phone layout and undo**: New tools fit 390×844 and use the existing 50 step undo (0.10.0). <!-- evidence: test/front-of-house-zones-smoke.mjs -->

### Decisions
- [🟣] **Security, medical and overnight incidents**: Optional expansion awaiting Dave; outside the shipped CT-DEC-51 scope, not an unfinished part of Q-003.
- [🟣] **Provisional festival defaults**: Dave confirms or changes CT-DEC-42, 46 to 51 and the headline bar; this does not stop the build.

### Exit gate
- [✅] Zone coverage, vendor accounting and undo tests pass with zero failures. <!-- evidence: front-of-house/test-festival-zones.mjs -->
- [✅] Every schema 3 save from 0.8.0 to 0.9.1 loads and settles unchanged. <!-- evidence: front-of-house/test-festival-zones.mjs -->
- [✅] No horizontal overflow at 390×844 and every tap target is at least 44 px. <!-- evidence: test/front-of-house-zones-smoke.mjs -->

## Release 0.11: Station crews and stage queues
status: 🟡
goal: Finish live services so crews, stages and the simulators all use the same night.

### Build (Q-004, KI-15)
- [🟡] **Workers per station**: Assign each worker to a station in every room, on a version 2 services record.
- [🟡] **Queues per Festival stage**: Split Acre runs one queue set per stage.
- [🟡] **Lineup day live clock**: Live Split Acre follows the 12:00 lineup day instead of the 240 minute evening clock.
- [🟡] **Live policies in the sims**: Balance, tier, career and workbench runs measure live services, not only the aggregate show.

### Measure (Q-005)
- [🔵] **Festival length again**: Re-measure with lineup, weekend and live play; no balance change without Dave.

### Exit gate
- [🔵] Every version 1 services checkpoint replays unchanged.
- [🔵] The calibrated Festival live scene passes the frame and CPU limits in `foh-regression`.

## Release 0.12: Crowd energy
status: 🟣
goal: Show the crowd's mood minute by minute, with a visible cause for each change; waits on Dave's CT-DEC-45 call.

### Build (A3)
- [🟣] **Does energy affect money**: Dave decides CT-DEC-45; the plan recommends yes, through satisfaction, bar and merch demand.
- [🔵] **Energy curve and drivers**: Music, comfort, thirst, weather and safety move a 0 to 100 meter.
- [🔵] **Guest thoughts**: The feed shows the top three reasons, with counts.

### Exit gate
- [🔵] Better sound never lowers energy across every tested seed.
- [🔵] Computing the curve takes under 2 ms in Node.

## Release 0.13: Live decisions
status: 🟣
goal: Give every night two to four real decisions instead of one incident; waits on Dave's CT-DEC-44 call.

### Build (A4)
- [🟣] **Decisions per night**: Dave decides CT-DEC-44; the plan recommends 2 to 4 cards from segment windows.
- [🔵] **Decision deck**: New cards cover crush at the barrier, bar runs dry, noise, heat, power, late artist and medical.
- [🔵] **Standing controls**: Security posture, bar price tier, and light and sound cues stay adjustable all night.

### Exit gate
- [🔵] The Lot gets 2 cards and no room gets more than 4.
- [🔵] Every older save with one incident scores exactly as before.

## Release 0.14: Openers and encores
status: 🔵
goal: Shape the night around the headliner with support, changeovers and an encore call.

### Build (A5)
- [🔵] **Support act**: Book an opener with its own terms and relationship.
- [🔵] **Changeovers**: Length depends on stage crew and gear.
- [🔵] **Encore call**: Trade crowd energy against the curfew risk.

### Exit gate
- [🔵] The support picker fits 390×844 with zero page scroll.

## Release 0.15: Merch and weather
status: 🔵
goal: Add income and risk the player can prepare for before doors.

### Build (A6)
- [🔵] **Merch table and split**: A placeable table sells on attendance, energy, price and the agreed split.
- [🔵] **Weather and prep**: A seeded forecast rewards canopies and ponchos bought in Build.
- [🔵] **Light and sound cues**: Presets the player can fire during the set.

### Exit gate
- [🔵] Every new prop has a recorded source and passes the asset check.

## Release 0.16: Economy retune
status: 🔵
goal: Retune once, after every new lever exists, and set new baselines.

### Build (A7)
- [🔵] **Declared targets first**: Energy spread, incident spend share and Festival length are written down before the cohort runs.
- [🔵] **Screen only simulator policy**: The careful strategy stops reading the hidden draw (KI-10).
- [🔵] **One retune**: Balance, tier and career baselines are regenerated together.

### Exit gate
- [🔵] All simulator verdicts pass on the 100 seed tier cohort and the 30 seed career run.

## Release 0.17: Bigger site
status: 🔵
goal: Outgrow the 40×24 field, then choose whether the festival stays inside Front of House.

### Build (B4)
- [🔵] **Larger grounds**: About 64×40 tiles with 3 or more stages; the size is an estimate.
- [🔵] **Renderer detail levels**: Distant objects simplify so the larger site stays smooth.
- [🔵] **Spin off gate**: Dave revisits CT-DEC-46 once the larger site is playable.

### Exit gate
- [🔵] Sustained windows on the Intel HD630 host pass recalibrated limits.

## Release 0.18: Festival brand
status: 🔵
goal: Give a finished career a reason to run the festival again next year.

### Build (B5)
- [🔵] **Annual editions**: The festival's name and standing carry from one edition to the next.
- [🔵] **Sponsors with demands**: Sponsor money arrives with conditions to meet.
- [🔵] **Ticket tiers**: Day, weekend and VIP tickets.
- [🔵] **Rival festivals**: Competition for acts and audience.

### Exit gate
- [🔵] Two editions in a row settle and reload with zero accounting drift.

## Release 1.0: Public launch
status: 🟣
goal: Remove noindex and promote the game; it waits on Dave, and none of its gates needs 0.10 to 0.18.

### Hands on checks (Dave)
- [🎬] **Desktop and phone playthrough**: Play Book to Done on each, with a reload halfway through the show.
- [🎬] **Career review**: Record a verdict on Club, Amphitheater and Festival progression.
- [🎬] **Visual and camera sign off**: Dated approval of the four camera presets in day and show light.
- [🔵] **Device qualification**: Name the supported phones and low power machines, then measure them (KI-14).

### Decisions (Dave)
- [🟣] **Accept the career rules**: Dave decides CT-DEC-10 and CT-DEC-11, both still Proposed.
- [🟣] **Lot balance**: Dave decides KI-02 and KI-03 after the playthrough: the door deal and Suggested layout usually win.
- [🟣] **Launch prerequisite wording**: Dave confirms what "items 7-8" in CT-DEC-37 refers to.

### Rights and records
- [🔴] **Image source and licence**: Blocked: nothing records where 40 legacy images came from or their terms (KI-07).
- [🔵] **Unused sprite library**: Decide what to keep of 19.6 MB that nothing draws (KI-08).
- [🔵] **Release tags**: Tag the shipped releases that CT-DEC-33 requires; none exists after 0.4.1.
- [🔵] **Act and room names**: Refresh each name check in `front-of-house/docs/WORLD.md`.

### Controls
- [🔵] **Control scheme spec**: Map mouse, keyboard, touch and controller for all four phases, with conflicts and gaps listed.
- [🔵] **Settlement state rules**: Define Escape, Close, Back, repeat press and reopen before and after signing.

### Exit gate
- [🔵] Every item in section 3 of `front-of-house/docs/RELEASE.md` is checked.
- [🔵] Desktop holds 60 fps and the named low power tier holds 30 fps.
- [🔵] The route leaves noindex and joins the sitemap in one change with green CI.

## Pillars
1. **Real promoter decisions**: Deals, prices, ads and rentals follow real settlement logic.
2. **Build it, then live it**: The player lays out the venue, then watches the show play out in it.
3. **Mistakes become stories**: Incidents are recoverable choices with trade offs, not random punishment.
4. **Short sessions, long arc**: One show takes minutes; a career is many shows.
