# Club Manager recovery placement

At 320 and 390 pixels, the fixed recovery card covered all 25 tested spots inside each of `Take the job` and `Found the club`. The same card covered `Quick Sim` above the fold at 320 pixels. The fix places the existing recovery card inline after the setup controls and below the active Home match actions.

The mounted setup and recovery runs passed 78 tests. The route resumed Everton, held two byte-identical prior careers, and entered manager setup from both starting doors without dismissing the recovery offer. [Mounted recovery cases](../../src/test/clubManagerWorldEditorPage.test.tsx)

The built browser passed at 320×720 and 390×844. Initial `Quick Sim`, both setup actions and both recovery choices each accepted all 25 sampled points. Native taps advanced setup with the offer visible. Both backups and the parked Everton save retained their exact bytes. Restoring the previous fixed position intercepted all 25 points on `Take the job` and failed the control. [Browser regression](../../scripts/qa/playClubManagerRecoveryLayout.mjs)
