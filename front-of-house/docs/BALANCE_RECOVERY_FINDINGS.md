# Front of House recovery study and Festival pacing

Measured October 25, 2026 on Dominic, Node 24.17.0: **1,000 careers and
17,472 signed shows**. Ten fixed policies use fresh matched seeds 2001 through
2100, at most 60 shows. Seeds 2001 through 2080 are development; 2081 through
2100 are held out. No policy was adjusted after examining this cohort.

**Recommendation:** improve the affordable-choice control before raising beginner
cash. Preserve earned smaller-venue recovery as a real option, while treating
Festival pace and the meaning of completion as separate product choices.
Game balance, completion rules, runtime and saves remain unchanged.

## Matched outcomes

| Policy | Completed | Held out | Median shows among completed | Careers using downshift |
| --- | --- | --- | --- | --- |
| beginner | 53/100 | 11/20 | 20 | 0 |
| cautious | 100/100 | 20/20 | 16 | 0 |
| growth | 100/100 | 20/20 | 16 | 0 |
| aggressive | 100/100 | 20/20 | 16 | 0 |
| profit | 100/100 | 20/20 | 16 | 0 |
| random | 65/100 | 14/20 | 25 | 0 |
| beginner-adaptive | 83/100 | 15/20 | 22 | 0 |
| beginner-recovery | 53/100 | 11/20 | 20 | 0 |
| beginner-adaptive-recovery | 83/100 | 15/20 | 22 | 0 |
| random-recovery | 75/100 | 16/20 | 25 | 16 |

Adaptive booking gains 30 matched completions, including four held-out
completions. Random recovery gains ten, including two held-out completions.
No baseline completion is lost. These controls only diverge when the baseline
would stop, so preservation of earlier completions is largely by construction,
not evidence that every proactive use of cheaper bookings is harmless.

The original 53 completed beginner careers retain exactly their previous timing.
The adaptive completed-cohort median rises from 20 to 22 because it includes
30 newly completing careers. That is a composition change, not a two-show
slowdown of the same successful careers. At show 10, 54 original beginner
careers have either completed or signed ten shows, compared with 84 adaptive
careers. Terminal cash is not a fixed-time investment return.

## What the controls actually do

Adaptive keeps the first affordable suggested kit, usual price, reference ads and
direct Club sales. Only when that preferred plan is absent does it select the
cheapest affordable grid opening, with deterministic ID tie-break. It retains
original beginner incident responses. This is an affordability fallback, not a
profit optimizer or a calibrated model of learning.

Recovery tries the highest earned room first, then each smaller earned room
when the policy cannot select an affordable plan. Each subsequent booking tries
the highest room again. Venue changes and every show action use the actual
engine. No cash, unlock, relationship or hidden outcome is injected. Random
controls share their baseline choice seed until paths diverge.

### Beginner failures occur before venue recovery becomes available

All 46 original beginner booking stops occur at the Lot: 45 preferred-policy
stops with other affordable grid choices and one bounded-grid shortfall. The
remaining stop is a Festival Next show refusal. There is no earlier earned room
at the Lot, and no venue switch is legal from the refused done phase.

Adaptive eliminates the preferred-policy stops, but leaves 17 incomplete
careers: 14 Lot bounded-grid shortfalls, two Lot Next show refusals and one
Festival refusal. Neither beginner recovery control executes a downshift, so
adding it leaves 53/100 and 83/100 respectively unchanged. This does not show
that venue recovery is useless generally. It shows where these beginners fail.

Fourteen bounded-grid failures are not fourteen proven bankruptcies. The grid
still excludes arbitrary layouts, including the engine's distinct cheapest-kit
path. Compare that path before recommending more starting money or lower costs.

### Earlier venue recovery helps the random control

Sixteen random-policy careers execute 31 Festival-to-Shell recovery shows.
All 31 increase available cash: median **$21,329**, range **$8,400 to $30,502**.
Every episode returns to Festival within three later signed shows (31 observable,
zero censored). Ten of the sixteen careers subsequently complete. The other six
do not, so a profitable downshift is not a guarantee of career success.

