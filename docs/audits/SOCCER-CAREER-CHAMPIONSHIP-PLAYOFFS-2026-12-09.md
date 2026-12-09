# Soccer Career Championship promotion play-offs

December 9, 2026

## 2026/27 rules and the career save

Two Championship clubs go up directly after 46 matches. Fifth hosts eighth and sixth hosts seventh in single-match eliminators. Third plays the lower-ranked survivor, fourth plays the other, and both higher seeds host the second leg. The semi-finals are decided on aggregate without away goals. A deciding match goes to 30 minutes of extra time and then penalties if still tied. The final is at Wembley. [EFL vote](https://www.efl.com/news/2026/march/05/efl-statement--sky-bet-championship-play-off-format/) · [2026/27 EFL rules 2.2 through 2.6](https://images.gc.eflservices.co.uk/659e3bb0-7b8d-11f1-b366-6527b2d4899f.pdf) · [EFL aggregate guidance](https://www.efl.com/competitions/sky-bet-play-offs/about-the-play-offs/) · [Sky Sports format explanation](https://www.skysports.com/football/news/13571710/championship-play-offs-change-explained-how-revamped-2026-27-format-from-top-six-to-top-eight-will-worky) · [IFAB Law 10](https://www.theifab.com/laws/latest/determining-the-outcome-of-a-match/)

New modern Soccer Career saves pin `championship-promotion-2026-27-v1`. The English league world retains the two automatic qualifiers, six play-off seeds and seven fixtures with regulation, extra time and shootout scores where applicable. Championship season review shows how the user's club finished in the play-offs. Its Season Centre replay keeps all eight original league places, even when eighth wins the final. Premier League season review shows the three clubs joining the division, including after a played 38-match season. The bracket result controls next season's memberships and therefore the division the player or their loan club enters. Skipped seasons use the same format. Older saves keep their existing rules.

The bracket shares Club Manager's draw and aggregate result code. A fixed match stream draws independent of the rest of the career. League rank supplies a small strength prior and a team behind before the second leg has a higher scoring estimate. First legs and neutral finals have lower expected scoring. Goal and shootout probabilities are game estimates. Fast Season simulates the play-offs after the regular season. The Championship still needs its own playable season, matchday squads and player match book, including injury exposure and league-wide leaders. Later years reuse this pinned edition as a career rule. The saved results are simulated outcomes.

## Historical calibration

Fifty-five play-off fixtures from 2015/16 through 2025/26 were matched across RSSSF and Soccerway. Soccerway supplies the 90-minute split. RSSSF verifies match scores, extra-time flags and shootout counts. Football-Data's regular-season results independently verify top-eight places, accounting for Sheffield United's 2024/25 two-point deduction. Southampton beat Middlesbrough on the pitch in 2025/26 and was later removed. This audit counts the played scores and on-pitch winner for strength comparisons and records the administrative advancement separately. [Fixture-by-fixture evidence](championship-playoffs-2015-2026.csv) · [Historical match data](https://football-data.co.uk/data.php) · [EFL deduction](https://www.efl.com/news/2024/april/11/efl-statement--sheffield-united-football-club/) · [EFL judgments](https://www.efl.com/governance/judgments-and-decisions/) · [EFL 2025/26 final](https://www.efl.com/news/2026/may/23/sky-bet-championship--post-match-stat-pack/)

| Measure | Observed | 1,000 seasons | 100 independent seasons |
| --- | ---: | ---: | ---: |
| Eliminator regulation goals per match | First edition pending | 2.301 | 2.275 |
| Semi-final first leg regulation goals | 1.455 | 1.580 | 1.575 |
| Semi-final return leg regulation goals | 2.364 | 2.378 | 2.255 |
| Final regulation goals | 1.364 | 1.400 | 1.440 |
| Semi-final return leg extra time | 5 of 22 (22.7%) | 22.2% | 25.0% |
| Final extra time | 3 of 11 (27.3%) | 40.1% | 38.0% |
| Final shootout | 2 of 11 (18.2%) | 26.2% | 27.0% |
| Higher seed wins semi-final on pitch | 16 of 22 (72.7%) | 60.5% | 66.0% |

The 11 observed finals give a 9.7% to 56.6% Wilson interval for extra time. The simulation goes to extra time more often than the observed point estimate. The six-team format has yet to finish its first real edition. Third through eighth earned 328, 304, 132, 129, 63 and 44 simulated promotions. The main sample paired 7,000 play-off fixtures with 552,000 reconstructed regular-season matches, with the eight qualification places in agreement on every reopen. A separate 100-season sample reopened all 100 tables. Forcing top-three promotion failed the movement check. Forcing a common league scoring rate failed the first-leg gate with 2.65 goals per match. [Reproducible season comparison](../../scripts/simCareerChampionshipPromotion.mjs)

## Opening field and player check

All 24 current game clubs match the EFL's September registration and ESPN's 2026/27 field. Four shorter game labels resolve to Queens Park Rangers, West Bromwich Albion, West Ham United and Wolverhampton Wanderers. The game also matches all 24 clubs in each of the three preceding Championship seasons. [EFL registration](https://www.efl.com/news/2026/september/08/efl-squad-list--season-2026-27/) · [ESPN 2026/27 standings](https://site.api.espn.com/apis/v2/sports/soccer/eng.2/standings?season=2026) · [Sky opening fixtures](https://www.skysports.com/football/news/13552248/championship-2026-27-season-fixtures-dates-schedule-and-how-to-watch)

We checked 21 of 24 senior Wolverhampton Wanderers registrations against two full birth-date records. Three birth-date conflicts were held out. The audit identifies the six existing Club Manager baked ages that differ from both reference dates and the verified names missing in that older roster. [Individual Wolves spot checks](WOLVES-CHAMPIONSHIP-PLAYER-CHECK-2026-12-09.md)

Across 1,656 real regular-season matches, the league averaged 2.579 goals and 26.03% draws. The three seasons had earned-point spreads of 70, 56 and 77. The Championship Season Centre replay averaged 2.627 goals, 22.77% draws and a 76.11-point spread without table deductions. More draws and a smaller typical points spread remain targets for a playable regular season. [2023/24 results](https://www.football-data.co.uk/mmz4281/2324/E1.csv) · [2024/25 results](https://www.football-data.co.uk/mmz4281/2425/E1.csv) · [2025/26 results](https://www.football-data.co.uk/mmz4281/2526/E1.csv) · [2025/26 sanction-adjusted standings](https://site.api.espn.com/apis/v2/sports/soccer/eng.2/standings?season=2025)

The three leading scorers were Sammie Szmodics with 27, Joël Piroe with 19 and Žan Vipotnik with 23. The current fast-season player archive has no complete lower-division injury exposure or goal leader receipts to compare. [Szmodics award](https://www.efl.com/news/2024/may/10/sammie-szmodics-wins-the--sky-bet-championship-golden-boot-award/) · [Piroe report](https://www.leedsunited.com/en/news/five-leeds-stars-named-in-pfa-championship-team-of-the-year) · [Vipotnik award](https://www.swanseacity.com/news/zan-vipotnik-scoops-awards-hat-trick-swansea-city-player-awards-evening)

## Save replay

Nine legacy Premier League careers matched their original save bytes at 391 checkpoints across 3,420 matches. The paired run starts from the same academy and offer saves, plays the same prompts and fixtures, settles each season and reopens the archived match results with the new engine.

A production browser completed the summary, reload, Championship replay and played Premier League replay at 320, 390, 768 and 1366 pixels. The played Premier League save completed all 38 games before recording the promoted clubs. A fresh career exposed the example in Help before starting, and an older career retained its original review after reload.
