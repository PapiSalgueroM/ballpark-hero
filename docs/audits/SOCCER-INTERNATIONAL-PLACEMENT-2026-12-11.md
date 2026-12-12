# Soccer international placement fixtures

The existing compact calendar uses World Cup years and runs the continental cups on shared alternate summers. New placement matches follow the competition and the game's represented edition. The two semi-final losers produce one saved fixture, with a separate random stream from the title bracket. A player receives a cap and statistics when they appear. Old saved brackets remain readable with no placement field.

| Competition | Placement rule in the game | Source evidence |
| --- | --- | --- |
| Men's World Cup | Third-place match in played World Cup editions | [FIFA knockout bracket](https://www.fifa.com/en/tournaments/mens/worldcup/2026/articles/knockout-stage-match-schedule-bracket), [Associated Press](https://apnews.com/article/52f94eda6ff6d268d38aaefbc446c525) |
| Copa América | From the 1993 knockout format | [RSSSF 1993 edition](https://www.rsssf.org/tables/93safull.html), [CONMEBOL 2024 and historic placement record](https://copaamerica.com/en/news/third-place-canada-uruguay-when-where-to-see-lineups-copa-america-2024) |
| Africa Cup of Nations | All supported historical formats from 1992, using the current structure in later modeled editions | [CAF regulations](https://www.cafonline.com/media/2c0jm3gj/afcon-regulations.pdf#page=46), [RSSSF editions](https://www.rsssf.org/tablesa/afrchamp.html) |
| Asian Cup | Legacy formats carried through the game's 2016 calendar. The 24-team format introduced in 2019 has no placement match. | [AFC history book](https://assets.the-afc.com/migration/a/f/afc-asian-cup-history-book-2019-edition#page=148), [RSSSF editions](https://www.rsssf.org/tablesa/asiachamp.html), [2027 regulations](https://assets.the-afc.com/downloads/tournament-regulations/AFC-Asian-Cup-Saudi-Arabia-2027%E2%84%A2-Competition-Regulations-20oct-upd.pdf#page=25) |
| Gold Cup | The game's 1992 and 1996 schedules. The 1992 slot uses the early format, with a match in the real 1991 and 1993 editions. Later mixed-format years await a separate edition map. | [Concacaf match archive](https://qa-backoffice.concacaf.com/en/gold-cup/news/gold-cup-all-time-third-place-results-scorers/), [AS edition summary](https://as.com/us/us/2019/07/05/futbol/1562352161_460553.html) |
| OFC Nations Cup | The 2000, 2012 and 2024 playable editions that coincide with a game tournament year | [OFC history](https://www.oceaniafootball.com/history-ofc-mens-nations-cup/), [RSSSF editions](https://www.rsssf.org/tableso/oceania-cup.html) |
| Men's Euros | No placement match for playable years. The final third-place match was 1980. | [UEFA 1980 archive](https://www.uefa.com/uefaeuro/history/news/025a-0eb31cb2ddca-3522043e6fe9-1000--euro-1980-all-you-need-to-know/), [The Sporting News](https://www.sportingnews.com/uk/football/news/third-place-match-euro-2024-bronze-medal/15045071c2a0e1e8d367ac00) |

The [Soccer Career tournament tests](../../src/lib/soccerCareerTournamentGoals.test.ts) verify both positive and negative edition controls. The [mounted panel checks](../../src/test/internationalPanelTruth.test.tsx) cover the new result and an archived roundtrip.

## Club Manager

When a manager's national team loses a semifinal in a supported edition, the season review offers a third-place fixture with tactics against the other semifinal loser. The saved result determines third or fourth place and appears in the next season's national campaign. Continuing before the finals simulates that same placement stage. The placement match uses a separate random stream from the final. A live finals save that already started under the old rules retains its saved results and finishes under those rules.

The mounted check plays and reloads the modeled Copa América placement and verifies the unchanged title result. The same suite covers a World Cup shootout elimination, a Euro semifinal with no placement match, automatic continuation, and a pre-change save that finishes on its original schedule. The format harness passed 461 checks, including 1,040 exact legacy manager-summer comparisons. [Club Manager tests](../../src/test/clubManagerNationalPlacement.test.tsx) · [Format harness](../../scripts/simIntlFormatHistory.mjs)
