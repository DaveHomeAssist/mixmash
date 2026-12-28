# Front of House Release Notes

Front of House uses its own early-playable `0.x` version line. Patch releases
carry compatible fixes. Minor releases add player-facing capability. Save schema
versions are a separate compatibility contract and change only when saved data
requires migration.

## 0.10.0 — 2026-12-28

Camping, vendors and staff zones: Festival B3 under CT-DEC-51 (provisional values Dave can change).

- **Three new Split Acre Build tools** on new bookings: **Camping** zone (C, 6×4, 2 kW, up to 2, $2,500 a day), **Vendors** row (E, 4×2, 3 kW, up to 4, $1,500 a day) and **Staff** compound (S, 4×3, 2 kW, up to 2, $1,800 a day). They use floor space; vendor rows and staff compounds block views. Place, move, rotate and remove them like any object; Build undo and redo cover them.
- **Camping** pays $8 for each covered guest (600 per zone) on every weekend day, eases the crowd's fatigue gain by up to 30% and adds up to 10 points of mess. One-day bookings can place zones but earn no camping.
- **Vendors** serve 800 guests a row on the deal chosen in Promote: **Flat** ($3,200 a row), **Split** (the default: $1,200 a row + $3.50 a served guest, up to +3 satisfaction) or **Curated** ($2.50 a served guest, up to +5 satisfaction, halved with no restroom block within 10 tiles).
- **Staff** compounds cover bars, bar tents, restrooms, restroom blocks and vendor rows within 12 tiles. Coverage cuts the overnight crew price by up to 20% and weekend cleanliness and stock wear by up to 15%, adds up to +2 satisfaction, and each compound covering a bar adds one live-services crew member (up to 2).
- Promote shows the deal row (with a vendor row placed) and one coverage line, **Camp / Vendors / Staff %**, at the middle of the published crowd range. The settlement shows **Camping**, **Vendors** and **Site zones** lines when they are not zero.
- No save schema change (still 3): new bookings add `zonesPolicy: 1` and `vendorPlan` to `booking.festival`; every older save loads and settles unchanged, and invalid zone terms are removed with a notice. Balance, tier and career baselines are unchanged.
- Cache v115.

## 0.9.1 — 2026-12-15

A quality-led Festival finale: FOH-BAL-02, decided by Dave as C, the Festival part of the A7 retune.

- **Headline shows:** finishing the career at Split Acre now also needs **4 headline shows**, each a passing Split Acre show (profit and satisfaction 60+) with satisfaction **70 or better**, and the career completes on one of them. A cheap retry-quality night no longer ends the career. Attendance 5,000, $80,000 banked and a grounds act at +10 are unchanged. The career card counts your headline shows.
- In the sims a competent career now spends a median 4 shows at the Festival (was 2) and an adaptive beginner 7 (was 2). Money, costs and the cash goal are unchanged.
- A finished career stays finished; a saved Festival career counts the headline shows already in its history. No save schema change (still 3).
- The 4 shows and the 70 bar are first values Dave can change (`FEST_GOAL` in `data.mjs`).
- Cache v114.

## 0.9.0 — 2026-12-15

Live services in every room, and Split Acre's entry gates. A2 of the implementation plan, with Dave's CT-DEC-43 A and his reconfirmed D12 A (CT-DEC-37).

- **Live services is on by default** for a new booking in every room with a bar or bar tent: the Lot, Club, Loam Shell and Split Acre. Turn it off in Promote under **Live services**. Saved shows keep the rules they were played with.
- Bigger rooms bring a bigger bar crew that moves as one team: Club 2, Loam Shell 3, Split Acre 4 (the Lot keeps its one worker). Arrivals there spread over 60 minutes, or a 20-minute rush every third seed. A bar tent serves like 8 bars.
- Outside the Lot, tickets still settle on the room's own rules (ticketing, seats and lawn, stage accounts); the live queues set bar income and the entry and amenity parts of the crowd score. On the Lot nothing changes.
- Every night of a held run, and every day of a Festival weekend, booked live gets its own live clock.
- **Split Acre entry gates (FOH-FLOW-01):** the Suggested layout now has 20 gates along the south edge instead of 1, so a 6,000 sell-out gets through the doors. Each gate adds one door staffer ($75).
- Seeded replay stays allowed (D12 A): a save code restores a night exactly so you can try a different response.
- No save schema change (still 3); see [SAVE_FORMAT.md](SAVE_FORMAT.md). The balance baseline (Lot) is unchanged; the tier and career baselines move only through the Split Acre gate staff. Sims still measure the aggregate show.
- Cache v113.

