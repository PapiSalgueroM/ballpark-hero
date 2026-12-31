# Historical Ligue 1 seasons

## What the source check covers

The [season ledger](../scripts/data/leagueSeasons/ligue-1.json) records the league sources, their names for each club and where the tables disagree. The [audit](../scripts/qa/frenchSeasons.mjs) checks all 414 club entries from 2005-06 through 2025-26 against Soccer Career, including opponents with no playable profile. All 80 starting clubs in the 2005, 2010, 2015 and 2020 Club Manager worlds matched the appropriate top division. A match to an opening field says nothing about a club's later results or squad.

These fields imply 7,657 games over 21 seasons when counting double round robins except for the one shortened season. The interrupted year, 2020-21 and 2021-22 have match-by-match checks, as do the separate 2022-23 through 2024-25 comparisons below. In 2025-26 the LFP and RSSSF tables have Toulouse ninth and Lorient tenth. The ESPN snapshot in the ledger omitted a game for Toulouse and Nantes. Use the two complete tables for those positions.

## Season boundaries

| Season | Reference | What to check in a save |
| --- | --- | --- |
| 2005-06 to 2018-19 | 20 clubs, 38 league games per club | Home and away against the other 19. The field must match the selected year at kickoff. |
| 2019-20 | 20 clubs, 279 games, final order by points per game | Paris and Strasbourg each played 27. The other 18 played 28. No return fixture at Strasbourg and no relegation playoff. |
| 2020-21 | 20 clubs, 38 games | Lens and Lorient came up, Amiens and Toulouse went down. A career continuing an alternate season must retain its own outcomes. |
| 2022-23 | 20 clubs, 38 games, four down and two up | AC Ajaccio, Angers, Auxerre and Troyes departed in the original tables. Metz and Le Havre came in. Simulated results must decide the four departures in a played season. |
| 2023-24 to 2025-26 | 18 clubs, 34 games | The two missing league positions cannot enter the fixture draw. Keep the actual managed club and player contracts recoverable through relegation. |

## Short season

