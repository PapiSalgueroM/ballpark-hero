# Footle and Aussie Rules terminal save recovery

## Footle

The previous build `index-BH2bO1L8.js` finished Practice but offered no save retry after the terminal write was refused. The current build `index-CINsZ6Ty.js` used the actual finishing action in Practice and Easy Unlimited at 390 and 1280 pixels. With writes to the active key refused, the earlier save remained byte for byte and the completed result stayed open. Retry committed exactly the refused result, and a reload reopened it. A separate 390-pixel Hard Unlimited case kept a newer result accepted in another tab.

The 31 focused cases cover Daily, Practice and Unlimited save ownership and normal completion. The app's refresh guard waits while an owned terminal result cannot be stored. A newer accepted result releases the older pending write. [Browser runner](../../scripts/qa/playFootleSaveRetry.mjs) · [Practice cases](../../src/test/footlePractice.test.tsx) · [Unlimited cases](../../src/test/footleUnlimitedSession.test.tsx)

## Earlier Aussie Rules short season

The previous build reached the finished short season and lacked a save retry. On `index-CINsZ6Ty.js`, both widths used the original last-round command from an earlier ten-round save. The refusal kept the exact starting bytes. The explicit retry stored the 30 final results unchanged and retained them after a reload. The usual 18-club menu stayed available and offered a link to review the finished short season. Both widths also kept the newer same-key save accepted from another tab. The 84 focused cases cover the two rule sets and the guarded held draft. [Browser runner](../../scripts/qa/playAussieLegacySaveRetry.mjs) · [Mounted cases](../../src/test/aussieRulesManagerBoard.test.tsx)
