# Classic My Career creator setup recovery

On `index-BH2bO1L8.js`, a refused NFL creator edit stayed in temporary storage. After a second tab accepted a different setup, the storage notice's next check wrote the earlier edit over it. Chromium reproduced the overwrite through the actual creator and recovery UI at 390 pixels.

On `index-ZDEmypn5.js`, NFL and NBA passed the creator flow at 390 and 1280 pixels. The NFL case accepted a setup in a real second tab, then verified the earlier edit could not replace it during recovery or explicit retry. The NBA case refused the new setup, then silently ignored the next write. The editor kept the earlier save until the exact held draft was acknowledged. A reload opened the acknowledged setup. The separate sibling and career saves stayed byte for byte. [Built creator runner](../../scripts/qa/playUsCareerCreatorRetry.mjs)

All ten source cases passed, including the existing MLB and NHL return-to-creator paths. Removing the exact native owner comparison reproduced the loss against a newer setup. [NFL and shared setup tests](../../src/test/nflCreatorDraft.test.tsx) · [NBA setup tests](../../src/test/nbaCreatorDraft.test.tsx)
