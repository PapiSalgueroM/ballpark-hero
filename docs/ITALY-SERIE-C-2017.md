# Club Manager | Serie C 2017/18

The [historical fixture](../scripts/qa/fixtures/italy2010/lega-pro-2017.json) keeps the opening registrations, the results that counted and the later rulings separate. The [archive test](../src/test/clubManagerLegaPro2017Archive.test.ts) feeds actual scores into the competition functions and checks the qualifiers, standings and outcomes. It supplies published draws and venues. The engine has to earn every place in those draws.

## What a career simulates

In the linked 2010 career, the summer 2017 lower-division competition has **six places**. Eight new clubs join that pool alongside existing candidates. Arzachena, Bisceglie, Fermana, Gavorrano, Mestre, Ravenna, Rende and Sicula Leonzio can each qualify. Previous administrative admissions, including Arezzo's historical entry, apply to the archive only. A career follows its own promotions and relegations.

If Modena qualifies, the game lets it play. The simulation keeps 19 clubs per group and six sporting relegations under [FIGC 48/A, 11 August](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n48-a-dell11-08-2017-s9uwl6jx). The archive alone applies the exclusion, revised Group B rules and actual points penalties. From 2018/19 the career uses the earlier 2014/15 format as a continuation. This evidence covers 2017/18.

## Registration and league results

