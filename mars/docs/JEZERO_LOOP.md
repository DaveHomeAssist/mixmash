# Jezero loop

Player-facing record for the first playable Garden OS × empire loop in Jezero Crater. The crater scene is `JEZERO_3D.md`. This file is the loop. It is not a new art ruling.

## Player problem

The live game was a click-to-gather grind with skills to level 99, a backpack of slots, and gear tiers. The direction is a greenhouse you grow and a colony that becomes a settlement. A new player should be able to land, plant, put the crew to work, live through one dust storm, and reach the second age in one sitting of about 10 to 15 minutes.

## Flow

1. Open `/mars/` and start. Jezero is the 3D view. The lander cache holds power, water, oxygen, food, regolith, and metals. Ada starts on farming. Ben starts on mining. The habitat is already up. Housing is 2 until the depot bunk is raised.
2. Raise the solar array, the greenhouse, and the depot bunk from the stocks. Click a ghost structure, or use Raise in the Colony tab. Solar keeps the storm from browning out life support. The depot bunk adds two housing berths. The greenhouse is the grow-bed.
3. Pick a crop and click a bed inside the dome. The bed scores the placement. Planting spends 1 water. A farmer harvests a finished crop and replants it. The player can set the next crop, or leave the bed fallow so the soil rests.
4. Assign the crew to farming, mining, building, or research. They walk to that work in the crater. Miners bring regolith and metals. Researchers add research on top of the habitat computer. A builder clears an equipment fault. The player does not click seams.
5. Sols are the engine sol: 100 ticks, about 60 seconds. On sol 3 a supply drop lands. On sol 5 the satellite warns of dust. On sol 6 a dust storm runs for two sols. It dims the lamps, cuts solar, and costs extra oxygen. If power is already empty, life support browns out. Holding oxygen through the storm counts as survived.
6. Population grows when food, oxygen, water, and housing allow, and not during the storm. The third colonist is the one the settlement gate asks for.
7. When the gate is open, Advance to Settlement. That unlocks the workshop, the research lab, and glasswheat. The reactor stays locked for a later age.

A tended potato or soy finishes in three growth sols, so a planting in the first minute is ready before the storm. An untended bed grows at about a third of that rate.

## Scoring

Adapted from Garden OS `story-mode/src/scoring/cell-score.js` and `bed-score.js`. Same shape: a weighted core, then neighbours, then fatigue, clamped to 0–10. Light keeps the weight of 2 that sun had. The other core terms are water, heat, soil, access, and the sol event in the season slot. Neighbours use the same companion, conflict, same-crop, and water-mismatch steps, clamped from -2 to +2.

Mars site, not a backyard wall:

| Term | What the bed uses |
| --- | --- |
| Light | Lamp row (the back four) is brighter. A dust storm cuts it. A flare adds a little. |
| Water | Base irrigation, plus the water extractor when it is online. |
| Heat | The habitat side of the dome runs warmer. A flare spikes it. A storm cools it. |
| Soil | Amended regolith, minus fatigue from the last crop. |
| Access | The airlock row is easier to tend. A tall crop does not care. |
| Season | Potato and algae like the cool dust. Soy and glasswheat like a clear or flaring sol. |
| Neighbours | Potato likes soy and fights algae. Soy likes both. The same crop next door is a small penalty. |

Heavy feeders (potato, glasswheat) add more fatigue than soy. Rotating to a different crop refunds a little. An empty bed sheds fatigue each sol. The Colony tab shows the factor numbers for the planted bed. Yield scales with the score: a well-sited plant returns more food than a poor one.

The bed grade is the occupied-cell average, plus a small diversity bonus, minus a penalty for a sparse dome. It is the Garden OS bed rollup, on a 0–100 grade, and it does not by itself open the settlement gate.

## Economy

Stocks are power, water, oxygen, food, regolith, and metals. Buildings produce and consume them once per sol. The top meters in the crater show oxygen and power as a percent of the stock cap. The overlay lists every stock, population, age, and the active event.

Food at zero pauses births. It does not wipe the save. A storm that drops oxygen under 8 does not count as survived. Another storm comes later in the deck.

## Ages

| Age | Opens |
| --- | --- |
| Outpost | Solar, greenhouse, water extractor, depot bunk. Crops: potato, soy, algae. |
| Settlement | Workshop, research lab, glasswheat. Housing +2. |

Settlement requires a survived dust storm, one greenhouse harvest, 12 food in store, a third colonist, solar, greenhouse, the depot bunk, and 4 research. The habitat computer adds 1 research a sol, so a researcher is helpful and not mandatory.

## What is frozen

Level 99, the backpack slot puzzle, and the gear forge still run on the legacy board. They are not the Jezero loop. The Skills, Pack, Forge, Build, Greenhouse, Depot, Research, and Travel tabs say so. `?view=2d` opens that board and labels the return path Legacy 2D. Dune Sea stays on it. Commands `gather`, `craft`, `smelt`, and the Great Storm still exist for that board and for the old tests. New commands are `raise`, `plantBed`, `planBed`, `harvestBed`, `assign`, `mend`, `advanceAge`, and a silent `pulse` the clock uses when the authority is current.

Saves are engine v5. A v4 local envelope is checked against the bytes it was signed with, then gains a colony block beside its buildings and inventory. An authority that does not know the colony yet leaves that local game in place.

## Clock

Offline, the page advances the engine about once a second, so crops and crew move without a click. Online, it sends `pulse` to the authority. If that authority does not know the colony commands yet, the session stays local and says so. The next authority deploy is what makes the loop server-owned.

## Budgets and CSP

No new art bytes. Meshes stay procedural vertex colours. Three.js stays the vendored same-origin module. The page CSP is unchanged: `script-src 'self'`, no blob images, no workers, no wasm. Draw budgets stay high ≤ 450 and low ≤ 250. The phone path is the low tier.

## Out of this slice

No rivals, no other regions in 3D, no Olympus Mons victory, no third age, no reactor. The nine-region map is still the plan, not this loop.

## Observable acceptance

- A new game can raise solar, greenhouse, and the depot, plant a scored bed, and see the factor breakdown.
- A farmer harvests and replants. A second potato on the same bed scores lower.
- Crew walk to farming, mining, building, and research.
- The sol-6 dust storm darkens the crater. Surviving it is part of the settlement gate.
- With those steps played straight, Settlement is available by sol 8, inside the 10–15 minute sitting.
- `?view=2d` still shows the classic board.
- Legacy gather still grants the old mining XP.
- Desktop high tier stays at or under 450 draw calls. Phone low tier stays at or under 250.
