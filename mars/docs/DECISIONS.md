# MarsScape Decision Log

This file is the repository record for MarsScape product and production decisions that affect more than one implementation surface. Renderer measurements remain code-owned by `mars/render-contract.mjs`.

## DEC-79: Gate production art through a renderer-native golden slice

- Date: 2026-08-27
- Status: Superseded by DEC-80 on 2026-12-06
- Owners: Dave Robertson / MarsScape
- Applies to: art direction, commissioned assets, sprite loading, validation, gameplay rendering, and promotional production order

### Context

The current MarsScape board is a 2:1 dimetric canvas renderer. Earlier art planning targeted a flat DOM renderer and left the final visual endpoint open. Canonical `gh-pages` has since shipped a render contract, 33 runtime pixel maps, a cached `ImageBitmap` draw seam, a Pixel Art toggle, and procedural fallback. PR #8 contains useful pre-pipeline rationale but conflicts with this newer state.

Bulk commissioning before the class canvases, anchors, footprints, state system, failure behavior, and in-renderer approval loop are locked would make a full batch vulnerable to projection and integration rework.

### Decision

1. Use full isometric pixel art for interactive board entities.
2. Keep elevated procedural rendering as the missing-asset and Pixel Art off fallback.
3. Keep painterly art beyond the board as horizon, sky, and distant ridges.
4. Derive export sizes, ground anchors, footprint origins, zoom, palette, lighting, state, animation, and performance rules from executable render contract v3.
5. Require an automated validation report, footprint contact sheet, and visual-regression screenshots for commissioned exports.
6. Run one paid artist test before bulk production.
7. Record paid-test and complete-golden human approval only inside MarsScape at 1.0 gameplay zoom, after each scope's required renderer evidence is complete.
8. Block production scaling until that approval is recorded.

### Required paid test

- Base-soil terrain tile.
- Habitat active and damaged variants.
- Astronaut functional animation.
- Blue crystal node.
- Renderer-ready PNG exports.
- Layered editable source files.

### Failure contract

| Failure | Required renderer or pipeline response |
| --- | --- |
| Missing sprite | Warn once and retain procedural or emoji fallback. |
| Invalid dimensions | Fail validation with actual and expected dimensions. |
| Invalid anchor | Flag footprint mismatch and block approval. |
| Broken animation | Load frame `01` statically and report the broken clip. |
| Slow decode | Warn and preserve the cached `ImageBitmap` path. |
| Missing editable source | Block final asset approval. |
| Invalid editable source | Reject malformed, flattened, renamed, or dimensionally invalid native files and block final asset approval. |

### Consequences

- Existing runtime maps remain valid fallback/reference art but are not automatically final production anchors.
- Canonical asset states are blueprint, construction, active, disabled, and damaged.
- The artist contract and golden-slice manifest are versioned with the renderer.
- Runtime index v2 binds every commissioned frame path to the exact exported PNG SHA-256; mismatched served bytes fall back and cannot earn commissioned credit. Runtime identity schema `marsscape-runtime-assets/v2` also binds all ordered render-affecting asset metadata, so geometry, anchor, footprint, fallback, state-order, or animation-timing drift invalidates existing approval evidence.
- Persistent fetch, integrity, decode, dimension, and unavailable-decoder failures are cached for the current index generation; repeated renders stay on fallback without retry churn, while an explicit index reload starts a new retry generation.
- Approval requires every exact manifest-scoped indexed frame cached with zero pending, missing, or failed frames. A failed noncurrent frame blocks all package coverage and the scoped frame census is bound into the receipt.
- V3 receipts bind package identity, the deployed review-surface hash, and seven immutable checklist IDs. Paid-test receipt v3 retains the v2 commissioned 1.0x matrix and functional-animation ledger. Full-golden receipt v3 requires the v3 ledger for all 24 canonical beat/zoom/lighting tuples, all four commissioned 1.0x lighting profiles, procedural fallback, commissioned reduced motion, 300 qualifying commissioned animated 1.0x samples, and the final seven human attestations.
- A receipt's client SHA-256 digest establishes integrity only, not reviewer authentication. Canonical approval requires the exported receipt plus an external Git author/reviewer identity linked in this decision record.
- PR #8 was closed without merge as superseded after its useful rationale was preserved in canonical docs.
- Production order is terrain/transitions, core buildings, resources/extraction, units/vehicles, construction/damage, props/decoration, advanced animation, then promotional paintings.

### Evidence and links

- `mars/render-contract.mjs`
- `mars/sprite-canvas.mjs`
- `mars/commissioned-art.mjs`
- `mars/golden-scene.html`
- `mars/docs/ART_DIRECTION.md`
- `mars/docs/ART_ROADMAP.md`
- `mars/docs/ART_AUDIT.md`
- `mars/art/golden-slice.json`
- `mars/art/golden-scene.json`
- `mars/art/reports/artist-test-approval.json`
- `mars/art/reports/golden-approval.json`
- Historical review: `https://github.com/DaveHomeAssist/mixmash/pull/8`

## DEC-80: Approve art from in-game screenshots and retire the production gate

- Date: 2026-12-06
- Status: Accepted
- Owners: Dave Robertson / MarsScape
- Supersedes: DEC-79's art sign-off gate
- Applies to: art direction, commissioned assets, validation, and the golden-scene review surface

### Context

DEC-79 blocked new art until a full sample set passed a renderer-native golden slice, a paid artist test, and seven in-game acceptance checks. That tooling grew far larger than the game, and only 8 of the 108 required files were ever made. Dave dropped the gate on 2026-12-06. MarsScape's next art is 3D (three.js and GLB models), so there will be no further 2D sprite production batch.

PR #11, the DEC-79 paid-test candidate, merged on 2026-10-17. Merging it did not record human approval and does not keep the gate in force.

### Decision

1. The DEC-79 production gate is retired. No sample set, paid-test receipt, golden-scene ledger, contact sheet, or machine report blocks art.
2. Art is AI-generated or procedural. Dave approves it from in-game screenshots.
3. The next art target is 3D models, not a 2D sprite pipeline.
4. Until that renderer lands, the current board keeps its procedural and code-owned fallback. A commissioned PNG that is already in the runtime index still draws. A missing sprite does not block play.
5. The golden-scene review surface, asset validator, visual-regression gate, approval reports, and their CI checks are removed.

The measured 2D render contract remains only so the current board keeps drawing. It is not a production gate for new art.

### Consequences

- Missing art warns in the console at most and falls through to the existing sprite or procedural drawing. The title card does not report cache counts.
- Map labels show resources the player can use now. Skill-gated nodes, including the level 55 rare-earth seam and the level 75 iridium lode, stay off the map until that skill level is met. Unbuilt structures keep a hit target; their names stay in the Build tab and appear on hover or keyboard focus.
- Historical DEC-79 files that described the gate are deleted. The eight existing runtime PNGs stay until the 3D renderer replaces this drawing path.
