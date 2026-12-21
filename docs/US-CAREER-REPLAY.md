# US career replay investigation

The historical comparison is still red. No fixture was regenerated. The checked-in [recording](../scripts/data/usBoardFixture.json) has SHA-256 `edd7319e8a070e45d31a0c97eb990d605226050be25fdc15f8b43ecb84d50b15`. Its header identifies source revision `6d109b351feb41032e56807e681ceb81af5e70ce`. Use the recording from this branch when replaying the older source. The fixture that existed inside that older revision predates this recording.

## What was compared

I mounted the original boards and the boards from `b0e34937c` in separate copies with the same clock, fixture, historical coaching panel and seeds. I kept the existing board projection, including the one-card offseason. I recorded the chosen action, cumulative game draws, buttons, screen text, markup hash and parsed local save after each action in the diagnostic copies. The walker has a separate random stream for choosing buttons.

The original source matched all four stored sport objects exactly, including each path, 19 fixed starts per sport, coverage, server markup, action labels, screen markup hashes, save hashes and changed-field hashes. This covers 5,518 observations across 80 walks. The counts below use zero-based indices. The first changed save on each long path came immediately after playing the first season. Each pair had consumed the same number of game draws. Every previously stored field on those four saves still matched.

| Sport | Step | Game draws on both | Added fields in the first season |
| --- | ---: | ---: | --- |
| NFL | 10 | 51 | `championTeam` CAR and `poStats` with 3 catches and 33 yards |
| NBA | 20 | 71 | `championTeam` ATL, `poMpg` 13.4, `poSpg` 0.4 and `poBpg` 0.2 |
| MLB | 10 | 49 | `championTeam` HOU |
| NHL | 12 | 43 | `championTeam` TOR |

[Champion settlement](../src/lib/usCareerChampion.ts) records a title winner on the new season. It uses the actual winner if the player won. Otherwise it selects an eligible opponent with a separately keyed draw. [NFL](../src/lib/nflMyCareer.ts) keeps structured playoff production alongside the previously displayed line. [NBA](../src/lib/nbaMyCareer.ts) keeps the extra playoff rates. The changed season row persists in subsequent saves. A later addition, `pendingRivalryOutcome`, keeps the answered rivalry choice through reload until the player continues.

## Why later choices moved

The first markup difference is on the creator at step zero, before a save. The browser setup message changed beyond the first 140 characters retained by the old text digest. Equal text prefixes therefore did not mean equal markup.

| Sport | Recorded steps | Steps on b0e34937c | First different action | Steps after signing fix alone |
| --- | ---: | ---: | --- | ---: |
| NFL | 475 | 246 | Step 77 chose Close news in place of Rival | 475 |
| NBA | 521 | 210 | Step 28 chose Rival in place of SocialGram | 427 |
| MLB | 455 | 482 | Step 32 chose Close news in place of Rival | 482 |
| NHL | 421 | 404 | Step 117 chose Rival in place of SocialGram | 404 |

On the first changed News choice, the same walker draw selected from four or five actions instead of three. Close news was new in every case. Dismiss headlines was also available for NFL and MLB. Trade, release and roster requests appeared earlier on some hubs but were outside the random tile selection. Across the 76 fixed starts, 46 first diverged when the walker pressed another news action after visiting the tabs, six when News opened during free agency, three during a random panel choice and one when a signing review appeared. The other 20 kept the same actions. Only the NBA rivalry beat start changed game draw count before a different action, because the first signing press now opens a quote.

The walker treated every non-retirement alert as a restart. Confirming an offer used up a career and stopped the NFL path after 11 seasons and the NBA path after seven. The corrected walker checks that opening the quote preserves the exact save, confirms the named team, then checks salary, term, quality, season history and removal of the market. Both paths now play 24 seasons, two retirements and a throwback start. A matching step count alone does not prove equality.

The career-engine branch also has a counteroffer inside a closed details panel. Its hidden button entered the candidate list before Sign, Ask and Decline, changing NHL step 50. The walker now respects collapsed panels, including nested summaries. This is separate from the step 12 saved championship.

## Remaining comparison

With the original News choices restored and the real signing dialog exercised, the first game draw differences on the feedback branch moved to NFL 116 and NBA 207. Both follow a one-year signing, Minnesota in 2036 and Milwaukee in 2041. The old game offered an immediate extension. The [current rule](../src/lib/usCareerExtension.ts) recognizes the newly signed year, team and salary, then plays that year. NFL moves from 462 to 484 draws and NBA from 834 to 875 while the old board waits. These are different actions by the simulation. Keep the fix that prevents renegotiation before the first game.

