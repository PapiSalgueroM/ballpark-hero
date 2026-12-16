# Cremonese in the historical Soccer Career league book

Six historical Serie A tables had the verified membership and finish but did not link it to the playable club. That let the saved league replay show a generic opponent where Cremonese belonged. The fix links only the six rows to the supported club, with the original standings and verified field sizes intact. The separate 2026/27 club list still places Cremonese in Serie B. [Club history](https://uscremonese.it/storia/) · [2026/27 Serie B calendar](https://www.legab.it/seriebkt/calendario/2026-2027/stagione-regolare/cremonese)

| Season | Recorded finish | Evidence |
| --- | --- | --- |
| 1991/92 | 17th | [RSSSF](https://www.rsssf.org/tablesi/ital92.html) · [StatsCrew](https://www.statscrew.com/worldfootball/standings/l-ITASEA/y-1991) |
| 1993/94 | 10th | [RSSSF](https://www.rsssf.org/tablesi/ital94.html) · [StatsCrew](https://www.statscrew.com/worldfootball/standings/l-ITASEA/y-1993) · [MyJuve](https://www.myjuve.it/stagione-1993-94-juventus/serie_a-classifica-SerA-98.aspx) |
| 1994/95 | 13th | [RSSSF](https://www.rsssf.org/tablesi/ital95.html) · [StatsCrew](https://www.statscrew.com/worldfootball/standings/l-ITASEA/y-1994) |
| 1995/96 | 17th | [RSSSF](https://www.rsssf.org/tablesi/ital96.html) · [StatsCrew](https://www.statscrew.com/worldfootball/standings/l-ITASEA/y-1995) |
| 2022/23 | 19th | [RSSSF](https://www.rsssf.org/tablesi/ital2023.html) · [StatsCrew](https://www.statscrew.com/worldfootball/standings/l-ITASEA/y-2022) |
| 2025/26 | 18th | [RSSSF](https://www.rsssf.org/tablesi/ital2026.html) · [Official Lega Serie A classification](https://images.legaseriea.it/image/private/fl_attachment/prd/qh1hx4kdoeqm5bxyn9lo.pdf#page=1) |

All 88 focused cases passed. The generator agreed with the source and retained all 216 field sizes. The paired Lazio 2022 and 2025 replays showed the club once each, preserved the athlete's settled season and changed only the recovered opponent's identity. Populated saved snapshots continue to own their fixtures and results. Eight checks failed against the earlier linkage. Other historical alias diagnostics remain under review. [League checks](../../src/lib/soccerCareerLeagueSeasons.test.ts) · [Replay checks](../../src/test/soccerSeasonOpponents.test.ts)

The built Lazio archive passed all 18 checks at 390 and 1280 pixels. Boot added only the existing save version field and kept the original bytes in the recovery copy. Opening the archive and reloading then kept the admitted bytes exactly, showed the home and away Cremonese fixtures, kept all 38 rounds and reopened Lazio's stored 2-1 win over Roma. The served old-row control hit only the four Cremonese assertions and held the original derby, table, recovery and admitted save. [Native check](../../scripts/playSoccerCareerOpponents.mjs)
