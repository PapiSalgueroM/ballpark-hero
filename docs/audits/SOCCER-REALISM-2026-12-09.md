# Premier League season realism baseline

December 9, 2026. Scope is Club Manager's modern 20-club Premier League through its normal headless season-advance path. Other league editions and Soccer Career need analogous checks in their own modes. Use the [blueprint](../BLUEPRINT.md) to resume.

## Matched comparison

We aggregated the full-time scores from 380 completed matches with unique ordered club pairs in each edition. Every club has 38 matches. Points standard deviation uses the full population of 20 clubs. The real scoring leaders come from dated competition award and leaderboard records. These two seasons are comparable competition shapes for a 2026-27 simulation, with different promoted teams and opening players. The target is the range of season distributions and their behavior under matched decisions. [2024-25 results CSV](https://www.football-data.co.uk/mmz4281/2425/E0.csv) · [2025-26 results CSV](https://www.football-data.co.uk/mmz4281/2526/E0.csv) · [2024-25 official table](https://www.premierleague.com/en/tables/premier-league/2024-25) · [2025-26 official table](https://www.premierleague.com/en/tables/premier-league/2025-26)

| Metric | 2024-25 comparison | 2025-26 comparison |
| --- | ---: | ---: |
| Matches | 380 | 380 |
| League goals | 1,115 | 1,045 |
| Goals per match | 2.934 | 2.750 |
| Draws | 93 (24.47%) | 104 (27.37%) |
| Home wins | 155 (40.79%) | 162 (42.63%) |
| Scoreless draws | 16 (4.21%) | 27 (7.11%) |
| Matches with five or more goals | 59 (15.53%) | 49 (12.89%) |
| Points standard deviation | 18.106 | 15.426 |
| Champion / bottom points | 84 / 12 | 85 / 20 |
| Champion-to-bottom points gap | 72 | 65 |
| Scoring leader | 29 (Salah) | 27 (Haaland) |
| Other scoring leaders | 23, 22, 20, 20 | 22, 17, 16, 15 (tie) |
| Assist leader | 18 (Salah) | 21 (Fernandes) |
| Clean sheet leader | 13 (Raya and Sels) | 19 (Raya) |

[2024-25 Golden Boot](https://www.premierleague.com/en/news/4314803) · [2025-26 Golden Boot](https://www.premierleague.com/en/news/4591856) · [2024-25 scoring positions](https://www.theguardian.com/football/2025/jan/14/premier-league-top-scorers-2024-25-who-is-leading-race-for-golden-boot) · [2025-26 scoring positions](https://www.fotmob.com/en-GB/leagues/47/stats/season/27110/players/goals/premier-league) · [2025-26 assist award](https://www.premierleague.com/en/news/4591818/fernandes-wins-202526-premier-league-golden-playmaker-award-with-record) · [2024-25 clean sheet leaders](https://www.premierleague.com/en/news/4316253/selsraya-claims-golden-glove-awards) · [2025-26 clean sheet leaders](https://www.premierleague.com/en/news/4604681/202526-premier-league-golden-glove-which-goalkeeper-has-kept-the-most-clean-sheets)

## Injury measurement

The English FA surveillance study followed 416 team-seasons from the Premier League and three EFL divisions through 2024-25. Its pooled match rate was 24.9 time-loss injuries per 1,000 match player-hours, with 24.0 to 25.8 as the study's 95 percent confidence interval. Training had 3.6 injuries per 1,000 training player-hours. The independent UEFA elite-club study reported 21.1 per 1,000 match hours and 3.5 per 1,000 training hours for 2022-23. These are relevant comparison groups with different populations and exposure. [English FA surveillance](https://doi.org/10.1111/sms.70378) · [UEFA elite-club surveillance](https://bmjopensem.bmj.com/content/11/3/e002772)

Count fresh time-loss events for the managed club in completed Premier League matches. Read availability or duration from the recorded event, separate training and pre-existing injuries, and use on-pitch exposure when available. A nominal 90-minute club match of 11 players is 16.5 player-hours. Mark estimated exposure and limits on the observation sample. The engine has named match injury events for the managed club. A full comparison of injuries incurred by background clubs and in training needs event and exposure coverage for those contexts.

## Advance gates

Run `node scripts/auditSoccerSeasonRealism.mjs` for the full, strict 1,000-season comparison. `--smoke --seasons=4` checks structure and reports a smaller sample. `--legacy` selects the earlier scoring formula on the same roster snapshot.

The 1,000-season record reports completed seasons, seed range, managed-club sampling, all league matches, point distribution, scoring leader distribution and injury numerator and denominator. Review the mean and tails together. A failed target identifies a calibration task before a new gameplay feature. Repeat with an independent seed range after tuning. Causal tests compare a legitimate management choice with its neutral policy and an effective negative control.

Initial screening windows allow roster differences from the two observed seasons. Use goals, draws and points distributions to find the issue when a mean fails. Compare the injuries against the studies within their observation scope. Record gaps in the real comparison and simulated data collection.

## Completed baseline

The December 9 proof ran **1,000 seasons** on the main gameplay source captured at `43c9a14c6`, with 380,000 league results and 38,000 managed league match injury reports. Seed base 1729, global season indexes 0 to 999 and equal starts across the 20 clubs. All ten shards passed structural checks. The comparison detected three calibration gaps. The 983 confirmed Golden Boots met the evidence coverage gate. The measured injuries are **8,955** over 627,000 nominal managed match player-hours. The actual study comparison is pooled across English divisions with older Premier League participation, so investigate availability duration before drawing a league-specific conclusion. [Reproducible source and results](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48271413738/job/148191453143)

| Metric | Baseline | Screening window | Result |
| --- | ---: | ---: | --- |
| Goals per match | 2.6183 | 2.60 to 3.10 | Within range, below both real seasons |
| Draw share | 24.87% | 20 to 31% | Within range |
| Scoreless match share | 7.30% | 3 to 9% | Within range |
| Five-plus goal share | 12.49% | 10 to 19% | Within range |
| Average point standard deviation | 12.528 | 13.5 to 20.5 | Low |
| Average first-to-last points gap | 48.078 | 55 to 82 | Low |
| Median confirmed leading scorer | 26 | 23 to 34 | Within range |
| Managed match injuries per 1,000 nominal hours | 14.282 | 18 to 32 | Low |

Four-season local runs produced identical season metrics with one and two workers. Controls that removed a fixture, a scorer book or a managed injury ledger each failed for the removed record.

## Matched scoring calibration

The updated `premier-league-scoring-2026-v1` ruleset uses 1.36 expected goals per equal side before situation adjustments and a 0.085 effect per point of underlying club rating difference. Existing lineup, tactical, condition and difficulty adjustments keep their own weights. A new modern Premier League career stores the model. The open match stores the same edition through reload, and an older save without the edition plays by its legacy rules.

The first matched rerun completed every one of the 1,000 seasons and retained all 380,000 scores. It reached 2.835 goals per match, 22.64 percent draws, 5.86 percent scoreless games, 15.79 percent games with five or more goals, 15.983 average points standard deviation and a 60.449 first-to-last gap. The median leader had 29 goals and 976 Golden Boots were confirmed. Every scoring and table measure passed its screening window. Managed injuries were 14.246 events per 1,000 nominal hours and remain outside the target. [Matched GitHub Actions evidence](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48273133891/job/148196985991)

After preserving the original legacy formula at its original call sites, the full scoring rerun reproduced the matched figures exactly. The next 100 seed indexes were held out of calibration. They recorded 2.837 goals per match, 15.775 points standard deviation, a 59.030 point gap and a median leading scorer of 29.5 goals. The separate injury-event check still failed at 14.338 per 1,000 nominal hours in the holdout. [Exact scoring and independent seed evidence](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48273917163/job/148199737570)

## Availability follow-up

The pooled FA match rates per 1,000 player-hours are 6.14 for 1 to 7 days, 10.05 for 8 to 28, 6.54 for 29 to 89 and 1.87 for 90 or more. Training is a separate exposure and has lower rates in each band. Premier Injuries recorded 593 and 553 injuries causing at least one competitive fixture missed in the two comparison seasons. Those reports cover all club competitions and use club playing minutes. They describe overall availability burden, alongside the surveillance sample's player-hour incidence. [FA surveillance, Table 5](https://doi.org/10.1111/sms.70378) · [Premier Injuries two-season comparison](https://www.premierinjuries.com/article/2025-26-epl-season-review-analysis)

The engine can currently assign the number of injury weeks at match settlement and immediately decrement it with weekly recovery. A reported one-week injury can therefore be gone at the same whistle. The baseline counted the event. It could not verify calendar days unavailable from that event alone.

1. Trace exposure and availability through the same fixture day, the next game, an international break, a two-match week and an offseason. Record newly assigned events, positive time loss, missed fixtures and effective days as separate outcomes. With fixed seeds, a clock-only change should retain the same injury rolls and intended durations until availability changes who actually plays.
2. Give new saves a dated availability model once it has source and regression checks. Existing weeks-only saves need a proven interpretation and a stable legacy path. An event starts on the fixture date and recovery is counted once against elapsed days. A player with a legitimate short absence can return between matches.
3. Compare match incidence and duration cohorts together on the exact same populations. Preserve relevant distinctions in training, reserve and other competitions. Recheck the expected healthy availability of teams across the schedule before changing any injury probability.
4. Verify effective absence, squad coverage, practice, substitutions and proper return from injury in loaded and new saves. The screen should report when an athlete is expected back and how that differs from actual eligibility on the next match date.
