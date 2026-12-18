# Soccer simulation foundation audit

**Scope.** Phase 0 of the You DouKnowBall master specification, reviewed against `0800e9da0`. This audit covers the playable soccer modes, their saves and test coverage, and the migration path toward shared simulation infrastructure. The existing [production blueprint](../BLUEPRINT.md) governs sport order and rules research.

## Architecture and entry points

The Vite build starts a React 18 and TypeScript app in [main.tsx](../../src/main.tsx). React Router lazy-loads both modes from [App.tsx](../../src/App.tsx). Tailwind, shadcn/Radix and feature-specific components supply the UI. The [auth context](../../src/contexts/AuthContext.tsx) uses Supabase Auth. Both modes execute their simulation in the browser. The database participates in explicit Soccer Career backup and shared account/activity features. The [Supabase client](../../src/integrations/supabase/client.ts), [generated types](../../src/integrations/supabase/types.ts) and [migrations](../../supabase/migrations) describe the API and schema boundaries. Vitest and Testing Library cover unit and integration behavior, with Playwright and season harnesses under [scripts](../../scripts).

```mermaid
flowchart TD
  App["React app and lazy routes"] --> Career["/soccer-career"]
  App --> Manager["/club-manager"]
  App --> Auth["Supabase Auth"]
  Career --> CareerEngine["Career screen and player engine"]
  Manager --> ManagerEngine["Club Manager screen and hook"]
  CareerEngine --> CareerData["Bundled rosters, rules and player ledger"]
  ManagerEngine --> ManagerData["Bundled rosters, rules and club ledger"]
  CareerEngine --> CareerLocal["Career device slots and recovery"]
  ManagerEngine --> ManagerLocal["Manager device slots and checkpoints"]
  CareerLocal -->|Manual backup or restore| Account["Owner-scoped Soccer Career backups"]
  Auth --> Account
  CareerEngine -->|Eligible activity and completion| Activity["Shared activity and leaderboard data"]
  ManagerEngine -->|Eligible activity and completion| Activity
```

| Layer | Soccer Career | Club Manager |
| --- | --- | --- |
| Route and entry | [SoccerCareerEntry](../../src/pages/SoccerCareerEntry.tsx), [SoccerCareer](../../src/pages/SoccerCareer.tsx), [device slot registry](../../src/data/continueSaves.ts). | [ClubManagerEntry](../../src/pages/ClubManagerEntry.tsx), [ClubManager](../../src/pages/ClubManager.tsx), [useClubManager](../../src/hooks/useClubManager.ts). |
| Simulation | [Player engine](../../src/lib/soccerCareerEngine.ts) handles academy, senior seasons, offers and lifecycle. [League world](../../src/lib/soccerCareerLeagueWorld.ts) and [played competition](../../src/lib/soccerCareerPlayedLeague.ts) handle competition state. | [Club engine](../../src/lib/clubManager.ts) and hook handle tactics, match resolution, roster transactions, budgets, board goals, rivals and season settlement. [Match Centre](../../src/components/club-manager/MatchCentre.tsx) exposes live and quick play. |
| Persistence | Three device slots, legacy unversioned and v1 [payloads](../../src/lib/soccerCareerSave.ts), [prior-season recovery](../../src/lib/soccerCareerCheckpoint.ts), transfer import and optional [account backup](../../src/lib/soccerCareerAccount.ts). | Active and up to two other browser slots, v3 snapshot and [parked encoding](../../src/lib/clubManagerSlots.ts), [rollover checkpoint](../../src/lib/clubManagerCheckpoint.ts), [manual save points](../../src/lib/cmSavePointsStore.ts) and [portable import/export](../../src/lib/clubManagerPortable.ts). |
| Service dependencies | Direct Supabase table API for optional backup. Bundled data supplies playable clubs; the route needs no simulation RPC or scheduled world job. | Simulation, roster actions and saves are device-local. The route needs no simulation RPC, account save table or scheduled world job. |
| Shared site services | Completion and activity use [shared completion writers](../../src/lib/completions.ts) subject to mode eligibility. Account privacy export includes backup data. | Completion writers can record activity and season results. Those records have no authority over the club snapshot. |

## Player journey

