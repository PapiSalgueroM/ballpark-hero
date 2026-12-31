# Hosted checks on 31 December

[Earlier runs](HOSTED-CI-4e1741045.md) and [the four US replay traces](US-CAREER-REPLAY.md) remain available. These are failure diagnoses for [PR #1255](https://github.com/PapiSalgueroM/ballpark-hero/pull/1255). Check the latest commit on both that PR and [#1256](https://github.com/PapiSalgueroM/ballpark-hero/pull/1256) before claiming a pass. Cancelled, queued and running jobs count as unfinished.

## Compiler memory on 8ae2ef355

The first 14 failed runs all exhausted the compiler heap. The last collection left roughly 4 GiB in use. The next commit set a 6 GiB limit on the compiler process in the affected workflows. The project, the TypeScript version, the historical sources and the time limits stayed the same.

| Failed workflow | Heap used after collection in MB |
| --- | ---: |
| [Cage Clash verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472763) | 4070.1 |
| [Career Agent Destination Brief](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472865) | 4077.4 |
| [Career appearance verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005473230) | 4075.2 |
| [Career decision outcome verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472995) | 4076.6 |
| [Career entry guide verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472245) | 4071.8 |
| [Career practice lifecycle](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005471878) | 4067.2 |
| [Game picks verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472654) | 4075.8 |
| [Home launch deck verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472791) | 4073.5 |
| [NBA shared season](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472431) | 4070.4 |
| [Rugby League review verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005473205) | 4067.2 |
| [Soccer career hub grid](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005473132) | 4072.9 |
| [Soccer career save retry](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472553) | 4073.9 |
| [Soccer offer review](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005473026) | 4070.0 |
| [Soccer veteran contract talks](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53005472794) | 4070.7 |

## After the compiler change on 167e70404

These 13 runs exposed later failures. Each row links to the original failure. Local checks give evidence for the fix. GitHub must still run the complete workflow against the final source.

| Failed workflow | Findings and required checks |
| --- | --- |
| [Career appearance verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912786) | Rerun the unchanged name guard after the two football comment edits. |
| [Career entry guide verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912883) | Rerun the unchanged name guard after the two football comment edits. |
| [Four career practice verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912959) | Resolve the copied sacking summary from its own source tree. Check all reveal cards and rerun the name guard. |
| [Home search failure recovery](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006913109) | Two football rules comments triggered the name guard. The guard and its original assertions are unchanged. |
| [Manager world browser](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912890) | Check the copied standings link and dependencies, dated league IDs, edited worlds, international duty source changes and the name guard. |
| [NBA shared season](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912988) | The combined simulation and website step failed. The log could not be retrieved. The five season and schedule simulations and the name guard passed locally after restoring all 1,350 cf3679e7 files. Confirm the combined job on GitHub. |
| [Soccer Agent Review](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912826) | Compare cup highlights and provisional selection in both formats. Check the actual save length and rerun the name guard. |
| [Soccer Farewell Season](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912853) | The historic calendar and Italian dates now surround the seed checks. Pin both new blocks and run the recorded and extended season comparisons. |
| [Soccer International Return](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912969) | Check the extra provisional selection and cup attempts, the actual save budget and the name guard. |
| [Soccer career save retry](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912758) | The failure warning now returns early. Exercise that exact code and check the moved practice hint separately. Also rerun the name guard. |
| [Soccer offer review](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912819) | Seed 845609 changed after a real World Cup omission. Replay both directions, follow the selected academy intake and rerun the name guard. |
| [Soccer veteran contract talks](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006912923) | The career programme assumed a saved cup opener was the only extra information. Check the shot sheet independently and rerun the name guard. |
| [Soccer veteran transfer terms](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006913087) | The complete proof exceeded 430 MB. Keep the original signed saves and all seeds. Recover each compiled arm from a compressed object and check every byte before running it. |

## Follow-up on 2e2a9d525

The [shared harness check](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871570) ran under Rugby League review. Its two findings were both in soccer tests. Normalize the historical engine text before applying the multiline World Cup edit. Select the standings callback on its own line and keep the original raw source hashes. No rugby rule or scoring change is needed.

The [career programme job](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871318) also reached the opening comparison. Keep the original 2f1919478, c176be815 and c3912a4d0 careers. Check the full output against 8ae2ef355 with recording enabled and disabled. A replay with recording enabled must equal the earlier result plus the exact shot sheet. A replay with recording disabled must pass the old opening-only assertion. All draws must agree.

The original chance fixture 456 retires a 12-cap player while leaving the career active. Preserve it for both old games and require the current game to reject another recall while active. Change just the active flag to test a real recall. Seed 3 rejects the armband request. Seed 15 accepts it. The old acceptance awarded seven unplayed caps. The current decision has to leave the total at 12. The earlier full result and draw stream remain checked.

The original save-retry, match-plan, world-browser and appeal reviews still compare their original source trees. The combined branch moved one training hint from the instructions to the result. It also added Italian international dates, a lower injury risk and fatigue cost for a single match, and a limit on rested starters based on cover. Compare the full training and international duty files on both sides of those changes. Keep the other protected files compared directly to the PR base.

The [Home search job](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871044) on this commit also reached the shared harness check. Its failing multiline anchor was in the Soccer Career league script. The same line-ending fix applies.

## Hosted and local checks against cbee0bf95

GitHub passed the [career programmes](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125943), [world browser](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125880) and [shared source anchor checks](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125343). On the [appeal job](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125394/job/164160980099), the original parity and historical defect checks passed. The [decision artifact](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125394/artifacts/18352079670) recorded an esbuild failure before the first decision replay. Its engine hash matches the locally reproduced failure. The two copied engines each had 21 unresolved runtime imports, for 42 errors.

The following results are local unless a hosted run is linked. No historical fixture or recorded US replay was replaced.

| Check | Cause and evidence |
| --- | --- |
| [Transfer requests on 2e2a9d525](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871488) | The extracted API ended at the last function before career initialization. That now included French and Italian academy helpers. End at the top-level close of the transfer decision. Each revision passed 30 full state and draw comparisons and 30 zero-draw refusals. All eight engine faults and the rapid-click page fault were detected. |
| Quick substitutions and match screen | Both ways of resuming a match now pass previous results. Retain those arguments when deliberately breaking coaching. Check both calls and the single coaching switch. All ten substitution outcomes, 13 substitution controls and six match-screen controls passed. |
| Live match | The reserve-player fallback moved away from the ledger lookup. Disabling just that lookup in a test copy caused four wrong-club appearances. All 42 viewer comparisons, 500 tactic pairs and eight copied faults passed. |
| Shootout order | New checks for buyer capacity, Premier League loans and warm-up savings changed two of the five setup functions. Reversing just those edits recovers the previously reviewed archive setup. Removing the two archive edition additions recovers the original setup digest. The unmodified game still plays the coached matches. |
| Historical shootouts | All 150 comparisons and the old save matched the pinned c176be815 engine. The earlier static fixture still differs on 150 rows on each side. An extra draw changed 15 candidate rows and the old save, failing only sections 4 and 5. Removing that draw restored the full historical source hash. |
| Stoppage time | The second engine could no longer resolve its local imports. The two engines played 846 matches each, including 23 Champions League deciders. All 48 old saves loaded and played. |
| Score shown after retirement | Loading the manager job market could outlast the UI polling deadline. Waiting for the import inside the click passed in a normal run, but under CPU contention a ten-second delayed load exceeded the outer 60-second test deadline. Collect the real market with the page modules and keep both the 60-second deadline and eight-second action bar check. All 16 cases passed together with the same delayed market and low CPU priority. |
| Career slots | Youth players and prospects can now use a repeatable slot. The test previously rewrote an unconditional youth counter. Change the counter and clock only on the fallback path. Three careers reached season 15 with 601,867 characters against the unchanged 603,000 limit. All 20 earlier switches matched independent play. Six refused writes left storage unchanged. |
| League finish | Of the 16 complete comparisons, seed 13 changed draw count from 5,878 to 6,694. The Fulham player had two England caps and then missed the World Cup squad. The new omission decision took priority. The existing last-choice input retired the player from international play in protest and changed the subsequent contract path. The earlier rule still reproduces the integrated career. The current draw stream matches the separately reconstructed archive-enabled game. |
| Copied decision engines | The historical runner is hash-checked and copies the engine away from its source directory. Route the 21 new runtime imports through the same project alias it already resolves. Browser and Node builds from the original and revised engine each loaded 286 modules and emitted 4,372,304 identical bytes with SHA-256 `3191904c7f913568c40b0782016f48e83b4a1c6c912eafad4e35d84a542b4c0c`. |
| Social and brand history | All 48 earlier careers, 10,484 hashed steps, 35 older saves and 72 contract cases passed. Compare the original fixture as before and also check full unprojected state and random draws across the integrated and archive-enabled game pairs. |
| Awards Night | All 185 checks passed. The newer voting dates and fourth-place comparison changed 223 cards. For the earlier rendering only, undo the three exact additions and compare the entire component against c3912a4d0. The current game still has to reproduce the full card, scripts and scores. |

The current and reconstructed game matched before projection across 10,881 states and 613,017 draws. The earlier rules and integrated game matched across 10,873 states and 605,563 draws. The oldest comparison kept its original projection, 10,553 steps and 1,352,555 draws. Local evidence was streamed to temporary counters and hashes to limit disk use. All 12 counts and hashes matched the driver. Hosted evidence still writes the complete streams.

### Replay timing

The combined branch's manager decision wrapper ran the first six samples. Its two-minute wall timer stopped current seed 3 after the seven summer transitions. The same case under the CPU profiler finished with 667 matches, 43 lodged appeals, all 73 planted expiries and 1,751 answers, with no findings. It consumed 109.126 seconds of CPU in 148.560 seconds elapsed. Copying and serializing whole saves in the original harness and the game accounted for over half the samples. Those comparisons stay in place.

The worker now has 120 seconds to finish each phase. The timer can be renewed only by the next complete result for season equality, summer transitions or applied answers, once each in order. It still fails on a stall. The two timing tests cover slow progress, completion, repeated output, incomplete messages and out-of-order lines. The workflow retains the 50-minute job limit, ten normal runs, original source hash, full output checks and section 3 loss control.

The full local wrapper then completed both default runs, all four explicit seeds on each engine, the recorded output corruption check and the single lost-appeal fault. The ten ordinary runs exited 0. The fault exited 1 with findings only in section 3. Current seed 3 matched the profiler's output byte for byte.

### Finance screen

The simulation found zero transfers from the budget to cover wages or travel. One copy check failed because the projected finances had stopped saying these expenses never leave the kitty. Keep the original check and state that the board covers player wages, staff wages and travel. The rendered screen test also checks that scouting, academy upgrades and U21 costs use the transfer budget.

## Follow-up on the 31 December jobs

The [veteran offers](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871490), [veteran contract](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871022) and [manager press](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014871306/job/164153456478) failures on 2e2a9d525 include the two multiline source reads fixed in cbee0bf95. The contract workflow also ran the earlier programme comparison. The [hub workflow](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53014870969/job/164153455739) failed on those reads and the three earlier career comparisons. The [destination brief](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125340/job/164160976467) on cbee0bf95 still included the extra academy exports. The updated comparison is in db8bb623d. The next hub run retains the three JSON reports for Awards Night, League Finish and Social Brands alongside the full simulation logs. The unchanged replay checks still compare the entire streams on the runner.

### Club Manager save-size evidence

The [cbee0bf95 diagnostic](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125332/job/164164452556) logged all 45 Save Size seasons on each engine. The old and control Slots runs had 65 season frames each. The current run exited 1 before its first frame. The [archived standard error](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53017125332/artifacts/18353599828) in `current/simClubManagerSlots.mjs/stderr.log` says the old unconditional youth ID counter occurred zero times. The repair in db8bb623d keeps named academy slots intact and sets a deterministic counter and time for generated IDs.

The [db8bb623d diagnostic](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53024220685/job/164191251375) confirmed the next issue was in the source check itself. Its failure was “Both parking assertions and no other edits”. It only accepted the Slots file before that correction. Keep its independent reconstruction of both season-five rivalry checks, then check the previous file at cbee0bf95 against the same recorded Git blob. Require the old and new clock code to have their reviewed digests. Substituting the corrected clock must reproduce the whole file in db8bb623d. The current Git blob must still match. Six local changes to the clock, source boundaries, budget or older rivalry check were each rejected. No frame totals, budget limits, recordings or controls changed.

The current Slots arm of the diagnostic ran locally against the archive of db8bb623d. It recorded all 65 season frames and exited 0. All 20 interleaved season comparisons matched. Everton, Lincoln City and the 2010/11 Barcelona start reached season 15 at 601,867 characters across four keys, 1,133 below the existing limit. The six refused swaps did not change the stored clubs. The older save was unchanged when read, then kept the last six results per rival after parking. This local run only exercised the current Slots arm. The full workflow still requires the original and current Save Size runs, original Slots and the frozen failing input, plus its independent decode and undo tests.

### Independent limits

* Before K League 1, all 454 boards still reproduce `8093c57e7481`. The complete 466-club snapshot still gives `af2fe475c6f8`. Both checks now run. The two fields differ by exactly the 12 Korean clubs. Changing an older board failed the earlier check. Changing only an added board left the earlier check alone. All eight derby sections passed, with 17,648 meetings and an old save continued from season 10 into 11.
* A healthy 18-year-old rated 66 on the bench at an elite club must play 6 to 18 league matches. All 300 independent checks passed. In 300 paired injury cases, 44 fell below six and 200 left league appearances unchanged. Both sides used the same underlying fixtures. The original projection check remains. Injecting the same erroneous increase into both production calculations still failed the absolute check on 33 draws. Seed 217 preserved all 17,865 original random draws and the same 780 loans across 900 simulated careers.
* Keep the one-win-per-100 limit on the original 480 defender careers and the expanded 1,440. A local test of the two conditions rejected five wins in 480 with eight overall. It also rejected four in 480 with 15 overall. The position simulation keeps its original seven-skill starts and runs a separate series using the creator's actual opening skills. Both series use 1990 and 2020 starts. No player ratings or award rules changed.

## Champions League checks across eras

The Club Manager world roster workflow runs the era simulation against both today's match engine and a copy that restores the older scorer lookup. Running this locally on [df3e67df3](https://github.com/PapiSalgueroM/ballpark-hero/commit/df3e67df38b0569dc064a7968f883a481dcbacc7) stopped before kickoff. The test expected an immediate return from the club lookup. The game now keeps those rows to cover missing positions on matchday. In the comparison engine, restore just the name lookup and the original pool rule. Leave the new matchday work in both engines.

Once that ran, a second check found three direct references to the domestic table sorter. [08fa006c3](https://github.com/PapiSalgueroM/ballpark-hero/commit/08fa006c341ddff9e7ad251b17ebb62e97636781) had four. The manager's league table now passes its own league ID and the same standings to the world table helper so historical league rules apply there too. The check reads that earlier Git revision, requires all four references there and checks the exact delegation on the current revision. Both revisions must retain the other calls and all six Champions League references. Group tables and knockout seeding still have separate checks against results between tied clubs.

The local run checked 1,880 table readings and 264 completed groups. Across 1,512 matches in four eras, 895 opposition goals came from named players on the correct roster and 397 used a shirt number. The modern Real Madrid comparison matched all 52 reports with digest `01b77d284ca7` on both sides. Disabling the ownership ledger in a copy gave eight wrong-club goals and three wrong previews. Hiding the group card triggered 845 findings. Using goal difference ahead of the head-to-head rule triggered 121 findings. Using the older name lookup triggered 22 wrong-club cases and one accounting error. These are local regression checks. The game, old saves, original comparisons and recorded results are unchanged.

## Baseline PR on 31 December at 20:01 UTC

[PR #1256](https://github.com/PapiSalgueroM/ballpark-hero/pull/1256) and its source branch both pointed to [18269c180](https://github.com/PapiSalgueroM/ballpark-hero/commit/18269c180a2c40d0dbbc29e51b4c449498c58be6). GitHub reported 39 successful workflows and 50 successful jobs. Of 815 steps, 811 passed. The four skipped steps only upload diagnostics after a failed practice, circuit or browser check in Cage Clash and Buzzer. Each corresponding check passed. All five US save recovery jobs finished. The [four earlier replay traces](US-CAREER-REPLAY.md) and the original reference remain in place. This inventory covers the baseline PR only.

| Workflow | Successful jobs |
| --- | --- |
| [Boxing show cash forecast](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059930) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059930/job/164123934772) |
| [Buzzer contest recap verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059846) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059846/job/164123935163) |
| [Cage Clash verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059868) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059868/job/164123935401) |
| [Career Agent Destination Brief](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059712) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059712/job/164123934487) |
| [Career appearance verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059826) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059826/job/164123934670) |
| [Career decision outcome verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059911) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059911/job/164123934989) |
| [Career entry guide verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059951) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059951/job/164123935715) |
| [Career gameplay programmes](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059816) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059816/job/164123935155) |
| [Career practice lifecycle](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059789) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059789/job/164123934515) |
| [Career Press and Market decisions](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059836) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059836/job/164123934875) |
| [Career season review verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059871) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059871/job/164123935230) |
| [Club Manager quick sim substitutions](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059829) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059829/job/164123935061), [career-replays](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059829/job/164123935481) |
| [Club Manager world roster continuity](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059796) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059796/job/164123934913), [original-ownership](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059796/job/164123935288), [era-careers](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059796/job/164123935353) |
| [Four career practice verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059770) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059770/job/164123934427) |
| [Four career prospect verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059888) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059888/job/164123935011) |
| [Game desktop side rails](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059795) | [geometry](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059795/job/164123935293) |
| [Game picks verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059857) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059857/job/164123935030) |
| [Home launch deck verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059762) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059762/job/164123934523) |
| [Home search failure recovery](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059854) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059854/job/164123935221) |
| [Large number display](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059755) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059755/job/164123934145) |
| [Manager appeal isolation](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059732) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059732/job/164123934691) |
| [Manager genuine press coverage](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059782) | [verify (current)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059782/job/164123934597), [verify (historical)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059782/job/164123935216) |
| [Manager match plans](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059840) | [historical](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059840/job/164123935240), [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059840/job/164123935763) |
| [Manager world browser](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059818) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059818/job/164123934707) |
| [Manager World Save Size Diagnostic](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059817) | [original-world](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059817/job/164123934395), [diagnostic](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059817/job/164123935200) |
| [MMA promotion verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059839) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059839/job/164123934595) |
| [NHL waiver verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059853) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059853/job/164123934657) |
| [Rugby League review verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059851) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059851/job/164123934732) |
| [Soccer Agent Review](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059885) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059885/job/164123935215) |
| [Soccer career hub grid](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059833) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059833/job/164123934308) |
| [Soccer career save retry](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059737) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059737/job/164123934513) |
| [Soccer Farewell Season](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059761) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059761/job/164123934711) |
| [Soccer International Return](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059821) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059821/job/164123935099) |
| [Soccer offer review](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059682) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059682/job/164123934580) |
| [Soccer Results Layout](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059724) | [verify (historical)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059724/job/164123935586), [verify (current)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059724/job/164123935914) |
| [Soccer veteran contract talks](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059760) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059760/job/164123934499) |
| [Soccer veteran transfer terms](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059753) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059753/job/164123934381) |
| [Sport hub experience verification](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059882) | [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059882/job/164123934746) |
| [US career save recovery](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837) | [summer (nfl)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837/job/164123934816), [summer (nba)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837/job/164123935468), [summer (nhl)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837/job/164123935478), [verify](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837/job/164123935601), [summer (mlb)](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53006059837/job/164123935666) |

