# Simulation architecture and reuse audit

This inventory describes the December 9, 2026 baseline at `0800e9da0`. The [master checklist](PRODUCT_STATUS.md) holds verification status and gaps. The [design blueprint](BLUEPRINT.md) holds the target for each sport.

## System and entry points

```mermaid
flowchart LR
  Browser["React and TypeScript routes"] --> Career["Soccer Career athlete"]
  Browser --> Manager["Club Manager"]
  Browser --> SharedNBA["NBA Shared Season athlete and coach"]
  Browser --> Account["Auth, reports, account backups"]
  Career --> Local["Versioned browser save slots"]
  Manager --> Local
  SharedNBA --> DB["Revisioned IndexedDB season"]
  Account --> Supabase["Supabase Auth and Postgres"]
  Browser --> Functions["Supabase edge functions for connected features"]
```

Vite builds the React app. Tailwind and shadcn components provide the UI. `src/App.tsx` registers the lazy routes, and `src/data/gameRegistry.ts` supplies the catalog. Supabase Auth and the frontend `AuthProvider` handle accounts. The app imports its configured project client for database operations. The simulator can play local saves without an account. New Soccer Career and Club Manager worlds use the same identity generator at their own save acceptance boundaries. [Club Manager identity](audits/CLUB-MANAGER-WORLD-IDENTITY-2026-12-12.md)

| Entry | Existing flow | Simulation and persistence boundary |
| --- | --- | --- |
| `/soccer-career` | `SoccerCareerEntry` resolves a continue slot. New careers roll or edit a player, show an academy, advance through youth, sign senior terms and choose Fast Season or an available played route. The next stage returns reports, national tournaments, awards and transfer decisions before another season. | `soccerCareerEngine.ts` runs career outcomes. The played league files track fixtures, team sheets, scores and availability. `soccerCareerSave.ts` and `soccerCareerSaveEntry.ts` load the selected local save. Account backups are separate explicit copies. |
| `/club-manager` | `ClubManagerEntry` resolves the active manager. A new manager picks an era, club and optional manager details, sets a lineup and tactics, advances the fixture, reviews the result and manages the roster, board and offseason. | `clubManager.ts` owns authoritative results and transactions for this mode. `clubManagerSaveKeys.ts` and the managers screen protect separate career slots. Reference rosters and eras are bundled in `src/data`. |
| `/nba-my-career`, `/nba-front-office` | Both can enter the optional Shared Season. Athlete and coach use different controls to act on the same scheduled games. Classic games still enter their own saves. | `nbaSharedSeason.ts` supplies the linked world. `nbaSharedSeasonSave.ts` owns the transactional IndexedDB adapter. The coach and athlete read the same result ledger for the selected world. Three independent slots use the same local database. [World isolation](audits/NBA-SHARED-WORLDS-2026-12-12.md) |
| `/admin/reports` | The public footer accepts reports. The admin route reads and triages them separately from player progression. | `question_reports` is a service table. Report text and context are diagnostic input. Neither can advance a saved game. |

## Advancement and ownership

```mermaid
sequenceDiagram
  actor User
  participant Route
  participant Rules as Mode engine and sport rules
  participant Save as Save boundary
  User->>Route: Choose a legal action or advance
  Route->>Rules: Current state plus action
  Rules->>Rules: Calculate outcome and update history
  Rules-->>Route: Settled state or pending decision
  Route->>Save: Write state using the mode's save checks
  Save-->>Route: Accepted state or recovery feedback
  Route-->>User: Result, recap and next choice
```

This sequence is common to the existing routes. Their validation and transaction guarantees differ, as detailed in the [data model](DATA_MODEL.md). The soccer modes share some presentation and statistics utilities but own their competitions separately. The NBA Shared Season currently demonstrates a single league result across two perspectives.

