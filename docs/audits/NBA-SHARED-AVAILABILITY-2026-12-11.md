# NBA Shared Season game-day availability

December 11, 2026

NBA teams must have at least eight eligible players who can dress for a preseason or regular-season game and nine for a postseason game. The hardship provision establishes rules for replacements and does not create a general exception to the game-day minimum. The league has postponed games when a team could not dress enough players. [NBA By-Laws, sections 6.07 and 6.08](https://cms.nba.com/wp-content/uploads/sites/4/2024/06/NBA-Consitution-By-Laws-June-2024.pdf#page=79) · [NBA Rule 12](https://official.nba.com/rule-no-12-fouls-and-penalties/) · [NBA postponement notice](https://www.nba.com/news/nba-postpones-raptors-bulls-game)

## Reproduction

- Oklahoma City, seed 1956. With no trades, the ordinary advance settled two round 34 games with only five eligible players. Four other players had one simulated recovery round left and five had two.
- Philadelphia, seed 7070. With no trades, the first-round playoff game started with eight eligible players. Five others had one recovery round left and one had three.
- Atlanta, seed 16. Ordinary one-for-one trades left four active players by round three. The box score included a still-injured player for 48 minutes. Without the trades, that seed did not use an injured player at that checkpoint.

## Model

An affected fixture is played after enough existing roster players recover. The delay uses the remaining injury duration of the player needed to reach the game-day minimum. The teams in that fixture get the same recovery window, and fixtures keep their schedule IDs and original order. A delay consumes no new outcome draw and does not change already settled scores or active contracts. The fictional linked world records the shortage and the simulated recovery interval in both the contest ledger and detailed game report. It does not model the hardship contract process.

The regular-season check belongs after the scheduled injury update and before computing the game odds. Postseason player health only improves during a series, so the first game's check can settle a short roster before the series begins. Compact Front Office callers retain their existing simulation path. [Linked season engine](../../src/lib/nbaSharedSeason.ts) · [Front Office simulation](../../src/lib/nbaFrontOffice.ts)

## Verification

- Fifty-one focused tests passed. They cover the regular-season and playoff reproductions, separate minimum waits for two short clubs, healthy players' minutes, the save reader and the compact mode's existing seeded results. A mismatched report and result are rejected without replacing the save. [Eligibility tests](../../src/test/nbaSharedAvailability.test.ts) · [Save tests](../../src/lib/nbaSharedSeasonSave.test.ts)
- Ten full seeded campaigns preserved each original 1,230-match regular-season schedule and retained delays in the score ledger for clubs without saved box scores. The app TypeScript check passed after the receipt validation was updated.
- The built-route check passed at 320 pixels with Oklahoma City's round 34 fixture from an ordinary seeded save. Both roles opened the delayed and undelayed games and showed the same score and receipt after reload. Inspecting the report issued zero save writes. The same run passed the full season and playoff checks at 320 and 1366 pixels. [Browser result](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48894621922/job/150369775518)
