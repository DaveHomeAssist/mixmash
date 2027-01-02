# Front of House Screen Flow

**Status:** Describes the build at 2026-10-02 (HUD steps 1 to 5 done, CT-DEC-12). Hand-written. The phases, actions and refusals it names are generated in [CATALOG.md](CATALOG.md); when the two disagree, CATALOG.md and the code win and this file is fixed.

This document covers every screen the player can reach, how they get there and how they leave, and what each control sends to the engine. Layout decisions and mockups are in [HUD.md](HUD.md); rules are in [RULES.md](RULES.md).

## Opening and title menu

Standard entry begins with the eleven-second empty-lot-to-show presentation, then a title menu. The completed venue remains behind the menu. First visits play the full sequence; returning visits get a brief reveal. Reduced motion and unavailable WebGL use the static completed scene. An unavailable animation library enters the playable game directly.

| Control or path | Result |
| --- | --- |
| Skip intro or Escape | Settle directly on the title menu; available during scene loading |
| Continue | Close the presentation and return to the current saved phase |
| New game, with no save | Enter the fresh Career booking screen |
| New game, with an existing save | Open the existing game-mode selection and confirmation |
| Replay intro | Replay the presentation, including from the game menu; retain the game and its save |
| Enable sound or Mute sound | Start optional generated production audio after a gesture, or use the shared mute control |
| Dark controls or Light controls | Change the existing device theme preference |

The scene owns its own equipment, crowd, camera and clock. Title keys do not reach gameplay shortcuts; focus stays inside the title controls until entry. Presentation never books, places equipment, spends cash or signs. Explicit renderer and QA URLs continue to enter the game directly for existing player and rendering checks.

## 1. The flow

This gameplay diagram begins after title-screen entry.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Book: new game, or a save in Book
    Book --> Build: pick a deal on an offer card (chooseDeal)
    Build --> Book: Back
    Build --> Promote: Lock the layout (confirmBuild)
    Promote --> Build: Back to the build
    Promote --> Show: Open the doors (confirmPromotion, pays what is due)
    state Show {
        [*] --> DoorsCrew: only with ?night-slice=1
        [*] --> Playback
        DoorsCrew --> Playback: choose bar or gate
        Playback --> Incident: clock reaches the incident window, or Skip
        Incident --> [*]: pick a response (respond)
    }
    Show --> Settle: response chosen; wind-down plays to curfew
    Settle --> SettlementWindow: Open the settlement
    SettlementWindow --> Settle: Close (Esc)
    SettlementWindow --> Show: Sign, on a multi-night run with nights left
    SettlementWindow --> Done: Sign (acceptSettlement)
    Done --> Book: Book the next show (nextShow)
    Done --> Book: Start over (retry)
```

Windows (Deals, Lot details, Object inspection, Clear confirmation, Last settlement, Show history) and the menu open over any screen and close back to it; they never change the phase, except signing in the settlement window. The full action-by-phase grid is [CATALOG.md section 3](CATALOG.md#3-transition-grid).

## 2. What is always on screen

| Area | Contents | Notes |
| --- | --- | --- |
| Top strip | MixMash hub link and Mute All (shared studio nav), title, the five-step stepper (Book to Settle; Done has no step), camera buttons (−, Fit, +, Turn), meters (Cash, Venue rep, Band), Menu (?) | "Band" is the booked act's relationship. On phones the strip takes two rows |
| Board | The isometric room on a canvas, focusable, with an `aria-live` status line | Fills the window under the strip. Dimmed in Book, Settle and Done; night lighting in Show |
| Panel | The current phase's controls | Desktop: corner plates in Build and Show, a right-hand sheet otherwise. Phone: a bottom sheet with tabs |
| Message line | Refusals and confirmations (`#msg`) | Every refused action shows the engine's message here ([CATALOG.md section 4](CATALOG.md#4-refusal-messages)) |

## 3. Screens

### Book (`book`)

