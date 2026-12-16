# NBA Shared Season roster and market save integrity

The save store already checked that a recorded trade or opening signing matched the full accepted transaction. Before the trade deadline on a current calendar, a same-season commit could also change club membership and the free agent market while omitting the corresponding transaction record. Earlier calendars had the same gap.

The writer now keeps all clubs' roster membership and the existing market unless an accepted trade or opening signing accounts for the change. Normal games, recoveries, training and lineup changes still update their own information. Offseason roster turnover keeps using the separate rollover path.

Three original cases reached an unintended committed write. The fixed tests refused two same-season membership changes, one opening signing with its receipt removed and one isolated market removal. Each refusal kept the exact saved bytes and produced zero writes. The legitimate opening signing, dated and earlier trades, quota handling and rollover still passed. The full store and calendar suites passed all 70 checks. [Save tests](../../src/lib/nbaSharedSeasonSave.test.ts) · [Signing behavior](NBA-SHARED-MINIMUM-SIGNING-2026-12-12.md)

Both widths on `index-DUM1hVDL.js` verified the real two-trade sequence, one quota refusal, the saved deadline closure, 1,230 regular-season scores and 1,319 archived results in both roles. The 320-pixel signing case verified the one accepted minimum contract, market removal, stale request refusal, unchanged prior draft and the signing's first-round minutes. [Trade browser proof](../../scripts/qa/playNbaSharedTrades.mjs) · [Signing browser proof](../../scripts/qa/playNbaSharedSigning.mjs)
