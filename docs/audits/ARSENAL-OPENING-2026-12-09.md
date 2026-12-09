# Arsenal opening roster audit, 9 December 2026

Club Manager's modern 2026/27 Arsenal seed held 25 rows. The 3 September registration records and the 2026/27 European squad confirm 22 senior players and two registered Under-21 players in that seed. The age cutoff is 1 August 2026. The club affiliation cutoff is the close of the summer transfer window. [Premier League registrations](https://www.premierleague.com/en/news/4706139), [UEFA Arsenal squad](https://www.uefa.com/uefachampionsleague/clubs/52280--arsenal/squad/)

The age column shows the previous baked age followed by the age computed from the published date of birth. Row IDs come from the roster age basis. The DFB and FootballSquads season records agree on the dates below except as noted after the table. [DFB season archive](https://datencenter.dfb.de/competitions/champions-league/seasons/2026-2027/teams/fc-arsenal), [FootballSquads season archive](https://www.footballsquads.co.uk/eng/2026-2027/engprem/arsenal.htm)

| Value row ID | Player | Date of birth | Previous age | Verified age | Verified affiliation |
| ---: | --- | --- | ---: | ---: | --- |
| 97600 | Bukayo Saka | 2001-09-05 | 24 | 24 | Arsenal |
| 162544 | Declan Rice | 1999-01-14 | 27 | 27 | Arsenal |
| 17901 | William Saliba | 2001-03-24 | 25 | 25 | Arsenal |
| 162548 | Bruno Guimarães | 1997-11-16 | 28 | 28 | Arsenal |
| 17903 | Gabriel Magalhães | 1997-12-19 | 28 | 28 | Arsenal |
| 176493 | Martín Zubimendi | 1999-02-02 | 27 | 27 | Arsenal |
| 45578 | Jurriën Timber | 2001-06-17 | 25 | 25 | Arsenal |
| 75671 | Martin Ødegaard | 1998-12-17 | 27 | 27 | Arsenal |
| 164054 | Viktor Gyökeres | 1998-06-04 | 28 | 28 | Arsenal |
| 75673 | Eberechi Eze | 1998-06-29 | 28 | 28 | Arsenal |
| 164061 | Kai Havertz | 1999-06-11 | 27 | 27 | Arsenal |
| 97612 | Noni Madueke | 2002-03-10 | 24 | 24 | Arsenal |
| 17917 | Piero Hincapié | 2002-01-09 | 24 | 24 | Arsenal |
| 29180 | Riccardo Calafiori | 2002-05-19 | 24 | 24 | Arsenal |
| 23331 | Ezri Konsa | 1997-10-23 | 29 | 28 | Arsenal |
| 23335 | Cristhian Mosquera | 2004-06-27 | 22 | 22 | Arsenal |
| 7 | David Raya | 1995-09-15 | 31 | 30 | Arsenal |
| 29188 | Myles Lewis-Skelly | 2006-09-26 | 20 | 19 | Arsenal |
| 45595 | Ben White | 1997-10-08 | 29 | 28 | Arsenal |
| 98627 | Christos Tzolis | 2002-01-30 | 24 | 24 | Arsenal |
| 162594 | Mikel Merino | 1996-06-22 | 30 | 30 | Arsenal |
| 97653 | Max Dowman | 2009-12-31 | 17 | 16 | Arsenal |
| 63 | Illan Meslier | 2000-03-02 | 26 | 26 | Arsenal |
| 97 | Kepa Arrizabalaga | 1994-10-03 | 32 | 31 | Arsenal |
| 121827 | Valentín Serrano | 2004-02-23 | 20 | 22 | Acassuso |

- The DFB archive, English FA and Sky Sports give Ben White's birth date as 8 October 1997. FootballSquads lists 8 November. [English FA](https://www.englandfootball.com/england/mens-senior-team/squad/ben-white), [Sky Sports](https://www.skysports.com/football/player/146286/ben-white)
- UEFA and Opta Analyst give Max Dowman's birth date as 31 December 2009. Dowman and Myles Lewis-Skelly are in Arsenal's submitted Under-21 list. The dedicated Premier League rules and Tottenham's registration notice agree that the 2026/27 cutoff is 1 January 2005, correcting the cutoff in the footer of the all-club list. [UEFA Dowman profile](https://www.uefa.com/uefachampionsleague/clubs/players/250195774--max-dowman/), [Opta Analyst](https://theanalyst.com/players/6752/max-dowman), [Premier League roster rules](https://www.premierleague.com/en/news/4706140/), [Tottenham registration notice](https://www.tottenhamhotspur.com/news/1088296/squad-confirmed-for-202627-premier-league-season)
- Arsenal de Sarandí records Valentín Serrano's identity and birth date. Solo Ascenso lists him with Acassuso against Colón on 1 August 2026 and Sofascore shows the same club change. Sources disagree about the transfer terms, so the adjudication records his playing club only. The committed raw extract shows that both row 121827 (2026) and row 125364 (2025) used the ambiguous name Arsenal FC. Both are the same Argentina-based player. [Arsenal de Sarandí](https://www.arsenalfc.com.ar/index.php/el-club/novedades/76-deportes?start=5), [Solo Ascenso](https://www.soloascenso.com.ar/perfil/valentin-serrano/28928), [Sofascore](https://www.sofascore.com/football/player/valentin-serrano/1613988), [Committed raw extract](../../scripts/data/clubNamesakes1584/arsenalMarket-2026-10-29.json), [Namesake adjudication](../../scripts/data/clubNamesakes1584/arsenalLedger.json)

## Applied repair

The birth-date ledger records the six corrected dates, and the shared roster age pass derives their August ages from it. The roster adjudication places Serrano in the non-modelled club category. The bake applies that category after it picks between the 2026 row and the 2025 fallback. The regenerated Arsenal seed has 24 players. Verified fields in this audit are club affiliation, birth date and age.

The Soccer Career roster stores each year by the end of the season. Serrano was also removed from the English Arsenal exports for 2024/25 and 2025/26. Its producer excludes the two misclassified row IDs only where the raw club is Arsenal FC. The teammate and depth-chart tests cover both seasons and the first generated season that uses them as a base.

The roster harness covers both corrected fields. Its negative controls restore Serrano to the London roster and restore Raya's old age independently. The age-basis check verifies that the 24 rows still match the ledgers in the source producer's order.
