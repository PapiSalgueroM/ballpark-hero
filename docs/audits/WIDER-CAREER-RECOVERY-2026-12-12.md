# Recovery in Aussie Rules, fight careers and Idle Arena

Mounted predecessor tests reproduced the same overwrite in the six stores covered here. In each case, the game saved an accepted action while Keeper had already copied the active save. Keeper then installed the earlier career, and the accepted bytes were absent from the active key and every recovery copy. The chronological control kept each accepted result once.

| Game | Accepted action in the built browser | Evidence |
| --- | --- | --- |
| Aussie Rules Manager | The full-time result and all nine first-round scores | [Browser](../../scripts/qa/playLocalCareerSaveLock.mjs) · [Mounted tests](../../src/test/aussieRulesLeagueSaveLock.test.tsx) |
| Fight Gym | Oakford's first weekly bills, with cash at 0.570m | [Browser](../../scripts/qa/playLocalCareerSaveLock.mjs) · [Mounted tests](../../src/test/fightManagementSaveConcurrency.test.tsx) |
| Boxing Promoter | Oakford's first show, seven tickets and cash at 0.114m | [Browser](../../scripts/qa/playLocalCareerSaveLock.mjs) · [Mounted tests](../../src/test/fightManagementSaveConcurrency.test.tsx) |
| MMA Promoter | Oakford's paid month of recovery, with cash at $118,000 | [Browser](../../scripts/qa/playLocalCareerSaveLock.mjs) · [Mounted tests](../../src/test/fightManagementSaveConcurrency.test.tsx) |
| Fight Career | Mason Ward's first settled bout and exact history | [Browser](../../scripts/qa/playFightAndIdleRecovery.mjs) · [Mounted tests](../../src/test/fightCareerSaveConcurrency.test.tsx) |
| Idle Arena | Two Ball Boys and 17 points after the accepted signing | [Browser](../../scripts/qa/playFightAndIdleRecovery.mjs) · [Mounted tests](../../src/test/idleArenaSaveLock.test.tsx) |

The current writers and staged recovery use the same lock for each physical save. Boxing and MMA have separate keys and can recover independently. All six built cases kept one exact copy of the accepted result before the selected restore became active. The MMA, Fight Career and Idle bypass controls wrote while the lock was held and failed at the save isolation assertion.

Idle Arena had a second failure path. A stale tab could overwrite the restored arena from a lifecycle callback after Keeper completed. The browser let the stale tab tick, then exercised three lifecycle callbacks and a real navigation. The exact restored save stayed active. A control that masked the stale source wrote during close and failed the exact-byte assertion. The original elapsed-time calculation still pays time spent away.

Fight Career saves the accepted result before revealing the bout. The reveal can be skipped or reopened without running another bout. A destructive reset after retirement verifies the retired fighter's archive before clearing the active save. Aussie Rules supports a complete match and a quarter through the same lock. The older, separate ten-round save keeps its existing behavior.

The exact browser worked from generated game fixtures. The focused suites passed 93 Aussie tests, 98 Fight Career tests, 79 management and front office tests, and 22 Idle Arena tests. Application types, the build and all 15 site-output checks passed. Keeper held across 962 interruption points and its 22 writer checks passed. The wider scanner still reported 12 direct-write and 49 refusal findings, down from 12 and 51 at the previous checkpoint. [Shared writer](../../src/hooks/useLocalCareerSave.ts) · [Keeper proof](../../scripts/simSaveKeeper.mjs)

The homepage's Fight Promoter Continue link also lost keyboard focus when a storage event changed modes. The link now updates its destination and name in place. The mounted test first reproduced the failure on the preceding commit and then verified the same focused link and exact ledgers in both modes. [Home focus proof](../../src/test/fightPromoterHomeResume.test.tsx)