Checked the [RSSSF final ranking and fixture log](https://www.rsssf.org/tablesf/fran2020.html) against [Football-Data's France results](https://www.football-data.co.uk/mmz4281/1920/F1.csv) on 22 December 2026. Every home team, away team, date and full-time score agreed. Three games from rounds 12, 15 and 16 were played on 15 January. The last played date was 8 March. Strasbourg against PSG was never played. Count no appearances, points or goals for that fixture.

Recomputing the 279 games reproduced all 20 final rows for games, wins, draws, losses, goals scored, goals conceded and points. For example, Strasbourg finished tenth with 38 points in 27 games, above Angers with 39 from 28. Nice and Reims ended level on 41 in 28 each. The final ranking gives Nice fifth on their two meetings. Points per game alone cannot distinguish those two.

The [test fixture](../src/test/fixtures/french2019.json) contains one record per played game, ordered by date. Each row holds the local calendar date, original round, two club names and two goal counts with the home side first. Never load the real goals as simulated results.

Run the audit from the repository root. The optional regeneration compares independent downloads with the checked-in data. The UTF-8 conversion below matches the source used here.

```sh
node scripts/qa/frenchSeasons.mjs
curl --compressed -fsSL https://www.rsssf.org/tablesf/fran2020.html | iconv -f ISO-8859-1 -t UTF-8 > fran2020.html
curl --compressed -fsSL https://www.football-data.co.uk/mmz4281/1920/F1.csv > F1.csv
python3 -B scripts/qa/french2019.py fran2020.html F1.csv | cmp - src/test/fixtures/french2019.json
```

The converted log had SHA-256 `5c0ef040ffeeec434ebcde35d342e8d262940b2f5bb2e450d8810a62e2ea0d81`. The CSV had SHA-256 `bda566f6aea24bc2f08cceac8f7d6c81d7f9c64cfda9fdae7eb9be2b84dddd2a`.

## Gameplay checks in batch 61

New historical Soccer Career saves use the [season fields](../src/data/ligue1Seasons.ts). The games use the previous season for strength and prefer a completed table in the save. Newly promoted sides without a prior finish use the base rating. A club without a career profile can appear as an opponent. Each summer through 2025 starts with that year's recorded participants, even when the results in the save differ. The 2026 career world has its own starting clubs.

For 2019-20, [the calendar](../src/lib/ligue1ShortSeason.ts) holds 29 groups of dates. Advancing the player by one appearance opportunity settles the other games in the same group and any intervening weeks off. The final advance also settles the remaining March games if the player's club finished in February. Every fixture keeps the original date and round. The last PSG game was on 29 February. The club did not play at Strasbourg in March. The player's award review uses the dates of their own games.

Only the final table switches to points per game. Compare exact fractions before rounding for display. When clubs are level, compare head-to-head points only if everyone in that group played both legs. The game then uses overall goal difference and goals scored. The [player tests](../src/test/soccerCareerHistoricalLigue1.test.tsx) and the manager audit feed the published results through both ranking functions. All 20 places agreed. The alternative order using total points put Angers tenth. Only the test input includes the original scores.

In new, unedited historic Club Manager saves, all 29 league weeks run, including weeks when the manager's club has no match. Keep the January window after the first 19, preserve domestic and European cup entries, and keep every club in the saved world. For an alternate field, clubs with an original slot keep it. Other clubs take the empty slots in name order. The calendar explains that mapping. Its dates are simulated. The last nine unplayed rounds add no games. Prior saves retain the original schedule and standings rules.

Run the checks from the project root.

```sh
node scripts/qa/historicalPremier.mjs --ligue-1
node scripts/qa/frenchSeasons.mjs --career
node node_modules/vitest/vitest.mjs run src/test/soccerCareerHistoricalLigue1.test.tsx
```

- The player audit completed 21 individual seasons, 7,657 games, 21 summer transitions and 338 save reads. A further career starting in 2017 had a severe injury that season, then nine completed leagues through 2026 and 132 save reads. All 315 club fixtures and 17 meetings with Marseille were recoverable. The checks include returning to 38 games in 2020 and dropping to 34 in 2023.
- In the manager audit PSG, Angers and Real Madrid each ran from 2015-16 through 2020-21. PSG played 38, 38, 38, 38, 27 and 38 games in each world. Angers played 28 in the interrupted season. Reloading after the January games kept all three scores. The French league finished with 279 unique results, total goals for equal to total goals against and two clubs on 27 games. All 20 job profiles agreed with the final standings at home and abroad.
- The historical comparison in `clubManagerEraLists.mjs --long` still uses its original rules. Its ten-season PSG run counts 380 games. It remains a check for older saves.

## Browser checks

On local build `index-xh3x0c4L.js`, [the browser replay](../scripts/qa/frenchSeasonBrowser.mjs) resumed two actual engine saves at 320 by 568 with touch and 1,366 by 840 with keyboard. PSG's finished player table showed 27 games and a points average. Selecting the rescheduled week showed the three fixtures with their January dates. The saved player state stayed byte-for-byte identical. The manager's table reopened after week 21 of 29. Its 20 rows, 200 recorded results and week pointer survived inspection. Neither table needed horizontal page scrolling.

Use a loopback build and set `PORT` to its port. These scripts block outside requests.

```sh
node scripts/qa/historicalPremier.mjs --ligue-1 --browser
node scripts/qa/frenchSeasons.mjs --browser
node scripts/qa/gameOpening.mjs
```

## Remaining work

The [summer 2023 checks](#summer-2023-in-club-manager) cover the smaller top division, contracts, a summer job and one transfer. [Five midseason appointments](#joining-a-french-club-immediately) now preserve all recorded results within the French leagues. Appointments across national borders remain open. The [summer 2024 checks](#playoffs-in-club-manager-batch-63) cover the return of the playoff and the reduction of Ligue 2 to 18 teams.

New Soccer Careers use [actual 2020/21 dates](SOCCER-ACCEPTANCE.md#french-fixtures-in-date-order-batch-253) as well as the [2003/04](#playing-ligue-1-in-200304), [2004/05](#playing-ligue-1-in-200405), [2005/06](#playing-ligue-1-in-200506), [2006/07](#playing-ligue-1-in-200607), [2007/08](#playing-ligue-1-in-200708), [2008/09](#playing-ligue-1-in-200809), [2009/10](#playing-ligue-1-in-200910), [2010/11](#playing-ligue-1-in-201011), [2011/12](#playing-ligue-1-in-201112), [2012/13](#playing-ligue-1-in-201213), [2013/14](#playing-ligue-1-in-201314), [2014/15](#ligue-1-in-201415), 2015/16, [2016/17](#ligue-1-in-201617), [2017/18](#league-source-check-for-201718), [2018/19](#ligue-1-and-the-cup-in-201819), 2019/20, [2021/22](#league-source-check-for-202122), [2022/23](#league-source-check-for-202223), [2023/24](#league-source-check-for-202324), [2024/25](#dated-202425-ligue-1-and-survival-playoff) and [2025/26](#dated-202526-ligue-1-and-survival-playoff) schedules. Older saves without the new flags retain their fixture order. The [2020/21 cup](SOCCER-ACCEPTANCE.md#spring-cup-in-france-batch-254) starts in the last 16. The 2016/17, 2018/19, [2020/21](#soccer-career-survival-playoff-in-202021) and [2021/22](#soccer-career-survival-playoff-in-202122) playoffs are playable for the club in 18th. The [2023/24 playoff](SOCCER-ACCEPTANCE.md#ligue-1-with-18-clubs-batch-261), [2024/25 playoff](#dated-202425-ligue-1-and-survival-playoff) and [2025/26 playoff](#dated-202526-ligue-1-and-survival-playoff) are playable in 16th. Each cup in [2003/04](#playing-the-200304-french-cup), [2004/05](#playing-the-200405-french-cup), [2005/06](#playing-the-200506-french-cup), [2006/07](#playing-the-200607-french-cup), [2007/08](#playing-the-200708-french-cup), [2008/09](#playing-the-200809-french-cup), [2009/10](#playing-the-200910-french-cup), [2010/11](#playing-the-201011-french-cup), [2011/12](#playing-the-201112-french-cup), [2012/13](#playing-the-201213-french-cup), [2013/14](#playing-the-201314-french-cup), [2014/15](#playing-the-201415-french-cup), 2015/16, 2016/17, [2017/18](#cup-source-check-for-201718), 2018/19, [2021/22](#cup-source-check-for-202122), [2022/23](#cup-source-check-for-202223), [2023/24](#cup-source-check-for-202324), [2024/25](#the-202425-cup-between-playoff-legs) and [2025/26](#the-202526-cup-before-both-playoff-legs) also starts in the last 16 for new dated careers. Other player playoff years, earlier promotion formats and earlier European qualifying formats still need work. The 2019-20 emergency rule was checked against the published order. More complex hypothetical ties involving three or more clubs remain unverified. Published report checks and the eleven completion criteria remain open.

## Checking both divisions across summer 2023

The [comparison](../scripts/qa/frenchTransition.py) builds a [test fixture](../src/test/fixtures/frenchTransition.json) from 1,445 CSV entries and one missing administrative result. It covers 380 first-division and 380 second-division matches in 2022-23, then 306 and 380 in 2023-24. Each row holds the club, its final record and all home scores in table order. The diagonal is empty. All 78 records are recomputed from the scores, including a separate points adjustment. The game does not import these results.

The [2022-23](https://www.rsssf.org/tablesf/fran2023.html) and [2023-24](https://www.rsssf.org/tablesf/fran2024.html) tables identify the promoted and relegated clubs. The four Football-Data files confirm the change of membership. The next Ligue 1 had the previous top 16 plus Le Havre and Metz. All four relegated clubs played in Ligue 2. Sochaux's demotion kept Annecy in the second division. Concarneau and Dunkerque arrived from the third division. The recorded points adjustments include three points off Saint-Étienne in 2022-23 and one each off Montpellier, Bordeaux and Bastia in 2023-24. An administrative ruling belongs to that club in that historical comparison. Do not apply it to an unrelated player or a substitute club.

Two decisions need special handling.

- On [12 June 2023](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-12-juin-2023), the LFP ruled that Bordeaux lost the match against Rodez and assigned a one-point penalty for the following season. The decision gives no numeric score. Football-Data lists 0-1. That produces 28 goals against Bordeaux and 39 scored by Rodez, as in the [alternative table](https://en.wikipedia.org/wiki/2022%E2%80%9323_Ligue_2#League_table). RSSSF gives 30 and 41. The test preserves both comparisons and checks that the order of all 20 sides is identical. Use the CSV result for the test fixture. The ESPN snapshot gave Bordeaux 37 games.
- The [22 May 2024 ruling](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-22-mai-2024) confirms Troyes lost the home match against Valenciennes. The 379-row CSV omits this fixture. The [ESPN match feed](https://site.api.espn.com/apis/site/v2/sports/soccer/fra.2/scoreboard?dates=20240503) shows 0-0. Both [ESPN's standings](https://site.api.espn.com/apis/v2/sports/soccer/fra.2/standings?season=2023) and RSSSF give Troyes 42-50 and Valenciennes 26-54. The other 37 games give 42-49 and 25-54. Only 0-1 reconciles both the standings and the ruling. The check refuses any other missing game or total.

The 2023-24 manager table test uses the original 18 clubs. Metz and Lorient each had 29 points and a goal difference of minus 23. Metz won 3-2 at Lorient and lost 1-2 at home. The three away goals put Metz into the playoff above Lorient. The previous manager sort put Lorient ahead on goals scored. The [new historical rule](../src/lib/ligue1Meetings.ts) uses the completed head-to-head results in new 2022-25 seasons. Already saved worlds keep their old rule.

The 2005 field has four overlaps with 2022-23 Ligue 2. The 2010, 2015 and 2020 fields each have five. Metz is already in the 2005 and 2020 top flights. The opening comparison checks every club in each field and each replacement slot.

To reproduce the comparison, download the sources into an empty temporary directory and pass its path to the script. This run used the sources as read on 22 December 2026.

```sh
data=$(mktemp -d)
for year in 2023 2024; do
  curl --compressed -fsSL "https://www.rsssf.org/tablesf/fran$year.html" -o "$data/$year.html"
done
for year in 2223 2324; do
  for league in F1 F2; do
    curl --compressed -fsSL "https://www.football-data.co.uk/mmz4281/$year/$league.csv" -o "$data/$year-$league.csv"
  done
done
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Ligue_2' -o "$data/wiki"
curl --compressed -fsSL 'https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-12-juin-2023' -o "$data/ruling"
curl --compressed -fsSL 'https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-22-mai-2024' -o "$data/r24"
curl --compressed -fsSL 'https://site.api.espn.com/apis/v2/sports/soccer/fra.2/standings?season=2023' -o "$data/espn2.json"
python3 -B scripts/qa/frenchTransition.py "$data" | cmp - src/test/fixtures/frenchTransition.json
```

## Summer 2023 in Club Manager

Batch 62 applies to new unedited historical worlds with the connected leagues and French calendar enabled. Existing saves keep their scheduled games and rules. No migration is needed.

The [opening field](../src/lib/clubManagerFrenchMovement.ts) keeps every incumbent in its saved division. It starts the lower division with the actual 2022-23 Ligue 2 members who are absent from that top flight. Vacant places go to clubs from the 2022-23 Ligue 1 field missing from both divisions, in alphabetical order. The algorithm never uses their final position for selection, strength or the draw. New arrivals have generated squads. Their identities include the world, club, position and birth year. Clubs already in the career retain their players and their ownership records.

This produces **a simulated second division**. It cannot reproduce the exact 2022 field in a career that kept Metz in the top flight. The game records both meetings for every pair, [reconstructs the table](../src/lib/clubManagerLeagueFinish.ts) including any financial decision, and uses the saved results. With a missing visit or inconsistent line, the season review warns the player and the summer action leaves the original season intact.

- The top 16 stay up. First and second in Ligue 2 join them for 34 league matches apiece.
- Four clubs drop into Ligue 2. Its bottom four leave the two playable divisions. Concarneau and Dunkerque enter from the third tier. This uses the two actual entrants, with no third-tier simulation.
- The [fixture test](../src/test/clubManagerFrenchMovement.test.ts) gives Le Havre and Metz promotion on the real scores. The sporting cut puts Annecy down. The historical administrative decision instead removed Sochaux. The test checks that distinction. Swapping the entire sets of results of Metz and Bordeaux, then Nantes and Auxerre, changes both boundaries in the game.
- Ligue 2 jobs open after this first transition. The batch 62 edition keeps that division at 20 and uses two direct exchanges in later summers. Careers saved in that edition retain those rules. New historical starts use the playoff edition below.

### Career checks in batch 62

The [career audit](../scripts/qa/frenchMovement.mjs) starts with actual opening squads and plays the regular calendar without changing the year, scores or player ages. Disabled sackings let the same manager stay through poor seasons. Registration uses the game's suggested squad. Short contracts are renewed where the club can afford them. Each career reopens before and after the summer. The audit checks each young returning player under contract by ID, name and remaining years. It also checks the totals in both French divisions, their distinct membership alongside both German leagues and the destination in the budget forecast.

| Manager | First season | Seasons | Manager league games | Summer 2023 |
| --- | --- | ---: | ---: | --- |
| Dijon | 2020 | 5 | 190 | 19th, relegated |
| PSG | 2020 | 5 | 182 | 1st, stayed up |
| Real Madrid | 2020 | 5 | 190 | Both French tables in the background |
| Angers | 2015 | 10 | 366 | 13th, stayed up |
| Nantes | 2005 | 20 | 750 | 20th, relegated |
| Bordeaux | 2010 | 15 | 560 | 20th, relegated |

These six careers cover 60 seasons and 2,238 league games. The clause run renewed one contract apiece at Dijon and PSG before the 2022-23 matches. Dijon's relegation activated the reduced wage and exit price for the summer. PSG kept the agreed full wage with no exit price. Without the optional renewal, Dijon came second the next season and went back up. With it, they finished sixth and then first. These are separate simulations.

The 2015 PSG comparison plays three ten-season saves. The original edition schedules 380 league matches. The interrupted season alone removes 11. The smaller top division removes four more in each of the last two seasons, giving 361. The linked career buys a player from Rodez and verifies exclusive ownership, ID and contract length across the next two summers. A separate branch takes the Valenciennes job with 24 players. Removing a single Ligue 2 score prevents the summer from changing a byte of the closing state.

```sh
node scripts/qa/frenchSeasons.mjs --movement --clauses --long
node scripts/qa/frenchSeasons.mjs --compare
PORT=4173 node scripts/qa/frenchSeasons.mjs --movement --browser
PORT=4173 node scripts/qa/clubManagerEraStarts.mjs
```

Local build `index-9CXMIqot.js` reopened both French tables halfway through 2022-23 and 2023-24 for the same Dijon career at 320 pixels with touch and 1,366 pixels with keyboard. The test checks every name against the saved field, the round count, the highlighted drop places and the return to the manager's own division. Browsing preserved the current week, squads, scores, table and membership. The four opening jobs were also started in the browser, saved, reloaded and resumed. These checks use disposable local storage with external requests blocked. In the first run, starting the browser midway consumed the simulator's random draws. Dijon finished 20th and the other clubs at both boundaries changed. The browser now runs outside the seeded stream. The repeat matched the engine-only finish of 19th and all six clubs in the exchange.

### Evidence for summer 2024

The [playoff audit](../scripts/qa/frenchBarrage.py) checks the [RSSSF table](https://www.rsssf.org/tablesf/fran2024.html) against the ESPN games. The existing historical transition and these references are separate. No playoff result gets copied into a user's save.

| Date | Match | Result |
| --- | --- | --- |
| 21 May | [Rodez vs Paris FC](https://www.espn.com/soccer/commentary/_/gameId/702621) | 2-2, Rodez won 3-2 on penalties |
| 24 May | [Saint-Étienne vs Rodez](https://www.espn.com/soccer/match/_/gameId/702622) | 2-0 |
| 30 May | [Saint-Étienne vs Metz](https://www.espn.com/soccer/match/_/gameId/702711) | 2-1 |
| 2 June | [Metz vs Saint-Étienne](https://www.espn.com/soccer/commentary/_/gameId/702712) | 2-1 after regulation, 2-2 after extra time, 4-3 on aggregate to Saint-Étienne |

RSSSF labels the first game as going to extra time. In the match timeline the second half ends at sequence 103 and penalties start at 104 with the clock at 90 minutes. Use direct penalties there. The return leg in Metz does show both periods of extra time. The second ends at 120 minutes.

All 612 scores in the 2024-25 Football-Data files reconstruct the [36 published records](https://www.rsssf.org/tablesf/fran2025.html). Red Star and Martigues came up. Troyes kept a place after Bordeaux's administrative demotion. The audit checks this administrative decision separately. In a simulation Bordeaux can survive and Troyes can be relegated on the field.

```sh
data=$(mktemp -d)
for date in 20240521 20240524 20240530 20240602; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=$date&limit=500" -o "$data/$date-all.json"
done
for match in 702621 702712; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$match" -o "$data/$match.json"
done
curl --compressed -fsSL https://www.rsssf.org/tablesf/fran2025.html -o "$data/2025.html"
for league in F1 F2; do
  curl --compressed -fsSL "https://www.football-data.co.uk/mmz4281/2425/$league.csv" -o "$data/2425-$league.csv"
done
python3 -B scripts/qa/frenchBarrage.py "$data"
```

## Playoffs in Club Manager, batch 63

New, unedited historical careers carry `historicalFrenchPlayoffs: 1` with the French calendar and league memberships. Older careers keep the rules saved at creation. The first season with playoffs is 2023-24, when Ligue 1 has 18 clubs and Ligue 2 has 20. [The draw](../src/lib/clubManagerFrenchRace.ts) reconstructs the points, goals, wins, draws and losses from 306 top-flight and 380 second-division matches. The first two in Ligue 2 go up. Fourth hosts fifth and the winner plays away at third. A draw in either game goes straight to penalties. The winner hosts Ligue 1's 16th first. Only the second leg can go to extra time. Away goals never break a playoff tie.

Four clubs leave Ligue 2 and Martigues and Red Star FC enter, bringing it down to 18. A manager who goes down keeps the job, unless dismissed, and can take that team back up. From 2024-25 there are 306 games apiece in the top two leagues and 272 in National. The top two in National go up, with the bottom two in Ligue 2 going down. National's third club hosts the 16th club in Ligue 2 first. Both legs use the same scoring rules as the Ligue 1 playoff. A simultaneous German playoff keeps its own participants and results.

The [National field](../src/lib/clubManagerFrenchMovement.ts) is a simulation. Keep the four departures from 2022-23 plus the latest four relegated clubs. Add nine clubs from the 2024-25 field that have no place elsewhere in this save. Alphabetical selection is independent of future results. The [source audit](../scripts/qa/frenchBarrage.py) checks the 17 records of 32 games, the one-point Rouen deduction and both legs between Boulogne and Clermont. Clermont won 4-3 on aggregate. Boulogne's later administrative promotion does not override a result in this world.

The lowest division has 34 rounds with two byes. It uses points, goal difference, goals scored and name for ties. There is no fourth division, financial expulsion or automatic import of the next year's field. Missing archival players and simulated squads remain a limitation. New rivals use generated players, with a distinct name suffix for the expanded group. Matchday cover can fill an incomplete historical eleven without making the extra players available on the transfer market.

### Career and replay checks

| Start | Club | Full seasons | League games | Observed path |
| --- | --- | ---: | ---: | --- |
| 2005 | Nantes | 21 | 776 | Two seasons in National |
| 2010 | Bordeaux | 16 | 586 | Two seasons in National |
| 2015 | Angers | 11 | 396 | Third in Ligue 2 and up through the playoff |
| 2020 | Dijon | 6 | 220 | 16th in Ligue 1, down in the playoff and third in Ligue 2 the next season |
| 2020 | PSG | 6 | 216 | Watched both playoffs from Ligue 1 |
| 2020 | Real Madrid | 6 | 228 | Completed the French seasons from Spain |

The [career runs](../scripts/qa/frenchPlayoffCareer.mjs) disable dismissals and renew eligible expiring contracts. They check all three memberships, retained contracts, the summer forecast and save recovery at the end of each season. The six starts cover 66 seasons with 2,422 league matches. Those totals exclude the controlled copies below. After enabling background player records, repeating these six careers produced identical logged summaries, including final ranks and playoff winners in 2023-24 to 2025-26 and career league match counts. This comparison does not claim every individual event was identical.

- Rebuild the standings in disposable copies just before the final round. Fourth and fifth each reach the final, lose in round one and play a shootout in different runs. The tests stop on skipped dates too, so they cannot play the first tie before branching. A relegated Dijon plays 32 league matches in National, has two byes and enters the two-leg playoff as the lower seed.
- Dismiss the manager in week 13 and take Martigues into the next season. Repeat after Dijon's first leg in week 53 and join PSG. Neither move writes to the original save. The clubs finish their own fixtures without awarding those matches to the dismissed manager.
- Force Bayern Munich into the German playoff. The manager plays Union Berlin at home and away while France finishes separately. A summer move after dismissal is distinct from an immediate appointment during a season.
- The [rule tests](../src/test/clubManagerFrenchRace.test.ts) reconstruct 686 results and all four 2024 playoff scores, exercise simultaneous promotion and survival, and reject incomplete records, inconsistent totals, illegal tiebreaks and duplicate memberships.

```sh
node scripts/qa/frenchSeasons.mjs --barrage
node scripts/qa/frenchSeasons.mjs --barrage --long
node scripts/qa/frenchSeasons.mjs --barrage --fixtures
node scripts/qa/frenchSeasons.mjs --barrage --german
PORT=4173 CHROME_PATH=/usr/bin/chromium node scripts/qa/frenchSeasons.mjs --barrage --playoff-browser
```

The first local production build, `index-C1ogb0TP.js`, reopened both French playoffs between legs on 320-pixel touch and 1,366-pixel keyboard layouts. The [table checks](../scripts/qa/frenchSeasonBrowser.mjs) compared both venues, the National aggregate, all three divisions and the places highlighted for each playoff. All four new historical starts, both older French tables and the interrupted PSG season reopened. The [career harness](../scripts/qa/frenchPlayoffCareer.mjs) also rejected a missing or altered first leg, duplicate return fixture, changed opponent, incorrect opening winner, missing bracket and duplicate log entry.

### Joining a French club immediately

A reproducible case in 2023-24 exposed a data loss problem before this change. With Dijon at week 20, the game had saved 140 Ligue 2 scores and 117 Ligue 1 scores. A copy taking an Amiens job used to redraw 137 of the Ligue 2 scores, add ten and change all 117 Ligue 1 results. Taking AC Ajaccio instead redrew 137 and 110 respectively. Each original slot remained intact until the switch was committed.

The [handover](../src/lib/clubManagerGermanAppointment.ts) now reads each division’s own completed rounds. It validates the fixture order and checks the home and away scores against each row. It carries the previous club's schedule into the background and preserves the existing cup bracket. It also reuses the other eight results on a National bye. A missing result leaves the immediate job unavailable and the summer choice open. Switching between countries and competitions outside these saved leagues needs separate testing.

When a new historical manager is based in France, the background divisions record scorers, assists and clean sheets from their first fixtures. Old scores without individual records cannot establish player totals for awards. The five jobs compared 183, 218, 187, 185 and 175 player records, including their names, clubs, positions and full totals. Earlier appearances and match ratings are still estimates. The game tells the manager which figures are estimates.

The [controlled offer checks](../scripts/qa/frenchAppointments.mjs) begin with the same seeded 2020 Dijon career. Only the job offer answer is forced to compare choices from exactly the same week. Each check removes a score on a damaged copy. On the valid copy it compares the original and inherited schedules, every recorded score, the corresponding standings, the cup records, and the league matches left. Each manager completes the season and starts the next after reloading.

| Year and week | New job | Division | Matches played by club | Scores retained across French leagues |
| --- | --- | --- | ---: | ---: |
| 2023-24 week 20 | Amiens | Ligue 1 | 13 | 257 |
| 2023-24 week 20 | AC Ajaccio | Ligue 2 | 14 | 257 |
| 2024-25 week 19 | Amiens | Ligue 1 | 13 | 338 |
| 2024-25 week 19 | Angers | Ligue 2 | 13 | 338 |
| 2024-25 week 19 | AC Ajaccio | National | 12 with an opening bye | 338 |

The [browser replay](../scripts/qa/frenchAppointmentBrowser.mjs) submits an application with fixed decision draws, then plays until the reply arrives. This is one round later than the controlled move. On the second local build `index-CTSErISE.js` (SHA-256 `f7056d8068a603223a30d8974db4eea1ab3f96a1891c0b25726193679b32566c`), both the 320-pixel Inbox and 1,366-pixel Manager panel showed Amiens on 22 points from 14 games and the correct Coupe de France status. Join now carried both tables over. The scores, cup bracket, squad, league order and week survived a reload and Resume Career.

```sh
node scripts/qa/frenchSeasons.mjs --barrage --appointments
PORT=4173 CHROME_PATH=/usr/bin/chromium node scripts/qa/frenchSeasons.mjs --barrage --switch-browser
```

## Jobs between France and Germany, batch 64

In the 2024-25 Dijon and Bayern Munich saves, 572 league results were already visible in France and Germany at week 19. Replaying the new club’s season on appointment changed between 540 and 546 of them, even when the total number of fixtures was right. The baseline used separate disposable copies of both careers. The [replay](../scripts/qa/internationalMove.mjs) starts them again from 2020. The five moves on those earlier saves retained all 572 league scores after the fix.

The [handover](../src/lib/clubManagerGermanAppointment.ts) now checks each completed match against the right home and away clubs, table, points and fixture order. Each division keeps its own completed round. Starting in 2022-23, historical saves with the linked French and German systems track individual league credits across both countries from the first game. A move into a league without past player records starts the award ledger late. The game keeps the previous scores and discloses the missing history in the offer.

The [other domestic cup](../src/lib/clubManagerLinkedCups.ts) has its own simulated last 16, keyed by country, world and season. Jobs do not influence its draw. A club outside the draw or already eliminated cannot enter by hiring a manager. The competition the manager leaves keeps playing. A missing competition in a pre-change save gets a simulated draw and earlier ties without individual credit. A damaged bracket, incompatible season, inconsistent goal ledger or missing league score instead blocks immediate acceptance. The summer option remains available. These are simulated cups from the last 16, with no claim of complete historical early rounds.

### Two dates for the quarter-final

In the 2023-24 test Dijon had played 15 Ligue 2 rounds and its cup quarter-final. Germany had played 13 rounds and would ordinarily have the quarter-final after round 14. Going the other way, Bayern’s game had reached 14 league rounds with the cup still to play, while Ligue 2 had played 16. Both offers were visible and both failed when accepted. The new club’s calendar now moves the cup across the adjacent league date only where necessary. No extra league game or cup tie is played. The Dijon to Munich move also checks all 80 scores already visible in the first five Champions League matchdays against the new club’s group results.

| Season | From | To | Saved league scores | Scores changed before fix | Incoming players with records |
| --- | --- | --- | ---: | ---: | ---: |
| 2023-24 | Dijon | Bayern Munich | 501 | Move blocked | 189 |
| 2023-24 | Bayern Munich | AC Ajaccio | 538 | Move blocked | 214 |
| 2024-25 | Dijon | Bayern Munich | 572 | 546 | 183 |
| 2024-25 | Dijon | Bochum | 572 | 545 | 192 |
| 2024-25 | Bayern Munich | Bordeaux | 572 | 541 | 186 |
| 2024-25 | Bayern Munich | Amiens | 572 | 543 | 186 |
| 2024-25 | Bayern Munich | AC Ajaccio | 572 | 540 | 175 |

On local `index-4F9m8QLQ.js` the [browser checks](../scripts/qa/frenchAppointmentBrowser.mjs) applied, waited for the reply and accepted at 320 pixels from the Inbox and at 1,366 from Manager. Both paths showed Bayern Munich on 36 points from 16 games and Bordeaux on 23 from 15. Each checked both tables and cups, then reloaded and resumed the career. These live applications come through later than the controlled offers in the table.

The tests branch on the same week by setting just the application response. At handover they compare the league records in both directions, including assists and clean sheets. In all seven branches every earlier league score survived to summer, every club played each opponent home and away, both finals completed with reconciled goal totals and the new year opened with a fresh cup. The 1,325 incoming records are counted per move. The six continuous careers from batch 63 matched their earlier summaries across all 66 seasons and 2,422 league games. This check compares the reported standings, playoff winners and match counts, without certifying every decision in each career.

```sh
node scripts/qa/frenchSeasons.mjs --international-move --offset
node scripts/qa/frenchSeasons.mjs --international-move
PORT=4173 CHROME_PATH=/usr/bin/chromium node scripts/qa/frenchSeasons.mjs --international-move --browser
```

## Playoff sources from 2016/17 through 2025/26

The [historical audit](../scripts/qa/frenchSurvivalHistory.py) compares ten [RSSSF archives](https://www.rsssf.org/tablesf/fran2021.html#1prorel) with 30 ESPN match feeds and the existing Ligue 1 fields. Run it against local copies using the commands below. It checks dates, home and away sides, goals and shootout totals. The team from Ligue 1 hosts the second leg. The audit checks its league position and follows the actual winners of the earlier rounds. All seven playoff winners through spring 2025 appear in the following Ligue 1 field, with the losing club absent. This is source evidence for future career play.

| Spring | Ligue 1 side | Opponent | Dates | Check |
| --- | --- | --- | --- | --- |
| 2017 | Lorient | Troyes | 25 and 28 May | No preliminary rounds |
| 2018 | Toulouse | Ajaccio | 23 and 27 May | Ajaccio hosted the first leg in Montpellier |
| 2019 | Dijon | Lens | 30 May and 2 June | Lens won both earlier games away |
| 2020 | None | None | None | Shortened season |
| 2021 | Nantes | Toulouse | 27 and 30 May | Nantes won on away goals |
| 2022 | Saint-Étienne | Auxerre | 26 and 29 May | Auxerre won 5-4 on penalties |
| 2023 | None | None | None | Ligue 1 shrank to 18 clubs |
| 2024 | Metz | Saint-Étienne | 30 May and 2 June | Saint-Étienne won 4-3 after extra time |
| 2025 | Reims | Metz | 21 and 29 May | Metz won 4-2 after extra time |
| 2026 | Nice | Saint-Étienne | 26 and 29 May | Nice won 4-1 |

The [2021 return leg](https://www.espn.com/soccer/match/_/gameId/602829) left the tie at 2-2 after Nantes had scored twice in Toulouse. The [2024 first playoff](https://www.espn.com/soccer/commentary/_/gameId/702621) went straight to penalties at 90 minutes. The RSSSF extra-time label conflicts with the commentary. In 2026, [the 20 kicks](#dated-202526-ligue-1-and-survival-playoff) also followed 90 minutes.

The [2026 return leg](https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=401871813) had a stale 0-0 header. The match log has Nice goals at 62, 81, 87 and 90+2 and a Saint-Étienne penalty at 79. These five events agree with [RSSSF](https://www.rsssf.org/tablesf/fran2026.html#1prorel) and the [season record](https://en.wikipedia.org/wiki/2025%E2%80%9326_Ligue_1). The audit requires the event totals even if the header changes. None of these results determine who wins in a player's save.

```sh
data=$(mktemp -d)
for year in $(seq 2017 2026); do
  curl -fsSL "https://www.rsssf.org/tablesf/fran$year.html" -o "$data/$year.html"
done
python3 -B scripts/qa/frenchSurvivalHistory.py "$data" --dates > "$data/dates.txt"
while read -r day; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=$day&limit=500" -o "$data/$day-all.json"
done < "$data/dates.txt"
for id in 702621 401871813; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$id" -o "$data/$id.json"
done
python3 -B scripts/qa/frenchSurvivalHistory.py "$data"
```

## Soccer Career survival playoff in 2020/21

New dated Ligue 1 careers use the [2020/21 relegation playoff](SOCCER-ACCEPTANCE.md#ligue-1-survival-batch-255). Fourth-placed Grenoble host fifth-placed Paris FC on 18 May. Third-placed Toulouse host the winner on 21 May. The surviving challenger hosts the first leg on 27 May and travels to the club in 18th on 30 May. The saved table has 38 league games. The two playoff games have a separate record.

The [real tie](https://www.espn.com/soccer/match/_/gameId/602829) is a test case. Nantes won 2-1 in Toulouse and lost 1-0 at home. That made it 2-2 overall and 2-1 on away goals. A career uses the actual Ligue 2 seeds and generates its own results. Neither 2021 preliminary finished level. The [regulations check](#soccer-career-survival-playoff-in-202122) confirms the rules called for extra time and then penalties if needed.

## League source check for 2021/22

[The audit](../scripts/qa/french2021.py) matches the date, opponent and score of each completed fixture against [RSSSF](https://www.rsssf.org/tablesf/fran2022.html), [Football-Data](https://www.football-data.co.uk/mmz4281/2122/F1.csv) and [BDFutbol](https://www.bdfutbol.com/es/t/tfra2021-22.html). The 380 games give 38 appearances per club. The eight delayed fixtures include two replays.

| Original match | Date abandoned | Completed replay | Points adjustment |
| --- | --- | --- | --- |
| Nice vs Marseille, round 3 | 22 August 2021 | 27 October, 1-1 | [8 September](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-8-septembre). Two points, one suspended. Nice finish on 66. |
| Lyon vs Marseille, round 14 | 21 November 2021 | 1 February 2022, 2-1 | [8 December](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-8-decembre-2021). One point. Lyon finish on 61. |

The archive counts each replay once and excludes both abandoned games. All 20 records agree with the final table, including Saint-Étienne in 18th on 32 points. New [2021/22 played careers](SOCCER-ACCEPTANCE.md#french-points-deductions-batch-256) follow those dates. Earlier saves keep their fixture order and points.

The table uses all league results through your last completed game. Apply the single point against Nice from 8 September and against Lyon from 8 December before sorting. An October or February replay has its own score. It cannot apply the penalty again. A saved game holds the results and the calendar edition. Reloading calculates the table from those inputs.

```sh
data=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran2022.html' -o "$data/rss"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/2122/F1.csv' -o "$data/F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2021-22.html' -o "$data/bdf"
curl --compressed -fsSL 'https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-8-septembre' -o "$data/nice"
curl --compressed -fsSL 'https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-8-decembre-2021' -o "$data/lyon"
python3 -B scripts/qa/french2021.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/nice" "$data/lyon" --clock | cmp - src/data/frenchCareerCalendar2021.json
python3 -B scripts/qa/french2021.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/nice" "$data/lyon" --results | cmp - src/test/fixtures/french2021.json
python3 -B scripts/qa/french2021.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/nice" "$data/lyon" > "$data/dates.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2021
```

Keep the [results](../src/test/fixtures/french2021.json) in the tests. The playable [schedule](../src/data/frenchCareerCalendar2021.json) carries only club names, dates, pairings and round order. The score-free fixture clock reconstructed 380 games from each of the 20 clubs' perspectives.

## Cup source check for 2021/22

[The cup audit](../scripts/qa/coupe2021.py) checks all 15 ties from the [last 16](https://en.wikipedia.org/wiki/2021%E2%80%9322_Coupe_de_France). It compares the dates, divisions, venues, goals and penalty scores with [RSSSF](https://www.rsssf.org/tablesf/fran2022.html#coupefrance) and the match reports. Versailles could not host at a suitable stadium. Toulouse hosted in January and Nice hosted the semi-final in March.

RSSSF shows extra time for all five shootouts. The ESPN logs record the shootout starting at 90 minutes in each match. Check [Reims](https://www.espn.com/soccer/commentary/_/gameId/626957), [Marseille](https://www.espn.com/soccer/commentary/_/gameId/626959), [PSG](https://www.espn.com/soccer/commentary/_/gameId/626960), [Bergerac](https://www.espn.com/soccer/commentary/_/gameId/630457) and [Nantes](https://www.espn.com/soccer/commentary/_/gameId/631607). Only the [final](https://en.wikipedia.org/wiki/2022_Coupe_de_France_final) provided for 30 minutes of extra time. Nantes beat Nice 1-0 at Saint-Denis on 7 May.

Brest hosted Strasbourg in the league on the day of the final. Neither finalist had a league match that day. Nantes hosted Rennes and Nice hosted Saint-Étienne on 11 May. [The playable cup](SOCCER-ACCEPTANCE.md#coupe-de-france-in-2022-batch-257) keeps 7 May when both finalists are free from 6 through 8 May. Otherwise it uses Wednesday 4 May. That is a scheduling choice for simulated draws. It keeps a rest day on either side without changing a league result. The game shows both dates when this happens.

Only new careers that can reach this season set `historicalCoupe2021`. Earlier dated careers keep their cup draws and progress. No actual scores or winners are stored in the draw. The source test feeds through the original winners to check each subsequent pairing. The career test then plays the same bracket with simulated results. Earlier rounds are outside this playback.

Use the five inputs above, then run the following commands in the same shell.

```sh
python3 -B scripts/qa/french2021.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/nice" "$data/lyon" > "$data/dates.json"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Coupe_de_France' -o "$data/cup"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2022_Coupe_de_France_final' -o "$data/final"
for game in 626957 626959 626960 630457 631607; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$game" -o "$data/event-$game.json"
done
python3 -B scripts/qa/coupe2021.py "$data/rss" "$data/cup" "$data/final" "$data/dates.json" "$data" > "$data/draw.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$data/draw.json" "$data/dates.json"
node scripts/qa/soccerCareerFrenchAcademy.mjs --winter
```

## Soccer Career survival playoff in 2021/22

The [2021/22 playoff](SOCCER-ACCEPTANCE.md#french-playoff-rules-batch-258) is available in new dated careers. Paris FC host Sochaux on 17 May. The winner goes to Auxerre on 20 May. The surviving challenger hosts the 18th club on 26 May and travels for the return leg on 29 May. In [the real season](https://www.rsssf.org/tablesf/fran2022.html#1prorel) the last two games finished 1-1. Auxerre went up on penalties. The game uses the starting clubs and dates only.

Article 519 ter of the [2021/22 LFP regulations, page 117](https://web.archive.org/web/20220525112936id_/https://www.lfp.fr/-/media/Project/LFP/LFP/Documents/R%C3%A8glements/21_22_Reglement_Championnats_France_06_05.pdf?la=fr-FR&hash=3E6D34F4417090D990DB4C6F8F5F1033) matches [the 2020/21 article, pages 114 and 115](https://web.archive.org/web/20211121235735id_/https://www.lfp.fr/-/media/Project/LFP/LFP/Documents/R%C3%A8glements/20_21_Reglement_Championnats_France_31_05.pdf?la=fr-FR&hash=A23E1B7EF2C29EF5C10EAE26D89C9A88). A drawn preliminary game goes to extra time, then penalties. Across the two final legs, away goals count if the total is level. Extra time follows if both sides have the same away tally. Equal scoring in extra time sends the visitor through. A goalless extra period sends the tie to penalties. Germany had already dropped away goals for this season. Neither 1-1 draw alone establishes which rule to use.

[The preliminary game](https://www.espn.com/soccer/commentary/_/gameId/635104) and [the return leg](https://www.espn.com/soccer/commentary/_/gameId/635243) each had a 5-4 shootout for Auxerre after 120 minutes. The preliminary feed lists the first conversion before its shootout marker at the same timestamp. The [check](../scripts/qa/frenchPlayoff2021.py) counts all ten attempts between the end of extra time and the end of the shootout. It checks the two regulation files by hash and compares the entire article using Poppler.

Keep the same source directory as the ten-season playoff audit above.

```sh
curl -fsSL 'https://web.archive.org/web/20220525112936id_/https://www.lfp.fr/-/media/Project/LFP/LFP/Documents/R%C3%A8glements/21_22_Reglement_Championnats_France_06_05.pdf?la=fr-FR&hash=3E6D34F4417090D990DB4C6F8F5F1033' -o "$data/lfp-2022.pdf"
curl -fsSL 'https://web.archive.org/web/20211121235735id_/https://www.lfp.fr/-/media/Project/LFP/LFP/Documents/R%C3%A8glements/20_21_Reglement_Championnats_France_31_05.pdf?la=fr-FR&hash=A23E1B7EF2C29EF5C10EAE26D89C9A88' -o "$data/lfp-2021.pdf"
for id in 635104 635243; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$id" -o "$data/$id.json"
done
python3 -B scripts/qa/frenchPlayoff2021.py "$data" "$data/lfp-2022.pdf" "$data/lfp-2021.pdf"
node scripts/qa/soccerCareerFrenchSurvival.mjs --2021
node scripts/qa/soccerCareerFrenchAcademy.mjs --barrage-2021
```

## League source check for 2022/23

[The schedule audit](../scripts/qa/french2022.py) matches all 380 games to the existing 2022/23 score fixture and club order. It checks each round against [BDFutbol](https://www.bdfutbol.com/es/t/tfra2022-23.html), [RSSSF](https://www.rsssf.org/tablesf/fran2023.html) and [Football-Data](https://www.football-data.co.uk/mmz4281/2223/F1.csv).

One date differs. RSSSF places Lorient vs Lyon on 14 August. [ESPN](https://www.espn.com/soccer/match/_/gameId/639626), BDFutbol and Football-Data record the 3-1 home win on 7 September. It was the sixth game for both clubs, from round two. Round 15 ended on 13 November. Play resumed after the World Cup on 28 December. The last round on 3 June sent four teams down ahead of the smaller division. The source file contains only dates, round numbers and clubs.

```sh
data=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran2023.html' -o "$data/rss"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/2223/F1.csv' -o "$data/F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2022-23.html' -o "$data/bdf"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=20220907&limit=500' -o "$data/sep7.json"
python3 -B scripts/qa/french2022.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/sep7.json" > "$data/dates.json"
```

The [2022/23 player season](SOCCER-ACCEPTANCE.md#ligue-1-world-cup-break-batch-259) uses these dates in new careers. Toulouse vs Lens and Brest vs Nantes remain round 33 even though they were played on 2 and 3 May. Open the table on 11 November and only Lyon and Nice have played 15. The other clubs finish that round over the weekend. The last four places are marked even when sorting by a scoring column. The next season uses the historical 18 clubs, so this does not establish continuity of simulated promotions and relegations.

Run these with the data from the previous step. For browser checks serve a local build with route fallback on port 4173 and use installed Chromium and WebKit.

```sh
python3 -B scripts/qa/french2022.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/sep7.json" --clock > "$data/calendar.json"
cmp "$data/calendar.json" src/data/frenchCareerCalendar2022.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2022
node scripts/qa/soccerCareerFrenchAcademy.mjs --reduction
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2022
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2022 --webkit
```

## Cup source check for 2022/23

The [cup audit](../scripts/qa/coupe2021.py) compares the 15 matches from the last 16 in [RSSSF](https://www.rsssf.org/tablesf/fran2023.html#coupefrance) with [the draw, levels and results](https://en.wikipedia.org/wiki/2022%E2%80%9323_Coupe_de_France). Eleven entrants played in Ligue 1. Annecy, Grenoble, Paris FC and Rodez were in Ligue 2. Vierzon were in the fourth tier and hosted Grenoble on 8 February. The final was at Saint-Denis on 29 April. Toulouse beat Nantes 5-1.

The five shootouts marked as extra time in RSSSF all started at 90 minutes according to the commentary for [Angers](https://www.espn.com/soccer/commentary/_/gameId/663866), [Lyon](https://www.espn.com/soccer/commentary/_/gameId/663867), [Paris FC](https://www.espn.com/soccer/commentary/_/gameId/663864), [Lorient](https://www.espn.com/soccer/commentary/_/gameId/663861) and [Marseille](https://www.espn.com/soccer/commentary/_/gameId/665661). The [final rules](https://en.wikipedia.org/wiki/2023_Coupe_de_France_final) provide for extra time. Lille played AC Ajaccio on the final date. Lyon played the day before and several possible finalists the day after. Alternate finalists need an open date. Keep historical victors only in the source check.

```sh
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Coupe_de_France' -o "$data/cup"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2023_Coupe_de_France_final' -o "$data/final"
for game in 663866 663867 663864 663861 665661; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$game" -o "$data/event-$game.json"
done
python3 -B scripts/qa/coupe2021.py "$data/rss" "$data/cup" "$data/final" "$data/dates.json" "$data" --2022 > "$data/draw.json"
```

The [playable draw](SOCCER-ACCEPTANCE.md#april-in-saint-denis-batch-260) keeps all 15 date slots unless an alternate finalist has a league game on 28, 29 or 30 April. In those cases the final moves to 26 April and shows the original date. This is a simulation choice. The round of 16 draw is fixed. Each winning team takes that bracket position into the next round. Vierzon host any opponent at least two levels above them until the neutral final.

Use the two JSON files above for offline simulation. Serve a local build on port 4173 for the browser checks.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$data/draw.json" "$data/dates.json" --2022
node scripts/qa/soccerCareerFrenchAcademy.mjs --april
node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2022
node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2022 --webkit
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2022
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2022 --webkit
```

## League source check for 2023/24

The [audit](../scripts/qa/french2023.py) checks [RSSSF](https://www.rsssf.org/tablesf/fran2024.html), [BDFutbol](https://www.bdfutbol.com/es/t/tfra2023-24.html) and [Football-Data](https://www.football-data.co.uk/mmz4281/2324/F1.csv) against every home score in the existing test fixture. BDFutbol puts Lens vs Metz on 17 September. The other two sources and [the 19:00 UTC kickoff](https://www.espn.com/soccer/match/_/gameId/677257) confirm 16 September. Eight fixtures ran after a later round had begun. The 18 clubs played 34 games each.

Montpellier vs Clermont was abandoned at 4-2 on 8 October. The [25 October LFP decision](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-25-octobre-2023) took effect immediately. It deducted two points with one suspended, so Montpellier lost one point. The match was ordered replayed behind closed doors. Only the 1-1 on 29 November counts in the real table. New careers use the replay date and the player's result. The point comes off when the table reaches the ruling date.

```sh
data=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran2024.html' -o "$data/rss"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/2324/F1.csv' -o "$data/F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2023-24.html' -o "$data/bdf"
curl --compressed -fsSL 'https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-25-octobre-2023' -o "$data/decision"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=20230916&limit=500' -o "$data/sep16.json"
python3 -B scripts/qa/french2023.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/decision" "$data/sep16.json" > "$data/dates.json"
```

The [2023/24 season](SOCCER-ACCEPTANCE.md#ligue-1-with-18-clubs-batch-261) uses the 18-team clock in new careers. The top 15 stay up. The bottom two go down. The [2024 playoffs](#evidence-for-summer-2024) start with Rodez hosting Paris FC on 21 May. The winner visits Saint-Étienne on 24 May. A draw goes to penalties after 90 minutes in either game. The winner hosts 16th on 30 May and travels on 2 June. If the two-leg score stays level, play extra time and then penalties. There is no away goals rule in the playoff. The league table still compares away goals in head-to-head results. The existing Club Manager rules and the recorded games support this format. An independent check against the full 2023/24 regulation text remains open.

To regenerate the schedule and check each club, use the files from the league source check above. The first command writes a separate file for comparison. Serve the built site locally before the browser checks.

```sh
python3 -B scripts/qa/french2023.py "$data/rss" "$data/F1.csv" "$data/bdf" "$data/decision" "$data/sep16.json" --clock > "$data/calendar.json"
cmp "$data/calendar.json" src/data/frenchCareerCalendar2023.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2023
node scripts/qa/soccerCareerFrenchSurvival.mjs --2023
node scripts/qa/soccerCareerFrenchAcademy.mjs --smaller
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2023 $browser
  node scripts/qa/soccerCareerFrenchSurvivalBrowser.mjs --2023 $browser
done
```

## Cup source check for 2023/24

The [audit](../scripts/qa/coupe2021.py) checks all 15 ties from the [last 16](https://en.wikipedia.org/wiki/2023%E2%80%9324_Coupe_de_France) against [RSSSF](https://www.rsssf.org/tablesf/fran2024.html#coupefrance). It checks the dates, clubs, divisions, goals, penalty scores and who advanced. The PSG vs Nice quarter-final took place on 13 March, after the other three in February. The [final](https://en.wikipedia.org/wiki/2024_Coupe_de_France_final) on 25 May was at [Stade Pierre-Mauroy in Villeneuve-d'Ascq](https://www.espn.com/soccer/match/_/gameId/701603), near Lille. Lyon lost 2-1 to PSG.

RSSSF labels the three shootouts as happening after extra time. Each match log records penalties starting at 90 minutes. Check [Rouen vs Monaco](https://www.espn.com/soccer/commentary/_/gameId/697140), [Lyon vs Strasbourg](https://www.espn.com/soccer/commentary/_/gameId/699049) and [Rouen vs Valenciennes](https://www.espn.com/soccer/commentary/_/gameId/699048). Only the final allowed 30 minutes of extra time. The checks below include the playable matches and saves.

```sh
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Coupe_de_France' -o "$data/cup"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2024_Coupe_de_France_final' -o "$data/final"
for game in 699048 699049 701603 697140; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$game" -o "$data/event-$game.json"
done
python3 -B scripts/qa/coupe2021.py "$data/rss" "$data/cup" "$data/final" "$data/dates.json" "$data" --2023 > "$data/draw.json"
```

The [playable draw](SOCCER-ACCEPTANCE.md#cup-final-before-the-playoff-batch-262) in new Soccer Careers uses the 15 checked slots. A different winner takes that place in the bracket. A club at least two divisions below its opponent hosts before the neutral final. The final comes after the 34th league match and before the first playoff leg. Earlier careers retain their existing cup format.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$data/draw.json" "$data/dates.json" --2023
node scripts/qa/soccerCareerFrenchAcademy.mjs --lille
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2023 $browser
  node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2023 $browser
done
```

## League and cup sources for 2024/25

[The league audit](../scripts/qa/french2024.py) reconciles every fixture in [RSSSF](https://www.rsssf.org/tablesf/fran2025.html), [Football-Data](https://www.football-data.co.uk/mmz4281/2425/F1.csv) and [BDFutbol](https://www.bdfutbol.com/es/t/tfra2024-25.html). The 306 results reconstruct all 18 club records. The game data and test scores have separate outputs.

- RSSSF lists two 26 October headings in round nine. The [Rennes vs Le Havre kickoff](https://www.espn.com/soccer/match/_/gameId/706498) at 18:45 UTC on 25 October agrees with Football-Data and BDFutbol.
- Monaco hosted PSG on 18 December before the other round 16 games in January. Nantes hosted PSG in round 29 on 22 April, after both teams had played round 30.
- [Montpellier vs Saint-Étienne](https://www.espn.com/soccer/commentary/_/gameId/706656) was abandoned on 16 March. The recorded 0-2 stood. The archive says 62 minutes. ESPN logs the second half ending at 60 minutes. The exact minute is unresolved. There is one fixture and no point deduction.

[The cup audit](../scripts/qa/coupe2021.py) compares the [last 16 onward](https://en.wikipedia.org/wiki/2024%E2%80%9325_Coupe_de_France) with RSSSF. Three entries carry extra-time labels in RSSSF. Match logs record penalties starting at 90 minutes for [Lille](https://www.espn.com/soccer/commentary/_/gameId/730522), [Bourgoin-Jallieu](https://www.espn.com/soccer/commentary/_/gameId/730523) and [Angers](https://www.espn.com/soccer/commentary/_/gameId/732292). Only the [final](https://en.wikipedia.org/wiki/2025_Coupe_de_France_final) provided for extra time.

Reims finished 16th, one point behind Le Havre. They drew [1-1 at Metz on 21 May](https://www.espn.com/soccer/match/_/gameId/735804), lost [3-0 to PSG at Saint-Denis on 24 May](https://www.espn.com/soccer/match/_/gameId/735147) and lost [3-1 at home after extra time on 29 May](https://www.espn.com/soccer/match/_/gameId/735805). The return leg must wait for the cup if the player is involved in both. These comparisons provide test inputs. New careers use [this sequence](#the-202425-cup-between-playoff-legs) whenever the 16th-place club reaches the final.

```sh
data=$(mktemp -d)
curl --compressed -fsSL 'https://www.rsssf.org/tablesf/fran2025.html' -o "$data/2025.html"
curl --compressed -fsSL 'https://www.football-data.co.uk/mmz4281/2425/F1.csv' -o "$data/2425-F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2024-25.html' -o "$data/bdf.html"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=20241025&limit=500' -o "$data/oct25.json"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Coupe_de_France' -o "$data/cup"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2025_Coupe_de_France_final' -o "$data/final"
for game in 706656 730522 730523 732292 735147 735804 735805; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$game" -o "$data/event-$game.json"
done
python3 -B scripts/qa/french2024.py "$data" > "$data/dates.json"
python3 -B scripts/qa/french2024.py "$data" --results > "$data/table.json"
python3 -B scripts/qa/coupe2021.py "$data/2025.html" "$data/cup" "$data/final" "$data/dates.json" "$data" --2024 > "$data/draw.json"
```

### Dated 2024/25 Ligue 1 and survival playoff

The [2024/25 career](SOCCER-ACCEPTANCE.md#early-and-late-ligue-1-games-batch-263) uses all 306 fixtures. Both rescheduled games retain their round numbers. The scoreless fixture file contains no real winners. The historical score matrix stays under `src/test/fixtures`.

[The playoff source check](../scripts/qa/frenchPlayoff2024.py) compares the four matches in RSSSF with the [14 May](https://www.espn.com/soccer/match/_/gameId/735731), [17 May](https://www.espn.com/soccer/match/_/gameId/735732), [21 May](https://www.espn.com/soccer/match/_/gameId/735804) and [29 May](https://www.espn.com/soccer/match/_/gameId/735805) scores. The [season account](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_de_deuxi%C3%A8me_division_2024-2025#Barrages_de_promotion) describes penalties at 90 minutes in the Ligue 2 games, extra time followed by penalties for a tied aggregate and no away goals rule. The two preliminary games actually ended 1-0. The rule for a draw in those games rests on the season account. Independent confirmation from the original regulations is still open.

Run these checks after collecting the 2024/25 league sources above. Serve a local build before running the browser tests.

```sh
python3 -B scripts/qa/french2024.py "$data" --clock > "$data/calendar.json"
cmp "$data/calendar.json" src/data/frenchCareerCalendar2024.json
cmp "$data/table.json" src/test/fixtures/french2024.json
curl --compressed -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_de_deuxi%C3%A8me_division_2024-2025' -o "$data/playoffs"
for day in 20250514 20250517 20250521 20250529; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=$day&limit=500" -o "$data/$day-all.json"
done
python3 -B scripts/qa/frenchPlayoff2024.py "$data" "$data/playoffs"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2024
node scripts/qa/soccerCareerFrenchSurvival.mjs --2024
node scripts/qa/soccerCareerFrenchAcademy.mjs --reims
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2024 $browser
  node scripts/qa/soccerCareerFrenchSurvivalBrowser.mjs --2024 $browser
done
```

## The 2024/25 cup between playoff legs

The [2024/25 cup](SOCCER-ACCEPTANCE.md#cup-final-between-the-playoff-legs-batch-264) uses the eight last-16 fixtures played from 4 to 6 February. Quarter-finals fall on 25 and 26 February, semi-finals on 1 and 2 April. The final is one match at Saint-Denis on 24 May. The [source records](#league-and-cup-sources-for-202425) are independent of the simulated results. The game does not require a Reims final.

The [career tests](../src/test/soccerCareerHistoricalLigue1.test.tsx) start from a Reims academy offer. If a fit player reaches 16th and the final, the 21 May playoff leg comes first. [The saved first leg](../src/lib/soccerCareerEngine.ts) cannot accept a return-leg decision during the cup offer, live match or review. The 29 May home leg resumes with the original aggregate. The option to simulate both legs is saved separately and leaves the cup playable. The 2023/24 final still comes before both legs.

Run these after the [source checks](#league-and-cup-sources-for-202425). The browser checks need a local build on the selected PORT.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$data/draw.json" "$data/dates.json" --2024
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2024
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerReimsBrowser.mjs $browser
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2024 $browser
done
```

## League source check for 2025/26

[This comparison](../scripts/qa/french2025.py) uses Football-Data, BDFutbol and OpenFootball for dates, BDFutbol and OpenFootball for the original rounds, and RSSSF for the final table. The three late games are PSG vs Nantes on 22 April and both Brest vs Strasbourg and Lens vs PSG on 13 May. Paris FC and PSG are separate clubs.

The [Nantes vs Toulouse report](https://www.espn.com/soccer/commentary/_/gameId/746714) records abandonment at half-time on 17 May at 0-0. OpenFootball marks the match canceled and supplies no result. Both Football-Data and BDFutbol include a draw. Counting 0-0 once reproduces all 34 games and all table totals for both clubs, including Nantes on 24 points and Toulouse on 45. This check establishes the score used in the final records. It does not assert a ruling about the crowd incident.

```sh
data=$(mktemp -d)
curl --compressed -fsSL 'https://www.rsssf.org/tablesf/fran2026.html' -o "$data/2026.html"
curl --compressed -fsSL 'https://www.football-data.co.uk/mmz4281/2526/F1.csv' -o "$data/2526-F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2025-26.html' -o "$data/bdf.html"
curl --compressed -fsSL 'https://raw.githubusercontent.com/openfootball/football.json/master/2025-26/fr.1.json' -o "$data/stats"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=746714' -o "$data/event-746714.json"
python3 -B scripts/qa/french2025.py "$data" > "$data/dates.json"
python3 -B scripts/qa/french2025.py "$data" --results > "$data/table.json"
```

## Dated 2025/26 Ligue 1 and survival playoff

The [calendar](../src/data/frenchCareerCalendar2025.json) uses the [league source check for 2025/26](#league-source-check-for-202526). The [results](../src/test/fixtures/french2025.json) are for testing. New saves play their own games. The delayed PSG vs Nantes game on 22 April was PSG's 29th and Nantes's 30th. Brest vs Strasbourg and Lens vs PSG on 13 May retained their round 29 labels. Existing careers keep their fixture order.

The [qualifier check](../scripts/qa/frenchPlayoff2025.py) compares the [season rules](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_de_deuxi%C3%A8me_division_2025-2026) and the [playoff sources](#playoff-sources-from-201617-through-202526). Red Star hosted Rodez on 12 May. The winner visited Saint-Étienne on 15 May. RSSSF marks extra time there, but [the event record](https://www.espn.com/soccer/commentary/_/gameId/401871811) starts the shootout in minute 91 and accounts for all 20 kicks in a 7-6 win. Both preliminary games go straight to penalties if level. The 16th-place club visits the qualifier on 26 May and hosts on 29 May. A level aggregate goes to extra time, then penalties if needed. Away goals have no extra weight.

Use the same directory for the league and playoff downloads above. The browser scripts use a local production build on PORT.

```sh
curl --compressed -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_de_deuxi%C3%A8me_division_2025-2026' -o "$data/playoffs"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=401871811' -o "$data/401871811.json"
python3 -B scripts/qa/frenchPlayoff2025.py "$data" "$data/playoffs"
python3 -B scripts/qa/french2025.py "$data" --clock | cmp - src/data/frenchCareerCalendar2025.json
cmp "$data/table.json" src/test/fixtures/french2025.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2025
node scripts/qa/soccerCareerFrenchSurvival.mjs --2025
node scripts/qa/soccerCareerFrenchAcademy.mjs --nice
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2025 $browser
  node scripts/qa/soccerCareerFrenchSurvivalBrowser.mjs --2025 $browser
done
```

## Cup source check for 2025/26

The [draw check](../scripts/qa/coupe2021.py) matched all 15 ties from the last 16. Lorient vs Nice, Lyon vs Lens and Marseille vs Toulouse went straight to penalties. Lens beat Nice 3-1 at the Stade de France on 22 May. Nice then played both survival legs. The final allows extra time before penalties. Use the league downloads above.

```sh
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2025%E2%80%9326_Coupe_de_France' -o "$data/cup"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2026_Coupe_de_France_final' -o "$data/final"
for id in 401859838 401859839 401859840 401863529; do
  curl --compressed -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$id" -o "$data/event-$id.json"
done
python3 -B scripts/qa/coupe2021.py "$data/2026.html" "$data/cup" "$data/final" "$data/dates.json" "$data" --2025 > "$data/draw.json"
```

## The 2025/26 cup before both playoff legs

New Soccer Careers use the [draw and dates](#cup-source-check-for-202526) without prescribing the results. Paris FC visits Lorient in the last 16. PSG and Nantes are out before that round and can still play each other on 22 April. The [cup calendar](../src/lib/soccerCareerCoupeCalendar.ts) sends the winners from the corresponding half of the draw to the semi-final that day. The final in Saint-Denis on 22 May comes before the 26 and 29 May survival playoff.

The [season comparison](../scripts/qa/soccerCareerCoupe2021.mjs) checks the actual Lens vs Nice final with the source winners. Its separate three-season Nice career loses to Lyon before facing Saint-Étienne. The [browser checks](../scripts/qa/soccerCareerReimsBrowser.mjs) use Paris FC as an alternate finalist in 16th and compare all four choices of playing or simulating the two competitions.

Use the cup downloads above and a local build on PORT for the browser runs.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$data/draw.json" "$data/dates.json" --2025
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2025
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2025 $browser
  node scripts/qa/soccerCareerReimsBrowser.mjs --2025 $browser
done
```

## League source check for 2018/19

The [comparison](../scripts/qa/french2018.py) checked 380 games and all 20 records. RSSSF, BDFutbol and OpenFootball agree on dates, scores and rounds. Football-Data agrees on dates and scores. Seventeen fixtures took place after a later round had begun. On 16 January four games belonged to round 17 and Guingamp vs Rennes belonged to round 18. PSG played rounds 17, 18 and 28 on 20 February, 12 March and 17 April. Default output contains only dates, rounds and opponents.

```sh
data=$(mktemp -d)
curl --compressed -fsSL 'https://www.rsssf.org/tablesf/fran2019.html' -o "$data/2019.html"
curl --compressed -fsSL 'https://www.football-data.co.uk/mmz4281/1819/F1.csv' -o "$data/1819-F1.csv"
curl --compressed -fsSL 'https://www.bdfutbol.com/es/t/tfra2018-19.html' -o "$data/bdf.html"
curl --compressed -fsSL 'https://raw.githubusercontent.com/openfootball/football.json/master/2018-19/fr.1.json' -o "$data/stats"
python3 -B scripts/qa/french2018.py "$data" > "$data/dates.json"
```

## Ligue 1 and the cup in 2018/19

Use the [league inputs](#league-source-check-for-201819) as `$data` and the [playoff inputs](#playoff-sources-from-201617-through-202526) as `$feeds`. League scores are test data. Keep the dated fixture list separate. The [cup audit](../scripts/qa/coupe2018.py) compares RSSSF with ESPN, checks the divisions and verifies the final rules. Lens beat Paris FC on penalties and Troyes after extra time. Dijon drew 1-1 away and won 3-1 at home. The game simulates each tie, including both qualifying matches.

```sh
python3 -B scripts/qa/french2018.py "$data" --clock | cmp - src/data/frenchCareerCalendar2018.json
python3 -B scripts/qa/french2018.py "$data" --results | cmp - src/test/fixtures/french2018.json
cup=$(mktemp -d)
for id in 540289 540288 540463 540462;do curl --compressed -fsSL --max-time 25 "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=$id" -o "$cup/event-$id.json";done
curl --compressed -fsSL --max-time 25 'https://en.wikipedia.org/wiki/2018%E2%80%9319_Coupe_de_France' -o "$cup/cup"
curl --compressed -fsSL --max-time 25 'https://en.wikipedia.org/wiki/2019_Coupe_de_France_final' -o "$cup/final"
for date in 20190205 20190206 20190207 20190226 20190227 20190306 20190402 20190403 20190427;do curl --compressed -fsSL --max-time 20 "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$date" -o "$cup/$date.json";done
python3 -B scripts/qa/coupe2018.py "$feeds" "$cup" > "$cup/draw.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2018
node scripts/qa/soccerCareerFrenchSurvival.mjs --2018
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2018
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2018
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2018 $browser
  node scripts/qa/soccerCareerFrenchSurvivalBrowser.mjs --2018 $browser
done
```

In the real bracket Rennes beat PSG on penalties on 27 April in Saint-Denis. All four rounds allow extra time before penalties. Two dates belong only to alternate draws. A Guingamp semifinal moves to 11 April to avoid Montpellier on 3 April. A final that would leave either team without a rest day moves to 24 April. See [career tests](SOCCER-ACCEPTANCE.md#french-league-cup-and-playoff-in-201819-batch-267).

## League source check for 2017/18

The four sources agree on all 380 fixtures and the [replay](../src/test/soccerCareerHistoricalLigue1.test.tsx) reproduces every club's record. Five dates are marked rescheduled. Amiens vs Lille counts once, on 20 November. Troyes host Dijon on 20 February. Round 31 stretches from PSG vs Angers on 14 March to Rennes vs Monaco on 4 April. Leave the ten round 30 games on 16 to 18 March unmarked. Caen play Toulouse on 25 April. See [the career checks](SOCCER-ACCEPTANCE.md#round-31-before-round-30-in-france-batch-268).

Use the [playoff inputs](#playoff-sources-from-201617-through-202526) as `$feeds`. The season review, ESPN and RSSSF place the first leg in Montpellier on 23 May. The [league notice](https://web.archive.org/web/20180523154102/http://www.lfp.fr/ligue1/article/ac-ajaccio-toulouse-fc-se-jouera-a-montpellier.htm) confirms a closed stadium at La Mosson. Toulouse hosted the return at Stadium Municipal on 27 May. Ajaccio's qualifier against Le Havre went to extra time and penalties. This is source evidence. The cup starts in the last 16. The playoff is still open.

```sh
data=$(mktemp -d)
curl --compressed -fsSL --max-time 30 'https://www.rsssf.org/tablesf/fran2018.html' -o "$data/2018.html"
curl --compressed -fsSL --max-time 30 'https://www.football-data.co.uk/mmz4281/1718/F1.csv' -o "$data/1718-F1.csv"
curl --compressed -fsSL --max-time 30 'https://www.bdfutbol.com/es/t/tfra2017-18.html' -o "$data/bdf.html"
curl --compressed -fsSL --max-time 30 'https://raw.githubusercontent.com/openfootball/football.json/master/2017-18/fr.1.json' -o "$data/stats"
curl --compressed -fsSL 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Ligue_1' -o "$data/ligue"
curl --compressed -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=510814' -o "$feeds/510814.json"
python3 -B scripts/qa/french2018.py --playoff "$feeds" "$data/ligue"
python3 -B scripts/qa/french2018.py "$data" --2017 > "$data/dates.json"
python3 -B scripts/qa/french2018.py "$data" --2017 --clock | cmp - src/data/frenchCareerCalendar2017.json
python3 -B scripts/qa/french2018.py "$data" --2017 --results | cmp - src/test/fixtures/french2017.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2017
node scripts/qa/soccerCareerFrenchAcademy.mjs --2017
for browser in '' '--webkit'; do
  node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2017 $browser
done
```

## Cup source check for 2017/18

Use the [league dates](#league-source-check-for-201718) as `$data` and [RSSSF seasons](#playoff-sources-from-201617-through-202526) as `$feeds`. All 15 ties agree with ESPN after correcting the order of the neutral final. RSSSF lists the winner first. ESPN lists Les Herbiers 0-2 PSG on 8 May in Saint-Denis. The season and final pages below give the team levels, venue and extra-time rules. Reproduce the draw and playback checks from the repository root.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2018_Coupe_de_France_final' -o "$cup/final"
for day in 20180206 20180207 20180208 20180227 20180228 20180301 20180417 20180418 20180508; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$feeds" "$cup" --2017 > "$cup/draw.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2017
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2017
# With the local build served on port 4173
PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2017
PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2017 --webkit
```

The [LFP playoff announcement](https://web.archive.org/web/20180522081307/http://www.lfp.fr/ligue1/article/le-programme-des-barrages.htm) confirms the legs on 23 and 27 May. Its [regulations page](https://web.archive.org/web/20180529192605/http://www.lfp.fr/corporate/reglements) links to 2016/17. Article 505 ter of that edition uses away goals in extra time but places third in Ligue 2 directly in the tie. The qualifying rounds changed in 2017/18. Confirm the applicable rule before using it.

## Ligue 1 in 2016/17

New dated careers use the 380 fixtures and six delayed kickoffs. Older saves retain their schedule and ranking. Under [LFP articles 504 bis and ter, page 122](https://web.archive.org/web/20170702215358id_/http://www.lfp.fr/reglements/reglements/2016_2017/reglComp1.pdf), goals scored follow overall goal difference, before goal difference in the tied clubs' meetings. New careers now use [league cards](#fair-play-in-201516-and-201617) for a remaining tie. Older saves keep their previous rules.

The [LFP decision](https://web.archive.org/web/20170514141920id_/http://www.ligue1.com/ligue1/article/bastia-forfeit-abandoned-ol-clash.htm) awarded Lyon the points at Bastia. The match stopped at 0-0. Football-Data lists 0-3. That would give Lyon 80 goals instead of 77 and Bastia 57 conceded instead of 54. OpenFootball, BDFutbol and RSSSF agree on zero goals. Only the explicit historical replay applies the ruling. An ordinary 0-0 stays a draw. Metz vs Lyon counts once on 5 April and the revoked Metz deduction stays out. Three sources correct the repeated Bordeaux home game in RSSSF to Saint-Étienne at home on 5 May.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2017.html -o "$data/2017.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1617/F1.csv -o "$data/1617-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2016-17.html -o "$data/bdf.html"
curl -fsSL https://raw.githubusercontent.com/openfootball/football.json/master/2016-17/fr.1.json -o "$data/stats"
check=scripts/qa/french2018.py
python3 -B "$check" "$data" --2016 --clock | cmp - src/data/frenchCareerCalendar2016.json
python3 -B "$check" "$data" --2016 --results > "$data/scores.json"
python3 -B "$check" "$data" --2016 > "$data/dates.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2016 "$data/scores.json"
node scripts/qa/soccerCareerFrenchAcademy.mjs --2016
# Serve on 4173 first
for browser in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2016 $browser
done
```

All 20 tables, 800 old saves and 20 final records matched. Tested 32 live games, 54 summers and 12 browser starts. New careers follow article 505 ter on page 123. Troyes host 18th on 25 May, then visit on 28 May. Away goals count in extra time. Run `node scripts/qa/soccerCareerFrenchSurvival.mjs --2016`. A cup finalist in 18th plays on 24, 27 and 30 May to allow two rest days.

Also passed ten 2017/18 cup starts and 1,037 plus 77 tests. Public at 06:42 UTC was still index-Bka413Vt.js. For 2015/16, run the league commands with 1516, 2016, 2015-16 and --2015.

## Fair play in 2015/16 and 2016/17

[Article 510, page 121](https://web.archive.org/web/20160222023406id_/http://www.lfp.fr/reglements/reglements/2015_2016/reglComp1.pdf) and the [2016/17 regulations](https://web.archive.org/web/20170702215358id_/http://www.lfp.fr/reglements/reglements/2016_2017/reglComp1.pdf) rank teams on points, overall goal difference, goals scored and goal difference in the tied teams' matches. Fewer league card points then wins. Each yellow counts once and a dismissal counts three. If still level at a boundary the game's existing neutral decider is a simulation fallback.

The [2015/16](https://www.football-data.co.uk/mmz4281/1516/F1.csv) and [2016/17](https://www.football-data.co.uk/mmz4281/1617/F1.csv) match feeds provide 380 and 379 complete home and away samples. Ignore the blank cards for the abandoned Bastia game. The 2015/16 feed totals 117 reds. BDFutbol gives 116 and 18 team yellow totals also differ. Sample league cards from the match feed using the season, seed and ordered fixture. The two draws are independent of scores and the player's all-competition bookings. These are simulated team totals. Historical replay never applies them.

Run `node scripts/qa/soccerCareerFrenchDiscipline.mjs` plus the league and browser checks above for both years. The 2,000 seasons reproduced every score. Eleven tied groups reached fair play and all separated. At Nantes, seed 609 put Angers third with 88 card points against Saint-Étienne's 97. Its previous save still asks for a decider. In a separate academy career, Reims beat Rennes to tenth by 98 to 101. Both mobile browser engines showed the calculation at 320 and 390 pixels after sorting and reloading. Existing saves matched through 2,371 checkpoints in 60 seasons.

## French Cup sources for 2015/16

The [French federation rules](https://web.archive.org/web/20160416131510id_/http://www.fff.fr/common/bib_res/ressources/450000/1000/150918120630_reglement_de_la_coupe_de_france_2015_2016.pdf) cover hosting in section 6.2 and extra time and penalties in 7.4. ESPN marked all 15 ties FT. Four ended in period four, matching the four extra-time results in RSSSF. PSG beat Marseille 4-2 in Saint-Denis on 21 May.

```sh
cup=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2016.html -o "$cup/2016.html"
curl -fsSL 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2016_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://web.archive.org/web/20160416131510id_/http://www.fff.fr/common/bib_res/ressources/450000/1000/150918120630_reglement_de_la_coupe_de_france_2015_2016.pdf' -o "$cup/fff.pdf"
pdftotext -layout "$cup/fff.pdf" "$cup/rules.txt"
for day in 20160209 20160210 20160211 20160302 20160303 20160419 20160420 20160521; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$cup" "$cup" --2015 > "$cup/draw.json"
```

## Playing the 2015/16 French Cup

Use the checked draw above and the league dates from the 2015/16 source check. New careers with a first professional season by 2015 can play the competition from the last 16. Older careers keep their existing cup and score sequence. The ten Ligue 1 entrants can play or simulate their own ties. The other clubs can follow the results as the league calendar advances. No shootout or extra-time score is revealed before the game. The final is in Saint-Denis on 21 May.

Sochaux beat Monaco in February. All dates on that route stand. A simulated Monaco win puts their next cup tie on 2 March, two days before they play Caen. [Article 516](https://web.archive.org/web/20160222023406id_/http://www.lfp.fr/reglements/reglements/2015_2016/reglComp1.pdf) requires two whole days off between games. The simulation moves only that tie to 16 March, leaving league dates alone. Nantes play on 9 March, which rules out that Wednesday for one possible opponent. This is a scheduling choice for an alternate result.

Checked 245,760 ties across all 16,384 paths to the final, with 64 possible final pairings. Each home team matched the draw or the two-division host rule. Granville were in the fifth tier in 2015/16. There were 8,192 routes with Monaco advancing and no other changes. Of 81 career runs, 27 reached the final, seven finals went to extra time and one ended in a shootout. The 1,137 save reads covered 142 player matches and 405 damaged records were rejected. The 54-summer check passed with the new flag and again without it. Twelve browser careers covered 320 to 1,080 pixels.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2015
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2015
node scripts/qa/soccerCareerFrenchAcademy.mjs --2015
# With a loopback build on port 4173
for browser in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2015 $browser
done
```

## Ligue 1 in 2014/15

The archived [LFP regulations](https://web.archive.org/web/20150616005701id_/http://www.lfp.fr/reglements/reglements/2014_2015/reglComp1.pdf) set the ranking order in article 510 and two full rest days in article 516. The same fair play method applies as in 2015/16. For 2014/15 the 380 matches had 592 home and 683 away yellows and 33 home and 45 away reds. The [comparison](../scripts/qa/soccerCareerFrenchDiscipline.mjs) ran 1,000 seasons per year from 2014 to 2016. No scores changed. The new season had eight ties after head-to-head goal difference, three on a boundary. All separated on cards.

The RSSSF archive puts Lens vs Lyon and Lens vs Montpellier on the line immediately before the correct date heading. BDFutbol, Football-Data and OpenFootball all give 17 January and 10 May respectively. The checker requires those original RSSSF rows before reconciling the two dates. All four sources agree on rounds and scores. On 11 April PSG beat Bastia in the League Cup final. Lyon vs Bastia moved to 15 April and PSG vs Metz to 28 April. The other rearrangements were Lille vs Evian on 7 January, Evian vs Lorient on 4 March and Monaco vs Montpellier on 7 April.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2015.html -o "$data/2015.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1415/F1.csv -o "$data/1415-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2014-15.html -o "$data/bdf.html"
curl -fsSL https://raw.githubusercontent.com/openfootball/football.json/master/2014-15/fr.1.json -o "$data/stats"
check=scripts/qa/french2018.py
python3 -B "$check" "$data" --2014 --clock | cmp - src/data/frenchCareerCalendar2014.json
python3 -B "$check" "$data" --2014 --results > "$data/scores.json"
python3 -B "$check" "$data" --2014 > "$data/dates.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2014 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerFrenchAcademy.mjs --2014
# With a loopback build on port 4173
for browser in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2014 $browser
done
```

The browser paths cover Lille, Evian, Montpellier, Lyon, PSG and Monaco. Lille had a qualifier while Monaco and PSG entered directly. Confirmed all five rearrangements across six starts in each engine. Earlier careers without a dated schedule kept the original match order and save bytes.

## French Cup sources for 2014/15

[The federation rulebook](https://web.archive.org/web/20150921162610id_/http://www.fff.fr/common/bib_res/ressources/430000/5000/140807161158_reglement_de_la_coupe_de_france_2014-2015.pdf) confirms the host change for a gap of two divisions and 30 minutes of extra time before penalties. ESPN lists postponed fixtures for Rennes vs Monaco and Metz vs Brest on 10 February. Monaco hosted on 11 February. Metz played on 12 February. Six ties reached extra time and five went to penalties. The final lists Auxerre first in Saint-Denis on 30 May. PSG won 1-0. The four earlier checks for 2016 through 2019 returned identical draws.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://en.wikipedia.org/wiki/2014%E2%80%9315_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2015_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://web.archive.org/web/20150921162610id_/http://www.fff.fr/common/bib_res/ressources/430000/5000/140807161158_reglement_de_la_coupe_de_france_2014-2015.pdf' -o "$cup/fff.pdf"
pdftotext -layout "$cup/fff.pdf" "$cup/rules.txt"
for day in 20150210 20150211 20150212 20150303 20150304 20150305 20150407 20150408 20150530; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2014 > "$cup/draw.json"
```

## Playing the 2014/15 French Cup

Use the checked 2014/15 draw and league dates above. Only new careers can start this draw. All 15 historical opponents, hosts and dates matched through the final at Saint-Denis. The game keeps the league calendar if different winners advance. If Metz beat Brest, their quarter-final moves from 5 to 4 March before the league game on 7 March. If Monaco reach the semi-final, it moves from 8 to 15 April to avoid league games on 7 and 10 April. These are simulated alternatives. Each leaves two full days between fixtures for both teams.

```sh
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2014
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
# Also run the paths check with the 2015/16 dates file.
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2014
node scripts/qa/soccerCareerFrenchAcademy.mjs --2014
# With a loopback build on port 4173
for browser in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2014 $browser
  PORT=4173 node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2014-2015 $browser
done
```

Each of the 64 possible final pairings occurred on 256 paths. Of 16,384 routes, 8,192 moved the Metz tie, 4,096 moved the Monaco tie and 2,048 moved both. The other 6,144 needed no changes. Checked each host and rest interval. The two editions covered 491,520 ties in total. The 91 new cup starts had 1,286 save reads, 160 player games and 32 finals. Four finals reached extra time, two ended in shootouts, and 480 invalid records were rejected. Checked 20 severe injury paths. Both mobile engines reopened the recorded season after the final, replayed the score and checked that the season stayed identical.

## League source check for 2013/14

Nantes won 2-0 on the pitch against Bastia on 10 August 2013. RSSSF records the change for fielding a suspended player. [Article 510, pages 117 and 118](https://web.archive.org/web/20140404122904id_/http://www.lfp.fr/reglements/reglements/2013_2014/reglComp1.pdf) cancels the penalised team's points and goals. The opponent gets a win and keeps only its own goals. BDFutbol and ESPN show 0-0. Bastia finish on 49 points and Nantes on 46. A plain draw or a 0-3 score would fail to reproduce both records. Keep this decision out of simulated games.

All 380 dates and results matched across RSSSF, BDFutbol and Football-Data after accounting for that one ruling. ESPN provided the additional match check. The OpenFootball file for 2013/14 returned 404. The next five seasons still match their prior calendars and results. Rebuilt the 2020/21 schedule and scores and the 2022/23 and 2023/24 tables and scores in both divisions. All matched the original files. Four winter games moved, followed by two games for the League Cup finalists on 23 April and two for the French Cup finalists on 7 May.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2014.html -o "$data/2014.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1314/F1.csv -o "$data/1314-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2013-14.html -o "$data/bdf.html"
curl -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=20130810' -o "$data/day.json"
check=scripts/qa/french2018.py
python3 -B "$check" "$data" --2013 --clock > "$data/calendar.json"
python3 -B "$check" "$data" --2013 --results > "$data/scores.json"
python3 -B "$check" "$data" --2013 > "$data/dates.json"
```

## Playing Ligue 1 in 2013/14

Use the source check above. The new career calendar stores the 380 dates and pairings. It has no historical scores. All 20 team views reproduced all official records with the Nantes ruling. With an ordinary draw both clubs had 47 points. With the ruling Nantes had 46 and Bastia 49. Both 2-0 and 0-3 were rejected as inputs to the ruling. A scoreless season in the game still gives every club 38 points.

Four fixtures overtook later rounds. Four others moved to 23 April or 7 May within their original round. All eight reopened in the right place in Chromium and WebKit at widths from 320 to 1080 pixels. The 20 careers covered 7,600 fixture listings, 36 live games and 965 reads. Academy checks reached 54 summers and 961 reads. The older calendars kept identical serialized saves, views and settlements at 795 checkpoints for 2013/14 and 793 plus 795 for 2014/15.

Football-Data recorded 552 home bookings and 39 reds, 639 away bookings and 51 reds. One tie reached discipline across 1,000 seasons for 2013/14. The 2014/15 to 2016/17 results stayed identical over 3,000 more seasons. No league scores changed. Article 510 gives a yellow one point and a red three. Lower is better.

```sh
cmp "$data/calendar.json" src/data/frenchCareerCalendar2013.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2013 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerFrenchAcademy.mjs --2013
for engine in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2013 $engine
done
```

## Cup source check for 2013/14

The [FFF assembly decision](https://web.archive.org/web/20110407230354id_/http://www.fff.fr/presentationfff/actualite/537060.shtml) confirms home advantage when the sides are two divisions apart from 2011/12 onward. The 2013/14 federation index linked to a PDF that returned 404 in the archive. Checked the season accounts below as well as the nine ESPN match days and RSSSF. Île-Rousse hosted in Ajaccio, Moulins in Gueugnon. The event status FT also covered five games decided in extra time. Each had four periods and both match accounts agreed. Lille and Angers won the two shootouts. Guingamp beat Rennes 2-0 in Saint-Denis on 3 May. These are reference results only.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://web.archive.org/web/20110407230354id_/http://www.fff.fr/presentationfff/actualite/537060.shtml' -o "$cup/meeting"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2013/14' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2014_Coupe_de_France_final' -o "$cup/final"
for day in 20140211 20140212 20140213 20140325 20140326 20140327 20140415 20140416 20140503; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2013 > "$cup/draw.json"
```

## Playing the 2013/14 French Cup

The seven top-flight entrants can play from February. Everyone else can follow the same draw. The historical path keeps every original date. Nice play in the league on 28 March, so a Nice quarter-final moves to 2 April. A Lille final moves to 14 May because Lille also play on 27 April and 2 May. A final with Montpellier, Nice or Lyon and without Lille moves to 30 April. The three clubs play on 4 May. Everyone else keeps 3 May in Saint-Denis. Only the league dates and these cup ties enter the rest check.

Across all 16,384 routes each of the 64 finals appeared 256 times. There were 8,192 moved quarter-finals, 5,376 early finals and 2,048 late ones. Both rounds moved in 4,608 routes. Checked 737,280 ties across the three editions. The 99 careers produced 194 player matches, 39 finals, 20 player shootouts, 24 titles, 1,562 save reads and 585 rejection checks. All 20 clubs also entered rehab on the injury seed. The two runs of 54 summers needed 961 and 973 reads.

For the 22 custom-club starts run `node scripts/qa/clubManagerFoundingBudget.mjs --summer --full-continuity`. This adds the other historical top divisions to the existing ten-club run. Dismissal stays disabled for this squad check. Interleaving twelve longer careers changed the player counts in six existing cases. The seed is reset for each opening, but the test clock and ID counters are shared within a process. Run the original schedule first and start the added sample with a fresh clock in a second process. All ten older records must still match batch 278, including roster size, retirements and expirations.

In the browsers, played a Nice quarter-final, Rennes vs Guingamp and alternate finals, including two shootouts per engine. Checked a league return after each game and reopened each finished season for the final. The Bastia test originally expected all eight first-round results on 11 February. It now checks each date and requires just the three completed scores. A WebKit reload was interrupted between the first write and the youth screen. The full run waits for Next Year and document load before reloading, with the original timeout.

```sh
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2013
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2013
for engine in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2013 $engine
  PORT=4173 node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2013 $engine
done
```

## League source check for 2012/13

All 380 fixtures agreed across RSSSF, BDFutbol and Football-Data. Every club had at least two full rest days. [The June commission decision quoted by Eurosport](https://web.archive.org/web/20120926011258id_/http://www.eurosport.fr/football/ligue-1/2012-2013/ajaccio-penalise_sto3320931/story.shtml) states three points, one suspended. The French season account and RSSSF agree on the two-point opening deduction. The English summary was ambiguous. ESPN records the opening 1-0 win at Nice. The club earned 42 points in matches and finished with 40. OpenFootball returned 404. The later six league editions and six cup draws still match.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2013.html -o "$data/2013.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1213/F1.csv -o "$data/1213-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2012-13.html -o "$data/bdf.html"
curl -fsSL 'https://web.archive.org/web/20120926011258id_/http://www.eurosport.fr/football/ligue-1/2012-2013/ajaccio-penalise_sto3320931/story.shtml' -o "$data/eu"
curl -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2012-2013' -o "$data/fr"
curl -fsSL 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=20120811' -o "$data/espn.json"
python3 -B scripts/qa/french2018.py "$data" --2012 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2012 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2012 > "$data/dates.json"
```

## Playing Ligue 1 in 2012/13

New careers that reach 2012/13 in time get that league calendar. Ajaccio start on minus two. No goal or win is removed. All 20 fixture views matched the 20 archived records including the two-point adjustment. A run of 38 draws gives them 36 points. Undated careers still open level. A saved view recalculates the adjustment once from the ruling. Nice, Lyon and Montpellier keep their original one-point decisions only after the relevant date.

[League articles 510 and 516](https://web.archive.org/web/20130123042648id_/http://www.lfp.fr/reglements/reglements/2012_2013/reglComp1.pdf) set the tiebreaks and minimum rest. The home sample had 552 bookings and 38 reds, the away sample 688 and 69. Across 1,000 seasons only one tie reached the card check. It separated without a playoff. All four later samples kept their prior results. Sochaux vs Evian and Marseille vs Lyon moved past later rounds. Rennes vs Troyes and Saint-Étienne vs AC Ajaccio stayed within round 33 on 24 April.

Use the inputs above. On a small machine finish the timed tests before running the browser checks and simulation sweeps. The first local 2005 La Liga UI case exceeded five seconds with several browsers, a build and simulations sharing four CPUs. The combined command preserves all 59 soccer and nine player report files and uses one worker. The deadline is unchanged.

```sh
bash scripts/qa/soccerCareerRegression.sh
cmp "$data/calendar.json" src/data/frenchCareerCalendar2012.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2012 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerFrenchAcademy.mjs --2012
for engine in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2012 $engine
done
```

## Cup source check for 2012/13

All 15 ties agreed between the fixture feed and RSSSF after reconciling the order at the neutral final. Bordeaux beat Evian 3-2. ESPN put Evian first at Saint-Denis. Extra time decided Vénissieux vs Nancy. Raon-l'Étape vs Bordeaux and Evian vs PSG went to penalties. Confirmed divisions, extra time and hosting separately.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://web.archive.org/web/20110407230354id_/http://www.fff.fr/presentationfff/actualite/537060.shtml' -o "$cup/meeting"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2012/13' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2012%E2%80%9313_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2013_Coupe_de_France_final' -o "$cup/final"
for day in 20130226 20130227 20130228 20130416 20130417 20130508 20130514 20130531; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2012 > "$cup/draw.json"
```

## Playing the 2012/13 French Cup

Eleven Ligue 1 clubs enter in February. The 8 May semi-final supplies the first team on the final sheet. The final is on 31 May in Saint-Denis after the 38th league match. The league table still counts Ajaccio's two-point penalty. Old dated saves without the cup flag keep their original competition schedule.

Lille and Sochaux both played league matches on 14 April. If either advances, their quarter-final moves from 16 to 17 April. If Lille reach the semi-final, their game moves from 8 to 15 May because they play in the league on 10 May. The two league catch-up games stay on 24 April. Kept two full days off for Ligue 1 and these cup ties across 16,384 routes. Both quarter-finals moved in 4,096 routes. In 2,048 of those the semi-final moved as well. None moved in 4,096 routes. Each of 64 possible finals appeared 256 times.

The 105 careers covered 227 player matches, 40 player finals, 16 player shootouts, 28 titles, 1,749 reads and 600 rejected changes. All 20 clubs entered rehab on the injury cases. PSG reached league play on seeds 12 and 18, and the rehab screen on seed 16. The older seasons keep their original seeds. The two 54-summer runs needed 983 and 989 reads. The two browsers each played both alternate quarter-finals, the moved Lille semi-final, the historical final pairing and two shootouts. The academy checks include the four rearranged league games and hiding future cup scores on both sides of the winter break.

Use the 2012/13 inputs above. The first command checks every bracket and the second uses the source winners only as a separate comparison.

```sh
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2012
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2012
for engine in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2012 $engine
  PORT=4173 node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2012 $engine
  PORT=4173 node scripts/qa/clubManagerTacticsBrowser.mjs --founding $engine
  PORT=4173 node scripts/qa/clubManagerTacticsBrowser.mjs $engine
done
```

## League source check for 2011/12

Football-Data and BDFutbol agree on every date and score. BDFutbol gives the original rounds. The RSSSF final records agree with the 380 results, with Montpellier on 82 points and PSG on 79. The RSSSF score grid has six conflicts. The check retains the exact cells and requires ESPN's individual match record to support the other two sources.

| Fixture | Grid | Confirmed | ESPN ID |
| --- | --- | --- | --- |
| Nancy v Rennes | `-0-` | 0-0 | 320184 |
| Brest v AC Ajaccio | 1-0 | 1-1 | 320318 |
| Brest v Sochaux | 3-0 | 2-0 | 320266 |
| Caen v Marseille | 1-0 | 1-2 | 320242 |
| Saint-Étienne v Lille | 1-0 | 1-3 | 320353 |
| Valenciennes v Lille | 1-0 | 0-0 | 320282 |

The [league calendar](https://web.archive.org/web/20110823041848id_/http://new.lfp.fr/calendriers/2011_2012/calendrier_2011_2012.pdf) and [regulations](https://web.archive.org/web/20120521211033id_/http://www.lfp.fr/reglements/reglements/2011_2012/reglComp1.pdf) cover original rounds and season rules. Article 510 separates clubs level on points by goal difference, goals scored, head-to-head goal difference and then fewer disciplinary points (one per yellow and three per red). Article 511 sends the bottom three down. All clubs have at least the two full days off in article 516. ESPN confirms the three games on 22 February, the games on 6 March and 11 April, two on 18 April and one on 10 May. The two on 18 April stayed in order.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2012.html -o "$data/2012.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1112/F1.csv -o "$data/1112-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2011-12.html -o "$data/bdf.html"
for day in 20120204 20120222 20120510 20110925 20111120 20111202 20110910 20111030 20120306 20120411 20120418; do
  file=$day
  case $day in
    20120204) file=espn ;;
    20120222) file=post ;;
    20120510) file=unscheduled ;;
  esac
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$file.json"
done
python3 -B scripts/qa/french2018.py "$data" --2011 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2011 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2011 > "$data/dates.json"
```

## Playing Ligue 1 in 2011/12

New careers reaching 2011/12 have a dated league with a separate save flag. The eight games play on their actual dates. Six come after other rounds and keep the round they were drawn for. For example, Caen's 24th match is round 22 at home to Auxerre, followed by round 25. No club starts below zero. A scoreless replay puts all 20 clubs on 38 points. Ajaccio's sanction belongs to 2012/13.

Reconstructed the table after all 380 results from each of 20 perspectives. Checked 36 live matches and 17 decisions, 983 save reads and 54 summers across three careers. All 5,569 older checkpoints matched, including 798 from undated saves for this edition. Academy starts in both browsers followed each postponed match through a reload. These included a 13-year-old starting in 2006 at Saint-Étienne and a 16-year-old joining Caen in 2009.

In the real league, home teams collected 624 yellows and 37 reds, away teams 759 and 71. Across 1,000 seasons the game averaged 623.45 and 36.98 at home, 758.47 and 70.80 away. The other five seasons still match the previous comparison. Cards did not change any of the 2,280,000 simulated scores. Individual cards are simulated.

Use the 2011/12 league inputs above and a loopback build for the browser cases.

```sh
cmp "$data/calendar.json" src/data/frenchCareerCalendar2011.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2011 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerFrenchAcademy.mjs --2011
PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2011
PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2011 --webkit
```

## Cup source check for 2011/12

Lyon beat Quevilly 1-0 in Saint-Denis on 28 April. Lyon against Bordeaux and Quevilly against both Orléans and Marseille went to extra time. No shootouts. The earlier postponement entries for Dijon and Quevilly do not count as games. The [federation's decision](https://web.archive.org/web/20120929220316id_/http://www.fff.fr//cfra/actu/540847_bourg-peronnas-om-au-velodrome) explains the third postponed tie. With snow expected in Saint-Étienne, Bourg-Péronnas played at Marseille on 15 February. The feed retains the draw order and gives 1-3. The match reports give Marseille first and 3-1. Quevilly played both the quarter-final and semi-final in Caen. The fixture feed instead lists their usual ground.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://web.archive.org/web/20110407230354id_/http://www.fff.fr/presentationfff/actualite/537060.shtml' -o "$cup/meeting"
curl -fsSL 'https://web.archive.org/web/20120929220316id_/http://www.fff.fr//cfra/actu/540847_bourg-peronnas-om-au-velodrome' -o "$cup/ruling"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2011/12' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2011%E2%80%9312_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2012_Coupe_de_France_final' -o "$cup/final"
for day in 20120207 20120208 20120215 20120221 20120320 20120321 20120410 20120411 20120428; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2011 > "$cup/draw.json"
```

## Playing the 2011/12 French Cup

Ten top-flight clubs are in the last 16. The opening ties include Marseille at home against Bourg-Péronnas. The other ties before the neutral final follow the two-division hosting rule. The actual winners reproduce all 15 opponents, dates and home teams. The game simulates its own scores.

If Montpellier or Marseille reach their respective semi-finals, they play on 4 April so they can still play each other in the league on 11 April. In the other first semi-final pairings, PSG or Bordeaux need until 11 April after playing on 8 April. Keep the final on 28 April unless one of the finalists has a league game that weekend. Then use the Saturday following the last league match, 26 May. These alternate dates are simulation choices. Every pairing leaves two full days off around the checked league games and cup ties. The neutral final remains in Saint-Denis.

All 64 possible final pairings appeared 256 times each. The final moved in 12,288 of the 16,384 paths. Montpellier and Marseille each caused 4,096 moves to 4 April. The shift to 11 April occurred 6,144 times. Across 105 careers with 230 player games there were 18 early shootouts and three in the final. Three player finals were in April, including Lyon against Quevilly, and 43 in May. Checked 1,796 reads, 690 rejected changes and injuries with all 20 clubs. Dated saves without the new cup flag keep the previous draw behavior.

Use the two 2011/12 input folders above.

```sh
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/draw.json" "$data/dates.json" --2011
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2011
for engine in '' '--webkit'; do
  PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2011 $engine
  PORT=4173 node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2011 $engine
done
```

## League source check for 2010/11

The [league calendar](https://web.archive.org/web/20101127182232id_/http://lfp.fr/calendriers/2010_2011/calendrier_2010_2011.pdf) gives the original round windows. The [2010/11 LFP rules](https://web.archive.org/web/20110525115938id_/http://www.lfp.fr/reglements/reglements/2010_2011/reglComp1.pdf), articles 307 and 308, pages 136 and 137, award three points for a win, one for a draw and none for a defeat. Ties go to goal difference, goals scored, head-to-head goal difference and fewer disciplinary points (one for a caution and three for a red). The bottom three go down. All three groups that actually tied on points split on overall goal difference.

Rebuilt 20 complete records from 380 results. Lille earned 76 points and Marseille 68. Nice stayed up on 46 ahead of Monaco on 44. Lens and Arles-Avignon also went down. The three feeds agree on the scores. BDFutbol and the 14 individual ESPN records agree on all the disputed and late games below.

| Game | Conflicting record | Date used | ESPN match |
| --- | --- | --- | --- |
| Bordeaux 1-2 Toulouse | RSSSF, 14 August | 15 August 2010 | 294967 |
| Caen 3-2 Lyon | RSSSF, 14 August | 15 August 2010 | 295098 |
| Lille 6-3 Lorient | Football-Data, 4 December | 5 December 2010 | 295233 |

Eleven matches kicked off more than two days after their round opened. Four of those followed a later round. Marseille v Rennes (11) and Valenciennes v Saint-Étienne (13) were played on 1 December. Lille v Nancy and Lens v Caen (18) were played on 19 and 22 January. No club played twice on a date or had fewer than two full days off. The April League Cup final and May French Cup final affected both participants in rounds 32 and 36. Keep the generated calendar outside runtime until score replay, an actual career, reloads across these dates and compatibility with prior saves pass.

```sh
data=$(mktemp -d)
curl -fsSL https://www.rsssf.org/tablesf/fran2011.html -o "$data/2011.html"
curl -fsSL https://www.football-data.co.uk/mmz4281/1011/F1.csv -o "$data/1011-F1.csv"
curl -fsSL https://www.bdfutbol.com/es/t/tfra2010-11.html -o "$data/bdf.html"
for day in 20100815 20101205 20100817 20101102 20101201 20101130 20110119 20110122 20110427 20110518; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2010 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2010 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2010 > "$data/dates.json"
```

Checks on copied inputs rejected a changed score, loss of the December source discrepancy, an incorrect August event date and an incorrect January event ID. Rebuilding calendars, fixture lists and results for 2011/12 through 2018/19 gave identical files.

## Playing Ligue 1 in 2010/11

New journeys that can turn pro by 2010 set `frenchCalendar2010`. The fixture list in `src/data/frenchCareerCalendar2010.json` contains dates and club indexes. No scores come from the archive during play. Existing journeys retain their old calendars, including when reopened during the season. The 796 reads for the 20 previously undated 2010/11 saves and the 6,366 earlier checkpoints matched the prior version byte for byte.

Checked all 20 club views against all 20 historical records. With league cards off and then on, each set of 20 careers covered 7,600 scheduled games, 42 live matches, 82 calls, 16 decisions and 1,000 reads. No Ajaccio deduction belongs in these tables. Separate forward runs reached 54 summers, 51 in Ligue 1 and three outside the division. There were 946 reads with the new calendar and 999 with the previous one.

In 1,000 simulated seasons per edition from 2010/11 through 2016/17, every game kept its original score when turning the discipline table on. The 2010/11 sample had 995,324 goals and 98,423 draws in 380,000 games. Two groups needed the card comparison. One separated. In Nancy seed 648, Monaco and Valenciennes still tied on 43 points and 87 discipline points across the relegation line. The game's neutral tiebreaker stayed pending on reload until played. That fallback is a simulation choice. It is not a claim about how the LFP would have handled a complete tie.

With the data folder from the league source check, run the following.

```sh
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2010 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2010 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerFrenchAcademy.mjs --2010
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2011
```

On the local build run `scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2010` with Node and the local PORT, then repeat with `--webkit`. Started 11 careers per browser from empty storage, signed for the academy club, played live and checked the rearranged date and the next round across reloads. All 11 exceptions were covered, including the two 1 December games, the January return, both 27 April matches and both 18 May matches. Widths were 320, 328, 390 and 1080.

## Cup source check for 2010/11

[FFF rules, articles 6.2 and 7.4](https://web.archive.org/web/20101214070931id_/http://www.fff.fr/common/bib_res/ressources/420000/7000/100721115049_reglement_coupe_de_france_2010-2011.pdf) require a gap of two **groups** for the lower side drawn second to host. Ligue 1 was alone in group 1. Ligue 2 and National were together in group 2, CFA and CFA2 in group 3. Counting individual divisions would incorrectly reverse some ties. The [FFF decision](https://web.archive.org/web/20110407230354id_/http://www.fff.fr/presentationfff/actualite/537060.shtml) changed the rule the following season. Level games in these four rounds went to two 15-minute periods and then penalties if needed.

Both season reports and RSSSF give Lille 3-2 against Nantes and 5-3 against Lorient on penalties. The ESPN feed records four periods in both, omits the kick totals and calls the first a regular finish. Rennes v Reims, Reims v Nice and PSG v Le Mans ended in extra time. The nominal hosts Drancy and Chambéry played Nice in La Courneuve and Angers in Grenoble respectively. For the latter, both match sheets disagree with the Montreal venue in event 313781. In the final RSSSF gives the winner first. Check Lille 1-0 PSG before matching the neutral final sheet in PSG, Lille order at Saint-Denis on 14 May.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2010/11' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2010%E2%80%9311_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2011_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://web.archive.org/web/20101214070931id_/http://www.fff.fr/common/bib_res/ressources/420000/7000/100721115049_reglement_coupe_de_france_2010-2011.pdf' -o "$cup/rules.pdf"
pdftotext -layout "$cup/rules.pdf" "$cup/rules.txt"
for day in 20110201 20110202 20110301 20110302 20110419 20110420 20110514; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2010 > "$cup/bracket.json"
```

All 15 pairings, dates, scores, hosts and winners reconciled. Tests on altered copies detected a wrong shootout, division, semi-final date, draw rule, borrowed venue and period count. The 2011/12 draw rebuilt unchanged. Against the league dates, 29 of 64 potential final pairings need a different date to leave two full days on either side. The other 35 include the real finalists. No earlier round needs a move.

## Playing the 2010/11 French Cup

New careers eligible for the 2010/11 schedule also set `historicalCoupe2010`. Older dated and undated journeys retain their own competitions. All 7,958 previous checkpoints matched, including 796 with the new dates and no live cup. The first round uses the actual 16 clubs. Simulated results determine who advances. In this season only, a Ligue 1 club drawn first against National keeps the home draw. Against CFA or CFA2 it travels. On 2 February Nice play Drancy at Stade Marville in La Courneuve. If Chambéry and Angers progress, the 2 March quarter-final shows Stade des Alpes in Grenoble. Both keep their listed hosts and the normal match controls. Confirmed Drancy stay on the left on the offer and review and the review shows the right score and shot counts in that order.

The bracket keeps the two April semi-finals in final-sheet order. Nice v Lille on 19 April supplies the second slot, Angers v PSG on 20 April supplies the first. Of the 16,384 possible routes, 8,960 still use 14 May, including the original final. Those two clubs next play in the league on 18 May. The other 7,424 involve Nancy, Rennes, Lorient or Nice, all playing in the league on final weekend. The game moves those finals to Wednesday 25 May between rounds 37 and 38. This is a simulated date. Every path retains at least two whole days off between league and cup matches for the top division clubs. Lower division league schedules were outside this check.

Use the data folders from the two source checks.

```sh
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2010
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2010
node scripts/qa/soccerCareerFrenchAcademy.mjs --2010
```

Ran 91 careers with 1,336 reads and 163 player ties including 32 finals. Five reached PSG v Lille. Twelve finals needed extra time, two needed penalties. Thirteen earlier games reached penalties. The tests rejected 480 inconsistent saves and handled a severe injury at all 20 clubs. The 54-summer check covered 51 top division seasons with three seasons elsewhere. It took 952 reads with the cup and 946 without.

On the loopback build run `scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2010` with Node and PORT, then repeat with `--webkit`. Check the first game in La Courneuve, a quarter-final shootout, both semi-final slots, injured and healthy PSG journeys, the 14 May final and a moved 25 May final on penalties. Reopen the match and review, finish the season after the final, compare saved league and cup records and replay. Repeat `scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2010` with each browser for the 11 empty-storage starts.

## League source check for 2009/10

All 380 scores, rounds and 20 final records reconcile. Football-Data dates Lyon 2-0 Grenoble to 26 March. BDFutbol, RSSSF and ESPN event 271318 agree on Saturday 27 March. The source check requires the discrepancy before accepting the date. The original [LFP calendar](https://web.archive.org/web/20101127181726id_/http://lfp.fr/calendriers/2009_2010/calendrier_2009_2010.pdf) lists a conditional delay for round 11 if France enter the World Cup playoff. Two games were played on 10 December, one on 15 December and seven on 16 December. All ten retain their round number. In total 20 games were played after a later round began. Two more in round 35 were brought forward to 27 April for Monaco and PSG before the 1 May cup final. The last delayed match was Lyon v Monaco on 12 May. Each club played 38 times and had at least two full rest days between league matches.

The [French season report](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2009-2010) states overall goal difference, goals scored, head-to-head goal difference and fair play, one point per yellow and three per red. The archived [2008/09 rules](https://web.archive.org/web/20090206160740id_/http://lfp.fr/reglements/pdf/reglements/reglComp1.pdf) and [2010/11 rules](https://web.archive.org/web/20101008154535id_/http://lfp.fr/reglements/pdf/reglements/reglComp1.pdf) have the same tiebreak text in article 307 and the bottom three relegated in article 308. These are supporting editions. The original 2009/10 PDF was unavailable at the archived address. The historical standings separate on points and overall goal difference alone.

```sh
data=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2009-2010' -o "$data/fr"
curl -fsSL 'https://web.archive.org/web/20090206160740id_/http://lfp.fr/reglements/pdf/reglements/reglComp1.pdf' -o "$data/before.pdf"
curl -fsSL 'https://web.archive.org/web/20101008154535id_/http://lfp.fr/reglements/pdf/reglements/reglComp1.pdf' -o "$data/after.pdf"
pdftotext -layout "$data/before.pdf" "$data/before.txt"
pdftotext -layout "$data/after.pdf" "$data/after.txt"
curl -fsSL 'https://www.rsssf.org/tablesf/fran2010.html' -o "$data/2010.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0910/F1.csv' -o "$data/0910-F1.csv"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2009-10.html' -o "$data/bdf.html"
curl -fsSL 'https://web.archive.org/web/20101127181726id_/http://lfp.fr/calendriers/2009_2010/calendrier_2009_2010.pdf' -o "$data/calendar.pdf"
pdftotext -layout "$data/calendar.pdf" "$data/calendar.txt"
for day in 20091120 20091202 20091210 20091215 20091216 20100113 20100310 20100327 20100407 20100414 20100427 20100428 20100430 20100502 20100512; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2009 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2009 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2009 > "$data/dates.json"
```

Checked 31 completed match reports. Eight altered input copies were rejected, covering wrong card points, different adjacent rules, a changed league score, loss of the date disagreement, two wrong event IDs, an incorrect December date and an altered LFP postponement notice. Calendars, fixtures and results for all nine seasons from 2010/11 to 2018/19 rebuilt unchanged.

## Playing Ligue 1 in 2009/10

New careers that can reach the top flight by 2009 use `frenchCalendar2009`. The 380 fixtures contain dates and club indexes only. Old journeys stay on their original schedules. Compared 8,755 checkpoints from 11 groups of 20 clubs, including 797 from this season without dates. Every earlier reading matched.

Use the files from the [league audit](#league-source-check-for-200910). The cup is still separate. The bottom three go down. Match results and team cards come from the simulation. The two independent card distributions use all 380 Football-Data rows. The home sample has 575 yellows and 42 reds, the away sample 753 and 45. A second booking counts once as a red.

```sh
cmp "$data/calendar.json" src/data/frenchCareerCalendar2009.json
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2009 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2009 "$data/scores.json" --cards
node scripts/qa/soccerCareerFrenchAcademy.mjs --2009
node scripts/qa/soccerCareerFrenchDiscipline.mjs
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2009
node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2009 --webkit
```

Each calendar run reconstructed the 20 archived records from 20 viewpoints before simulating separate careers. Each ran 64 live kickoffs, covering every opening and both teams in all 22 rearrangements, and 1,038 reloads. In 1,000 runs for 2009/10, 380,000 games produced 995,929 goals and 98,773 draws. Four of the five groups still tied after the earlier criteria split on card points. The browser checks played through a game on each of the 12 changed dates. Lyon and Monaco play round 34 as their 37th game. The standings show the other 18 sides on 37 before this match.

## Cup source check for 2009/10

The [FFF page](https://web.archive.org/web/20100327063105id_/http://www.fff.fr/cfra/reglement/2794.shtml) names the 2009/10 rulebook but the archived download redirects to an error. The German season report describes the same five groups and two-group hosting threshold as the 2008/09 and 2010/11 regulations. Ligue 2 shares group two with National. CFA shares group three with CFA2. A level match goes to extra time and then penalties. This is corroboration from adjacent seasons, with no direct 2009/10 rulebook.

The [match reports](https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2009-2010) place Quevilly's wins against Rennes and Boulogne at Stade Robert-Diochon in Rouen. [France Football](https://web.archive.org/web/20100403165118id_/http://www.francefootball.fr/FF/breves2010/20100331_203217_quevilly-psg-a-caen.html) confirms the move to Stade Michel-d'Ornano in Caen for the semifinal against PSG. ESPN names Stade Lozai for the last two. Keep Quevilly as the host. ESPN has four periods for Lens vs Brest on 17 February, Monaco vs Sochaux, Monaco vs Lens and the final. Its Auxerre vs PSG entry lacks the 5-6 kick tally, present in RSSSF and both match reports. The final sheet lists Monaco first. RSSSF puts PSG first, the 1-0 winner.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2009/10' -o "$cup/de"
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2009-2010' -o "$cup/fr"
curl -fsSL 'https://en.wikipedia.org/wiki/2009%E2%80%9310_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2010_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://web.archive.org/web/20100403165118id_/http://www.francefootball.fr/FF/breves2010/20100331_203217_quevilly-psg-a-caen.html' -o "$cup/ff"
curl -fsSL 'https://web.archive.org/web/20090521012952id_/http://www.fff.fr/common/bib_res/ressources/280000/9000/289351.pdf' -o "$cup/before.pdf"
curl -fsSL 'https://web.archive.org/web/20101214070931id_/http://www.fff.fr/common/bib_res/ressources/420000/7000/100721115049_reglement_coupe_de_france_2010-2011.pdf' -o "$cup/after.pdf"
pdftotext "$cup/before.pdf" "$cup/before.txt"
pdftotext -layout "$cup/after.pdf" "$cup/after.txt"
for day in 20100209 20100210 20100217 20100323 20100324 20100413 20100414 20100501; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2009 > "$cup/bracket.json"
```

All 15 ties checked. Nine deliberately incorrect inputs were rejected. The next season rebuilt unchanged. For two clear days around each match, eight of the 16 possible Monaco vs Lens semifinal paths need to move from 13 to 21 April. These involve Bordeaux or Sochaux. Of the 64 possible final pairings, 44 need to move from 1 May to 18 May. The actual finalists need no move. These alternate dates are simulation choices. The playable draw follows below.

## Playing the 2009/10 French Cup

New careers eligible for this schedule carry `historicalCoupe2009`. A league-only save keeps its original route. The archived opening includes nine Ligue 1 teams, five in the group for Ligue 2 and National, then Quevilly and Vesoul. The division groups use the [available evidence](#cup-source-check-for-200910). The original FFF regulations file remains unavailable. The bracket uses the real last 16 and fixed paths, not a new draw after each round. Players can change who advances. No archived scores ship in the schedule.

Quevilly hosts Rennes and Boulogne in Rouen and PSG in Caen if those ties happen. The stadium name never changes who plays at home. The delayed Lens vs Brest game keeps just its own quarterfinal out of view through 16 February. A drawn game goes to extra time and then penalties. The final is neutral in Saint-Denis.

One complete pass on the actual winners reproduced all 15 dates and both sides of every game. Exhausting the 16,384 paths produced all 120 pairings and 64 finals. The League Cup is outside this simulation. Only Ligue 1 and Coupe de France dates are protected. When other teams advance, the following moves provide two days off before and after each competition date.

| Semifinal | Final | Paths |
| --- | --- | ---: |
| 13 April | 1 May | 3,840 |
| 21 April | 1 May | 1,280 |
| 13 April | 18 May | 4,352 |
| 21 April | 18 May | 6,912 |

Monaco played only 34 league games before the 1 May final. PSG played 35. Both had already played round 35 on 27 April, but Lyon vs Monaco in round 34 came on 12 May. Count actual fixtures. A moved final on 18 May keeps season review locked after game 38.

```sh
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2009
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2009
node scripts/qa/soccerCareerFrenchAcademy.mjs --2009
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2009 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2009 $engine
done
```

The 88 careers included 157 player games, nine early shootouts, four final shootouts, 29 player finals and 19 player wins. All 435 damaged save checks and the severe injury route at every club passed. The 2010/11 control produced 91 careers and 32 finals. In Chromium and WebKit, eight live games per browser reached the saved review without changing the league, including the two borrowed grounds and both final dates. Twelve academy starts per browser reached the rescheduled league fixtures and reloaded. Compared 9,555 checkpoints including 800 from league-only 2009/10 careers.

## League source check for 2008/09

Older careers retain simulated fixture order. [New careers use the audited dates](#playing-ligue-1-in-200809). [RSSSF](https://www.rsssf.org/tablesf/fran09.html) gives Le Havre 25 points in both tables even though seven wins and five draws give 26. The [season report](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2008-2009) and [BDFutbol](https://www.bdfutbol.com/es/t/tfra2008-09.html) each show 26. The verifier first requires the original disagreement. It checks all 380 scores before accepting the corrected total. No deduction applies. Football-Data has Nantes vs Lyon on 7 December, but RSSSF, BDFutbol and ESPN event 252160 place it on 6 December. The 2-1 result agrees.

The LFP rules for this season give three points for a win and one for a draw. Article 307 orders tied teams by overall goal difference, goals scored, head-to-head goal difference and discipline, with one point per yellow card and three per red. Article 308 relegates the bottom three. The 64-point tie between Toulouse, Lille and PSG resolves on overall goal difference.

```sh
data=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2008-2009' -o "$data/fr"
curl -fsSL 'https://web.archive.org/web/20090206160740id_/http://lfp.fr/reglements/pdf/reglements/reglComp1.pdf' -o "$data/rules.pdf"
pdftotext -layout "$data/rules.pdf" "$data/rules.txt"
curl -fsSL 'https://www.rsssf.org/tablesf/fran09.html' -o "$data/2009.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0809/F1.csv' -o "$data/0809-F1.csv"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2008-09.html' -o "$data/bdf.html"
for day in 20081206 20081210 20081221 20090217 20090424 20090429; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2008 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2008 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2008 > "$data/dates.json"
```

All 20 records matched with the documented correction. The five delayed fixtures are Nice vs Grenoble on 10 December, Le Mans vs Lille, Nancy vs Nice and Valenciennes vs Caen on 17 February, and Rennes vs Bordeaux on 29 April after Bordeaux played the League Cup final. Lyon vs PSG was played on Friday 24 April in round 33. Eight completed match reports matched. Ten deliberate changes to the inputs failed the check. Both following years rebuilt unchanged.

## Cup source check for 2008/09

The 15 played dates, 16 entrants and all the advancing clubs agree after reconciling the following source conflicts. This audit is separate from activating the draw.

* The [English competition table](https://en.wikipedia.org/wiki/2008%E2%80%9309_Coupe_de_France) says Sedan beat Vitré 3-1. The [French match sheet](https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2008-2009), ESPN and RSSSF agree on 3-0.
* The feed identifies the shootouts but lacks kick totals. The two match reports and RSSSF agree. Grenoble beat Dijon 4-2 on penalties, Toulouse beat Lille 7-6. Rodez beat PSG in extra time.
* ESPN event 266778 gives Rennes' regular ground. Both reports and RSSSF put the [final](https://en.wikipedia.org/wiki/2009_Coupe_de_France_final) in Saint-Denis. Guingamp beat Rennes 2-1. The feed lists Rennes first. RSSSF lists the winner first.

The FFF regulations group Ligue 2 and National together. Rodez counts in the same group as Sedan, and Vitré is in the group below. The draw can reverse a host across a gap of two groups. Allow 30 minutes of extra time before penalties.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2008-2009' -o "$cup/fr"
curl -fsSL 'https://en.wikipedia.org/wiki/2008%E2%80%9309_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2009_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://web.archive.org/web/20090521012952id_/http://www.fff.fr/common/bib_res/ressources/280000/9000/289351.pdf' -o "$cup/rules.pdf"
pdftotext "$cup/rules.pdf" "$cup/rules.txt"
for day in 20090303 20090304 20090317 20090318 20090421 20090422 20090509; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2008 > "$cup/bracket.json"
```

Nine deliberately altered inputs failed. The two following seasons matched their previous outputs. The actual draw leaves two clear days around each game. In an alternative draw, Lyon would need to play its quarterfinal on 18 March instead of 17 March. Eight first-semifinal pairings involving PSG or Lorient and four second-semifinal pairings involving Lyon would work on 29 April. None of the 64 finals need to move from 9 May. Treat those alternatives as simulation dates.

## Playing Ligue 1 in 2008/09

New Soccer Career intakes that can reach 2008/09 opt into both the dated league and the cup. Each of the 20 clubs follows its own dates. Nice plays round 17 before 16 and round 24 before 20. Bordeaux plays Rennes on 29 April, five days after Lyon vs PSG opened the same round. The table counts only the games already played. All three bottom teams go down. Match cards affect the final Article 307 comparison. Card distribution follows the season data while individual performances, cards and scores are simulated.

Each of two runs rebuilt all 20 final records from every club's viewpoint before playing 20 independent careers. One used dates only and one included the discipline comparison. Both covered the 380 games for each club view, 30 live kickoffs, 52 calls, 16 decisions and 958 save reads. Both browsers signed academy graduates at all nine clubs affected by the five delays, played to the rescheduled date and reopened the save. Nice's December game and Nancy's February game between them cover both Nice delays. Tested at 320, 328, 390 and 1080 CSS pixels.

Previous saves retain their own schedule and draw. Comparing the previous and current engines matched 793 checkpoints in 20 undated 2008/09 saves and the previous 9,555 checkpoints. Four new careers beginning with PSG, Lyon, Saint-Étienne and Paris FC crossed 54 summers with 986 reads, including three seasons outside Ligue 1.

## Playing the 2008/09 French Cup

New intakes get the last 16. A replay using the documented winners matched all 15 ties. The game stores opponents and dates without the real scores. For any other draw the winners carry forward, including when a club from outside Ligue 1 advances. The two clear days rule for scheduling alternative results is a simulation choice.

| Match | When it moves | New date | Paths out of 16,384 |
| --- | --- | --- | ---: |
| 17 March quarterfinal | Lyon advances | 18 March | 8,192 |
| 21 April semifinal | PSG or Lorient advances | 29 April | 8,192 |
| 22 April semifinal | Lyon advances | 29 April | 4,096 |
| 9 May final | Never | 9 May in Saint-Denis | 0 |

Checked every path including 2,048 with all three moves. Every one of the 64 finals was possible. In the separate sample of 97 careers, 179 player cup games included 32 finals, 12 earlier shootouts and four final shootouts. Seed 362 took Rennes through a shootout in the last 16 to face Guingamp on 9 May. All 480 damaged saves were rejected. All 20 clubs reached the injury check. The subsequent 2009/10 rerun preserved all 88 careers, 29 finals and 435 rejected changes.

Run after both 2008/09 source checks above. The browser commands use a local build served on port 4173.

```sh
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2008 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2008 "$data/scores.json" --cards
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2008
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2008
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2008 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2008 $engine
done
```

## League source check for 2007/08

Older saves keep their fixture order. [New careers follow the 2007/08 dates](#playing-ligue-1-in-200708). [RSSSF](https://www.rsssf.org/tablesf/fran08.html), [Football Data](https://www.football-data.co.uk/mmz4281/0708/F1.csv), [BDFutbol](https://www.bdfutbol.com/es/t/tfra2007-08.html) and the [season account](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2007-2008) support all 380 results and 20 final records. Metz's point deduction was revoked. Five wins and nine draws give 24 points. Two input formats needed special care. Lyon beat Le Mans 3-2 on 1 September despite a Windows-1252 dash in the archive. Lorient drew 0-0 on 6 October with Caen written in lowercase.

The 2008 LFP archive index led to the next season's rules. The [older LFP archive path](https://web.archive.org/web/20071013161037id_/http://www.lfp.fr/actualiteLFP/pdf/reglements/reglComp1.pdf) has the 2007/08 text. Article 307 gives three points for a win, one for a draw and none for a loss. Tied teams use overall goal difference, goals scored, head-to-head goal difference and discipline. A caution counts one and a red counts three. The actual table resolved by overall goal difference. Article 308 sends the bottom three down. Article 6 of the [fair-play competition](https://web.archive.org/web/20140222054220id_/http://www.lfp.fr/telechargement/reglement_challenge_07_08.pdf) adds fewer dismissals and then more goals for its own prize. The league article does not specify those last two steps.

Seven matches came more than two days after the first fixture in their round. Lyon vs Lens and Caen vs Toulouse were played on 29 and 30 September, Lens vs Caen on 28 November, Toulouse vs Nancy on 5 December, Lens vs Lille on 11 March, PSG vs Strasbourg on 2 April and Saint-Étienne vs Lens on 9 April. Only PSG caught up before the next round started. Ten completed match reports matched. The April feeds also contain unplayed entries 238747 and 238628. The validator distinguishes these from the finished matches.

```sh
data=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2007-2008' -o "$data/fr"
curl -fsSL 'https://web.archive.org/web/20071013161037id_/http://www.lfp.fr/actualiteLFP/pdf/reglements/reglComp1.pdf' -o "$data/rules.pdf"
curl -fsSL 'https://web.archive.org/web/20140222054220id_/http://www.lfp.fr/telechargement/reglement_challenge_07_08.pdf' -o "$data/challenge.pdf"
pdftotext -layout "$data/rules.pdf" "$data/rules.txt"
pdftotext -layout "$data/challenge.pdf" "$data/challenge.txt"
curl -fsSL 'https://www.rsssf.org/tablesf/fran08.html' -o "$data/2008.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0708/F1.csv' -o "$data/0708-F1.csv"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2007-08.html' -o "$data/bdf.html"
for day in 20070901 20070929 20070930 20071006 20071128 20071205 20080216 20080311 20080402 20080409; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2007 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2007 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2007 > "$data/dates.json"
```

Sixteen altered inputs failed, including a wrong season and a swap of the second and third tiebreaks. The 2008/09 and 2009/10 scores, dates and calendars reproduced the existing outputs.

## Cup source check for 2007/08

The [French account](https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2007-2008), [competition table](https://en.wikipedia.org/wiki/2007%E2%80%9308_Coupe_de_France), [German account](https://de.wikipedia.org/wiki/Coupe_de_France_2007/08), RSSSF and seven daily feeds cover all 15 matches from the last 16. Eight entrants were in Ligue 1. Five came from Ligue 2, two from National and Carquefou from CFA2.

* The feed omits the kicks and labels three extra-time matches FT. Four periods and the reports confirm that Bordeaux beat Lille 2-0 in extra time, Amiens beat Arles 4-2 on penalties after 1-1, and Sedan won 4-3 on penalties after 0-0 at Bordeaux. Carquefou hosted both its 1-0 win over Marseille and its 0-1 loss to PSG at La Beaujoire in Nantes.
* Lyon beat PSG 1-0 after extra time in the [24 May final](https://en.wikipedia.org/wiki/2008_Coupe_de_France_final) at the Stade de France in Saint-Denis. RSSSF lists PSG first. The neutral match is stored in event 241303 order with the score reversed accordingly. Accounts differ on the goal minute, which is not used.
* The season account and both adjacent FFF books agree on switching home advantage for a gap of two levels. Ligue 2 and National share a level, as do CFA and CFA2. The books specify two 15-minute periods followed by penalties if needed. No direct copy of the 2007/08 FFF book was found. The [career draw](#playing-the-200708-french-cup) uses this assumption.
* Every actual tie allows two clear days on both sides against the league calendar. Of the 112 possible later pairings in this bracket, four put Marseille in the 6 May semifinal after playing on 4 May. Moving just those alternatives to 7 May restores the gap. The path check below covers each alternative.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2007-2008' -o "$cup/fr"
curl -fsSL 'https://en.wikipedia.org/wiki/2007%E2%80%9308_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2008_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2007/08' -o "$cup/de"
curl -fsSL 'https://web.archive.org/web/20061206170857id_/http://www.fff.fr/common/ressources/236333.pdf' -o "$cup/before.pdf"
curl -fsSL 'https://web.archive.org/web/20090521012952id_/http://www.fff.fr/common/bib_res/ressources/280000/9000/289351.pdf' -o "$cup/after.pdf"
pdftotext "$cup/before.pdf" "$cup/before.txt"
pdftotext "$cup/after.pdf" "$cup/after.txt"
for day in 20080318 20080319 20080415 20080416 20080506 20080507 20080524; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard?dates=$day" -o "$cup/$day.json"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2007 > "$cup/bracket.json"
```

Fourteen faulty inputs failed, including a changed home ground, wrong kick totals and an incorrect division threshold. The following two seasons still produce the same brackets.

## Playing Ligue 1 in 2007/08

New careers from the 2002 and 2005 academies can reach this edition. The 380 dates contain no results. A separate replay fed in the real scores. It matched all 20 final records from each club's point of view. The table includes only matches already played. Lens catches up on rounds 3, 6, 19 and 31 in its eighth, 15th, 28th and 32nd matches. All seven delayed games appear once. Six fall after the following round opens.

Two independent runs, one including cards, each covered 7,600 fixtures across 20 club views, 34 live games, 39 calls, 16 decisions and 949 reads. The all-draw test forces Article 307 down to discipline. The 380 home sides received 558 yellows and 28 reds. Away sides received 686 yellows and 43 reds. The validator checks the full distribution of yellow and red combinations on each side for ten editions through 2016/17. The 2016/17 sample excludes the abandoned game without card data. Twenty input changes that preserved the respective card totals all failed.

Chromium and WebKit took nine academy graduates through a delayed game at widths of 320, 328, 390 and 1080 pixels. Old results still matched at 11,147 checkpoints across 14 seasons, including 799 checkpoints from 20 older 2007/08 saves. Four new careers covered 54 summers with 1,028 reads and three seasons outside Ligue 1.

## Playing the 2007/08 French Cup

The last 16 follow the audited bracket. The historical winners reproduce all 15 ties. Carquefou hosts Marseille and PSG at La Beaujoire in Nantes. When Marseille reaches the 6 May semifinal after playing on 4 May, the game moves it to 7 May. Two clear days are a scheduling choice for alternative results. All 16,384 paths covered 245,760 ties and 120 distinct pairings. Exactly 4,096 paths moved that semifinal. All 64 possible finals stayed at the Stade de France on 24 May.

The 109 careers covered 228 cup games, 46 finals, nine earlier shootouts and one final shootout. Two finals featured Lyon and PSG. All 690 altered saves failed validation. The 2008/09 rerun still covered 97 careers, 179 games, 32 finals and 480 rejected changes. In each browser, 11 cases covered Nantes, Marseille's move, a shootout on the moved date and in the final, plus starts, substitutions, injuries and rest. The review survived a reload without changing the league table.

Run both 2007/08 source checks above, then use a local build on port 4173 for the browser steps.

```sh
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2007 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2007 "$data/scores.json" --cards
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2007
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2007
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2007 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2007 $engine
done
```

## League source check for 2006/07

The [league comparison](../scripts/qa/french2018.py) checks 380 matches against [RSSSF](https://www.rsssf.org/tablesf/fran07.html), [BDFutbol](https://www.bdfutbol.com/es/t/tfra2006-07.html) and [Football Data](https://www.football-data.co.uk/mmz4281/0607/F1.csv). The [2006/07 LFP regulations](https://web.archive.org/web/20070716052748id_/http://www.lfp.fr/actualiteLFP/pdf/reglements/reglComp1.pdf) give the same Article 307 order as 2007/08. Nancy and Lorient both finished with 49 points and a goal difference of minus seven. Nancy scored 37 to Lorient's 33 and finished one spot higher. The bottom three went down.

Nantes vs Toulouse was stopped at 0-0 in the 87th minute on 19 May. Event 200434 shows full time at 0-0 and the CSV records a draw. The [season account](https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2006-2007), RSSSF and the final records agree on the 24 May award to Toulouse. Article 307 distinguishes a forfeit from a loss by penalty. In the latter case the winning club keeps its goals on the field. Here that means three points, zero goals. Toulouse finished third with 58 after beating Bordeaux 3-1. Counting the draw leaves them on 56 behind four teams on 57. Nantes finished with 34. Only the historical audit applies that ruling.

All 20 records reconcile. The three delayed games are PSG vs Toulouse in round 16 on 17 January and Bordeaux vs Nancy and Lyon vs Rennes in round 30 on 18 April. Bordeaux and Lyon contested the League Cup final on 31 March. Six completed league reports matched. Home totals were 572 yellow and 32 red cards. Away totals were 746 yellow and 44 red. The source dates have four-digit years. New careers follow the [2006/07 dates](#playing-ligue-1-in-200607). Older saves retain their own schedules.

```sh
data=$(mktemp -d)
curl -fsSL 'https://web.archive.org/web/20070716052748id_/http://www.lfp.fr/actualiteLFP/pdf/reglements/reglComp1.pdf' -o "$data/rules.pdf"
pdftotext -layout "$data/rules.pdf" "$data/rules.txt"
curl -fsSL 'https://fr.wikipedia.org/wiki/Championnat_de_France_de_football_2006-2007' -o "$data/fr"
curl -fsSL 'https://www.rsssf.org/tablesf/fran07.html' -o "$data/2007.html"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2006-07.html' -o "$data/bdf.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0607/F1.csv' -o "$data/0607-F1.csv"
for day in 20070117 20070418 20070510 20070519 20070526; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2006 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2006 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2006 > "$data/dates.json"
```

## Cup source check for 2006/07

The [2006/07 FFF rules](https://web.archive.org/web/20061206170857id_/http://www.fff.fr/common/ressources/236333.pdf) assign the ground to the second club when it is two levels or more below the first. Ligue 2 and National share a level. CFA and CFA2 share another. Tied games have two 15-minute periods, then penalties. Eleven top-flight clubs, two from Ligue 2, two from National and one from CFA reached the last 16.

* [The cup comparison](../scripts/qa/coupe2018.py) checks the 15 daily scoreboard entries against 15 individual match summaries. All entries say FT with two periods. Six summaries show extra time ending at 120 minutes, three followed by penalties. Montceau played Bordeaux, Lens and Sochaux at Stade Jean Laville in Gueugnon.
* RSSSF and the [English table](https://en.wikipedia.org/wiki/2006%E2%80%9307_Coupe_de_France) show Sedan losing 4-5 on kicks after a 1-1 draw. The individual kicks in that same table add up to five scored and one missed for Sedan and six scored for Nantes. The [match note](https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/summary?event=218629), [Nantes season](https://fr.wikipedia.org/wiki/Saison_2006-2007_du_FC_Nantes_Atlantique), [French results](https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2006-2007) and [German results](https://de.wikipedia.org/wiki/Coupe_de_France_2006/07) agree on 5-6. The check requires both the discrepancy and that correction.
* Event 218635 repeats Marseille's league ground for the final. RSSSF, the French results and the [final report](https://en.wikipedia.org/wiki/2007_Coupe_de_France_final) place the match in Saint-Denis at the Stade de France. Sochaux beat Marseille on penalties 5-4 after 2-2 on 12 May. The check reverses the kicks when putting Marseille first.
* All 15 historical ties allow two clear days either side in Ligue 1. Eight of 112 possible later pairings conflict. Four feature Bordeaux on 17 April and four feature Lyon on 18 April. The first common date with two clear days for each group is 25 April. The [career draw](#playing-the-200607-french-cup) uses that date for these eight possible ties.

```sh
cup=$(mktemp -d)
curl -fsSL 'https://web.archive.org/web/20061206170857id_/http://www.fff.fr/common/ressources/236333.pdf' -o "$cup/rules.pdf"
pdftotext "$cup/rules.pdf" "$cup/rules.txt"
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2006-2007' -o "$cup/fr"
curl -fsSL 'https://en.wikipedia.org/wiki/2006%E2%80%9307_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2007_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2006/07' -o "$cup/de"
curl -fsSL 'https://fr.wikipedia.org/wiki/Saison_2006-2007_du_FC_Nantes_Atlantique' -o "$cup/nantes"
api='https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france'
for day in 20070130 20070131 20070227 20070228 20070417 20070418 20070512; do
  curl -fsSL "$api/scoreboard?dates=$day" -o "$cup/$day.json"
done
for event in $(seq 218621 218635); do
  curl -fsSL "$api/summary?event=$event" -o "$cup/summary$event"
done
python3 -B scripts/qa/coupe2018.py "$data" "$cup" --2006 > "$cup/bracket.json"
```

All 32 altered league and cup examples failed. The 2007/08 through 2009/10 cup draws were unchanged, as were all ten league calendars through 2016/17.

## Playing Ligue 1 in 2006/07

New academy careers can reach this edition from 2001 at age 13 and 2004 at 16. The 380 fixture records have no scores. The historical replay checks the real scores and the ruling on Nantes vs Toulouse. A 0-0 draw in a player's career still gives each club a point. All 20 final records matched from each club's perspective. The table counts the delayed games only after the clubs play them. PSG and Toulouse play round 16 as their 20th game. Bordeaux, Nancy, Lyon and Rennes play round 30 as their 32nd game.

With and without recorded cards, each audit covered 7,600 games across the 20 club views, 26 live matches, 51 calls, 19 decisions and 956 save reads. An all-draw comparison tested the disciplinary tiebreak. The checker compares every combination of yellow and red cards at home and away for 11 seasons through 2016/17. It rejected all 22 changes that preserved the card totals but altered the distribution.

Chromium and WebKit each followed all six clubs through intake, signing, the delayed game, a reload and the next fixture at widths from 320 to 1080 pixels. The old saves matched at all 11,942 checkpoints in 15 seasons including 795 in 2006/07. The summer audit covered 54 transitions, three outside Ligue 1 and 1,014 reads.

## Playing the 2006/07 French Cup

The last 16 follow the audited bracket. The historical winners reproduced all 15 pairings. Montceau hosts Bordeaux, Lens and Sochaux at Stade Jean Laville in Gueugnon. If Bordeaux or Lyon reaches a semifinal, its tie moves from 17 or 18 April to 25 April for the delayed league games. Two clear days either side is a simulation choice for alternative draws. Of 16,384 paths, 4,096 needed the move for Bordeaux and 4,096 for Lyon. The overlap was 1,024 paths. The other 9,216 moved neither match. The audit covered 245,760 ties, 120 distinct pairings and all 64 finals. Every final was at the Stade de France on 12 May.

In 117 careers, 287 games included 45 finals after each club's 36th league game. Two finals matched the original pairing. Earlier rounds included 21 shootouts and the finals included six. The save checker rejected all 675 altered examples. The 2007/08 rerun still covered 109 careers, 228 games, 46 finals and 690 rejected changes. Each browser checked ten cases including Gueugnon, both semifinal moves, a substitute, injuries and a shootout in Saint-Denis. Reloading the review left the league table unchanged.

Run the two 2006/07 source checks above. Then point the browser scripts at a local build on port 4173.

```sh
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2006 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2006 "$data/scores.json" --cards
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2006
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2006
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2006 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2006 $engine
done
```

## League and cup source checks for 2005/06

The [league check](../scripts/qa/french2018.py) compares RSSSF, BDFutbol and Football Data. All 380 scores and played dates agree. RSSSF and BDFutbol also agree on the round numbers. All 20 final records match, including PSG and Monaco on 52 points and plus six, separated by goals scored, 44 to 42. The same checker reproduced the stored calendars for all 13 subsequent editions through 2018/19.

The opener was 29 July 2005. Lille vs Toulouse on 24 August opened round five early. Eight games finished after another round began. Round 24 alone includes four such games. On 15 January Saint-Étienne vs Toulouse stopped at 0-0 in the 15th minute due to a frozen pitch. ESPN event 192467 is marked abandoned. Only the 1-3 replay on 1 February counts, event 194715. Auxerre vs Marseille and Rennes vs PSG followed the cup final on 3 May before round 37. That gives ten late games in total. The check uses 13 completed reports plus the abandoned entry.

The [cup check](../scripts/qa/coupe2006.py) reconciles all 15 ties from the last 16. RSSSF gives the played dates. The French and German summaries give the clubs, divisions and scores, including extra time for Calais vs Brest and Rennes vs Montpellier. The English table labels Nantes second tier in the Calais quarter-final. The league records and both other tables put them in Ligue 1. Lyon-Duchère hosted PSG at Gerland. Colmar hosted Rennes at Stade de l'Ill in Mulhouse. Calais hosted Nantes at Stade Félix-Bollaert in Lens. PSG won 2-1 against Marseille at Stade de France in Saint-Denis on 29 April.

Every historical tie has two clear days either side in the top flight. Two alternate quarter-finals involving Sochaux would need to move from 11 to 12 April. Of 64 possible finals, 34 involve Nantes, Lille, Lyon, Sochaux or Bordeaux and conflict with round 36. The closest earlier date that works for all 34 is 26 April. The game uses that date for those simulated finals. These checks cover only Ligue 1 conflicts. Twenty-one changed inputs were rejected. The exact season rulebooks and remaining venues still need checking.

```sh
data=$(mktemp -d)
cup=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran06.html' -o "$data/2006.html"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2005-06.html' -o "$data/bdf.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0506/F1.csv' -o "$data/0506-F1.csv"
for day in 20050729 20051111 20060115 20060201 20060208 20060214 20060307 20060423 20060429 20060503 20060513; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
done
python3 -B scripts/qa/french2018.py "$data" --2005 --clock > "$data/calendar.json"
python3 -B scripts/qa/french2018.py "$data" --2005 --results > "$data/scores.json"
python3 -B scripts/qa/french2018.py "$data" --2005 > "$data/dates.json"
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2005-2006' -o "$cup/fr"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2005/06' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2005%E2%80%9306_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2006_Coupe_de_France_final' -o "$cup/final"
curl -fsSL 'https://fr.wikipedia.org/wiki/Saison_2005-2006_du_Paris_Saint-Germain' -o "$cup/paris"
curl -fsSL 'https://fr.wikipedia.org/wiki/Saison_2005-2006_du_Stade_rennais_FC' -o "$cup/rennes"
python3 -B scripts/qa/coupe2006.py "$data" "$cup" "$data/dates.json" > "$cup/bracket.json"
```

## Playing Ligue 1 in 2005/06

For a new French player, start at 13 in 2000 or 16 in 2003. The senior season starts in 2005. Saves without the season flag keep their fixture order. The archive supplies dates and pairings. The match engine decides the scores.

The clock accepts a July opening for this edition. PSG hosts Metz on 29 July. Only the completed Saint-Étienne vs Toulouse fixture on 1 February counts. Across 20 club views the [calendar checks](../scripts/qa/soccerCareerFrenchCalendar.mjs) followed 7,600 fixtures, ten delays, eight games moved past later rounds, 40 live games and 992 reads. We repeated the test with disciplinary records enabled. Replaying source scores in the test reconstructed all 20 final records. We assume the next season’s Article 307 order for deeper ties. The exact seasonal rulebook remains open.

The card model uses separate joint yellow and red frequencies for each side. Home teams got 552 yellows and 28 reds. Away teams got 774 yellows and 52 reds. Swapping reds across different yellow counts kept totals intact and failed validation on both sides in every season from 2005/06 through 2016/17.

Ten academy careers in each browser signed first-team offers, played a delayed match and reopened it. The long check crossed 54 summers, including three outside Ligue 1, with 1,092 save reads. All 12,738 checkpoints in the prior-save comparison matched, including 796 in 2005/06.

## Playing the 2005/06 French Cup

The cup starts in the last 16. The [edition summary](https://de.wikipedia.org/wiki/Coupe_de_France_2005/06) describes host priority for a difference of at least two competition groups, extra time and a shootout if needed. Ligue 2 and National share one group. CFA and CFA 2 share another. The [source check](../scripts/qa/coupe2006.py) covers the borrowed grounds listed above. Other borrowed grounds and the original rulebook still need evidence.

The [bracket check](../scripts/qa/soccerCareerCoupePaths.mjs) followed 16,384 paths and 245,760 ties. Sochaux moves to 12 April in 8,192 paths. In 8,704 paths a finalist has a Ligue 1 game too close to the Saturday final. These finals move to 26 April. Both changes apply in 5,120 paths. These dates are a game rule for two clear days on either side. The original PSG vs Marseille final stays on 29 April in Saint-Denis.

The [career check](../scripts/qa/soccerCareerCoupe2021.mjs) played 323 games across 130 careers with 2,479 save reads. Of 69 finals, five matched the recorded pairing and 49 moved. The simulation reached 25 earlier shootouts and six in finals. All 1,035 altered saves were rejected. The same checker still passed the 2006/07 sample of 117 careers. Twenty browser cases covered the three borrowed grounds, a player out injured, a substitute, a moved quarter-final, a moved final and shootouts. Cup games left the league record unchanged.

Run the source commands above first, then use a local build on port 4173.

```sh
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2005 "$data/scores.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2005 "$data/scores.json" --cards
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2005
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2005
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2005 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2005 $engine
done
```

## French source checks for 2004/05 and its prior standings

The 2003/04 table now supplies opening strength for a new [2004/05 career](#playing-ligue-1-in-200405). The earlier year remains outside the playable calendar.

The [league audit](../scripts/qa/french2018.py) rebuilt all 20 final records in each season from Football Data and compared the 380 results per season with RSSSF and BDFutbol. Both sets of sources agree on the scores and the two round lists agree. In 2003/04 the audit checked all positions against the stored league history. Guingamp and Le Mans finished on 38 points and minus 22, with 36 and 35 goals. They went down with Montpellier. Caen, Istres and Saint-Étienne came up. Six matches finished after a later round began and two more took place on 18 April, a week after the rest of round 32. Ten ESPN events cover the opener, delays and last day.

For 2004/05 RSSSF groups round 13 under 6 November. BDFutbol, Football Data and ESPN events 168464, 168465 and 168466 put Istres vs Lille, Nantes vs Auxerre and PSG vs Marseille on 7 November. The other seven stayed on Saturday. Among the five delays Monaco vs Lille has two ESPN records. The postponed 29 April entry 182360 is a 0-0 placeholder. The 1 May event 182991 records a 2-0 home win. Seventeen completed events checked. Nice and Toulouse finished on 46 points and minus seven. Nice scored 38, Toulouse 36. Goals scored explain both observed ties. Deeper tiebreaks and the exact rulebooks remain open. Neither CSV supplies match card counts.

The [cup audit](../scripts/qa/coupe2005.py) checks 15 ties. RSSSF, the French summary and German results give Boulogne a 3-2 win over Nantes. The English summary prints 1-0. The German round dates and RSSSF cover the 16 March match missing from the French introduction. The German notes omit extra time for Rennes vs Monaco, which the other three record. All four quarter-finals needed extra time. The English report puts Boulogne vs Auxerre in Lens at Stade Félix-Bollaert. Auxerre won the 4 June final 2-1 against Sedan at Stade de France. The English final attendance differs from the French and German records. Leave that figure out.

All played ties have two clear days either side in Ligue 1. Of the alternative quarter-finals, two with Lyon would fit on 20 April and two with Nice on 19 April. In the remaining two, PSG plays league games on the 17th and 22nd. The 13th fits against either Boulogne or Nantes. The simulation uses those three alternatives. Other grounds and competition clashes still need checks.

```sh
for year in 2003 2004; do
  data=$(mktemp -d)
  if [ "$year" = 2003 ]; then league04="$data"; fi
  end=$((year+1))
  last=$(printf '%02d' "$((end%100))")
  code=$(printf '%02d%02d' "$((year%100))" "$((end%100))")
  curl -fsSL "https://www.rsssf.org/tablesf/fran$last.html" -o "$data/$end.html"
  curl -fsSL "https://www.bdfutbol.com/es/t/tfra$year-$last.html" -o "$data/bdf.html"
  curl -fsSL "https://www.football-data.co.uk/mmz4281/$code/F1.csv" -o "$data/$code-F1.csv"
  days="20030801 20040121 20040127 20040128 20040204 20040416 20040418 20040523"
  if [ "$year" = 2004 ]; then
    days="20040806 20041106 20041107 20050316 20050429 20050501 20050528"
  fi
  for day in $days; do
    curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$data/$day.json"
  done
  python3 -B scripts/qa/french2018.py "$data" --$year --clock > "$data/calendar.json"
  python3 -B scripts/qa/french2018.py "$data" --$year --results > "$data/scores.json"
  python3 -B scripts/qa/french2018.py "$data" --$year > "$data/dates.json"
done
cup=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2004-2005' -o "$cup/fr"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2004/05' -o "$cup/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Coupe_de_France' -o "$cup/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2005_Coupe_de_France_final' -o "$cup/final"
python3 -B scripts/qa/coupe2005.py "$data" "$cup" "$data/dates.json" > "$cup/bracket.json"
```

## Playing Ligue 1 in 2004/05

In a new Soccer Career choose France, age 16 and the 2002 intake in the 2000s. A player who earns a home offer can start a senior season in 2004. The [academy](../src/lib/soccerCareerHistoricalLigue1.ts) shows the 20 potential parents in alphabetical order. Caen, Istres, Metz, Saint-Étienne and Toulouse were outside Ligue 1 at intake. Opening strength comes from 2003/04. The promoted clubs Caen, Istres and Saint-Étienne start at base strength. Lyon and PSG have automatic Champions League entry, Monaco faces the qualifying draw. Full continental format checks are still open.

The [season file](../src/data/frenchCareerCalendar2004.json) stores dates and opponents. The engine plays the games. Without the new flag a 2004 career keeps its existing behavior. Invalid order, a wrong year and a request for historical cards without source counts all failed validation. Neither CSV for the two source seasons has match card counts.

The [calendar check](../scripts/qa/soccerCareerFrenchCalendar.mjs) replayed all 380 historical matches for each of 20 clubs and reproduced all 20 final records in every view. Twenty attempts to import another edition's ruling failed. In played careers, 30 live games included 57 calls and 18 decisions across 965 save reads. Bastia hosted Lyon on 1 February before the next round started. Five fixtures ran past a later round.

| Played | Round | Home | Away |
| --- | ---: | --- | --- |
| 16 March | 23 | Strasbourg | Monaco |
| 16 March | 24 | Saint-Étienne | AC Ajaccio |
| 16 March | 27 | Sochaux | Metz |
| 29 April | 27 | Auxerre | Toulouse |
| 1 May | 32 | Monaco | Lille |

Chromium and WebKit each played and reopened all five delayed fixtures from academy starts. The [long career check](../scripts/qa/soccerCareerFrenchAcademy.mjs) crossed 77 summers, three outside Ligue 1, in 1,573 reads. Prior save comparisons matched 12,738 checkpoints in 16 editions. A separate comparison matched 80 reads from 20 unflagged starts through the first senior season in 2004. Those old academy requests retained the eight available French choices and the existing fallback for the other twelve.

## Playing the 2004/05 French Cup

The last 16 use the [draw](../src/lib/soccerCareerCoupeCalendar.ts) and dates checked above. Boulogne vs Auxerre uses the borrowed ground in Lens. The final is on 4 June at Stade de France in Saint-Denis, after the league finishes. The engine uses the two-group difference for home priority, then extra time and kicks if needed. The archived results are for checking dates, hosts and paths only.

Six possible quarter-finals would leave a team less than two clear days between games. PSG against Boulogne or Nantes moves from 20 to 13 April. Nice against Albi or Sochaux moves from 20 to 19 April. Lyon against Rennes or Monaco moves from 19 to 20 April. These are simulated dates. All 16,384 paths covered 245,760 ties, 120 distinct pairings and 64 possible finals. Each switch applied to 8,192 paths. Exactly two applied to 6,144 paths, all three to 2,048 and none to 2,048.

In 150 [cup careers](../scripts/qa/soccerCareerCoupe2021.mjs), 331 matches included 51 finals, 15 with extra time and four with kicks. Players won 25 finals. The simulations produced 297 quarter-final moves and a champion other than Auxerre in 138 careers. No sampled player final happened to repeat Auxerre vs Sedan. The separate historical replay covered that pairing. The checks read 2,617 saves and rejected 765 damaged versions. The 2005/06 comparison retained its 130 careers, 323 games, 69 finals and 1,035 rejections.

Each browser covered ten cup scenarios, including the three moves, a substitute appearance, Lens and a final on kicks. The league record stayed intact after each saved review. Check the remaining grounds, other competition clashes and original rulebooks before signing off.

```sh
# Use the 2004/05 data and cup directories from the source check above.
node scripts/qa/soccerCareerFrenchCalendar.mjs "$data/dates.json" --2004 "$data/scores.json"
node scripts/qa/soccerCareerCoupePaths.mjs "$data/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup/bracket.json" "$data/dates.json" --2004
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2004
for engine in '' --webkit; do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2004 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2004 $engine
done
```

## French source checks for the 2003/04 cup and 2002/03 league

The 2003/04 cup is now playable. The 2002/03 league supplies the prior records. For the 2002/03 prior field the [league audit](../scripts/qa/french2018.py) reproduced 20 records from 380 scores and compared dates across RSSSF, Football Data and BDFutbol. Both sources that list rounds agreed. Eleven games took place after a later round began. Fifteen ESPN reports confirmed dates and scores. RSSSF locates Marseille vs Nantes in Lyon and AC Ajaccio vs Guingamp in Bastia. ESPN lists the usual home grounds. The BDFutbol match rows for [Marseille vs Nantes](https://www.bdfutbol.com/es/p/p.php?id=670761) and [AC Ajaccio vs Guingamp](https://www.bdfutbol.com/es/p/p.php?id=670773) list Stade de Gerland and Armand Cesari respectively. That supports the RSSSF locations. The date file carries no ground names. Monaco stayed up after appeal. Le Havre, Sedan and Troyes went down. Le Mans, Metz and Toulouse came up.

The [cup audit](../scripts/qa/coupe2004.py) compared 15 ties from the last 16. Bayonne was drawn first against PSG but the game took place at Parc des Princes. The German record lists PSG first. RSSSF and the French record list Bayonne first. All agree on a 2-0 PSG win. Three ties ended on kicks. PSG beat Châteauroux 1-0 in Saint-Denis on 29 May. Sources differ on attendance and the goal minute, so omit both.

All 15 played games leave two clear days on both sides in Ligue 1. In a simulation, Auxerre against Bayonne or PSG could use 17 March, Toulouse against Nantes or Brest could use 10 March and Monaco against any of the four potential semi-final opponents could use 27 April. The playable calendar below checks these matchups against the league. Rejected 31 changes to the league, cup, match reports and alternative paths. Also compared all 16 league calendars from 2003/04 to 2018/19 with the prior checks.

```sh
# Keep the league directory for 2003/04 from the earlier source check as league04.
prior=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran03.html' -o "$prior/2003.html"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2002-03.html' -o "$prior/bdf.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0203/F1.csv' -o "$prior/0203-F1.csv"
for day in 20020802 20020803 20020810 20030118 20030215 20030219 20030314 20030318 20030319 20030408 20030524; do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$prior/$day.json"
done
python3 -B scripts/qa/french2018.py "$prior" --2002 --clock > "$prior/calendar.json"
cup04=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2003-2004' -o "$cup04/fr"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2003/04' -o "$cup04/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2003%E2%80%9304_Coupe_de_France' -o "$cup04/cup"
curl -fsSL 'https://en.wikipedia.org/wiki/2004_Coupe_de_France_final' -o "$cup04/final"
python3 -B scripts/qa/coupe2004.py "$league04" "$cup04" "$league04/dates.json" > "$cup04/bracket.json"
```

## Playing Ligue 1 in 2003/04

In a new Soccer Career choose France, the 2000s and age 16 in 2001. The academy list is alphabetical. In 2001/02 the division still had 18 teams and was called Division 1. Of the 20 possible senior clubs, AC Ajaccio, Le Mans, Nice, Strasbourg and Toulouse were outside that division at intake. The 2001 card lookup recognizes the longer names of Bordeaux, Sochaux, Guingamp and Montpellier. In 200 reads of 40 older youth histories, only the age 14 division field for Bordeaux and Sochaux in 2001 changed. Both previously had a blank label. All other saved fields matched.

The opening strengths and European places use [2002/03 results](#french-source-checks-for-the-200304-cup-and-200203-league). Lyon and Monaco enter directly. Marseille gets a qualifying place. PSG misses out. The game includes 380 dates without scores and checks each user match against the visible date. In the historical replay, Guingamp and Le Mans both earned 38 points with a goal difference of minus 22. Guingamp scored 36 to Le Mans's 35 and ranked higher despite losing both meetings. This supports goals scored ahead of head-to-head for this edition. More detailed tie rules and card data still need independent sources.

[Calendar checks](../scripts/qa/soccerCareerFrenchCalendar.mjs) compared every record from all 20 club views, 7,600 fixture projections. They rejected 20 out-of-season rulings. Six late fixtures crossed rounds and another two finished round 32 on 18 April. Bordeaux and Monaco played on 21 May. The remaining nine results on 23 May stayed hidden until the final round settled. The checks covered 36 live games, 60 calls, 18 decisions and 974 reads. [Browser checks](../scripts/qa/soccerCareerSpanishAcademyBrowser.mjs) covered Nice, Sochaux, Metz, Bordeaux, Montpellier, Guingamp, Lille and Rennes in both engines, including the postponed fixtures and the next opponent after resuming.

Earlier saves keep the old opt-in. All 12,738 checkpoints in 16 prior editions and 40 separate histories without the 2003 or 2004 calendar flag matched the previous build. [Summer checks](../scripts/qa/soccerCareerFrenchAcademy.mjs) covered 101 transitions and 2,056 reads. Three transitions left the league.

## Playing the 2003/04 French Cup

The [cup](../src/lib/soccerCareerCoupeCalendar.ts) starts in the last 16. Seven top-flight clubs can play from this round. Bayonne was the designated host against PSG in Paris. The offer and result list Bayonne first. PSG gets the ground advantage at Parc des Princes. The six later ground names are tied to exact fixtures. The final is neutral in Saint-Denis on 29 May.

The [draw check](../scripts/qa/soccerCareerCoupePaths.mjs) played all 16,384 paths, including 120 possible pairings and 64 possible finals. To leave two clear days around Ligue 1 matches, 8,192 paths moved an Auxerre quarter-final from 16 to 17 March, 8,192 moved a Toulouse quarter-final from 17 to 10 March and 4,096 moved a Monaco semi-final from 28 to 27 April. All three changes occurred together on 1,024 paths. These are simulated alternatives. Other competitions still need their own conflict checks.

The [career check](../scripts/qa/soccerCareerCoupe2021.mjs) covered 200 careers, 343 cup appearances on the schedule, 34 finals, 2,889 reads and 510 rejected save changes. The 2004/05 comparison covered another 150 careers, 331 ties and 765 rejected changes. [Browser checks](../scripts/qa/soccerCareerCoppaLiveBrowser.mjs) covered 11 cases in both engines including two shootouts, a substitute and the same Auxerre tie with a healthy starter and an injured player. Only the injured player had to simulate it.

```sh
# Use the league04 and cup04 source directories described above.
python3 -B scripts/qa/french2018.py "$league04" --2003 > "$league04/dates.json"
python3 -B scripts/qa/french2018.py "$league04" --2003 --results > "$league04/results.json"
python3 -B scripts/qa/french2018.py "$league04" --2003 --clock | cmp - src/data/frenchCareerCalendar2003.json
python3 -B scripts/qa/coupe2004.py "$league04" "$cup04" "$league04/dates.json" > "$cup04/draw.json"
node scripts/qa/soccerCareerFrenchCalendar.mjs "$league04/dates.json" --2003 "$league04/results.json"
node scripts/qa/soccerCareerCoupePaths.mjs "$league04/dates.json"
node scripts/qa/soccerCareerCoupe2021.mjs "$cup04/draw.json" "$league04/dates.json" --2003
node scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2003
for engine in "" --webkit
do
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-2003 $engine
  PORT=4173 TZ=UTC node scripts/qa/soccerCareerCoppaLiveBrowser.mjs --france-2003 $engine
done
```

## International fixtures around the March 2003 quarter-finals, batch 301

The [international check](../scripts/qa/coupe2003International.py) uses the same three-calendar-day gap as the [club calendars](../scripts/qa/coupe2003Calendar.py). This is a simulation safeguard. It does not establish a federation ban. No alternative tie is scheduled.

[Lille’s season list](https://fr.wikipedia.org/wiki/Saison_2002-2003_du_LOSC_Lille_M%C3%A9tropole) and [Sylvain N’Diaye’s record](https://www.national-football-teams.com/player/5824/Sylvain_N_Diaye.html) put him at Lille in 2002/03. He played for Senegal in [the 0-0 draw with Gambia](https://www.national-football-teams.com/matches/report/18719/Gambia_Senegal.html) on 30 March. Both the match and player records show him leaving after 69 minutes. The 11v11 listing has the score but no lineups. [Wasquehal’s ground history](https://fr.wikipedia.org/wiki/Entente_sportive_de_Wasquehal) identifies Stadium Lille Métropole in Villeneuve-d’Ascq as the club’s home from 1997/98 through 2004/05. Availability on a revised cup date is still unknown.

| Tie | Too close to N’Diaye’s match | Check other international duty | Other gaps, still unapproved |
| --- | --- | --- | --- |
| Wasquehal vs Lille | 31 March and 1 April | 2 April | 25 March, 8 and 9 April |
| Bordeaux vs Lille | 28 March through 1 April | 27 March and 2 April | 11, 25 and 26 March, 8 April |

The [Euro qualifying record](https://www.rsssf.org/tables/04e.html) and [French national results](https://www.rsssf.org/tablesf/fran-intres.html) agree on France vs Malta at Lens on 29 March and Israel vs France at Palermo on 2 April. These dates flag checks. They do not prove an individual call-up. For example, Lille’s Vladimir Manchev played for Bulgaria in 2003. He is absent on the [2 April team sheet in Tallinn](https://www.11v11.com/matches/estonia-v-bulgaria-02-april-2003-251054/).

The French and German cup tables give the weekend of 15 and 16 March. ESPN returns no entries on either day. The conflicting Schiltigheim vs Rennes dates in the [earlier audit](#2000-intake-and-200203-venues-batch-298) still need a contemporary report. The absence of an entry cannot settle the date. The 2002/03 playable schedule remains closed.

Use the league, cup and extra folders from the calendar check below. The negative checks rejected ten changes to the ground, player, dates, international results or substitutions. This command runs the source comparison.

```sh
duty=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Saison_2002-2003_du_LOSC_Lille_M%C3%A9tropole' -o "$duty/losc"
curl -fsSL 'https://fr.wikipedia.org/wiki/Entente_sportive_de_Wasquehal' -o "$duty/wasc"
curl -fsSL 'https://www.national-football-teams.com/matches/report/18719/Gambia_Senegal.html' -o "$duty/banjul"
curl -fsSL 'https://www.national-football-teams.com/player/5824/Sylvain_N_Diaye.html' -o "$duty/ndiaye"
curl -fsSL 'https://www.rsssf.org/tables/04e.html' -o "$duty/uefaEuro"
curl -fsSL 'https://www.rsssf.org/tablesf/fran-intres.html' -o "$duty/france"
python3 -B scripts/qa/coupe2003International.py "$prior" "$cup03" "$prior/dates.json" "$extra" "$duty"
```

## 2000 intake and 2002/03 venues, batch 298

The [2000/01 audit](../scripts/qa/french2001.py) rebuilt the 18-club Division 1 table from 306 games and the final appeal decisions. The on-field 1-0 for Saint-Étienne became a goalless win for Toulouse. The Metz vs Rennes draw became a 2-0 Rennes win. The Strasbourg replay still counted as a Metz victory. Metz vs Toulouse stayed 1-1. The RSSSF and LFP orders differ for 16th and 17th. Both clubs went down. Keep those two positions unset in the common data.

The [intake check](../scripts/qa/soccerCareerFrenchIntake.mjs) tested each of 24 clubs in 2000, 2001 and 2002. The first pass missed Bordeaux and Guingamp in 2000 and Sedan in both 2000 and 2001. The French cards now accept the longer printed names in these two seasons only. The wider market lookup stays unchanged. The prior table for 2002/03 has 18 places. AC Ajaccio, Le Havre, Nice and Strasbourg enter at the promoted level. A 13-year-old at the 2000 intake can reach 2005/06. A 16-year-old would need 2002/03, which remains closed.

The [venue and calendar checks](../scripts/qa/coupe2003Calendar.py) add evidence to the older notes below. The [Bourg club history](https://fr.wikipedia.org/wiki/Football_Bourg-en-Bresse_P%C3%A9ronnas_01) puts the Auxerre tie at Gerland in Lyon. The [Schiltigheim record](https://fr.wikipedia.org/wiki/Sporting_Club_Schiltigheim) and [Rennes account](https://fr.wikipedia.org/wiki/Saison_2002-2003_du_Stade_rennais_FC) agree on the Meinau in Strasbourg. Rennes lists 16 March. The other club's cited match listing, RSSSF and the English cup account give 15 March. Keep that discrepancy visible. The [stadium history](https://fr.wikipedia.org/wiki/Stade_de_la_P%C3%A9pini%C3%A8re) identifies Stade de la Pépinière in Buxerolles near Poitiers and lists Angoulême vs Auxerre. Use the historical stadium name and Buxerolles if displaying this tie.

| Potential quarter-final | Calendar check |
| --- | --- |
| Bordeaux vs Lille | 11 March leaves three days either side. Lille had already lost in the League Cup on 5 March. Bordeaux was out of Europe. |
| Wasquehal vs Lille | Reject 11 March. Wasquehal hosted Gueugnon on 13 March. With a minimum gap of three calendar days, 25 March is the first later gap and 8 April is another. Check international duty and ground availability before scheduling. |
| Guingamp vs Auxerre | 15 March fits the league, League Cup and recorded European results. Liverpool knocked Auxerre out before the March quarter-finals. |
| Guingamp vs Bourg-Péronnas | Guingamp can play on 15 March. The fourth-tier results matrix cannot confirm Bourg's date. Keep the alternative unapproved. |

The check covers the recorded domestic and European opponents. It cannot establish availability after a different European result. The original historical draw is unchanged. The calendar audit rejected nine modified source cases.

Use the earlier league and cup folders from the commands below. Run the following from the repository root with those folders available.

```sh
first=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran01.html' -o "$first/2001.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0001/F1.csv' -o "$first/0001-F1.csv"
python3 -B scripts/qa/french2001.py "$first" > "$first/final.json"
node scripts/qa/soccerCareerFrenchIntake.mjs "$first/final.json" "$league02/results.json"
extra=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/ec/ec200203.html' -o "$extra/uefa"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0203/F2.csv' -o "$extra/league"
curl -fsSL 'https://fr.wikipedia.org/wiki/Stade_de_la_P%C3%A9pini%C3%A8re' -o "$extra/venue"
curl -fsSL 'https://fr.wikipedia.org/wiki/Football_Bourg-en-Bresse_P%C3%A9ronnas_01' -o "$extra/bourg"
curl -fsSL 'https://fr.wikipedia.org/wiki/Sporting_Club_Schiltigheim' -o "$extra/sch"
curl -fsSL 'https://fr.wikipedia.org/wiki/Saison_2002-2003_du_Stade_rennais_FC' -o "$extra/rennes"
python3 -B scripts/qa/coupe2003Calendar.py "$prior" "$cup03" "$prior/dates.json" "$extra"
```


## Division 1 in 2001/02 and the 2002/03 French Cup sources

The [2001/02 check](../scripts/qa/french2002.py) reproduced the 18-club order, all 306 scores, 14 delayed games and 26 completed reports. It distinguished three postponed listings from finished matches. Montpellier vs Monaco and Marseille vs Auxerre were abandoned and replayed in full. For Marseille vs Metz, BDFutbol lists 16 February. RSSSF, Football Data and the completed ESPN match agree on 17 February. Nice won its licensing appeal, so Metz went down with Lorient. The top flight expanded by two clubs.

The [2002/03 cup audit](../scripts/qa/coupe2003.py) checked all 15 ties, the two Angoulême shootouts, the neutral final and the two published orders for PSG vs Auxerre. The winner is Auxerre, 2-1. Sources disagree about the time of the goals. RSSSF places Angoulême vs Auxerre in Buxerolles while the English entry uses Poitiers and names Stade de la Pépinière. Check the ground before displaying the location. Keep Bourg-Péronnas vs Auxerre in Lyon and Schiltigheim vs Rennes in Strasbourg on the venue checklist.

The original ties clear the league schedule. In a different draw Lille could face Bordeaux or Wasquehal and Guingamp could face Auxerre or Bourg-Péronnas. Only the Bordeaux tie can use 11 March. See the later calendar check above for Wasquehal and for both Guingamp ties. The source checks rejected 28 changed inputs and four more changes to the two disputed league grounds or match IDs.

```sh
# Keep the 2002/03 league directory as prior from the earlier source check.
league02=$(mktemp -d)
curl -fsSL 'https://www.rsssf.org/tablesf/fran02.html' -o "$league02/2002.html"
curl -fsSL 'https://www.bdfutbol.com/es/t/tfra2001-02.html' -o "$league02/bdf.html"
curl -fsSL 'https://www.football-data.co.uk/mmz4281/0102/F1.csv' -o "$league02/0102-F1.csv"
for day in 20010727 20020116 20020126 20020209 20020216 20020217 20020302 20020303 20020310 20020401 20020409 20020421 20020504
do
  curl -fsSL "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard?dates=$day" -o "$league02/$day.json"
done
python3 -B scripts/qa/french2002.py "$league02" > "$league02/results.json"
cup03=$(mktemp -d)
curl -fsSL 'https://fr.wikipedia.org/wiki/Coupe_de_France_de_football_2002-2003' -o "$cup03/fr"
curl -fsSL 'https://de.wikipedia.org/wiki/Coupe_de_France_2002/03' -o "$cup03/de"
curl -fsSL 'https://en.wikipedia.org/wiki/2002%E2%80%9303_Coupe_de_France' -o "$cup03/cup"
python3 -B scripts/qa/french2018.py "$prior" --2002 > "$prior/dates.json"
python3 -B scripts/qa/coupe2003.py "$prior" "$cup03" "$prior/dates.json"
```
