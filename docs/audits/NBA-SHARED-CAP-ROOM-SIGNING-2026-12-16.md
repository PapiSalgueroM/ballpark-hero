# NBA Shared Season cap-room signing

Linked Front Office can use its open roster spot before the first game to sign an eligible free agent for multiple seasons. The salary comes from the saved market listing. The term uses the existing contract desk’s age bands. The ordinary NBA signer checks effective cap room after dead money and prior tax, and moves the player from the market to the roster on the accepted terms. The existing one-year minimum remains available. [Linked signing](../../src/lib/nbaSharedSigning.ts) · [Contract term model](../../src/lib/gmContracts.ts) · [Cap and roster engine](../../src/lib/nbaFrontOffice.ts)

The IndexedDB revision check saves the contract, roster and market together. The writer compares the entire prepared signing with the current accepted roster and market. The reader reconciles the receipt with the player’s salary, age and signed term in that edition, including a player who has since moved to another club. Both roles can read the accepted deal. The archive keeps its original terms while each later season carries the remaining years. [Save authority](../../src/lib/nbaSharedSeasonSave.ts) · [Linked Front Office](https://douknowball.com/nba-front-office?season=shared) · [Linked Player Career](https://douknowball.com/nba-my-career?season=shared)

## Verification

A normal staged Cleveland world at seed 48219 opened 2027 with 14 players, $119.9M in payroll and $57.1M of room under a $177M cap. The genuine market row for Marquis Jarreau carried a $27.3M ask. He was 27, which set the offer at three seasons. The accepted transaction raised payroll to $147.2M and left $29.8M of room. The real 2028 rollover aged him to 28 and kept the same salary with two seasons remaining. The 2027 archive retained his original three-year deal and its exact league results. [Mounted Cleveland case](../../src/lib/nbaSharedSeasonSave.test.ts)

The six focused suites passed 114 tests. The final Cleveland case also drove an accepted trade to Atlanta and reopened the original signing and all three years at his new club. It covered the actual signing action, a refused write with exact retry, the read-only Player Career view, stale or wrong-role commands, a player whose salary exceeded room after tax, and a damaged save whose roster understated the signed term. Both scoped app TypeScript and the native runner syntax check passed. [Save and mounted regressions](../../src/lib/nbaSharedSeasonSave.test.ts)

Direct execution against immutable `fc2b5ae2c` matched 17 complete saved worlds accepted through the one-year minimum command. The three subsequent archive worlds were byte-identical. Cleveland’s earlier one-year market was empty in the same eligible cap-room opening.

| Fixture | Exact next-season save SHA-256 |
| --- | --- |
| Minnesota, staged postseason | `bb53e03908a390aac151a2f32cfb720e8ed3512f1e694feca48ed44e951ce609` |
| Minnesota, earlier postseason | `f54dcaf7a11bafdef9467690a733520080fb0c0864d4f37fc65584c7e7d6854b` |
| Boston, earlier postseason | `427417ee223d98a568ee5ce1f893af1f6c4265259631e63d0d7684dae5c7ff49` |

The exact earlier `index-D4GbypvA.js` build ran the native control at 390 pixels. Through actual creation, regular play, staged playoffs and ordinary rollover, the Cleveland save reached the same $57.1M cap room and contained the real $27.3M market row. The older screen offered only its empty minimum market and had no three-year action. Both local worlds kept their exact bytes. The probe exited 1 at the named missing-offer assertion. The entry SHA-256 was `58d120083b9d569fecd383fbac2801840b90b90555e33b5bfe83157dd9f3f835`. [Native predecessor control](../../scripts/qa/playNbaSharedCapRoomSigning.mjs)

The exact `index-BSoCHUj1.js` build passed offline Chromium at 390 and 1280 pixels. Cleveland signed Marquis Jarreau for $27.3M per season for three seasons. The first attempt met a native quota refusal, and retry committed the same prepared save once. Payroll reached $147.2M with $29.8M in room. Both roles reopened the exact three-year receipt. The next season retained the same annual salary, age 28 and two years remaining. Both archived role reads kept exact bytes, including the separate world. The entry SHA-256 was `1dc1017fb2c89f9d02c8124c88b0ff57f62a989960087695729a9e5e79655ed8`.

The 390-pixel fault shortened the actual stored roster term from three years to one while leaving the accepted signing receipt intact. Reload refused the damaged slot and issued zero writes. Both raw worlds stayed exact. The runner exited 1 at the named term assertion. [Native signing checks](../../scripts/qa/playNbaSharedCapRoomSigning.mjs)