Classic NBA, MLB and NHL Front Office and College Basketball Dynasty can prepare several ordinary rounds as one browser save. Each sport owns its schedule, match engine and decision stops. The board waits for verified save bytes before showing the accepted batch, and a retry uses the already prepared result. [Classic NBA](audits/NBA-CLASSIC-DATE-ADVANCE-2026-12-15.md) · [MLB](audits/MLB-FRONT-OFFICE-DATE-ADVANCE-2026-12-15.md) · [NHL](audits/NHL-FRONT-OFFICE-DATE-ADVANCE-2026-12-15.md) · [College Basketball](audits/CBB-DYNASTY-DATED-SCHEDULE-2026-12-15.md)

### First shared archive reader

The Soccer Career played league fixture list and both NBA Shared Season seats display saved scores through `MatchCompletedV1`. The original engines own settlement and the details behind each report. Their adapters supply edition, fixture ID, stage, round, teams and score. The NBA adapter carries its saved world ID. The Soccer adapter carries the simulated fixture day when its calendar provides one. The archive's rule table allows draws in the Premier League and Championship, and requires a linked world and a deciding score in the NBA. Shared validation also refuses duplicate fixture IDs and incomplete scores. [Reader](../src/lib/simulationMatchArchive.ts) · [Verification](../src/test/simulationMatchArchive.test.ts)

