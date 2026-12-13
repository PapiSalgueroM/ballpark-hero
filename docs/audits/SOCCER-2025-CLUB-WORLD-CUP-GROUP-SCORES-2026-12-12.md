# 2025 Club World Cup group scorebooks

New settled campaigns keep the three group games between the other clubs. The existing three own-club group matches remain in the career's match list, where Soccer Career still opens their individual reports. Club Manager Cups and Soccer Career's Season Centre each add the complementary games once. Earlier campaigns retain their original records.

The three added scores come directly from the shared tournament's already-settled matches. The views use the saved home and away teams, score, official match number, local date and venue. They reject an incomplete record, an out-of-order match or a date that does not match the published fixture. The new fields can appear only after the same season-end action that settles the campaign. [Published schedule evidence](SOCCER-2025-CLUB-WORLD-CUP-SCHEDULE-2026-12-12.md) · [Group scorebook checks](../../src/test/soccerClubWorldCupGroupScores.test.tsx)

The focused suites passed 49 checks. The Group E fixture held River Plate 0-4 Urawa Red Diamonds, River Plate 1-3 Monterrey and Urawa Red Diamonds 2-1 Monterrey as matches 10, 28 and 44. The complete group matched all six original scores. An effective older-save control removed the complementary field and retained the original match report. Against `5e442d95f`, 128 complete tournaments and 512 Soccer Career campaigns retained identical sporting results and individual contributions after excluding the new fields. All 1,536 recorded complementary matches matched their pre-existing simulated scores.

The built `index-DBSW-mqe.js` entry showed all six Group D scores, dates and grounds in both games at 390 and 1280 pixels. Soccer Career still opened the original first own-club report. The field-removal control used whole saves verified to match the pre-change writer. Those saves showed their three own-club games at both widths. All eight views preserved the complete save bytes through the first opening and a reload. [Loopback browser proof](../../scripts/qa/playSoccerClubWorldCup2025GroupScores.mjs)

## Agreement with the saved standings

The scorebook checks all six fixtures against their published slots. It totals the saved results for each club and checks games played, points, goals for and goals against against the saved table. A conflicting book leaves the original table and own-club reports available and holds the complementary scores from view. The check is read-only and earlier saves still reopen without the additional scores.

All 14 focused cases passed across the shared tournament, career readers and both cup views. A well-formed changed score passed the previous reader and failed the new total check. The four controls each changed one input in the group book: a complementary score, an own-club score, a table total and the order of two own-club fixtures. [Focused cases](../../src/test/soccerClubWorldCupGroupScores.test.tsx)

The exact `index-BjrmjsGF.js` build showed all six original scores at 390 and 1280 pixels in Club Manager and Soccer Career. The earlier save and the save with one changed complementary score each kept the three own-club reports, table and exact saved bytes. All three arms verified initial opening and reload. The changed-score arm on `index-DyOkUtak.js` failed when the old reader showed the contradictory result. [Browser checks](../../scripts/qa/playSoccerClubWorldCup2025GroupScores.mjs)
