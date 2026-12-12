# Soccer Career played match events

The played Premier League and Championship save an event for the player's club each time a regular-season match settles. The event and original score commit in the same career snapshot. The engine still owns the standings, reports and full league results. The event carries a stable world ID, fixture and command IDs, actor, clubs, score and simulated season and round. It includes the calendar day when the adapter supplies one.

The first supported settlement gives a career its world ID without drawing from the engine's random stream. Opening an old career does not add history. Old undated calendars retain the round and season and leave the event date empty. An accepted snapshot, export or retry carries the same world ID and events. Restoring a save from before its first supported settlement can give that earlier save its own world ID at its next settlement.

The focused suites passed 67 tests. A real old Championship save went red before the first event was added. Tests cover the same bytes after a failed save and retry, repeated commands, undated multi-match advancement, old save round trips and preservation of malformed imported optional metadata. [Persisted contract](../../src/lib/simulationMatchArchive.ts) · [Played league commit](../../src/lib/soccerCareerPlayedLeagueEvents.ts) · [Retry and legacy tests](../../src/test/soccerCareerSaveRetry.test.tsx)

The exact app passed type checks and a Vite build. The browser made all 46 Championship turns at 390 and 1280 pixels. Each receipt matched its fixture, final score and rendered upcoming date. All 46 survived the season finish and reload. The legacy fast control advanced a real season without adding an event archive. The missing-event control removed one event, preserved the saved score and failed at the matchday-one assertion. [Browser checks](../../scripts/playSoccerCareerChampionship.mjs)

The scope is the played regular-season action. Fast career season totals, play-offs and other sport engines still need their own persisted event and clock contracts.
