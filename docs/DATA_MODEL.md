# Simulation data and save ownership

Scope covers the soccer foundation and the existing linked basketball reference. Table metadata for profiles, roles, reports and Soccer Career account backups was checked read-only on December 11, 2026. No player saves or account contents were queried for this map.

```mermaid
erDiagram
  AUTH_USER ||--o{ SOCCER_CAREER_ACCOUNT_SAVE : owns
  BROWSER_SLOT ||--|| CAREER_SNAPSHOT : selects
  CAREER_SNAPSHOT ||--o{ SEASON_RESULT : contains
  SEASON_RESULT ||--o{ CONTEST_RECORD : records
  NBA_SHARED_SEASON ||--o{ NBA_SHARED_RESULT : contains
  NBA_SHARED_SEASON ||--o{ NBA_SHARED_ACTION : records
```

The account backup relation is a physical Postgres foreign key. The remaining relations describe records inside serialized saves. `question_reports`, `profiles` and `user_roles` are separate service tables with RLS enabled. Reports carry game type, context, status and fix references. The reports table does not own a game world.

| Store | Ownership, key and format | Read and write paths |
| --- | --- | --- |
| Soccer Career browser save | Browser-local continue slot. Version 1 serialization also reads pre-version saves. A snapshot contains the player, current stage, club, season history, pending decisions and optional dated competition records. | `soccerCareerSave.ts`, `soccerCareerSaveEntry.ts`, `soccerCareerCheckpoint.ts` and save replacement controls. |
| Club Manager browser save | Browser-local manager slot and active slot marker. Holds the club, squad and tactics, competition state, match and season records, finances, contracts and board history. Era rosters provide opening data. | `clubManagerSaveKeys.ts`, `ClubManagerEntry.tsx`, `ClubManager.tsx` and the mode engine. |
| Soccer Career account backups | `(user_id, slot)`, with a numbered slot, plain serialized payload with an explicit size limit, revision and save timestamp. The user record owns backups. The RLS policy limits authenticated access to the owner. | `soccerCareerAccount.ts` and the [account backup migration](../supabase/migrations/20261123071423_soccer_career_account_saves.sql). An explicit restore copies a backup into a browser slot; ordinary turns stay local. |
| NBA Shared Season | Up to three independent browser IndexedDB records with separate revisions. Each captures the league, athlete and club, schedule, scores, stats, permitted decisions and optional completed seasons. | `nbaSharedSeasonSave.ts` checks the expected revision in a read-write transaction. Rollover requires an exact archive of the prior edition and preserves older editions. Both roles share the selected record. World 1 keeps the original `active` key. World 2 and World 3 carry their slot and scoped ID. [Slot evidence](audits/NBA-SHARED-WORLDS-2026-12-12.md) |

On browsers with Web Locks, each Soccer Career slot runs its generation and raw-byte comparison and write under the same exclusive lock. The local save remains the authoritative state. The same lock governs an import, account or checkpoint restore, staged boot restore and fresh start after an error. [Two-tab evidence](audits/SOCCER-CAREER-SAVE-CONCURRENCY-2026-12-11.md)

A new Club Manager career has a stable world ID that follows jobs, seasons and slots. The existing world seed still controls simulation. Older careers retain their original optional fields. Club Manager serializes writes by physical key because its logical slots take turns at that key. A staged restore can carry the selected logical slot and refuse the write if it has moved. Its live match minute can survive closing a tab in a separate receipt keyed by slot, generation and saved content. NRL uses one lock per club slot and a separate lock for the standalone World Cup. Rebuild, Wonderkid Factory and Hall of Champions acquire the same lock as their staged recovery. [Recovery details](audits/CAREER-RECOVERY-CONCURRENCY-2026-12-11.md) · [NRL proof](audits/NRL-SAVE-CONCURRENCY-2026-12-11.md)

