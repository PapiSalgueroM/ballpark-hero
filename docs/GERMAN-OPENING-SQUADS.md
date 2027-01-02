# German second division in historical Club Manager starts

[Opening squads](../src/data/clubManagerGermanOpening.ts) checked 22 December 2026. Each list contains a partial first-team squad. The 72 lists include 1,572 players with a club, season, name, birth year and broad position. There are 17 to 26 players per team. These are reconstructed pools. They do not establish which eleven started an actual fixture.

## Inclusion and uncertainty

Use the season squad sections for goalkeepers, defenders, midfielders and forwards from the DFB. Match the full birth date and normalized name tokens against kicker. Ignore punctuation, accents and token order. Require exactly one eligible DFB record. Check the registration start and end, when supplied, against the opening day in the division. Exclude coaches. Require at least one recorded league appearance in the second source as corroboration. That excludes unused squad members and can favour players who made the team. The engine has no appearance counts, goals, minutes or match results from either squad page.

| First round | DFB | kicker | Candidates | Matched | Held | In game | With price |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 6 Aug 2005 | [Round 1](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/1-spieltag) | [Round 1](https://www.kicker.de/2-bundesliga/spieltag/2005-06/1) | 457 | 382 | 2 | 380 | 90 |
| 20 Aug 2010 | [Round 1](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/1-spieltag) | [Round 1](https://www.kicker.de/2-bundesliga/spieltag/2010-11/1) | 490 | 400 | 1 | 399 | 50 |
| 24 Jul 2015 | [Round 1](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/1-spieltag) | [Round 1](https://www.kicker.de/2-bundesliga/spieltag/2015-16/1) | 491 | 392 | 0 | 392 | 45 |
| 18 Sep 2020 | [Round 1](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/1-spieltag) | [Round 1](https://www.kicker.de/2-bundesliga/spieltag/2020-21/1) | 503 | 405 | 4 | 401 | 32 |

Of 1,941 records, 362 failed a date, appearance or identity check. Seven more conflict with names in the existing five first divisions. Edu at Bochum, Christian Müller at Offenbach, Kaká at Hertha and Patrick Herrmann at Darmstadt are namesakes with differing birth years. Kevin Danso at Düsseldorf, Kingsley Schindler at Hannover and Sarpreet Singh at Nürnberg have matching names and birth years in other squads. Keep those seven places empty until player identities and loans can be reconciled without changing ownership in existing saves.

The existing player_market_values table supplies a USD estimate where one positive estimate for the same club and year also matches the normalized name, age and position group. Of 464 possible rows, only 217 meet all tests. The date convention is age at the previous year end. Missing prices have no effect. Yearly estimates have limited precision within a season. They carry a capped rating bonus and never set the result of a fixture. No database write is required.

## Club sources

The [prior-season tables](SOCCER-ACCEPTANCE.md#german-promotion-history-and-opening-arrivals) supply the previous finish for returning clubs. A club changing division enters as promoted or relegated. Keep the team names in alphabetical order before the seeded draw.

| Year | Club | Players | With price | Held | Registration | Season roster |
| --- | --- | ---: | ---: | ---: | --- | --- |
| 2005 | 1860 München | 22 | 11 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/tsv-1860-muenchen) | [kicker](https://www.kicker.de/1860-muenchen/kader/2-bundesliga/2005-06) |
| 2005 | Alemannia Aachen | 21 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/alemannia-aachen) | [kicker](https://www.kicker.de/alemannia-aachen/kader/2-bundesliga/2005-06) |
| 2005 | Bochum | 21 | 9 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/vfl-bochum) | [kicker](https://www.kicker.de/vfl-bochum/kader/2-bundesliga/2005-06) |
| 2005 | Braunschweig | 22 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/eintracht-braunschweig) | [kicker](https://www.kicker.de/eintracht-braunschweig/kader/2-bundesliga/2005-06) |
| 2005 | Dynamo Dresden | 24 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/dynamo-dresden) | [kicker](https://www.kicker.de/dynamo-dresden/kader/2-bundesliga/2005-06) |
| 2005 | Energie Cottbus | 18 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/energie-cottbus) | [kicker](https://www.kicker.de/energie-cottbus/kader/2-bundesliga/2005-06) |
| 2005 | Erzgebirge Aue | 22 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/erzgebirge-aue) | [kicker](https://www.kicker.de/erzgebirge-aue/kader/2-bundesliga/2005-06) |
| 2005 | Freiburg | 21 | 8 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/sc-freiburg) | [kicker](https://www.kicker.de/sc-freiburg/kader/2-bundesliga/2005-06) |
| 2005 | Greuther Fürth | 22 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/spvgg-greuther-fuerth) | [kicker](https://www.kicker.de/spvgg-greuther-fuerth/kader/2-bundesliga/2005-06) |
| 2005 | Hansa Rostock | 21 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/hansa-rostock) | [kicker](https://www.kicker.de/hansa-rostock/kader/2-bundesliga/2005-06) |
| 2005 | Karlsruhe | 19 | 9 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/karlsruher-sc) | [kicker](https://www.kicker.de/karlsruher-sc/kader/2-bundesliga/2005-06) |
| 2005 | Kickers Offenbach | 19 | 4 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/kickers-offenbach) | [kicker](https://www.kicker.de/kickers-offenbach/kader/2-bundesliga/2005-06) |
| 2005 | LR Ahlen | 19 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/rot-weiss-ahlen) | [kicker](https://www.kicker.de/rot-weiss-ahlen/kader/2-bundesliga/2005-06) |
| 2005 | Paderborn | 21 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/sc-paderborn-07) | [kicker](https://www.kicker.de/sc-paderborn-07/kader/2-bundesliga/2005-06) |
| 2005 | Saarbrücken | 24 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/1-fc-saarbruecken) | [kicker](https://www.kicker.de/1-fc-saarbruecken/kader/2-bundesliga/2005-06) |
| 2005 | Sportfreunde Siegen | 20 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/sportfreunde-siegen) | [kicker](https://www.kicker.de/sportfreunde-siegen/kader/2-bundesliga/2005-06) |
| 2005 | Unterhaching | 22 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/spvgg-unterhaching) | [kicker](https://www.kicker.de/spvgg-unterhaching/kader/2-bundesliga/2005-06) |
| 2005 | Wacker Burghausen | 22 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2005-2006/mannschaft/sv-wacker-burghausen) | [kicker](https://www.kicker.de/wacker-burghausen/kader/2-bundesliga/2005-06) |
| 2010 | 1860 München | 24 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/tsv-1860-muenchen) | [kicker](https://www.kicker.de/1860-muenchen/kader/2-bundesliga/2010-11) |
| 2010 | Alemannia Aachen | 22 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/alemannia-aachen) | [kicker](https://www.kicker.de/alemannia-aachen/kader/2-bundesliga/2010-11) |
| 2010 | Arminia Bielefeld | 26 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/arminia-bielefeld) | [kicker](https://www.kicker.de/arminia-bielefeld/kader/2-bundesliga/2010-11) |
| 2010 | Augsburg | 21 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/fc-augsburg) | [kicker](https://www.kicker.de/fc-augsburg/kader/2-bundesliga/2010-11) |
| 2010 | Bochum | 25 | 9 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/vfl-bochum) | [kicker](https://www.kicker.de/vfl-bochum/kader/2-bundesliga/2010-11) |
| 2010 | Duisburg | 17 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/msv-duisburg) | [kicker](https://www.kicker.de/msv-duisburg/kader/2-bundesliga/2010-11) |
| 2010 | Energie Cottbus | 21 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/energie-cottbus) | [kicker](https://www.kicker.de/energie-cottbus/kader/2-bundesliga/2010-11) |
| 2010 | Erzgebirge Aue | 24 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/erzgebirge-aue) | [kicker](https://www.kicker.de/erzgebirge-aue/kader/2-bundesliga/2010-11) |
| 2010 | FSV Frankfurt | 21 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/fsv-frankfurt) | [kicker](https://www.kicker.de/fsv-frankfurt/kader/2-bundesliga/2010-11) |
| 2010 | Fortuna Düsseldorf | 19 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/fortuna-duesseldorf) | [kicker](https://www.kicker.de/fortuna-duesseldorf/kader/2-bundesliga/2010-11) |
| 2010 | Greuther Fürth | 22 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/spvgg-greuther-fuerth) | [kicker](https://www.kicker.de/spvgg-greuther-fuerth/kader/2-bundesliga/2010-11) |
| 2010 | Hertha BSC | 22 | 2 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/hertha-bsc) | [kicker](https://www.kicker.de/hertha-bsc/kader/2-bundesliga/2010-11) |
| 2010 | Ingolstadt | 22 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/fc-ingolstadt) | [kicker](https://www.kicker.de/fc-ingolstadt-04/kader/2-bundesliga/2010-11) |
| 2010 | Karlsruhe | 26 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/karlsruher-sc) | [kicker](https://www.kicker.de/karlsruher-sc/kader/2-bundesliga/2010-11) |
| 2010 | Osnabrück | 20 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/vfl-osnabrueck) | [kicker](https://www.kicker.de/vfl-osnabrueck/kader/2-bundesliga/2010-11) |
| 2010 | Paderborn | 22 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/sc-paderborn-07) | [kicker](https://www.kicker.de/sc-paderborn-07/kader/2-bundesliga/2010-11) |
| 2010 | Rot-Weiß Oberhausen | 22 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/rot-weiss-oberhausen) | [kicker](https://www.kicker.de/rot-weiss-oberhausen/kader/2-bundesliga/2010-11) |
| 2010 | Union Berlin | 23 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2010-2011/mannschaft/1-fc-union-berlin) | [kicker](https://www.kicker.de/1-fc-union-berlin/kader/2-bundesliga/2010-11) |
| 2015 | 1860 München | 25 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/tsv-1860-muenchen) | [kicker](https://www.kicker.de/1860-muenchen/kader/2-bundesliga/2015-16) |
| 2015 | Arminia Bielefeld | 22 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/arminia-bielefeld) | [kicker](https://www.kicker.de/arminia-bielefeld/kader/2-bundesliga/2015-16) |
| 2015 | Bochum | 20 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/vfl-bochum) | [kicker](https://www.kicker.de/vfl-bochum/kader/2-bundesliga/2015-16) |
| 2015 | Braunschweig | 24 | 6 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/eintracht-braunschweig) | [kicker](https://www.kicker.de/eintracht-braunschweig/kader/2-bundesliga/2015-16) |
| 2015 | Duisburg | 24 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/msv-duisburg) | [kicker](https://www.kicker.de/msv-duisburg/kader/2-bundesliga/2015-16) |
| 2015 | FSV Frankfurt | 18 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/fsv-frankfurt) | [kicker](https://www.kicker.de/fsv-frankfurt/kader/2-bundesliga/2015-16) |
| 2015 | Fortuna Düsseldorf | 21 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/fortuna-duesseldorf) | [kicker](https://www.kicker.de/fortuna-duesseldorf/kader/2-bundesliga/2015-16) |
| 2015 | Freiburg | 22 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/sc-freiburg) | [kicker](https://www.kicker.de/sc-freiburg/kader/2-bundesliga/2015-16) |
| 2015 | Greuther Fürth | 25 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/spvgg-greuther-fuerth) | [kicker](https://www.kicker.de/spvgg-greuther-fuerth/kader/2-bundesliga/2015-16) |
| 2015 | Heidenheim | 22 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/1-fc-heidenheim) | [kicker](https://www.kicker.de/1-fc-heidenheim/kader/2-bundesliga/2015-16) |
| 2015 | Kaiserslautern | 21 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/1-fc-kaiserslautern) | [kicker](https://www.kicker.de/1-fc-kaiserslautern/kader/2-bundesliga/2015-16) |
| 2015 | Karlsruhe | 24 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/karlsruher-sc) | [kicker](https://www.kicker.de/karlsruher-sc/kader/2-bundesliga/2015-16) |
| 2015 | Nürnberg | 21 | 5 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/1-fc-nuernberg) | [kicker](https://www.kicker.de/1-fc-nuernberg/kader/2-bundesliga/2015-16) |
| 2015 | Paderborn | 23 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/sc-paderborn-07) | [kicker](https://www.kicker.de/sc-paderborn-07/kader/2-bundesliga/2015-16) |
| 2015 | RB Leipzig | 20 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/rb-leipzig) | [kicker](https://www.kicker.de/rb-leipzig/kader/2-bundesliga/2015-16) |
| 2015 | Sandhausen | 22 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/sv-sandhausen) | [kicker](https://www.kicker.de/sv-sandhausen/kader/2-bundesliga/2015-16) |
| 2015 | St. Pauli | 18 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/fc-st-pauli) | [kicker](https://www.kicker.de/fc-st-pauli/kader/2-bundesliga/2015-16) |
| 2015 | Union Berlin | 20 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2015-2016/mannschaft/1-fc-union-berlin) | [kicker](https://www.kicker.de/1-fc-union-berlin/kader/2-bundesliga/2015-16) |
| 2020 | Bochum | 21 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/vfl-bochum) | [kicker](https://www.kicker.de/vfl-bochum/kader/2-bundesliga/2020-21) |
| 2020 | Braunschweig | 26 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/eintracht-braunschweig) | [kicker](https://www.kicker.de/eintracht-braunschweig/kader/2-bundesliga/2020-21) |
| 2020 | Darmstadt | 18 | 0 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/sv-darmstadt-98) | [kicker](https://www.kicker.de/sv-darmstadt-98/kader/2-bundesliga/2020-21) |
| 2020 | Erzgebirge Aue | 22 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/erzgebirge-aue) | [kicker](https://www.kicker.de/erzgebirge-aue/kader/2-bundesliga/2020-21) |
| 2020 | Fortuna Düsseldorf | 22 | 7 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/fortuna-duesseldorf) | [kicker](https://www.kicker.de/fortuna-duesseldorf/kader/2-bundesliga/2020-21) |
| 2020 | Greuther Fürth | 20 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/spvgg-greuther-fuerth) | [kicker](https://www.kicker.de/spvgg-greuther-fuerth/kader/2-bundesliga/2020-21) |
| 2020 | Hamburg | 23 | 7 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/hamburger-sv) | [kicker](https://www.kicker.de/hamburger-sv/kader/2-bundesliga/2020-21) |
| 2020 | Hannover 96 | 26 | 1 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/hannover-96) | [kicker](https://www.kicker.de/hannover-96/kader/2-bundesliga/2020-21) |
| 2020 | Heidenheim | 24 | 3 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/1-fc-heidenheim) | [kicker](https://www.kicker.de/1-fc-heidenheim/kader/2-bundesliga/2020-21) |
| 2020 | Holstein Kiel | 21 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/holstein-kiel) | [kicker](https://www.kicker.de/holstein-kiel/kader/2-bundesliga/2020-21) |
| 2020 | Jahn Regensburg | 21 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/jahn-regensburg) | [kicker](https://www.kicker.de/jahn-regensburg/kader/2-bundesliga/2020-21) |
| 2020 | Karlsruhe | 23 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/karlsruher-sc) | [kicker](https://www.kicker.de/karlsruher-sc/kader/2-bundesliga/2020-21) |
| 2020 | Nürnberg | 24 | 1 | 1 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/1-fc-nuernberg) | [kicker](https://www.kicker.de/1-fc-nuernberg/kader/2-bundesliga/2020-21) |
| 2020 | Osnabrück | 23 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/vfl-osnabrueck) | [kicker](https://www.kicker.de/vfl-osnabrueck/kader/2-bundesliga/2020-21) |
| 2020 | Paderborn | 20 | 4 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/sc-paderborn-07) | [kicker](https://www.kicker.de/sc-paderborn-07/kader/2-bundesliga/2020-21) |
| 2020 | Sandhausen | 22 | 1 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/sv-sandhausen) | [kicker](https://www.kicker.de/sv-sandhausen/kader/2-bundesliga/2020-21) |
| 2020 | St. Pauli | 22 | 0 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/fc-st-pauli) | [kicker](https://www.kicker.de/fc-st-pauli/kader/2-bundesliga/2020-21) |
| 2020 | Würzburger Kickers | 23 | 2 | 0 | [DFB](https://datencenter.dfb.de/datencenter/2-bundesliga/2020-21/mannschaft/fc-wuerzburger-kickers) | [kicker](https://www.kicker.de/wuerzburger-kickers/kader/2-bundesliga/2020-21) |