## 0.8.0 — 2026-12-08

Festival weekends: Split Acre can now run the same lineup for 2 or 3 days, with an overnight crew between days and one weekend receipt. Second milestone (B2) of the festival track.

- Book Split Acre for **1 day**, **2 days** or **3 days**. A weekend books the same two closers and the same day lineup for every day on held-day terms; each day pays its own opening (contracts, rentals, day fees and site costs) when it starts.
- **Weekend** (in the settlement, and in the menu) opens the weekend window: tabs Overnight, Days, Cancel and Rules.
- Overnight: after a day is settled, choose the crew before signing it. **Skeleton** ($0) cleans 15, restocks 20 and rests the crowd 8; **Standard** ($3,000) 45 / 55 / 14; **Full** ($7,500) 100 / 100 / 20. Crew cost is paid with the next day's opening. Standard is preselected.
- Carry-over: cleanliness, bar stock and crowd fatigue wear down during a day (bigger crowds wear more) and carry into the next. Dirty grounds and tired crowds lower the crowd score and the day's draw; low stock lowers bar income. Reputation earned on a day sells the next one; the career records it once, when the weekend ends.
- Days: one row per played day (people, crowd score, net, crew) and the weekend total. **Weekend receipt** in the last day's settlement opens it.
- Cancel: after any day, end the weekend for 25% of both closers' asks per unplayed day. Day-act fees for unplayed days are not owed.
- Show and settlement headers show **Day N of M**. A 1-day booking plays exactly as in 0.7.0.
- Save schema 3: `edition: { version: 1, days, day, carry, log }` with one log row per played day. Schema 1 and 2 saves migrate on load; older clients cannot read schema 3, and the 0.4.6 save-safety backup keeps a copy of the earlier save. Frozen fixture `test/fixtures/save-v3.json`.
- Decision CT-DEC-50 (B2 scope) is provisional; crew plans, costs and carry-over effects are first numbers for the A7 retune (FOH-BAL-02).
- Cache v112 (site cache was v111 after the Empires release). `festival-weekend.mjs` joins the `sw.js` precache list. Sims book one-day bills, so the balance, tier and career baselines differ only in the schema line of their headers.

## 0.7.1: 2026-12-08

Festival lineup tiles wrap long act names so the full name is visible when choosing or moving an act. Cache v109 delivers the updated layout. Save schema remains 2.

## 0.7.0 — 2026-12-01

Festival day with a lineup draft: Split Acre now runs a whole day, 12:00 gates to 23:00 curfew, and you book the day acts on both stages. First milestone (B1) of the festival track, built ahead of the remaining longer-shows milestones (A2 to A7) at Dave's Dec 1 request.

