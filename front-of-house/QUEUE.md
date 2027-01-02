# Front of House — Claimable Execution Queue

> **One task list:** `DB | Agent Work Queue` in Dave's Notion is the task list for every agent, and its page holds the full rules. This file is this repo's claim lock and working copy of those rows. Claim here first by push, then set the matching row (Queue Key `mixmash/front-of-house/Q-001`) to agree. Every new task gets a row too. Close both in the same session, with the date, the result and a commit or PR link. If the two disagree, check git and the PR, then correct both. If you cannot write to Notion, update this file and say so in your report.

Shared git-backed task lock for the Front of House lane (`front-of-house/` in `DaveHomeAssist/mixmash`, base branch `gh-pages`). Codex, Claude, and Grok Bots all claim and close tasks here so work never collides.

## How to Claim
- **Base branch:** `gh-pages` (never force-push). **Lane boundary:** touch `front-of-house/` only (plus `admin/catalog.json` via `npm run admin:index` when adding, removing, or renaming tracked files, and release-only bumps when shipping a numbered version).
- **Sync first:** `git fetch origin && git pull --rebase origin gh-pages`.
- **Pick:** Highest-priority `open` task whose dependencies are `done`. Reclaim a `claimed` task only if `lease_until` is expired by >15 min and its branch/PR has no commits in 30 min.
- **Claim & push:** Set `status: claimed`, `claimed_by: <agent>:<host-or-bot>` (e.g. `grokbot:foh`, `codex:mickey`, `claude:duncan`), `claimed_at`, `lease_until` (+2h ET). Commit `queue: claim Q-XXX (<agent>)` and push to `gh-pages`. On push conflict, `git pull --rebase` and abort if another agent claimed it.
- **Execute & verify:** Do the work on a feature branch/PR, run local FOH tests/docs/sims before pushing (PRs touching `.mjs`/renderer/lot JSON run ~29 min hosted `foh-regression`, so batch pushes and never re-run CI). Merge when green without waiting for Dave (Dec 15 rule).
- **Close or block:** Mark `[x]` / `status: done` with `branch_or_pr` and proof (`queue: complete Q-XXX (<agent>)`), or park as `status: blocked` with `claimed_by: none` and exact blocker in `notes:`. Keep `front-of-house/docs/NEXT_STEPS.json` in sync.
- **Guardrails:** Never autonomously spend money, delete destructively, or send external messages. Notion writes are allowed. One active claim per agent.

---

## Active Two-Week Queue (2026-12-21 to 2027-01-04)

- [x] **Q-010** — Reconcile the dated comparison and verify one booking through the HUD, show, settlement and next-show cash
  - `status:` `done`
  - `claimed_by:` `grokbot:foh`
  - `claimed_at:` `2027-01-01T20:53:33-05:00`
  - `lease_until:` `2027-01-01T22:53:33-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/mixmash/pull/259`
  - `done_when:` Current-source phased plan reconciles the October comparison with 0.10.0 and the existing release roadmap; one real UI booking preserves identity and exact cash through Build, Promote, Show, unsigned settlement, one-time signing, reload and the next booking; any exposed gap is repaired and verified; repository and existing Notion plan agree.
  - `notes:` Plan and browser proof prepared 2027-01-01 on baseline cc771d8; production UI carries $2,391 into a second booking, repeatable 3D/live seed 170 carries $3,690 at 1440x900 and 375x812. Local 621 unit tests, unchanged generated docs/balance baseline, roadmap and admin checks pass. Existing Notion plan/hub updated; Q-009 covered. Runtime, balance and schema unchanged. Delivery blocker: exact-head CI is required before a live-branch update; this connector has no workflow-dispatch action, local git has no write credential and the cloud GitHub browser is signed out. Candidate branch preserves the work; no PR opened. Q-004 and CT-DEC-44/45 remain separate. Closed 2027-01-01: merged #259 as `2d06bd4` (booking-journey smoke wired into package.json and CI `test`; ROADMAP link fixed to the full GitHub URL). Exact-head CI passed: test, foh-regression, horseshoes, mars-3d-report, roadmap render (runs 53232492832, 53232492764, 53232492777).

