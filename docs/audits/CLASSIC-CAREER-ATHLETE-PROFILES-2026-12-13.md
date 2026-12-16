# Classic My Player profiles

The existing My Player tile in NFL, NBA, MLB and NHL reads the saved name, age, position and overall rating through the shared read profile. The card also shows the saved playing style when its ID matches that sport and position's creator catalog. The catalog supplies the label. Earlier saves without an admitted style continue to show the identity and rating they carry. [Shared profile](../../src/lib/simulationAthleteProfile.ts) · [Classic player card](../../src/components/us-career/UsCareerBoard.tsx)

Twelve mounted admissions covered the genuine earlier saves, an actual catalog ID from a different position and a missing style for each sport. The card held the exact saved bytes and consumed zero random draws. Both the predecessor mounted control and predecessor browser reached My Player and failed at the missing style row. [Mounted tests](../../src/test/usCareerAthleteProfile.test.tsx) · [Browser runner](../../scripts/qa/playUsCareerAthleteProfile.mjs)

All four Classic routes passed at 320, 390, 768 and 1366 pixels on `index-CLJCDeYN.js`. Each browser case opened the real My Player tile, verified the saved identity and style, and reopened the wrong-position and unset versions while holding exact active bytes and an independent sibling value. [Browser runner](../../scripts/qa/playUsCareerAthleteProfile.mjs)
