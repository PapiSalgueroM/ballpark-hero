# Palermo and Sochaux historical Soccer Career membership

## Verified editions

| Club | Top-flight editions, in start-year terms | Rows | Earlier save spelling retained |
| --- | --- | ---: | --- |
| Palermo | Serie A from 2004 through 2012 and 2014 through 2016 | 12 | `US Città di Palermo` |
| Sochaux | French top flight from 1990 through 1994, 1998, and 2001 through 2013 | 19 | `FC Sochaux-Montbéliard` |

The published CAS decision found sporting succession between U.S. Città di Palermo and the current Palermo FC following the 2019 refoundation. Lega B counts earlier Palermo seasons in the current club's competition record. This linkage reads the senior team's sporting history. The current career pool still places Palermo in Serie B from 2026. [CAS 2020/A/7314](https://www.tas-cas.org/generated/assets/lists/c045720f-0f44-4e36-8b03-63c5dae256ee/Bulletin_TAS_2024-1.pdf#page=71) · [Lega B historical club totals](https://www.legab.it/seriebkt/ultime-news/serie-bkt-2026-2027-curiosita-e-statistiche-delle-20-squadre) · [2026/27 Palermo calendar](https://www.legab.it/seriebkt/calendario/2026-2027/stagione-regolare/palermo)

The French federation archive identifies FC Sochaux-Montbéliard in both editions that use only the long name in the league ledger. It finished 17th in 1998/99 and eighth in 2001/02. The club history records the 1930 merger and the transfer of club ownership in 2023. The career pool admits the club in Ligue 2 from 2026. [Club history](https://www.fcsochaux.fr/presentation-du-fcsm) · [Federation archive](https://www.fff.fr/213-parcours-coupe-fc-sochaux-montbeliard.html) · [1998/99 standings](https://www.rsssf.org/tablesf/fran99.html) · [2001/02 standings](https://www.rsssf.org/tablesf/fran02.html) · [2026/27 Ligue 2 calendar](https://www.lfp.fr/article/ligue-2-bkt-le-calendrier-de-la-saison-2026-2027)

The 31 ledger edits change only the canonical club name. Every edition keeps its size, printed spellings and sources, including both source positions for Palermo in 2005/06. The existing generator verifies all 216 editions. [Serie A ledger](../../scripts/data/leagueSeasons/serie-a.json) · [French league ledger](../../scripts/data/leagueSeasons/ligue-1.json)

## Save and replay verification

Five earlier engine-written saves kept their original bytes, club names, fixture labels and final tables. Removing the long-name lookup made the same saves open in Results view. The cases covered Palermo in 2005 and 2016 and Sochaux in 1998, 2001 and 2013.

| Saved career | Opponent newly shown | Reconstructed replay matchdays |
| --- | --- | --- |
| Lazio, 2005/06 | Palermo | 5 home, 24 away |
| Lazio, 2014/15 | Palermo | 16 away, 35 home |
| PSG, 1998/99 | Sochaux | 9 home, 26 away |
| PSG, 2001/02 | Sochaux | 11 home, 28 away |
| PSG, 2013/14 | Sochaux | 18 away, 37 home |

The exact predecessor and candidate produce the same earlier named fixtures, scores, recorded Roma and Marseille derbies, standings and moment plans in all five cases. The new names occupy formerly anonymous slots. A control that feeds the new names into the original draw moves existing opponent labels. Two saved 2026/27 squads preserve their exact fixture labels and results, including the in-division appearances of Palermo and Sochaux.

All 181 focused tests passed. The new regression tests check league editions, the two older names and placement after earlier linked clubs. The generator and whitespace checks passed. The exact built `index-CNjGM2VO.js` passed 30 Palermo checks and 32 Sochaux checks at 390 and 1280 pixels. Two separate served controls stripped only the selected alias. Each caught the two intended older table failures and intercepted all eight loads and reloads. The actual saved Lazio 2-1 Roma and Marseille 3-1 PSG results, existing named pairings and admitted bytes stayed exact. [League tests](../../src/lib/soccerCareerLeagueSeasons.test.ts) · [Replay tests](../../src/test/soccerSeasonOpponents.test.ts)
