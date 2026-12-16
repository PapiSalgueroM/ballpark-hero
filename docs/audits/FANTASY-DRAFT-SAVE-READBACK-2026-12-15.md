# Fantasy Draft save acknowledgement

The earlier route accepted an ignored ordinary write in the roster and accepted an ignored final removal as a completed draft. The stored draft still contained the previous picks, so the on-screen result and awarded completion could precede storage.

The normal pick and final removal now require the expected bytes to read back. A refusal keeps that same prepared pick for retry and keeps the original saved turn available. An accepted terminal action records the verdict and completion before the app can refresh. A newer round's bytes leave the stale pick uncommitted.

All 24 formation and receipt cases passed on the exact L source. Both new controls reproduced the earlier failures. The regular retry reopened the same selected keeper, and the terminal case withheld credit until the original draft cleared. It then recorded one completion before the app's refresh check returned. Earlier tests still covered the Scout rival, both snake orders, changed rules, stale receipts, native locks and both complete starting lineups. [Mounted tests](../../src/test/fantasyDraftFormation.test.tsx)
