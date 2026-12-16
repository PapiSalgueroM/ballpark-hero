# Soccer Career deal history

Soccer Career saves accepted extensions, loans and reviewed transfers alongside the terms in the same career snapshot. Each deal belongs to the saved world and retains the effective season, old and new club, term and weekly wage. The transfer view also carries the accepted fee when the offer charged one. Career Timeline can reopen the recorded deals after later play. Earlier careers without an admitted world ID retain their existing formats.

The event ID uses the accepted world and its deal sequence. Repeated clicks in the same render prepare the same deal only once. Historical reads accept only the ledger that belongs to the active world. A copied ledger remains in storage and is withheld from the other world's timeline. The normal page still uses its existing storage lock and confirmation boundary. [Deal history source](../../src/lib/soccerCareerDealHistory.ts) · [Career page](../../src/pages/SoccerCareer.tsx)

Seven mounted cases covered an extension, loan and transfer in an earlier career and a world with the new ledger. Each paired click ran one engine action. A refused write held the earlier bytes, and the exact retry reopened the accepted terms. A separate played season retained the accepted loan and withheld it from another world. [Mounted suite](../../src/test/soccerCareerSaveRetry.test.tsx)

The exact predecessor `index-DFOxjawy.js` at 390 pixels correctly retried the extension and reopened the saved deal. It reached the assigned missing-history assertion after the successful write because the career had no ledger entry. [Browser runner](../../scripts/qa/playSoccerCareerSigningSave.mjs)

On exact `index-BFxExfWV.js`, SHA-256 `146fab6f7423ea5f882832ab67fb19fce599ac53e1ac3503f422157bf53edf89`, both browser widths reopened all three accepted deal types through Career Timeline. Each case kept the prior state through a refused write, accepted one exact retry, and opened the saved club and terms after reload.
