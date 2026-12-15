# Classic NBA Front Office postseason random stream

New dated franchises save postseason stream version 1 alongside their regular-round policy. The playoffs use the accepted world ID and season to choose a stream separate from Round 20. The existing engine still runs the play-in and postseason, then closes the season with the agreed roster, cap, tax, awards and owner grade. The bracket, champion and final regular round reach the recap only after the same save is read back successfully.

The postseason policy is independent of the regular-round marker. Existing regular-only franchises keep their original postseason stream, including after rollover. A save with an unsupported postseason policy or a missing world ID enters recovery with its bytes held. Draft, summer and answers at the media desk keep their existing inputs.

All 218 focused tests passed across 23 files. The mounted checks played a normal Boston season through Round 19 and forked its exact accepted save. Both branches reached the same 21-series bracket, champion, cap, roster, staff, awards, tax and regular round history with different ambient draws. A silent refusal kept the previous save and a single retry accepted the same prepared bytes. Two separate drafts then reopened the same archived bracket and all 20 earlier regular receipts. A separate regular-only fixture produced different champions under different ambient draws and retained identical regular round receipts. The earlier recap reopened with its exact bytes held. [Mounted checks](../../src/components/nba-front-office/NbaPostseasonRng.test.tsx)

## Exact browser verification

The verified build served `index-B-mkCiJa.js` with SHA-256 `57fdc6a3e1da3ff789518c27979fccb87e148c08f3cdbdf2a926a410b9d9ed7b`. Both widths played a normal Boston season and opened its exact Round 20 save in another document. Despite opposite ambient draws, the two documents saved the same champion, bracket, tax, cap and 20 regular round receipts. Toronto won the simulated title in both runs. A silent refusal kept the previous bytes and hid the uncommitted recap. Retry saved the prepared bytes once. Reopening and completing separate drafts left the same 21 playoff series and regular receipts in the archive.

| Width | Accepted recap SHA-256 |
| --- | --- |
| 390 pixels | `dc3f637ad5778ab17482bf066ff50dffd7813b4a460a9eda48ece7c3c0121090` |
| 1280 pixels | `cc89cdf78da832ddb3162501e8b3cfe881f012affd4da5fbbc79d5ec5c11a2d0` |

Removing only the postseason version from the opening save failed the exact recap comparison. The previous exact build, `index-DmKvBCAg.js` with SHA-256 `7eae8a14b8a9d927717ce60bdecb5f61a61b28a21093f135daaffa0712620c4e`, accepted the earlier regular stream version and failed at the missing postseason version. The same candidate passes also repeated the pre-tipoff regular replay, exact retry and 2027 archive checks. [Native runner](../../scripts/qa/playNbaFrontOfficeRegularRng.mjs)
