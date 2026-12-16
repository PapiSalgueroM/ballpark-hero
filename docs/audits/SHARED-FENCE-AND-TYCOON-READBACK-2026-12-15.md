# Career save generations and Academy pack purchases

December 15, 2026.

A replacement that requires a save generation now runs only after the browser reads back the claimed generation. If another writer has already claimed the slot, the older attempt preserves that generation and the newer save. The shared writer verifies its generation again before undoing a failed ordinary save. A silently ignored ordinary generation write can still use its existing guarded save path. [Shared save fence](../../src/lib/saveFence.ts) · [Generation tests](../../src/test/saveFence.test.ts)

Stadium Tycoon's Academy now reads the ledger back before confirming a paid pack. A refused purchase leaves the saved balance and the pack draw intact. The existing storage notice lets the player try the same purchase again. [Rewards ledger](../../src/lib/tycoonRewards.ts) · [Ledger tests](../../src/test/tycoonLedgerRetention.test.ts)

## Reproducing the failures

The previous compiled entry `index-CRu2h46y.js` restored generation 4 over an accepted generation 6 in NRL Team Manager at both 390 and 1280 pixels. The actual Quick Sim still saw the newer season bytes and refused its own write, which isolated the loss to the generation. [Native NRL readback](../../scripts/qa/playNrlSaveReadback.mjs)

The same compiled entry handled a Club Pack click through Stadium Tycoon at 390 pixels. The real click attempted one ledger write. The browser silently ignored that write and kept the exact earlier ledger. The Academy omitted the storage refusal notice. [Native Academy readback](../../scripts/qa/playTycoonPaidPackReadback.mjs)

## Exact candidate verification

Chromium ran the local candidate `index-vzEhk8AF.js` at 390 and 1280 pixels. The served index and route snapshots matched the built files, and the entry SHA256 was `4ffb4481301470e97e4f5fe01c0f17aad2db037846e8866839ac880571f171cb`.

Each width passed six NRL storage paths, including ordinary turns and deletes, season checkpoint restore and deletion, and two forms of an overlapping save. In the shared generation regression, Quick Sim preserved generation 6 and the already accepted peer save at SHA256 `4aeb1c55d63b54a3744c89a78d010b6343d7ca9d11a0f6cd79303d17f0c54676`. The stale callback never wrote to the slot. A separate native two-tab run at each width queued a live round and stale manual restore behind the real browser lock and preserved the new round exactly. [NRL storage checks](../../scripts/qa/playNrlSaveReadback.mjs) · [Two-tab check](../../scripts/playNrlCareerSaveLock.mjs)

At each width, the Academy showed the refusal on a silently ignored Club Pack write. The earlier ledger and Academy bytes stayed exact, with no revealed prospect or delivery. Retrying prepared the identical draw, charged 71 gems once and delivered one prospect. The accepted pending ledger reopened byte for byte at SHA256 `f1be88e772783d46fbba3acfbbfca04fcc8740b1419b0d7b02b4b66dda8b2f94`. Welcoming the prospect cleared only the pending card. [Academy purchase checks](../../scripts/qa/playTycoonPaidPackReadback.mjs)

Stadium's separate Ticket Office refresh check passed at both widths. It retained the refused pricing choice and reopened Community pricing with $15 and Ticket Office level 1 after an exact retry. [Ticket Office regression](../../scripts/qa/playStadiumTicketRefresh.mjs)

The combined College Basketball Dynasty and storage source batch passed 207 focused tests. The shared fence simulator passed 15 tab checks and 26 source checks. Removing the generation write failed 11 tab checks, including stale Club Manager replays. [Shared fence simulator](../../scripts/simSaveFence.mjs)
