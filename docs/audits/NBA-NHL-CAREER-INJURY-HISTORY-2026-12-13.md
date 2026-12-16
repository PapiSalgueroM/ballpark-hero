# NBA and NHL My Career injury history

## NBA

Career Log keeps the injury count from an accepted season next to the independently recorded rest plan. The count must reconcile with the modeled season length, appearances and scheduled rest. The reconstructed viewer continues to use the existing modeled game-by-game details. [Career engine](../../src/lib/nbaMyCareer.ts) · [Review reader](../../src/lib/usCareerSeasonReview.ts)

The 320-, 390-, 768- and 1366-pixel browsers on `index-D6RP61fK.js` played the 2029 season and reopened 62 appearances, eight planned rest games and 12 injury absences. The shorter 2020 edition reopened 28 appearances, seven planned rest games and 37 injury absences after the normal national team response. The earlier year and a conflicting count held their exact saved bytes. The prior build and a copy with the injury count removed missed the selected archive row. The 50 focused cases passed. Across 240 paired seasons, all 6,000 RNG values and whole results matched after excluding only the new optional field. [Browser proof](../../scripts/qa/playNbaCareerInjuryHistory.mjs) · [Mounted tests](../../src/test/nbaCareerAvailability.test.tsx)

## NHL

Career Log records when the accepted season actually reports an injury. Goalie tandem starts, fourth-line minutes and backup appearances remain separately modeled. An optional injury report gives the season's reason while reconstructed games retain their existing game-level evidence. [Career engine](../../src/lib/nhlMyCareer.ts) · [Review reader](../../src/lib/usCareerSeasonReview.ts)

The same four browsers selected the tandem role, played the real 2027 season, and reopened the injury with 54 planned starts and 32 actual starts. The earlier season and a damaged optional value kept their stats and exact stored bytes. The earlier build and the removed-receipt control both missed the injury row. All five focused cases passed. Across 144 complete paired seasons and all five positions, 1,912 draws and season progression matched after excluding just the new marker. [Browser proof](../../scripts/qa/playNhlCareerInjuryHistory.mjs) · [Mounted tests](../../src/test/nhlCareerAvailability.test.tsx)
