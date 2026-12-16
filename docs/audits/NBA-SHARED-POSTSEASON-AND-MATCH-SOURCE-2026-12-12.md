# NBA Shared Season postseason and match history

## Saved postseason window

Editions newly opened from 2027 keep a modeled April 13 to June 25 postseason window in the saved calendar. Both seats read that window before the playoffs and again from the selected archive. It describes the whole modeled postseason. The individual fixture scores and match events keep their existing round coordinates. Earlier calendars remain readable with their original version and dates. [Calendar contract](../../src/lib/nbaSharedCalendar.ts) · [Rollover check](../../scripts/qa/playNbaSharedRollover.mjs)

Both widths on `index-CnHhHiVN.js` reopened the modeled window across ordinary, staff-draft and manager-draft rollovers. A refused postseason write and a refused rollover each retried once. Held V1 reopened, a shifted V2 window was refused, and the missing-window and missing-rollover-receipt controls each reached the assigned saved-data assertion. World 1 kept its exact bytes. The regular calendar separately passed its 1,319-result regression and paused date recovery at both widths. [Regular calendar check](../../scripts/qa/playNbaSharedCalendar.mjs)

## Active bracket integrity

The active completed recap now uses the same postseason checks as an archived season. The stored series winner, win count and clinching game must agree with the settled scoreboard, and the title must agree with the final and champions list. A contradictory current season opens recovery before the next season can write over it. Earlier completed formats retain the existing exact results. [Save reader](../../src/lib/nbaSharedSeasonSave.ts) · [Browser integrity check](../../scripts/qa/playNbaSharedCompetitionRules.mjs)

The older `index-DUM1hVDL.js` build accepted the changed champion in a real completed season. Both widths on the new build reopened the original and its earlier format, and both roles refused three changed active recaps while holding their exact bytes. The expanded store and calendar suites passed all 72 cases. [Source regression](../../src/lib/nbaSharedSeasonSave.test.ts)

## Saved match sources

The Latest game view and selected game in Schedule and results show the saved action and acting seat. Switching views keeps the role that committed the match visible. Earlier games with no supporting event still show their scores and box. When two seasons reuse a match ID, the read uses the selected edition's receipts. The focused cases covered actual seeded rounds, regular-season simulation, playoffs and old saves without the optional earlier events. [Focused source cases](../../src/test/nbaSharedMatchSource.test.tsx) · [Native source check](../../scripts/qa/playNbaSharedMatchSource.mjs)

Both widths verified four games across three accepted action types, switched between both roles and reopened the history without storage writes. The native control removed the real first-round events and lost only the source line while leaving the observed score and exact save intact. App types, the build and all 15 site-output checks passed.