Random completion rises from 65/100 to 75/100. Bounded-grid stops fall from 28
to 12, while engine continuation refusals rise from seven to thirteen because
more careers continue far enough to encounter that separate boundary. Twelve
random-recovery refusals occur at Festival and one at the Lot. The control
preserves this restriction rather than teleporting a done-phase career into Book.
Any change to recovery access at that boundary needs a separate rule decision.

## Festival remains fast and financially forgiving for competent policies

The four stronger policies complete 100/100 and 20/20 held-out careers each.
Their median overall completion is 16 shows. Each takes a median **two Festival
shows**, with a 90th percentile of three, after first Festival entry. All 400
already exceed the current **$80,000** Festival cash goal before opening there.

All 84 adaptive beginners who reach Festival also exceed that cash goal on
entry. Their median entry cash is **$164,601** (p10 $124,160, p90 $199,652).
The cautious policy enters at median **$181,620** (p10 $146,127, p90 $216,593).
This makes the cash gate nonbinding for these entrants, not for every player:
68 of 87 random-recovery Festival entrants already meet it.

Cautious median available-cash gain per signed show is **$35,736 at Shell** and
**$570,424 at Festival**, about 16 times as much. Its median Festival cash gain
is 7.61 times the quoted opening cost, among shows with a positive opening quote.
These are real charged/signed cash movements, not forecast profit. The jump is
an economy design signal, not an accounting defect established by this study.

Adaptive beginners complete Festival in a median two Festival shows, but only
19 of their 198 Festival shows pass. **78 of 83 completed adaptive careers end
on a retry-quality show.** Existing completion checks attendance, cash and artist
loyalty. This study does not add a passing-finale condition or interpret financial
completion as proof of good show production.

## Proposed pacing targets, not implemented values

Use these as an initial product target for a later isolated experiment. They
are design recommendations informed by the current two-show finish and large
income jump, not targets already proved achievable or accepted by Dave.

| Measure | Proposed target | Why |
| --- | --- | --- |
| Competent Festival phase | Median 4 to 6 signed shows; p90 no more than 8, measured among entrants that complete | Give bill, price and recovery choices time to matter without a long grind |
| Adaptive beginner Festival phase | Median 6 to 10; p90 no more than 15 among completing entrants | Preserve a skill difference and room to recover |
| Festival cash goal on entry | At most 25% of competent entrants already satisfy it | Make the existing money gate relevant after entering the final tier |
| Routine Festival cash gain | Median positive cash delta 2 to 4 times matched Shell positive-show median, with both all-show loss rates reported | Retain a larger-venue payoff while reducing the current approximate 16-fold jump |
| Competent downside protection | At least 90% of competent entrants complete within the 60-show career horizon; separately report entry-conditioned and all-start rates | Avoid turning longer pacing into widespread failure |
| Practical recovery | At least 80% of fully observed eligible downshift episodes return to the highest earned venue within three signed shows; report censored episodes separately | Keep a bad night recoverable without assuming every cheaper booking works |

Count all signed shows after first Festival entry in the pacing clock, including
lower-venue recovery. Also report actual Festival nights separately. Conditioning
on completion can hide failures, so publish the completion rates and stop causes
beside timing percentiles. Do not impose an 80% floor on random overall completion:
random is a stress control, not the intended competent-player experience.

Do not choose a replacement cash goal by multiplying $80,000 or copy a new dollar
cost from these ranges. Current careers stop at completion, so their truncated
traces cannot establish outcomes under a higher goal. A subsequent isolated
experiment must play beyond the old endpoint under an explicitly approved
hypothesis, use fresh seed ranges, and retain unchanged-rule controls. Changing
completion thresholds or requiring a passing finale is outside this approval.

## Recommended sequence

1. Retain adaptive affordable-choice and smaller-venue controls in the workbench.
   Compare the true cheapest-kit path for the 14 residual Lot grid failures.
2. Review the pacing ranges above. If approved, vary one Festival income/cost
   lever at a time in an isolated experiment with fresh matched seeds. Keep
   completion rules fixed for that economy comparison.
3. Inspect the cash goal and quality/completion mismatch as separate product
   decisions. Do not silently add a passing-finale rule while tuning money.