MLB and NHL Front Office use the companion `MatchOutcomeV1` read shape for settled regular games. It validates fixture participants, dates and winners. The earliest rounds carry the winner and the NHL overtime flag when recorded. Newer rounds attach actual runs or goals from their accepted simulation. When a score is absent or invalid, the reader can still show the supported outcome. [Earlier read shape](audits/FRONT-OFFICE-ROUND-OUTCOMES-2026-12-12.md#shared-winner-only-reports) · [MLB runs](audits/MLB-FRONT-OFFICE-SCORED-ROUNDS-2026-12-15.md) · [NHL goals](audits/NHL-FRONT-OFFICE-REGULAR-GOALS-2026-12-15.md)

NFL Front Office projects its accepted regular-season scoreboard through the scored match contract. The adapter works from the saved week, opponents and points, and uses a compatible world ID when present. The separate modeled window describes the whole week. The compact postseason bracket keeps its own validator. [NFL scored weeks](audits/NFL-FRONT-OFFICE-SCORED-WEEK-REPORTS-2026-12-15.md)

MLB, NHL and classic NBA Front Office also store the accepted club injury diagnosis with the saved round. The optional versioned record carries the player ID, display name and initial absence after staff adjustment. Its reader validates the sport's duration and keeps valid game results when the diagnosis is invalid. [Injury history](audits/FRONT-OFFICE-ROUND-INJURIES-2026-12-15.md)

The first write integration saves the player's club's settled regular-season match as `MatchCompletedEventV1` in the same Soccer Career snapshot. The submission records its starting edition and round before invoking the engine. Its ID stays stable through a save retry. The save keeps a world identity and uses the adapter's simulated day when supplied. Both adapters add their registry's rules version to a newly accepted match event and preserve the exact existing event history. NBA Shared Season now stores the same event shape for the selected club and records which role submitted the command. Its revision check runs before advancing. Rollover retains the prior season's events. [Soccer event and retry evidence](audits/SOCCER-PLAYED-MATCH-EVENTS-2026-12-12.md) · [NBA event and retry evidence](audits/NBA-SHARED-MATCH-EVENTS-2026-12-12.md)

Club Manager uses the same completed-match event for its managed 2026/27 Premier League fixtures. Quick Sim, Live and calendar advance commit the compact receipt with the same controlling save. The results viewer and Calendar read that receipt after confirmation. [Club Manager match receipts](audits/CLUB-MANAGER-MANAGED-LEAGUE-RECEIPTS-2026-12-16.md)

The modeled 2026/27 Copa del Rey round of 16 also uses that acknowledgement before the full-time report. Competition rules admit a tied score with a named penalty winner for that edition. The match event keeps the date booked for the fixture, including when calendar advance reaches a later date. [Copa del Rey receipt](audits/CLUB-MANAGER-COPA-R16-RESULT-RECEIPT-2026-12-16.md)

Soccer Career and both NBA Shared Season roles use a read-only athlete profile for name, age, position and overall rating. The source save owns those values. The adapter includes actor and world identifiers when they exist, and earlier Soccer Career saves display without either field. [Athlete profile evidence](audits/SHARED-ATHLETE-READ-PROFILE-2026-12-12.md)

The four classic US athlete routes use the same read boundary in My Player. Classic creator catalogs supply the label for an admitted sport and position style. The selected season and the existing local career remain the owners of saved outcomes. [Classic profile evidence](audits/CLASSIC-CAREER-ATHLETE-PROFILES-2026-12-13.md)

The same routes use the saved table for the next opponent's regular-season record. Soccer supplies wins, draws and losses. NBA supplies wins and losses. Both project their existing competition and season and include a saved world reference where available. NFL Front Office now reads the same profile contract from its saved weekly schedule or playoff bracket and preserves the pregame view during Watch. [Team profile](../src/lib/simulationTeamProfile.ts) · [Soccer and NBA tests](../src/test/simulationTeamProfiles.test.tsx) · [NFL opponent evidence](audits/NFL-FRONT-OFFICE-OPPONENTS-2026-12-12.md)

The shared minutes statistic uses one observation per saved fixture. Soccer Career derives each value from the recorded entry and exit times, preserves the league total through promotion play-offs and projects it again when an archive opens. Both linked NBA roles sum minutes from distinct regular-season game boxes, including two appearances in the same round. Earlier appearances without a saved minute value keep the season total unrecorded. Club Manager and the classic pro front offices also share a read view of staff role, incumbent and available tenure. [Participation contract](audits/SHARED-PARTICIPATION-STATS-2026-12-12.md) · [Staff evidence](audits/SIMULATION-STAFF-PROFILES-2026-12-12.md)

The linked NBA advance command pins its date target with the first accepted batch. An IndexedDB revision check admits each later batch and the original target can reopen from either role. The UI resumes on explicit input and finishes at the requested round. [Checkpoint evidence](audits/NBA-SHARED-DATE-ADVANCE-RECOVERY-2026-12-12.md)

A new linked NBA world accepts the playoffs in five dated stages. The same IndexedDB transaction checks the next stage against accepted results and admits its series, role and featured-club events together. Either role can reopen the next stage from the saved revision. Older worlds still accept their original single playoff action. [Staged playoff evidence](audits/NBA-SHARED-STAGED-POSTSEASON-2026-12-16.md)

## Reuse decisions

| Classification | Existing component | Boundary to preserve |
| --- | --- | --- |
| Shared as-is | `careerEngine.ts` calculations and seeded random helpers, basic game navigation, save backup helpers and season review presentation | Reuse each seam where the parameters and behavior already match. Keep sport-specific score, units and thresholds at the caller. |
| Shared after abstraction | Calendar advancement, career history, dated rules, snapshots and command acceptance | Existing local slots, career adapters and linked NBA turn commits have different lifecycles. Formalize these contracts from two actual modes before onboarding another. |
| Soccer-only | Academy and transfer windows, formations, league and cup formats, scoring and international selection | Keep them in soccer modules. Football, baseball and hockey have distinct roster, transaction and contest rules. |
| Replace later | Single-athlete fast seasons with independent team outcomes, where a linked world is required | Keep fast seasons usable. Introduce a dated, opted-in linked world and verify complete seasons before routing existing players toward it. |
| Retire only with migration | Active legacy slot keys, previously generated seasons, pending choices and frozen historical editions | Every live reader and pre-existing format stays readable until an explicit, tested migration preserves its recovery path. |

## Highest risk and next foundation slice

- Existing browser saves can outlive rules and deployment versions. A safe change has a legacy fixture and a dated rule, and retains original save bytes or a recoverable backup when conversion is needed.
- Replay can change when a new call consumes an existing random stream. Shared calendar or event work needs a paired fixed-seed control over the old and new paths.
- Pending decisions can be applied twice through multiple tabs or retries. Audit each active save authority before calling a UI action idempotent.
- Late match, historical and offscreen results have different levels of detail. Season summaries and narratives must use the record that was actually produced.
- Keep the linked NBA season as the reference for the first additional sport. Finish the soccer audit and formalize world identity, a ruleset reference and an event checkpoint from existing callers before implementing a general event store. Keep the two current soccer entry routes and existing save layouts in the first integration.
