# Master specification progress

The December 4, 2026 Word specification was reviewed in full against GitHub main at `0800e9da0`. This checklist tracks its acceptance gates alongside the [design blueprint](BLUEPRINT.md), [architecture audit](ARCHITECTURE.md), [data model](DATA_MODEL.md), [test plan](TEST_PLAN.md) and [release history](PROJECT-STATE.md). The separately requested `DoUKnowBall_Goal.md` was absent from the repository, worktrees, Downloads and other checked folders. Its contents still need to be reconciled when available.

## Priority 1. Admin intake

- [x] Read all 47 reports created between November 27, 2026 20:43 UTC and December 11, 2026 20:43 UTC from the admin inbox's source table, `question_reports`. The intake contained 39 new, 6 marked fixed, 1 marked not a bug and 1 investigating. Duplicate submissions are retained by reference.
- [ ] Close the investigation and implementation work below. Changes to the reports' live status require verified release evidence.

| Area | Report references | Issue and current disposition |
| --- | --- | --- |
| Soccer Career | `77d30811` | China-generated prices. Admin records link the published fix to #1119. |
| Soccer Bingo | `ff4f8dc4`, `1b94cbaf` | Trafford at Manchester City and Enzo Fernández red-card clue. Admin records link the published fixes to #1164. |
| Club Manager | `3cf15ba2` | Champions League format. Admin record links the published fix to #1124. |
| NFL | `b966d0d1` | Rico Dowdle. Admin record links the published fix to #1175. |
| Club Manager | `e463cb98` | Sandbox and awards. Admin record links the published fix to #1191. |
| Soccer quiz | `5d68b8e6` | Dembélé World Cup clue. Ousmane is recorded as a winner. The affected square and full player identity remain unspecified. |
| Club Manager | `4723f551` | Saved relegation. #1191 addresses adjacent integrity issues. Ten Hull tests now check full final-table reload and both survival and relegation. The original saved table remains unavailable. |
| Missing XI | `dc462a81` | Full family names work across opposing lineups and old saved sheets. Scoped recall tests pass. |
| Soccer Conquest | `dd00ea73` | Opening club can be changed before the first result. Mounted coverage includes the existing daily result guard. |
| Formula 1 | `468f9b06` | Solo Bingo uses the verified wins and championships archive. Mounted play and 400 dealt cards passed. The built route passed at 320, 390, 768 and 1366 pixels with a win, replay and a wrong-answer control. The 100-point cap is recorded in a local migration awaiting release. |
| Soccer Bingo | `79eaa641`, `a6544586` | Bingo uses current-season listed USD values. The source gives Gavi $32m and separates current from historical peaks. Help now identifies the edition and threshold. |
| Front Office | `2090e608`, `8b410e0f` | First submission lacks a reproduction. Jessie Bates III was still with Atlanta on the pinned Week 4 roster. The later Jacksonville trade does not belong in that snapshot. |
| NFL Connect 4 | `3ff054ec` | The Dynasties report lacks the clue pair and guess. Common submission checks pass. |
| Transfer Path | `a169edaf` | The Piqué and Yamal club stints no longer create a teammate link. The published puzzle takes the verified route through Busquets. Local graph and generator agree. |
| Rarity | `df927f17`, `31a5aba3`, `f2a8639c` | The December 7 Portugal card exposed Cardoso Varela's missing USD market record. Liga Portugal and UEFA verify his Porto B and youth appearances. The FPF under-21 call-up identifies Gustavo Varela. Available Cardoso estimates range from €950,000 to €1.5m and do not corroborate an exact USD peak in the game's archive, so Cardoso remains unscored. [Liga Portugal match figures](https://www.ligaportugal.pt/backoffice/assets/Leixoes_SC_FC_Porto_B_Jornada_7_369e29179c.pdf#page=9), [UEFA lineup](https://pt.uefa.com/uefayouthleague/match/2049835--real-betis-vs-porto/lineups/), [FPF call-up](https://www.fpf.pt/pt/DownloadCallup.ashx?callUpId=3156&lang=pt#page=1), [Flashscore](https://www.flashscore.com/player/varela-cardoso/OvwlcStL/transfers/), [Sofascore](https://www.sofascore.com/football/player/cardoso-varela/1586654), [zerozero](https://www.zerozero.pt/noticias/cardoso-varela-esta-de-volta-ao-fc-porto-os-detalhes/1159592). The December 11 categories fit neither Vieri nor Pikhalyonok, who both exist in the archive. Help distinguishes Enzo's peak valuation from his transfer fee and can capture category context in voluntary reports. |
| NBA Chain | `7a188473` | The validator source accepts the two verified Oklahoma City teammates in either order. Local verification passed. |
| Soccer Connect 4 | `f8abdc92` | Verified Isak evidence overrides the two stale negative-cache paths. Cold, pair-cache, single-cache and negative-control fixtures pass. |
| NHL Connect 4 | `401d944e` | The name picker now includes goalies, including Quick and Kuemper. Mounted checks pass. |
| NBA My Career | `5f08edc6` | No reproducible behavior described. |
| Soccer Career | `703d18b0` | Layout rollback request. No awards-panel redesign appears in the December 3 to 5 changes. The nearby changes fixed a footer overlap and adjusted desktop rails. The desired layout remains unspecified. The browser audit independently reproduced a kept-aside save notice blocking tournament buttons. The shared notice now sits below dialogs, with successful pointer and save-preservation replays at 390 and 1280 pixels. |
| US My Career | `c88b9a77` | MLB, NBA, NFL and NHL now save and display the champion even when the user's team loses. A named NBA or NFL final replay uses the saved winner. Old unknown winners stay unknown. Targeted suite passed 123 tests. |
| Soccer Career | `5317dd0a`, `9c5598f0`, `53d36972` | Sustained scoring now raises the share of actual European team goals even below elite overall. The 720 paired runs compare 41 goals with 14 at 87 overall, with identical qualification and team scores. |
| Soccer Career | `c39fae8f` | An underpaid regular can stay for the quoted weekly raise. A mounted save, accept and reload test verified pay, remaining term, club and season history. |
| Soccer Career | `06859fda`, `0bc07fcb` | Dated 2021 and 2022 eligibility now follows the real nominee pool. A 48-seed check verifies multiple possible shortlist places in 2021. Simulated rank still comes from the season and the ballot. [2021 organizer](https://ballondor.com/all-rankings?year=2021), [UEFA](https://fr.uefa.com/uefachampionsleague/news/0253-0d8203b36f39-0603db8b3380-1000--ballon-d-or-messi-sacre-le-palmares-complet/), [2022 organizer](https://ballondor.com/all-rankings?year=2022), [Goal](https://www.goal.com/en-us/news/ronaldo-finishes-with-lowest-ballon-d-or-ranking-in-17-years/blt845d25e79ac98163). |
| Soccer Career | `b0af5b2d` | Third-place matches settle and appear in both brackets for the World Cup and verified continental editions. Sim and mounted checks cover semi-final losers, player stats, old records and supported or absent matches by format. The Nations League already supports it. Club Manager live fixture controls remain open. [Edition sources and results](audits/SOCCER-INTERNATIONAL-PLACEMENT-2026-12-11.md). |
| Soccer Career | `2289ba5f` | A browser reproduced loss of setup after a 503. After the fix, four fields survive the automatic refresh and a second, manual refresh. A third attempt rolls and clears the temporary draft. The original report omitted inputs and errors, so its exact path is unknown. Thirty-five focused tests passed. |
| Club Manager | `36e34c30` | No reproducible issue described. |
| Club Manager | `7b0379c2` | Newly created historical saves admit Mbappé at Monaco on his 2015 debut and Yamal at Barcelona on his 2023 debut. Other saved worlds keep their opening rules. Three focused tests cover date, existing saves and restart. [Monaco](https://www.asmonaco.com/fr/joueurs/kylian-mbappe), [UEFA](https://www.uefa.com/news-media/news/022a-0f8e24064430-2b309e21f4c2-1000--uefa-com-s-weekly-wonderkid-kylian-mbappe/), [Barcelona](https://www.fcbarcelona.com/en/football/first-team/news/3246834/lamine-yamal-record-breaking-debut/featured), [Mundo Deportivo](https://www.mundodeportivo.com/futbol/fc-barcelona/20230429/1001991492/lamine-debut-record-precocidad.html). |
| Club Manager | `723add19` | The historical 2025 competitions are present. A separately dated and verified 2026 Intercontinental field plays within the mode. Later editions save the UEFA winner and mark the other five qualifiers pending. The recurring multi-confederation field and quadrennial Club World Cup are still open. Five engine and three mounted checks passed. [Tournament organizer](https://www.fifa.com/en/tournaments/mens/intercontinentalcup/2026/articles/palmeiras-squad-confirmed), [Qatar News Agency](https://qna.org.qa/en/news/news-details?date=7%2F12%2F2026&id=tickets-go-on-sale-for-fifa-intercontinental-cup-qatar-2026). |
| Club Manager | `30a894c2` | The job form focuses the missing name and reads the accessible error. Starting without a named manager remains available. Mounted checks pass. |
| Club Manager | `9c91f7f5`, `0bbbb93a` | Early Club Manager renewal supports term selection within the applicable game limits. Preview, commit and reload tests pass. |
| Club Manager | `e43d0c25` | The Calendar adds up to three other-league pre-season friendlies. Exhibition records and random draws are separate from competition. Eleven focused tests passed. |
| Club Manager | `2c5ccc49`, `f44e17b7` | Lineup reports omit the affected player and expected action. |
| Club Manager | `813b230c` | The hub surfaces new-career access and explains how to use another slot. Mounted checks pass. |
| Club Manager | `f9f27a5c` | New 2015 Barcelona worlds start Neymar at LW. Earlier lineups remain as saved. Historical position and save tests pass. [UEFA lineup](https://www.uefa.com/newsfiles/UCL/2016/2015674_LU.pdf), [AS](https://as.com/futbol/2016/01/05/primera/1452014778_246694.html). |
| Club Manager | `368306f5` | Eligible managers can apply to the existing federation after three completed seasons. The application keeps the club job and uses the same save fence. Focused tests pass. |
| Club Manager | `784ff1f3` | Original report was at 18 of 38 league matches and did not include the lineup or save. Six seeded 2015 Barcelona runs had 9 to 14 all-competition goals at that checkpoint and 22 to 30 at season end. Exact case remains unreproduced. |

A follow-up review of saved results found that NBA Shared Season could reopen conflicting fixtures, standings and detailed game boxes. The reader now refuses those records before they can be displayed or overwritten. The opening, 1,230-game regular season and playoff saves passed unchanged. [Save integrity proof](../src/lib/nbaSharedSeasonSave.test.ts)

## Priority 2. Master specification

| Phase | Current status | Evidence needed for the remaining work |
| --- | --- | --- |
| 0. Audit and stabilize soccer | Partial | [Architecture, both journeys and reuse map](ARCHITECTURE.md), [save ownership, scoped ERD and migration plan](DATA_MODEL.md), and the [gate inventory](TEST_PLAN.md) are recorded. The [existing feature inventory](audits/SOCCER-FOUNDATION-FEATURE-INVENTORY-2026-12-11.md) maps both route journeys and gates. The complete golden-path pass remains open. |
| 1. Universal foundations | Partial | `saveKeeper.ts`, sport career adapters, dated soccer formats and NBA Shared Season's transactional storage provide working seams. Formalize world IDs, clock, event and snapshot ownership, statistics, registry, validation and an adapter contract around two real callers. Demonstrate existing soccer compatibility. |
| 2. First additional sport | Partial | The linked [NBA Shared Season](audits/nba-shared-season-2026-12-04.md) exercises a full season and both roles. Reconcile all vertical-slice rules and checks against §30.4 and §34, including the rule boundary and independent AI team decisions. |
| 3. Deepen first added sport | Partial | NBA modules exist across linked and classic modes. Needs proof of multi-season progression, existing draft reconciliation, roster legality, injuries, training, transactions, finance, staff, news and balance in one connected world. |
| 4. Remaining adapters | Partial | Existing NFL, college football, MLB and NHL modes supply working features. Map rules, persistence, AI and full-season evidence per sport. |
| 5. Life and connected universe | Partial | Career side systems and some post-career paths work in individual modes. Shared life state, education and jobs, relationships, and connected pathways need coverage. |
| 6. League and commissioner tools | Designed and partial | Existing custom clubs and era starts provide precedents. Commissioner authority, custom leagues, expansion and optional shared worlds remain open. |

- [x] Record the Phase 0 soccer feature inventory, schema, compatibility risks and reuse decisions. [Feature and regression inventory](audits/SOCCER-FOUNDATION-FEATURE-INVENTORY-2026-12-11.md)
- [ ] Finish the continuous Soccer Career transfer and second-season path and Club Manager's complete season reconciliation and rollover before changing shared foundations.
- [ ] Verify and keep current §31's [architecture](ARCHITECTURE.md), [data model](DATA_MODEL.md), [sport adapters](SPORT_ADAPTERS.md), [simulation rules](SIMULATION_RULES.md), [AI behavior](AI_BEHAVIOR.md), [test plan](TEST_PLAN.md), [decisions](DECISIONS.md) and [changelog](CHANGELOG.md).
- [ ] Track requirement-level status for §§1 to 29, §§33 to 35 and the acceptance gates. A verified check should link to its code, fixture or recorded result.

### Requirement inventory by chapter

| Spec | What exists | Verification or implementation still needed |
| --- | --- | --- |
| §1–2 Product and modes | Soccer, athlete and manager modes, compact franchise modes, selected dynasty and post-career paths | Differentiate coach, front office, owner and league authority. Track comparable hands-on, balanced, delegated and simulation controls with save/reload. |
| §3 Existing soccer | Current architecture and save inventory, substantial single-mode evidence | Complete the integrated golden paths and map feature evidence across release versions. |
| §4–6 Architecture, time and persistence | Local slots, save keeper, revisioned NBA transaction, dated soccer formats and competition histories | Shared world identity, authoritative versioned events, adapter registry, clock and idempotent commands, normalized ownership where useful. |
| §7–9 Players, development and health | Position ratings, training and recovery, some dated match availability, career progression and attributes | Prove age-derived identity, role-fit outcomes, credible confidence and development ranges, differentiated workload, injury recurrence and report consequences across sports. |
| §10 Contest framework | Mode-specific match engines, detailed records for selected releases, regular and fast modes | Reconcile all supported outputs from contest events and compare full and quick modes over the same distributions and rules. |
| §11 Athlete life cycle | Working career entry, seasons, agents, progression, injuries, retirement and selected post-career routes | Complete alternate pathways, organizational consequences, and full cause-to-history verification for each supported role. |
| §12–15 Management, rosters, recruiting and business | Club Manager, front office and dynasty systems, position coverage, localized transactions, finance and recruiting | Distinct authority, constrained delegation, cross-sport validation, atomic action and historical records, long-term financial comparison. |
| §16–18 AI, life and narrative | Programmatic opponents and rivals, sport-specific career events and inbox | Shared decision input and audit vocabulary, relationships with recorded causes, age-appropriate optional life systems and news grounded in all committed events. |
| §19 Soccer | Active Career and Club Manager with preserved legacy saves and continued dated competition work | Finish outstanding match books, dated registration and reliable feature-by-feature playthroughs as scoped by the [blueprint](BLUEPRINT.md). |
| §20–21 NFL and college football | Front Office, My Career, College Football Dynasty, recruiting and documented playoff dates | Complete athlete eligibility and college-to-pro pathway, one authoritative league world per mode, exact rule and statistics coverage. |
| §22 NBA | Linked athlete and coach season, plus classic My Career and Front Office | Qualify the linked world, connect postseason and offseason across multiple years, deepen sport-specific roster, transaction and payroll rules. |
| §23–24 MLB and NHL | Individual career and front office, period-specific engines and roster additions | Unify linked world records with sport-specific farm, transaction and availability rules. Verify a full played season, playoff and safe save migration per sport. |
| §25 Life | Mode-specific off-field events and a few transitions to new roles | Shared life start and education, occupations, non-sport career, social and household progression. Decide age/content parameters before sensitive features. |
| §26 User experience | Responsive route layouts, game help, save UI, mode-specific dashboards and navigation | Check accessibility, delegated controls, scope-specific world navigation and recovery feedback across the reference modes before promoting a shared shell. |
| §27 Custom worlds and sharing | Custom club entry, selected layouts and sharing | Scoped world editor and commissioner history. Multiplayer is an optional later decision after single-player consistency. |
| §28–29 Quality and data protection | Type/build checks, save, sim and browser harnesses, RLS for audited service tables | Reconcile release qualification per sport, tournament and mode. Confirm authoritative permissions, actual licensed-data limits and old-to-new migration paths. |
| §33–35 Tickets and acceptance | Existing round and evidence workflow | Tie each future slice to verifiable state, tests and retained outcomes. Document product-owner decisions when they materially constrain a slice. |

### Next dated soccer slice

Track this work in the [played Championship checklist](PLAYED-CHAMPIONSHIP-PLAN.md).

- [x] Corroborate 533 of 572 senior registrations across all 24 clubs for September 8. The audit keeps 39 exclusions visible. Positions are broad unless separately verified. Named players enter the simulated season on that registration date. [Squad audit](audits/CHAMPIONSHIP-SENIOR-SQUADS-2026-12-11.md)
- [x] Verify all 552 regular-season reports on three saved seasons, including the September roster change and a pre-kickoff preview. Three complete Premier League seasons kept 128 identical checkpoints against the baseline. [Regular-season simulation and limits](audits/SOCCER-CAREER-PLAYED-CHAMPIONSHIP-2026-12-11.md)
- [x] Verify the played season with the dated score and squad model. The exact build passed at 390 and 1280 pixels, including all 46 matchdays, a controlled play-off fixture, exact reload, archived scores and the promotion movements. A severe-injury test retained the league calendar and promotion before rehab. [Build and browser run](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48887286368)
- [x] Project all seven play-off fixtures from the saved promotion bracket into the match book. Engine tests verified shared availability, team sheets, goal timing, player credit, extra time, replay and separate league and play-off leaders. [Play-off report tests](../src/test/soccerCareerChampionshipBook.test.ts)
- [ ] Verify the new play-off team sheets, availability and report UI on the exact build.
- [x] Play from sixth place through a Wolves play-off win, reopen the archive, advance through the season and transfer reviews and start a 38-match Premier League season in 2027. [Reproducible seeded test](../src/test/soccerCareerPlayedChampionship.test.ts)
- [x] Verify the older fast Championship path in the browser and the earlier Premier League replay digests.
