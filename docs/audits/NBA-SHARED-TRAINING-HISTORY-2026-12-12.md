# NBA Shared Season training history

The existing healthy-athlete training action now saves a version 1 TrainingCompleted event alongside the overall increase. It uses one of the six preparation sessions in the same round. The event identifies the world, athlete, club, season, round, action and the two ratings. Rehab still uses its existing receipt and shares the same preparation budget. Both roles can read the saved training history on the active dashboard and in a completed season. [Training event](../../src/lib/nbaSharedTraining.ts) and [Training view](../../src/components/nba-shared-season/NbaSharedSeasonBoard.tsx)

The save checks recognize the original athlete and the saved edition. The exact validated write retains both the event and the rating change. Existing saves with only a training count can still open. The archived season keeps every new training event alongside its outcomes. [Save validation](../../src/lib/nbaSharedSeasonSave.ts)

The prior reader accepted an arbitrary same-season athlete rating change and the ordinary training action wrote no history. Both reproductions failed the new assertions on that code. The focused tests passed after the change and exercised an exact refused write and retry, one writer revision, duplicate and stale decisions, both roles, an older training-only save and full archived results. Both neighboring rehab tests passed. [Store and role tests](../../src/lib/nbaSharedSeasonSave.test.ts)
Across 24 complete training and season-rollover runs covering eight seeds and three clubs, the revised engine reproduced 31,755 saved game outcomes, plus the same standings and offseason state, byte for byte after removing the new training event fields.

The exact compiled entry `index-C-hwxd2B.js` passed at 390 and 1280 pixels. The first native attempt left the opening bytes exact. Retry saved one event and the change from 81 to 82 overall. A duplicate press attempted no additional write. Front office reloaded the original accepted bytes without writing, and both roles read the event alongside the complete first season after rollover. The drop-event control kept the rating change in a real IndexedDB write and failed the saved event assertion. [Browser training proof](../../scripts/qa/playNbaSharedTraining.mjs)

## Modeled round interval

Both roles can read the selected edition's saved round interval alongside the training event. The interval uses the edition's actual modeled calendar and schedule window. Earlier editions that carry a training event also keep their season, round and rating values when the calendar is absent. [Calendar calculation](../../src/lib/nbaSharedCalendar.ts) · [Training view](../../src/components/nba-shared-season/NbaSharedSeasonBoard.tsx)

The three mounted checks exercised an accepted training receipt, both roles, the actual completed edition and a separately held event-only edition. The earlier browser reached the original training receipt before failing the expected October 20 to 24 interval. [Mounted checks](../../src/lib/nbaSharedSeasonSave.test.ts) · [Browser control](../../scripts/qa/playNbaSharedTraining.mjs)

Both built widths on `index-CLJCDeYN.js` repeated the original refused-write journey and saved one 81 to 82 training improvement. Athlete and front office saw October 20 to 24 on the active receipt and kept that same interval when reopening the finished season. The earlier event-only control preserved the event, and the dropped-event control still failed its original accepted-record check. [Browser proof](../../scripts/qa/playNbaSharedTraining.mjs)
