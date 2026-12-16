# NRL and Aussie Rules world identities

## NRL Team Manager

Deleting a club career leaves its manual checkpoint available. The earlier checkpoint identity used the opening season, club and simulation seed. Two Melbourne Storm careers with seed 17 and distinct board settings could therefore share a restore and replay-credit identity. In the actual save path, the replacement could restore the deleted career. Changing just the replacement seed to 18 refused the same checkpoint.

A new club save now stores its own world ID with the prepared opening bytes. Club and season changes retain it. The same ID scopes manual, season and boot checkpoint ownership and the replay cutoff. Portable exports and imports retain the saved ID. Earlier club saves use the same legacy identity and cutoff. [Career codec](../../src/lib/nrlCareer.ts) · [Checkpoint policy](../../src/lib/nrlSaveSlots.ts)

The eight focused suites passed 93 tests. Three tests first reproduced the missing ID at the refused opening, the same-seed restore and the missing ID after a caretaker appointment. Strengthened checks also passed for automatic checkpoints, an actual portable export/import and the empty older field. The original checkpoint could still restore its own bytes after a real turn. [Mounted checkpoints](../../src/test/nrlCareerCheckpoints.test.tsx) · [Portable tests](../../src/test/nrlPortableImport.test.tsx)

The native checks passed at 390 and 1280 pixels. The opening waited behind a real Web Lock, then reused its exact bytes after a quota refusal. Within the first world, a real turn restored from the checkpoint. A second appointment for the same team and seed refused that checkpoint and both saved careers kept their exact bytes, including the other legacy slot. Removing the ID from a real retry write failed at both sizes. [Browser runner](../../scripts/playNrlCareerSaveLock.mjs)

## Aussie Rules Manager

New 18-club careers write an ID with the opening state using the existing lock and prepared-write retry. Both the earlier full seasons and the separate ten-round replay still load through their original format. The codec refuses malformed new IDs. The simulation seed still drives the fixtures, selections and results. [League codec](../../src/lib/aussieRulesLeague.ts) · [Save hook](../../src/hooks/useAussieRulesLeague.ts)

All 58 focused tests passed. The admission test first failed at the missing ID. It then verified a held opening, a quota refusal, the exact retry, the nine settled results from the first round, a reload and a distinct same-seed appointment for the same club. [Mounted admission](../../src/test/aussieRulesLeagueSaveLock.test.tsx)

The native checks passed at 390 and 1280 pixels, with four distinct IDs, two played first rounds and byte-exact reloads for the active and earlier formats. The 390-pixel control stripped the ID from the actual retry and reached the intended assertion. Both sports used the built `index-BtUFDoh_.js`. App types, the build and all 15 site-output checks passed. [Browser runner](../../scripts/qa/playAussieRulesWorldIdentity.mjs)
