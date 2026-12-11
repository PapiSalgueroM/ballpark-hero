# Played Soccer Career Championship, 2026/27

December 11, 2026

## Fixture and roster evidence

The full played Championship is available when a Soccer Career save opts in to the 2026/27 edition and its opening field matches the 24 published clubs. It uses all 552 fixtures in the published matchday and home/away order. Each club has 46 fixtures, 23 at home and 23 away. Kickoff dates, lineups, injuries and results are simulated. These checks cover the announced calendar rather than later fixture moves. [Fixture receipt with both sources](../../scripts/data/clubManagerChampionshipFixtures2026.receipt.json)

The September 8 register audit verified 533 of 572 senior registrations across all 24 clubs. The match book uses the checked names and broad position groups from that date, with simulated role slots where records are unavailable. Before September 8, team sheets use role slots. Individual tactics, fine positions where evidence is thin, and ratings are simulation estimates. [Senior squad audit and unresolved records](CHAMPIONSHIP-SENIOR-SQUADS-2026-12-11.md)

## Regular season scoring

The 18 continuing clubs' opening strength estimates use their independently matched 2025/26 finishing places. The other six use two fitted starting values, one for clubs promoted from League One and one for clubs relegated from the Premier League. The score law uses the gap between these estimates and the home advantage. A low-score correction moves equal probability out of the 1-0 and 0-1 outcomes into 0-0 and 1-1. The model uses no 2026/27 results. Values and roles are game estimates. [Paired Championship source receipt](../../scripts/data/leagueSeasons/championship.json) · [RSSSF 2025/26](https://rsssf.org/tablese/eng2026.html) · [ESPN prior standings](https://site.api.espn.com/apis/v2/sports/soccer/eng.2/standings?season=2025) · [EFL promotions](https://www.efl.com/news/2026/may/02/who-needs-what-for-promotion--efl-permutations/) · [Bolton's play-off win](https://www.efl.com/news/2026/may/24/dalby-stunner-as-bolton-win-league-one-pla/) · [Premier League relegations](https://www.premierleague.com/en/news/4669660/202526-premier-league-line-up-confirmed)

| Sample | Seasons | Matches | Goals per match | Draws | Top-to-bottom points spread |
| --- | ---: | ---: | ---: | ---: | ---: |
| Observed 2023/24 through 2025/26 | 3 | 1,656 | 2.579 | 26.03% | 70, 56, 77 |
| Seeded score harness | 720 | 397,440 | 2.581 | 26.09% | 68.33 mean |
| Separate score harness seeds | 100 | 55,200 | 2.594 | 26.07% | 69.62 mean |
| Full played-engine holdout | 384 | 211,968 | 2.584 | 26.00% | 68.05 mean |

Observed points are earned in the match results, before administrative deductions. The score harness passed with separate seeds. Removing the low-score correction, making the clubs equal or raising home scoring each broke the expected calibration check. [2023/24 results](https://www.football-data.co.uk/mmz4281/2324/E1.csv) · [2024/25 results](https://www.football-data.co.uk/mmz4281/2425/E1.csv) · [2025/26 results](https://www.football-data.co.uk/mmz4281/2526/E1.csv) · [Score harness](../../scripts/simCareerPlayedChampionship.mjs)

The realized promotion cutoff varies. The full-engine holdout's 10th, median and 90th percentiles were 87, 93 and 99 points for second place, and 70, 74 and 78 points for eighth. In the three observed seasons, second earned 96, 100 and 84 points. Eighth earned 69, 66 and 69, and ninth earned 64, 64 and 65. The simulation's median ninth place earned 71 points. The model currently has a higher points benchmark around the last qualifying place than this historical sample. These seasons preceded the six-team play-off format, so eighth in those results serves as a ranking comparison.

## Promotion and archive checks

All 384 played holdout seasons reopened from saved JSON with the same table and complete seven-match promotion bracket. The top eight places stayed unique. The clubs finishing third through eighth won 129, 115, 48, 41, 28 and 23 of the play-offs, respectively, with 14 distinct club winners. The selected club reached the play-offs in 90 seasons and the player made 205 play-off appearances. The holdout used seed `32768 + 1009 * index`, rotated through the 24 fixture clubs, played each league decision with `fast` and each play-off decision with `balanced`. [Played engine](../../src/lib/soccerCareerPlayedLeague.ts) · [Promotion engine](../../src/lib/soccerCareerChampionshipPromotion.ts)

At season end, the game ranks tied clubs using overall points, goal difference and goals scored, then head-to-head points, difference and goals, then total wins and away goals. A remaining tie across a material place uses a seeded neutral deciding match. EFL regulations use disciplinary records before any deciding match. The game does not simulate those league-wide disciplinary records. No material exact ties occurred in the 384-season holdout. A forced third/fourth tie independently verified that the deciding match saves unique promotion seeds. [EFL regulations](https://www.efl.com/governance/regulations/) · [Rules and format](SOCCER-CAREER-CHAMPIONSHIP-PLAYOFFS-2026-12-09.md) · [Forced tie check](../../src/test/soccerCareerPlayedChampionshipLedger.test.ts)

## Play-off match reports

The play-off bracket projects onto the same match book as the league. Opponent previews and completed team sheets retain the last regular-season availability, then each played fixture advances injuries and workload. Kickoff dates use simulated gaps after the final matchday. A completed report takes its score and goal clock from the bracket, including extra time. Shootout kicks stay in the shootout score. Players still on the pitch at the end of regulation play extra time in the simulation.

Two seeded play-off careers checked all seven reports, kept regular-season leaders at 552 matches and counted play-off leaders separately. The player in the Wembley final logged 120 minutes, and the archived reports retained both credited assists from the tournament. An injury in the other career's eliminator stayed on its club's later unavailable list until the recorded return date. Loading the regular match book after the play-offs returned the same regular totals. Summer injury carry uses the next season's recorded roster identities. [Match book regression](../../src/test/soccerCareerChampionshipBook.test.ts)