## Full manager checks after batch 414

The [8e3911b74](https://github.com/PapiSalgueroM/ballpark-hero/commit/8e3911b74a0748a81168bb2e4269619ce189dad5) local diagnostic ran all five historical and current checks. The original and current engines each completed 45 Save Size seasons and 65 Slots season frames. All 20 career switches agreed with separate play. The current saves used 601,867 of 603,000 characters. All six refused swaps left every club unchanged.

The frozen input at 3ac216423 completed 65 frames and failed only on 510,028 characters against its original 495,000 limit. The check also rejected an extra error, a false success and a failure in the first section. Reading the old representation without decoding it dropped complete matches from 20 to five. Undoing that fault restored 20 of 20. All collected source hashes matched after the run.

On the same commit the roster comparison passed the final workflow assertions on 143 tests, 14 runs and 11 groups per run. Each deliberate error in a copied engine failed exactly the expected groups. The original and current sources, outcomes and random draws were checked. Every run kept 24 inactive save pairs, six paired starts, six interleaved starts and 15 legacy worlds.

The era simulation started on df3e67df3. Its script, the game and dependencies were unchanged in 8e3911b74. The two 240-season samples recorded 366 and 372 retirements. All five age bands passed. Retired players never reappeared in 181 market checks. Two further groups of 40 twelve-season careers averaged 2.62 goals per match each. Champions averaged 83.3 points with a frozen clock and 85.8 with the calendar advancing. The separate sample of ten twenty-season careers gave established clubs 38% of titles. Check that distribution against real league outcomes before judging long-term realism.

## Treviso and the generated name check

The [MMA verification job](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53030215725/job/164204515941) on 8e3911b74 failed in the existing careers and scoring step. Its [saved reports](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53030215725/artifacts/18358323008) show only `simInventedNames.log` failed. The native journeys, existing scoring tests and four US career simulations passed.

The real 2005 Treviso squad includes Fabio Gallo. The fictional boxer generator could also produce that exact name. Keep the real roster and the exhaustive name comparison. Replace Fabio with Faris at the same position in the fictional pool. The old summary always printed zero matches, even on failure. It now prints the actual count. Feeding the earlier pool to the corrected report produced one match and the original failure. The revised pool had zero matches across 20,132 combinations checked against 15,646 real names.

All 960 boxing name combinations still consume two draws. Exactly 30 first names changed. In 2,000 gyms and 2,000 promoter saves generated by the earlier engine, two reloads each kept all saved bytes, including 32 existing Fabio Gallo entries. Comparing newly created squads at the same seeds matched every other field for 30,000 players. No production save was opened or changed.

Both local passes through the existing careers and scoring step ran all 15 simulations and the practice scoring control. The first started during diagnosis and used verbose logs. The second ran the complete step on the correction with the workflow's original output settings. All 16 reports in each pass recorded a successful simulation, with no skipped or empty result. The save ID checks, four resume tests, eight roadmap tests and 12 CI regression tests also passed. The original US save fixture still has SHA-256 `edd7319e8a070e45d31a0c97eb990d605226050be25fdc15f8b43ecb84d50b15`.
