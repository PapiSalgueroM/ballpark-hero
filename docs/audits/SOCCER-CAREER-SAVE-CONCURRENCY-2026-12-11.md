# Soccer Career save concurrency

December 11, 2026

A restore could overwrite a newer turn after both tabs reported success. A second reproduction started two imports into an empty slot and lost one career after both imports reported success. Both passed their last storage check before another tab wrote.

Soccer Career now uses one exclusive browser Web Lock per save slot. The mounted career, resets, file imports, account restores, checkpoints, staged boot restores and error recovery take that lock before comparing or changing the slot. The bootstrap waits before mounting the route when a restore is queued. A restore validates the pending request under the selected slot's lock. A queued career write also blocks automatic build reload until the save settles. Older browsers without Web Locks use the existing raw-byte and generation checks. [Save lock](../../src/lib/soccerCareerSaveLock.ts) · [Boot restore](../../src/lib/saveKeeper.ts)

The focused bundle passed 207 tests, including a failed native request, a pending restore superseded by a request for another slot, overlapping imports and checkpoint and account restores against a newer turn. The route error boundary waited for the selected slot and kept the latest bytes before clearing it. [Startup tests](../../src/test/saveKeeper.test.ts) · [Mounted save tests](../../src/test/soccerCareerSaveRetry.test.tsx) · [Error recovery tests](../../src/test/routeErrorRecovery.test.tsx)

The two-tab Chromium check played a real academy turn while the second tab queued a kept-aside restore. Both queued on one native lock. The older academy became active, and the last turn's exact bytes appeared once in the backups. The original backup and the first slot still matched. Bypassing the live turn lock in the control made the test fail after it observed an early write. [Browser check](../../scripts/playSoccerCareerSaveLock.mjs)

The cross-game audit reproduced the same lost update in Club Manager checkpoint and boot restoration, and in NRL Team Manager manual, season and boot restoration. The fixes need to cover the active writer and every competing recovery action in each game.