The full corrected diagnostic walk on the feedback branch reached 24 seasons and a throwback start in every sport. The NFL and NBA paths were 477 and 528 steps. MLB and NHL returned to all 455 and 421 original actions with the same game draws.

For a separate control I changed only the one-year eligibility check in a disposable copy of the corrected walkthrough and kept the historical panel aliases. The NFL path returned to all 475 recorded actions and all 3,907 game draws. I discarded an earlier diagnostic that omitted the alias setting. It had exposed the new staff role at step 193. With the correct panel the coach sits out 2045 and 2046 at steps 193 and 198, matching the recording. The game’s eligibility rule is unchanged.

Of the 76 fixed starts with the current rule, 74 matched the full phase and season sequence. The NFL legacy save without a role first played the signed year at step 51. The MLB pending market wheel did so at step 16, then reached six additional wheel actions. Restoring the old eligibility rule in the diagnostic copy brought both starts back into line. The NBA path returned to 521 actions and 3,653 draws.

The table compares the original source with that isolated control. All 5,518 steps matched on phase, number of seasons and game draw count. The full comparison still fails. Each count includes every later step carrying a changed value.

| Sport | Observations | Phase, season or draw count differences | Action labels changed | Saves changed | Markup hashes changed |
| --- | ---: | ---: | ---: | ---: | ---: |
| NFL | 1,403 | 0 | 1 | 906 | 367 |
| NBA | 1,453 | 0 | 2 | 847 | 469 |
| MLB | 1,341 | 0 | 1 | 865 | 466 |
| NHL | 1,321 | 0 | 0 | 777 | 413 |
| Total | 5,518 | 0 | 4 | 3,395 | 1,715 |

Three other fixed starts changed the label on a matching button. The NFL rookie missed five games in 2027. The new feed explains that playing 12 of 17 games applies 71% of the rating effect. That adds one headline to the News tile at step 33 with identical saved headlines. The NBA and MLB suspended starts show a different balance on the Bank tile. The [four progress functions](../src/lib/nbaMyCareer.ts) now use the played season's actual salary. A suspended season records zero pay. The original credited 45% of the full contract even when no salary was earned.

| Suspended start | First changed step | Contract in millions | Recorded net worth | Corrected net worth |
| --- | ---: | ---: | ---: | ---: |
| NFL | 33 | 13.3 | 21.3 | 15.3 |
| NBA | 28 | 32.9 | 29.4 | 14.6 |
| MLB | 26 | 17.6 | 10.7 | 2.8 |
| NHL | 28 | 5.1 | 8.6 | 6.3 |

The NBA Bank labels differ at steps 35 and 48. At step 38, saving 25% put $7.78M in the vault instead of $11.48M. The $3.70M gap is a quarter of the $14.8M salary correction. The MLB label differs at step 32. Saving half at step 33 put $5.30M in the vault instead of $9.25M. The $3.95M gap is half of $7.9M. Subsequent interest and ledger entries reflect those lower deposits. The only differing save fields across the control are the championship and playoff fields above, pending rivalry outcome, one-year signing, net worth and the vault, ledger amount and interest totals.

The source fault checks now target the creator label, rotation-aware camp and team-filtered saved talk. Vitest applied the historical board alias after the injected fault, silently loading the healthy module on a board fault. The harness now lets only its own prepared copy replace that alias. The original board and panel still have to match their expected contents.

## Screen differences in the control

A second run captured the full markup of each step. Its saved sport objects and markup hashes had to match the first run, and the original run had to reproduce the checked-in fixture again. The counts classify the first changed part of each screen. A screen may also have later changes.

| First change | NFL | NBA | MLB | NHL |
| --- | ---: | ---: | ---: | ---: |
| Creator draft message | 17 | 17 | 17 | 17 |
| Named champion on the season reveal | 80 | 76 | 88 | 80 |
| News tab selection and close or dismiss buttons | 119 | 101 | 100 | 68 |
| Added injury explanation in the headline count | 21 | 0 | 0 | 0 |
| Explicit button type on retirement action | 80 | 2 | 15 | 0 |
| Expired deal and free agency notice | 40 | 34 | 26 | 28 |
| Bank balance or ledger after suspension | 6 | 11 | 12 | 12 |
| Ad blocking marker on restart overlay | 4 | 4 | 4 | 4 |
| Trade, release or investment request controls | 0 | 148 | 0 | 204 |
| Rest plan or batting approach | 0 | 40 | 203 | 0 |
| Franchise contact selector | 0 | 27 | 0 | 0 |
| Training effect wording | 0 | 9 | 1 | 0 |
| Total | 367 | 469 | 466 | 413 |

Keep the complete historical comparisons. Verify the current one-year signing branches and check all changes within each screen before considering a new reference. A matching action sequence can still hide a changed screen or a bad write.