| | |
| --- | --- |
| Purpose | Choose the room, the act and the deal |
| Arrives from | A new game; Next show or Start over from Done; Back from Build; a save in Book |
| Shows | Room tabs (locked rooms greyed), nights for Loam Shell, two offer cards with the act's relationship, draw, usual price and ask, and each card's deal buttons. On a career's first show the deals are explained under the buttons; after that, in the Deals window (ⓘ) |
| Controls → engine | Room tab → `chooseVenue`. Nights → stored with the deal. Guarantee, Door deal or Sponsor (Split Acre) on a card → `chooseDeal` with that act. A refused door deal says why on the card |
| Leaves to | Build |

### Build (`build`)

| | |
| --- | --- |
| Purpose | Lay out the room until it passes R-18 |
| Arrives from | Book; Back from Promote |
| Shows | Full board with placement tiles and sightlines on. Top left: phase card and message. Top right: capacity, power bar, clear view, blocked tiles, staff, **Show cost so far** for the venue and placed equipment, the readiness line, Fence, Sightlines and Details. Bottom left: Select (the default), tools 1 to 8 with sprites and costs, Bulldoze, Rotate, Undo, Redo. Bottom right: Suggested layout, Clear, Back, **Lock the layout**. The first booking explains that Suggested layout supplies a complete editable starter. |
| Controls → engine | With a placement tool, click or Enter on a tile → `place`. In Select, click/touch/Enter → inspect the current object without changing the layout; a dashed footprint marks it. Escape closes dialogs/menu first, then returns a placement tool or bulldozing to Select. Bulldoze or Delete → `remove`. Fence → `place` or `remove` the fence kit. Suggested layout → `setLayout` with the room's starter. Clear → one dialog showing the current object count; confirm → `setLayout` with nothing. Cancel preserves the layout. Details → Lot details window (remove any object by name). Undo or Redo → `setLayout` with the layout from before or after the last change (a bulldozer drag is one change; the list is kept in memory only and clears when the phase changes or a game is started or loaded). Lock the layout → `confirmBuild` (refused with the missing items until ready) |
| Phone | Peek sheet with tabs Lot, Tools, Actions |
| Leaves to | Promote, or Book |

### Promote (`promote`)

| | |
| --- | --- |
| Purpose | Set the price and ads, and see the likely crowd before paying |
| Arrives from | Build |
| Shows | Ticket price, three ad channels (flyers, social, radio), seat price in Loam Shell; forecast crowd range, buzz, ticket money range, ad spend, **due before doors**, and the presale chart. Split Acre bookings with site zones add one row of vendor deals (**Flat / Split / Curated**, with a vendor row placed) and one coverage line (**Camp / Vendors / Staff %**) under the ads |
| Controls → engine | Sliders → `setPromotion`. Vendor deal → `chooseVendorPlan`. Back to the build → `back`. **Open the doors** → `confirmPromotion` (refused if what is due is more than cash) |
| Phone | Tabs: Price and ads, Forecast, Presales |
| Leaves to | Show, or Build |

### Show (`show`)

| | |
| --- | --- |
| Purpose | Play the night and answer one incident |
| Arrives from | Promote; signing a night of a multi-night run with nights left |
| Shows | Night board with beams and crowd; placement tiles are hidden. Top left: "Doors are open", the clock (19:00 to 23:00), the segment strip and the status line. Bottom left: the feed (last four lines). Bottom right: crowd in the room and the show clock controls (Play/Pause, 1×/2×/4×, Skip to next decision). Top right, when the incident arrives: its card with every response, its cost and its consequence, and Locate (centres the PA, gate or stage) |
| Controls → engine | A response → `respond` (refused if it costs more than cash). Doors crew card (opt-in trial) → `chooseDoorCrew`. Play/Pause, the speeds, Skip and Locate change only the view |
| Timing | See section 5. Reduced motion jumps straight to the incident |
| Phone | Peek sheet with tabs Problem and Night; the incident brings Problem forward |
| Leaves to | Settle |

### Settle (`settle`)

