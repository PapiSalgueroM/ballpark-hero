# DoUKnowBall implementation checkpoint

Updated 20 December 2026. Work is in progress on [player feedback and careers](https://github.com/PapiSalgueroM/ballpark-hero/pull/1255) and [the career engine](https://github.com/PapiSalgueroM/ballpark-hero/pull/1256). No production release, migration or change to a live report is included in this checkpoint.

## Product scope and evidence

The [combined roadmap](docs/IMPLEMENTATION-ROADMAP.md) uses December as the primary specification. Preserve all additional requirements and examples in [August](docs/MASTER-BUILD-SPEC-2026-08.md). The [previous checklist](docs/MASTER-PROGRESS.md) retains earlier assessments. Verify each one against the running product and the current code before counting it as complete.

- [x] Index all 35 December chapters, 1,447 action IDs and 118 group checks. Cross-reference all 361 August sections across 50 areas.
- [x] Keep the original IDs on 1,436 action rows. Link 74 reviewed August ranges to specific actions. Similar names in unrelated sports remain separate.
- [ ] Finish the detailed overlap review. Area assignments preserve access to the complete source sections. They do not settle equivalence between individual requirements.
- [x] Generate the [route inventory](docs/roadmap/routes.md) from the router and registry. This branch has 199 routes, 137 listed games and five more direct game routes. The combined tree adds Career Hub, bringing it to 200 routes and 138 listed games.
- [ ] Check every route and mode for entry, active play, decisions, results, replay, recovery, data ownership, analytics, consent and ads. Test phone and desktop layouts.

For a source comparison, run `python3 scripts/buildRoadmap.py --check --source /path/to/DoUKnowBall_Master_Codex.md`. The public index contains product headings, actions and checks with original line numbers. Keep the full handoff and the private report review in the owner's workspace. Update `docs/roadmap/areas.txt`, `august-links.json` and `evidence.json`, regenerate with `python3 scripts/buildRoadmap.py` and validate with `--check`. Run `python3 -B scripts/testRoadmap.py` for six error cases and a link audit. Run `node scripts/routeInventory.mjs` with Node 24 after router changes or integration, then add `--check` to verify it.

## Admin review first

The December 20 snapshot had 217 open submissions, including 100 new and 117 under investigation, plus 205 closed. These counts include repeats. The exact original session start is unavailable. The fixed working interval uses the December 16 follow-up recorded on #1255. It starts December 2 at 09:58 New York time (14:58 UTC) and ends just before December 16 at 09:58 New York time (14:58 UTC). Use creation time and keep this window fixed.

Of the 45 submissions in that interval, six have proposed changes, 29 have related existing behavior, seven remain partial and three need reproduction details. The private local review also covers 155 earlier and 17 later open submissions. These are review labels. They do not certify live fixes. Historical reopening dates cannot be inferred from the current status.

- [x] **Report forms** now let players omit browser diagnostics and game details. The box starts checked to preserve previous behavior. Both delivery paths respect the choice. Profile paths omit the user handle. The footer lets a player select a game without sending a different game's state. The privacy page describes the choice.
- [x] **Soccer Career reports** can include the current screen, season, save warnings, data availability, pending counts and the state of an interrupted appeal or transfer. The admin list shows the symptoms above the original details. Search for phrases such as “missing ruling” or “damaged loan list”. The summary does not collect the save name, player identity, clubs, offer terms, outcomes or raw save.
- [x] **NFL Connect 4** can supply the refused turn, side, outcome, both clues and a recognized roster name from the in-game report. The optional attachment excludes arbitrary answer text and validator messages. A new selection, success, skip or restart clears it. The original exact rejection remains unknown.
- [x] **Admin review** can reopen a report with evidence. The database checks the previous fix, status and count, records the transition, clears verification and appends a private comment in one transaction. The queue can find reclosed reports. The migration also counts future reopening by older clients. It cannot restore past timestamps. The older workflow remains available before rollout.
- [x] **Linked duplicates** keep both submissions, notes and private threads. Search for an original across games, confirm the link and follow it from either report. The database rejects cycles and chains. Reopening detaches the link and logs the change. Existing unlinked duplicates stay intact.
- [x] **Build verification** records the release or commit entered by a reviewer. Search finds the label. A new fix, reopening or withdrawn verification clears the current label and retains the private history. Older verifications have no inferred label. The field cannot authenticate which build ran in a browser.
- [ ] Reproduce outstanding device, progression, competition, player data and rejected answer cases. Verify individual fixes against a published build. Check duplicate handling and release labels with a real team on a staging deployment. Reconcile remaining reports with verified data sources. Keep raw messages, contact details and report links private.

## Gameplay under review

**Soccer Career** now preserves a valid preview after a failed scouting calculation and offers a retry. Delayed timers can catch up and reduced motion goes directly to the result. The original device failure remains unconfirmed. During league replays, the match estimate follows only revealed events and time on the pitch. The recorded grade replaces it at full time. No previous result is rescored. Cup grades and a full interactive match remain open.

**Career saves** can be named and copied in Soccer Career. A preview shows the save format, season, stage and public scoring restrictions before a player chooses an empty slot. Copies retain pending choices. Renames keep a backup and leave the original eligibility intact. The account view compares the name and progress of each career. Previewing a file or archive makes no writes. There is no way to reconstruct progress erased from every device and backup.

**Next-season recovery** now covers a missing or unusable red-card appeal ruling. A matching saved draw reconstructs the result without running the decision again. A missing or contradictory draw leaves existing sanctions unchanged. The next card and club offers survive. Confirm the exact stuck saves separately and keep both reports open.

**Ballon d’Or** scoring now includes players and career rivals who made an appearance at any club. A club’s internal strength rating previously blocked even major individual performances. In a regression case a 51-goal, 22-assist cup winner was excluded. The player now wins on 65 points against 42.5 without a bonus. A less developed player on the same draw scores 9.5 and finishes outside the top 30. Old ballots keep their recorded result and explanation.

**Ballot history** now lives in the Trophy Cabinet. Continue records the ten finalists and the player’s vote, including an unranked finish. The two speech paths share the same record. An older career with only a finishing place keeps that place. In the fourth-place example the player scored 50 performance points against 34, with 27 extra points for the winner’s league and European titles. The comparison shows where the 11-point gap came from.

[The honours check](scripts/qa/soccerBallotHonours.mjs) covers concurrent international titles, the two domestic super cups, Club World Cup winners and unused players. Previously, an England player collected both World Cup and Nations League points while an England opponent received only the World Cup credit. With the same draw, the opponent now wins 55.5 to 52. No pending or archived vote is rerolled.

Run [the paired simulations](scripts/qa/soccerBallotRanking.mjs) with `node scripts/qa/soccerBallotRanking.mjs --extended`. Six seeds, ten positions and both voting modes at each club produced 720 seasons. Every ballot survived reload. All 190 outright points leaders won, 36 races were within two raw points of the best rival and there were 203 wins in total. Standard voting can reward exceptional seasons. Competitive voting uses raw scores. The same 120 Everton runs previously had 98 automatic exclusions and 14 wins. The updated rules scored all 120 and produced 19 wins.

| Club | Start year | Top ten | Outright lead | Wins |
| --- | ---: | ---: | ---: | ---: |
| Real Madrid | 2023 | 110 | 56 | 57 |
| Liverpool | 2003 | 98 | 54 | 54 |
| Ajax | 2013 | 82 | 26 | 29 |
| Flamengo | 2023 | 86 | 22 | 25 |
| Celtic | 2023 | 60 | 16 | 19 |
| Everton | 2023 | 46 | 16 | 19 |

The simulations use 26-year-olds rated 88–98. Club, year and season outcomes vary. These results cannot establish typical win rates or isolate league strength. Review younger players, average ratings, lower divisions, injuries and eligibility in short seasons. Keep the existing score and order when opening a saved vote.

**International tournament awards** now compare the player's goals with the top rival. A tie still needs one more goal for the Golden Boot. Each new tournament history row keeps the margin or tie, appearances, goals, assists and honors. An older row can show only the data it has. “League Golden Boot” clarifies the competition on the career page while the saved award name stays unchanged.

Run [the international simulation](scripts/simInternational.mjs) with `node scripts/simInternational.mjs`. Each pair now starts on the same random draw. The retired player declines both nationality changes and invitations to return. The previous comparison accepted them and averaged one cap. Keep the full-career award check separate from the 160 additional World Cup pairs. That group uses 26-year-old attackers and playmakers rated 94–98 in eight nations. It exercises rare outcomes and cannot estimate a typical player's chances. In this run 150 of the 160 active players appeared, two won the Golden Boot, 20 won Best Player and two tied the leading scorer. No player in the 54 retired full careers earned a cap. All 90 additional careers finished across 727 tournament summers.

**Club Manager** offers one board request per club each season. Choose extra transfer funds or short-term weekly wage room. Approval uses financial need, confidence and league performance against the opening target after five games. Larger requests cost five confidence points and smaller ones cost two, even on refusal. Preview and cancel for free. The saved receipt prevents a second payment. Wage support expires in summer while signed wages continue. The existing form adjustment uses up to five rated appearances and affects selection, match calculations and price without permanently inflating base ratings.

**Match form** now has a before-and-after breakdown in Club Manager’s player ratings after a match. The base rating, form adjustment, sale estimate and grade leaving the five-game window appear separately. Players on loan have no sale estimate. The squad can sort season averages or recent form, including the number of rated appearances. Earlier reports do not get invented changes.

**Squad Deal** now validates that a different player remains available for every open position. All cases, offers and chemistry counters use that restriction. A changed market gives a choice to retry or adjust the setup. Cancelling a load prevents late results from starting a different draft. The original report lacks enough detail to identify its exact symptom.

## Save recovery and mobile checks

- [x] The combined tree passed 37 tests across four files covering saved ballots, award reveals, point calculations, form, match reports and both squad form views. Two save formats survived a compressed 31-season history. The [browser check](scripts/qa/soccerBallotBrowser.mjs) exercises the fourth-place finish, comparison table and reload.
- [x] Six Squad Deal tests passed. [The offline simulation](scripts/simSquadDealTopic.mjs) finished all 146 lineups across 73 playable combinations of topic, era and formation. It used 557 current players and 94 legends. Recheck the live player feed independently.
- [x] A hosted training retry exposed a backup offer covering Sprint Burst. The offer now has an in-page location throughout active Soccer Career. The extended local copy and recovery replay opened the drill at 360 and 1366 pixels, with the backup offer present and its contents unchanged. Both widths continued through the appeal and transfer checks.

- [x] All 23 international panel and tournament scoring tests passed. A browser replay of an eight-goal tie showed the Golden Boot margin, Best Player award and unchanged career history at 360 and 1366 pixels. The player also won the league scoring award, shown separately. The domestic and World Cup award keys stayed distinct after reload.

- [x] The Home launch checks passed at 320, 390, 430, 768 and 1440 pixels plus 720 pixels at double scale. With the compact layout shared between both branches, the first Daily card starts at 740 pixels on the two smallest screens. All three launch links tested with a keyboard still work.
- [x] All 249 tests in 12 files passed in four groups on the combined branches. Coverage includes save recovery, copies, slot and account handling, contracts, checkpoints, receipts, report privacy and admin search. Several suites also appear in the earlier totals below.
- [x] The combined app passed TypeScript and a production build with copy, rename, comparison and appeal recovery. After refining report details and moving the recovery notice into the page, checked the affected TypeScript files and their dependencies again.
- [x] Ran [the save and appeal browser check](scripts/qa/soccerCareerCopyBrowser.mjs) at 360 and 1366 pixels on the production build and again with updated JavaScript. Tested file and archive preview, keyboard focus on cancel, independent contract signings, reload, one suspension, the next card and the original transfer window. The updated check also confirms the backup notice stays in the page without covering the saved careers.
- [x] Tested the private admin summary at both widths with a fictional report. Searching for a missing ruling and queued events, then clearing the filter, preserved the report status. No live data was changed.
- [x] Checked active Soccer Career ad placements at 390, 1280, 1366 and 1920 pixels using simulated requests. Opening a blocking dialog removed previously shown placements, and closing it did not request duplicate impressions. Repeated the 1920-pixel run separately after a click timeout during the build. Ad delivery and consent code are unchanged.
- [x] Validated the regenerated roadmap against the December source and exercised the roadmap and private review at 360 and 1366 pixels. Individual evidence is recorded as partial wherever another game, real account or affected device still needs checking.
- [ ] Verify the published experience, including recovery on the original devices, ad clearance, hosted workflow results and report delivery. Save-retry, contract-review and career-grid checks now expect bundled fonts. Check their complete browser runs in GitHub Actions.

## Rules, loading and ad placement

- [x] Idle Arena and Wonderkid Factory now move focus inside the rules when they open. Tab wraps between Close and Play, Escape dismisses the instructions and keyboard focus returns to How it works. Ball IQ reserves four answer rows during loading and respects reduced motion.
- [x] All 27 tests in four files passed for the rules, Ball IQ scoring and restoration, academy first team and Idle Arena perks. The combined production build transformed 4,165 modules and inlined assets into 186 snapshots. The affected TypeScript files and dependencies passed.
- [x] A focused Chromium replay passed the three pages at 320, 390, 1280, 1366 and 1920 pixels. It used the catalog checks for ad requests, allocation, clearance and scrolling with a simulated publisher. Retested reopening both dialogs, tabbing in both directions, Escape and focus restoration. No ad code, placement IDs or consent settings changed.
- [ ] Repeat the entire hosted catalog sweep and check the affected paths under more network conditions. A local replay cannot measure live inventory or guarantee behavior in every layout.

## Save and loan verification

- [x] The save recovery runner now counts the 14 required additions on this branch and checks the name of each. It also requires each of the three companion journeys when present. The local runner used longer time limits after a two-minute timeout. All 73 checks on this branch passed. The companion branch passed 62 and the combined checkout passed 76, with overlapping coverage. Two modified copies admitted null seasons and delayed retirement restoration respectively. Each failed exactly the two intended checks and passed all 71 others. The original page and reader remained byte-identical.
- [x] The training browser fixture now compares the whole repaired career in the current save format. An independent local check migrated an unversioned career, awarded two pace points for an 80-point session and confirmed one reward after reload and a second attempt. Check the complete native training flow on the hosted runner.
- [x] The [loan simulation](scripts/simLoanSpell.mjs) checked all seven routes into a new transfer window. An answered event, an unavailable card and an appeal each preserved the existing club decision and loan offers. Both branches and the combined checkout each recorded 780 loans across the same 900 careers. After three seasons the loan group averaged nine more appearances and a 0.5-point overall advantage. Disabling ordinary loans in a test copy triggered four failures.
- [x] The original hosted defender sample had six wins in 480 careers. The corrected rules produced five, two and one across three groups of 480 careers, or 0.56 wins per 100 overall. The original group alone still measures 1.04 per 100. [The position simulation](scripts/simCareerPositionRatings.mjs) now always prints all three consecutive groups and applies the same ceiling of one per 100 to their combined rate. The paired career comparison and individual rating formulas are unchanged. Verify the full run separately.
- [x] First-visit rules can delay ads until the game is visible. The automatic browser check now confirms covered slots stay empty, closes the dialog and verifies normal placement. Eleven routes passed in a local replay with mocked ads and longer timeouts. Check the full hosted catalog separately.
- [ ] Recheck the latest hosted workflows. The prior Home launch deck passed. Remaining issues include exact source comparisons, the browser contract flow and checks on other games. The branch has no production sign-off.

## Earlier local checks

The following suites cover 315 distinct Vitest cases in 30 files across the two branch fixtures. This excludes the statistical ballot check, database assertions, browser work, NHL and copied-fault tests.

- [x] Forty follow-up checks across Club Manager contracts and transfer terms, stored club records, academy progression and football price clues. The valuation checks use the dated game dataset. They cannot establish current market prices.
- [x] TypeScript native preview 7.0.0-dev.20260707.2 checked the combined application with `--noEmit`. This superseded a slower JavaScript compiler run on an older file set. The funding test now uses the actual manager retirement routine.
- [x] All 14 draft-lifecycle tests passed on the current and restored forms. Earlier forms and both deliberate faults produced the expected failures. Report context checks caught removed routes, wrong Footle settings and both missing privacy disclosures. A separate read-only schema query confirmed the live delivery field. Assignment, verification and reopening columns remain pending.
- [x] Club Manager quick substitutions passed all ten real outcomes and all thirteen fault cases after resolving the international cup and board receipt modules from the project root. The copied engine test still holds the independent unmanaged match baseline.
- [x] Combined branch fixture, 49 tests covering Soccer Career focus, own goals, grades, ballots, club form, funding, manager name and report context. The own-goal fixture now follows consecutive cup reveals without allowing a repeated tie or skipped league match.
- [x] 50 admin queue and private review tests, 33 submission, context and error handling tests, 44 Connect 4 tests, 20 creator tests and 31 club finance tests. These runs overlap.
- [x] Eleven database assertions on isolated PostgreSQL fixtures covering permissions, comments, verification, reclosure, stale reports, replayed requests, duplicate references and build labels. No real player data was used.
- [x] NHL waiver harness ran all eight outcomes and detected the expected failures on the previous board and six altered versions. It loads the CommonJS save library and checks modern rating history.
- [x] Chromium at 360 and 1366 pixels on the combined Vite production bundle. Preview, cancel, confirm, reload and receipt checks passed. Verified the diagnostics control, actual pitch styles, desktop running grade and mobile reduced-motion final grade. These checks preceded the final footer game picker and private reopening workflow.
- [x] The combined production build at the first checkpoint transformed 4,159 modules and inlined assets in 186 snapshots. Vite flagged large chunks, an ambiguous duration class and outdated browser data. A second Chromium run at both widths verified game selection, an opted-out report through a simulated relay, reopening with evidence, removal of stale verification and finding the report in the reopened filter. This used a simulated admin account and no live writes.
- [x] A later Vite build of the private admin screen passed Chromium checks at 360 and 1366 pixels for entering and searching a build label, linking a duplicate, visiting both submissions and reloading. These isolated checks use a simulated API and do not establish that pending migrations are installed. Run a full site build again before release.
- [x] 27 voting and rival tests passed both separately on this branch and on the combined fixture. They include score calculations, an excluded historical vote, the paired cup seasons, rival totals and saved award reveals.
- [x] 20 MMA promotion tests, eight bout recaps and four Home resume cases. The Home link retains keyboard focus while a tab switches between boxing and MMA. The fighter identity simulation passed clean and damaged saves. The hosted workflow checks the target commit for both engines, both hooks and the shared route keys. The prior fixed commit predated the shared keys and a persistent fighter ID repair. A local merge passed and all five single-file mutations were rejected.
- [x] Offline tracker checks at both widths covered search, paging, linked August requirements, grouped IDs, route categories and date-filter counts of 45, 155 and 17, with 217 after reset.
- [ ] Resolve remaining hosted test failures across both branches. Historical career fixtures, source comparisons and advertising layout tests need separate investigation. Preserve the reference versions, original assertions and ad behavior.

## Release and next work

1. Keep the admin backlog first. Verify relay delivery and privacy on a nonproduction deployment. Apply `20261220092801_admin_report_review.sql`, `20261220105501_report_reopen.sql` and `20261220113001_report_references.sql` in that order in a test database. Exercise administrator and ordinary account access and repeat reopens. Use the pre-migration UI if the new schema is unavailable.
2. Continue Soccer Career with award fairness, save recovery, cup playback, player development and match decisions, then Club Manager with board goals, contract costs, form history, squad decisions and historical data.
3. Improve shared navigation, accessibility, performance and visual identity while preserving URLs and existing ad, analytics and consent paths. Prove a complete player and management career in one additional sport before extending shared systems across the portfolio. Retain each quick game's pace.
4. Follow [project release notes](docs/PROJECT-STATE.md) for the pending functions, score migrations and daily game cutover. Historical Soccer Career rescaling requires the exact UTC publication time of Release D. A Git commit time is insufficient. Leave scores and stored careers intact pending that check. No production rollout is authorized by a local pass.
