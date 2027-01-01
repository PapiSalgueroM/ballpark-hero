# La Liga personal discipline

This check covers one Soccer Career player's league record in the [Spanish card model](../src/lib/soccerCareerSpanishDiscipline.ts). The dated samples use 2024/25 and 2025/26. Later simulations reuse the 2025/26 rates. There is no measured full-season 2026/27 sample here.

## Which games count

The RFEF league regulations agree across [2024/25, clause 13](https://rfef.es/sites/default/files/2025-05/1._Primera_y_Segunda_Division_2024_-_2025_tras_CD_Mayo.pdf), [2025/26, article 34](https://rfef.es/sites/default/files/2025-06/1._CNL_Primera_y_Segunda_Division.pdf) and [2026/27, article 34](https://rfef.es/sites/default/files/2026-06/1._CNL_Primera_y_Segunda_Division.pdf). The [previous code](https://rfef.es/sites/default/files/2024-04/Co%CC%81digo%20Disciplinario%20edicio%CC%81n%20julio%202022.pdf) and [current code](https://rfef.es/sites/default/files/2026-03/1283_Codigo_Disciplinario__Futbol__CD_03.03.2026.pdf), published through [Circular 56](https://rfef.es/sites/default/files/pdf/circulares/Circular_56___anexos__1_.pdf?cb=5c0474d8), agree on these men's league cases.

- Article 119 gives a one-game ban for five cautions in different games in the same league season. The next cycle begins after service. The fifth caution still counts in the player's stats if it comes in the club's final league game, but article 119.4 exempts it from the ban.
- Under article 120 a second yellow in one game sends the player off and normally costs one further game. The existing accumulation cycle continues independently. The game records both cautions and one dismissal. Neither caution advances the cycle.
- Article 121 specifies at least one game for a direct red, at least two without a chance to challenge for the ball. The simulation models ordinary one-game dismissals. See [2025/26 matchday 37](https://rfef.es/sites/default/files/sanciones/Primera_Division_J_37.pdf?cb=8cf084cb) for accumulation decisions and [2026/27 matchday 17](https://rfef.es/sites/default/files/sanciones/Primera_Division_J17.pdf?cb=22e14655) for a one-game double-yellow ban.
- Articles 8, 9.3 and 56 require prompt service after a decision. Minor league bans follow actual fixture order in the same competition. A Copa del Rey game cannot clear them. The cup has a separate three-caution cycle and clears incomplete cycles after the quarterfinals. A pending dismissal survives the summer even if the player changes divisions. The RFEF rules treat serious sanctions, Supercopa sanctions and resumed games separately.

**A conflict in the official record.** The [28 May 2025 notice](https://rfef.es/sites/default/files/sanciones/Primera_Division__jornada_38.pdf?cb=0e9535b3) lists six players under article 119 after the last round. Five appeared in the next La Liga opener. [Hugo Duro](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-valencia-cf-real-sociedad-1) and [Yuri](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-athletic-club-sevilla-fc-1) started, [Natan](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-elche-cf-real-betis-1) was booked, [Hugo Sotelo](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-rc-celta-getafe-cf-1) and [Omar Mascarell](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-rcd-mallorca-fc-barcelona-1) came on. Those match records support applying article 119.4. This check found no general amnesty and makes no assumption about Januzaj, the sixth player.

## Reproducing the comparison

Run from the repository root. The [offline audit](../scripts/qa/soccerCareerSpanishCardBalance.mjs) bundles the current TypeScript in memory. The first command uses the recorded counts. The second also verifies the exact source files, 20 teams, all 380 distinct ordered pairs per season and all four card columns.

```sh
TZ=UTC node scripts/qa/soccerCareerSpanishCardBalance.mjs
TZ=UTC node scripts/qa/soccerCareerSpanishCardBalance.mjs --csv-dir /path/to/files
```

| Football-Data input | HY | AY | HR | AR | SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| [2425.csv](https://www.football-data.co.uk/mmz4281/2425/SP1.csv) | 820 | 883 | 39 | 39 | `c086e96d6a53f6e6c0fce4e35db0d1728c773b4362323da0161a34769e315a36` |
| [2526.csv](https://www.football-data.co.uk/mmz4281/2526/SP1.csv) | 776 | 901 | 51 | 52 | `4ca2e285f3ee0702f6bc55fcaa4f5a15cb3aef6220735a1d15398131e21d63f5` |

The audit uses 400 sets of 38 games for each season, rotating evenly across the 20 clubs. Each set has a goalkeeper, two fullbacks, two centre backs, a holding midfielder, a central midfielder, an attacking midfielder, two wingers and a striker. The five-change comparison splits LB, CM, CAM, RW and ST into a 60-minute start and 30-minute substitute appearance. It reuses the other six schedules. The captain comparisons keep the original club, planned minutes and player seed.

These are independent player careers. To estimate team cards, the audit divides each role's cards by its available appearances, then adds the rates. This estimates a filled position when the regular player is suspended. Actual replacement selection lies outside this comparison. Observed rates use both clubs in each match, giving 760 team appearances per season.

| Season | Comparison | Yellows per team | Reds per team | League games missed per player season |
| --- | --- | ---: | ---: | ---: |
| 2024/25 | Observed | 2.2408 | 0.1026 | Unknown |
| 2024/25 | Full XI | 2.2339 | 0.1050 | 1.3400 |
| 2024/25 | Five changes | 2.2355 | 0.0968 | 0.8027 |
| 2024/25 | Calm | 1.7875 | 0.0817 | 0.9991 |
| 2024/25 | Rally | 2.4562 | 0.1051 | 1.4777 |
| 2025/26 | Observed | 2.2066 | 0.1355 | Unknown |
| 2025/26 | Full XI | 2.2088 | 0.1367 | 1.4120 |
| 2025/26 | Five changes | 2.2115 | 0.1272 | 0.8438 |
| 2025/26 | Calm | 1.7686 | 0.1086 | 1.0666 |
| 2025/26 | Rally | 2.4311 | 0.1373 | 1.5461 |

The full XI served 5,896 bans in 2024/25 and 6,213 in 2025/26 across 4,400 players per season. Of these, 4,414 and 4,269 came from accumulation. The final-game exception applied 160 and 156 times. The model flagged 49 and 47 final-game dismissals for next season. The five-change scenario has 6,400 players sharing the same positions, so its per-player figures cover shorter shifts.

The audit checks 50,400 player schedules and 1,915,200 fixture slots. It rebuilds cycles and bans from individual events, checks the on-pitch minutes and rejects cards or appearances during suspensions. Six selected seasons also ran through the [live league](../src/lib/soccerCareerPlayedLeague.ts). Across 228 full fixtures, 348 decision reloads kept the same visible state. Eight stops concealed a later dismissal and its shortened appearance. Fourteen suspended fixtures offered no decision.

## Limits of the evidence

- The two SP1 files calibrate and check the same team totals. They cannot validate individual player frequencies, the incident minute, the straight-red split, served bans or the treatment of second cautions in the source. The relative regression limits are 3% for yellows and 12% for the rarer reds, rising to 18% for reds with substitutions. The limits flag large regressions and have no statistical confidence level.
- For a 90-minute appearance the model assigns 60% of dismissals to straight reds and 40% to second yellows. The full XI returned 40.30% and 40.38% second yellows. Shorter shifts reduce the opportunity for two bookings. With five changes the shares fell to 33.52% and 35.24%, and team reds ran about 6% below the observed rates.
- Position weights and [captain effects](../src/lib/soccerCareerProgramme.ts) are design assumptions. The captain rows apply that choice to each role independently to measure its effect at fixed exposure. Effects on teammates and selection remain outside the sample.
- The sample excludes tribunal appeals, deliberate fifth cautions, longer bans for serious incidents and separate cup discipline. It checks the next-season flag. Transfers, foreign registration and other summer transitions require separate checks.
