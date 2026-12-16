# NBA Shared Season trade history

An accepted one-for-one trade now saves its receipt with the roster swap. Both roles can see who moved, when and to which club. Earlier receipts stay available in the season archive. Roster, rotation, salary matching and opponent acceptance still come from the existing NBA trade rules. A save refusal has its own feedback, separate from an invalid offer or a rival's decline.

The browser made two successive trades in the same Boston round. It sent one player to New York, then moved the acquired player to Cleveland. An injected IndexedDB quota refusal kept the original roster and save. Both accepted swaps matched the engine and both roles reopened their exact receipts after the 1,319-game season rolled into the next edition. The missing-receipt control preserved the actual roster swap and failed when checking the receipt after reopening. [Browser proof](../../scripts/qa/playNbaSharedTrades.mjs)

The 62 focused tests included stale revision, duplicate and fabricated receipts, old saves without the optional history, and an exact archive with regular-season and playoff games. The reader verifies the trade sequence backward through the saved rosters, including a player who moved twice. [Transaction proof](../../src/lib/nbaSharedSeasonSave.test.ts)
