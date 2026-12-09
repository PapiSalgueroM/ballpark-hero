# Soccer Career Premier League match clock

December 9, 2026. The `played-premier-league-scoring-2026-v2` ruleset pins a match clock when a new modern career begins. The clock draws goals in six 15-minute intervals. It starts with the clubs' pre-match strength and venue, then checks the score at the start of each second-half interval. The model raises the scoring rate for a team chasing a one-goal deficit and lowers it for the leader.

The full-time score and goal minutes come from that draw. Half-time in a settled team sheet counts its credited events through minute 45. Outside matches for the user's club, the match book reconstructs the clock from the same saved fixture inputs. The player's later goal or defensive intervention can still change the final score and its goal record. [Scoring intensity, time and score state](https://doi.org/10.1111/1467-9884.00152)

## Observed league comparison

The three completed seasons contain 380 home-and-away fixtures each. Two data exports agree on the date, clubs, half time and full time for all 1,140 fixtures. Points below are earned on the pitch. The higher-scoring 2023/24 season is a separate stress comparison. [Independent match export](https://github.com/ethankaufman/PL-History-Dashboard/tree/721d866cee82b6ee4eb6b24eccbfc07f26e61d63/data) · [Official 2023/24 summary](https://www.premierleague.com/en/news/4029394) · [Official 2024/25 annual report](https://resources.premierleague.pulselive.com/premierleague/document/2025/11/17/40ca290f-0ea5-42ff-a9a8-a130ba584940/2024-25-Premier-League-Annual-Report.pdf#page=15) · [Official 2025/26 summary](https://www.premierleague.com/en/news/4668605/everything-thats-been-decided-in-202526-league/)

| Per 380 fixtures | 2023/24 | 2024/25 | 2025/26 |
| --- | ---: | ---: | ---: |
| Goals per match | 3.279 | 2.934 | 2.750 |
| Scoring draws | 71 | 77 | 77 |
| Scoreless draws | 11 | 16 | 27 |
| 1-1 | 38 | 45 | 47 |
| 2-2 | 27 | 31 | 26 |
| 1-2 | 24 | 29 | 27 |
| 2-1 | 31 | 33 | 37 |
| Home wins | 175 | 155 | 162 |
| Away wins | 123 | 132 | 114 |
| Five or more goals | 86 | 59 | 49 |
| Second-half goal share | 58.51% | 53.54% | 56.75% |
| First to last points | 75 | 72 | 65 |
| Points standard deviation | 19.72 | 18.11 | 15.43 |
| Golden Boot | 27 | 29 | 27 |

The latest two seasons pooled produced 47.53% of home goals and 41.89% of away goals before half-time. Those shares provide starting weights. The score adjustments were calibrated against aggregate and individual score cells across the real results. [2023/24 data](https://www.football-data.co.uk/mmz4281/2324/E0.csv) · [2024/25 data](https://www.football-data.co.uk/mmz4281/2425/E0.csv) · [2025/26 data](https://www.football-data.co.uk/mmz4281/2526/E0.csv) · [Official Golden Boot list](https://www.premierleague.com/en/news/1206108/premier-league-golden-boot-award-winners-and-top-scorers)

## Opening player spot-check

All 31 Chelsea records in the opening roster were checked against its September 3 registration and independently corroborated dates of birth. The league classified 20 as senior and 11 as U21. The runtime squad reader reproduced each August 1 age. Emiliano Martínez was 33 on that date and 34 by registration. Jamie Gittens was 21 and then 22. The match book used the same identity, position and modeled rating as the opening squad. The squad calls those ratings game estimates. [Official league list](https://www.premierleague.com/en/news/4706139) · [Independent club-season roster](https://www.fworks.jp/eurofoot/eng/2026-2027/team/chelsea.html) · [Individual records and sources](CHELSEA-SOCCER-CAREER-OPENING-2026-12-09.md)

The full date supports age 28 for Pep Chavarría on both dates. A signing article listed 29. CONMEBOL and La Liga corroborate Valentín Barco's July 23 birth date. Chelsea's profile metadata gives July 27. Denner and Reggie Watson were separately checked against their federation or competition profiles. [Chavarría profile](https://www.chelseafc.com/en/teams/profile/pep-chavarria) · [Barco technical report](https://cdn.conmebol.com/wp-content/uploads/2023/11/GET-Mundial-SUB-20-Argentina-2.023-INGLES-Digital.pdf#page=21) · [Barco La Liga profile](https://www.laliga.com/en-GB/player/valentin-barco) · [Denner federation profile](https://www.cbf.com.br/futebol-brasileiro/atletas/undefined/corinthians-x-santos-fc/831077/710161) · [Watson UEFA profile](https://www.uefa.com/under17/teams/players/250212743--reggie-watson/)

## Reproducible checks

Run `node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=1000 --opening=20` for the primary sample and `node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=100 --offset=1000 --opening=0` for the independent sample. The comparison uses identical fixture fields, career profiles and seed inputs. It runs the actual versioned scoring and book in both arms. The harness checks every settled result against attribution and each half-time against the timeline. It also checks lineup sizes, eligibility, injured-player absences, scorer minutes, season totals and injuries carried into a second season. [League book harness](../../scripts/auditSoccerCareerLeagueBook.mjs)

| 1,000 generated 380-match seasons | v1 | v2 |
| --- | ---: | ---: |
| Scoring draws | 58.86 | 73.98 |
| Scoreless draws | 22.23 | 22.24 |
| 1-1 | 38.10 | 45.59 |
| 2-2 | 16.92 | 22.65 |
| 1-2 | 25.67 | 29.14 |
| 2-1 | 28.89 | 32.08 |
| Home wins | 170.38 | 156.13 |
| Away wins | 128.54 | 127.66 |
| Goals per match | 2.833 | 2.814 |
| Five or more goals | 15.79% | 15.24% |
| Second-half goals | 49.98% | 54.67% |
| Goals from 76 through 90 | 16.61% | 19.23% |
| First to last points | 63.35 | 63.13 |
| Points standard deviation | 19.11 | 19.11 |

Weighted error across exact scores fell 33.14% over the two most recent real seasons and 6.80% against the higher-scoring 2023/24 season. The 20 simulations of the published 2026/27 club field averaged 73.95 scoring draws, up from 61.35, and produced 2.853 goals per match. Their dates are modeled. The primary generated sample reconciled 380,000 fixtures and 760,000 starting XIs. It produced a median Golden Boot of 26 and 24.90 injuries per 1,000 NPC match player-hours. Clubs used 27.28 players and had 23.59 unique starters on average.

The new clock still produces fewer 2-2 results than the real seasons and more 3-3 draws than the last two. The modeled first-to-last gap is about two points below the lowest of the three completed seasons. A distinct 2026 opening sample uses partial named coverage, so it cannot support a full-roster Golden Boot comparison.

The independent 100-season sample produced 73.78 scoring draws per season versus 60.08 on v1. It had 21.55 scoreless draws, 2.827 goals per match and 54.62% of goals after half-time. Weighted full score loss improved on all three real seasons, with a combined 29.52% reduction on the latest two. Its median Golden Boot was 26, and it recorded 24.79 injuries per 1,000 simulated NPC match player-hours. The English professional football study reports 24.9 from match exposure across four divisions. [Injury reference](https://doi.org/10.1111/sms.70378)

Deliberately changing a match book's half-time score by one triggered the timeline check. Deliberately feeding the v1 score distribution to the v2 comparison triggered the improvement check. The production browser build passed at 320, 390, 768 and 1366 pixels. The fixtures cover a 1-1 after a scoreless half, a 0-0, a player's own result and an upcoming match. They also cover a reload, a completed archive and an older book. Nine older archives matched the previous engine at 391 save checkpoints across 3,420 fixtures.

In independent replays, scoring at 82 minutes and making a defensive stop at 62 minutes each changed the corresponding fixture and gained two league points. Both half-time scores survived serialization and reload. A September injury carried across months and ended on the recorded November return date. Seven other active absences projected into the following opening match.