| | |
| --- | --- |
| Purpose | Read the night's money and sign it |
| Arrives from | Show |
| Shows | A one-line phase summary and **Open the settlement**. The settlement window opens on Summary: contextual act/room/show/time, one promoter result, attendance, satisfaction, one verdict, a compact financial bridge, one win and one next priority. Ledger pages retain Section A revenue, Section C costs, Section B deal, crowd detail and linked receipts. The fixed footer shows reputation, relationship, cash after signing and **Sign & Continue** |
| Controls → engine | Sign → `acceptSettlement`. Close returns to the summary without signing |
| Phone | Top-level Summary and Ledger tabs; Ledger pages: Revenue, Costs, Deal and Crowd. Each page remains contained without window scrolling |
| Leaves to | Done, or Show for the next night of a run |

### Done (`done`)

| | |
| --- | --- |
| Purpose | See where the career stands and start the next show |
| Arrives from | Settle |
| Shows | A good or rough night heading, the tier goal checklist with progress, one line on the last show, Last settlement and Show history buttons |
| Controls → engine | **Book the next show** → `nextShow` (disabled, with the amount needed, when no offer is affordable). Start over → `retry` |
| Leaves to | Book |

## 4. Windows and the menu

| Window | Opened from | Contents | Notes |
| --- | --- | --- | --- |
| Settlement | Settle: Open the settlement | Summary plus the authoritative paged Ledger, with Sign & Continue in its footer | Signing is the only phase change a window makes |
| Last settlement | Done | The signed sheet, read-only | Nothing to sign |
| Show history | Done | Every settled show, newest first | The only window allowed to scroll |
| How the deals work | Book: Deals (ⓘ) | Guarantee, door deal, and sponsor in Split Acre | |
| Lot details | Build: Details | Every placed object with a remove button | Keyboard route to removing by name |
| Object inspection | Build: Select, then click/touch/Enter on an object | Name, coordinates, footprint, rental cost and Remove | Never places; removal uses existing Undo and returns focus to the canvas. Selection is transient and clears after layout/phase/load/history changes. A 3D tap's following click is consumed even if the new dialog covers its position; a fresh tap operates the dialog normally |
| Clear confirmation | Build: Clear | Object count, Cancel and Clear all objects | One confirmation, one undo step; cancel returns focus to Clear |
| Advisory desk | Menu → Advisory desk, every phase | Overview with one current priority; Ticketing, Talent and Operations evidence pages | Review opens existing controls/receipts; Back to advisory returns to the selected page; Refresh advice reads current state without actions |
| Menu | Menu button or ? | Dark controls, full screen, source link, New game (Career, Sandbox, Wet lot), keys help, Save and load | New game asks for a second press when a game is under way |

All windows are modal dialogs: focus moves in, Tab stays inside, Escape or Close returns focus to the button that opened them.

## 5. Show night timeline

