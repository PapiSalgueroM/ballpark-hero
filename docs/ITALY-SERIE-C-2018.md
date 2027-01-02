# Club Manager | Serie C 2018/19

The [historical fixture](../scripts/qa/fixtures/italy2010/lega-pro-2018.json) records **59 opening clubs, 1,083 counted league games, 72 cup games and 45 postseason games**. The [archive test](../src/test/clubManagerLegaPro2018Archive.test.ts) reconstructs the standings, then supplies historical draws, hosts and period scores to the competition code. It checks every qualifier, both promotion finals and the survival decider. A new linked 2010 career plays out its own results with the original 59-club rules.

## Which rules apply?

[FIGC 50/A, 1 February](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-50-a-tu0sc15k) covers the full field. After the exclusions of Pro Piacenza and Matera, [78/A, 2 April](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-78-a-rva6bmk5) replaced that text. [89/A, 4 April](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-89-a-vhbvce58) corrected the first-leg host in Groups A and C to the last remaining club. [Lega Pro 265/DIV, pp. 659 to 667](https://web.archive.org/web/20240809142056id_/https://www.lega-pro.com/com/1819-265DIV.pdf) sets out the revised format.

| Measure | New career | Historical replay |
| --- | --- | --- |
| Ranked clubs in A, B, C | 20, 20, 19 | 19, 20, 18 |
| Games per ranked club | 38, 38, 36 | 37, 38, 36 |
| League games that count | 1,102 | 1,083 |
| Automatic relegation | A20, B20, C19 | B20 |
| Second survival round | A against B | A against C |
| Sporting relegations | 7 | 5, plus 2 separate exclusions |
| Promotions | 3 group winners and 2 playoff winners | Same |

The [new career setting](../src/hooks/useClubManager.ts) enables this season through `italianLega2018` for eligible linked careers. It preserves the [2017/18](ITALY-SERIE-C-2017.md) league, cup and playoff results and changes the summer intake. Saves without this setting retain their existing rules, including the earlier return of a waiting club to Serie B. The new path uses the 2014/15 third-tier format again from **2019/20**. Later league formats remain outside this reconstruction.

## How 59 clubs entered

[101/L, 11 September, p. 214](https://web.archive.org/web/20240712015118id_/https://www.lega-pro.com/com/1819-101L.pdf) names all 59 clubs by group. The [Italian season record](https://it.wikipedia.org/wiki/Serie_C_2018-2019) and [Serie D results](https://it.wikipedia.org/wiki/Serie_D_2017-2018) supply the sporting routes into that register.

| Change from the [2017 opening field](../scripts/qa/fixtures/italy2010/lega-pro-2017.json) | Running total |
| --- | ---: |
| Of the original 57, Modena was excluded, four went up and five went down | 47 |
| [Fidelis Andria](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n24-del-20-07-2018-omiqhodj), [Mestre](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n25-del-20-07-2018-gm3vmf7n) and [Reggiana](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n26-del-20-07-2018-kw26upjp) refused licences | 44 |
| [Bassano became L.R. Vicenza](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n1-del-04-07-2018-hlnjf71e). The register has no separate place for the old Vicenza | 43 |
| Virtus Entella, Pro Vercelli, Novara and Ternana came down from Serie B | 47 |
| Gozzano, Pro Patria, Virtus Verona, Rimini, Albissola, Vis Pesaro, Rieti, Potenza and Vibonese won their Serie D groups | 56 |
| [Juventus U23](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n40-del-03-08-2018-pq5oosta), [Cavese and Imolese](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n41-del-03-08-2018-tx0v7jn9) admitted on 3 August | 59 |

The historical key `Vicenza` in 2018 represents the renamed Bassano. A career can still have both clubs. The [registration code](../src/lib/clubManagerSerieCRegistration.ts) preserves their separate squads and fills vacant regional slots from that career's actual field. The fixture retains the official spellings, including A. J. Fano, Robur Siena and Virtusvecomp Verona, alongside the keys Fano, Siena and Virtus Verona. Piacenza and Pro Piacenza are separate clubs.

The [career intake](../src/lib/clubManagerLegaClubs.ts) adds nine names to 36 existing candidates. Arezzo continued in Group A historically but had no earlier qualifying entry in this career. Pro Patria, Rimini and Vibonese already had identities. The top seven of 45 qualify if Juventus U23 join separately. Eight qualify otherwise. Four more come from Serie B. This gives 59 clubs after the 2017/18 simulated field of 57 loses four promotions and six relegations.

## Schedule and results

[103/L](https://web.archive.org/web/20240701165524id_/https://www.lega-pro.com/com/1819-103L.pdf) gives the calendar framework. [6/DIV](https://web.archive.org/web/20250808202610id_/https://www.lega-pro.com/com/1819-6DIV.pdf), [35/DIV](https://web.archive.org/web/20201030160416id_/https://www.lega-pro.com/com/1819-35DIV.pdf), [102/DIV](https://web.archive.org/web/20190712221152id_/http://www.lega-pro.com:80/com/1819-102DIV.pdf), [123/DIV](https://web.archive.org/web/20190712205904id_/http://www.lega-pro.com:80/com/1819-123DIV.pdf) and [180/DIV](https://web.archive.org/web/20251007011044id_/https://www.lega-pro.com/com/1819-180DIV.pdf) list 28 full matchdays. The [notice extract](../scripts/qa/fixtures/italy2010/lega-pro-2018-notices.json) records source URLs and SHA-256 hashes for 43 league circulars. It identifies **982 fixtures directly**, including 812 from full programmes, 30 from changes and 140 more from results notices. For the other 120, the test checks the reversed pairing 19 rounds away. All 551 pairings have at least one directly listed leg. Group C clubs each have two byes, also 19 rounds apart.

| Group | Scheduled | Directly listed | Inferred | Counted | Confirmed final scores | Goals | Gross points | Deductions including exclusions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 380 | 340 | 40 | 361 | 258 | 819 | 974 | 61 |
| B | 380 | 337 | 43 | 380 | 274 | 764 | 995 | 1 |
| C | 342 | 305 | 37 | 342 | 262 | 795 | 936 | 56 |
| Total | 1,102 | 982 | 120 | 1,083 | 794 | 2,378 | 2,905 | 118 |

Thirty-five circulars print 807 distinct score records. Of those, **794 agree with counted final scores**, 12 concern void first-half Pro Piacenza fixtures and one is an interim 0-0. [143/DIV](https://web.archive.org/web/20240612210123id_/https://www.lega-pro.com/com/1819-143DIV.pdf) records Rimini against Ternana suspended for poor visibility. [Ternana reported 1-1](https://ternanacalcio.com/pari-delle-fere-in-rimonta-a-rimini-finisce-1-1-in-gol-diakite/) on completion. Some of the remaining 289 counted games have separate rulings or club reports. The recovered notices leave gaps in exact scores and dates.

The Italian results grid and calendar differ on five scores. The fixture retains both readings. Contemporary evidence agrees with the calendar in all five cases, home team first.

| Round and game | Grid | Counted | Evidence |
| --- | --- | --- | --- |
| A2 Olbia v Pro Patria | 1-1 | 2-1 | [23/DIV, p. 41](https://web.archive.org/web/20210422001401id_/https://www.lega-pro.com/com/1819-23DIV.pdf) |
| A12 Lucchese v Siena | 1-0 | 2-3 | [97/DIV, p. 218](https://web.archive.org/web/20210421225716id_/https://www.lega-pro.com/com/1819-97DIV.pdf) |
| B12 AlbinoLeffe v Renate | 1-1 | 2-0 | [97/DIV, p. 218](https://web.archive.org/web/20210421225716id_/https://www.lega-pro.com/com/1819-97DIV.pdf) and [Renate](https://www.acrenate.it/2016/a-bergamo-e-sprofondo-nerazzurro/) |
| B14 Fano v Rimini | 0-0 | 1-0 | [Rimini match report](https://web.archive.org/web/20190115145741id_/http://news.riminifc.it:80/2018/12/01/fano-rimini/) and [Fano](https://web.archive.org/web/20181203032012id_/https://www.almajuventusfano1906.com/) |
| B14 Südtirol v Pordenone | 0-0 | 1-1 | [116/DIV, p. 267](https://web.archive.org/web/20210921231454id_/https://www.lega-pro.com/com/1819-116DIV.pdf) |

[111/DIV](https://web.archive.org/web/20200916195900id_/http://www.lega-pro.com/com/1819-111DIV.pdf) annulled Cuneo's 1-1 with Virtus Entella after a missed second-yellow dismissal. Only the [2-0 replay](https://www.ideawebtv.it/2019/03/05/cuneo-entella-2-0-mister-scazzola-risultato-che-ci-fa-onore-video/) counts. [136/CSA, case 2](https://files.figc.it/version/c:MDhjZmRjNzktZTk1Yi00:YjJlYzM2MTQtMGNmYy00/com-uff-136-ii-sez-testi-delle-decisioni-riunione-del22022019-cu-121csa.pdf) upheld the resumption of Olbia against Siena without a forfeit. The [completion report](https://www.sienaclubfedelissimi.it/finale-olbia-siena-0-0-_2147507681.html) and calendar agree on 0-0. A separate [1-1 listing](https://www.sienaclubfedelissimi.it/15a-giornata-olbia-siena-1-1_2147506904.html) conflicts with both.

## Exclusions and point deductions

**Pro Piacenza** still had first-half fixtures outstanding. [64/CFA, section 4](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-64cfa-sez-consultiva-17-01-2019-motivi-fizakuox) explains the effect of leaving the competition in that position. [191/DIV, 18 February](https://web.archive.org/web/20251116034122id_/https://www.lega-pro.com/com/1819-191DIV.pdf) excluded the club for its fraudulent lineup at Cuneo, voided all 19 first-half entries and kept the Siena award. The 19 return legs each count as a 0-3 loss, including the game at Cuneo. A void contributes no match, points or goals.

**Matera** completed the first half. [187/DIV, 14 February](https://web.archive.org/web/20240629093630id_/https://www.lega-pro.com/com/1819-187DIV.pdf) excluded it after its fourth failure to appear, against Cavese. All 36 results count. The earlier three defaults each carried a separate one-point penalty. Between the first two came a [1-6 home loss to Vibonese](https://web.archive.org/web/20210921232423id_/https://www.lega-pro.com/com/1819-164DIV.pdf). The fourth default and the eleven remaining fixtures count as 0-3 defeats. Neither league exclusion erased cup games.

The fixture applies 15 dated changes. [193/DIV, pp. 479 to 481](https://web.archive.org/web/20240424035021id_/https://www.lega-pro.com/com/1819-193DIV.pdf) confirms the interim 43 points deducted from 11 ranked clubs on 19 February. Final deductions total **68 on 12 ranked clubs** plus 50 on the two excluded clubs. The arithmetic leaves Pro Piacenza on -16 and Matera on -18. These balances only reconcile the source rows. Neither club has a sporting rank.

| Group | Final deductions by club |
| --- | --- |
| A | Arzachena 1, Cuneo 21, Lucchese 23, Pro Piacenza 16 |
| B | Triestina 1 |
| C | Juve Stabia 1, Trapani 1, Reggina 4, Monopoli 2, Rende 1, Rieti 4, Siracusa 6, Bisceglie 3, Matera 34 |

[60/CFA](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-60cfa-ii-sez-14-12-2018-dispositivo-nq8kuuep) suspended Triestina's deduction pending review. [70/CFA](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-70cfa-ii-sez-31-01-2019-dispositivo-l5crsljr) imposed one point. [42/TFN](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/tribunale-federale-nazionale/comunicato-n-42-tfn-sezione-disciplinare-v64jup9k) added 14 and 12 points to Matera's deductions. Separate orders in [45/TFN](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/tribunale-federale-nazionale/comunicato-n-45-tfn-sezione-disciplinare-beth4fvx) and [49/TFN](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/tribunale-federale-nazionale/comunicato-n-49-tfn-sezione-disciplinare-sx7iv5gc) depended on future registration. [85/CFA](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-85cfa-ii-sez-28-03-2019-dispositivo-j95tvdhu) returned six points to Cuneo and four to Reggina. [95/CFA, 7 May](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-95-cfa-ii-sez-07-05-2019-dispositivo-tsdvhmlf) returned two each to Cuneo and Lucchese and one to Siracusa after the league finished on 5 May. The [English archive](https://en.wikipedia.org/wiki/2018%E2%80%9319_Serie_C) captured earlier totals of 24 and 20 for Cuneo and Lucchese. The appeals bring them to 26 and 22. The English table also lists 92 goals conceded by Matera. The match ledger balances at 91.

The [table calculation](../src/lib/clubManagerLegaPro.ts) separates 12 pairs level on points. Under 265/DIV, p. 666, compare head-to-head points and goal difference, overall goal difference, goals scored, fewer conceded, wins, fewer losses, away wins and fewer home losses. A complete tie in the simulation goes to a seeded draw. Virtus Verona took four head-to-head points against Fano and reached the survival playoff. Both had 38 points and a goal difference of -14.

## Coppa Italia Serie C

[Lega Pro 50/L, pp. 102 to 106](https://web.archive.org/web/20240705131056id_/https://www.lega-pro.com/com/1819-50L.pdf) governs the [cup simulation](../src/lib/clubManagerLegaCup2018.ts). [4/CIt](https://web.archive.org/web/20210422000315id_/https://www.lega-pro.com/com/1819-4CIT.pdf) still shows vacancies. [6/CIt](https://web.archive.org/web/20211018132451id_/https://www.lega-pro.com/com/1819-6CIT.pdf) confirms five opening scores and [30/CIt](https://web.archive.org/web/20220705134158id_/https://www.lega-pro.com/com/1819-30CIT.pdf) postpones six round-of-32 games. The [cup archive](https://it.wikipedia.org/wiki/Coppa_Italia_Serie_C_2018-2019) supplies the complete groups, dates and scores. [FIGC 57](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n57-del-27-08-2018-hurp6z11) confirms the 30 senior cup entrants skipped the groups. Careers use this historical draw as a template and fill vacant slots from their field. The separate list in 16/L remains unavailable.

Seven groups of three and four pairs produced 11 winners from 29 games. In a three-club group the opening winner rests next. The visitors rest after a draw. Goal difference, goals scored, away goals and lots separate sides level on points. In a pair, compare points, goals scored and away goals, then go directly to penalties. Gozzano advanced against Pro Patria on away goals after 2-2 away and 1-1 at home. [Lucchese beat Arezzo 3-1 on penalties](https://m.tuttoc.com/coppa-italia/coppa-italia-serie-c-i-risultati-delle-sfide-serali-out-arezzo-e-vibonese-182529) after two 1-1 draws. [Matera's 1-1 with Potenza became 0-3](https://www.lagazzettadelmezzogiorno.it/news/matera/1045713/in-campo-portiere-squalificato-matera-potenza-0-3-a-tavolino.html) on 8 August for fielding a suspended goalkeeper.

Nine preliminary ties reduced 41 clubs to 32. Single games continued through the quarterfinals. Of 43 knockout games, 11 needed extra time and eight went to penalties. [Monopoli's live report](https://www.monopolicalcio.it/1966/livematch-coppa-italia-potenza-monopoli-ore-2030/) confirms 0-0 after 90 and 120 minutes before Potenza won 4-2 on kicks. The semifinals and final used two legs with away goals, including during extra time. Monza won 2-1 on 24 April. [Viterbese Castrense](https://www.seriec.com/coppa-italia/albo-oro) won 1-0 on 8 May and lifted the cup on away goals. The replay counts 177 goals across 72 games, excluding shootout kicks.

## Five promotions

Virtus Entella, Pordenone and Juve Stabia won their groups. [The playoff code](../src/lib/clubManagerLegaPro2018.ts) admits second through tenth and the cup qualifier. Viterbese finished 12th in C and went straight to the national round. When a club in fourth through tenth takes that berth, eleventh in its group enters too. Ineligible winners pass the berth to the runners-up, then to fourth in the winners' group. The simulation treats fourth through 17th in A and B and fourth through 16th in C as eligible. It keeps survival places out even when a gap cancels a tie. The rules leave that last case unclear.

The best of seven regional entrants per group gets a bye. The higher finisher hosts and advances on a 90-minute draw. Survivors are paired again by original rank, best against worst. The archive lists Monza before Feralpisalò in Group B on 15 May. The bracket puts Feralpisalò first because they finished higher.

Third-placed clubs and the cup qualifier join the six survivors as seeds. The best survivor takes the fifth seed. Group runners-up join in the next round with the best advancing club as fourth seed. Compare original league rank, then points, wins, goals scored and lots. Only points, wins and goals scale to 38 games. The code compares fractions before rounding.

| Last seed | Historical comparison |
| --- | --- |
| Catania | 65 × 38/36 beats Arezzo's 64 × 38/37 |
| Pisa | 69 × 38/37 beats Imolese's 62 |

A career scales only Group C because Group A completes all 38 games. The seed hosts the return and advances if match points and aggregate are level. Away goals carry no extra weight. [293/DIV](https://web.archive.org/web/20251112044219id_/https://www.lega-pro.com/com/1819-293DIV.pdf) confirms the five national first-round returns. [294/DIV, pp. 740 to 744](https://web.archive.org/web/20250319091616id_/https://www.lega-pro.com/com/1819-294DIV.pdf) fixed both paths before the quarterfinals. The winner of game 1 hosted the winner of game 3 first. In the other final the winner of game 4 hosted the winner of game 2 first. The [252/L stadium handover exception](https://web.archive.org/web/20250116183751id_/https://www.lega-pro.com/com/1819-252L.pdf) moved the Trieste tie forward for UEFA.

[Trapani and Pisa won promotion](https://www.seriec.com/playoff-storia) after 26 ties and 37 games. Trapani drew 0-0 at Piacenza on 8 June and won 2-0 at home on 15 June. Pisa drew 2-2 with Triestina on 5 June. In Trieste on 9 June, the teams finished 90 minutes at 1-1 before [Pisa](https://it.wikipedia.org/wiki/Associazione_Calcio_Pisa_1909_2018-2019) scored twice in extra time.

## Survival and summer registration

The lower club hosts first, 19th against 18th in A and B and 18th against 17th in C. A gap **over eight** sends the lower club down immediately. At eight or fewer, compare match points, aggregate score and league rank. The two designated groups still send their survivors to the decider after any byes. A draw sets the first host. Tied promotion finals and the survival decider go to extra time and penalties after match points and aggregate.

Fano went straight down. The actual gaps were four, one and six points. Lucchese beat Cuneo, Rimini beat Virtus Verona and Bisceglie edged Paganese on rank at 5-5. Lucchese and Bisceglie each won 1-0 at home on 1 and 8 June. Lucchese won 3-2 on penalties after a scoreless extra period. The eight survival games and 37 promotion games total 115 goals. The archive retains these sporting results separately from July's registration decisions.

[FIGC 48](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n48-del-13-08-2018-yec20hcu) and [49](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n49-del-13-08-2018-den86jou) left Serie B with 19 clubs after the denials of [Bari](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n22-del-20-07-2018-axlv1spj), [Cesena](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n23-del-20-07-2018-p4n24al3) and [Avellino](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n33-del-20-07-2018-n5szkyji). [49/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-49-a-ar8p4t9o) restored 20 by adding the fifth promotion from C. With a balanced exchange at the top, 19 minus four plus five gives 20. The [career exchange](../src/lib/clubManagerItalianPyramid.ts) puts the first waiting club into the next lower qualifying pool. The normal Serie C calculation is 59 minus seven relegations and five promotions, plus four from B and nine from below, giving 60.

In July 2019, [the refusal of Palermo's licence](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-10-a-n7xvjcg1) returned [Venezia](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-11-a-irwnea58) to B. [Albissola, Lucchese and Siracusa](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-12-a-nc52qjap) did not register. [Arzachena](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-13-a-j2w3x97o) and [Foggia](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-14-a-xufgc2vg) failed to enter C. [Fano and Virtus Verona](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-15-a-fbkkc5ms), [Paganese](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-17-a-ijuy13h6) and [Bisceglie](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-39-a-flwpvc1a) returned. Bisceglie's [initial refusal](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-16-a-x73pan23) was [overturned](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-36-a-a90uaqb7). [Modena FC 2018 and Reggio Audace](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-19-a-qocm1e20) completed the six replacements. These decisions explain the next register. The game does not force these legal outcomes.

## Juventus U23 and limits

[FIGC 42, sections II to V](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n42-dell11-05-2018-slukfdvt) allows a reserve team below its Serie A parent, including promotion to B. It plays the third-tier cup and cannot enter the main Coppa Italia or drop into Serie D. [141/A, p. 2](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-141a-htujxtyh) again requires Juventus in Serie A for 2019/20. In the simulation a denied reserve leaves the pool. If this leaves Serie B short, the first eligible relegated club stays up, following the priority in [121/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-121a-vz05xdzm). The next qualifier fills any resulting vacancy in Serie C once. If a reserve wins a Serie A place, the highest remaining eligible Serie B club takes it. A reserve already relegated from C creates no second vacancy. These are career assumptions for hypothetical cases. Later licence applications and discretionary readmissions are outside the simulation.

The [career tests](../src/test/clubManagerLegaPro2018Career.test.ts) check 23 independently generated reserve players aged 18 to 22 and annual replacement at 23. The real 2018/19 sheet allowed four older players under conditions. The game does not recreate the historic squad, the registration contribution, shared player eligibility, seven-season training records, senior appearance limits or disciplinary enforcement across both squads. [140/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-140a-ngmaialb) and [150/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-150a-e9cpmnn2) changed the following season's rules.

The [playoff](../src/test/clubManagerLegaPro2018.test.ts), [cup](../src/test/clubManagerLegaCup2018.test.ts) and [review](../src/test/clubManagerLegaPro2018Review.test.tsx) checks cover alternate results, decisions and displayed scores. The archive relies on secondary records wherever a primary match report is missing. Full primary-source coverage, live match playback and verification on a published build remain separate checks.
