# NHL Perfect Season Daily draft reload protection

An ignored Daily reroll left the new draft in the open page and exposed Retry save. The last accepted draft remained in browser storage with the previous reroll count. The app's reload check did not know the newer draft was pending, so an automatic refresh could reopen the older wheel state.

The in-progress draft now registers with the app's existing reload check. The check and Retry save both use the existing draft recovery path. A newer accepted draft or final result takes precedence over the pending choices. A reroll still fetching its roster keeps the check waiting. The terminal result and its completion credit keep their own receipt. [NHL Perfect Season](../../src/pages/PerfectSeasonNhl.tsx)

The focused predecessor case failed because an ignored reroll showed Retry but registered no pending save. The revised case held the original bytes while storage refused, submitted the same prepared reroll twice, then reopened the accepted one-reroll-left draft. When a peer saved a valid pick before another retry, the app reopened the peer's exact draft without sending another write or recording a completion. [Mounted control](../../src/test/perfectSeasonArchiveDaily.test.tsx)
