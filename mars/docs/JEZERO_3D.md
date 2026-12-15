# Jezero 3D slice

The play loop on this scene is the greenhouse and settlement game in [JEZERO_LOOP.md](JEZERO_LOOP.md). This file is the crater scene.

Player-facing record for the first 3D MarsScape view. DEC-80 is the art ruling: procedural or AI-generated art, approved from in-game screenshots, with no production gate. This file is the feature brief for the Jezero scene that landed with that direction. It is not a new ruling.

## Player problem

The colony is still a flat board. The intended game is a greenhouse and terraforming loop that feeds an empire. Players need a crater they can read in 3D, starting where the expedition already starts.

## Flow

1. Open `/mars/`. After Start Expedition the Landing Basin is Jezero Crater, framed close on the colony with the rim as backdrop. Structures are pressurized modules: a domed hab with an airlock and regolith bags, cylindrical depot tanks, an angled solar array, a glass greenhouse dome with grow-beds, a dish on the lab, and a reactor ring. No pitched roofs or porches. Resource seams the player can use, two colonist figures, a rover, and a marked landing pad sit with them.
2. Click a seam to gather. Click a ghost structure to place it. Click an empty grow-bed to plant a potato once the greenhouse is built. A growing crop opens the Greenhouse panel. A ready crop harvests. A blighted crop is treated. Those clicks send the existing engine commands.
3. Drag to pan, scroll or pinch to zoom, right-drag or twist two fingers to rotate. Double-click resets the camera. The 2D map button stores the choice and drops a forcing `?view=` so the classic board can come back, including from `?view=3d`.
4. `?view=2d` opens the classic board and keeps that button as Reset view. Dune Sea, and any region that is not the Landing Basin, stays on the classic board. If WebGL fails, the page stays on the classic board.

## Smallest scope

One crater, one renderer, the current gather / build / plant commands. The grow-bed is the engine's existing farm plots, drawn as a grid in front of the greenhouse. Colonists are figures: one walks to the player's grid cell, one stands by the habitat. They do not work on their own.

## Exclusions

No new simulation. Site-factor scoring, soil fatigue, seasons, colonist jobs, tech ages, rivals, and the Olympus Mons victory are later loops. Dune Sea has no 3D scene. No new save fields. No glTF payload: the meshes are procedural vertex colours so the page CSP stays `script-src 'self'` with no blob images, workers, or wasm. Three.js 0.184.0 is vendored under `mars/vendor/three/`.

## Rules, data, and saves

Commands are unchanged: `gather`, `build`, `plant`, `harvest`, `treat`, `service`. Skill-locked seams stay off the map until that level is met, same as the classic board. The greenhouse must exist before a plot accepts a crop. Saves stay on engine v4. The only new browser storage key is `marsscape.view.v1` (`2d` or `3d`).

## Dependencies

`mars/engine.mjs` for state and commands. `mars/game.js` for the command queue, the classic board, and the view switch. DEC-80 for the art ruling. The private Next Steps board is not in this repository, so this brief does not claim that board was refreshed.

## Risks

- Headless SwiftShader frame counts are not a phone FPS measurement. The low tier is the phone path: no realtime shadows, pixel ratio at most 1.25.
- A `?view=2d` link still treats the corner button as Reset view. Leaving that page for 3D is the 3D Jezero control only after the query is cleared, or by opening `/mars/` with the stored choice.
- The dust-storm preview (`?storm=1`) is visual. It does not start the Great Storm.

## Observable acceptance

- `/mars/` shows the crater and can gather, place a building, and plant in the grow-bed.
- `?view=2d` still shows the classic board, including the sol-1 seam labels.
- `?view=3d` followed by the 2D map button shows the classic board.
- Clicking a growing crop opens the Greenhouse panel.
- Desktop high tier stays at or under 450 draw calls. Phone low tier stays at or under 250. New art bytes stay at 0. The measured frame is `view3d/budget-report.json`.