1. Open `/soccer-career`, choose or resume a device slot, or open the save view at `?view=saves`. Create an athlete by selecting identity, nationality, position, era and starting level. The creator shows academy options from bundled data.
2. Play the academy year and choose a first senior contract. The resulting club, season, age and attributes live in the same `CareerState` with the athlete's finances, family, history, awards and relationships.
3. Manage preparation and career choices. Fast Season advances a modeled season and applies player development, competition results, career events and offers. Eligible Premier League careers can advance a played league through persisted rounds, appointments and match receipts. The played ledger stages a round and validates the checkpoint before recording the result. Its final standings and stats reconcile from that ledger.
4. Review season results, respond to contract, transfer or loan opportunities, then continue the career. Review history or reload from the same slot. Later jobs such as post-retirement manager, owner or pundit belong to the player career. Club Manager remains a separate playable route and save format.

Sources include the [creation and advancement handlers](../../src/pages/SoccerCareer.tsx#L803), [career state and engines](../../src/lib/soccerCareerEngine.ts#L978), [played finalization](../../src/lib/soccerCareerEngine.ts#L6174), [career save fence and recovery](../../src/pages/SoccerCareer.tsx#L969) and [career transfer handling](../../src/pages/SoccerCareer.tsx#L1210).

## Manager journey

1. Open `/club-manager`, resume a club or choose an era, league, team and manager identity. Depending on the start, the setup can use an existing club or create a custom club. A fresh start initializes roster, finances, fixtures and objectives.
2. Use the Squad, Tactics, Transfers and staff/club screens to set the lineup, arrange deals and manage preparation. Match Centre offers Quick Sim or live play, with team selection and half-time controls.
3. Settle the match and progress the world. The club hook advances the relevant calendar and shared competition results, applies the consequences, and posts the updated standings and club report. Selected modern rulesets preserve detailed fixtures and histories. Other modes and eras have different coverage.
4. At the season review, complete expiring contract decisions when prompted and continue to the next year. Rollover captures the previous club snapshot, then stores that recovery copy after writing and reading back the successor. The game supports a separate manual save-point history and portable files alongside the playable browser slots.

Sources include [setup and resume](../../src/pages/ClubManager.tsx#L410), [live/report/review screens](../../src/pages/ClubManager.tsx#L708), [match settlement](../../src/hooks/useClubManager.ts#L1064), [season rollover](../../src/hooks/useClubManager.ts#L1228) and [write/readback of recovery data](../../src/lib/clubManagerCheckpoint.ts#L84).

## Simulation and save sequence

```mermaid
sequenceDiagram
  participant User
  participant UI as Mode screen or hook
  participant Rules as Soccer engine
  participant Store as Device save and recovery
  User->>UI: Choose a match, season advance or rollover
  UI->>Rules: Pass current state and valid mode inputs
  Rules-->>UI: Return next state and match or season evidence
  UI->>UI: Render results, choices and history
  UI->>Store: Write snapshot behind the active slot fence
  Store-->>UI: Acknowledge, report failure or detect moved slot
  User->>UI: Reload or resume
  UI->>Store: Read snapshot
  UI->>Rules: Decode, validate and restore supported state
  Rules-->>UI: Resume with stored facts
```

Recovery keeps a copy of the earlier state at selected transitions. Account backup is an additional user action. Career plays recorded league rounds with versioned randomness, while parts of fast play and side events use unseeded randomness. Manager can generate and persist complete fixture receipts for supported leagues and rulesets. A single authoritative world clock and replayable command ledger across modes are future work.

## Data and persistence map

The first diagram shows how the simulation backup fits into the account schema. The second shows browser payloads, whose links are encoded in TypeScript and serialized state. Game activity has separate counting, scoring and privacy rules. [Account schema](../../supabase/migrations/20260309004627_c9aca0c6-898c-4a9e-99d4-7194d287b37b.sql)

```mermaid
erDiagram
  AUTH_USERS ||--o{ SOCCER_CAREER_ACCOUNT_SAVES : owns
  AUTH_USERS ||--o| PROFILES : has
  AUTH_USERS ||--o{ USER_GAME_SCORES : records
  AUTH_USERS ||--o{ USER_BEST_SCORES : holds
  AUTH_USERS {
    uuid id PK
  }
  SOCCER_CAREER_ACCOUNT_SAVES {
    uuid user_id PK,FK
    smallint slot PK
    uuid revision
    timestamptz saved_at
    text save_text
  }
```

```mermaid
flowchart LR
  CareerSlot["Career device slot"] --> CareerSnapshot["CareerState: athlete and current club"]
  CareerSnapshot --> CareerFacts["Career seasons, contracts, loans, history, played fixtures"]
  CareerSlot --> CareerRecovery["Previous season / pre-migration recovery"]
  ManagerSlot["Manager device slot"] --> ManagerSnapshot["Manager CareerState: club and world"]
  ManagerSnapshot --> ManagerFacts["Squad, deals, fixtures, standings, finances, history"]
  ManagerSlot --> ManagerRecovery["Rollover backup and manual save points"]
```

[The account backup migration](../../supabase/migrations/20261123071423_soccer_career_account_saves.sql) grants signed-in, non-anonymous owners access to their own slots, uses a composite primary key and enforces a 2,000,000-byte payload limit. The server rotates the revision and timestamp. The [browser client](../../src/lib/soccerCareerAccount.ts#L14) validates the payload shape and supplies the expected revision when replacing or deleting a backup. Auth deletion cascades to the user's backup rows. [Privacy export](../../supabase/functions/account-privacy/index.ts#L19) uses service-role read access. The row stores the snapshot as text. Athlete, club, season, event, and contract lifecycles are represented by the local payload.

## Reuse assessment

| Classification | Current capability | Decision for the next phase |
| --- | --- | --- |
| Shared as-is | App shell, account UI, core UI primitives, date/display helpers, [keyed RNG](../../src/lib/keyedRng.ts), [browser save fence](../../src/lib/saveFence.ts). | Reuse with current contracts. Treat the browser fence as best-effort device coordination. |
| Shared as-is within existing contracts | [Career money](../../src/lib/careerMoney.ts), [inbox](../../src/lib/careerInbox.ts), [identity](../../src/lib/careerIdentity.ts), [form](../../src/lib/careerForm.ts) and [retirement](../../src/lib/careerRetirement.ts) already expose some configurable cross-sport behavior. | Reuse only the interfaces and inputs exercised by the second sport. Keep its data and consequences in its binding. |
| Shared after abstraction | Slot discovery and persistence transport, version checks and receipts, progression, calendar commands, athlete and staff views, roster/transaction workflow, history, AI action envelopes. | Define the minimal shared inputs and outputs using real call sites. Let each mode own its codec and each sport own its rules and transitions. |
| Soccer-only | Positions, formations and tactics, calendars, cup and promotion rules, registration, transfer windows, match statistics and scoring, soccer drill engines, real and modeled roster inputs. | Keep current soccer behavior and data versioning at the adapter boundary. |
| Replace later | Unseeded portions of fast progression, browser-only command ownership and duplicated match/season integration in large route and engine files. | Use pinned deterministic streams for future rule editions and a versioned commit protocol for future authoritative worlds. |
| Retire only with migration | Historical key names, snapshots, portable formats, parked saves and existing pinned rule editions. | Keep old readers and exact restored bytes until fixture replays and recovery drills prove an explicit importer and rollback path. |

## Feature inventory and risks

| Capability | Status at audit | Evidence or gap |
| --- | --- | --- |
| Soccer career starts, club offers, season history and device saves | Implemented | Existing route and fixtures cover the core path. Fast and played modes have separate verification. |
| Soccer manager club selection, squad, match, transfer, standings and season history | Implemented | Existing journey and suite cover these operations. Season rollover and cold resume need an explicit baseline. |
| Cross-device backup | Partial | Soccer Career has explicit account copies with revision-aware replacement. Manager has device slots and portable export. |
| Multi-slot isolation | Partial | Device slots are per mode. The system has no shared world ID and no single world available from both soccer routes. |
| Sport-wide determinism and authoritative commands | Partial | Some rulesets and match ledgers are pinned. Older and fast branches can use unseeded randomness. Browser autosave and the slot fence cannot guarantee atomic server advancement or exactly-once writes. |
| Autonomous world and historical records | Partial | Both modes model opposition and history at their supported fidelity. Played Premier League records are deeper than some background campaigns, which derive projected results or ranks. |
| Scouting, development, contracts, finances, AI and narrative | Partial | Both routes contain elements of these systems. They use different local models and have no common validated domain-event or finance ledger. |
| Shared world registry, typed server actions, multi-sport snapshots and league authority | Designed | Existing named rules and cross-sport helpers offer integration points. The universal contract in the master spec is a proposal. |
| Cross-sport and life worlds, commissioner tools and multiplayer | Deferred | Independent mini-modes or career-life mechanics do not establish a connected world. |

Highest-risk work is save compatibility during abstraction. Protect stored rules and historical receipts, active and parked slots, and recovery copies. Test quota/interrupted saves and stale tabs. A backup revision is application-level compare-and-swap through the API client, so an authoritative command system needs its own ownership and transaction checks. Also track partial roster coverage and provenance, scoring/stat reconciliation across simulation branches, and growing save size and advance time. The [blueprint](../BLUEPRINT.md#build-order-and-release-criteria) records calibrated production release targets. This audit establishes coverage and gaps against the checked-out code.

Two existing seams help narrow the shared contract. The [US Career sport binding](../../src/lib/usCareerSport.ts#L265-L309) delegates sport-specific operations from a shared board, and the [GM calendar](../../src/lib/gmCalendar.ts#L417-L505) invokes a period action against sport-specific calendar rules. The [Season Centre descriptor](../../src/lib/season/core.ts#L120-L148) adapts presentation and can derive match views from aggregate season totals for legacy saves. A new shared world would produce its own contest receipts during advancement. Club Manager also has [module-scoped custom-world and league overrides](../../src/lib/clubManager.ts#L8020-L8084) that need isolation before one engine can safely advance multiple worlds together.

### Save-integrity fixes

- Soccer Career checks the active slot generation and expected bytes before advancing and accepts a season start only once for the current state. A stale click cannot run a season or publish activity, and a failed save with the same stored career can still be retried. The regression also signs a permanent transfer, reloads, and preserves the earlier season records when the new club plays its next year. [Career screen](../../src/pages/SoccerCareer.tsx) · [Save ownership tests](../../src/test/soccerCareerSaveFence.test.tsx) · [Transfer and recovery tests](../../src/test/soccerCareerSaveRecovery.test.tsx)
- Club Manager clears manual save points, the previous-season checkpoint and related metadata only after the browser confirms the career bytes were removed. A refused delete or new career attempt can return the user to their saved careers with the recovery data intact. [Manager hook](../../src/hooks/useClubManager.ts) · [Slot tests](../../src/test/clubManagerSlots.test.tsx)

## Additive migration plan

1. Preserve the existing routes, save keys, guest starts and production table contracts. Pin representative legacy and current save fixtures for both modes, including interrupted advancement, offseason and transfer state, malformed versions and separate slots. Validate the old behavior through the existing screen and engines.
2. Introduce a small internal mapping for world identity, mode, save version and ruleset. Initially map current saves in memory through their existing readers. Pin clock, progression semantics and RNG ownership with tests before adding writers or moving code.
3. Define an adapter seam around roster validation, contest resolution, standings, offseason transitions and transaction legality. Pass immutable state and validated actions to the provider and return typed outcomes. Bridge one existing soccer phase through the seam behind a flag and compare the same fixtures, ledgers and persisted snapshots. Keep UI, auth and storage handling outside sport rules.
4. If a new persistent world is needed, add new schema first. Use stable IDs, ownership and RLS, a versioned snapshot, and a world-scoped idempotent action key and expected revision. Commit validated game state and its domain events in one transaction. Keep the original snapshots readable. Import via copy, verify byte-level retention of source and semantic equality of decoded state, and keep the mapping idempotent. Disable new writers for rollback while leaving existing data readable. Any production migration needs an authorized backup and restore rehearsal before rollout.
5. Prove one non-soccer slice after the soccer gate. Choose one sports-specific action whose consequences can be traced across the athlete, club, standings and a resumed world. Keep existing sport routes and legacy formats available throughout the proof.

## First additional sport

The [blueprint](../BLUEPRINT.md#build-order-and-release-criteria) puts NFL after soccer. The merged [NFL My Career](../../src/pages/NflMyCareer.tsx) and [Front Office](../../src/pages/FrontOffice.tsx) routes already have separate career and GM saves. Front Office has roster limits, game-day elevations, injured reserve, playoffs and CPU transactions. Its [schedule generator](../../src/lib/frontOffice.ts#L639-L700) currently lays out 17 full weekly slates. The target rules require 17 games across 18 weeks with a bye for each team.

Start with the blueprint's injury-driven call-up decision within one named NFL ruleset. Pin an opening roster, world ID and seed. Let the manager make a legal elevation or depth move and the athlete compete for snaps. Run a complete regular season and postseason through the same result and appearance ledger. Verify both views reload, a stale or invalid action leaves the world intact, and the next advance after reload matches uninterrupted play. Reconcile weekly box scores, standings and athlete stats and show bounded AI personnel moves. Keep the current NFL saves under their existing keys. Dated offseason cap, rights and obligations can follow that operating season. [NFL blueprint](../BLUEPRINT.md#nfl-checklist)

The merged NBA Shared Season already offers a pattern for this work. Both NBA routes can open the same world through `?season=shared`. The linked mode plays a seeded 82-game season and playoffs, stores results and featured-team boxes, and uses an IndexedDB transaction to compare world ID and revision. The useful cross-sport proof is a two-route test against one versioned snapshot. Keep NBA rules, schedule and roster mechanics inside NBA. [Entry](../../src/components/nba-shared-season/NbaSharedSeasonEntry.tsx) · [Simulation](../../src/lib/nbaSharedSeason.ts) · [Save](../../src/lib/nbaSharedSeasonSave.ts) · [Browser regression](../../scripts/qa/playNbaSharedSeason.mjs)

## Verification record

Existing coverage to retain includes [fresh career start through first pro season](../../scripts/playSoccerCareerFreshProject.mjs), [career save validation](../../src/lib/soccerCareerSave.test.ts), [career recovery](../../src/test/soccerCareerSaveRecovery.test.tsx), [career save fence](../../src/test/soccerCareerSaveFence.test.tsx), [manager season and transfer browser flow](../../scripts/playClubManager.mjs), [manager slot browser flow](../../scripts/playClubManagerSlots.mjs), [manager custom promotion rollover](../../scripts/playManagerCustomPromotion.mjs), and the [database ownership and backup contract](../../supabase/tests/soccer_career_account_saves.test.sql).

The seeded browser baseline used built assets on loopback with non-local traffic blocked. The fresh player scenario created a West Ham academy career, signed a senior contract, advanced a pro season and reopened its exact saved bytes. A separate modern Aston Villa scenario used match preparation, completed all 38 rounds, then reloaded and compared the 20 saved standings rows with the finished table. The manager slot and leave-page checks covered independent careers, historical-era startup, two settled match reports, a signed player, and a retry after a failed storage write. The linked NBA reference completed its 82-game schedule and playoffs at 320 px and 1366 px, recovered from a failed write and preserved its separate legacy saves.

All five account-backup SQL checks passed against the unchanged migration in PostgreSQL 17.5 via PGlite. The disposable test database supplies Supabase-style roles, a minimal `auth.users` table, and `auth.uid()` and `auth.jwt()` from test claims. The engine enforced the migration's ownership, revision, byte-limit, grants and deletion-cascade behavior. A negative control without the revision trigger failed as expected. Supabase Auth issuance, PostgREST and production migration state require a separate integration check.

To repeat the core browser checks, use the repository's existing Playwright installation and run the production build before the harnesses. Career's fresh project script starts its own loopback server. Start the same build on loopback for the Manager scripts and point their `SWEEP_BASE` there. The offline preload records and blocks attempts to fetch flags and optional account/activity resources during the Manager walk. Game-state assertions exercise the bundled, device-local simulation.

```sh
npm run build
node --require ./scripts/lib/offlineTransport.cjs scripts/playSoccerCareerFreshProject.mjs
node scripts/lib/hostLikeServer.mjs dist 4173
```

With the server running, in a separate shell:

```sh
node --require ./scripts/lib/offlineTransport.cjs scripts/playClubManager.mjs
node --require ./scripts/lib/offlineTransport.cjs scripts/playClubManagerSlots.mjs
node --require ./scripts/lib/offlineTransport.cjs scripts/playClubManagerSaveLeave.mjs
```
