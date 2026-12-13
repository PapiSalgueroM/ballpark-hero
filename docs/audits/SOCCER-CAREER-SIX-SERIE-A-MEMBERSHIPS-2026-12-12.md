# Six Serie A historical Soccer Career club identities

| Career club | Verified Serie A start years | Canonical joins |
| --- | --- | ---: |
| Ascoli | 1991, 2005, 2006 | 3 |
| Cesena | 1990, 2010, 2011, 2014 | 4 |
| Modena | 2002, 2003 | 2 |
| Padova | 1994, 1995 | 2 |
| Pisa | 1990, 2025 | 2 |
| Verona | 1991, 1996, 1999 through 2001, 2013 through 2015, 2017, 2019 through 2025 | 16 |

The 29 ledger edits change only the canonical club field. Ascoli's 2005/06 positions of 10 and 11, Modena's 2002/03 positions of 12 and 15, and Hellas Verona's 2022/23 positions of 18 and 17 remain recorded by source. The 2026 career club pool still lists all six in Serie B. [Serie A ledger and edition provenance](../../scripts/data/leagueSeasons/serie-a.json) · [2026/27 Lega B statistics](https://www.legab.it/seriebkt/ultime-news/serie-bkt-2026-2027-curiosita-e-statistiche-delle-20-squadre)

- Ascoli Calcio records the FIGC's 2014 sporting title transfer to Ascoli Picchio after the old company's bankruptcy. Lega B includes former Ascoli top-flight matches in the current senior club's record. [Ascoli history](https://www.ascolicalcio1898.it/club-storia/) · [Lega B match history](https://www.legab.it/news/35a-giornata-i-precedenti)
- Cesena reports its 2018 refoundation as sporting continuity with AC Cesena. Lega B's current 35-season count includes the older club's seasons. Romagna Centro's separate sporting records stay outside the join. [Cesena history](https://www.cesenafc.com/it/society/history) · [2026/27 Lega B statistics](https://www.legab.it/seriebkt/ultime-news/serie-bkt-2026-2027-curiosita-e-statistiche-delle-20-squadre)
- Modena records its 2018 restart and its earlier promotion to Serie A. Lega B records the 2002 promotion in the current club's history and counts its early Second Division seasons in the modern total. [Modena history](https://modenacalcio.com/storia/) · [Lega B history](https://www.legab.it/news/il-canarino-e-pronto-a-volare)
- Padova documents the 2014 foundation of Biancoscudati Padova to carry on the old club's sporting history and its return to the Calcio Padova name in 2015. Lega B's current competition count includes the earlier seasons. [Padova history](https://archivio.padovacalcio.it/storia/) · [2026/27 Lega B statistics](https://www.legab.it/seriebkt/ultime-news/serie-bkt-2026-2027-curiosita-e-statistiche-delle-20-squadre)
- Pisa's official history documents its two refoundations and the 2025 return. Lega Serie A explicitly treats 1990/91 as the current senior club's previous top-flight edition. [Pisa Sporting Club history](https://pisasportingclub.com/club/storia/) · [Lega Serie A history](https://www.legaseriea.it/serie-a/news/pisa-in-a-per-restarci)
- Hellas Verona's club record covers the old and recent Serie A seasons under the same sporting identity. The league's reports list Hellas and Chievo separately. All 17 Chievo editions retain their separate membership, including the five with both clubs. Only the older `Hellas Verona` and `Hellas Verona FC` spellings need a historical lookup fallback to link to the existing playable `Verona`. [Hellas Verona results archive](https://www.hellasverona.it/en/news/300-victories-for-hellas-verona-in-serie-a?cat=13) · [Lega Serie A statistics for the two Verona clubs](https://img.legaseriea.it/vimages/632c28df/2015-16_A_UNICO_UNI_4_CARFIO.pdf#page=7)

Vicenza's five candidate seasons remain unresolved. Lega B groups historical participations and the current club describes de facto succession from Vicenza Calcio. FIGC materials document the move and renaming of Bassano Virtus, which used its own sporting title. The old Vicenza rows keep their existing membership lookup while that distinction remains unresolved. [2026/27 Lega B statistics](https://www.legab.it/seriebkt/ultime-news/serie-bkt-2026-2027-curiosita-e-statistiche-delle-20-squadre) · [L.R. Vicenza company history](https://lrvicenza.net/wp-content/uploads/2024/08/LR-VICENZA-Manuale-Organizzazione-Gestione-e-Controllo-231_2024.pdf#page=6) · [FIGC proceeding](https://www.figc.it/media/69869/cu-n-36.pdf#page=4)

## Save and replay verification

Comparing exact candidate code with the frozen five-French-club version preserved the saved bytes, earlier named opponents and simulation results of 40 earlier own-club archives and 25 Lazio archives. Feeding the added names into the old draw moved prior labels in 20 of the 25 Lazio cases. The earlier 1990 Pisa save still opens in Results view under the existing points format rule. Both older Hellas spellings retain their final tables, and the data-only control drops them to Results view. A 2026 Serie B save held the same fixture labels and results and included all six club identities.

| Simulated Lazio archive | New home and away slots | Saved Roma result retained |
| --- | --- | --- |
| 2014/15 | Verona 5 home and 24 away, Cesena 13 home and 32 away | Lazio 2-3 Roma at round 3 |
| 2025/26 | Verona 9 home and 28 away, Pisa 11 home and 30 away | Lazio 2-1 Roma at round 13 |

All 210 focused tests passed, including the memberships, Chievo isolation, the two historical Lazio fixtures and old own-club views. Seven new membership assertions failed on the previous data. The generator checks all 216 editions. The native `verona` mode opens the 2014 Hellas Verona FC and Lazio saves at phone and desktop widths. Its served-control mode removes the exact historical alias only. Offline checks confirmed the fixture bytes and control selector. The `index-CYFZp_Gf.js` build passed all 34 checks across both widths. Hellas Verona FC reopened its original table, and the separate Lazio archive kept its old named opponents and accepted 2-3 Roma result. The served missing-alias control hit the two expected old table failures, with eight patched loads and reloads and the admitted bytes held. [League tests](../../src/lib/soccerCareerLeagueSeasons.test.ts) · [Replay tests](../../src/test/soccerSeasonOpponents.test.ts) · [Native runner](../../scripts/playSoccerCareerOpponents.mjs)
