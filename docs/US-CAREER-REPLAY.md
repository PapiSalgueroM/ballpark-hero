# US career replay on the soccer engine branch

## Investigation before recording

I compared the original source at `6d109b351feb41032e56807e681ceb81af5e70ce` and this branch at `f03ad22e1f77bc268da0ccc653a00c5fbbe38dd0`. Both walkers used the original clock, seeds, saves and historical coaching panel. The original source reproduced every sport object in [the fixture](../scripts/data/usBoardFixture.json), including the markup hashes. SHA-256 of the recording is `edd7319e8a070e45d31a0c97eb990d605226050be25fdc15f8b43ecb84d50b15`.

The diagnostic copies logged the parsed local save, action, game draw count and rendered screen after each step. Matching by seed and zero-based step gave 5,518 pairs, no missing or extra steps and identical game draw counts, phases and sport coverage. Each sport has one long career and 19 identical fixed starting saves. I compared the entire saved objects and tokenized markup, including text beyond the excerpt in the old digest.

| Sport | Pairs | Long path | Reported step | Draws in each run | Difference at that step on this branch |
| --- | ---: | ---: | ---: | ---: | --- |
| NFL | 1,403 | 475 | 10 | 51 | First season now persists playoff production in `poStats` with 3 catches and 33 yards |
| NBA | 1,453 | 521 | 20 | 71 | First season now persists playoff minutes 13.4, steals 0.4 and blocks 0.2 per game in `poMpg`, `poSpg` and `poBpg` |
| MLB | 1,341 | 455 | 10 | 49 | All saved fields match. The first changed save is step 53 |
| NHL | 1,321 | 421 | 12 | 43 | All saved fields match. The first changed save is step 18 |

The [NFL](../src/lib/nflMyCareer.ts) and [NBA](../src/lib/nbaMyCareer.ts) season rows retain those extra fields through later saves. On the separate feedback branch the same four saves also gained `championTeam` with CAR, ATL, HOU and TOR respectively. The feedback engine settles the winner with a separately keyed draw when necessary. This branch has no such field. A reference shared between these revisions would hide an engine difference.

## Later saves and labels

The [board](../src/components/us-career/UsCareerBoard.tsx) keeps the selected rivalry card and its resolution in `pendingRivalryOutcome` until the user acknowledges it. The first long-path instances were NFL 48, NBA 36, MLB 53 and NHL 18. This accounts for 13, 25, 23 and 16 observations respectively, including retained values.

A suspended player earns zero for the missed year. The old progress calculation credited 45% of contract pay even in that season. The corrected calculation uses the pay for the season actually played. The difference carries into later savings, interest and ledger entries.

| Suspended start | First changed step | Contract ($M) | Old net worth ($M) | Actual net worth ($M) |
| --- | ---: | ---: | ---: | ---: |
| NFL 9910 | 33 | 13.3 | 21.3 | 15.3 |
| NBA 9911 | 28 | 32.9 | 29.4 | 14.6 |
| MLB 9912 | 26 | 17.6 | 10.7 | 2.8 |
| NHL 9913 | 28 | 5.1 | 8.6 | 6.3 |

The NBA Bank label at 35 went from $47M to $32M and at 48 from $62M to $47M. Saving a quarter at 38 put $7.78M into the vault in place of $11.48M. The MLB label at 32 went from $19M to $11M. Saving half at 33 deposited $5.30M in place of $9.25M. The only financial changes were `netWorth` in all four and `money.vault`, `money.won` and `money.log[].a` in NBA and MLB. Those fields, the playoff fields and the rivalry receipt exhaust the saved differences.

The fourth and last changed action label was NFL seed 9102 step 33. Playing 12 of 17 games applies 71% of the rating effect. A new injury explanation increased the News tile from three to four headlines. The walker selected the same control on all four changed labels.

## Presentation and enforcement

Changed markup covered 365 NFL, 351 NBA, 327 MLB and 331 NHL screens. Differences include the creator explanation and wrapping, the injury news and balances above, the rivalry result, overlay ad attributes and expandable requests and custom counteroffers. The basketball screens also show rest and franchise choices and the baseball screens show batting approach. The walker respects closed details panels. Including invisible choices had previously diverted NHL at step 50. It still exercises the visible actions.

Run `node scripts/simUsBoardParity.mjs` with full history. The original source must still reproduce the untouched original recording. The second run uses this branch's separately pinned observations and can only take the 76 starting saves from the original. Both runs check each sport, including screen and save hashes.