Since 0.5.0 the night plays on the show clock (`show-clock.mjs`, `SHOW_CLOCK` in `data.mjs`): one game minute per real second at 1×, so doors to curfew takes 4 minutes at 1×, 2 at 2× and 1 at 4×, in every room. It pauses itself at the incident (and at the opt-in doors crew card). Segments and feed beats come from `show-timeline.mjs`. The clock maps the night to 19:00 to 23:00 (`clock()`). Incident windows come from `INCIDENTS[].window` in `data.mjs` ([R-11a](RULES.md#r-11a-incident-timing), [CATALOG.md section 7](CATALOG.md#7-incidents)).

| Share of night | Clock | What happens |
| --- | --- | --- |
| 0 | 19:00 | Doors open; feed: how many already hold tickets. With `?night-slice=1`, the doors crew card pauses here |
| 0.05 to 0.15 | 19:12 to 19:36 | Rain at doors can arrive |
| 0.05 to 0.2 | 19:12 to 19:48 | Gate jam at doors can arrive |
| 0.15 | 19:36 | Feed: walk-up is buying at the gate |
| 0.3 (`ACT_ON_STAGE_AT`) | 20:12 | Feed: the act takes the stage |
| 0.4 to 0.8 | 20:36 to 22:12 | PA dropout can arrive |
| 0.88 to 0.95 | 22:31 to 22:48 | Noise curfew can arrive (Loam Shell and Split Acre) |
| After the response | to 23:00 (or the curfew cut) | The rest of the night plays on the same clock, at least 3 real seconds; the phase is already Settle and the settlement window waits. Skip to curfew (N) or Open the settlement skips it. Signing during it finishes it |

## 6. Edge paths

| Situation | What happens |
| --- | --- |
| Reload or return later | The save is migrated and validated (`migrateSave`, `normalizeState`) and the game reopens in the last phase its contents support. A reload in Show restarts that night's playback; the incident is re-derived from the seed, so it is the same one |
| Save code | Menu → Save and load. A code from another game or a damaged code is refused and changes nothing; a version 1 code converts |
| Two tabs on one game | When another tab saves, this tab switches to the latest save and says so, so a stale tab cannot sign, book or build over newer progress. A page restored with the browser's Back button reloads the save the same way |
| Storage blocked or full | The game still starts. The message line and Menu → Save and load say once that progress is not being saved; Copy code still produces a save code from the game in memory |
| New game while one is under way | Career, Sandbox or Wet lot asks for a second press before erasing |
| Out of money | Done disables Book the next show and names the amount needed; Start over stays open . Start over from a room the new career has not unlocked begins on the Lot |
| Multi-night run (Loam Shell) | Each night settles on its own. If the next night is unaffordable, the run ends at Done |
| A refused action | The engine's message appears in the message line; nothing changes |
| Reduced motion | Show skips the playback to the incident |
| Phone (under 680 px) | Board on top, the panel in a bottom sheet with tabs; no page or sheet scrolls |

## 7. Keys, mouse and controller

| Input | Where | Does |
| --- | --- | --- |
| ? | Anywhere outside a text field | Opens or closes the menu |
| Escape | Window/menu first, otherwise Build | Closes the dialog/menu; otherwise cancels placement or bulldozing and returns to Select |
| 1 to 8 | Build | Picks Stage, PA S, PA M, Lights, Bar, Restroom, Gate, Exit |
| A, W | Build at Loam Shell and Split Acre | Picks Bar tent (A) and Restroom block (W) |
| Arrows | Board, Build | Moves the build cursor |
| Enter or Space | Board, Build | Places with a placement tool, or inspects the object in Select (Space acts on release; held with a drag it pans) |
| Delete or Backspace | Board, Build | Removes at the cursor |
| R | Board, Build | Rotates the next object |
| B | Board, Build | Bulldoze on or off |
| Ctrl+Z or ⌘Z | Build, outside a text field | Undoes the last change to the layout |
| Ctrl+Shift+Z, Ctrl+Y or ⌘⇧Z | Build, outside a text field | Redoes a change that was undone |
| Space | Show and its wind-down, outside a text field | Pauses or plays the show clock (a real Space on another focused button presses it) |
| [ and ] | Show and its wind-down | Slower and faster: 1×, 2×, 4× |
| N | Show and its wind-down | Skip to the next decision; after the answer, skip to curfew |
| Q | Board | Turns the view a quarter |
| + / − / 0 | Board | Zoom in, out, fit |
| Shift + arrows | Board, zoomed | Pans |
| Mouse wheel | Board | Zooms |
| Middle drag, right drag or Space + drag (any drag outside Build) | Board, zoomed | Pans; a right click without a drag removes in Build |

Every key above comes from one table, `front-of-house/controls.mjs`, which both key handlers in `game.js` read. The menu's key list must match it word for word, and `test-engine.mjs` fails on two bindings that one key press could trigger together, or on a key the browser owns (Tab, F1 to F12, Ctrl or Cmd with W, T, N or L).

**Controller (since 0.4.9).** A standard-mapping gamepad sends the key of the binding each button names (`PAD_BINDINGS` in `controls.mjs`), so it follows the same phases and window rules. A presses the focused control (on the board in Build, Enter); B is Escape; the D-pad or left stick moves focus between controls, or the build cursor when the board has focus in Build; LB/RB step focus; X is R (in a show, Space: pause or play); Y is B (in a show, N: skip); LT/RT zoom; View/Back fits; Menu/Start is ?; the left stick press focuses the board; the right stick press is Q. The menu lists these rows word for word, and `test-engine.mjs` fails on two rows sharing a button or a row sending a key its binding would not match. The page polls only while a controller is connected.

## 8. Keeping this current

Update this file in the same change as any new screen, window, tab, control or edge path. A new phase or action also needs a line in `tools/docs.mjs`, which fails the build until it has one.

## Live services in every room (0.9.0, CT-DEC-43 A)

Promote shows the **Live services: On/Off** button in every room with a bar or bar tent (it was Lot only), next to the room's other settings. With Split Acre's five Promote actions the button reads **Live: On/Off** (accessible name unchanged) and the row tightens its gaps, so it stays one line at 1024 × 700. The window is titled **Live services**; the checkbox starts checked for a new booking. Outside the Lot it names the crew size, says tickets settle on the room's own rules, and lists gates, bars and bar tents instead of the Lot's connected-access line. In the show, the Controls readout says **Bar crew of N at admission/the bar** outside the Lot, and the Services money line reads **Bar $X, paid at settlement. Tickets settle on this room's own sale rules.** Everything else is the Lot screen below. Checked by the room journeys in `test/front-of-house-live-smoke.mjs` (Club, Loam Shell, Split Acre at 1440 × 900).

### Live crew controls (Q-004, for 0.11)

| Control | Appears | Does |
| --- | --- | --- |
| **Send** menu | Crew of more than one | Picks a worker, or leaves it on **next free worker**. Options show each worker's post |
| **Admission** / **Bar**, or **Main gate** / **Main bar** / **Side gate** / **Side bar** | Crew of more than one; four at Split Acre with stage accounts | Sends the picked worker. Shows how many stand there; disabled when the pick is already there or walking |
| **Help admission** / **Return to bar** | Crew of one, and shows saved before 0.11 | As on the Lot |

The line above them says how many workers are travelling and when the next arrives. Keyboard and touch use the same native menu and buttons; the live show still has no shortcut keys or controller mapping of its own. A live lineup day's clock starts at 12:00. Checked in `test/front-of-house-live-smoke.mjs` at four sizes.

## Live Lot services trial (FOH-O01b)

Promote gains a Live services settings button on the Lot, showing On/Off. Its window contains the opt-in checkbox. It explains the effect on settlement, the required bar, the known arrival pattern and paused starting clock. It is saved with the promotion and show; the existing doors snapshot remains a separate experiment.

Show keeps the corner HUD. Services displays admission/bar queue counts, oldest waits, current processing rates, current-rate wait estimates, actual bar service/loss and held receipts. Controls provides the worker's current station or travel ETA, Help admission / Return to bar, Play/Pause, +5 min, Next event / Close show and a 1×/4×/12× clock selector. Touch controls are at least 44px high. Worker buttons disable during travel or at the current station. Clock controls disable at an unanswered incident; the Problem tab receives focus. After responding, the clock remains paused and focus returns to Play. Reload restores logical time, queues and travel, with playback paused.

The pilot's board draws the actual admitted population, with integer allocation fixing fractional crowd overdraw for this mode. Distinct admission/bar movement remains FOH-O01c; the current markers are not individual agents. Camera and theme changes cannot advance or settle services. Reduced motion retains the same controls and counts.

Settlement retains its existing window. The live pilot splits Revenue and Deal into separate phone tabs to keep both reachable without scrolling. The Crowd tab reconciles presales, walk-up cash, refunds, cancelled future demand and abandonment; the Bar row reports served/lost requests. Signing pays the existing career transition once. Invalid checkpoint recovery is explicitly reported on Show; cash and already-paid response costs are retained.

The live Services view separates blue outside admission samples, gold inside bar samples, ordinary floor guests and an orange worker. The Live services settings explain the colors and representative limit; exact queues and receipts remain in the HUD. Controls keep their position while staffing status and counts change.

### Club preview and fixed scenery

The Camera window's explicit3D preview supports all four venues. Its Wide, FOH, Stage and Plan controls use the selected room's bounds. Classic remains the default, and graphics failures use the existing fallback explanation. Fixed pillars and the suspended house PA cannot be removed; a click on opaque fixed scenery does not select equipment behind it. New placement and its ghost reject pillar overlaps. The informational board status remains announced but never intercepts pointer/touch input.

### Loam Shell preview

The existing seat/lawn price and held-night controls retain their behavior. The3D view distinguishes the shell profile and seating/lawn guides within the28×18 room. Guides are illustrative floor decoration: they do not reserve tiles, steal clicks or change the400-seat allocation. Split Acre has its own technical preview below.


### Split Acre preview

The Camera window adds a keyboard-accessible Side stage preset for Split Acre. Wide and Plan fit both stages in the 52 × 24 presentation extent; the editable main yard remains 40 × 24. Taps outside that yard never place equipment. The fixed annex is provisional scenery, not extra capacity or calibrated physical dimensions. New versioned shows distribute representative guests using the actual stage accounts, with at most180 samples across the whole site. Legacy unknown side allocation remains explicit. Cameras, graphics recovery and room changes never change cash, attendance or saved state.


### Zoomed site overview

Split Acre shows a small desktop overview above Fit zoom. The blocks rotate with the view; a white outline shows the visible ground and a white dot marks the camera target. The3D overview includes the fixed annex; the classic overview uses the existing yard. Click or drag a valid map location to pan without placing equipment or changing zoom. Arrow keys pan, Enter centres, Home returns to Fit, and Escape returns focus to the board. The map hides at Fit, on phones and when a compact window has no safe HUD gap. Crowd tint is illustrative; stage accounts remain the numeric authority. Camera state is not saved.

### Outdoor Set time receipt

Outdoor Deals has Guarantee/Door/(Sponsor)/Curfew pages explaining the pre-booking rule. Actual curfew choices quote their end time and existing fee. The settlement header's SET ENDED time opens a contained Set time window: start, actual end, played/lost minutes, demand/bar rules and Back to settlement. It works in signed history and after reload. Unsupported saved terms display a cash-preserving recovery notice instead of an invented time. Reduced motion and normal wind-down end at the same authoritative minute.

### Festival touring controls

New Festival bookings disclose the combined touring rental, with a Rider page in Deals describing both fixtures, power and footprint. Build exposes VIP deck (V) and Buses (U), only on marked Festival bookings; Suggested layout includes both. Standard rotation, selection, removal and undo/redo apply. Missing fixtures prevent Lock layout. Room/Stage accounts include a Rider page with current counts and rentals. Settlement lists VIP deck and Bus compound as shared site costs; Site/Production cost pages preserve readable contained receipts. Legacy shows do not silently acquire fixtures or requirements.

### Release wording correction (2026-10-04)

The top-strip relationship is labeled Act, with an explicit relationship tooltip and accessible name. The non-live Show card uses Show night while its clock/status owns timing. Settlement advice describes response trade-offs and asks players to check room sound/lighting before hiring gear. The Done screen calls its affordability figure a basic no-ad estimate and discloses that kept rentals can cost more. Rules, prices, timers and saved results are unchanged.

### Advisory desk (FOH-U05)

Overview opens by default at every width. All four pages reuse arrow-key tabs, labelled tab panels,44px controls and the existing modal focus loop. Ticketing uses pre-door forecast ranges and booked prices, current observed admission counts, or recorded Last show totals according to phase. Talent uses available acts, booked payment terms and the existing relationship/held-night receipt. Operations uses existing layout/doors refusals, current visible incident/service evidence, then the recorded weakest satisfaction dimension. Unsupported evidence reads unavailable. Advice never reads a hidden future draw or response outcome.

Review opens Deals, Ticketing, Seats and lawn, Stage accounts, Held nights or the existing settlement where supported; otherwise it closes the desk and focuses the relevant current phase control. Back to advisory preserves the selected category. Closing restores the original menu trigger. A newly visible incident refreshes the open desk without focusing a response behind the modal. Signed settlement has no signing action. No new engine action, timer, economics or saved desk state is introduced.

At heights560px or below, Advisory reuses the compact parts pager: evidence rows and Review remain reachable without scrolling, and Refresh remains in the footer. A linked receipt retains its accessible Back to advisory control across category and part changes. Returning selects and focuses the same specialist tab; a refresh retains the current compact part when possible. Compact settlement actions share the existing footer action row.
