# Recovery in classic front offices and dynasties

The browser audit reproduced one save race in classic NBA Front Office, College Football Dynasty and College Basketball Dynasty. Each run let a normal game action save its next round or week after recovery copied the old active bytes. Recovery then installed the other career. The accepted result was absent from the active key and all backups. The same sequence performed in order kept the accepted result exactly once.

Both college dynasties and classic NBA Front Office use their own save key's exclusive browser lock for active writes and recovery. The active writer compares the source it loaded before applying its prepared save. Destructive changes check the same source. A refused write keeps the prepared progress available to retry. [Shared lock names](../../src/lib/careerSaveLock.ts) · [NBA regressions](../../src/test/nbaFrontOfficeSaveLock.test.tsx) · [College regressions](../../src/components/college-dynasty/collegeDynastySaveLock.test.tsx)

The college source passed 111 focused tests, including late restore, a repeated action, exact refused writes and separate career keys. Against the previous source, a paired run matched all recorded content, saves and random draws across 104 football steps and 100 basketball steps. The two mismatches against the older checked-in fixture already occurred on the predecessor. The prior fixture was kept intact.

The built browser ran each active writer against recovery in two tabs. Georgia, North Carolina and Miami each became active. The accepted Alabama Week 1, Duke Round 2 and Boston Round 1 each appeared in exactly one backup with the original bytes. Duke also advanced while the Alabama lock was held. Deliberately removing the writer lock in football and basketball front office failed when the game wrote before recovery finished. The classic NBA static control also detected removal of both save holds.

The wider storage scanner still reports 12 direct-write and 62 refusal findings. The preceding checkpoint reported 13 and 63. The focused bundle passed 54 tests. The build, application type check and all 15 site-output checks passed. [Browser harness](../../scripts/qa/playLocalCareerSaveLock.mjs)

Separate mounted reproduction confirmed this race in classic NFL, MLB and NHL Front Office and in NFL My Career. The other three classic athlete careers use the same writer as the confirmed NFL case. Their lock and write work is tracked in the [master checklist](../PRODUCT_STATUS.md).