- Booking Split Acre now books a lineup. Your headliner closes the main stage (20:12 to 23:00) and your side act closes the side stage (19:15 to 22:30), on the same contracts as before.
- **Lineup** (in Promote, and in the menu as **Festival lineup**) opens the board: stages as rows, the day as columns. The main stage has four day slots (12:30, 14:15, 16:00, 17:45) and the side stage three (13:00, 15:00, 17:00). Tap a slot, then a day act; drag an act onto a slot with a mouse; tap a booked act to move it (the acts swap). **Clear slot**, **Clear day** and **Suggest** (a draft that fits your cash and adds no clash) are beside the board. The lineup locks when the gates open.
- Eight new fictional day acts across five scenes (Rock, Folk, Soul, Electronic, Pop). Each takes a flat fee, paid at opening with the site costs and shared between the stages by attendance, and adds day demand to the main act's. Price, ads and the 6,000 permit still cap tickets, so day acts help most under a weaker headliner.
- Same scene, overlapping, on both stages is a clash: both acts draw half and the crowd score loses 3. Two same-scene closers clash too. Each scene beyond the closers' adds 1 to the crowd score (up to 4), and a warm-up in the closer's scene right before it adds 1 (up to 2).
- Some day acts have riders that reuse the Festival touring support (CT-DEC-27): the VIP deck or the bus compound. Missing: half draw and −1.
- Empty slots go to house DJs: no fee and no effect. A lineup with only the two closers settles exactly like the earlier bill.
- Show: the day plays on the show clock from 12:00, about eleven minutes at 1× (under three at 4×), with one strip row per stage and a feed line as each act goes on. The evening model is unchanged: the incident, curfew, walk-ups and settlement still happen in the 19:00 to 23:00 night, and Skip to next decision still jumps to the incident.
- Save: optional `booking.festival` version 2 (`slots: [{ stage, start, artistId, terms }]`), copied to `show.festival` at the gates; paid day fees stay authoritative on reload. Version 1 bills load and settle unchanged. Save schema stays 2 (CT-DEC-47).
- Decision CT-DEC-49 (B1 scope) is provisional, with CT-DEC-46 A and CT-DEC-47 A, chosen under Dave's Dec 1 instruction; Dave can override.
- Cache v105. `festival-lineup.mjs` joins the `sw.js` precache list. The sims still book version 1 bills, so the balance, tier and career baselines are byte-identical; FOH-BAL-02 pacing stays open for A7.

## 0.5.0 — 2026-11-30

The show clock: a night now lasts minutes instead of 12 seconds, and you control its pace. First slice (A1) of the longer-shows plan; one decision per night as before.

