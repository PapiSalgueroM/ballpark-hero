# Five French senior clubs in historical Soccer Career leagues

| Career club | Verified top-flight start years | Canonical joins | Historical save names retained |
| --- | --- | ---: | --- |
| Nancy | 1990, 1991, 1996, 1998, 1999, 2005 through 2012, 2016 | 14 | `AS Nancy-Lorraine`, `AS Nancy Lorraine` |
| Grenoble | 2008 and 2009 | 2 | `Grenoble Foot 38` |
| Boulogne | 2009 | 1 | `US Boulogne-sur-mer CO`, `U.S. Boulogne Cote d'Opale` |
| Dijon | 2011 and 2016 through 2020 | 6 | `Dijon FCO` |
| Reims | 2012 through 2015 and 2018 through 2024 | 11 | `Stade de Reims` |

The eight initially flagged standings were Nancy 17th in 1990/91, 20th in 1991/92 and 18th in 1996/97, Grenoble 13th in 2008/09 and 20th in 2009/10, Boulogne 19th in 2009/10, and Dijon 20th and Reims 14th in 2020/21. The other 26 records use the long spellings of the same senior clubs. All 34 rows retain their original dates, spellings, positions, source lists and edition sizes. [Historical French standings through 1998](https://www.rsssf.org/tablesf/franfullhist.html) · [2008/09 standings](https://www.rsssf.org/tablesf/fran09.html) · [2009/10 standings](https://www.rsssf.org/tablesf/fran2010.html) · [2020/21 standings](https://www.rsssf.org/tablesf/fran2021.html) · [Ligue 1 ledger and per-edition sources](../../scripts/data/leagueSeasons/ligue-1.json)

- AS Nancy-Lorraine's official history starts in 1967 and the federation records its senior side as AS Nancy Lorraine. The older FC Nancy was a separate club. [AS Nancy-Lorraine history](https://www.asnl.net/95/club_histoire_presentation1967) · [FFF archive](https://www.fff.fr/208-parcours-coupe-as-nancy-lorraine.html)
- Grenoble Foot 38 dates its present senior club from the 1997 merger and records both Ligue 1 seasons and the 2011 insolvency. The LFP contemporaneously records its 2008 promotion. [Grenoble club history](https://gf38.fr/club-histoire/) · [2008 LFP general assembly](https://www.lfp.fr/assets/2007_2008_26_89_de672ae526.pdf#page=4)
- Boulogne's club history and the federation both record the senior side's 2009/10 Ligue 1 season. [USBCO history](https://www.usbco.com/club/forge-par-histoire) · [FFF archive](https://www.fff.fr/220-parcours-coupe-boulogne-usco.html)
- Dijon FCO dates its senior side from the 1998 merger. The federation archive records its two top-flight spells. [Dijon FCO history](https://www.dfco.fr/club/histoire-du-club/) · [FFF archive](https://www.fff.fr/178-parcours-l1-dijon-fco.html)
- Stade de Reims identifies its 2012 promotion as its return to Ligue 1 after rebuilding following the earlier liquidation. The federation archive identifies the same senior side in both spells. [2012 return](https://www.stade-de-reims.com/11-mai-2012-10-ans-deja/) · [FFF archive](https://www.fff.fr/191-parcours-l1-stade-de-reims.html)

All five are admitted to the current career pool in Ligue 2 from 2026. Historical lookup still requires a verified edition containing the relevant senior club. [2026/27 LFP calendar](https://www.lfp.fr/article/ligue-2-bkt-le-calendrier-de-la-saison-2026-2027) · [Career pool](../../src/data/soccerCareerClubPool.ts)

## Save and replay verification

A comparison against the frozen Palermo and Sochaux version generated 35 earlier careers using existing printed own-club names. It held their exact saved bytes, tables and results. An additional 25 PSG careers retained every previously named opponent's fixture slots, standings and simulation moments. The data-only control moved established opponents in each PSG career. The candidate fills only previously anonymous slots. A 2026 Ligue 2 saved squad containing all five clubs kept its exact held fixture labels and results.

| Simulated career archive | Added home and away slots | Earlier saved derby retained |
| --- | --- | --- |
| PSG, 2009/10 | Nancy 1 home and 20 away, Grenoble 17 home and 36 away, Boulogne 5 home and 24 away | PSG 3-0 Marseille at round 13 |
| PSG, 2020/21 | Dijon 8 away and 27 home, Reims 5 home and 24 away | Marseille 1-3 PSG at round 4 |

The focused source checks cover both archives, every new membership edition, the historic spelling fallbacks, and the current pool cutoff. The generator checks all 216 league editions. Native runner modes cover an earlier Boulogne or Dijon save and the related PSG replay at 390 and 1280 pixels. Each companion control changes the served old-name lookup. The compiled browser runs are pending. [League tests](../../src/lib/soccerCareerLeagueSeasons.test.ts) · [Replay tests](../../src/test/soccerSeasonOpponents.test.ts) · [Native runner](../../scripts/playSoccerCareerOpponents.mjs)

The `index-OyxA94it.js` browser run passed all 34 checks for each representative club at 390 and 1280 pixels. Boulogne and Dijon reopened archives under their earlier spellings. Existing PSG opponent positions and the saved Marseille results stayed in place. Each served alias control removed its older lookup and caught the two missing-table assertions while preserving the accepted bytes. [Browser checks](../../scripts/playSoccerCareerOpponents.mjs)
