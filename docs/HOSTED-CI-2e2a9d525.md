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