FOH-BAL-01 investigation A is accepted and measured. **FOH-BAL-02** was decided by
Dave on 2026-12-15: **C, a quality-led finale** (A, gradual Festival pacing, and B,
the fast finale with guidance, were declined). It shipped in 0.9.1; see below.

## FOH-BAL-02 C: quality-led finale (0.9.1)

Measured December 15, 2026 on the box, Node 24, with the workbench policies on
fresh seeds 3001 through 3060 (60 per policy, 60-show horizon); seeds 3041 to 3060
were also run alone as a held-out check before the values were fixed. Phase length
counts every signed show after first Festival entry, among entrants that complete.

The Split Acre goal adds `headliners` headline shows (a pass at satisfaction
`headlineSatisfaction` or better) and completes only on one. Income, costs and the
$80,000 cash goal are unchanged.

| Policy | Before: complete / entrants | Before: median, p90 | After (4 at 70): complete / entrants | After: median, p90 |
| --- | --- | --- | --- | --- |
| cautious | 60/60 | 2, 3 | 60/60 | 4, 5 |
| growth | 60/60 | 2, 3 | 60/60 | 4, 5 |
| aggressive | 60/60 | 2, 4 | 60/60 | 5, 5 |
| profit | 60/60 | 2, 3 | 60/60 | 4, 5 |
| beginner-adaptive | 54/55 | 2, 5 | 54/55 | 7, 14 |
| random-recovery | 48/58 | 3, 7 | 48/58 | 7, 10 |

Sweep on seeds 3001 to 3040 (competent median, p90; adaptive beginner median, p90; adaptive completions of 36 entrants):

| Headline shows | Bar 60 | Bar 65 | Bar 70 | Bar 75 |
| --- | --- | --- | --- | --- |
| 3 | 3, 4; 4, 7; 36 | | 3, 4; 5, 13; 36 | 3, 4; 15, 19; 17 |
| 4 | 4 to 5, 5; 6, 10; 36 | 4 to 5, 5; 6, 10; 36 | 4 to 5, 5; 8, 15; 36 | 4 to 5, 5; 19, 26; 15 |
| 5 | 5 to 6, 6 to 7; 8, 12; 36 | | 5 to 6, 6 to 7; 9, 18; 36 | 5 to 6, 6 to 7; 24, 32; 14 |

Four headline shows at a bar of 70 is the default: it is the only tested setting
above the plain pass bar that meets every pacing target (competent 4 to 6 with p90
at most 8, adaptive beginner 6 to 10 with p90 at most 15, competent completion at
least 90%). Held out (3041 to 3060) it gives competent median 4, p90 4 to 5 and
adaptive beginner 18/19, median 6, p90 8. Every completion now ends on a passing
show at the bar; before, 78 of 83 adaptive completions in the October cohort ended
on a retry-quality show.

The fixed career sim moves from a median of 2 Festival shows (range 1 to 4) to 4
on all 30 seeds, and the careful tier cohort still completes 99/100 within 8
Festival shows. Careless play completes 65/100 within 8 (was 90/100): quality,
not cash, now separates careful from careless Festival play. The cash gate stays
nonbinding on entry; option A's cash-gate target is outside C.

## Festival phase length with lineup, weekend and live play (0.10.0, Q-005)

Measured January 2, 2027 (UTC) in a cloud container, Node 22.22, on `gh-pages` `25d30cc`
(0.10.0, live services version 1). Fresh seeds 4001 through 4060, six policies, 360 careers,
60-show horizon. Each career is played once to the moment it earns Split Acre; every way of
playing Split Acre then branches from that same state, so the rows compare matched careers.
No rule, price, cost or baseline changed.

**Result:** one-day lineup play and live play stay close to the 0.9.1 length. Three-day
weekends do not: with the preselected Standard overnight crew only 30 of 54 adaptive
beginners finish, against 53 of 54 on one-day lineups.

Phase length counts every signed show after Split Acre is earned, among careers that
complete. Each weekend day is one signed show. Cells read median, p90. Competent is the
range across cautious, growth, aggressive and profit.

