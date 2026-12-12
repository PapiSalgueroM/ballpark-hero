# Simulation rules in active modes

The [product checklist](PRODUCT_STATUS.md) distinguishes current rules, proposals and incomplete coverage. [The deep simulation blueprint](BLUEPRINT.md) holds the longer design targets.

## Soccer

| Ruleset or mode | Inputs and outputs | Evidence and limits |
| --- | --- | --- |
| Soccer Career played Premier League | A dated season, table field, club-strength estimates, lineup and availability, stable match seeds and recorded player actions produce the result and team sheet. The current model generates goals in six 15-minute intervals. Goal events derive half-time score and player credit. | [Match clock audit](audits/SOCCER-CAREER-MATCH-CLOCK-2026-12-09.md) and [club-strength audit](audits/SOCCER-CAREER-PREMIER-STRENGTH-2026-12-09.md). Earlier scoring and squad editions retain their historical meanings. |
| Soccer Career Championship | New eligible 2026/27 saves play 46 rounds using the published pairings. Checked prior places and division-specific estimates shape the simulated scores. The saved results produce two direct promotions and six play-off places. Each controlling choice and result carries into the match book, playoff totals and next league field. | [Played Championship audit](audits/SOCCER-CAREER-PLAYED-CHAMPIONSHIP-2026-12-11.md). Dates, availability and ratings are simulated. The published disciplinary tiebreak is simplified. |
| Soccer Career continental club competitions | Format and qualification depend on club, competition and edition. Actual simulated team goals bound the player share. Performance and sustained scoring change the goal share, with qualifying, stage results and access read from the competition. | `simulateUCL` in `soccerCareerEngine.ts` and the paired [tournament tests](../src/lib/soccerCareerTournamentGoals.test.ts). Separate from UEFA-style domestic league and Club Manager rules. |
| Soccer Career national tournaments | Dated editions supply field and knockout formats. The player can qualify, miss selection, start or play from the bench. Settled match appearances determine caps and individual tournament stats. | [Format data](../src/lib/intlFormatHistory.ts). The compact calendar simplifies continental years. In the player career, World Cup semi-final losers play for third on a separate random stream. |
| Club Manager | Legal roster, selected or simulated lineup, tactics, player ability and match context produce the competition result. The league and cup workstreams consume their own settled results. Supported national tournaments offer the semi-final losers a placement fixture. New historical club careers simulate the five verified fixtures in the 2024 Intercontinental Cup. | [December calibration](audits/SOCCER-REALISM-2026-12-09.md) · [National placement](audits/SOCCER-INTERNATIONAL-PLACEMENT-2026-12-11.md) · [Intercontinental Cup](audits/CLUB-MANAGER-2024-INTERCONTINENTAL-2026-12-11.md) |

Club Manager models the 2027 Oceania qualification from the published eight-club circuit and seven finals. It awards the place to the highest eligible finisher and releases the saved standings and scorebook once the career reaches the final's date. The model uses a separate random stream for these offscreen matches. [Oceania qualification](audits/CLUB-MANAGER-OFC-2027-2026-12-12.md)

The same Club Manager edition awards the African place to its simulated 2026/27 CAF Champions League winner. It settles four groups before drawing the quarter-finals, tracks both knockout legs and applies the competition's aggregate, away goals and penalty order. The saved scores can use published date windows where match days are pending. [African qualification](audits/CLUB-MANAGER-CAF-2027-2026-12-12.md)

Club Manager plays the first two 2027 Intercontinental ties from its simulated continental winners. The first uses the African champion's home advantage against Oceania. The Asian champion then hosts the survivor. September 18 and October 9 are modeled Saturdays outside the published men's international window. The club simulates both ties without changing the domestic match calendar. [2027 Intercontinental format and evidence](audits/CLUB-MANAGER-INTERCONTINENTAL-2027-STAGE-A-2026-12-12.md)

Soccer Career calculates played league minutes from committed entries and exits in each match. Play-off minutes belong to their own competition stage. The shared definition also counts distinct completed basketball games within a round. [Participation rules](audits/SHARED-PARTICIPATION-STATS-2026-12-12.md)

## North American and college reference modes

The [NBA Shared Season audit](audits/nba-shared-season-2026-12-04.md) records the linked fictional 82-game season. Coach choices and athlete development affect one rotation and game ledger. The compact athlete careers instead model one player's season around a team outcome. Their champion display uses a reproducible eligible-club draw when the player's career result does not already determine the winner. That draw is a modeled winner, and the compact careers do not record a full offscreen bracket.

The regular-season calendar assigns each saved slate a simulated date window. Sim to date previews rounds and games for the user's club, uses the ordinary transactional batches and stops after the selected slate. Individual games and postseason rounds have no modeled dates in this slice. [Calendar evidence](audits/NBA-SHARED-CALENDAR-2026-12-12.md)

New linked NBA editions pin a trade deadline on the same calendar. The last tradable round is the slate containing that date. Playing and saving the slate closes trading. The date preview announces that consequence in advance. Older calendar editions keep their existing trade policy through rollover. [Trade deadline behavior](audits/NBA-SHARED-TRADE-DEADLINE-2026-12-12.md)

Before the NBA Shared Season computes a fixture's odds, both clubs have eight eligible players in regular-season play or nine in the postseason. If necessary, the fixture receives the shortest shared recovery window that clears the minimum. Its original position and fixture ID keep the score, minutes and delay together. [Availability evidence](audits/NBA-SHARED-AVAILABILITY-2026-12-11.md)

Front office can make one first-round pick before the next season. The league and staff handle the other selections. The linked opening market accepts one current minimum ask when the club has one space and the first game has yet to play. The offer lasts one modeled season. [Draft rules](audits/NBA-SHARED-DRAFT-2026-12-12.md) · [Opening signing rules](audits/NBA-SHARED-MINIMUM-SIGNING-2026-12-12.md)

The [sport adapter inventory](SPORT_ADAPTERS.md) identifies the current NFL down/drive and season code, baseball inning and roster code, hockey shift and roster code, and college recruiting and postseason code. Verify each competition's dates, schedule, league rules and position units in that sport before treating its public output as a historical claim.
