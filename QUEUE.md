# QUEUE.md — MixMash two-week queue (2026-12-21 to 2027-01-04)

> **One task list:** `DB | Agent Work Queue` in Dave's Notion is the task list for every agent, and its page holds the full rules. This file is this repo's claim lock and working copy of those rows. Claim here first by push, then set the matching row (Queue Key `mixmash/Q-001`) to agree. Every new task gets a row too. Close both in the same session, with the date, the result and a commit or PR link. If the two disagree, check git and the PR, then correct both. If you cannot write to Notion, update this file and say so in your report.

## How to Claim
Any agent (Grok Bot, Codex, Claude) works from this file. Sync first (`git fetch` and rebase on `gh-pages`), pick the highest-priority `open` task whose dependencies are `done`, then claim it by commit `queue: claim Q-00N (<agent>:<host>)` pushed to `gh-pages` (this repo's default branch; there is no `main`). If the push is rejected, rebase and re-read this file: if someone else claimed it, pick the next `open` task. Never force-push or overwrite an active claim. Do the work on a feature branch/PR, merge when CI is green, verify live, then commit `queue: complete Q-00N (<agent>:<host>)`. Leases default to 2 hours; one active claim per agent. Spending, destructive deletions, external sends and project-tracker writes are parked as `blocked`.

Claim identity format: `<agent>:<host-or-bot>`, for example `grokbot:mixmash`, `codex:<host>`, `claude:<host>`.

## Phase 1 — Verify unknown-state backlog items before coding

- [x] **Q-001** — Pitch Riot: stop the music while paused
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-21T23:48:11-05:00`
  - `lease_until:` `2026-12-22T01:48:11-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/244
  - `done_when:` In `/pitch/`, pausing (P, Escape, pause pill, gamepad Start, window blur) stops the music bed; hiding the tab (`visibilitychange` to hidden) pauses the match or halftime show and stops the music; resuming restarts the cue for the state being resumed (match or halftime) exactly once. A focused regression test covers pause/hide stopping music and resume restoring it once, and CI is green.
  - `notes:` Shipped 2026-12-22: squash-merged as `932d6e2` (PR #244). Adds a `visibilitychange` handler that pauses the match or halftime show when the tab is hidden, `stopMusic()` in `pauseGame()`, and `startMusic()` for the interrupted state in `resumeGame()`. Regression test `test/pitch-pause-music-smoke.mjs` runs in `npm run smoke:mobile`. CI on PR #244 green (`test`, `foh-regression`, `mars-3d-report`, `horseshoes`). GitHub Pages deployment for `932d6e2` succeeded; live https://mixmash.games/pitch/ returns HTTP 200 and serves the merged `pitch/index.html` byte-for-byte (includes the `visibilitychange` pause handler, `stopMusic()` in `pauseGame()` and the resume `startMusic()` call).

- [x] **Q-002** — MIXMASH: pause when the tab is hidden, with a touch-accessible resume
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-22T00:57:05-05:00`
  - `lease_until:` `2026-12-22T02:57:05-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/246
  - `done_when:` On live `/play/`, hiding the tab pauses play. Verify there is an explicit resume a touch-only player can reach; if play restarts on its own when the tab returns, add a visible "Tap to resume" control. Record the finding, and ship a fix only if one is needed.
  - `notes:` Finding (2026-12-22, local and live https://mixmash.games/play/, desktop and touch emulation): hiding the tab stops the game loop, but coming back restarts it with the match still `playing`, so play resumes on its own and no resume is asked for. Fix in PR #246 (`fix/q-002-mixmash-hidden-pause`, commit `8d9f6a9`): hiding the tab moves a `playing` or `training` match to `paused`, so returning leaves the pause screen up, which offers P / Start and, on touch, "Tap to resume" (a stage tap resumes). Regression test `test/play-hidden-pause-smoke.mjs` runs in `npm run smoke:play`; it fails on the old code and passes with the fix. Local: `npm test` 608/608, `smoke:play` pass. Shipped 2026-12-22 1:51 AM ET: squash-merged as `4df15ca` (PR #246). CI on PR #246 green (`test` 42m58s, `horseshoes` 16m58s, `foh-regression`, `mars-3d-report`). GitHub Pages deployment for `4df15ca` succeeded; live https://mixmash.games/play/ returns HTTP 200 and serves the merged `play/index.html` byte-for-byte (includes the `visibilitychange` handler that pauses a live match and the touch "Tap to resume" pause screen). Live readback `SMOKE_BASE_URL=https://mixmash.games/ node test/play-hidden-pause-smoke.mjs`: ok.

- [x] **Q-003** — Shared nav contrast and HUD overlap on `/empires/` and `/play/`
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T16:54:53-05:00`
  - `lease_until:` `2026-12-28T18:55:00-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/247 (merged, `31b52ca`)
  - `done_when:` The shared hub navigation on `/empires/` and `/play/` is checked on phone and iPad landscape sizes for readable contrast and for overlap with each game's HUD. Findings are recorded with screenshots; any overlap or contrast bug found is fixed, tested and verified live.
  - `notes:` Released 2026-12-24: PR #247 merged to `gh-pages` as `31b52ca`. The claim by `grokbot:mixmash` expired 2026-12-22 03:53 ET. Left to do: check the live `/empires/` and `/play/` pages on phone and iPad landscape sizes, then close. Finding (2026-12-22, live and local, headless Chromium): nav contrast is fine (labels 15.15:1 to 17.68:1 on the opaque bar) and nav targets are 44 px, but the open nav bar covered HUD content. EMPIRES: covered the resource chips at 390x844, 844x390, 667x375, 1024x768, 1180x820, 1280x720 and 1440x900. /play/ Time Match: covered the top-centre clock on 844x390 and 667x375. /play/ Platform Rush: covered the top-left Rush card on 844x390, 667x375, 1180x820, 1280x720 and 1440x900. Fix in PR #247 (`fix/q-003-nav-hud-overlap`, commit `2ce49ac`): in EMPIRES the resource row drops below the open bar during a match; in /play/ the nav moves down below the clock or Rush card while such a match is on screen. Regression test `test/nav-hud-overlap-smoke.mjs` runs in `npm run smoke:mobile`; it fails on gh-pages (15 overlaps) and passes with the fix. Local: `npm test` 608/608, `empires-shell-smoke` ok, `smoke:play` ok. Live check 2026-12-28 4:56-4:58 PM ET by `grokbot:mixmash`: https://mixmash.games/empires/ and https://mixmash.games/play/ both HTTP 200 and byte-for-byte identical to `origin/gh-pages` `empires/index.html` and `play/index.html`. `NAV_HUD_BASE_URL=https://mixmash.games/ node test/nav-hud-overlap-smoke.mjs` passed (the script reads `NAV_HUD_BASE_URL`, not `SMOKE_BASE_URL`): 0 covered chips and 0 overlaps at 390x844, 844x390, 667x375, 1024x768, 1180x820, 1280x720 and 1440x900, collapsed and expanded, nav targets 44 px. Focused live headless Chromium check with the shared nav open during play, phone portrait 390x844, phone landscape 667x375 and 844x390, iPad landscape 1024x768 and 1180x820, on /empires/ plus /play/ Time Match and Platform Rush: 0 overlaps between the open nav and EMPIRES resource chips/HUD, the Time Match clock, or the Platform Rush card. Nav controls are 44x44 CSS px minimum. Computed label/icon color `rgb(240, 240, 248)` on `rgba(6, 6, 14, 0.88)` is 17.81:1 if the button fill is treated as opaque, and 13.62:1 in the worst case of that translucent fill composited over white. Rendered glyph-core samples from the screenshots are 9.39:1 to 17.71:1 (lowest is the portrait Mute icon). All above WCAG AA. No code change beyond merged PR #247 (`31b52ca`). Screenshots: `/home/box/Dave/mixmash-multiviewer/q003-live-20261228/`. Headless Chromium viewport emulation, not a physical iPhone or iPad. Notion writes remain paused, so `DB | Agent Work Queue` was not updated from this repo.

- [ ] **Q-004** — MIXMASH fighter picker (Brawl) on live `/play/`
  - `status:` `open`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` On live `/play/`, the fighter picker is checked with desktop (keyboard/mouse) and touch input: every fighter can be selected, the selection is shown, and the match starts with it. Findings recorded; bugs fixed and verified live.
  - `notes:` Verification first.

- [ ] **Q-005** — MarsScape 44 px touch targets
  - `status:` `open`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` On live `/mars/` at phone and tablet sizes, interactive controls are at least 44x44 CSS px, confirming the mobile phase 3b fix. Findings recorded; any undersized control is fixed and verified live.
  - `notes:` Verification first.

## Phase 2 — Open ship-queue items

- [x] **Q-006** — MarsScape authority hang timeout (P0, share gate)
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T00:07:24-05:00`
  - `lease_until:` `2026-12-28T02:07:24-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/251
  - `done_when:` When the colony authority does not answer, the boot screen stops waiting after a bounded timeout and offers Retry, Continue offline and Export save; a test covers the timeout path; verified live on `/mars/`.
  - `notes:` Highest-priority ship item (P0). Shipped 2026-12-28 1:09 AM ET: squash-merged as `639d77b` (PR #251, head `f70eea1`). The boot exchange with the colony authority now has an 8 s budget (AbortController); on timeout the boot screen offers Retry, Continue offline and Export save. Regression test `test/mars-authority-timeout-smoke.mjs` runs in `npm run smoke:mobile`. CI on PR #251 green (`test` 47m38s including `smoke:mobile`, `foh-regression`, `mars-3d-report`, `horseshoes`). GitHub Pages deployment for `639d77b` succeeded; live https://mixmash.games/mars/ returns HTTP 200 and serves the merged `mars/index.html` and `mars/game.js` byte-for-byte (includes `bootRecovery` with Retry, Continue offline and Export save, and `AUTHORITY_BOOT_TIMEOUT_MS = 8000`). Live readback `SMOKE_BASE_URL=https://mixmash.games/ node test/mars-authority-timeout-smoke.mjs`: ok (desktop hang, phone hang with retry, normal boot, fast-failure fallback).

- [x] **Q-007** — MarsScape meta description (P1)
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T07:56:27-05:00`
  - `lease_until:` `2026-12-28T09:56:27-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/253
  - `done_when:` The `/mars/` meta description is plain MixMash Studio copy consistent with the homepage MarsScape description; tests pass; verified live.
  - `notes:` Current description: "MarsScape is an authoritative browser colony skiller about gathering, crafting, building, and surviving on Mars." Shipped 2026-12-28 8:44 AM ET: PR #253 squash-merged as `9e17d9b`, together with Q-009. The `/mars/` meta description is now "Mine, craft, and grow a colony on Mars. Build the systems that will get you through the Great Storm.", the same copy as the homepage MarsScape details and JSON-LD. CI on PR #253 green (`test`, `foh-regression`, `mars-3d-report`; `scope` and `foh-performance` skipped). GitHub Pages build for `9e17d9b` status `built` (8:45 AM ET). Live readback 2026-12-28 8:45 AM ET: https://mixmash.games/mars/ returns HTTP 200 and is byte-for-byte the merged `mars/index.html`, with the new plain meta description. Closed.

- [x] **Q-008** — EMPIRES share image (P1)
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T07:55:51-05:00`
  - `lease_until:` `2026-12-28T09:55:51-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/250 (merged, `99e78fe`)
  - `done_when:` `/empires/` has `og:image` (and matching Twitter image) pointing at the EMPIRES share card, consistent with the other game pages; tests pass; verified live.
  - `notes:` Released 2026-12-28 (claude:cloud): PR #250 squash-merged as `99e78fe`; adds the og:image and Twitter tags and rebuilds `assets/og/empires.jpg`, which still showed an old game name. CI green, `npm test` 609/609, GitHub Pages deployment for `99e78fe` succeeded. Left to do: read back live `/empires/` and `/assets/og/empires.jpg`, then close (the cloud session could not reach mixmash.games). Source check on 2026-12-21: `empires/index.html` has og:title, og:description and og:url but no og:image. Live readback 2026-12-28 7:56 AM ET (grokbot:mixmash): https://mixmash.games/empires/ returns HTTP 200 and is byte-for-byte the merged `empires/index.html`, with `og:image` and `twitter:image` both `https://mixmash.games/assets/og/empires.jpg` (1200x630); https://mixmash.games/assets/og/empires.jpg returns HTTP 200 image/jpeg and is byte-for-byte the rebuilt card, which shows EMPIRES. `node --test test/hub-discoverability.test.mjs` 9/9 locally. No further code change needed. Closed.

- [x] **Q-009** — Pitch Riot title casing (P1)
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T07:56:27-05:00`
  - `lease_until:` `2026-12-28T09:56:27-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/253
  - `done_when:` `/pitch/` and the homepage use one consistent casing for the game name; tests pass; verified live.
  - `notes:` Source check on 2026-12-21: `/pitch/` title and og:title say "PITCH RIOT"; the homepage card, details and JSON-LD say "Pitch Riot". Which casing is canonical is not recorded; default to the homepage's "Pitch Riot" unless a decision says otherwise. Shipped 2026-12-28 8:44 AM ET: PR #253 squash-merged as `9e17d9b`, together with Q-007. `/pitch/` now uses "Pitch Riot" in the title, meta description, og:title, twitter:title and the game canvas aria-label, matching the homepage. CI on PR #253 green (`test`, `foh-regression`, `mars-3d-report`; `scope` and `foh-performance` skipped). GitHub Pages build for `9e17d9b` status `built` (8:45 AM ET). Live readback 2026-12-28 8:45 AM ET: https://mixmash.games/pitch/ returns HTTP 200 and is byte-for-byte the merged `pitch/index.html`; "PITCH RIOT" appears 0 times and "Pitch Riot" appears in the title, OG and Twitter tags. Closed.

- [x] **Q-010** — Per-game metadata package audit and completion (P1)
  - `status:` `done`
  - `claimed_by:` `grokbot:mixmash`
  - `claimed_at:` `2026-12-28T13:46:02-05:00`
  - `lease_until:` `2026-12-28T15:46:02-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/254
  - `done_when:` Each public game page has a canonical title, meta description, OG image, canonical URL and status consistent with the homepage; gaps are listed and filled; tests pass; verified live.
  - `notes:` Do after Q-007, Q-008 and Q-009 so their fixes are included. Shipped 2026-12-28 9:34 AM ET: squash-merged as `7c1d89b` (PR #254, head `8691121`). Audit across public hub-owned game pages (`/play/`, `/mars/`, `/empires/`, `/pitch/`) found two remaining gaps: `/mars/` share description still used the old "server-authoritative ... skiller" wording, and `/empires/` canonical and `og:url` omitted the trailing slash (redirecting). Both fixed and covered by a new discoverability test (`npm test` 621/621 locally). Out-of-lane/stopped games left untouched: Front of House (FOH Manager lane, noindex preserved), Horseshoes (stopped Dec 20), Garden OS (Grow Light lane). CI on PR #254 green (`test` 45m8s, `foh-regression`, `mars-3d-report`). GitHub Pages deployment for `7c1d89b` succeeded (9:34 AM ET); live https://mixmash.games/mars/ and https://mixmash.games/empires/ return HTTP 200 and match `7c1d89b` byte-for-byte.

## Phase 3 — Embeds (only when the owner releases)

- [ ] **Q-011** — Garden OS and Front of House embed sync on owner release
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` When the Garden OS or Front of House owner merges a release, the released files are copied into the hub embed, the embed is re-checked after wrapper changes, CI is green and the embed is verified live.
  - `notes:` Blocked until an owner merges a release. EMPIRES embed is current; its source repo is only one CI commit ahead of the embedded build.

## Held

- [ ] **Q-012** — Ko-fi supporter tiers (draft PR #209)
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/209
  - `done_when:` Dave has created the $3 and $7 Ko-fi tiers and approves the supporter tiers; then the draft is finished, tested, merged and verified live.
  - `notes:` On hold: waiting on Dave to create the $3/$7 tiers. Do not merge.

## Follow-ups from closed pull requests

- [ ] **Q-013** — Stop EMPIRES mixing engine builds when it loads offline
  - `status:` `open`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/260 (merged, `5f91751`)
  - `done_when:` When the network drops partway through an EMPIRES update, the page loads one complete engine build or shows a recovery message, never a mix of builds. A regression test covers it, CI is green and `/empires/` loads live.
  - `notes:` Released 2027-01-02 by `claude:cloud`: code shipped, only the live check is left. To close: open https://mixmash.games/empires/ and confirm it reaches the lobby and a skirmish starts, or run `EMPIRES_BASE_URL=https://mixmash.games/empires/ node test/empires-shell-smoke.mjs`. That session's network did not allow mixmash.games. Shipped 2027-01-02 12:11 AM ET: PR #260 squash-merged as `5f91751` (cache v116). Reproduced first: with two published builds and the network cut at 11 points of an update, 8 cases failed on the old code. Now the page names the build and the SHA-256 of all three engine files and runs only when they match, otherwise it shows a recovery message; `sw.js` matches `?v=` files by exact build offline. Regression test `test/empires-offline-build-smoke.mjs` runs in `npm run smoke:mobile`. CI on `c65cf43` green (`test`, `horseshoes`, `foh-regression`, `mars-3d-report`), and the merged tree is identical. GitHub Pages deployment for `5f91751` succeeded. Not tested in Safari or Firefox. Original note: Added 2026-12-24 (claude:cloud) from [PR #193](https://github.com/DaveHomeAssist/mixmash/pull/193), closed unmerged because it pins an older engine; its branch `codex/empires-cache-pairing-1101` is kept. Read in the code at `3deb0eb`, not reproduced: engine files are requested with `?v=<build>`, but the offline fallback in `sw.js` matches with `ignoreSearch: true`, so a cached file from another build can be served. `empires/assets/engine.json` already lists a SHA-256 for each engine file. Redo the fix on the current engine instead of reviving the branch.

## Out of scope
- Horseshoes: stopped by Dave on 2026-12-20. Not tested, patched or deployed.
- Project-tracker reconciliation waits while tracker writes are paused.
