# Classic US My Career season champion integrity

Follow-up to Admin Panel report `c88b9a77`. A saved final-loss season could name the player's own club as champion in Career Log. The same issue reproduced in MLB, NBA, NFL and NHL. In NBA and NFL, a saved champion from the losing club's own conference could also replace the earlier reconstructed playoff opponents.

The year and era determine which team could have won a final. Career Log holds the stored outcome and omits a contradictory champion. A named final replay accepts an eligible saved opponent and keeps the earlier playoff opponents when the field conflicts. Earlier records without a stored champion retain their existing summary and replay. None of these reads issue a save or completion write. [Focused cases](../../src/test/usCareerSeasonChampion.test.tsx) · [Browser checks](../../scripts/qa/careerSeasonReview1008.mjs)

| Game | Seeded final-loss record | Confirmed simulated winner | Same-conference comparison |
| --- | --- | --- | --- |
| MLB | 2026 Texas Rangers | New York Mets | Career Log omits Texas or an absent winner |
| NBA | 2026 Golden State Warriors | Miami Heat | San Antonio, New Orleans and Utah remain the earlier playoff opponents |
| NFL | 2026 Seattle Seahawks | Kansas City Chiefs | Arizona, San Francisco and Washington remain the earlier playoff opponents |
| NHL | 2026 Calgary Flames | Pittsburgh Penguins | Career Log omits Calgary or an absent winner |

The original focused champion cases reproduced the four display errors and two final replay errors. The intermediate build `index-BtV_nsQe.js` exposed the changed first opponent when the NBA field was switched from Miami to San Antonio. The real Career Log browser walk reached that failure at 390 and 1280 pixels. The NFL comparison independently proved the Arizona replacement on its playoff replay data.

The exact build `index-DyOkUtak.js` passed app TypeScript, Vite and all 15 site-output checks. All eight champion walks and all eight prior yearly support walks passed at 390 and 1280 pixels. They read the original save bytes and observed zero score writes from Career Log. The expanded source run passed 146 of 147 cases.

The dated Season Center markup check had failed on the same 22 screen keys before and after this change. The independent run on `67346e971` produced the exact same 22 live SHA-1 and markup-length pairs as this change. Each run's digest trace matched SHA-256 `3795a60f59def08afd2e78a27b57d095b25511e23a2e0b4f55b97556d5f09159`.

The follow-up split keeps both references. The original archive at `60188732` reproduced all 22 frozen Round 1212 digests with its five original controls. The current gate independently checks the 22 observed `67346e971` pairs with the five current controls and the unprojected court coverage. The wrong-source control refused a substituted real commit. The original fixture stayed byte for byte. The current focused run passed 25 checks, and the standalone historical harness passed all six cases through the offline runner. [Historical harness](../../scripts/simUsSeasonCentreHistoricalScreens.mjs) · [Current markup check](../../src/test/usSeasonCentreScreens.test.tsx)
