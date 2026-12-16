# Soccer Career 2019 U-17 World Cup source audit

Verified on December 15, 2026. This audit covers the source for the edition data. The recorded results below provide a reference for the bracket. Soccer Career generates the results within each career.

## Dates and field

The 24-nation final tournament in Brazil ran from October 26 to November 17, 2019, with six groups of four. The October 22 final schedule establishes all 52 match numbers, group slots, and fixture sides. RSSSF independently verifies the dates and sides of all 52 played matches. The MLS timeline independently verifies the numbered knockout fixtures and the completed group pairings. FIFA's July draw and Diario AS agree on all six groups by membership. Group F follows the organizer's fixture slots in the edition data. [FIFA final numbered schedule](https://digitalhub.fifa.com/m/732658f415466072/original/ty6dmvjjsgtwongqmcru-pdf.pdf), [RSSSF tournament record](https://www.rsssf.org/tablesw/wc-u17-2019.html), [MLS match timeline](https://www.mlssoccer.com/news/2019-fifa-under-17-world-cup-schedule-399435), [FIFA draw results](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/draw-lines-up-hosts-brazil-against-canada-in-u-17-opener), [Diario AS draw coverage](https://as.com/us/us/2019/07/11/futbol/1562855132_296617.html).

| Group | Final tournament members in fixture slot order | Local group match days |
| --- | --- | --- |
| A | Brazil, Canada, New Zealand, Angola | Oct 26, Oct 29, Nov 1 |
| B | Nigeria, Hungary, Ecuador, Australia | Oct 26, Oct 29, Nov 1 |
| C | South Korea, Haiti, France, Chile | Oct 27, Oct 30, Nov 2 |
| D | USA, Senegal, Japan, Netherlands | Oct 27, Oct 30, Nov 2 |
| E | Spain, Argentina, Tajikistan, Cameroon | Oct 28, Oct 31, Nov 3 |
| F | Solomon Islands, Italy, Paraguay, Mexico | Oct 28, Oct 31, Nov 3 |

- Brazil received the host slot after FIFA withdrew Peru's hosting rights. Brazil went out in the first round of South American qualifying. Argentina, Chile, Paraguay and Ecuador took the four confederation slots, and Peru finished fifth in the final round. [FIFA withdrawal announcement](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/media-releases/update-on-the-fifa-u-17-world-cup-2019), [FIFA Brazil host announcement](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/fifa-u-17-world-cup-brazil-2019-to-kick-off-on-26-october), [RSSSF South American qualification](https://www.rsssf.org/tabless/sa-u17-2019.html).
- Senegal replaced disqualified Guinea as Africa's fourth representative. Angola, Cameroon and Nigeria retained their places. [FIFA African qualification](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/rup-afcon-u17-2019-3023823), [RSSSF African qualifying results](https://www.rsssf.org/tablesa/afr-u17-2019.html), [RSSSF final tournament field](https://www.rsssf.org/tablesw/wc-u17-2019.html).
- The Court of Arbitration for Sport upheld Solomon Islands' place after a qualification dispute. Solomon Islands and New Zealand both participated. [OFC appeal outcome](https://www.oceaniafootball.com/solomon-islands-cleared-for-fifa-u17-world-cup/), [Solomon Times appeal coverage](https://www.solomontimes.com/news/fifa-court-of-arbitration-rules-in-favour-of-siff-u17-case/9360).
- Japan entered as Asian champion and won Group D. Its group fixtures were matches 8, 19 and 32, and it met Mexico in match 40. [Japan Football Association tournament guide](https://www.jfa.jp/eng/national_team/u17_2019/u17_worldcup2019/schedule_result/), [RSSSF tournament record](https://www.rsssf.org/tablesw/wc-u17-2019.html).

## Regulations

- Article 24.2 sets the inclusive player birthdate bounds at January 1, 2002, and December 31, 2004. The competition uses the year-end cohorts aged 15 to 17. A normal 2015 career starting at age 13 gives a 2002 cohort, which is eligible in 2019. The age-13 creator reproduced that cohort in the browser. [FIFA regulations, PDF page 32](https://digitalhub.fifa.com/m/5c4174f9b25076ac/original/lldsqmeb9e1lpkjuw8hq-pdf.pdf#page=32), [FIFA final squad announcement](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/official-squad-lists-confirmed-for-brazil-2019).
- Articles 12.3 and 12.4 award three points for a win, one for a draw, and zero for a loss. Each group sends its best two teams to the round of 16, joined by the best four third-place teams. Article 14.1 places each group's two final matches at the same local time. [FIFA regulations, PDF pages 20 and 24](https://digitalhub.fifa.com/m/5c4174f9b25076ac/original/lldsqmeb9e1lpkjuw8hq-pdf.pdf#page=20), [Diario AS draw coverage](https://as.com/us/us/2019/07/11/futbol/1562855132_296617.html).
- Article 13.1 ranks group teams by overall points, goal difference and goals, followed by points, goal difference and goals in matches between the tied teams, then team conduct and a FIFA draw of lots. Any teams still tied during the second step proceed to the next criterion without restarting that step. Conduct deductions are 1 for a yellow, 3 for an indirect red, 4 for a direct red and 5 for a yellow plus a direct red, with one deduction per player per match. Article 13.2 ranks the third-place teams by overall points, goal difference and goals, then conduct and a FIFA draw of lots. [FIFA regulations, PDF pages 22 and 23](https://digitalhub.fifa.com/m/5c4174f9b25076ac/original/lldsqmeb9e1lpkjuw8hq-pdf.pdf#page=22).
- Article 14.2 sends a knockout tie directly to penalties at the end of regulation, including the third-place match and final. Match 49 demonstrated the rule after Mexico and the Netherlands drew 1-1 in 90 minutes. Mexico won the shoot-out 4-3. [FIFA regulations, PDF page 24](https://digitalhub.fifa.com/m/5c4174f9b25076ac/original/lldsqmeb9e1lpkjuw8hq-pdf.pdf#page=24), [FIFA semifinal match report](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/thrilling-shoot-out-triumph-sees-mexico-advance-to-final), [NOS semifinal coverage](https://nos.nl/collectie/13795/artikel/2310492-oranje-onder-17-mist-wk-finale-na-strafschoppen).

## Knockout fixtures

Art. 12.5 specifies all eight round-of-16 pairings. Art. 12.6 supplies 15 possible combinations of qualifying third-place groups. The 2019 field produced BCDF, which sent 3C Chile to 1A Brazil, 3D Netherlands to 1B Nigeria, 3B Australia to 1C France and 3F Mexico to 1D Japan. Arts. 12.7 to 12.9 give the remaining winner and loser feeders. [FIFA regulations, PDF pages 20 to 22](https://digitalhub.fifa.com/m/5c4174f9b25076ac/original/lldsqmeb9e1lpkjuw8hq-pdf.pdf#page=20), [RSSSF group standings and results](https://www.rsssf.org/tablesw/wc-u17-2019.html).

| Match | Local date | Feeders | Played fixture and score, in fixture order |
| --- | --- | --- | --- |
| 37 | Nov 5 | 2A vs 2C | Angola 0-1 South Korea |
| 38 | Nov 5 | 1B vs 3A/C/D | Nigeria 1-3 Netherlands |
| 39 | Nov 6 | 1E vs 2D | Spain 2-1 Senegal |
| 40 | Nov 6 | 1D vs 3B/E/F | Japan 0-2 Mexico |
| 41 | Nov 6 | 1A vs 3C/D/E | Brazil 3-2 Chile |
| 42 | Nov 6 | 1C vs 3A/B/F | France 4-0 Australia |
| 43 | Nov 7 | 2B vs 2F | Ecuador 0-1 Italy |
| 44 | Nov 7 | 1F vs 2E | Paraguay 3-2 Argentina |
| 45 | Nov 10 | W38 vs W44 | Netherlands 4-1 Paraguay |
| 46 | Nov 10 | W37 vs W40 | South Korea 0-1 Mexico |
| 47 | Nov 11 | W39 vs W42 | Spain 1-6 France |
| 48 | Nov 11 | W43 vs W41 | Italy 0-2 Brazil |
| 49 | Nov 14 | W46 vs W45 | Mexico 1-1 Netherlands, 4-3 on penalties |
| 50 | Nov 14 | W47 vs W48 | France 2-3 Brazil |
| 51 | Nov 17 | L49 vs L50 | Netherlands 1-3 France |
| 52 | Nov 17 | W49 vs W50 | Mexico 1-2 Brazil |

The July schedule still showed November 15 for match 50. The final organizer schedule put both semifinals in the November 14 column. FIFA's match coverage and both independent results timelines confirm the revised local date. FIFA's final preview also confirms the Mexico-first fixture order for match 52. Results pages sometimes list the winner first. [KNVB-hosted July schedule](https://www.onsoranje.nl/downloads/bestand/293/fu17wcmatchschedule12072019#page=1), [FIFA final numbered schedule](https://digitalhub.fifa.com/m/732658f415466072/original/ty6dmvjjsgtwongqmcru-pdf.pdf), [FIFA semifinal and finals coverage](https://inside.fifa.com/tournaments/mens/u17worldcup/brazil2019/news/brazil-and-mexico-seal-final-of-former-champions), [RSSSF results](https://www.rsssf.org/tablesw/wc-u17-2019.html), [MLS match timeline](https://www.mlssoccer.com/news/2019-fifa-under-17-world-cup-schedule-399435).

## Career verification

The loopback Chromium walkthrough passed at 320, 390 and 1280 pixels on `index-ZUBvh4ux.js` (SHA-256 `2e06192096871ab7803b9d1af2130f55886fd038225a86a2590f20b676745745`). A normal Japan career started in 2015 at age 13, reached the professional contract in 2019 at age 17, and played Poland U-20 before Brazil U-17. Starting the May cup held the October cup until May's final. Both campaigns exposed their original fixture dates and retained 36 group and 16 knockout results each. The resulting save contained 104 results, preserved the senior and academy records, and reopened byte for byte at all three widths with SHA-256 `2c7b60c493c69ee09a35d645500fceb7758a02acf9ef2e29896a51e5a56903a0`. [Browser walkthrough](../../scripts/qa/playSoccerCareerYouthWorldCupU172023.mjs)

The exact browser run refused the first October save, kept the accepted May bytes, and wrote the exact prepared October result when retried. The control allowed that intentionally refused write through and failed at the assertion protecting the prior accepted save. The Node 24 engine replay also rejected reversed and incomplete same-year saves and both incorrect tie treatments. In its simulated Poland U-20 bronze match, Mali and Colombia were tied 0-0 before Mali won 1-0 after extra time. In its simulated Brazil U-17 quarterfinal, Canada and Japan were tied 1-1 and Canada won 5-4 on penalties after regulation. [Save and eligibility cases](../../src/test/soccerCareerYouthInternationalU172019.test.ts), [2019 U-20 bronze regression](../../src/test/soccerCareerYouthInternational2019.test.ts)
