# NBA Shared Season rollover

After the finals, either linked role can open the next season for the same athlete and club. The next edition has 41 rounds with two games per club per round. Both roles can reopen prior standings, all league scores, playoff series, and detailed boxes for games involving the selected club.

The IndexedDB transaction checks the active world and expected revision. On rollover, it requires an exact copy of the settled season, schedule, league stats, scores, playoff results and boxes before changing the active year. Later saves must retain prior editions. A version 1 save can open without a season archive. The abandoned prototype's club-only history remains readable as an older save and never appears as a complete edition.

The linked mode reuses the model's aging, payroll and automatic roster decisions. It keeps the linked athlete under player control, uses deterministic IDs for new reserves and books its own schedule. Three classic Front Office seed controls kept the same bytes, next three random draws and original 20-round schedule across the change. The linked mode still needs an interactive draft, contract negotiation, free agency and athlete retirement. [Engine tests](../../src/test/nbaSharedSeason.test.ts)

Forty focused tests passed. They played two complete editions, opened 2028, kept exact 2026 history, rejected missing or conflicting archives, and checked both mounted roles without a write during archive browsing. [Archive transaction tests](../../src/lib/nbaSharedSeasonSave.test.ts)

The staged build passed at 320 and 1366 pixels. At each viewport the browser finished 82 regular-season games per team, counted all 1,319 stored results, replayed the same archived season in both roles, and settled the first two-game round of season two. A refused rollover left the completed season byte for byte, and the stale tab could not replace the accepted archive. Both classic saves remained byte-identical. The altered-result control removed one actual archived score and failed the 1,319-result check. [Browser regression](../../scripts/qa/playNbaSharedSeason.mjs)