New NBA Shared Season editions also save a versioned `calendar` with their modeled regular-season start and end days. The store verifies the first write for a new edition and pins the exact metadata until rollover archives it with the results. A prior edition with no calendar retains its original format and advance controls. [Calendar contract](audits/NBA-SHARED-CALENDAR-2026-12-12.md)

A linked NBA date advance stores its target and edition with the first successfully committed batch. Both roles can read the later checkpoints and resume or cancel the same target. A competing command must still match the saved revision. Completing the target removes the active job before rollover archives the results. [Date advance recovery](audits/NBA-SHARED-DATE-ADVANCE-RECOVERY-2026-12-12.md)

NFL My Career attaches an optional versioned replay receipt to a committed season summary. It contains compact records for the athlete club's 17 regular-season fixtures. Both play modes settle the same receipt and save it with the existing career write. Older summaries can still open through the hub's read-only reconstruction. The receipt must agree with the athlete's saved season stats and the club's result before either view uses it. Career Log can open a saved receipt from an earlier year. [NFL replay evidence](audits/NFL-MY-CAREER-SAVED-REPLAY-2026-12-12.md)

New classic NFL, NBA, MLB and NHL athlete saves receive a world ID on admission. The completed career, season history and coaching transition retain the same identity. Earlier saves keep their existing shape. [Classic career identity](audits/US-CAREER-WORLD-IDENTITY-2026-12-12.md)

Accepted NFL and NBA My Career injury seasons save the number of injury absences on the season line. MLB and NHL save the occurrence of the season injury. Career Log reads these optional facts for the selected year. The NBA rest plan and the NHL tandem workload keep their existing separate fields. [NFL injury history](audits/NFL-CAREER-INJURY-HISTORY-2026-12-13.md) · [MLB injury history](audits/MLB-CAREER-INJURY-HISTORY-2026-12-13.md) · [NBA and NHL injury history](audits/NBA-NHL-CAREER-INJURY-HISTORY-2026-12-13.md)

New College Football Dynasty and College Basketball Dynasty saves store an optional world ID with the first accepted appointment. The prepared bytes keep the same ID across a refused write and retry. Earlier saved schools retain their existing shape. [College dynasty identity](audits/COLLEGE-DYNASTY-WORLD-IDENTITY-2026-12-12.md)

College Football editions with a modeled calendar carry its version and opening date. The selected week runs each admitted round in order inside one existing save action. The next round and all completed scores commit together. A held draft retries the same serialized result. The completed archive carries the edition's dates into later seasons. [College Football date advance](audits/CFB-DYNASTY-DATED-SCHEDULE-2026-12-13.md#play-through-a-booked-date)

College Basketball keeps the original school and its regular and postseason results under the accepted edition. A recorded older March bracket can be archived independently of a missing regular-season log. Its 37 saved results remain readable without a modeled calendar. New editions record optional postseason windows independently of the regular calendar. [College Basketball archive](audits/CBB-DYNASTY-DATED-SCHEDULE-2026-12-15.md) · [Postseason clock](audits/CBB-MODELED-POSTSEASON-CLOCK-2026-12-15.md)

NFL Front Office v1 stores a full regular-season archive. The v2 partial archive retains admitted regular-score slates in their original week positions and allows a verified playoff bracket to stand alone. Optional bracket damage does not remove independently verified regular scores. [NFL season archives](audits/NFL-FRONT-OFFICE-PARTIAL-SEASON-ARCHIVE-2026-12-15.md)

Protected browser save replacements require the claimed generation to read back before the replacement starts. A failed write only rolls the generation back while its own claim is still current. [Shared save proof](audits/SHARED-FENCE-AND-TYCOON-READBACK-2026-12-15.md)

New dated classic NBA worlds save `regularRngVersion` alongside their league state. The accepted world, season and round select the stable game stream and the season's minimum reserve IDs. Earlier worlds without the field stay on their original stream. [Saved classic NBA randomness](audits/NBA-CLASSIC-REGULAR-RNG-2026-12-15.md)