| Split Acre play | Competent: complete | Competent: length | Adaptive beginner: complete | Adaptive beginner: length | Random recovery: complete | Random recovery: length |
| --- | --- | --- | --- | --- | --- | --- |
| One-act bill (control) | 240/240 | 4, 5 | 48/54 | 7, 10 | 41/53 | 7, 10 |
| Day lineup | 240/240 | 4, 4 | 53/54 | 5, 8 | 45/53 | 4, 8 |
| 2-day weekend, Standard crew | 240/240 | 4, 4 | 52/54 | 6, 10 | 48/53 | 5, 8 |
| 3-day weekend, Standard crew | 240/240 | 6, 6 | 30/54 | 21, 36 | 47/53 | 6, 11 |
| 3-day weekend, Full crew | 240/240 | 6, 6 | 52/54 | 6, 12 | 47/53 | 6, 9 |
| Live lineup, crew stays at the bar | 240/240 | 5, 6 | 53/54 | 6, 10 | 46/53 | 5, 8 |
| Live lineup, crew follows queues | 240/240 | 4, 5 | 53/54 | 6, 9 | 46/53 | 5, 8 |
| Live 3-day weekend, Standard crew | 240/240 | 6, 12 | 29/54 | 27, 36 | 47/53 | 7, 12 |
| Live 3-day weekend, Full crew | 240/240 | 6, 9 | 52/54 | 9, 12 | 46/53 | 6, 11 |

The long beginner medians on Standard-crew weekends cover only the careers that finished.
22 (aggregate) and 23 (live) more were still playing at show 60, so the true length is longer.

### Against the declared targets

Targets: competent median 4 to 6, p90 at most 8, at least 90% complete; adaptive beginner
median 6 to 10, p90 at most 15.

| Split Acre play | Competent | Adaptive beginner |
| --- | --- | --- |
| Day lineup | 🟢 Meets | 🟡 Median 5, one show short |
| 2-day weekend, Standard crew | 🟢 Meets | 🟢 Meets |
| 3-day weekend, Standard crew | 🟢 Meets | 🔴 Misses, and 24 of 54 do not finish |
| 3-day weekend, Full crew | 🟢 Meets | 🟢 Meets |
| Live lineup, either crew | 🟢 Meets | 🟢 Meets |
| Live 3-day weekend, Standard crew | 🔴 p90 12 | 🔴 Misses, and 25 of 54 do not finish |
| Live 3-day weekend, Full crew | 🟡 p90 9, one show over | 🟢 Meets |

### Why three-day weekends stall beginners

The career completes only when a booking ends on a headline show, and a weekend is checked
once, after its last day. Wear carries over, so the last day is the weakest. Under the
Standard crew, adaptive beginners made the 70 bar on 78% of first days, 49% of second days
and 8% of third days. Of the 24 that did not finish, 22 already had at least four headline
shows (median 15 across the 24). They were waiting for a good last day, not for more good shows. The Full
crew holds the third day at 62%. The cautious policy reaches 94% on third days even with the
Standard crew.

This is a rule interaction, not an accounting fault. Three responses are open to Dave:

| Option | Effect | Evidence |
| --- | --- | --- |
| A. Preselect the Full crew ($7,500) on three-day weekends | Keeps the ending rule; 52/54 beginners finish, median 6, p90 12 (live: 9, 12) | Measured |
| B. Let any headline day in the weekend finish the career | Changes the 0.9.1 rule that a career ends on its last, passing show; about 52/54 finish, median 9, p90 14 (live: 12, 15) | Estimated from these traces, not rerun |
| C. Leave both as they are | Three-day weekends stay a trap for beginners who keep the default crew | Measured |

A is recommended: it meets the beginner target without touching the quality-led ending.

### What the modes do

- Plans come from the workbench's public-information policies. Lineup bookings use the same
  booking policies as the shipped Book screen, fill day slots with the board's Suggest
  function inside cash on hand less the largest authored incident cost, and place no zones.
- A weekend policy books every Split Acre show at that length. It falls back to a cheaper
  crew, then to cancellation, only when cash requires it.
- Live modes run live services at Split Acre only. The crew that follows queues checks every
  five minutes and works the gate while its line cannot clear within half the gate patience.
