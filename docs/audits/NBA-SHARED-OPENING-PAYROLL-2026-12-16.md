# NBA Shared Season opening payroll

Both linked roles can open Payroll to see the selected club’s roster salaries, dead money, total payroll, salary cap, prior tax held, and cap room after tax. The current view can show a projected luxury tax. Season Recap retains the actual assessment for a finished year. The figures use the existing linked simulation’s salary and tax policies. [Player Career](https://douknowball.com/nba-my-career?season=shared) · [Front Office](https://douknowball.com/nba-front-office?season=shared) · [Payroll view](../../src/components/nba-shared-season/NbaSharedPayroll.tsx) · [Tax and cap model](../../src/lib/nbaFrontOffice.ts)

Ordinary, staff-draft and manager-draft rollovers carry an opening payroll snapshot in the existing `SeasonAdvanced` event. Its date, role and choice come from the accepted rollover. The snapshot captures what the next roster cost as it opened, including the previous year’s assessed tax held from room. The archive reopens those amounts after later roster moves. Earlier events without opening payroll still show their own opening date and results. [Rollover authority](../../src/lib/nbaSharedSeasonRollover.ts) · [Payroll amounts](../../src/lib/nbaSharedPayroll.ts)

The same revisioned IndexedDB write saves the roster, calendar, finished archive and opening payroll. The writer compares the proposed record with the deterministic accepted offseason. A changed amount that retains the same accounting relation is refused if it differs from the accepted opening roster. A historical receipt also reconciles the prior tax hold, new cap, dead money and room. [Save tests](../../src/lib/nbaSharedSeasonSave.test.ts)

## Verification

All 105 tests across five NBA Shared Season suites and the scoped app TypeScript check passed. Minnesota completed all five staged playoff steps and assessed $189.9M tax on its $393.4M closing payroll. The real Player Career rollover first encountered a quota refusal, held both worlds’ prior bytes and accepted the exact retry once. Current payroll opened at $367.8M, with $189.9M held and cap room of -$380.7M. Front Office then signed an eligible player for $2.1M. The current view rose to $369.9M and the opening payroll stayed $367.8M in both role views. Tests also checked the staff-draft amount, withheld a contradictory prior tax hold, and reopened a saved earlier event without writing or filling in an opening payroll. [Mounted regression](../../src/lib/nbaSharedSeasonSave.test.ts)

Six ordinary, staff and manager rollovers matched exact predecessor `4c02b6a48` after removing only the new opening payroll snapshots. The comparison used natural Boston and Minnesota seasons, including the earlier and staged postseason paths. Initial, booked, finished and accepted rollover bytes matched in full when the earlier command shape was used.

| Save route | Same-checkpoint SHA-256 |
| --- | --- |
| Boston earlier postseason, three rollover outcomes | `a12d8d38b24986ba4322a5fd6af00719b1635c7cc38f964b928593fa1e63a413` |
| Minnesota staged postseason, three rollover outcomes | `acd97cd98ee9842a766fcef5684ced9ffbb33bfa8ed419d8c35263f833527920` |

The exact earlier `index-DFOxjawy.js` build passed the native predecessor case at 390 pixels. The normal Minnesota career played all 41 regular rounds and five postseason stages, then used ordinary rollover. Both roles reopened the closing $393.4M payroll and $189.9M assessed tax. The 2027 roster still held $189.9M from cap room. The saved opening event carried the choice, year and date, with no opening payroll snapshot. Both archive reads kept the exact bytes and issued zero writes. The entry SHA-256 was `5ccce343de445e2ac2966c0e43c20d6d50b3a3d39953686c7106caca638f0d1e`.

The exact `index-BFxExfWV.js` build passed offline Chromium at 390 and 1280 pixels. Minnesota opened at $367.8M with $189.9M held and -$380.7M cap room. Ordinary, staff and manager rollovers each stored the accepted opening payroll. Both roles reopened three editions’ payroll and game history. Refused Finals and rollover writes each kept the prior bytes and accepted one retry. The earlier V1 edition and unaffected sibling remained readable with exact bytes. The entry SHA-256 was `146fab6f7423ea5f882832ab67fb19fce599ac53e1ac3503f422157bf53edf89`.

The 390-pixel omission control removed the actual opening payroll at the native write. After reload the opening ledger was absent, the season and other receipts stayed readable, and neither world changed in storage. The run exited 1 at the named opening payroll assertion. [Native rollover and payroll checks](../../scripts/qa/playNbaSharedRollover.mjs)
