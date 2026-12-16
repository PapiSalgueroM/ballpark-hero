# Simulation decisions and narrative

The games currently use programmatic decisions in sport-specific engines. The rules below describe what existing source commits. The master spec's common agent pipeline remains incomplete.

| Existing decision maker | Inputs and effect | Source evidence |
| --- | --- | --- |
| Soccer Career staff | Roster roles, injuries and recent use inform league XI, bench and reserves. The result ledger shows selections, appearances and relevant reasons. | [Played-league roster](../src/lib/soccerCareerPlayedLeagueRoster.ts), [rotation measurements](audits/SOCCER-CAREER-SQUAD-DEPTH-2026-12-09.md). |
| Soccer Career rival | Rival carries a separate season, persistent totals and possible club moves. The Ballon d'Or reads the rival's saved season. | [Rival season and reload checks](../src/test/soccerRivalBallonDor.test.ts). |
| Club Manager rivals | Competing clubs can buy and own players in the world ledger. In-game roster, competition and forward state use the resulting owned players. | [World roster](../src/lib/clubManagerWorldRoster.ts), [rival transfer tests](../src/lib/clubManagerAiRivalTransfers.test.ts). |
| Basketball opponents | The linked season runs both controlled and offscreen fixtures under a single schedule. Front Office owns roster trade evaluation and the linked mode commits its own validated state. | [Linked season source](../src/lib/nbaSharedSeason.ts), [linked season audit](audits/nba-shared-season-2026-12-04.md). |
| NBA draft rivals and staff | Rivals choose independently from roster need and scout grades. The user's staff handles its second-round selection. The shared write records each pick and checks that the rookie reaches the selecting club for opening day. | [Draft audit](audits/NBA-SHARED-DRAFT-2026-12-12.md). |
| MLB Front Office draft and reserves | The usual rival picks still use roster need and the current draft rights. New winter saves keep the class, signings and generated reserve IDs stable from the same accepted checkpoint. | [Winter evidence](audits/MLB-FRONT-OFFICE-WINTER-RNG-2026-12-16.md). |
| College football recruits | Recruiting and portal pools expose player attributes and school logic. Signing checks the current state and uses sport-specific eligibility. | [Dynasty engine](../src/lib/cfbDynasty.ts). |

State mutation belongs to the mode action or engine. A recap reads committed statistics or an explicitly saved world result. A user-facing rumor is distinct from a transaction in the squad ledger. Generated or user-submitted text cannot act as an instruction to mutate a save.

## Work left

- Give AI actions a shared typed proposal and result contract where two modes actually agree on identifiers and transaction ownership.
- Make rejection reasons and consumed resources inspectable where the engine already tracks them. Keep the private preference weights out of player-facing views.
- Join messages and histories to committed events with stable IDs, while preserving older notes without invented backfilled events.
- Validate autonomous decisions across multiple seasons, including roster coverage, legal finances, outcome distribution and consistency after save/reload.
