# MLB Perfect Season Daily result saves

The earlier Daily route could put a final score in the personal Best and record a completion while the dated Daily record was still missing. A quota refusal reproduced the Best write. An ignored write reproduced the completion call. The two mounted controls ran against the predecessor page from 1a21dd8af and failed at those respective assertions. [Mounted tests](../../src/test/perfectSeasonArchiveDaily.test.tsx)

The MLB Daily now uses the same exact storage check and per-key browser lock as career saves. The result goes to the reveal, Best and completion recorder after the prepared bytes are read back. Retry uses the original result and date. New results carry an optional receipt ID so two tabs can independently finish identical seasons and still recognize the first accepted write. The later tab opens that first record without replacing it or recording another completion. Earlier version 1 records reopen without a receipt ID or a change to their bytes. [Page](../../src/pages/PerfectSeasonMlb.tsx) · [Save codec](../../src/lib/perfectSeason.ts)

## Verification

The isolated mounted file passed 13 cases. The six MLB cases include the mounted-date boundary, a stale tab, Classic timing, quota followed by ignored write and exact retry, an older version 1 result, and a peer whose accepted score matches the refused proposal. In the peer case, Retry made no write, reopened the accepted result, and recorded zero duplicate completions. [Mounted tests](../../src/test/perfectSeasonArchiveDaily.test.tsx)

Native Chromium passed at 390 and 1280 pixels on exact build index-ZUBvh4ux.js, SHA256 2e06192096871ab7803b9d1af2130f55886fd038225a86a2590f20b676745745. Each browser drafted all 11 players through the real archive adapter backed by fictional local responses. A silently ignored Daily write withheld the result and Best. The retry sent the exact same bytes, recorded one intercepted completion, and reopened the verified Daily after reload. The reload issued no new Daily write or completion. [Native runner](../../scripts/qa/playMlbPerfectSeasonDailyReceipt.mjs)