- The control branch matched the workbench's own careers, final state for final state, for
  60 careers (ten seeds, six policies). On the 0.9.1 seeds (3001 to 3060) the control gives the
  same completion counts as the 0.9.1 table.

### Preview on the Q-004 branch (not merged)

The same seeds and entry states, rerun on `fa71952` (pull request 261: assigned workers, queues
per stage, 660-minute live lineup days). The one-act and day-lineup rows came back the same.

| Split Acre play | Competent: complete | Competent: length | Adaptive beginner: complete | Adaptive beginner: length |
| --- | --- | --- | --- | --- |
| Live lineup, workers stay at their posts | 240/240 | 4, 4 | 53/54 | 5, 8 |
| Live lineup, workers follow the waits | 240/240 | 4, 4 | 53/54 | 5, 8 |
| Live 3-day weekend, Standard crew | 240/240 | 6, 9 | 39/54 | 21, 33 |
| Live 3-day weekend, Full crew | 240/240 | 6, 6 | 53/54 | 6, 12 |

Q-004 brings live length back to the aggregate length and eases the weekend stall without
removing it: 15 of 54 beginners still do not finish on the Standard crew. The Full crew row
then meets every target. This preview swapped the runner's crew policy for that branch's
`balance` policy; whichever branch merges second needs that change in `festival-phase.mjs`.

### Limits

- **Superseded if Q-004 merges:** all four live rows in the first table. That work replaces the single crew with
  separately assigned workers, gives each stage its own queues and runs a live lineup day for
  660 game minutes instead of 240. The five aggregate rows do not use live services.
- At 1x, 240 minutes is 4 real minutes of show clock a day and 660 would be 11. Measured
  lengths here are signed shows, not time at the controls.
- On live weekends, stock carry-over does not reduce bar income, because live bar sales
  replace the aggregate bar formula. Found by reading `evaluateShow`; recorded under Q-004.
- Camping, vendors and staff zones, mixed weekend lengths and live play in the earlier rooms
  were not measured. Policies are scripted, not observed players.
- Seeds 4001 to 4060 are now inspected and must not be reused to validate a tuning choice.
- Energy spread and incident spend share still wait on CT-DEC-45.

```sh
npm run sim:front-of-house-festival-phase -- --seeds 60 --start 4001
node --test front-of-house/sim/festival-phase.test.mjs
```

## Verification and reproducibility

Eleven integrity tests pass, including public-information independence in all
four rooms, quote parity, legal actions, exact cash/ledger invariants, deterministic
policies, reload and recovery replay. Eighteen previously inspected careers
(three seeds across the original six policies) retain identical actions, receipts,
cash and final state hashes versus version 1. All 26 selected fresh-cohort traces
replay exactly. The legacy unit suite, build, three balance simulators and generated
document drift checks pass on Dominic. Game runtime/economic sources are unchanged.

The [compact recovery baseline](../sim/recovery-baseline.json) contains matched
transitions, development/held-out summaries, per-episode diagnostics, source
hashes and replay fingerprints. Full raw report SHA-256:
`d62b752ea2860131eb415eb380690df21cbf4151cf902bf30dbc08d1e1852861`.
The private evidence bundle retains the raw report, exact source, analysis script
and validation logs. The original [version 1 findings](BALANCE_WORKBENCH_FINDINGS.md)
and [baseline](../sim/workbench-baseline.json) remain intact historical evidence.

```sh
npm run test:front-of-house-workbench
npm run sim:front-of-house-workbench -- --seeds 100 --start 2001 --shows 60
npm run sim:front-of-house-workbench -- --replay front-of-house/sim/output/report.json
```

These scripted cohorts are not observed human players. Held-out samples contain
20 seeds per policy; the small differences are directional evidence, not precise
population estimates. Policies and the bounded grid omit arbitrary placement,
live services, purchases, research and held-night schedules. Matched seeds align
initial conditions, not identical later shocks after different decisions. This
held-out range has now been inspected and must not be reused as fresh validation
for choosing future parameters. Product pacing, physical-device experience and
human acceptance remain unverified by headless simulations.
