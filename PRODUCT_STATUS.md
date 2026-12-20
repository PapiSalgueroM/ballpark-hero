# DoUKnowBall implementation checkpoint

Updated 20 December 2026. Work is in progress on [player feedback and careers](https://github.com/PapiSalgueroM/ballpark-hero/pull/1255) and [the career engine](https://github.com/PapiSalgueroM/ballpark-hero/pull/1256). No production release, migration or change to a live report is included in this checkpoint.

## Product scope and evidence

The [combined roadmap](docs/IMPLEMENTATION-ROADMAP.md) uses December as the primary specification. Preserve all additional requirements and examples in [August](docs/MASTER-BUILD-SPEC-2026-08.md). The [previous checklist](docs/MASTER-PROGRESS.md) retains earlier assessments. Verify each one against the running product and the current code before counting it as complete.

- [x] Index all 35 December chapters, 1,447 action IDs and 118 group checks. Cross-reference all 361 August sections across 50 areas.
- [x] Keep the original IDs on 1,436 action rows. Link 18 reviewed August ranges to specific actions. Similar names in unrelated sports remain separate.
- [ ] Finish the detailed overlap review. Area assignments preserve access to the complete source sections. They do not settle equivalence between individual requirements.
- [x] Generate the [route inventory](docs/roadmap/routes.md) from the router and registry. This branch has 199 routes, 137 listed games and five more direct game routes. The combined tree adds Career Hub, bringing it to 200 routes and 138 listed games.
- [ ] Check every route and mode for entry, active play, decisions, results, replay, recovery, data ownership, analytics, consent and ads. Test phone and desktop layouts.

For a source comparison, run `python3 scripts/buildRoadmap.py --check --source /path/to/DoUKnowBall_Master_Codex.md`. The public index contains product headings, actions and checks with original line numbers. Keep the full handoff and the private report review in the owner's workspace. Update `docs/roadmap/areas.txt`, `august-links.json` and `evidence.json`, regenerate with `python3 scripts/buildRoadmap.py` and validate with `--check`. Run `python3 -B scripts/testRoadmap.py` for six error cases and a link audit. Run `node scripts/routeInventory.mjs` with Node 24 after router changes or integration, then add `--check` to verify it.

## Admin review first

The December 20 snapshot had 217 open submissions, including 100 new and 117 under investigation, plus 205 closed. These counts include repeats. The exact original session start is unavailable. The fixed working interval uses the December 16 follow-up recorded on #1255. It starts December 2 at 09:58 New York time (14:58 UTC) and ends just before December 16 at 09:58 New York time (14:58 UTC). Use creation time and keep this window fixed.

Of the 45 submissions in that interval, six have proposed changes, 29 have related existing behavior, seven remain partial and three need reproduction details. The private local review also covers 155 earlier and 17 later open submissions. These are review labels. They do not certify live fixes. Historical reopening dates cannot be inferred from the current status.

- [x] **Report forms** now let players omit browser diagnostics and game details. The box starts checked to preserve previous behavior. Both delivery paths respect the choice. Profile paths omit the user handle. The footer lets a player select a game without sending a different game's state. The privacy page describes the choice.
- [x] **NFL Connect 4** can supply the refused turn, side, outcome, both clues and a recognized roster name from the in-game report. The optional attachment excludes arbitrary answer text and validator messages. A new selection, success, skip or restart clears it. The original exact rejection remains unknown.
- [x] **Admin review** can reopen a report with evidence. The database checks the previous fix, status and count, records the transition, clears verification and appends a private comment in one transaction. The queue can find reclosed reports. The migration also counts future reopening by older clients. It cannot restore past timestamps. The older workflow remains available before rollout.
- [ ] Reproduce outstanding device, progression, competition, player data and rejected answer cases. Verify individual fixes against a published build. Complete duplicate linking and verification build identity. Reconcile remaining reports with verified data sources. Keep raw messages, contact details and report links private.

## Gameplay under review

**Soccer Career** now preserves a valid preview after a failed scouting calculation and offers a retry. Delayed timers can catch up and reduced motion goes directly to the result. The original device failure remains unconfirmed. During league replays, the match estimate follows only revealed events and time on the pitch. The recorded grade replaces it at full time. No previous result is rescored. Cup grades and a full interactive match remain open.

Ballon d’Or checks cover 10 positions in both ballot modes. They check that scoring continues at high totals, honors count once, stronger positional or attacking output counts once, the shortlist is ordered by points, a clear points leader wins, and saved ballots survive reload. In [120 reproducible seasons](scripts/qa/soccerBallotRanking.mjs), all 56 outright points leaders won. Fourteen contests were within two points of the top rival. One striker earned first through standard-mode protection. The sample uses six seeds, two modes and ten positions at one top club. Expand to other clubs, eras and league strengths before drawing conclusions about positional balance. Do not rewrite revealed ballots.

**Club Manager** offers one board request per club each season. Choose extra transfer funds or short-term weekly wage room. Approval uses financial need, confidence and league performance against the opening target after five games. Larger requests cost five confidence points and smaller ones cost two, even on refusal. Preview and cancel for free. The saved receipt prevents a second payment. Wage support expires in summer while signed wages continue. The existing form adjustment uses up to five rated appearances and affects selection, match calculations and price without permanently inflating base ratings.

## Local checks

The following suites cover 262 distinct Vitest cases in 25 files across the two branch fixtures. This excludes the statistical ballot check, database assertions, browser work, NHL and copied-fault tests.

- [x] Forty follow-up checks across Club Manager contracts and transfer terms, stored club records, academy progression and football price clues. The valuation checks use the dated game dataset. They cannot establish current market prices.
- [x] TypeScript native preview 7.0.0-dev.20260707.2 checked the combined application with `--noEmit`. This superseded a slower JavaScript compiler run on an older file set. The funding test now uses the actual manager retirement routine.
- [x] All 14 draft-lifecycle tests passed on the current and restored forms. Earlier forms and both deliberate faults produced the expected failures. Report context checks caught removed routes, wrong Footle settings and both missing privacy disclosures. A separate read-only schema query confirmed the live delivery field. Assignment, verification and reopening columns remain pending.
- [x] Club Manager quick substitutions passed all ten real outcomes and all thirteen fault cases after resolving the international cup and board receipt modules from the project root. The copied engine test still holds the independent unmanaged match baseline.
- [x] Combined branch fixture, 49 tests covering Soccer Career focus, own goals, grades, ballots, club form, funding, manager name and report context. The own-goal fixture now follows consecutive cup reveals without allowing a repeated tie or skipped league match.
- [x] 43 admin queue and private review tests, 33 submission, context and error handling tests, 44 Connect 4 tests, 20 creator tests and 31 club finance tests. These runs overlap.
- [x] Seven database assertions on isolated PostgreSQL fixtures covering permissions, comments, verification, reclosure, stale reports and replayed requests. No real player data was used.
- [x] NHL waiver harness ran all eight outcomes and detected the expected failures on the previous board and six altered versions. It loads the CommonJS save library and checks modern rating history.
- [x] Chromium at 360 and 1366 pixels on the combined Vite production bundle. Preview, cancel, confirm, reload and receipt checks passed. Verified the diagnostics control, actual pitch styles, desktop running grade and mobile reduced-motion final grade. These checks preceded the final footer game picker and private reopening workflow.
- [x] The final combined production build transformed 4,159 modules and inlined assets in 186 snapshots. Vite flagged large chunks, an ambiguous duration class and outdated browser data. A second Chromium run at both widths verified game selection, an opted-out report through a simulated relay, reopening with evidence, removal of stale verification and finding the report in the reopened filter. This used a simulated admin account and no live writes.
- [x] Offline tracker checks at both widths covered search, paging, linked August requirements, grouped IDs, route categories and date-filter counts of 45, 155 and 17, with 217 after reset.
- [ ] Resolve remaining hosted test failures across both branches. Historical career fixtures, source comparisons and advertising layout tests need separate investigation. Preserve the reference versions, original assertions and ad behavior.

## Release and next work

1. Keep the admin backlog first. Verify relay delivery and privacy on a nonproduction deployment. Apply the private review migration before `20261220105501_report_reopen.sql` in a test database. Exercise administrator and ordinary account access and repeat reopens. Use the pre-migration UI if the new schema is unavailable.
2. Continue Soccer Career with award fairness, save recovery, cup playback, player development and match decisions, then Club Manager with board goals, contract costs, form history, squad decisions and historical data.
3. Improve shared navigation, accessibility, performance and visual identity while preserving URLs and existing ad, analytics and consent paths. Prove a complete player and management career in one additional sport before extending shared systems across the portfolio. Retain each quick game's pace.
4. Follow [project release notes](docs/PROJECT-STATE.md) for the pending functions, score migrations and daily game cutover. Historical Soccer Career rescaling requires the exact UTC publication time of Release D. A Git commit time is insufficient. Leave scores and stored careers intact pending that check. No production rollout is authorized by a local pass.