- Show: the night runs on one clock, one game minute per second at 1×, so doors (19:00) to curfew (23:00) takes four minutes at 1×, two at 2× and one at 4×, in every room. **Pause**/**Play**, a **1× 2× 4×** switch and **Skip to next decision** sit on the Show card (in the Night tab on phones). The clock stops by itself at the incident and at the doors crew card.
- A segment strip under the clock shows doors, the set and any curfew cut, with a playhead.
- After your answer the act plays on to curfew on the same clock. The Settle sheet shows the clock, Play/Pause, the speeds and **Skip to curfew** beside **Open the settlement**; the settlement window opens when the night ends, as in 0.4.8.
- Keys in a show: Space pauses or plays, [ and ] change the speed, N skips to the next decision (after the answer, to curfew). A controller's X pauses or plays and Y skips. The menu's key list has an "In a show" section.
- The speed you pick is remembered on this device (with the other display preferences), not in the career save.
- Reduced motion still opens the incident at once and the settlement right after the answer.
- The opt-in Live services trial keeps its own clock (1×/4×/12×, +5 min) for now.
- Decisions CT-DEC-42 (4 minutes at 1×) and CT-DEC-48 (Pause, 1×, 2×, 4× and Skip) are provisional, chosen under Dave's Nov 30 instruction; Dave can override.
- Cache v104. `show-clock.mjs` and `show-timeline.mjs` join the `sw.js` precache list, like the other Front of House modules, so a first visit still works offline. Rules, balance, money movement and save schema 2 are unchanged; the balance, tier and career baselines are byte-identical.

## 0.4.9 — 2026-11-30

Presentation polish, a controller, and a steadier phone load, ported from #200 onto shipped 0.4.8 (0.4.6 save safety, 0.4.7 amenity advice and 0.4.8 journey fixes all kept).

- Phones: the Book sheet no longer jumps when the game finishes loading. The loading note now floats over the lot, and the sheet appears once at its final height (lab CLS 0.27 → 0 at 375 and 390 px).
- Look: the 3D lot has a deeper blue-hour night with a cool moon against the warm stage, and the stage wash drifts slowly between amber and warm red while an act plays (static with reduced motion). The board gets a soft vignette by day and a deeper edge during the show. Plates have a lit top edge and an accent line, fade in when a phase opens, and buttons ease between states. The strip ends in a thin house-light gradient, finished steps get a green number, and the cash, clock and readouts use fixed-width digits.
- Controller: a standard gamepad (Xbox, PlayStation or similar) works in every phase. A presses the focused button (on the board in Build it places), B goes back like Esc, the D-pad or left stick moves between controls or moves the build cursor, LB/RB step through controls, X rotates, Y toggles the bulldozer, LT/RT zoom, View fits the lot, Start opens the menu, the left stick press focuses the lot and the right stick press turns the view. Every button sends the key from the same binding table, so pad and keyboard can't disagree. Nothing polls until a controller connects.
- The menu's help is now "Keys, mouse and controller", with the controller list and a connected marker. The menu footer links the MixMash privacy note.
- Cache v103. Rules, balance, money movement and save schema 2 are unchanged.

## 0.4.8 — 2026-11-30

Fixes from the 2026-11-25 first-time-player walkthrough, on top of 0.4.7's settlement amenity advice. Product questions from that walkthrough (night-one balance, build readiness, placement on phones, door-deal payouts, phone layout) are untouched and wait for Dave.

- Show: answering the incident no longer jumps to the settlement about a second later. The act plays on to curfew at the same pace as before the incident, and the settlement window opens when the night ends. **Open the settlement** on the Settle sheet opens it at once. With reduced motion the settlement still opens straight away.
- Build: a placement that worked says "Placed the stage at 9, 1." over the board instead of "Stage overlaps another object." (the armed tool's preview was being checked against the object it had just placed). Moving to another tile shows the usual preview and refusals again.
- Build: the fence kit is required and its $150 is always part of Show cost so far, so the button now reads **Add fence** (its hint and spoken name say the cost is already counted) instead of "Fence +$150".
- Build: pressing Escape, picking another tool or switching to Remove clears a placement refusal that belonged to the old tool.
- Build: the "last used" or "answers last night's weakest part" ring on a tool is now a dashed amber outline, so it can't be mistaken for the selected tool (solid cyan).
- Wording: object names keep their capitals inside sentences ("Placing the PA (small)", and in the settlement's amenity advice); touch screens say tap and mice say click; the Deals info button's spoken name starts with "Deals"; the bulldozer is the Remove tool in the help, status and messages, matching its button; save files are named by the player's local date, not UTC's.
- Strip: below 1600 px a compact "Front of House" shows after the hub pills whenever the strip has room, and is read out only when it doesn't. The hub's own pills are unchanged.
- Settlement: in the light theme, Sign & Continue uses white text on amber (6.85:1).
- Cache v101. Rules, balance, money movement and save schema 2 are unchanged.

## 0.4.7: 2026-11-27

Settlement explains measured bar service and restroom visits, uses effective bar capacity after a doors-rush reassignment, and flags when adding a facility would cut ticket capacity. Bar revenue, scoring and save schema 2 are unchanged. Cache v96.

## 0.4.6 — 2026-11-25

Save safety and window fixes from the 2026-11-25 bug audit. (PR #200's aesthetics, controller, phone-load and privacy-link work is planned as 0.4.9.)

- A stored career this version cannot read is never loaded or overwritten. That covers a save from a newer version, a damaged save, a version 1 save whose conversion fails and a save the game fails to load. Its text is copied to `front_of_house_v1.backup` (or a timestamped backup key when that one is taken), autosave stays off, and a notice offers **Reload**, **Download the save** and **Start new**. Previously the page replaced it with a fresh game on load. When the shared save store reports its own `newer` or `corrupt` status (`loadResult()`, hub PR #206, now live), that also keeps the save; with an older store the game's own check decides.
- A second tab that cannot read the save another tab wrote shows the same notice instead of writing its own game back. A tab whose notice is showing picks up a readable save written elsewhere.
- Loading a save code that this version cannot normalize is refused with nothing changed.
- Resizing no longer rebuilds an open window unless its compact layout changes; a short paged window re-pages in place. When it does rebuild, it keeps scroll, focus and unapplied choices.
- **Start a new game** disarms when the Menu closes, so one later press can't erase the career.
- Show-night time spent in a hidden tab no longer counts, so the night resumes where it was instead of skipping ahead.
- Release metadata names cache v95, the live shared cache after hub PR #206. `sw.js` is unchanged here; its next bump belongs to the hub. Rules, balance, money movement and save schema 2 are unchanged.

## 0.4.4 — 2026-10-28

Playtest fixes from the live 0.4.2 show night.

- Once the wind-down ends, Settle and Done return the lot to day lighting with a settled, representative crowd that never exceeds the signed attendance (split by stage as sold at the festival). The board no longer leaves an oversized crowd standing in a dark lot.
- On phones, the Book, Promote, Settle and Done sheets grow with their content up to the height under the strip, so a short sheet such as Settle leaves the lot visible above it. Nothing scrolls.
- The 2D/3D switch shows both labels and lights the view on screen. It is pressed while 3D is on.
- Save and load is the first section of the Menu. **Download save file** saves the current career as a text file of its save code, and **Load a save file** loads one (a raw save also loads). Save codes still work.
- A PA placed away from the stage says "PA … must touch the stage. Pick a tile right beside the stage." The red ghost says it while you hover, a 3D drag says it on release, and the PA tool stays chosen.
- Cache v92. Rules, balance, money movement and save schema 2 are unchanged.

## 0.4.3 — 2026-10-28

- Save codes capture the current visible career, including progress after browser storage fills up. Previously Export preferred the last stored snapshot, silently losing unsaved progress during recovery.
- Cache v91. Rules, balance and save schema 2 are unchanged.

## 0.4.2 — 2026-10-23

- Settlement Summary includes the artist payment for every deal. A guarantee is labelled **Guarantee paid before doors**, so revenue minus show costs and artist payment visibly reconciles to the promoter result. Combined stage accounts retain the total artist payment and identify a prepaid guarantee when applicable.
- The opening browser test handles an incident that has already hidden Skip. Research reload checks wait for pending preview requests to finish, retaining strict reporting of request failures.
- Cache v90. Rules, balance, money movement and save schema 2 are unchanged. Desktop, physical-phone and listening acceptance remain open.

## 0.4.1 — 2026-10-23

The Lot now sits in gravel and grass beside a service road and loading apron,
with sparse trees and distant industrial silhouettes. A cool dusk gradient and
restrained distance fog replace the flat grey exterior; warm venue lighting
connects it to the opening. The fence remains the playable boundary. Decoration
uses one static vertex-colored mesh plus sky, adds no shadow map, and changes no rules, saves,
camera controls or other rooms. Only the decorative setting uses a fixed half-dimension backdrop; the venue and controls retain native resolution. The Lot asphalt uses subdivided diffuse lighting to retain warm light pools and shadows at lower cost. Cache v89; save schema 2 unchanged.

## 0.4.0 — 2026-10-19

An opening title sequence builds an empty lot into a show using the existing 3D equipment and renderer, then reveals the entry menu. It includes Skip intro, Replay intro, Continue for existing saves, a brief return reveal, reduced-motion presentation, theme controls and optional synchronized synthesized sound. Browsers require a press of Enable sound before audio plays. The classic board remains a fallback. Game rules, costs and save schema are unchanged. A pre-existing short-window Book cutoff at 683 × 384 is also corrected with smaller button padding; text and touch targets retain their size.


Delivery verified on 2026-10-20: [PR181](https://github.com/DaveHomeAssist/mixmash/pull/181), merge `44209d7`, green required CI, successful Pages build 1298868065 and 18 matching hosted runtime files. Fifteen live opening scenarios, 29 player checks, full phone animation/touch, cold offline entry/reload and WebKit phone entry pass. `front-of-house-v0.4.0` identifies the verified deployed merge. Human desktop/physical-phone and listening acceptance remain open.

## 0.3.9 — 2026-10-18

- On a 375px phone the paused Show header fits its plate: the clock's line box now holds the font's full height instead of overflowing by about 2 px, whichever monospace font the device has. Incident choice costs on phones are set slightly smaller so a long cost such as "$125 · not enough cash" stays on one line beside its label, keeping the rain choices inside the peek sheet with room to spare. Layout only: rules, money, strings, balance and save schema 2 are unchanged.
- Cache v87.

## 0.3.8 — 2026-10-18

- Fixes FOH-QA-012. In a zoomed or short desktop window below 1024 × 700 (for example 150% or 200% zoom on 1440 × 900 or 1366 × 768), Promote keeps its action row, including **Open doors**, pinned to the bottom of the sheet. Book lists the acts first and puts each deal button straight under the act's name; the room choice, the intro line and the act details follow below. On very short windows the deal notes shorten to one line and the act art is hidden. Layout only: rules, money, balance and save schema 2 are unchanged.
- Cache v86.

## 0.3.7 — 2026-10-18

- Booked acts now perform on stage with distinct instrumental lineups and existing band colors. The 3D view adds guitars, basses, drums, microphones and keyboards; classic view uses matching performer sprites.
- Festival secondary acts receive their own ensemble. Performers enter at the existing set-start event, disappear outside Show, respect reduced motion and do not affect picking, rules, money or saves.
- Cache v85; save schema 2 unchanged.

## 0.3.6 — 2026-10-17

- Stage and site-equipment cards use the same models as the 3D venue.
- Twelve remaining placeable models now have matching Build and inspection previews.
- Browse Stage & site equipment from the menu or Equipment without placing or buying anything.
- Existing geometry, rules, prices, accounting and save schema remain unchanged.
- Cache v84 includes the card module and previews for the first offline visit after hub installation.

## 0.3.5 — 2026-10-17

- Rental light towers use equipment-library J-Six and Vertigo fixture exteriors.
- Build tools, tower inspection and the Equipment Lighting page share a rendered fixture preview.
- Existing lighting rental, power, quality, house-light behavior and saves are unchanged.
- Fixture appearance is illustrative; it does not establish physical output or control capabilities.

## 0.3.4 — 2026-10-17

- Portable PA rigs use optimized ZLX speaker and EKX subwoofer equipment models.
- Equipment quotes, assignment, Build tools and placed PA inspection share matching model previews.
- Existing placement, purchase, rental, power, capacity, settlement and save rules are unchanged.
- Equipment illustrations are approximate reconstructions, not physical specifications or endorsed configurations.

## 0.3.3 — 2026-10-17

- Fixes FOH-QA-015. The booking confirmation is now a toast over the board that fades, instead of a line in Build's card. At 1024 × 700 the HUD again covers no more than 2% of the lot right after booking. "Nothing is paid until you open the doors" stays on Build's Back button and in Promote beside **Open doors**. Uses cache v82.

## 0.3.2 — 2026-10-17

- Adds anticipatory suggestions that never act for the player. Build outlines the tiles where a gate, exit or PA can go (in 2D and 3D), offers **Pick Exit** when exits cap capacity, names last night's weakest part and rings the tools that help. Book marks the deal used last time and warns about a short guarantee. Promote offers **Same as last time** for price and ads, applied only on a press. Show marks the last response to the same incident, and Done previews the next offers.
- Adds the device preferences key `front_of_house_prefs` (version 1, at most 2 KB), which absorbs the 3D/2D and Dark controls choices. Adds **Suggestions: On/Off** and **Forget suggestions & view settings** to the menu. Phones remember the last tab per phase.
- Game rules, economics, balance baselines and save schema 2 are unchanged; preferences are outside the save. Uses cache v81.

## 0.3.1 — 2026-10-12

- Adds original illustrated band lineups for all eleven acts, venue artwork in booking, and matching illustrations in Promote and Menu.
- Keeps compact artist headers on shorter desktop screens and preserves accessible deal controls in both themes.
- Corrects the catalog detail image: Front of House gameplay replaces the mislabeled MixMash fighter poster, using the canonical PR145 cover and uncropped presentation.
- Uses cache v79. Existing game rules, economics, 3D world and save schema 2 remain unchanged; 0.3.0 venue-scale amenities are retained.

## 0.3.0 — 2026-10-12

- Adds a Bar tent (3×2, serves 1,000) and Restroom block (2×2, serves 500) at Loam Shell and Split Acre, keys A and W. They add to the existing bar and restroom service, so a full house at either venue can now meet its amenity guideline without losing tickets.
- Suggested layouts above the Lot now provide that service at permit capacity: Fathom Hall 94% (its floor limit), Loam Shell and Split Acre 100%.
- Build tools show how many guests each bar or restroom serves. The settlement names the gap and how many of the room's largest unit would close it, instead of quoting Lot rates at every venue.
- Small-unit rates, every Lot result and every layout without the new objects are unchanged. Save schema 2 is unchanged. Uses cache v78, reserved separately from the open v77 candidate.

## 0.2.0 — 2026-10-09

- Adds an explicit Advisory desk check-in with Overview, Ticketing, Talent and Operations pages.
- Explains one current priority using existing evidence, phase/room availability and existing decision or receipt routes. Forecasts, current observations and signed results remain distinct.
- Preserves engine, economics, RNG, save schema 2 and settlement signing. No employees, payroll, autonomous actions or new simulation.
- Uses cache v76, reserved separately from the independent QA candidate v75. Delivery verification is recorded in the maintained project record.

## 0.1.2 — 2026-10-07

Fixes from the 2026-10-07 [QA audit](QA_AUDIT.md). Save schema 2 is unchanged and
existing saves load as before.

- Going Back from Promote and rebooking keeps both Loam Shell ticket prices inside
  the room's range, so a reload no longer drops a paid seat-sales contract.
- Lot-only Promote settings (live services, food, facilities) stay on the Lot, so
  they cannot block Open doors in another room.
- Start over begins the new career on the Lot even when the last show was in a
  later room; a locked room cannot be booked.
- A reload keeps every placed object, including a PA left behind when its stage
  was removed, and the 200-show history keeps its show numbers.
- The game starts when the browser blocks site storage, says once when progress
  is not being saved, and still offers a save code.
- A second tab follows the latest save instead of overwriting newer progress.

## 0.1.1 — 2026-10-07

- Makes the running Build expense easier to understand as **Show cost so far**,
  with its venue-and-equipment scope stated directly in the readout.
- Hides placement tiles outside Build in both the classic and 3D views so Show
  reads as an event rather than an editor.
- Guides the first booking toward the complete Suggested layout while keeping
  Build available for learning and changes.
- Keeps engine rules, balance, accounting and save schema 2 unchanged.

## 0.1.0 — 2026-10-07

This is the first explicitly numbered Front of House release, not the first
playable build or a 1.0 acceptance claim.

- Opens fresh sessions in the existing 3D venue view. A player who explicitly
  chooses 2D or 3D keeps that choice on later visits; 2D remains available.
- Preserves the application-owned classic fallback when WebGL, the renderer
  module or a supported 3D room is unavailable.
- Includes the delivered four-room career, live services, equipment, research,
  venue operations and the Summary/Ledger settlement design.
- Keeps save schema 2. No engine, balance, career, accounting or saved-game
  migration changes are part of this release.

Earlier deployments remain dated, unnumbered project history in
[`progress.md`](../progress.md) and the root [`CHANGELOG.md`](../../CHANGELOG.md).
Human art/camera/career acceptance, supported physical devices, venue
calibration and original-image rights remain open release gates.
