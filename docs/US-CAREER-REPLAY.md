# US career replay investigation

The [original recording](../scripts/data/usBoardFixture.json) is unchanged. Its SHA-256 is `edd7319e8a070e45d31a0c97eb990d605226050be25fdc15f8b43ecb84d50b15`. Its header identifies source revision `6d109b351feb41032e56807e681ceb81af5e70ce`. The fixture inside that revision predates the recording.

Run `node scripts/simUsBoardParity.mjs` with the full Git history. The [loader](../scripts/lib/usBoardHistoricalReplay.mjs) checks the source tree and both recording hashes. It runs the historical walker on the original code and all 5,518 observations. A separate run checks the current game against [5,533 observations](../scripts/data/usBoardReviewed.json) recorded on feedback revision `4e174104597b12c69b545cc23c404687cccff89e` after the investigation below. Both use the exact same 76 old saves. The second file cannot supply replacement inputs. Each run requires all four sports and zero differences. Both retain the earlier coaching panel projection.

Directly comparing the two generations still produces the changes described here. These observations apply only to the feedback branch. The career engine branch has a different market and no equivalent champion record.

## NFL farewell timing in the NHL label check

The [prospect run on 119fb815a](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/53204733229/job/164759687310) passed both full comparisons. The control that shortens an NHL label then reported an extra NFL failure. At step 38 of the NFL `noCoachKey` save, Ryder Blaze announces his last season. The 2033 farewell banner was already visible. Both recordings show the first paint of the hub with the last season line while the banner is loading. No saved field changed between the observed and expected frames. This is separate from the four first-season differences below.

| Recording | Observations | Step 38 save hash | Step 38 markup hash |
| --- | ---: | --- | --- |
| Historical | 5,518 | `bfd1ab884a08` | `838455f90b50` |
| Reviewed | 5,533 | `a324bfe51d70` | `d67927ea5f4c` |

Each recording contains a single announcement with this timing. The season result at step 39 already includes its own farewell note. The [timing check](../src/test/usBoardFarewell.ts) holds the actual module until the walker records the first screen. It then releases the module, checks the rendered year and requires identical saved bytes and random draw counts before the next action. The [warm import test](../src/test/usBoardFarewell.test.tsx) makes the module finish loading before the first snapshot. The banner must still appear only after that snapshot.

The [historical loader](../scripts/lib/usBoardHistoricalReplay.mjs) checks the original source tree and the archived walker hash. It adds only the timing import and the check after capture in the temporary copy. The [regression test](../scripts/qa/ciRegressionChecks.test.mjs) removes both lines and compares the recovered walker with the Git version byte for byte. There is no change to the recordings, saved inputs, game source, recorded screen text or assertion deadlines. The NHL control must still fail only NHL.

The new test passed with all 103 existing board retirement tests. Four temporary copies each failed at the intended assertion. Removing the wait exposed the banner before capture. Removing the banner failed the year check. Writing a different save and drawing an extra random number each failed the corresponding equality check. Both normal replays passed on 1 January with the existing recordings and all four sports in each run.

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

## The one-year rule and the isolated control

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

## Checks within screens and after signing

I compared the complete markup as sequences of tags and text, with no filtering of common tokens. The 1,715 screens above contained 3,798 changed sections, counting adjacent edits together. NFL had 988, NBA 1,008, MLB 1,003 and NHL 799. Here is what also changed beyond the first edit.

- The creator wraps its controls and card labels. Retirement buttons now declare their type. Restart and confirmation overlays signal when to keep ads out of the way.
- Each News screen has three tab selection attributes and a close control. The empty feed adds a status role and a place for actions. Dismissal is available when there are headlines. On NFL step 321 the old panel reopened on Rival, showing Dominic Amaro. The new panel opened on Paper. SocialGram at 322 and Paper at 323 still showed the chosen tab. Injury explanations added a line, shifted the animation delay for subsequent lines and sometimes raised the tile count. At the six-line cap the oldest line dropped off. The stored headlines stayed the same.
- Named champions, expiry notices, requests, rest plans, batting choices, franchise selection and training wording also appear lower down those screens. Training distinguishes the maximum effect from an automatic offseason gain.
- The suspended starts change the amounts in Bank, its interest, transfers, confirmation messages and available deposits. In MLB seed 9912 the vault held $5.30M instead of $9.25M. Two investments requiring $9M became disabled and showed their thresholds at step 37. All the changed money and disabled controls traced to those suspended starts.

I checked every step carrying a one-year signing in the current walk. Each matched the saved year, team and salary, with one year left and no active extension. Where the walk continued, the next season used the offer's salary and club exactly once, advanced the year and cleared the marker. The final three short walks ended with the offer still signed.

| Sport and seed | Signing step | Team and year | Salary | Season played at step | Draws before and after |
| --- | ---: | --- | ---: | ---: | --- |
| NFL 9001 | 115 | MIN 2036 | $23.4M | 116 | 462 to 484 |
| NFL 9001 | 125 | MIN 2037 | $17.4M | 126 | 527 to 560 |
| NFL 9001 | 173 | MIN 2041 | $1.8M | 176 | 711 to 747 |
| NFL 9001 | 183 | BAL 2042 | $0.4M | 184 | 782 to 803 |
| NFL 10112 | 47 | NE 2034 | $21.1M | 51 | 155 to 194 |
| NBA 9002 | 206 | MIL 2041 | $18.3M | 207 | 834 to 875 |
| MLB 10821 | 12 | SDP 2037 | $18.5M | 16 | 3 to 29 |
| NBA 10820 | 59 | CLE 2038 | $36.7M | End | 302 |
| MLB 9912 | 54 | KCR 2037 | $17.5M | End | 188 |
| MLB 10821 | 41 | COL 2040 | $8.4M | End | 199 |

The [mount and reload tests](../src/test/usCareerMarketSecondTab.test.tsx) exercise all four sports, including NHL where this seed produced no one-year signing. They check the exact saved quote, the first played year after reopening, and eligibility if any identifying term changes or a legacy save lacks the marker.

The extra seasons played instead of negotiating change the later random stream. In the NFL long walk extension visits went from 11 to 6 and free agency from 13 to 14. In NBA they went from 9 to 7 and 10 to 12 respectively. Both long walks still played 24 seasons. The NBA walker answered each retirement prompt once, and the NFL walker twice. The new NFL coaching path lasted 20 seasons instead of 11 and the NBA one 16 instead of five. MLB and NHL kept all coverage counts. The current capture has 5,533 observations and the same 76 fixed saves, including all three wheel results. The independent historical check still requires all 5,518 original observations.

## Independent engine branch check

At `f03ad22e1f77bc268da0ccc653a00c5fbbe38dd0` the separate soccer engine branch followed all 5,518 historical steps with the same phases and game draw counts. It retained the playoff additions at NFL 10 and NBA 20 and had identical saves at MLB 10 and NHL 12. The first changed saves in those two sports were pending rivalry results at 53 and 18. That branch has no champion field. Its recording cannot be used on the feedback branch.