New dated classic NBA worlds also store a separate `postseasonRngVersion`. Each series uses the accepted world and season with the round and matchup. Earlier worlds with only the regular-season version still load with their original playoff behavior. [Saved NBA postseason stream](audits/NBA-CLASSIC-POSTSEASON-RNG-2026-12-15.md)

New dated classic NBA worlds store `draftRngVersion` independently of the other random streams. The world and upcoming draft year select the class. Each signed prospect keeps a stable roster ID. The terminal earned draft saves its final picks and payroll before the offseason opens. [Saved NBA draft](audits/NBA-CLASSIC-DRAFT-RNG-2026-12-15.md)

New MLB Front Office worlds save optional regular-season run totals beside the original winner records. Each draw can be checked against its booked clubs and winner, and a damaged score report leaves the older result format available. Earlier winner-only seasons still reopen with their saved information. [MLB round scores](audits/MLB-FRONT-OFFICE-SCORED-ROUNDS-2026-12-15.md)

Club Manager stores accepted renewals with the manager career's statistics. The versioned receipt uses the actual club and player, contract terms and reached calendar day. Contracts and the short agent Inbox path write that receipt in the same transaction as the budget and roster change. Club changes and new seasons retain the manager's earlier receipts. [Contract receipt](audits/CLUB-MANAGER-CONTRACT-WRITES-2026-12-12.md#accepted-renewal-history)

A new 2025 Club World Cup fixture can hold an optional schedule receipt with its numbered slot, local date and venue. NBA Shared Season can attach a versioned training event to its current ledger and carry it into a completed season. Both are accepted with the action that produced them. Earlier records remain readable without the added fields. [Cup schedule](audits/SOCCER-2025-CLUB-WORLD-CUP-SCHEDULE-2026-12-12.md) and [Training ledger](audits/NBA-SHARED-TRAINING-HISTORY-2026-12-12.md)

MLB, NBA, NFL and NHL Perfect Season keep the existing browser Daily keys and version 1 envelopes. Earlier records open without a receipt identifier. New attempts carry a local identifier so a peer's accepted result can be recognized even when two simulations produce the same scores. The exact accepted attempt controls completion credit and Best. NHL keeps its separate draft until the same tab confirms its terminal receipt and verifies that the draft still has the expected bytes. [MLB Daily](audits/PERFECT-SEASON-DAILY-RESULTS-MLB-2026-12-15.md) · [NBA and NFL Daily](audits/PERFECT-SEASON-DAILY-RESULTS-NBA-NFL-2026-12-15.md) · [NHL Daily](audits/PERFECT-SEASON-DAILY-RESULTS-NHL-2026-12-15.md)

New dated classic NBA worlds save `offseasonRngVersion` for the transition after the last accepted draft selection. Their world and upcoming year select both the summer stream and the IDs for newly signed minimum-contract reserves. The completed earlier edition stays available in season history. [NBA offseason](audits/NBA-CLASSIC-OFFSEASON-RNG-2026-12-15.md)

## Migration and backup approach

1. Capture a representative old save for each affected mode and preserve a byte copy. Fixtures use synthetic test saves or approved scrubbed payloads.
2. Choose an additive field or version. Open the old edition with its own rules. Treat missing new information as unknown until the world produces it.
3. Reopen, export and restore a new save. Test separate slots, blocked storage, stale revisions, interruption and retry. Compare the affected historical records and ensure no extra outcome posts on retry.
4. Use a local or isolated test database for any schema migration before requesting a production release. Rehearse backup and restore for affected tables when a material production migration is required. Preserve legacy readers until evidence supports retiring them.

## Missing shared entities

The snapshots model familiar concepts but lack one common world ID, athlete identity mapping across modes, a common versioned event ledger, and one cross-sport ownership model. A stats number backed only by an aggregate is separate from a recorded contest line. Converting an old aggregate into invented event rows would make historical records less trustworthy.

The first common read view projects a settled Soccer Career league result or NBA Shared Season score as `MatchCompletedV1`. It is created when a screen reads the save. Fixture identity is scoped to the source save and season. Older Soccer Career league saves have no shared world ID or dated fixture day. NBA supplies its world ID and a round number. A persisted event store will also need a unique event identity, actor, authoritative time and command checkpoint. [Read view](../src/lib/simulationMatchArchive.ts)

Soccer Career assigns a world ID when a new career accepts its initial academy state. The optional `playedMatchArchive` carries that ID and one versioned event per committed regular-season match for the player's club. NBA Shared Season stores optional `matchEvents` for new featured games and moves them into the existing edition archive at rollover. Older saves can open without these fields. The football event uses the available simulated day, and the basketball event carries the round. Each command identifies its starting edition and round. Both save boundaries commit the score and event together. A newly accepted event carries `source.rulesetVersion` from the competition registry. Earlier events remain readable with the field absent. [Soccer creation and identity](audits/SOCCER-CAREER-WORLD-IDENTITY-2026-12-12.md) · [Soccer event retry](audits/SOCCER-PLAYED-MATCH-EVENTS-2026-12-12.md) · [NBA transaction proof](audits/NBA-SHARED-MATCH-EVENTS-2026-12-12.md)

Classic NBA earned draft history stores the old season, recorded cursor range, pick number, selecting club and both prospect and signed roster IDs. It keeps previously recorded editions through rollover. A partially recovered draft lists only observed outcomes. [Earned draft archive](audits/NBA-EARNED-DRAFT-ARCHIVE-2026-12-15.md)

The prospective ordinary draft archive keeps the known round, selecting club, prospect ID and signed roster ID. A league-wide slot is available only for earned drafts. The ordinary archive is labeled partial and can coexist with complete earned editions. [Ordinary draft archive](audits/NBA-ORDINARY-DRAFT-HISTORY-2026-12-15.md)

Optional MLB October scorebooks retain both club run totals in played series order. The reader reconciles them with the bracket, the clinch and any accepted pitching decisions. Modeled games omit dates and venue. [October archive](audits/MLB-FRONT-OFFICE-OCTOBER-SCORES-2026-12-15.md)

An eligible College Basketball Dynasty can reserve the versioned March draw tape after round 10. The saved stage retains only completed outcomes. Its reader verifies the prefix and the remaining draw count before admitting another stage. The final stage records the award, title and finished season. [Dated postseason](audits/CBB-DATED-MARCH-ADVANCE-2026-12-15.md)

New linked NBA worlds save an optional versioned postseason record. Each entry holds the accepted stage and acting role. Only settled series and their scores are persisted. The saved calendar provides the stage windows without assigning each game a date. Earlier single-turn worlds and completed season archives retain their saved results and formats. [Staged playoff evidence](audits/NBA-SHARED-STAGED-POSTSEASON-2026-12-16.md)

A newly accepted linked NBA rollover can store the opening payroll, cap, prior assessed tax hold and room in its existing season event. The active view reads the latest roster and keeps the opening snapshot available after a signing. Earlier rollover events keep their existing payload. [Opening payroll](audits/NBA-SHARED-OPENING-PAYROLL-2026-12-16.md)

Soccer Career can attach a versioned deal ledger to an admitted world. Accepted extension, loan and transfer entries retain the effective season, clubs, term and wage. A transfer also keeps the accepted fee. A deal ID uses the stored world and sequence. The timeline reads this saved ledger after acknowledgement. [Career deal history](audits/SOCCER-CAREER-DEAL-HISTORY-2026-12-16.md)

The optional NHL Front Office regular-season goal book records the managed club's final counts against its accepted bookings and winner. Each overtime result must have a one-goal margin. Invalid goals leave independently accepted outcomes and calendar information available. Earlier careers keep their winner-only data. [Goal archive](audits/NHL-FRONT-OFFICE-REGULAR-GOALS-2026-12-15.md)

The optional NHL Front Office playoff scorebook records goal totals in each series' played order. The reader checks every scored winner and the clinch against the accepted aggregate and isolates any contradictory series. Individual playoff dates, venues and overtime status remain unknown. [Playoff goal archive](audits/NHL-FRONT-OFFICE-PLAYOFF-GOALS-2026-12-15.md)

NFL Front Office now projects its saved single-game playoff ties into shared completed matches. The reader uses the same tie IDs, original home and away scores, and logical rounds 18 through 21. The existing bracket and earlier save format remain the authority. [NFL playoff matches](audits/NFL-FRONT-OFFICE-PLAYOFF-MATCHES-2026-12-15.md)

Club Manager records an optional appointment fee on a newly hired staff member. The same save commits the new holder and the charge. Older staff and generated opening roles have no fee to display. Staying at the club carries the appointment through summer. [Club Manager appointment record](audits/CLUB-MANAGER-STAFF-APPOINTMENTS-2026-12-15.md)

New dated MLB Front Office franchises persist `regularRngVersion: 1`. The regular-round stream uses the saved world ID, season and round. Earlier calendar saves keep their ambient stream. The combined final stretch and October use the existing draw path. [MLB saved stream](audits/MLB-FRONT-OFFICE-REGULAR-RNG-2026-12-16.md)

New dated NHL Front Office saves use the optional regular-round stream marker with the accepted world ID, season and round. The original final stretch and playoffs retain their existing path. New MLB franchises can also carry a separate October marker. The final regular round keeps its existing draws before October opens its stored postseason stream. [NHL regular rounds](audits/NHL-FRONT-OFFICE-REGULAR-RNG-2026-12-15.md) · [MLB October stream](audits/MLB-FRONT-OFFICE-OCTOBER-RNG-2026-12-16.md)

New NHL saves can carry a separate postseason stream marker after the regular-round marker. The existing final regular-round work finishes before the playoffs use the saved world and season key. New MLB winter enrollments use deterministic class, signing and reserve identities. A single accepted checkpoint can contain the last pick, the winter roster and the transferred October archive. [NHL postseason](audits/NHL-FRONT-OFFICE-POSTSEASON-RNG-2026-12-15.md) · [MLB winter](audits/MLB-FRONT-OFFICE-WINTER-RNG-2026-12-16.md)

New dated NHL saves can also carry a winter stream version. The saved world and next season scope the draft class, each rookie and reserves. MLB records accepted managed and sampled rival signings under the saved draft year. Each entry retains its prospect, signed player, team and the round of the right consumed. Partial editions link these known signings to the accepted save without assigning a league-wide pick number. [NHL winter](audits/NHL-FRONT-OFFICE-WINTER-RNG-2026-12-15.md) · [MLB draft history](audits/MLB-FRONT-OFFICE-DRAFT-HISTORY-2026-12-16.md)

Eligible modern Club Manager saves carry a versioned first-season managed league archive. Each entry holds the round, managed club, modeled fixture date and accepted home and away scores under the saved world ID. The reader checks the admitted fixture and the available score history before projecting a completed-match event. Earlier league results retain their original record. [Club Manager match receipts](audits/CLUB-MANAGER-MANAGED-LEAGUE-RECEIPTS-2026-12-16.md)

The first eligible modeled Copa del Rey round of 16 keeps an optional `managedCupReceipt` in the same career. It holds the original fixture date, teams, scores, winner and penalty method under the world ID. Current bracket and result rows are reconciled against it when available. Rollover and a club appointment carry the accepted receipt, and earlier saves continue to read their results without the optional field. [Cup receipt format](audits/CLUB-MANAGER-COPA-R16-RESULT-RECEIPT-2026-12-16.md)