- [x] **Q-001** — Verify Front of House `0.9.1` live on production
  - `status:` `done`
  - `claimed_by:` `grokbot:foh`
  - `claimed_at:` `2026-12-21T23:25:00-05:00`
  - `lease_until:` `2026-12-22T01:25:00-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/mixmash/pull/240`
  - `done_when:` Live `mixmash.games/front-of-house/` serves `0.9.1` with cache `v114` and save schema 3.
  - `notes:` Verified 2026-12-21: merge `12f92eb` (#240, 2026-12-16) is live at `0.9.1`, cache `v114`, save schema 3 (quality-led Festival finale, FOH-BAL-02 C).

- [x] **Q-002** — `[proposed]` Write Festival B3 (camping, vendors, staff zones) scope & provisional defaults brief matching the B1/B2 decision pattern
  - `status:` `done`
  - `claimed_by:` `grokbot:foh`
  - `claimed_at:` `2026-12-21T23:50:20-05:00`
  - `lease_until:` `2026-12-22T01:50:20-05:00`
  - `branch_or_pr:` `https://github.com/DaveHomeAssist/mixmash/pull/245`
  - `done_when:` Provisional `CT-DEC-51` decision entry in `front-of-house/docs/DECISIONS.md` and matching scoped brief in `front-of-house/docs/FEATURE_BRIEFS.md` (plus cross-links in `front-of-house/ROADMAP.md` and `front-of-house/docs/NEXT_STEPS.json`) define exact Split Acre objects/zones, accounting, save schema 3 compatibility, undo/redo, phone-layout constraints, and test acceptance criteria so `Q-003` can start without ambiguity; all local FOH checks and CI green, merged to `gh-pages`.
  - `notes:` Done 2026-12-22 12:52 AM ET: squash-merged `6feb592` (#245). Provisional `CT-DEC-51` in `DECISIONS.md`, scoped B3 brief in `FEATURE_BRIEFS.md`, roadmap and NEXT_STEPS cross-links. CI run 50975861607: `test` passed (59m29s), `foh-regression` passed (6s, docs-only so measurement skipped), `mars-3d-report` passed. Local before push: 371/371 FOH + admin-catalog tests, `docs:front-of-house` zero drift. Unblocks `Q-003`. Dave can override the provisional B3 defaults.

- [x] **Q-003** — Implement Festival B3 (camping, vendors, staff zones on save schema 3)
  - `status:` `done`
  - `claimed_by:` `grokbot:foh`
  - `claimed_at:` `2026-12-28T00:08:00-05:00`
  - `lease_until:` `2026-12-28T02:08:00-05:00`
  - `branch_or_pr:` https://github.com/DaveHomeAssist/mixmash/pull/252
  - `done_when:` Depends on `Q-002`. Coverage, vendor accounting, and zone undo/redo unit + smoke tests pass; older save schema 3 saves load unchanged; `390x844` phone layout check passes; `npm run docs:front-of-house` and all sims clean; CI green and merged live on `gh-pages`.
  - `notes:` Core Festival Track B3 implementation per `CT-DEC-51`. Shipped 2026-12-28 2:38 AM ET as Front of House 0.10.0 (cache v115): squash-merged as `6431459` (PR #252, head `397603a`). Camping zones, vendor rows (flat/split/curated deal in Promote) and staff compounds on new Split Acre bookings (`booking.festival.zonesPolicy: 1`), schema 3 unchanged. Verification: local npm test 618/618, balance/tier/career sims zero diff, docs/admin/assets/roadmap checks clean, new zones smoke at 1440x900 and 390x844; CI run 52240639863 (foh-regression, test) green, 52240639800 (horseshoes) and 52240639739 (roadmap) green, no re-runs.

- [ ] **Q-004** — A2 follow-up (`KI-15`): workers per station (`show.services` v2), Festival stage queues + calibrated live-services regression scene, and live policies in sims
  - `status:` `claimed`
  - `claimed_by:` `claude:cloud`
  - `claimed_at:` `2027-01-01T23:22:00-05:00`
  - `lease_until:` `2027-01-02T05:22:00-05:00`
  - `branch_or_pr:` `claude/project-thread-l24d46`
  - `done_when:` Per-station assignable workers with `show.services` v2 checkpoint (v1 saves replay unchanged), per-stage Festival live queues, calibrated Festival live-services `foh-regression` scene, and live-service policies in balance/tier/career/workbench sims pass with CI green and merged live on `gh-pages`.
  - `notes:` Closes `KI-15` from `0.9.0` (CT-DEC-43 A). Batch pushes carefully because `foh-regression` runs ~29 min (about 42 with the live scene). Built 2027-01-02 on the branch; the claim lock was taken on the task row only, because a push to `gh-pages` deploys and this sprint is not shipping approval. Merge, version bump and release wait on Dave.

- [ ] **Q-005** — Re-measure Festival phase length for remaining A7
  - `status:` `open`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` Fresh workbench/career measurement of Festival phase length with lineup, weekend, and live-services play recorded in `front-of-house/docs/BALANCE_RECOVERY_FINDINGS.md` (and baselines if unchanged/updated per gate), CI green, merged on `gh-pages`.
  - `notes:` Energy spread and incident spend share targets wait on A3 (`CT-DEC-45`) and are not in this 2-week window.

---

## Blocked / Parked Items (Do Not Run Autonomously)

- [ ] **Q-006** — Confirm or override provisional Festival & `0.9.1` defaults (`CT-DEC-50`, `0.9.1` headline bar, `CT-DEC-42/46/47/48/49`)
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` Dave confirms or edits the provisional defaults in `front-of-house/docs/DECISIONS.md`.
  - `notes:` needs Dave: confirm or override `CT-DEC-50` weekend defaults (overnight crew costs $0/$3k/$7.5k, 25% cancel fee, same lineup every day), `0.9.1` headline defaults (4 headline shows, 70 satisfaction bar), and `CT-DEC-42/46/47/48/49`. Does not block `Q-002`..`Q-005`.

- [ ] **Q-007** — Decide `CT-DEC-44` (decisions per night) & `CT-DEC-45` (crowd energy affects money) to unblock Track A3/A4
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` `CT-DEC-44` and `CT-DEC-45` recorded as decided in `front-of-house/docs/DECISIONS.md`.
  - `notes:` needs Dave: neither decision is recorded in `DECISIONS.md`; blocks A3 (crowd energy and mood) and A4 (live decision deck).

- [ ] **Q-008** — Decide `CT-DEC-10` & `CT-DEC-11` public launch gates
  - `status:` `blocked`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` `CT-DEC-10` and `CT-DEC-11` promoted from Proposed to Accepted in `front-of-house/docs/DECISIONS.md`.
  - `notes:` needs Dave: still Proposed; blocks public launch promotion per `front-of-house/docs/RELEASE.md` section 3.

- [x] **Q-009** — Update `PRJ | Front of House` Notion callout for `0.9.1`
  - `status:` `done`
  - `claimed_by:` `none`
  - `claimed_at:` `none`
  - `lease_until:` `none`
  - `branch_or_pr:` `none`
  - `done_when:` `PRJ | Front of House` page reflects `0.9.1` (cache `v114`, save schema 3).
  - `notes:` Completed by Q-010 on 2027-01-01, superseding the old 0.9.1 target with verified 0.10.0 / #252 / 6431459, cache v115, schema 3. Canonical project hub and existing implementation plan updated; older dated release callouts retained. No Notion write hold.