The [2016/17 list](../scripts/qa/fixtures/italy2010/lega-pro-2016.json) leaves 43 clubs after four promotions, nine relegations and four failed registrations. Three relegated Serie B clubs and nine Serie D champions joined. [Triestina's admission](https://www.figc.it/it/federazione/news/lega-pro-a-56-squadre-ripescata-la-triestina-respinte-le-domande-di-rende-e-rieti-yrik2hqq) took the count to 56. [Rende's provisional admission](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n47-a-dell11-08-2017-kft0ayem) made 57. The original [4 August group list, 40/L](https://web.archive.org/web/20170809005855id_/http://www.lega-pro.com:80/com/1718-40L.pdf) and the [revised 11 August list, 60/L](https://web.archive.org/web/20170829070921id_/http://www.lega-pro.com:80/com/1718-60L.pdf) show where Rende joined Group C. The [archived Lega Pro club directory](https://web.archive.org/web/20180720203914id_/http://www.lega-pro.com/category/comunicati/archivio-comunicati/) lists all three groups, including Renate and Modena in B and Rende in C. Bassano Virtus, Racing Fondi, Robur Siena and Viterbese use the existing IDs Bassano, Fondi, Siena and Viterbese Castrense.

The [Modena appeal ruling](https://www.figc.it/it/federazione/news/corte-sportiva-dappello-inammissibili-i-ricorsi-del-modena-wa6zifq3) records forfeits against Padova and Santarcangelo and exclusion. [FIGC 94/A, 1 December](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n94-a-del-01-12-2017-snhcz6sl) replaced the entire August playoff and playout text. Modena's league fixtures disappeared from the final records. Its August cup games still count.

| Group | Clubs counted | Fixtures | Goals | Direct promotion | Sporting relegations |
| --- | ---: | ---: | ---: | --- | --- |
| A | 19 | 342 | 821 | Livorno | Gavorrano, Prato |
| B | 18 | 306 | 656 | Padova | Santarcangelo |
| C | 19 | 342 | 757 | Lecce | Fondi, Akragas |

All groups retained 38 matchdays. B had nine fixtures on days 9 and 28 and eight on every other day. The [Italian archive](https://it.wikipedia.org/wiki/Serie_C_2017-2018) supplies both the score grid and the dated calendar. They agree on 989 games. On day 23 the grid says Catania 2-0 Virtus Francavilla. The calendar and [Virtus Francavilla's report](https://www.virtusfrancavillacalcio.it/2018/01/29/catania-virtus-francavilla-calcio-1-0-sconfitta-esterna-al-massimino-di-catania/) confirm **1-0**. The correction restores Catania's 65 goals scored and the visitors' 43 conceded. Both readings remain in the fixture.

The 56 final rows reconcile with 990 fixtures, 2,234 goals and 68 net penalty points. Akragas finished all 36 matches, earning 15 points before deductions of 3, 2, 4 and 6. The [11 May appeals](https://www.figc.it/it/federazione/news/cfa-ridotta-a-6-punti-la-penalizzazione-del-matera-2-punti-di-penalizzazione-a-pro-piacenza-e-santarcangelo-qf45af20) reduce Pro Piacenza from 41 to 39 and Santarcangelo from 37 to 35. Teramo stayed above Santarcangelo on overall goal difference after two head-to-head draws.

The nine FIGC news notices total 74 penalty points. Four additional appeal decisions account for the six points restored. The replay calculates the differences against the specific original sanction in each case.

| Published decision | Original ruling | Effect on the table |
| --- | --- | --- |
| [110/CFA, 3 May](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-110cfa-ii-sez-03-05-2018-dispositivo-y56pczt1) | 18 April | Siracusa regained one point. The [written reasons, page 5](https://files.figc.it/version/c:YmVkMmI4MTQtNzk4YS00:YmYzYTRiMjMtN2E3Yy00/C_2_ContenutoGenerico_2542097_StrilloComunicatoUfficiale_lstAllegati_1_upfAllegato.pdf) confirm a €10,000 fine replaced the deduction. |
| [113/CFA, 9 May](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-113cfa-ii-sez-09-05-2018-dispositivo-hrjrg1es) | 18 April | Arezzo's appeal was inadmissible. All six points remained deducted. |
| [114/CFA, 9 May](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-114cfa-ii-sez-09-05-2018-dispositivo-tpjl6g9q) | 27 March | Vicenza's four points fell to three. Arezzo's separate six-point deduction fell to four. |
| [115/CFA, 9 May](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-115cfa-ii-sez-09-05-2018-dispositivo-ynpu2cnu) | 18 April | Matera's six-point deduction fell to four. |

The May 11 news notice already includes [119/CFA](https://www.figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-119cfa-ii-sez-11-05-2018-dispositivo-xbslwehb), which reduced Matera's separate 2 May penalty from ten to six. The [English archive](https://en.wikipedia.org/wiki/2017%E2%80%9318_Serie_C) retains 41 for Pro Piacenza. Its overall 1,034 matches and 2,354 goals agree with the league plus 44 postseason games and 120 postseason goals. The Italian headline of 994 matches and 2,259 goals remains unexplained.

### Independent check against league notices

The [league notices](../scripts/qa/fixtures/italy2010/lega-pro-2017-notices.json) keep the PDF links and SHA-256 hashes for 21 league circulars and five appeal rulings. All 990 fixtures agree on the round, home club and away club. Twelve matchday bulletins supply 259 scores. [216/DIV](https://web.archive.org/web/20180516131046id_/http://www.lega-pro.com:80/com/1718-216DIV.pdf) gives twelve head-to-head scores from the first club’s perspective. Three already appear in the bulletins. Turning the return legs back to home-first gives **268 distinct official scores**, 100 in A, 78 in B and 90 in C. For the other 722 games the recovered notices support the schedule only. For example, [113/DIV](https://web.archive.org/web/20180127074347id_/http://www.lega-pro.com:80/com/1718-113DIV.pdf) confirms Monday 29 January for Catania against Virtus Francavilla. The [match report](https://www.tuttocalciocatania.com/2018/01/live-massimino-catania-virtus-francavilla-statistiche-tabellino-gara-tempo-reale/) confirms Tedeschi’s second-minute goal and the 1-0 result.

[74/DIV](https://web.archive.org/web/20211205044247id_/https://www.lega-pro.com/com/1718-74DIV.pdf) awarded Santarcangelo three goals on Modena’s fourth failure to appear. [75/DIV](https://web.archive.org/web/20211205053619id_/https://www.lega-pro.com/com/1718-75DIV.pdf) then struck ten matches from the table. The postponed Fano match and four later scheduled games had no results to remove. The check rebuilds all 18 positions and points at round 12.

| Club | 7 May | 9 May | 11 May |
| --- | ---: | ---: | ---: |
| Arezzo | 37 | 39 | 39 |
| Vicenza | 31 | 32 | 32 |
| Matera | 36 | 38 | 42 |
| Pro Piacenza | 41 | 41 | 39 |
| Santarcangelo | 37 | 37 | 35 |

The first 41 published places in 216/DIV reflect 7 May and a prospective Vicenza v Teramo tie. The [11 May ruling](https://www.rivieraoggi.it/2018/05/11/263206/santarcangelo-penalizzato-di-2-punti-va-ai-play-out-teramo-salvo-per-differenza-reti/) left Teramo and Santarcangelo level on 35 points. They had drawn 2-2 and 0-0. Teramo stayed up on goal difference, −9 against −18. Vicenza faced Santarcangelo. The 26 places in [253/DIV on 27 June](https://web.archive.org/web/20180731012519id_/http://www.lega-pro.com/com/1718-253DIV.pdf) reflect survival results. That puts Vicenza above Santarcangelo while preserving the lower points total.

## Cup and promotion

[FIGC 70/A, 3 October](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n70-a-del-03-10-2017-cjzrd1f1) confirms 27 TIM Cup participants entered after the group stage. It records a one-match ban per two cautions and clears residual cautions after the group stage. The archive checks the 27 entries. It does not simulate cup discipline. The circular gives no rule for breaking a tied aggregate.

The [Serie C cup archive](https://it.wikipedia.org/wiki/Coppa_Italia_Serie_C_2017-2018) gives **69 results**. Ten three-team groups supplied ten qualifiers to join 27 direct entrants. Five preliminary ties reduced the field to 32. Single games continued through the quarterfinals. The replay separates 11 extra periods, seven shootouts and the awarded Padova 3-0 Vicenza result. [Pontedera](https://www.uspontedera.it/pontedera-modena-4-0/) confirms Modena's participation. Club reports in the fixture cover both legs of both semifinals. Alessandria won 1-0 at Viterbese and 3-1 at home. The [league honours list](https://www.seriec.com/coppa-italia/albo-oro) puts Viterbese's trophy in the following season.

[Lega Pro 4/CIt of 1 August](https://web.archive.org/web/20240712135027id_/https://www.lega-pro.com/com/1718-4CIT.pdf) says that opening results determined the order of the two later group games. In all eight home wins, the losers played next. In both draws, the away side rested. There was no away win in the sample. The [season regulations, 31/L of 28 July, page 31/96](https://web.archive.org/web/20221130162646id_/https://www.lega-pro.com/com/1718-31L.pdf) give the rule for every outcome. The opening winner rests next, including after an away win. After a draw, the visitors rest. The [simulation](../src/lib/clubManagerLegaCup2017.ts) now follows its own opening results. It keeps the two venue changes in L. Group points, goal difference, goals scored and away goals all come before lots.

The July regulation anticipated 11 groups and six preliminary games. [30/L](https://web.archive.org/web/20221130174042id_/https://www.lega-pro.com/com/1718-30L.pdf) still listed unfilled places in B, I and M. [22/L](https://web.archive.org/web/20200922013148id_/http://www.lega-pro.com/com/1718-22L.pdf) confirms that Pro Piacenza took Viterbese’s TIM Cup place. The final competition field and October draw determine the actual ten groups, 27 direct entries and five preliminary games.

[25/CIt of 3 October, pages 25/45 and 25/46](https://web.archive.org/web/20241204060743id_/https://www.lega-pro.com/com/1718-25CIT.pdf) confirms two legs in the semifinals and final. In the first two knockout rounds, the first named team hosted a single game. A draw meant two 15-minute extra periods and then penalties if needed. The [second-round list](https://web.archive.org/web/20171117212638id_/http://www.lega-pro.com:80/com/1718-30CIT.pdf) and [round of 16 list](https://web.archive.org/web/20191113065007id_/http://www.lega-pro.com:80/com/1718-37CIT.pdf) name the qualifiers.

Alessandria finished sixth in A and entered the national round directly. Eleventh-placed Pontedera filled the opening. Viterbese remained a regular group entrant. In the 28-club bracket, 90-minute draws advanced AlbinoLeffe and Cosenza on league position. The second group round reseeded the survivors with the bye recipient.

The [16 May draw](https://www.ilcosenza.it/2018/05/16/play-off-domenica-sara-cosenza-trapani/) paired five seeds with five opponents. FIGC 94/A section VI compares league rank, points, wins, goals scored, then lots. For B only, scale the three numerical totals by 36/34. Fourth-placed Reggiana's 53 points become 56.12 against fourth-placed Juve Stabia's 55. That decided both the last seed and the tied aggregate. The seeded team hosts the return. Better league standing settles a tied national round.

The [24 May draw](https://www.ilcosenza.it/2018/05/24/play-off-ai-quarti-di-finale-sara-cosenza-sambenedettese/) fixed semifinal paths before the quarterfinals. Two-leg semifinals allowed extra time and kicks. Siena won 4-3 on penalties after a 2-2 aggregate against Catania. [Cosenza beat Siena 3-1](https://www.seriec.com/playoff-storia) in the single neutral final at Pescara. The fixture links club reports for all nine Cosenza playoff matches and two more involving Virtus Francavilla.

## Survival and limits

A and C paired 16th against 19th and 17th against 18th. B paired only 17th against 18th. Gaps **over eight** caused direct drops for Prato and Akragas. The six legs played on 19 and 26 May saved Cuneo, Vicenza and Paganese. The five sporting exits are separate from Modena's exclusion and later registration failures.

The league announced the [semifinals in 47/CIt on 16 February](https://web.archive.org/web/20180531142521id_/http://www.lega-pro.com:80/1718-47cit/) and the [finalists in 53/CIt on 22 March](https://web.archive.org/web/20180531142824id_/http://www.lega-pro.com:80/1718-53cit/). The archived notices identify the circulars. Neither summary says how to settle level aggregates. The full attachments and some league matchday bulletins are still missing.

The [2017/18 rulebook, pages 31/98 and 31/99](https://web.archive.org/web/20221130162646id_/https://www.lega-pro.com/com/1718-31L.pdf) confirms the cup tiebreak. Compare points from the two legs, total goals and away goals. If still level, play 30 extra minutes. An equal number of goals above zero in extra time favors the visitors. A scoreless extra period means penalties. No actual semifinal or final needed an away-goal decision. The rules are different for the league promotion playoff. Independent primary coverage of every league match remains incomplete.

## Where the next season diverges

The 2018/19 continuation still uses 60 third-tier clubs and four promotions. The historical draw had 59. [FIGC 48](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n48-del-13-08-2018-yec20hcu) and [49](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n49-del-13-08-2018-den86jou) left Serie B at 19. [49/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-49-a-ar8p4t9o) then provided a fifth promotion from Serie C to restore 20. The [current save rules](../src/lib/clubManagerItalianSizes.ts) already restore one waiting club. Adding the fifth promotion on top of that would produce 21. Keep the existing path for earlier saves.

The next career test needs three separate checks.

1. Trace the [Bassano to Vicenza change](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n1-del-04-07-2018-hlnjf71e) and [reserve team rules](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n42-dell11-05-2018-slukfdvt) before admitting [Juventus U23](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n40-del-03-08-2018-pq5oosta), [Cavese and Imolese](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n41-del-03-08-2018-tx0v7jn9). A reserve side cannot share a division with its parent or enter the main Coppa Italia.
2. Test the [full-entry format](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-50-a-tu0sc15k) with groups of 20, 20 and 19, two promotion finals and seven sporting exits. Four clubs arrive from Serie B and nine qualify from below. The resulting field has 60 clubs.
3. Reconstruct the actual season after Pro Piacenza and Matera’s exclusions with [78/A](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-78-a-rva6bmk5) and the [89/A correction](https://www.figc.it/it/federazione/comunicati-ufficiali/comunicato-ufficiale-n-89-a-vhbvce58) to the first-leg hosts. Verify that the five sporting exits and two exclusions are counted once each.
