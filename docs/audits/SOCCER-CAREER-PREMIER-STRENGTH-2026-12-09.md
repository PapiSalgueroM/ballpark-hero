# Soccer Career Premier League club strength

December 9, 2026

## What the game uses

The `played-premier-club-strength-2026-v1` edition gives each Premier League club an attack estimate and a defensive estimate. Matchday compares both with the league average for your club and its next opponent. The engine combines one club's attack with the other's defensive record at kickoff. It uses those rates throughout the existing six-interval match clock and in a neutral play-off if a league place requires one. The match book keeps the team sheet, goal credit and injury handling on the same fixtures.

The league makes one estimate for each club at the start of each season. The values and their sources travel with the save and the finished match archive. The existing venue effects, score-state response and fixture random stream carry over. Older careers retain their original estimates and scores. The match preview explains that these are game estimates. The inspiration is a useful opponent report with a visible decision context. [Football Manager opposition analysis and preparation](https://www.footballmanager.com/the-dugout/mastering-end-season-run-fm26) · [Technical reference for modeling team attack and defence](https://academic.oup.com/jrsssd/article/51/2/157/7120674)

## Data and calibration

The opening estimate uses completed 2024/25 and 2025/26 Premier League seasons. All 40 club rows match the historical results, ESPN and RSSSF, including wins, draws, losses and goals for and against. These seasons include no Premier League points deductions. The game reads goals, normalizes each season to its competition average and gives the latest campaign twice the weight. Real outcomes and model estimates remain distinct. [40 checked table rows and source hashes](premier-league-tables-2024-2026.json)

The pooled promoted-team estimate uses 30 completed top-flight seasons by promoted clubs from 2016/17 through 2025/26, with six modest baseline equivalents for shrinkage. Coventry, Ipswich and Hull are separately verified as the 2026/27 entrants. Clubs that win promotion in a save use the pool as they enter the Premier League. The same fixture engine handles clubs without a verified source row with a labeled league baseline. [Historical results](https://football-data.co.uk/data.php) · [Official 2026/27 Premier League fixtures](https://www.premierleague.com/en/news/4675097/all-380-fixtures-for-season-202627-premier-league-season) · [2025/26 promotion results](https://www.efl.com/news/2026/may/23/sky-bet-championship--post-match-stat-pack/)

The development comparison used 2018/19 through 2021/22. Four later seasons were held out, totaling 1,520 real fixtures. A table was eligible as a preseason input only after completing its season. Separating attack and goals allowed and adding bounded preseason form reduced W/D/L log loss from 1.0146 under the rolling tier comparison to 1.0046. Exact score log loss fell from 3.0413 to 3.0143. The four historical fields averaged a 69-point spread between first and last. The new profiles produced 66.89 points on those fields compared with 62.30 in the retrospective released-tier comparison. Actual 2026/27 results did not enter the source.

The pre-release field comparison used three independent groups totaling 4,400 paired 2026/27 seasons. The new opening field had a 1.02 to 1.21-point smaller spread than the released one. Scoring draws rose to about 78 per season and the share of matches with five or more goals rose about 0.6 percentage points. Separate 20-season tests examined whether uneven fields stay uneven. Replacing the structural inputs with the prior simulated season compressed different starting fields toward the same points spread. The shipped rules keep the structural estimate fixed and draw fresh bounded form each season.

## Long saves and promotion

The native match clock ran 150 twenty-season careers on each of three fixed fields. The average first-to-last points gap moved from 61.64 to 62.91 on the published field, from 56.81 to 58.00 on a compressed field and from 66.33 to 67.53 on a polarized field. The late contrast between the two stress fields was 9.53 points. An independent run repeated it at 9.49. Replacing the structural inputs with each prior simulated season erased the gap and failed the expected control. [Native 20-year audit](../../scripts/auditSoccerCareerStrengthHistory.mjs)

A real academy-to-professional entry, seeded after a Championship eighth-place club won the play-offs, opened the next Premier League season with all three actual entrants on the promoted baseline. The archived match book matched its saved estimate and rejected a mismatched receipt. Nine older careers matched original save bytes at 391 checkpoints across 3,420 fixtures. Twenty completed seasons reopened with their estimates and full match books from 323,736 UTF-8 bytes.

## Production match book qualification

The production run paired each season with the released tier model using identical clubs, fixtures, random keys, rosters and pre-match player choices. It passed 1,000 generated seasons, 100 published 2026/27 openings and an independent 100-season generated sample. [Production qualification harness](../../scripts/auditSoccerCareerLeagueBook.mjs)

| Measure | 1,000 generated, prior to new | 100 published, prior to new | 100 independent, prior to new |
| --- | ---: | ---: | ---: |
| Goals per match | 2.814 to 2.828 | 2.826 to 2.829 | 2.827 to 2.850 |
| Scoring draws per season | 73.98 to 78.62 | 74.36 to 77.71 | 73.78 to 79.12 |
| First-to-last points gap | 63.13 to 62.01 | 63.25 to 63.61 | 62.80 to 61.72 |
| Five or more goals | 15.24% to 15.82% | 15.27% to 15.66% | 15.39% to 16.18% |
| Match injuries per 1,000 NPC player-hours | 24.95 to 24.95 | 24.89 to 24.89 | 24.83 to 24.83 |
| New median Golden Boot | 25 | 23 | 25 |

The generated arm used 26.63 players and 23.27 starters per club. Regular-season draws are nearer the 77 scoring draws observed in each recent edition. Simulated first-to-last points gaps remain below the 65 and 72 in 2025/26 and 2024/25. The median Golden Boot remains below the observed 27 and 29 goals. The negative control ignored the estimates in the score generator, made zero score changes and failed the paired outcome gate. [2024/25 results](https://www.football-data.co.uk/mmz4281/2425/E0.csv) · [2025/26 results](https://www.football-data.co.uk/mmz4281/2526/E0.csv) · [Injury benchmark](https://doi.org/10.1111/sms.70378)

Production browser checks passed at 320, 390, 768 and 1366 pixels, covering the published promoted estimate, an ordinary future Matchday with an opponent, a played round, reload, completed archive and legacy save. The matchday control still advanced a real fixture and the next opponent estimate refreshed from the same saved season.

## Opening roster verification

All 29 Nottingham Forest entries match the September 3 league register and two independent exact birth-date sources, including 24 senior players and five U21 players. Opening ages use August 1. September registration and the permanent team identity remain separate for Morato, who went on loan to West Ham on September 1. [Individual Forest records and source hashes](NOTTINGHAM-FOREST-SOCCER-CAREER-OPENING-2026-12-09.md)
