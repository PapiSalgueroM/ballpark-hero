# Club Manager managed league match receipts

## Scope

The first eligible managed season is a normal Club Manager world on the verified 2026–27 Premier League fixture order and the world’s modeled Premier calendar. The schedule supplies the opponent and home side. The date comes from that world’s calendar, which places Everton’s opening home match against Crystal Palace on August 22. The calendar picker can advance through August 24 while keeping the fixture dated August 22. The played score comes from the engine’s managed result and league pair ledger.

The game’s date is a modeled slot. The two-source fixture receipt records the published opponents and venues. Earlier generated schedules or Club Manager saves without a world identity continue reading their original scores. Existing past rows do not receive new receipts when they are reopened.

- [Published fixture evidence](../../scripts/data/clubManagerPremierFixtures2026.receipt.json)
- [Existing calendar advancement audit](CLUB-MANAGER-SELECTED-DATE-2026-12-12.md)
- [Existing world identity audit](CLUB-MANAGER-WORLD-IDENTITY-2026-12-12.md)

## Implementation

Quick Sim, the Live final whistle, and calendar advancement settle the managed result through the existing match engine. The optional versioned archive carries no more than 38 compact rows. Each row keeps the managed club, modeled date, completed round, and home and away goals. The Club Manager adapter validates it against the saved fixture edition and the shared match and competition rules. During the active managed season the fixture must agree with both the managed result and pair ledger. A version, identity, fixture, date, or score conflict withholds the receipt and leaves the original score available. The completed year stays readable after rollover and follows the world during a change of club.

For a command that reaches one of these league results, the existing ownership and save mechanism must confirm the candidate before the full report or activity is published. The Retry saving action retains the prepared candidate and consumes no match-engine draws. A later fixture refusal retains all accepted receipts. A tab that loses ownership keeps the accepted bytes already on disk. Live continues to show the score as it is played. Its Full report button waits for the checked save.

## Verification

The focused source pass recorded 34 passing cases across the receipt, selected date, browser save lock, world identity, penalty calls, and save-size suites. The dedicated cases exercise normal Everton Quick Sim, the Live final whistle, and selected-date play. They also cover a stale queued write, both quota refusal and a browser that reports success without writing, exact retry, score parity with the older route, rollover, and optional-history corruption. Existing accepted penalty calls, quiet-day advancement, stale writes, and pagehide regressions went through their regular suites.

Final native qualification uses `scripts/qa/playClubManagerManagedLeagueReceipt.mjs` against a hash-pinned built entry. The 320 px Quick Sim negative used predecessor `index-BWUfGeMa.js`, SHA-256 `cc1601f597f2cbe57c421ee1fec6e177fc1a1653bf3b8dbda2312cddd1cab81d`. Normal Everton setup reached Crystal Palace and a forced quota refusal kept the original bytes exact. The predecessor still showed Full Time. The runner stopped at `CM_REFUSED_REPORT_PUBLISHED`.

The first candidate `index-C7-4zKRY.js`, SHA-256 `541aaddcd331f7e51a4c774480cb53f201c8af016dc0faecd59ed4ee8924d97f`, passed Quick Sim and selected-date refusal, exact retry, report, and rehydration at 320, 390 and 1280 px. Live at 320 px withheld the report and retained the old bytes, but its fixed pitch intercepted the outer Retry saving button. The correction moves the existing alert into the live dialog, focuses Retry saving after a refused final whistle, and presents the same notice on the interval or paused match card when the dialog is closed. The app type check and standard Vite build passed for `index-DFOxjawy.js`, SHA-256 `5ccce343de445e2ac2966c0e43c20d6d50b3a3d39953686c7106caca638f0d1e`. Chromium passed Quick Sim, Live and selected-date play at 320, 390 and 1280 px. After each forced quota refusal the source bytes stayed exact and the full report waited. One Retry saving control was visible and focused inside the live dialog and responded to an ordinary pointer click. All paths saved the same prepared bytes, showed the corresponding score on the report and reopened the same receipt in Calendar. Live and selected-date play also passed at 320 px when storage reported success without writing. In selected-date play, August 24 stayed the reached day and the match retained its August 22 date.

The focused follow-up passed 9/9 after adding the second refusal witness. The prior receipt stayed exact until the 29 August match was accepted and could still be read alongside it.
