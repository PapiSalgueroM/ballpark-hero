# Playing a historical La Liga season

Each new historical Soccer Career can play Spain's top flight in 2005-06 through 2025-26, provided the player's club actually competed in that edition. An unmarked save retains its previous behavior. The 2026-27 career world and its own two-tier rules still start on the same date. Club Manager has its own access lists.

## The previous season and the current one

The [source](../scripts/data/leagueSeasons/la-liga.json) records all 20 clubs in each season. RSSSF, WorldFootball and ESPN identify the same participants. The schedule and opening table start from sorted club names. The current season's historical result cannot give its winner an advantage. The game rates returning clubs from the previous completed table. A validated table in this save takes precedence. Promoted clubs start at the base strength. Opponent aliases add no new employers or current squads. New careers use the dates and pairings below. Earlier saves keep their schedule. The game simulates scores, player contributions and final standings in every season.

The 2010-11 sources disagree at 45 points. Zaragoza, Levante and Real Sociedad appear in three different orders and the ledger has no consensus position for Levante. The [Football-Data matches](https://www.football-data.co.uk/mmz4281/1011/SP1.csv) and [RSSSF rounds](https://www.rsssf.org/tabless/span2011.html) agree on all six scores, shown home team first.

| Date | Home | Score | Away |
| --- | --- | --- | --- |
| 17 Oct 2010 | Levante | 2-1 | Real Sociedad |
| 3 Jan 2011 | Real Zaragoza | 2-1 | Real Sociedad |
| 15 Jan 2011 | Real Zaragoza | 1-0 | Levante |
| 2 Mar 2011 | Real Sociedad | 1-1 | Levante |
| 11 May 2011 | Real Sociedad | 2-1 | Real Zaragoza |
| 21 May 2011 | Levante | 1-2 | Real Zaragoza |

Zaragoza earned nine points, the others four each. In their own two games Levante took four points and Real Sociedad one. This gives places 13, 14 and 15 respectively, matching the [ESPN table](https://www.espn.com/soccer/standings/_/league/esp.1/season/2010). This calculation supplies the prior rank for 2011-12. All original records remain intact. In live campaigns the provisional order uses overall results. Head-to-head comparisons apply after everyone has played twice. When a group splits, the remaining tied teams are compared again using their own matches. The game still uses a neutral playoff for an unresolved material tie. It does not simulate a disciplinary ranking.

## Match dates and the Copa del Rey

New careers with `spanishCalendarEdition: 2` have all 21 calendars. The earlier `spanishCalendarV1` setting keeps just 2010-11, 2015-16, 2020-21 and 2021-22. The saved league includes `spanishCalendar: "laliga-v1"` in its edition. Unmarked saves keep their original fixture IDs and schedule.

The [calendar](../src/data/spanishCareerCalendar.json) uses four digits for the month and day followed by the home and away slots in the alphabetical club list. Each line represents an official round. The game simulates all scores. The table advances through the day of the player's game. The last match also includes any later games on the final weekend.

| Season | Matchdays | Independent results | Third archive and cup | Real final |
| --- | --- | --- | --- | --- |
| 2005-06 | [BDFutbol](https://www.bdfutbol.com/en/t/t2005-06.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/0506/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span06.html) | 2006-04-12 |
| 2006-07 | [BDFutbol](https://www.bdfutbol.com/en/t/t2006-07.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/0607/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span07.html) | 2007-06-23 |
| 2007-08 | [BDFutbol](https://www.bdfutbol.com/en/t/t2007-08.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/0708/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span08.html) | 2008-04-16 |
| 2008-09 | [BDFutbol](https://www.bdfutbol.com/en/t/t2008-09.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/0809/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span09.html) | 2009-05-13 |
| 2009-10 | [BDFutbol](https://www.bdfutbol.com/en/t/t2009-10.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/0910/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2010.html) | 2010-05-19 |
| 2010-11 | [BDFutbol](https://www.bdfutbol.com/en/t/t2010-11.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1011/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2011.html) | 2011-04-20 |
| 2011-12 | [BDFutbol](https://www.bdfutbol.com/en/t/t2011-12.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1112/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2012.html) | 2012-05-25 |
| 2012-13 | [BDFutbol](https://www.bdfutbol.com/en/t/t2012-13.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1213/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2013.html) | 2013-05-17 |
| 2013-14 | [BDFutbol](https://www.bdfutbol.com/en/t/t2013-14.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1314/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2014.html) | 2014-04-16 |
| 2014-15 | [BDFutbol](https://www.bdfutbol.com/en/t/t2014-15.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1415/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2015.html) | 2015-05-30 |
| 2015-16 | [BDFutbol](https://www.bdfutbol.com/en/t/t2015-16.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1516/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2016.html) | 2016-05-22 |
| 2016-17 | [BDFutbol](https://www.bdfutbol.com/en/t/t2016-17.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1617/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2017.html) | 2017-05-27 |
| 2017-18 | [BDFutbol](https://www.bdfutbol.com/en/t/t2017-18.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1718/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2018.html) | 2018-04-21 |
| 2018-19 | [BDFutbol](https://www.bdfutbol.com/en/t/t2018-19.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1819/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2019.html) | 2019-05-25 |
| 2019-20 | [BDFutbol](https://www.bdfutbol.com/en/t/t2019-20.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/1920/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2020.html) | 2021-04-03 |
| 2020-21 | [BDFutbol](https://www.bdfutbol.com/en/t/t2020-21.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2021/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2021.html) | 2021-04-17 |
| 2021-22 | [BDFutbol](https://www.bdfutbol.com/en/t/t2021-22.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2122/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2022.html) | 2022-04-23 |
| 2022-23 | [BDFutbol](https://www.bdfutbol.com/en/t/t2022-23.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2223/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2023.html) | 2023-05-06 |
| 2023-24 | [BDFutbol](https://www.bdfutbol.com/en/t/t2023-24.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2324/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2024.html) | 2024-04-06 |
| 2024-25 | [BDFutbol](https://www.bdfutbol.com/en/t/t2024-25.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2425/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2025.html) | 2025-04-26 |
| 2025-26 | [BDFutbol](https://www.bdfutbol.com/en/t/t2025-26.html) | [Football-Data](https://www.football-data.co.uk/mmz4281/2526/SP1.csv) | [RSSSF](https://www.rsssf.org/tabless/span2026.html) | 2026-04-18 |

Save the three source files for each year together as `2020-21.bdf`, `2021.csv` and `2021.html` for 2020-21 and the corresponding names for the other years. Run `python3 -B scripts/qa/spanishCareerCalendar.py FOLDER` to compare with the shipped data. The [script](../scripts/qa/spanishCareerCalendar.py) requires 380 distinct pairs and 38 complete rounds per season, with matching scores for all 7,980 games. RSSSF gives the final table without individual league rounds in 2011-12 and 2025-26. It supplies a third match list for the other 19 editions. Only club names, fixture codes and the historical cup final dates enter the game.

### Archive differences

The audit prints all 63 fixtures where dates differed. It requires agreement from two archives, with one exception for a suspended match. The 2011-12 Granada match against Mallorca began on 20 November and finished on 7 December. It counts once in round 13 on completion. Granada against Athletic Bilbao in 2023-24 uses 11 December when the remaining 73 minutes were played. The simulation plays these fixtures in full on the completion day.

RSSSF repeats round 18 in the last week of 2005-06 and round 3 for round 4 in 2008-09. Its January 2015 heading says “Roudn 18”. BDFutbol supplies the round numbers. In April 2021 RSSSF uses weekend order. La Liga confirms [round 33](https://www.laliga.com/en-GB/laliga-easports/results/2020-21/gameweek-33) began on 18 April before [round 31](https://www.laliga.com/en-GB/laliga-easports/results/2020-21/gameweek-31) on 21 April and [round 32](https://www.laliga.com/en-GB/laliga-easports/results/2020-21/gameweek-32) on 24 April.

The [career tests](../src/test/soccerCareerHistoricalLaLiga.test.tsx) include the opening round postponed to January 2012, Madrid's March to June 2020 break, the [July 2020 finish](https://www.laliga.com/en-GB/laliga-easports/results/2019-20/gameweek-38) and Madrid against Getafe on 9 February 2021. The [career history check](../scripts/qa/soccerCareerSpanishHistory.mjs) keeps the delayed 2019-20 Copa on 3 April 2021 separate from the 2020-21 edition on 17 April.

### Cup scope

An eligible starter can play [the round of 16 and quarter-final](#playing-the-round-of-16-and-quarter-final), [both semifinal legs](#playing-the-semifinals) and a neutral final on the [cup calendar](#cup-matchdays). Saves from before the calendar still offer the final after the league, with the historical date shown separately. Each save retains the cup format it started with. New careers opt into 21 draws from 2005-06 through 2025-26. Existing careers with seven, eight, nine, ten, fourteen, sixteen, nineteen or twenty draws keep the same editions. Players who already have the two draws introduced in batch 116 keep those two. Older careers and seasons without a matching draw use a simulated last 16 with top-flight opponents. Their two-leg ties always have decisive totals. Through 2018-19 the last 16, quarter-finals and semifinals have two legs. From 2019-20 only the semifinals have two legs.

<a id="the-2020-21-and-2021-22-draws"></a>

### Suspended quarter-finals in 2005-06 and 2006-07

The [separate comparison](../scripts/qa/spanishCopaInterruptions.mjs) counts a resumed match as one fixture. It checks all 29 games from the last 16 onwards per season, the venue order, starts, scores, winning clubs and the two finals. Use `node scripts/qa/spanishCopaInterruptions.mjs 2005 2006.html bdf2005.html` or the same command with `2006 2007.html bdf2006.html`.

| Season | Results and resumption | Kickoff dates and results |
| --- | --- | --- |
| 2005-06 | [RSSSF](https://www.rsssf.org/tabless/span2006.html#coparey) `efcec6c859f9f9dd9ee87a00c02b306c3688b727876fc896e86f295dfbbfed23` | [BDFutbol](https://www.bdfutbol.com/en/t/t2005-06aCOP.html) `626d502f587acc30e19eb70e3321b76d447780d761a772953a7f257ad1e1d0e1` |
| 2006-07 | [RSSSF](https://www.rsssf.org/tabless/span2007.html#coparey) `7bb45cc3d9abf6d987dc9c36e6559de22c8622606cf0aee2496493c3bebd50cf` | [BDFutbol](https://www.bdfutbol.com/en/t/t2006-07aCOP.html) `40868057e02263aa1ee378893821c3101910a047b91d98c4272b47da4af0c02c` |

BDFutbol lists the original kickoff with the final result. RSSSF records the interruption and the remaining minutes. Valencia led Deportivo 1-0 after 44 minutes on 25 January 2006. The match finished 1-1 after the remaining 46 minutes on 1 February. On 28 February 2007 Betis trailed Sevilla 0-1 after 56 minutes. The teams played the last 34 minutes in Getafe on 20 March and the score stayed the same.

For 2006-07 the comparison also checks all 32 qualifying legs. Two shootouts sent Deportivo and Atletico Madrid through. Each missing La Liga team can take its eliminator's slot. The first legs run from 9 to 11 January, the returns from 16 to 18 January. Quarter-finals start on 31 January and 1 February. All four return on 28 February. The semifinals start on 18 and 19 April and finish on 10 and 9 May respectively. The final is on 23 June.

In new careers only a quarter-final return hosted by Betis against Sevilla stops at 56 minutes. Both teams keep the score their match produced. The [save and replay check](../scripts/qa/soccerCareerCopaSuspension.mjs) follows both clubs from 28 February through three league games to 20 March. The next call and later shots remain hidden until the restart. Simulated matches stay simulated. A live return has one appearance, one rating and one set of goal credits. Run with `--phone` on a loopback build and add `--webkit` for the second browser.

In 2005-06, five La Liga clubs missed the last 16. The comparison checks the 14 third-round and seven fourth-round games, including five shootouts. Alaves lost to Eibar, who lost to Zamora. Real Sociedad also lost to Zamora. Malaga went out to Baza, who lost to Celta. Racing Santander went out to Burgos, who lost to Cádiz. Mallorca lost to Alcoyano, who went out to Atletico Madrid.

The rounds overlap. Atletico Madrid and Real Zaragoza finished their last-16 tie on 18 January when two other quarter-finals began. Whichever club advances takes the 26 January and 1 February quarter-final dates. A quarter-final with Deportivo hosting Valencia first uses 19 and 25 January. At Mestalla play stops at 44 minutes, then restarts on 1 February behind closed doors. The half-time break still happens after one more minute. Run the save test with `--phone --valencia` to follow this route. The game simulates the score in each save.

### Two-leg draws before 2018-19

The [archive check](../scripts/qa/spanishCopaTwoLegArchive.mjs) compares the last 32 through the final, including both club names, home order, scores, dates, advancement and shootout totals. It checks the earlier round to find who eliminated each missing first-division club. The game starts at the last 16.

The 2007-08 field contains only first-division clubs. The semifinal first legs were Barcelona against Valencia and Getafe against Racing Santander. Racing hosted the first return on 19 March, then Valencia played Barcelona on 20 March. The return dates follow the first host of each tie even when the order changes.

In 2008-09 Real Unión eliminated Real Madrid on away goals at 6-6. In 2009-10 Alcorcón eliminated Madrid 4-1 on aggregate. A player at Madrid takes the respective winner’s place against Real Betis or Racing Santander. The opening screen and bracket explain the change. A player at the other club retains the historical pairing.

| Edition | First source | Second source | Date coverage |
| --- | --- | --- | --- |
| 2017-18 | [RSSSF](https://www.rsssf.org/tabless/span2018.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2017%E2%80%9318_Copa_del_Rey#Round_of_32) | Both sources date all 61 matches. |
| 2016-17 | [RSSSF](https://www.rsssf.org/tabless/span2017.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2016%E2%80%9317_Copa_del_Rey#Round_of_32) | Both date 60. The second alone dates Madrid’s 6-1 return against Cultural Leonesa to 30 November 2016. RSSSF starts a new section with no date for that match. |
| 2015-16 | [RSSSF](https://www.rsssf.org/tabless/span2016.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2015%E2%80%9316_Copa_del_Rey#Round_of_32) | Both date all 60 played fixtures and identify the walkover separately. |
| 2014-15 | [RSSSF](https://www.rsssf.org/tabless/span2015.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2014%E2%80%9315_Copa_del_Rey#Round_of_32) | Both date all 61. |
| 2013-14 | [RSSSF](https://www.rsssf.org/tabless/span2014.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2013%E2%80%9314_Copa_del_Rey#Round_of_32) | Both date 60. The Spanish match sheet confirms 16 April for the final. See the awarded result below. |
| 2012-13 | [RSSSF](https://www.rsssf.org/tabless/span2013.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2012%E2%80%9313_Copa_del_Rey#Round_of_32) | Both date all 61. |
| 2011-12 | [RSSSF](https://www.rsssf.org/tabless/span2012.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2011%E2%80%9312_Copa_del_Rey#Round_of_32) | Both date all 61. |
| 2010-11 | [RSSSF](https://www.rsssf.org/tabless/span2011.html#coparey) | [Match list](https://en.wikipedia.org/wiki/2010%E2%80%9311_Copa_del_Rey#Round_of_32) | Both date 46. ESPN confirms all 16 returns in the last 32. |
| 2009-10 | [RSSSF](https://www.rsssf.org/tabless/span2010.html#coparey) | ESPN daily results | Both date all 61. |
| 2008-09 | [RSSSF](https://www.rsssf.org/tabless/span2009.html#coparey) | ESPN daily results | Both date 60. BDFutbol corroborates one date and one score correction. |
| 2007-08 | [RSSSF](https://www.rsssf.org/tabless/span2008.html#coparey) | ESPN daily results | Both date all 61 after checking the final in reverse order. |

Run `node scripts/qa/spanishCopaTwoLegArchive.mjs 2017 2018.html en2017.html` with local copies in source order. Change the year and filenames for each season. For 2013 use `2013 2014.html en2013.html es2013.html` to include the [Spanish match sheet](https://es.wikipedia.org/wiki/Copa_del_Rey_de_f%C3%BAtbol_2013-14) (SHA-256 `851f0d95589c61e216a6f6bd87a45382ac0f698eb263a2c8fbf69a48e4608018`). The two main source hashes follow.

| Season start | RSSSF | Match list |
| --- | --- | --- |
| 2017 | `d5886637e4193dd08ebc1b1d648c4fcb37caa7477c743dc413e2797e0dbd346f` | `00726d506641d1924bf5b8015b1cb3ab831a8528e7d52c28b5267703053720e6` |
| 2016 | `a62417d3110a8e035a1979633b077ad511063ff4b4ddd189a435d4172e2a7d7e` | `30c6a3cd83d9015eb64e008eaee6d40fc3f31cdb0f203fd70293504d2d2bea7c` |
| 2015 | `7b0068629399ef0b931a308acd1d2d90117608472b6efed1bfdd3a48cbc99165` | `5a4909e40773bace4a2f8496a6b3a1dba6668ce2000e05a1d82eea2efbca65ad` |
| 2014 | `41778eab0250da1f773d230358ecf84c8b4d420332cf55705fc8f3fa059261ed` | `fc944e4cd2aaa660142487602289e8b639ce6065e1c33243e1651b34ef95c22a` |
| 2013 | `a0d87679f8fc50c611990ccad3bc0ca7138c39883354b329d4e8cf8baf5b2d5a` | `3deb3d93e7afae895bb5187d1a3aafa74d14aae026051609277db9845486509a` |
| 2012 | `09c9c2f5c52424c0b430dc2e2d9ffe6ae7380a2eac5b0fa97eef263d50ba96b7` | `28603ea59837fdb84dfddb7bfc165c5c428d94bdb57e38db246f187d78e350d5` |
| 2011 | `224396d5daec8efd442811b8b9a22368c5761dbdfc0d12bbd287338fb294ff41` | `52bb4163c986959b4504855ee41f4016364c87d8339b11dfab2ac71107002847` |
| 2010 | `f2e6f85f60c13a745d3904fad0712fc598b24d8367f2aa45db9eea3b9a6a845e` | `d51ccc131998c8acd3dd7905bb46f6a3223bc6e3ce65f67448e83ec0c16cd88e` |
| 2009 | `48a7ea136089fedcd67ba5c90cc6db262e11e008e09297abdcd8de02ccd8b10d` | `ba3494b30f2afc053d675216b88ff448f9fcc352a77a4914961be054c1ea55d5` |
| 2008 | `f604c827ec0dd354f3b3e0ad8a4224106374f3cf9f6108673c3567858ef05465` | `f5ad25a05fd8be98dfcf8ee59764b216f6ef98c88501267028ca1900baa56db7` |
| 2007 | `69f82c072a852190cc62378169455d5cbd18d36d84cf65eb3bdc4919e683ebec` | `09167b78caeba1b8677a90f6af12a411c060d18580fad31b355c5f4a28b57e0a` |

For 2010-11 run the same script with `2010 2011.html en2010.html espn09.json espn10.json espn11.json`. The last three files are ESPN scoreboards for [9 November](https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard?dates=20101109) (`b2c87c5a2ef16d6712f0e2918af37e99a5236e063427133f6c8e1a30bd735c50`), [10 November](https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard?dates=20101110) (`e4d52dc4f679c411724573b9a6ae43d72db7762eccd7b3f4607a77d1a6713899`), [11 November](https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard?dates=20101111) (`de0ac85ccbdbd8c46d8551659f2477ac54c9726c5db81d3b9395d688e66ce246`). RSSSF lists all 16 last-32 returns on 11 or 12 November. The other two sources agree on every home side, opponent and score, with two games on the 9th, ten on the 10th and four on the 11th. The check requires exactly 15 date differences. The main lists agree on all 29 slots from the last 16. Madrid and Barcelona are listed in reverse order for the neutral final.

For the three seasons before 2010 the second column of hashes uses the uncompressed ESPN JSON files concatenated in ascending date order. Save each daily file as `espnYYYYMMDD.json` in one folder using the same date parameter. The check reads every match date in the RSSSF list from the last 32 onwards. Use the starting year, RSSSF file, daily folder and a fourth argument as follows.

- For 2007, the [bracket](https://en.wikipedia.org/wiki/2007%E2%80%9308_Copa_del_Rey) (`ba16d93482ad7f011b05ace95e06af9d1d826dd00971e95e1f0428b97f24844a`) confirms Athletic Bilbao beat Espanyol 4-3 on penalties. Each of the 22 postponements has one completed fixture in the same order.
- For 2008, [BDFutbol](https://www.bdfutbol.com/en/t/t2008-09aCOP.html) (`a0a579d4fa7f198d55b607369fcc403591146a7a7be5a6212ca2047d4866022a`) agrees with ESPN that Osasuna beat Getafe on 13 November and Mallorca beat Almería 3-1 on 8 January. RSSSF gives 12 November and 3-2 respectively. The check requires both old values before applying the corrections.
- For 2009, the [bracket](https://en.wikipedia.org/wiki/2009%E2%80%9310_Copa_del_Rey#Round_of_32) (`0458e1971efd8d61bc8da3a5315da2827821c719081988f424b258727437865f`) confirms Recreativo beat Sporting Gijón 4-2 on penalties.

In 2011-12 the sources agree on eight alternate berths and four away-goal decisions. In 2010-11 and 2012-13 the first legs of the last 16 began in December. The calendar keeps those games in the same league season as the January returns.

In 2013-14 Racing Santander refused to play the second leg against Real Sociedad on 30 January. The match list records 0-0 at abandonment and RSSSF records an awarded 0-3. The check requires both accounts and uses the award for advancement. The English list dates the final a day early. The check retains that disagreement and uses 16 April, confirmed by RSSSF and the Spanish sheet. The 2014 and 2015 neutral finals list the teams in opposite orders in the two sources. Each team's goals stay with that team when comparing results.

In 2015-16 Real Madrid won 3-1 at Cádiz on 2 December. Madrid's disqualification for using an ineligible player gave Cádiz a walkover. There was no return score. Granada and Rayo Vallecano advanced on away goals. Barcelona won the final 2-0 after extra time. The comparison keeps all 60 scores and treats the walkover separately. A Celta Vigo career faces Cádiz. A Madrid career takes Cádiz's place against Celta and explains the change at kickoff and in the bracket. Through 2015-16 a higher-division quarter-finalist can host the first leg, as Sevilla did against Mirandés.

In 2016-17 Real Madrid faced Cultural Leonesa on 26 October and 30 November. Those legs determine the route into the last 16. The playable tie opens at home to Sevilla on 4 January and returns to Seville on 12 January. All 29 dates from the last 16 through the 27 May final match both lists. Alaves advanced against Deportivo on away goals in the archive. In a career, the two scores and away goals decide who goes through. Alcorcón and Córdoba played in the second tier.

Six La Liga sides have alternate routes in 2016-17. Leganés takes Valencia’s place, Espanyol takes Alcorcón’s, Sporting Gijón takes Eibar’s, Real Betis takes Deportivo’s, Malaga takes Córdoba’s and Granada takes Osasuna’s. All six signed through the academy and played both legs. The game keeps the previous cup path for a 2016-17 save created before this edition.

In 2017-18 Leganés went through on away goals twice, against Villarreal and Real Madrid. Valencia and Alaves finished level at 3-3, then Valencia won 3-2 on penalties. The final was in April, before the end of the league season. The game’s [dated bracket](../src/lib/soccerCareerCopaField.ts) matches all 29 slots from the last 16, including the semifinal first legs on 31 January and 1 February.

In 2017-18 a player at one of the eight first-division clubs eliminated in the last 32 takes the place of the team that knocked them out. For example, a Malaga player faces Real Madrid in Numancia’s slot. The two second-tier clubs are Numancia and Cádiz. Lleida Esportiu and Formentera were in the third tier. If a lower-tier side advances to face a higher-tier side in the quarter-finals, it hosts first. This is a simulation choice for an alternate draw. All actual quarter-finalists played in the top flight.

The [career check](../scripts/qa/soccerCareerCopaTwoLegRounds.mjs) covers new and older saves. The [access check](../scripts/qa/soccerCareerSpanishAccess.mjs) distinguishes a valid opponent from a playable first contract. It reached all eight 2017-18 replacements and all five 2018-19 replacements from the academy, including Eibar in both seasons and Huesca in 2018-19. The [Spanish academy check](../scripts/qa/soccerCareerSpanishAcademyBrowser.mjs) follows the age 16 and 13 starts through a signed home offer and a saved live league. Scores and later pairings come from the simulation. The same check covers 380 club-seasons with a dated cup.

### Checking the 2018-19 format

The [RSSSF results](https://www.rsssf.org/tabless/span2019.html#coparey) and [match list](https://en.wikipedia.org/wiki/2018%E2%80%9319_Copa_del_Rey#Round_of_16) agree on both clubs, the order of the teams, date and score for all 29 games from the round of 16. Sporting Gijón were the only club from outside La Liga. Each of the 14 two-leg ties reversed the home side for the return. No cup game fell on the same day as a top-flight league fixture for either participant.

Girona drew 4-4 on aggregate with Atletico Madrid and advanced on away goals. Real Betis went through on the same rule after a 2-2 aggregate draw with Real Sociedad. The shared tie calculation leaves both level with away goals disabled. Real Betis needed extra time against Espanyol in the quarter-final on 30 January. Valencia beat Barcelona 2-1 on 25 May.

Run `node scripts/qa/spanishCopa2018.mjs 2019.html en2018.html` with local copies of the two sources in that order. The checked files have SHA-256 values `c03d34b63b4e8987a1cad399a0709610ed9b67815ccc36fa029a17a906562e6f` and `295f942e25994b55705bb35e97b72b9c3aec9e8ecb03d0a3b40dc1e7f40a4440`. The [archive check](../scripts/qa/spanishCopa2018.mjs) also checks the game’s date slots and five last-32 eliminations.

New 2018-19 careers start the cup with those eight last-16 pairings. When the player represents Alaves, Celta Vigo, Eibar, Huesca or Rayo Vallecano, that club replaces the team that knocked it out. The game simulates scores and later pairings. In a simulated quarter-final with Sporting Gijón, the second-tier side hosts first. This is a game setting. All eight historical quarter-finalists played in La Liga.

An eligible starter can play up to seven matches. The sides switch grounds between legs. The return settles a level aggregate on away goals, then extra time, another away-goals check and penalties if needed. Each leg has its own replay. The final is one match at a neutral ground. Careers created before this update keep the cup they started with.

Run [the career check](../scripts/qa/soccerCareerCopaTwoLegRounds.mjs) with `TZ=UTC` and the [phone check](../scripts/qa/soccerCareerCopaLegScreens.mjs) with `--two-leg-rounds` in Chromium and WebKit. See the [results](SOCCER-ACCEPTANCE.md#two-leg-copa-rounds-and-a-move-to-france-batch-121).

### Draws from 2019-20 to 2025-26

New played seasons start at the last 16. The historical records supply the entrants, ground and original completion date. Scores come from the simulation. The game uses the strength at the start of that career season for La Liga clubs and estimates of 47, 40 and 34 for tiers two, three and four. Those estimates are game settings. No historical score sets the winner.

| Edition | First record | Match list with divisions and earlier results | Lower-division hosts |
| --- | --- | --- | --- |
| 2019-20 | [RSSSF](https://www.rsssf.org/tabless/span2020.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2019%E2%80%9320_Copa_del_Rey#Round_of_16) | Tenerife, Cultural Leonesa, Rayo Vallecano, Badajoz, Real Zaragoza, Mirandés |
| 2020-21 | [RSSSF](https://www.rsssf.org/tabless/span2021.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2020%E2%80%9321_Copa_del_Rey#Round_of_16) | Girona, Rayo Vallecano, Almería, Navalcarnero, Alcoyano |
| 2021-22 | [RSSSF](https://www.rsssf.org/tabless/span2022.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2021%E2%80%9322_Copa_del_Rey#Round_of_16) | Girona, Sporting Gijón, Atlético Baleares |
| 2022-23 | [RSSSF](https://www.rsssf.org/tabless/span2023.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2022%E2%80%9323_Copa_del_Rey#Round_of_16) | Alaves, Sporting Gijón, Levante, Ceuta |
| 2023-24 | [RSSSF](https://www.rsssf.org/tabless/span2024.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2023%E2%80%9324_Copa_del_Rey#Round_of_16) | Tenerife, Unionistas |
| 2024-25 | [RSSSF](https://www.rsssf.org/tabless/span2025.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2024%E2%80%9325_Copa_del_Rey#Round_of_16) | Ourense CF, Pontevedra, Almería, Elche |
| 2025-26 | [RSSSF](https://www.rsssf.org/tabless/span2026.html#coparey) | [Copa del Rey](https://en.wikipedia.org/wiki/2025%E2%80%9326_Copa_del_Rey#Round_of_16) | Cultural Leonesa, Deportivo La Coruña, Albacete, Burgos, Racing Santander |

The [archive comparison](../scripts/qa/spanishCopaArchive.mjs) checks all 56 last-16 pairings against both lists. Run `node scripts/qa/spanishCopaArchive.mjs RSSSF MATCHES` with the first column of records saved as `2020.html` through `2026.html` and the second as `en2019.html` through `en2025.html`. Betis against Sevilla started on 15 January 2022, stopped in the first half and finished on 16 January. The bracket shows 16 January as the original finish.

A career at a club that went out earlier uses an alternate draw. Follow the team that eliminated the player's club, then the team that eliminated that team, through the last 32. The player gets that survivor's place. The second list supplies 388 first-round games and 308 more before the last 16. The check matched 57 replacements in 140 club starts. The 2023-24 Arosa result uses the awarded win over Granada. In 2025-26 Ourense CF beat Oviedo and Girona before losing to Athletic Bilbao. UD Ourense, who met Pontevedra, are a different club. The audit rejects duplicate names in a round. Madrid in 2020-21 takes Alcoyano's spot against Athletic Bilbao. Atlético Madrid's route goes through Cornellà to Barcelona. The game labels the substitution and gives no date or goals for an invented qualifying match.

The 2019-20 [RFEF circular 51, page 2](https://rfef.es/sites/default/files/pdf/circulares/cirular51temp1920.pdf?cb=1e971e93) specifies a single pot for the quarter-finals. The lower-division club hosts a mixed pairing. The first name drawn hosts if both teams play at the same level. [Circular 53](https://rfef.es/sites/default/files/pdf/circulares/documento_escaneado__0.pdf?cb=1e971e93) lists Mirandés at home to Villarreal.

The [amended 2020-21 RFEF rules](https://rfef.es/sites/default/files/images19/bases_torneos_rfef_modificadas_20-21.pdf) on pages 23 and 24 and the [2021-22 rules](https://www.rfef.es/sites/default/files/images19/005_torneos_rfef.pdf) on pages 31 and 32 give an open draw for the quarter-finals and semifinals. The first club drawn hosts the first match, subject to venue requirements. The 2020-21 match list says that Almería had to host. They did host Sevilla, but section 6 of the amended rules explicitly uses the order of extraction. The simulation follows that rule. Each round uses only winners from the current save.

The [last-16 circular](https://rfef.es/sites/default/files/pdf/circulares/2021_circular_55_octavos_de_final.pdf?cb=d6d25eb4) and [quarter-final circular](https://rfef.es/sites/default/files/pdf/circulares/2021_sorteo_cuartos_de_final_copa_sm_el_rey.pdf?cb=9c827519) confirm the 2020-21 rule. The [2022-23 federation rules](https://rfef.es/sites/default/files/2022-09/NRBC%20Torneos%20Federaci%C3%B3n%20F%C3%BAtbol%20Masculino.pdf) also use an open quarter-final draw. The [2023-24](https://rfef.es/sites/default/files/2023-06/Circular%20144%20NRBC%20Torneos%20Federaci%C3%B3n%20de%20F%C3%BAtbol%20Masculino.pdf), [2024-25](https://rfef.es/sites/default/files/2025-05/2._Torneos_Federacion_Futbol_Masculino_2024_-_2025_tras_CD_mayo.pdf) and [2025-26](https://rfef.es/sites/default/files/2025-12/5._Torneos_Federacion.pdf) quarter-finals pair clubs in the lowest and highest remaining divisions when possible. The lower side hosts, subject to stadium requirements. The 2024-25 field includes fourth-tier Pontevedra.

Away goals can decide a level semifinal in 2019-20 and 2020-21, including after extra time. See pages 13 and 14 of the 2020-21 rules. The 2021-22 rules on page 22 still refer to visiting teams in extra time. [RFEF circular 74 of 4 February 2022](https://rfef.es/sites/default/files/pdf/circulares/circular_74_1.pdf?cb=5b2c9ca7) resolves that ambiguity. A level aggregate goes to extra time, then to penalties if still level. Away goals do not break the tie.

The save keeps 14 games before a player final. If the player goes out, it also keeps the other clubs' final. This gives the phone, trophy count and Season Centre one winner. If the player reaches the final, the live match replaces the simulated result without storing a second result. The earlier ties remain fixed. Both leg scores use the first host's perspective in the bracket and the player's perspective in replays. Shootouts are separate from goals.

Both lists also agree on 28 quarter-finals, 28 semifinal legs and seven finals. The comparison checks the names and days independently of the order in which the semifinal legs are listed. The [calendar](../src/data/spanishCareerCalendar.json) contains nine league fixtures on potential cup dates. Three fall on 3 April 2021, five on dates in January and March 2022 and one on 4 March 2026. An alternate result can put a finalist in two places. For example, Madrid played Eibar on the actual date of the delayed 2019-20 final. The audit checks the following season for that overlap. These are historical dates. A simulated pairing can move to a different day.

### Cup matchdays

New careers using [2005-06 and 2006-07](#suspended-quarter-finals-in-2005-06-and-2006-07), [2007-08 through 2017-18](#two-leg-draws-before-2018-19), [2018-19](#checking-the-2018-19-format) or [the next seven draws](#draws-from-2019-20-to-2025-26) have a [calendar](../src/lib/soccerCareerCopaCalendar.ts) from the last 16 onward. The archive supplies the dates and the first pairings. The game simulates results and later draws. As teams advance, it assigns quarter-finals, both semifinal legs and the final to that edition's dates in draw order. Each club's existing league dates remain fixed.

For a clash, the game tries one day later, one day earlier, then the next pair of dates up to a week either side. A team must have at least one clear day on both sides of a league game and between cup fixtures. This spacing is a game setting. Only the archived Spanish top flight and these cup games are checked. The second, third and fourth divisions, European ties and international games do not have a complete calendar here.

The 2019-20 final belongs to 2019-20 even though it fell on 3 April 2021. The game checks April 2021 league dates for both finalists, then offers it as the closing match of 2019-20. In the Madrid example, a league game with Eibar moved the cup to 5 April. The following season's final landed on 16 April, after Madrid's 30th league game. The delayed match still plays before the next career summer. It does not follow a player through a transfer.

The league draw fixes a separate random stream for the cup. Finishing the league with different player stats cannot change the pairings or rewind a result. Each cup day waits for an action. The return shows the first-leg score. The final is playable for eligible starters. Confirming a spring final returns the player to the same point in the league. When the season closes, that final uses one budgeted non-league appearance. The game stores the live calls, keeps the earlier ties and counts the final once. The summer Club World Cup has its own line.

The [calendar check](../scripts/qa/soccerCareerCopaCalendar.mjs) compares all 29 fixtures per draw from 2005-06 through 2018-19 and 17 per draw from 2019-20 with the league archive. The [history check](../scripts/qa/soccerCareerSpanishHistory.mjs) checks both final paths and the two April 2021 finals in one save. The [touch check](../scripts/qa/soccerCareerCopaScreens.mjs) takes `--calendar` for new dates. Use `--draw` and `--recent` for the two earlier versions. The tests do not change existing slots.

### Playing the round of 16 and quarter-final

In new careers from 2019-20 through 2025-26, the last 16 and quarter-final each take one game. A fit starter with a free non-league appearance and no suspension can play either game or both. Simulating keeps the original result for that pairing. A live match gives the player one decision in each half. At 90 minutes a tie goes to extra time with one more decision, then penalties if needed. Away goals never break a tie in either round. The home side kicks first. This is a simulation choice.

The game draws the original result first. A confirmed performance then replaces that result before the next draw. The other games in the same round keep their scores. The draw uses the winners and that season's hosting rule. For example, in a 2024-25 test, Real Madrid reached a quarter-final at fourth-tier Pontevedra. That meeting came from the simulated draw.

The saved record has the regulation score, extra goals, shots in minute order and each shootout attempt. A live record adds the player's decisions, goal credits and position. [Season replay](../src/lib/soccerCareerCupPlayback.ts) uses these events directly. The player’s club comes first in the replay even if they played away. A shootout win at 1-1 leaves the match score at 1-1. Each appearance uses the same season allowance as a semifinal leg or final. A career started before this change keeps its previous play options and highlights.

Run the [career check](../scripts/qa/soccerCareerCopaOpening.mjs) with `TZ=UTC` and the [touch check](../scripts/qa/soccerCareerCopaOpeningScreens.mjs) on a local build with Chromium and `--webkit`. The [draw comparison](../scripts/qa/soccerCareerCopaDraw.mjs) repeats every original draw with the new simulation path before trying different choices. See the [results](SOCCER-ACCEPTANCE.md#playing-the-last-16-and-quarter-finals-batch-120).

### Playing the semifinals

In new careers using the 19 dated draws, each leg has its own kickoff, two decisions over 90 minutes and a result screen. A player can simulate one game and play the other. The player needs an available non-league appearance and must be fit and clear of suspension. Each played leg replaces one appearance in the original season estimate. The final uses the same rule. Each live performance gets its own goals, assists, clean sheet and rating. Extra time extends the appearance. Shootout kicks stay separate. An assist already credited in a played leg leaves the pool available for Europe.

The [match engine](../src/lib/soccerCareerCopaLeg.ts) uses the scores already drawn for each half of the tie. It places the goals and chances on the clock and applies the player's decisions. The other semifinal keeps its own result. Only the second leg can reach extra time. If the rules for that season still leave the tie level after 120 minutes, the first host takes the first penalty. The player takes their side’s first kick or faces the first opposing kick as goalkeeper. This order is a simulation choice.

The live scoreboard puts today's home side first. The bracket puts the first host first in both legs. The player's [season replay](../src/lib/soccerCareerCupPlayback.ts) follows the player's club first. The score resets for the return leg, then the aggregate and any penalties settle the tie. The game checks both saved shot logs against the scores before showing the replay. Existing careers keep their older summaries.

Run [the two-leg check](../scripts/qa/soccerCareerCopaLegs.mjs) with `TZ=UTC` for season totals, both routes to the final, saved decisions and damaged records. Run [the phone check](../scripts/qa/soccerCareerCopaLegScreens.mjs) on a loopback build in Chromium and with `--webkit`. See the [results](SOCCER-ACCEPTANCE.md#playing-both-legs-and-saving-the-winner-batch-119).

Rounds before the last 16, earlier editions and historical squad checks remain open.

## Entering Europe

The year of the draw is the summer after the league finish. Places three and four each entered the third qualifying round in 2006, 2007 and 2008. From 2009 through 2017 only fourth entered the playoff. Each slot below has two legs, with the historical opponent and venue order. The aggregate score, away goals including extra time, then penalties determine the winner. All results in the table are for checking the draw. The game simulates the legs, including any left unplayed.

| Draw | Place | First leg | Second leg | Advanced | Sources |
| --- | ---: | --- | --- | --- | --- |
| 2006-07 | 3 | Red Bull Salzburg 1-0 Valencia | Valencia 3-0 Red Bull Salzburg | Valencia | [RSSSF](https://www.rsssf.org/ec/ec200607.html) · [Draw](https://en.wikipedia.org/wiki/2006%E2%80%9307_UEFA_Champions_League) |
| 2006-07 | 4 | Hamburg 0-0 Osasuna | Osasuna 1-1 Hamburg | Hamburg on away goals | [RSSSF](https://www.rsssf.org/ec/ec200607.html) · [Draw](https://en.wikipedia.org/wiki/2006%E2%80%9307_UEFA_Champions_League) |
| 2007-08 | 3 | Sevilla 2-0 AEK Athens | AEK Athens 1-4 Sevilla | Sevilla | [RSSSF](https://www.rsssf.org/ec/ec200708.html) · [Draw](https://en.wikipedia.org/wiki/2007%E2%80%9308_UEFA_Champions_League) |
| 2007-08 | 4 | Valencia 3-0 Elfsborg | Elfsborg 1-2 Valencia | Valencia | [RSSSF](https://www.rsssf.org/ec/ec200708.html) · [Draw](https://en.wikipedia.org/wiki/2007%E2%80%9308_UEFA_Champions_League) |
| 2008-09 | 3 | Barcelona 4-0 Wisła Kraków | Wisła Kraków 1-0 Barcelona | Barcelona | [RSSSF](https://www.rsssf.org/ec/ec200809.html) · [Draw](https://en.wikipedia.org/wiki/2008%E2%80%9309_UEFA_Champions_League) |
| 2008-09 | 4 | Schalke 04 1-0 Atletico Madrid | Atletico Madrid 4-0 Schalke 04 | Atletico Madrid | [RSSSF](https://www.rsssf.org/ec/ec200809.html) · [Draw](https://en.wikipedia.org/wiki/2008%E2%80%9309_UEFA_Champions_League) |
| 2009-10 | 4 | Panathinaikos 2-3 Atletico Madrid | Atletico Madrid 2-0 Panathinaikos | Atletico Madrid | [RSSSF](https://www.rsssf.org/ec/ec200910.html) · [Draw](https://en.wikipedia.org/wiki/2009%E2%80%9310_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2010-11 | 4 | Braga 1-0 Sevilla | Sevilla 3-4 Braga | Braga | [RSSSF](https://www.rsssf.org/ec/ec201011.html) · [Draw](https://en.wikipedia.org/wiki/2010%E2%80%9311_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2011-12 | 4 | Odense 1-0 Villarreal | Villarreal 3-0 Odense | Villarreal | [RSSSF](https://www.rsssf.org/ec/ec201112.html) · [Draw](https://en.wikipedia.org/wiki/2011%E2%80%9312_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2012-13 | 4 | Malaga 2-0 Panathinaikos | Panathinaikos 0-0 Malaga | Malaga | [RSSSF](https://www.rsssf.org/ec/ec201213.html) · [Draw](https://en.wikipedia.org/wiki/2012%E2%80%9313_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2013-14 | 4 | Lyon 0-2 Real Sociedad | Real Sociedad 2-0 Lyon | Real Sociedad | [RSSSF](https://www.rsssf.org/ec/ec201314.html) · [Draw](https://en.wikipedia.org/wiki/2013%E2%80%9314_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2014-15 | 4 | Napoli 1-1 Athletic Bilbao | Athletic Bilbao 3-1 Napoli | Athletic Bilbao | [RSSSF](https://www.rsssf.org/ec/ec201415.html) · [Draw](https://en.wikipedia.org/wiki/2014%E2%80%9315_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2015-16 | 4 | Valencia 3-1 Monaco | Monaco 2-1 Valencia | Valencia | [RSSSF](https://www.rsssf.org/ec/ec201516.html) · [Draw](https://en.wikipedia.org/wiki/2015%E2%80%9316_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2016-17 | 4 | Villarreal 1-2 Monaco | Monaco 1-0 Villarreal | Monaco | [RSSSF](https://www.rsssf.org/ec/ec201617.html) · [Draw](https://en.wikipedia.org/wiki/2016%E2%80%9317_UEFA_Champions_League_qualifying_phase_and_play-off_round) |
| 2017-18 | 4 | İstanbul Başakşehir 1-2 Sevilla | Sevilla 2-2 İstanbul Başakşehir | Sevilla | [RSSSF](https://www.rsssf.org/ec/ec201718.html) · [Draw](https://en.wikipedia.org/wiki/2017%E2%80%9318_UEFA_Champions_League_qualifying_phase_and_play-off_round) |

The first four league places went straight through from [2018](https://en.wikipedia.org/wiki/2018%E2%80%9319_UEFA_Champions_League). [In 2024](https://en.wikipedia.org/wiki/2024%E2%80%9325_UEFA_Champions_League) Italy and Germany earned performance spots. Spain earned a fifth spot for [2025-26](https://en.wikipedia.org/wiki/2025%E2%80%9326_UEFA_Champions_League) and [2026-27](https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League). The [final table comparison](design/round-612-final-tables-2025-26.json) records Real Betis in fifth. These historical places follow the saved order. A player's transfer does not carry over their former club's finish or qualifying decisions.

The game checks the saved Champions League winner first. The historical Europa League winners can enter separately where no simulated Europa League winner exists. These include Sevilla for [2015](https://en.wikipedia.org/wiki/2015%E2%80%9316_UEFA_Champions_League) and [2016](https://en.wikipedia.org/wiki/2016%E2%80%9317_UEFA_Champions_League) and the [existing 2018 to 2023 records](../src/lib/soccerEuropeanQualifying.ts). These individual access rules do not recreate all association limits, vacancy-related changes, suspensions or alternate draws.

## Checks

Use `node scripts/qa/spanishSeasons.mjs` to check the contested standings and all 15 qualifying draws. `node scripts/qa/historicalPremier.mjs --la-liga` compares season membership, previous ranks and every simulated fixture to the published fields or saved results. Add `--qualifier --browser` for the 2009 playoff on a local build. `node scripts/qa/liveLeagueBrowser.mjs --la-liga` checks play, a failed write, recovery, both reports and head-to-head history.

### Local results

The 21 seasons covered 420 places in the prior tables, all 7,980 league fixtures, 21 summers and 331 reads of a saved career. Three uninterrupted Madrid careers starting in 2007, 2012 and 2017 reached the 2026-27 season with 19, 14 and 9 archived seasons. Across another 590 reloads the earlier meetings with Barcelona stayed in order. The 2007 start included a broken leg in 2017 and a decision to keep playing at age 35 in 2024.

Across 15,000 qualifying ties, 7,249 clubs in the Spanish slot advanced. Away goals settled 1,731 ties, including 78 in extra time. There were 1,034 extra periods and 454 shootouts. Changing only the second-leg approach affected 1,965 outcomes. The first-leg scores stayed the same. A separate 12,000 German qualifiers kept their original checks.

Local build `index-CX65xLER.js` opened the 2009 playoff on a 320-pixel touch screen and a 1366-pixel keyboard layout. The first attempt timed out. A pending decision from the end of the previous season blocked the first leg. While its dialog was open, both the tactics and Play leg 1 were hidden from assistive technology. The test now reads the stored decision, checks that the player receives the saved outcome, continues and checks the saved receipt. It uses the same original time limits, score comparison, reloads and season settlement checks. Madrid went out to Panathinaikos with a 4-4 aggregate score on both screens. The following season kept the tie in the cup record.

In the 2017 league save, Madrid lost 1-2 at home to Atletico Madrid. At 320, 360 and 1366 pixels, two decisions survived reloads, a 5.9 rating appeared in both reports and the head-to-head history included the match exactly once. The failed-write test covered recovery before play could continue. This is local evidence for a simulated season. A public build with these changes and evidence from the actual player reports are still required.

## When one club drops out

The [saved examples](../src/test/fixtures/laLigaTiedClubs.json) include only the 67 groups that finished level on points in the 22 campaigns from 2004-05 through 2025-26. For each season obtain the Football-Data CSV by replacing 1011 in [the 2010-11 file](https://www.football-data.co.uk/mmz4281/1011/SP1.csv) with the two years. Each record has the SHA-256 of the original CSV. Each tied club has its overall points, goals for and goals against. The 194 meetings are stored with the home team first. The order of the teams in each example comes from the [existing standings ledger](../scripts/data/leagueSeasons/la-liga.json), with the 2010-11 reconstruction above. The [test](../src/test/clubManagerSpanishTable.test.tsx) reverses that order before asking the game to settle each tie.

All 8,360 matches yielded the expected 440 positions with either comparison. Those results alone could not distinguish the rules. The [manager check](../scripts/qa/clubManagerSpanishTable.mjs) generates 380 games each for 2,500 alternative seasons with the 2010 field. It calculates each table independently from both home and away games, then rechecks it against the production engine. There are 1,628 seasons with at least one group of three or more. Rechecking reduced groups changes the order in 196 seasons, the champion in three and the set of teams in the top four in eleven. These counts are for a deliberately even strength field. They do not estimate the frequency of these events in play.

| Generated season | Points | First comparison | Second comparison | Consequence |
| --- | ---: | --- | --- | --- |
| 255 | 67 | Barcelona and Málaga have 7 each, Mallorca have 3 | Barcelona beat Málaga 1-0 and draw 1-1 | Barcelona win the league. Málaga finish second. |
| 568 | 57 | Sevilla and Valencia have 7 each, Espanyol have 3 | Sevilla beat Valencia 3-2 and draw 2-2 | Sevilla finish fourth. Valencia finish fifth. |

Each case uses an actual completed 2010 manager season for the cup and squad with the league results and table replaced by the controlled season before review. In the first case, Málaga had a better goal difference across the three clubs. Once Mallorca drop out, only Barcelona's games against Málaga count. The second case changes a European place in the same way. The checks reopen both reviews and advance into a fresh season, checking the stored finish, trophy count, group entry and new results ledger. Earlier rules give Barcelona second and Sevilla fifth. The older saves keep that order.

A separate check uses only matches played by the engine. Managing Arsenal from 2005, Levante from 2010, Barcelona from 2015 and Real Madrid from 2020 for three years each covered 4,560 league fixtures and 29 tied groups. For the first manager, La Liga is a foreign league. Each line and place was independently reconstructed from the saved home and away scores. The existing Italian 2005 fallback uses overall goal difference. Both the older and new Spanish rules leave that choice intact.

During a manager season, incomplete head-to-head results give a provisional order on overall goal difference and goals scored. An exact remaining tie in Club Manager still uses alphabetical order. Soccer Career applies head-to-head at the end of the league and can send a material tie to a neutral playoff. The details in each game come from the saved matches. They do not add a new copy of the results to the save.
