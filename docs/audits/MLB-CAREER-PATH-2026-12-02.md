# MLB Career Path source reread, December 2, 2026

The November source check was completed on December 2. We fetched all 60 registered MLB people records, all 60 Baseball Reference player pages and the three registered franchise history pages. Each source returned HTTP 200. The verification record stores the URLs and the SHA-256 of each response body in the same order. The clue harness compares 717 displayed lines against those sources' recorded fields. [Verification record](../../scripts/data/mlbCareerPathVerified2026-10.json)

## Four changed cards

| Player | Result of the reread |
| --- | --- |
| Pete Alonso | His 2026 Silver Slugger brings his total to two. [Player record](https://www.baseball-reference.com/players/a/alonspe01.shtml) |
| Bobby Witt Jr. | His third Silver Slugger replaces the previous count of two. [Player record](https://www.baseball-reference.com/players/w/wittbo02.shtml) |
| Kyle Schwarber | His second Silver Slugger joins the one he won in 2022. [Player record](https://www.baseball-reference.com/players/s/schwaky01.shtml) |
| Yordan Alvarez | His 2026 AL MVP moves into the first award slot. He also won a Silver Slugger, which falls outside the card's four-award limit. [Player record](https://www.baseball-reference.com/players/a/alvaryo01.shtml) |

The MLB award lists and the Baseball Reference counts agree on these changes. [MLB's 2026 awards](https://www.mlb.com/awards/2026)

## Played clubs and regular season clues

For all 60 players the reread reproduced every position, debut, draft, first club and played-club history, along with all 181 regular season stat clues. The 26 active players' numbers and clubs cover games through September 27, 2026. The clue labels clubs as teams played for through that date. A signing alone adds no club to a career path.

We read the MLB transactions endpoint for each of the 26 active player IDs, September 28 through December 2 inclusive, with sportId=1. Four players had entries. Aaron Judge had two Yankees roster status entries, September 28 and October 8. Justin Verlander, Max Scherzer and Paul Goldschmidt entered free agency on October 29. Goldschmidt signed with the Mets on November 25. His last played club in the covered season was the Yankees. The other 22 IDs returned no transactions. [Judge](https://statsapi.mlb.com/api/v1/transactions?playerId=592450&startDate=09%2F28%2F2026&endDate=12%2F02%2F2026&sportId=1), [Verlander](https://statsapi.mlb.com/api/v1/transactions?playerId=434378&startDate=09%2F28%2F2026&endDate=12%2F02%2F2026&sportId=1), [Scherzer](https://statsapi.mlb.com/api/v1/transactions?playerId=453286&startDate=09%2F28%2F2026&endDate=12%2F02%2F2026&sportId=1), [Goldschmidt](https://statsapi.mlb.com/api/v1/transactions?playerId=502671&startDate=09%2F28%2F2026&endDate=12%2F02%2F2026&sportId=1), [Goldschmidt's playing history](https://www.baseball-reference.com/players/g/goldspa01.shtml)

## Titles and identity

All 60 player title histories and the 36 players with a corroborated World Series title matched the previous record. The offseason reread found no retroactive change to a pool player's title credit. The documented teammate exceptions for Clayton Kershaw, Ronald Acuna Jr., Sandy Koufax, Lou Gehrig and Jacob deGrom still apply. Koufax and Gehrig have different counts across sources, so neither gets a title clue. [Title years, source counts and exceptions](../../scripts/data/mlbCareerPathVerified2026-10.json)

| Identity check | MLB ID | Debut | Draft clue |
| --- | --- | --- | --- |
| Pedro Martinez | 118377 | 1992-09-24 | Undrafted |
| Randy Johnson | 116615 | 1988-09-15 | Second round, 1985 |
| Tony Gwynn | 115270 | 1982-07-19 | Third round, 1981 |
| Bob Gibson | 114756 | 1959-04-15 | Before the draft |

Randy Johnson was selected in different rounds in 1982 and 1985. A checked mutation wrote the second round next to 1982 on both the card and the record. The previous harness accepted this combination. It now requires the round, pick when shown, and year to occur in one draft entry. A second set of controls exercised duplicate identities, an invented title, a single-host citation, an incorrect teammate exception, a wrong played club, an active player classified as retired, and an overdue source read. Each failed its intended check. [Johnson's complete draft line](https://www.baseball-reference.com/players/j/johnsra05.shtml), [offline harness](../../scripts/simMlbCareerPathFacts.mjs)

The next scheduled check is January 19, 2027, after the BBWAA Hall of Fame election announcement. The harness flags an overdue check from January 20. [Hall of Fame schedule](https://baseballhall.org/news/2027-bbwaa-hall-of-fame-ballot-announced)
