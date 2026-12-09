# DoUKnowBall deep simulation blueprint

Research and game design, December 9, 2026. Source baseline is GitHub `origin/main` at `43c9a14c6`. This document is the working checklist for every sport, backed by gameplay research, named rulesets, and release criteria.

## What we are building

Make the other teams, competitors, staff and institutions behave as if they have careers of their own. The user should be able to make a budget, lineup or training choice in September, see its consequences during competition, and trace its effect in the record years later. Sign someone for the wrong role, and the cost can show up in minutes, morale, renewal leverage and the next transfer window. Read the situation well, and a smaller club can beat a richer club in ways a player can understand and repeat.

- **Team sports.** Two distinct jobs in one simulation where appropriate. The manager hires, allocates money and develops a squad. The athlete earns opportunities and controls their own preparation, decisions and agreements. Both draw results from the same competition.
- **Individual sports.** Give the athlete calendar, preparation, team and career decisions. Management belongs to the people who actually do it. An agent markets a tennis player and arranges logistics. A golf caddie advises on shots. A promoter runs the card. A federation allocates athlete support and selects eligible entries.
- **Existing game saves.** Keep existing short and legacy formats playable. Introduce dated rules and deeper worlds through the current routes where practical. Preserve fictional narrative choices and authored career formats in their original worlds.
- **Catalog coverage.** The plan covers all 14 current registry categories. College football and college basketball get separate plans, as do boxing and MMA. The first Olympic discipline is athletics with a federation management track and a clear pattern for expanding to other disciplines. [Source registry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/data/gameRegistry.ts)
- **Research standard.** Publisher documentation verifies publicly described mechanics. Sports authorities verify dated rules. League and club records plus independent reporting verify player facts. Plans and acceptance targets in this document are original design proposals. Repository statements refer to source on the baseline unless a playthrough is identified.

## Guide

- [Football Manager research](#what-gives-football-manager-depth)
- [Shared game and world systems](#shared-game-and-world-systems)
- [Sport-by-sport plan](#sport-by-sport-plan)
- [Named rulesets and checklists](#named-rulesets-and-checklists)
- [Real ages, contracts, rankings and ratings](#real-ages-contracts-rankings-and-ratings)
- [Build order and release criteria](#build-order-and-release-criteria)
- [Every other game in the catalog](#every-other-game-in-the-catalog)

## What gives Football Manager depth

The benchmark draws on the current Football Manager 27 developer material and the earlier official manual for long-running mechanics. Older manual details are identified as such. The goal is to learn how tasks combine across a season and a career. Publisher pages show what a player can do, how information is presented, and some named relationships between features. They leave internal weighting, probabilities and AI implementation open. [Official series site](https://www.footballmanager.com/) · [Sports Interactive manual](https://community.sports-interactive.com/sigames-manual/football-manager-2024/)

| Research finding | Application in DoUKnowBall |
| --- | --- |
| **Match preparation has several inputs.** FM27 describes ability, opponent information, player buy-in and understanding as influences on effectiveness. Preparation and scouting both consider the job a player needs to do. [Training and tactical effectiveness](https://www.footballmanager.com/fm27/features/fm27-training-and-tactical-effectiveness) | Give every team sport a common vocabulary for jobs. An upcoming opponent prompts a specific preparation choice. Its effect depends on personnel, reps, fatigue and the opponent's own decisions. |
| **A match exposes decisions and evidence.** Match engine updates surface opponent adjustments. Tactical instructions and emotional interventions have different functions. Staff report an observation close to the decision it enables. [Match engine and tactics](https://www.footballmanager.com/fm27/features/fm27-tactical-tweaks-and-match-engine-upgrades) · [Match and world upgrades](https://www.footballmanager.com/fm27/features/fm27-2d-match-engine-game-editor-and-deeper-world-upgrades) | A basketball rotation or hockey shift preview tells the user what they'd change. Keep one action reason, record participation, and show the result in context. Preserve reversible choices before they take effect. |
| **Training consumes time.** The FM24 manual organizes sessions around fixture load and intensity. It describes sustained mentoring and younger players training with senior teammates. [Training manual](https://community.sports-interactive.com/sigames-manual/football-manager-2024/training-r4961/) | Use the actual calendar and sport-specific exposure. Progress is skill-specific and takes reps. An individual competitor who adds events gives up training and rest time. |
| **Squad dynamics have causes.** FM24 combines leaders, influence, satisfaction and long-term coverage. Playing-time concerns are distinct from a generally poor run of form. [Squad and dynamics](https://community.sports-interactive.com/sigames-manual/football-manager-2024/your-squad-team-report-and-dynamics-r4957/) | Persist a dispute's cause and the action that can address it. Give leader, newcomer and reserve different influence and opportunities. A depth chart projects which roles need coverage across contract years. |
| **Scouting is incomplete evidence.** FM documents coverage, networks, assignment scope and budgets, player-role assessment and proactive recruitment and agent outreach. FM27 surfaces proposals across the window. [Scouting manual](https://community.sports-interactive.com/sigames-manual/football-manager-2024/transfers-recruitment-and-scouting-r4962/) · [Recruitment changes](https://www.footballmanager.com/features/recruitment-revamp) · [FM27 world](https://www.footballmanager.com/fm27/features/deeper-more-immersive-world) | Let the user evaluate three candidates with genuinely different samples, cost, role and availability. Rivals see their own information. A shortlist can change because a contender signs elsewhere or a club's injury creates a real vacancy. |
| **Staff have specialties and permissions.** The manual separates staff judgement, negotiation, development and medical state. The manager may delegate specific tasks. [Staff and responsibilities](https://community.sports-interactive.com/sigames-manual/football-manager-2024/staff-r4959/) | A staff hire changes the quality or time cost of tasks they perform. Let a player delegate recruitment within budget while retaining final offers, or delegate an offscreen contest without changing player preferences. |
| **Promises are tracked.** Manager commitments have progress, deadlines and chances to address them. Board and supporters weigh outcomes differently. Managers can take courses and apply for jobs. [Managerial profile](https://community.sports-interactive.com/sigames-manual/football-manager-2024/football-manager%25E2%2584%25A2-2024-managerial-home-and-profile-r4955/) · [Club and board](https://community.sports-interactive.com/sigames-manual/football-manager-2024/club-details-and-board-performance-r4963/) | Make a commitment measurable and give it an expiry. Teach the next practical lever. A new employer values role fit and the manager's record. Owners and supporters can disagree on how a decision worked out. |
| **The world has inspectable memory.** Current official material describes rival club/competition records and seasonal arcs. It's possible to inspect results elsewhere and see offers arrive along the calendar. [FM27 release and seasonal changes](https://www.footballmanager.com/news/make-call-football-manager-27-live-across-platforms) · [Persistent football world](https://www.footballmanager.com/fm27/features/deeper-more-immersive-world) | Completed seasons and ownership changes create history and shape jobs, transfers and rivalries. Relegation, retirement and a new coach should visibly change what the user can do. |
| **Setup and migration distinguish starting facts and history.** Published versions offer alternate approaches to scheduled openings. The developer describes support for earlier saves and new data updates for new starts. [Starting a save](https://www.footballmanager.com/the-dugout/starting-your-first-save-fm26) · [Compatibility](https://www.footballmanager.com/help/savegamefaq) · [Data update](https://www.footballmanager.com/news/football-manager-2024-final-data-update-out-now) | Pin opening data and rules at world creation. Version migrations preserve the old checkpoint. Add modern, sealed historical and fictional starts over time. |
| **International and other competitions get their own context.** Official material describes eligibility and short camps for national teams and distinct league and finance conditions for women's football. [International management](https://www.footballmanager.com/fm26/features/chase-fifa-world-cup-2026tm-glory-international-management-arrives-fm26) · [Women's football](https://www.footballmanager.com/fm26/features/introducing-womens-football) | Carry form and workload between separate competitions. National-team selection comes from eligible pools. Add league-specific rules, rosters and labor constraints for other tours and competitions. |
| **A shorter screen can preserve a deep game.** FM27 Touch groups a few targeted preparation sessions and gives postmatch evidence. Console and Touch have offered authored challenges alongside ongoing managerial careers. [FM27 Touch](https://www.footballmanager.com/fm27/features/fm27-touch-new-features-new-possibilities) · [Console and Touch challenge guide](https://community.sports-interactive.com/sigames-manual/football-manager-2024-touch-and-console/start-screen-guide-r4970/) | Use the current tiles and back navigation to reveal evidence when the choice needs it. Use Manager Hot Seat and other short modes to teach a situation in a few matches. The same kind of choice belongs in the longer world when feasible. |

The reference role is manager. The athlete side here adds decisions the actual athlete makes, including agent selection, preparation, opportunities and personal tradeoffs. In the deeper games a person can learn a competitor's history, know where the next offer comes from, and understand how a decision today changes their opportunities next year. These are more important release criteria than the size of a roster table or the number of tabs.

### Other deep career and franchise benchmarks

| Game and documented mechanics | Decision to design here |
| --- | --- |
| **Madden NFL 27 Franchise and Superstar.** Separate owner, coach and player decisions. The developer describes staff and league evolution, career objectives and role promises, changes to trade, contract and roster workflows, development and position-specific athlete actions. [Franchise developer deep dive](https://www.ea.com/sports/news/madden-27-franchise-mode) · [Superstar developer deep dive](https://www.ea.com/games/madden-nfl/madden-nfl-27/news/madden-27-superstar-mode) | The same offseason decision creates obligations for the GM and expectations for the athlete. A future cap charge competes with current depth. Trade intent is based on team direction and timing. Snap-level evidence determines who actually gets to play. |
| **NBA 2K27 MyNBA/MyGM and MyCareer.** Publisher notes emphasize a franchise overhaul, modern CBA mechanisms and rules, trade/player trust and incentive consequences. Era and athlete progression give the decisions different context. [MyNBA and MyGM publisher notes](https://newsroom.2k.com/news/nbar-2k27-mynba-answers-the-community-with-a-back-to-basics-franchise-overhaul-and-modern-cba-rules) · [MyCareer publisher notes](https://newsroom.2k.com/news/nbar-2k27-mycareer-adds-five-playable-eras-an-expansive-new-story-and-first-ever-co-op-play) | Route legality through dated rules. A real rotation opening must exist before a coach can promise it. Treat waiver, salary and trade restrictions as decisions with reasons. Let an older ruleset keep the roster conditions that defined it. |
| **Out of the Park Baseball 27.** The franchise sim includes the documented real minor-league pipeline, full careers, historical play, analytical views and trade AI. Developer updates tune deadline behavior, expiring contracts and retained salary. Documentation distinguishes scouting reports from underlying skill, delegated lineups and transactions, autoplay stopping points and service time. [OOTP 27 overview](https://www.ootpdevelopments.com/out-of-the-park-baseball-home/) · [Developer trade AI update](https://forums.ootpdevelopments.com/showthread.php?p=5267039) · [Scouting](https://wiki.ootpdevelopments.com/index.php?title=OOTP_Baseball:Important_Game_Concepts/The_Scouting_Model) · [Manager options](https://wiki.ootpdevelopments.com/index.php?title=OOTP_Baseball:Screens_and_Menus/Manager_Menu/Manager_Options) · [Service time](https://wiki.ootpdevelopments.com/index.php?title=OOTP_Baseball:Important_Game_Concepts/The_Financial_/_Contract_Model/Service_Time) | Model the affordable replacement at Double-A, the 40-man slot, days of team control and the expiring veteran as parts of one decision. Let a rebuilding club and a contender price the same short-term contract differently. Model exact MLB rules from MLB documents when the comparator uses its own simplifications. |
| **FIFA/EA Sports FC 27 Manager and Player Career.** The developer describes an enquiry and permission stage, parallel club/player negotiations, clauses, staff delegation, rivals and potential, morale, form, fitness and reinjury. It has player rivalry and authored manager challenges. [FC 27 Career developer deep dive](https://www.ea.com/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-career-mode-deep-dive) | A rival bid can change a pending transfer before the registration date. Give separate knowledge of price and role. Develop skill, fitness, morale and team trust at different rates. Use Soccer Career to expose how the athlete turns match evidence into opportunity, and Club Manager to show what staffing and budget constraints the other side sees. |

The five benchmarks differ most in whose authority the player has, how deeply they model the sports rules, and how much time they cover. Preserve the relationship between an action and future options from each source. Use the league, players' associations and governing body for the actual rules. Commercial game ratings, UI assets and exact implementations are separate from this design.

## Shared game and world systems

### From the first screen to the tenth season

1. **Choose a world and a job.** Show the season, current date, rule edition, roster coverage and authority. Offer a quick start with legal settings, a real-date scenario where data meets the publication bar, and an original fictional world with fuller contracts and narratives. Start a real-snapshot save from verified opening facts. From its first simulated day, outcomes and future moves belong to the save.
2. **Read the inbox.** The top card contains the next deadline and one consequential decision. Tabs open squad, calendar, transactions, scouting, training, finances and history as the sport warrants. An inbox item carries the source state and expires, resolves or recurs for a reason. A reminder and a required response have distinct presentation.
3. **Prepare.** Review opponent or event demands. Set the lineup, deployment, load and contingency for a manager. Pick a training focus, role request, event entry or recovery plan for an athlete. Where the user delegates, show what the staff can decide and why their plan differs.
4. **Compete.** Users choose quick advance, key decisions or a fuller timeline. For an interactive contest, all views use the same outcomes while the same actions are chosen. Timeline speed, page reload and replay preserve settled results. Separate actual control permissions for coach, GM and athlete matter in shared worlds.
5. **Review.** Provide a result receipt with why something changed, one or two relevant comparison stats and a link to the event that caused it. The receipt and standings derive from the same contest. A sales receipt shows cash, cap, term, rights or other obligations distinctly wherever the sport uses them.
6. **Live through the offseason.** Objectives come up for review, expiring deals become negotiable, teams pursue replacement plans, rookies enter and athletes choose their next steps. Ask the user about consequential deadlines and batch the rest. Keep career history, personnel movements, scouting relationships and rule editions visible across season boundaries.

### Decisions that cross systems

| System | What it stores | Consequence and player feedback |
| --- | --- | --- |
| Planning and promises | Authority, expected role, time window, target, exceptions, review date | Offer a role the depth chart can support. Track eligible appearances or deployment. Distinguish a coach change or medically unavailable stretch from a broken promise. Show progress and a credible path to repair it. |
| Staff and delegation | Skills by role, coverage, workload, preferred style, delegated tasks, spending limits | A new scout improves observation in their territory. A better assistant produces a legal rotation within user-set minutes. Users can lock a starter or budget line. Reports identify the staff responsible. |
| Scouting and rivals | Observations, evidence age, competition level, fit, plausible ability range | Sparse footage gives a broad band. Cross-check with another event or evaluator. Show uncertainty beside both upside and downside. Rival decision-makers use their own evidence and club constraints. |
| Development | Skill distribution, age curve, practice load, exposure, role familiarity, physical readiness | A center used on the wing can build familiarity and lose center reps. Heavy activity increases workload. Good performances change evaluation faster than deep attributes. A specialist can be valuable while staying average overall. |
| Relationships and jobs | Trust, influence, promises, objective history, job scope, offers, preferences | A club culture affects recruiting, retention and budget decisions. Managers may negotiate objectives or seek another job. Athletes can rebuild trust through actions under their control. Original role voices and fictional characters carry the narrative. |
| Contracts and budget | Obligations by date and authority, ruleset, amounts by category, options and statuses | Offers indicate future cost and roster rights. Validate at commitment and at the effective date where required. A failed transaction gives a legal alternative when one exists. Accounting ends up in a receipt with time and money conserved. |
| Competition | Entries and legal lineups, scheduled contests, event timeline, results and advancement formula | A pit choice may trade clean air for tire life. A bullpen move spends a fresh arm. A changed result flows through qualified standings, stat leaders, awards and later eligibility. |
| World history | Stable identities, dated roster movements, honors, records, job changes, seasons and chronology | Open any retained team, athlete or season summary by year. Show the source generation and rules. Correct opening data for new saves without overwriting their simulated successors. |

Define one causal chain before adding another decision surface. For example, better prospect coverage reduces uncertainty about a real roster need. A bid wins or loses against rivals with needs and limits. The player joins at an effective date, competes for actual minutes, measures the role promise against those minutes, and changes future retention options. The same idea translates to evaluating an individual athlete's draw, travel load and qualifier entry without giving them a team draft.

### Architecture and saves

Use the current React and TypeScript routes and keep each sport's competition and rule engine authoritative. Current sport-specific code, player boards and front-office surfaces are the starting point. Put shared services where two tested callers need the same behavior. Initial shared work is command receipts, rule/snapshot identity, a calendar cursor, and one linked-world approach proven within a sport. Retirement, agent and relationship surfaces can share presentation while rules remain sport-specific.

```text
Pinned roster facts + versioned rules + seed
                     |
     Calendar -> validated command -> sport engine
                     |                   |
    staff or user action           competition facts
                     |                   |
      committed journal + authoritative checkpoint
                     |
   inbox, schedule, receipts, stats, finances, career history
```

- **Authority and atomic commits.** Give each action a unique key, expected revision and actor role. Validate money, rights, deadlines and eligibility together. Commit the resulting mutations and receipt as one operation. A repeat click returns the already committed receipt. Two tabs advancing from an old revision trigger a reload of the fresh checkpoint before another commit. Apply the same guard to batch advance and role handoff.
- **One score, several views.** A fixture, race, match, bout or meet has an immutable contest ID. The lineup and participation record feed both the team standings and the athlete's stats. Count minutes, shots, penalties, turns or attempts in the units the sport needs. Batch games can retain a compact result and key aggregates. Before using a faster offscreen approximation, measure its effect on results and the world it feeds.
- **Seeded variation and explainable AI.** Split random streams by world season, subsystem and event identity so an extra inbox story cannot change a draft draw. The AI checks legal candidate actions, evaluates role and window fit, price and runway, then picks among competitive alternatives using its own observations and risk preferences. Test distinct rebuilding, contending and budget-restricted behaviors against each other. Share action validation with the human. Make the legal action and two major contributing reasons traceable.
- **Pinned saves and recoverability.** Preserve existing save keys and validated save formats. Validate any new local persistence with two recoverable checkpoints, a revision check, verified import, and a small export users can keep. Migrate a copy and retain the old save until validation succeeds. Historical and simplified saves keep their original rulebook. Introduce worker processing when profiling shows the phase hurts phone responsiveness. Keep active detailed timelines, past season totals and the transactions needed to reconstruct the career. Stage cloud changes separately after guest recovery is proven.
- **Visible causes.** Present facts, estimates, scouting evidence and confirmed outcomes as distinct states. A typical highlight can name two drivers of a result and point to the underlying event. A recap can say a real named player was selected after a strong simulation result. Original characters and role labels supply dialogue in fictional saves. An optional text generator can summarize a settled result if it stays inside those inputs and the base game works without it.

## Sport-by-sport plan

Sport chapters use the same format. Each identifies its current surface, the jobs the user can play, the rules that distinguish the sport, a sample interaction with downstream consequences, and a path from the first release to a full career world. Every modern rules change listed below should be keyed to a date or league edition.

### Soccer

**Baseline.** `/club-manager` is the management reference. Existing calendar, staff contracts, scouting briefs, mentoring, load, loan reviews, finances, playing-time terms, conditional fees, lineup roles, match decisions, continental rules and a history browser are starting points. `/soccer-career` already has academies, season advancement, role and promise flows, international and retirement paths and saved playable league matches for supported English divisions. `/manager-hot-seat`, `/wonderkid-factory` and `/stadium-tycoon` provide shorter loops. A separate retirement-to-manager handoff exists in ongoing branch work, so begin by tracing it against main. [Club Manager hook](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/hooks/useClubManager.ts) · [Soccer Career](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/pages/SoccerCareer.tsx) · [Played League](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/soccerCareerPlayedLeague.ts)

**Club Manager.** Build a three-fixture plan where calendar congestion, opponent strengths, staff evidence, lineup and role choices feed the next game and a debrief. Show likely fatigue cost, the selected instruction and actual match signals such as conceded chances or possession turnovers the engine can record. Link playing-time agreements to eligible fixtures. Connect staff quality and scope to observation time, negotiation preparation or role coaching. Carry a shortlist through two windows and report potential replacements, fee installments, wage and registration constraints. Add income and cost projection that distinguishes fee accounting and cash flow. The academy, loans, recruitment, contracts and succession should meet at an actual lineup slot.

**Soccer Career.** Start with a reserve trying to earn a cameo in three fixtures. Persist the actual minutes played, a role-specific evaluation and a coach decision for the next opponent. Include distinct moment types, such as retaining the ball under pressure in midfield and tracking a wide runner as a fullback. Train, recover, request a role, compare offers and leave or extend when rights allow. International duty competes with the club calendar. A career can include lower-tier loan, late-career role change, captaincy and a practical route into coaching. Set family, lifestyle and agent business effects at a scale that preserves the sporting decisions and keep stories in original character voices.

**Rules and progression.** Version transfers, loan/registration windows, squad rules, training rewards, solidarity and each competition's fixture logic. Financial sustainability has more than one measure. UEFA's squad cost framework reaches a 70 percent limit from 2025-26 under its definitions and scope. Domestic eligibility and finance require their own dated documents. Use actual schedule evidence and bounded travel only where relevant. Expand leagues, national teams, eras and women's football through audited rule and roster packs. [FIFA transfer and training reward regulations](https://vod.fifa.com/en/transfer-system/clearing-house/regulations-and-explanatory-notes) · [UEFA financial sustainability report](https://editorial.uefa.com/resources/02a1-1fcb1ef35df9-e69c325893be-1000/20260113_enclosure_03_annual_report_2024-25_en.pdf#page=40) · [FIFPRO workload context](https://www.fifpro.org/en/articles/2024/06/about-mens-player-workload-monitoring-platform)

**Test decision.** A narrow loss starts a run of three matches in eight days. The manager can keep a veteran, rotate the reserve into the right matchup or play a complementary formation. The reserve chooses a training focus and tries to earn minutes. The resulting fitness, chances, selection, eligible appearances and promise are traceable in receipts. Confirm paired-simulation effects in the expected event rate, and replay with the same selections through all views. In later releases run a reserve to starter, starter to transfer, veteran to coach and academy to first-team case, with statistics and contracts counting once.

### Pro Football

**Baseline.** `/front-office` and `/nfl-my-career`. Front Office already has staff and a GM Desk, draft/pick rules, practice-squad elevations, depth, injuries, franchise tags and rookie fifth-year decisions. The career board has specialization and contracts, with an additional kicking progression in draft. Start by tracing GM and player usage into their regular decision points. [NFL Front Office engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/frontOffice.ts) · [NFL career](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nflMyCareer.ts) · [Draft #1228](https://github.com/PapiSalgueroM/ballpark-hero/pull/1228)

**GM and coaching.** Build a 17-game, 18-week calendar with byes, legal dress and depth, practice-squad and emergency transitions, and exact weekly transaction timing. Keep projected annual cap charge, annual cash, guarantee dates, bonus proration, acceleration and dead money as separate outputs. A GM can restructure, extend, tag, waive, elevate or carry injury cover and see what it costs next year. Staff and scheme choices change the players sought, cut and used. Coaches set skill packages, snap intentions and contingency, then face clock, field-position and special teams choices under the rulebook.

**Athlete.** Start at the combine, a draft selection, an undrafted invite or a roster bubble. Let a QB, lineman, defensive back or kicker make distinct preparation decisions and earn credit for different actions. Track snaps, special teams assignments, specialist attempts and what actually led to trust or a role change. A player weighs guarantees, current depth, scheme fit and long-term support. Rehabilitation alters availability and workload. Build a credible path through a practice-squad elevation, reserve role, regular snaps and a veteran contract.

**Test decision.** A starter injury leaves room for a call-up before Sunday. The GM can elevate a specialist, sign a veteran against next year's cap or adjust the scheme. The athlete competes for actual snaps. Track eligibility, contract treatment and game-day availability together. One dated test suite covers bye weeks, inactive games, roster deadlines, back-end guarantees and release cost, including duplicate offers and old saves. In year five the league fields complete units, allocates snaps realistically, and maintains draft pick ownership through failed and accepted trades. [NFL salary cap](https://operations.nfl.com/calendar-events/nfl-free-agency/nfl-salary-cap) · [NFL 2026 transaction calendar](https://media.nfl.com/content/dam/communications/football-communications/2026/news/07%2007%2026%20-%20Important%20Dates.pdf) · [NFL free-agent types](https://edge-operations.nfl.com/calendar-events/nfl-free-agency/types-of-free-agents) · [Madden 27 Franchise design](https://www.ea.com/games/madden-nfl/madden-nfl-27/news/madden-27-franchise-mode)

### Pro Basketball

**Baseline.** `/nba-front-office` and `/nba-my-career` expose an optional linked NBA Shared Season on main. Both seats draw from one 82-game world and result ledger. Classic NBA Front Office is a separate compact simulator. First audit and extend the linked mode, and check the existing multi-season branch work before adding another linked system. Its initial scope is a fictional player world. Opening ages for a dated real roster are in a separate draft. [Shared season entry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/components/nba-shared-season/NbaSharedSeasonEntry.tsx) · [Main integration #1226](https://github.com/PapiSalgueroM/ballpark-hero/pull/1226) · [Draft opening age evidence #1227](https://github.com/PapiSalgueroM/ballpark-hero/pull/1227)

**GM and coach.** Advance the existing linked fixture and payroll through offseason and year two. Add contracts and offseason rights, offers and holds, Bird rights, matching, exceptions, first and second apron constraints, tax and repeat liability, guarantees and trade structure to the same transaction ledger. Show the proposed move with named exceptions and a concrete rejection reason. Set tactical and rotation plans, matching ball handlers, defenders, bigs and closing fives to the opponent. Minutes, foul trouble, substitutions, lineups and rest must fit one game.

**Athlete.** Earn a roster role through summer, camp, two-way or developmental assignment and the rotation. Show distinct standards for wing defense, screening, creation, passing or shooting. Use possessions and actual match minutes for evaluation and load. The athlete can ask for a trade, negotiate an extension or request more time. Selection stays with the coach. Standard assignment/recall and two-way eligibility are distinct. Keep assigned developmental-player rights with the correct team and verify active-game limits from the applicable CBA.

**Test decision.** A team at an apron needs wing depth and has a two-way rookie approaching their eligibility limit. The GM can convert the player within transaction rules, renounce a hold to create room or avoid jeopardizing a future pick. As athlete, accept a lesser regular role, aim for specialist minutes or wait for market changes. Verify the contract move and minutes on both boards after reload and through season two. If and when the Cup is modeled, apply its separately assigned games and the Final's documented scoring treatment. [Current NBA CBA](https://www.nbpa.com/cba) · [NBA Cup explanation](https://www.nba.com/timberwolves/nba-cup) · [2K27 MyNBA front-office and CBA benchmark](https://newsroom.2k.com/news/nbar-2k27-mynba-answers-the-community-with-a-back-to-basics-franchise-overhaul-and-modern-cba-rules)

### Baseball

**Baseline.** `/mlb-front-office` has a 162-game regular-season layout and a targeted farm/Triple-A prospect seam. `/mlb-my-career` has position and selection pathways. The repository already has shared farm and waiver helpers and a separate options-path draft. Audit eligibility against the selected league year before integrating those helpers into the normal route. [MLB Front Office](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/pages/MlbFrontOffice.tsx) · [Existing farm logic](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/gmFarm.ts) · [Draft #1227](https://github.com/PapiSalgueroM/ballpark-hero/pull/1227)

**GM and manager.** Produce one 26-man, 40-man and minor league assignment ledger with options and option years, recalls, injured lists, service days, waivers, designated assignment, September and postseason eligibility, Rule 5 protection and club control. Model the CBA status dates, not just a season counter. The owner sets a cash tolerance. Show cash, deferred obligations, luxury-tax calculation and depth commitments separately. Build an offseason around club control, arbitration, qualified offers, international and domestic amateur acquisition with verified scope. The field manager sets lineups, platoons, pitch use, substitution, opener and bullpen decisions. Pitchers and position players consume different units of opportunity and fatigue.

**Athlete.** Progress through different levels with role-specific jobs. A starter earns and manages innings, a middle infielder competes for plate appearances against handedness and a prospect can develop secondary defense to become an everyday player. Use injury rehab and coaching assignments that can affect real playing time. A player's major-league service clock gives feedback on arbitration and free agency. Under the relevant current rule, 172 credited days are one year. Display days independently of games, and verify eligibility and exceptions with league sources.

**Test decision.** A season injuries crisis pits a short recall against using an option on a prospect and preserving future roster space. The system keeps active and reserve records correct and computes service credits and future arbitration once. Run through September, postseason eligibility, a Rule 5 decision and a full offseason. Keep the published 2026 rule set sealed. The union reported a December 2026 lockout, so a proposed next agreement is a future scenario until confirmed. [MLB service time](https://www.mlb.com/glossary/transactions/service-time) · [MLB options](https://www.mlb.com/glossary/transactions/minor-league-options) · [MLB Rule 5 Draft](https://www.mlb.com/glossary/transactions/rule-5-draft) · [MLBPA December update](https://www.mlbplayers.com/post/mlbpa-press-conference-december-2-2026) · [MLB The Show franchise benchmark](https://mlb26.manual.theshow.com/en/franchise-1.html)

### Hockey

**Baseline.** `/nhl-front-office` and `/nhl-my-career`. The classic GM schedule has 80 games. It already has trade, RFA and GM Desk features. Athlete draft paths include specialist usage and contract work. Integrate the season calendar and legal activation before expanding the narrative. [NHL Front Office](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/pages/NhlFrontOffice.tsx) · [NHL career engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nhlMyCareer.ts) · [Draft contract data #1228](https://github.com/PapiSalgueroM/ballpark-hero/pull/1228)

**GM and coach.** Plan roster and affiliate, draft rights, waivers and claim order, reserve and injured status, cap hits and current and future compliance. Track assignment and when a player can be recalled. The 2026-27 schedule is 84 games, with new CBA rules around contract limits, playoff cap and minor-league assignments. Handle the regular season and postseason calculations distinctly, including the qualifying 20 dressed players under the playoff cap rule. Keep contracts signed under older rule dates where appropriate. In competition, distinguish even strength, power play, penalty kill, time for each line and goalie starts and relief. Record deployment, shots, goals, points and penalty effects as events.

**Athlete.** Start from junior, college, overseas or draft where the athlete's rules support it. Choose development in forecheck, transition, scoring, special teams or goalie play, with pressure on ice time and availability. Choose incentives based on role and trust, playing time, affiliate opportunity and contract rights. Support healthy scratch, AHL assignment, actual AHL game, recall, waiver claim and successful third-line to special teams growth as distinct paths.

**Test decision.** A playoff club with a tight dressed cap needs a penalty killer. It can use a lower-cost forward already in the lineup or recall an eligible affiliate player with the correct assignment history. A blocked recall indicates which real condition failed and leaves the roster unchanged. Verify 84 regular contests, separate regulation/overtime points and playoff rules, cap effects, power play and penalty kill, and goalie workload across five seasons. [NHL 2026-27 schedule](https://www.nhl.com/news/nhl-stats-pack-2026-27-regular-season-schedule) · [New CBA summary](https://www.nhl.com/news/nhl-new-collective-bargaining-agreement-details) · [NHL and NHLPA 2026-27 payroll range](https://www.nhl.com/news/nhl-nhlpa-announce-team-payroll-range-for-2026-27-season) · [NHL 27 Be A Pro benchmark](https://www.ea.com/games/nhl/nhl-27/news/nhl-27-be-a-pro-deep-dive)

### College football

**Baseline.** `/cfb-dynasty` has a compact FBS world with weekly rounds, recruiting, transfer and staff paths, seat tracking and postseason logic. Its school and conference coverage is a designed subset. Use this route for management. Add the athlete perspective inside a compatible shared world after selection and eligibility can survive year rollover. [CFB engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/cfbDynasty.ts) · [Playoff boundary tests](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/cfbExpandedPlayoff.test.ts)

**Program office.** Run an offseason with high-school evaluations, camp visits, returner decisions, retention, portal priorities, staff turnover and spring position competition. Allocate finite contact hours and visits. Give recruits preferences based on geography, staff, depth, scheme, development and authorized compensation. Track signed, enrolled and academically eligible separately. Portals create open races for a player while a recruit can hold multiple interests and one effective roster commitment. Separate governing school offers, scholarship status and approved third-party NIL in the UI. Preserve eligibility accounting independent of years enrolled and make documented exceptions reviewable.

**Student-athlete.** Choose between an established program's depth chart and a smaller school's early role. Manage classes, training, camps, snaps, a season's participation budget for redshirt considerations, coach changes and the spring role forecast. Show actual decisions left to the athlete. Portal entry has a date and eligibility consequence, and no new scholarship is guaranteed. NFL evaluation is a range with feedback against role and competition. A declared prospect carries stats, position and eligibility into an optional draft pool after ID and inclusion checks. Return and withdrawal decisions use the applicable rules.

**Competition and first deep release.** Add distinct packages such as run fit and pass protection to a common contest timeline. Represent conference tiebreaks, championship games, bowl assignment and selection rules as tables. The CFP announced a 12-team 2026-27 season. NCAA lists January 4 to 13, 2027 for 2026-27 FBS transfer notification. House opt-in 105-player football limits and permitted exceptions are edition-specific, separate from the simulator's smaller quick-format roster. Beginning 2027-28 the published 24-team format gives eight teams a bye. Pin separate brackets. Implement opt-in status explicitly. The first deep season should let a team make a late eligibility or redshirt decision, roll into the portal, and see the same athlete's future role. Expand to complete schedule, conference coverage and roster ecology before grading real school parity. [CFP 2026-27 format](https://collegefootballplayoff.com/news/2026/1/23/2627-format) · [CFP 2027-28 format](https://collegefootballplayoff.com/sports/2026/11/9/24-team-format) · [NCAA portal calendar](https://www.ncaa.org/eligibility-center/transfer-rules-and-eligibility/) · [NCAA House roster legislation](https://web3.ncaa.org/lsdbi/search/proposalView?id=108635) · [NCAA NIL overview](https://www.ncaa.org/student-athletes/name-image-likeness/) · [College Football 27 Dynasty benchmark](https://www.ea.com/games/ea-sports-college-football/news/college-football-27-dynasty)

**Test decision.** A coach promised a back-up QB a path to starts. A short injury replacement stint produces enough evidence for the player to interest nearby schools, yet his participation record has redshirt implications. The user can change the future depth chart, recruit insurance or accept the risk. The athlete can compete in spring or move during a legal window. Tests track every appearance, the promise deadline, the portal reason and the destination enrolment. A five-year save has several plausible routes to success, including developing a three-star prospect and building a transfer-heavy class.

### College basketball

**Baseline.** `/cbb-dynasty` uses twenty games across ten rounds in a compact program world and a 32-team tournament, plus high-school and portal recruiting, specialties and staff. Preserve that format for users who want a fast season. Apply the larger bracket to a new full Division I ruleset with enough eligible teams to support it. [CBB engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/cbbDynasty.ts)

**Program and athlete jobs.** Set nonconference schedules with travel, home-court and tournament-resume consequences. Build rotations with role overlap, lineups, spacing and fouls. Give a small program retention and player development advantages it can compete on. Replacements include transfers, freshmen, walk-ons and returning stars. Long scout relationships improve evaluation. As a player, earn a live role in pace control, shooting, screening, creation or defense. Choose minutes today versus professional exposure later, navigate draft feedback and re-evaluate if staff changes or rotation promises fall through.

**Selection and season model.** Store automatic bids, at-large candidates, committee rankings, seed, region, site and opening-round assignment as separate stages. Build a transparent selection model with recorded opponent quality and venue effects. The 2027 NCAA men's field is 76 teams with 32 automatic qualifiers and 44 at-large teams. Twelve Opening Round games leave a 64-team First Round. Current men's transfer notification is April 6 to 20, 2027. The relevant House opt-in basketball roster limit is 15 with provision for applicable exceptions. Implement distinct conference-tournament and NCAA outcomes and show the rule edition in the bracket. The future women's competition can reuse the bracket interface and draw rules where verified, with its own rosters, calendars and pathways. [NCAA bracket announcement](https://www.ncaa.org/news/media-center-ncaa-reveals-new-76-team-bracket-for-di-mens-and-womens-basketball-championships/) · [Men's selection and bracketing](https://www.ncaa.org/championships/march-madness/selections-101/division-i-mens-basketball-championship/) · [NCAA portal calendar](https://www.ncaa.org/eligibility-center/transfer-rules-and-eligibility/) · [NCAA House roster legislation](https://web3.ncaa.org/lsdbi/search/proposalView?id=108635)

**Test decision.** A mid-major can take a hard road date and risk fatigue or obtain a home game and build confidence. Its selection profile keeps opponent and site evidence. It can still qualify through its conference tournament. The starting guard receives a transfer offer only after the valid trigger and sees whether the new rotation or a returning starter changes their choice. Verify every opening-round slot feeds exactly one first-round slot, no school appears twice, the bracket finishes, and three distinct staff/scouting policies produce viable teams over five years.

### Formula 1

**Baseline.** Main has three trivia routes and a daily dream lineup. A separate local six-race `/race-team-principal` build explored strategy over multiple races. The production target includes complete weekends, two cars, a deeper workshop and multiple seasons. Any existing code considered for this target must pass the full mode's data, rules, save and release gates. [Main registry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/data/gameRegistry.ts)

**Team Principal.** Staff choices affect engineering, scouting, race advice, pit crew performance and negotiation. Budget cash, technical cap categories and testing allocation separately. Schedule parts with lead times, reliability, spare stock, track suitability and risk. Design and manufacture decisions compete with development for next year. Set driver instructions and handle overlap and queue risk when both cars want to pit. The teams' prize and sponsor results feed next year's planned spend. Seats, options, reserve drivers, team performance, junior affiliations and owner goals generate a multi-season job market. Track forecasting; a peripheral upgrade should matter on specific circuits or under specific stresses.

**Driver Career.** Enter through a plausible feeder or reserve path, select a role and negotiate where evidence makes an offer credible. Manage simulator work, practice feedback, setup familiarity, tire behavior and effort. In a race make bounded choices about pace, energy and responding to traffic or team strategy, as sporting decisions within the race. Teammate comparison includes qualifying, completion and race pace rather than finish only. A reserve learns through testing and opportunities. An established driver can stay for team development, aim for a competitive seat or take a deal with clearer term and role.

**Competition and data.** Model practice, Sprint qualifying and Sprint where scheduled, Grand Prix qualifying and race. Version point allocation, shortened race rules, pit compounds, tires, penalties, weather, neutralization, eligible participants and classifications. GP and Sprint scoring roll into both driver and constructor standings where applicable. The announced 2027 season has 24 Grands Prix and 10 Sprints, with venue conditions carried when marked. Use the versioned FIA sporting, technical and financial regulations and independently verified lineup and DOBs. A confirmed seat or minimum public term is its own fact. Private salaries, sponsor values and internal development grades use clearly labeled models. [2027 calendar](https://corp.formula1.com/2027-calendar-announced-with-10-sprint-events/) · [FIA rules library](https://www.fia.com/regulation/category/110) · [2027 opening grid](https://www.formula1.com/en/latest/article/2027-f1-line-ups-confirmed-in-full-who-is-on-the-grid-for-next-season.4CSw0BzYUotJ459iJ8jEGX) · [What a team principal does](https://www.formula1.com/en/latest/article/explained-what-does-an-f1-team-principal-actually-do.68kVjl2LsH8m9R5pEnMb3W) · [F1 25 driver and owner career reference](https://www.ea.com/sports/news/f1-25-career-deep-dive)

**Test decision.** From three checked weekends including a Sprint and a low-passing circuit, take an early development upgrade off the critical path to fund spares and prepare both cars. At one race the driver accepts a pace target and the principal must wait to stack the second car or split the tire strategy. Match weekend receipts to each set of points and the budget. The first playable production season covers the full ordered calendar and grid. Then verify contract expiry, renewal and upgrade lead times over three years, with no duplicate seats or races and identical resume from practice through race. Assess additional feeder series against their own car, team and promotion rules.

### NASCAR

**Baseline.** `/guess-nascar-driver` and `/nascar-chain` are trivia. Build separate Driver Career and Team Owner seats when one shared series and race timeline are ready.

**Team Owner and crew.** Choose a crew chief, spotter, over-the-wall crew, manufacturer support, setup and safety reserves. A one-car shop must prioritize sponsorship, inventory, preparation time and repairs. A multi-car team coordinates agreements while its own entrants compete. At a race set practice plan and choose tires, fuel, pitting under caution, drafting and restarts within the sport's rules. Results and sponsor obligations affect which traveling and technical resources can be funded next season.

**Driver.** Start in a fictional regional/ARCA-style opportunity and progress through fill-ins, limited schedules or full-season invitations into national series. Specialize at short oval, intermediate, superspeedway or road course. Make tradeoffs around track position, drafting help, tire life and fuel until the stage or restart. A driver might choose a stable development seat or go to a faster car with fewer events. Sponsor objectives, attendance and reliability can change offers without changing the published owner point standings.

**Competition and data.** Keep the car entry, driver, standings, points, series and year distinct. A substitute can change the driver ledger without replacing the owner entry. Model cautions, stage scores, finishing order, retirements and applicable event/series exceptions. The 2026 Cup Chase uses 26 regular-season and 10 Chase races, top 16 by points, one reseed, no eliminations and no automatic berth for a race win. Version any later format against the official rule and dates. Public schedules, rosters, entrant positions and results support modeled car and driver abilities. Estimates for sponsor and shop values need clear labels, and charter rights can be added after the applicable process is documented. [NASCAR 2026 Chase rules](https://www.nascar.com/news-media/2026/08/31/the-chase-101-how-nascars-new-championship-format-works/) · [Actual crew chief fuel and draft strategy](https://www.nascar.com/news-media/2026/04/25/cup-series-2026-talladega-sunday-setup-crew-chief-preview/) · [Published 2027 schedules](https://www.nascar.com/news-media/2026/08/26/2027-nascar-schedule-confirmed-dates-tracks-for-all-three-national-series/) · [NASCAR 25 career developer diary](https://www.iracing.com/nascar-25-unveils-career-mode-in-new-developer-diary-video/)

**Test decision.** A short independent team nearing the Chase line can bank stage points or save tires and fuel for the finish. The driver gets messages from crew and spotter, while the owner still needs the repaired chassis next week. Begin with a five-race fictional campaign spanning four track types and an offseason. Full release proves the real dated calendar, stage points and reseed, separate owner result and driver standings, fill-in and late restart, and three seasons of plausible promotion, sponsorship and personnel changes.

### Tennis

**Baseline.** `/guess-tennis-player`, `/tennis-chain` and `/tennis-higher-lower` already cover player, historical results and records. Build a Tour Career and Academy Director with one dated competition for the first shared year. ATP and WTA are separately researched worlds. [Main registry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/data/gameRegistry.ts)

**Athlete.** Plan weeks around qualifying, cutoffs, commitments and withdrawal dates. Budget travel and coaching and choose whether to play an extra event, train on the next surface or rest. Skills for serve, return, movement, surface and point construction carry independently. Enter a tournament through direct entry, qualifying, wildcard or protected paths when appropriate. Compete via points, games and sets with selectable moments. Pay out earnings for supported results, book expenses once and update rankings and acceptance on the appropriate dates.

**Academy Director and coach.** Hire staff, schedule limited court and coaching time, sign and support several developing players, use skill and evidence ranges, choose development and tournament plans and negotiate which support belongs to a player. An athlete retains their own match choices, schedule assent and contracts. A coach sets preparation and approved advice, subject to the competition's real coaching restrictions where modeled. Improve the facility and reputation through development, placements and returners. Add pro coaching and agency as the director grows from local recruits to recurring tour entrants.

**Competition and data.** Pin separate ATP, WTA, ITF and Slam entry, ranking, prize and match rules. Start with singles and two surfaces. Version tiebreak, point penalties, final-set behavior, participant count and withdrawal replacement. Implement a dated ranking ledger with defense and expiry, exclusion of non-countable results and qualifying round results. The rolling ranking and current year form or race are distinct. Cover limited national events and doubles only after entry, teammate calendars and scoring pass. Published real results, rankings and DOBs support entry fields and calibrated estimates. Prize tables by edition and a modeled payout ledger both identify their own currency and status. [ATP rankings](https://www.atptour.com/en/rankings/rankings-faq) · [WTA rules](https://www.wtatennis.com/WTA-rules) · [ITF 2026 World Tennis Tour regulations](https://www.itftennis.com/media/15544/2026-wtt-regulations.pdf) · [2026 Slam rulebook](https://www.itftennis.com/media/5986/grand-slam-rulebook-2026-f.pdf) · [TopSpin created-player career](https://support.2k.com/hc/en-us/articles/28112388505235-TopSpin-2K25-Game-Modes) · [Tennis Manager academy reference](https://store.steampowered.com/app/4216650/Tennis_Manager_26/)

**Test decision.** A player whose points expire soon can take a low-cost qualifying attempt or protect recovery before a better surface. The coach proposes both based on cutoff, cash and rest. Follow the choice through acceptance, qualifying, points, earnings and next opportunity. First release gate is 8 to 12 playable weeks, at least one recorded course of year-to-year point expiry, unique draw places, tied and withdrawn entries, progression to a higher tier and reproducible play and resume. Extend through three full tour years and an academy cohort before expanding to further categories.

### Golf

**Baseline.** `/guess-the-golfer` and `/golf-higher-lower` are trivia. Build Tour Career first with a created competitor, a Caddie Career lens once round and eligibility are stable, then training and academy management. [Main registry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/data/gameRegistry.ts)

**Athlete.** Start with an amateur/qualifying or developmental entrant and build status through supported finish and exemption paths. Choose practice and travel, find caddie and coaching support, select event entries with different course characteristics and field strength. Use shot decisions relative to lie, wind, target, club and risk. Shot choices generate a result at a specific hole in a scored round. Other rounds and the field can run quickly through the same scoring ledger. Preserve cut, weather interruption, no-cut field, tied placement, playoff and withdrawal differences.

**Caddie and coach.** A caddie helps plan the round, advises on club, target and intended risk, and maintains trust. The golfer decides and records the stroke. A coach managing a small group allocates finite time, training and travel resources, recruits clients or prospects and weighs staff commitments against the price of helping a developmental player. Golf's multi-season management loop follows careers and entries without club trades. Equipment changes should trade off fit and preparation under the world rules.

**Competition and data.** Pin qualifying, entry categories, cut and point rules for a confirmed tour year. Keep career earnings, season points, world ranking, tour status and entry priority separate. Model Q-School and Korn Ferry as applicable. Add LPGA and Epson in an independently sourced pack. The PGA Tour has announced a Championship and Challenger structure and a connected developmental system for 2028. Build it as a dated rules edition when its entry and rollover checks are ready. Public measurements and results can calibrate estimates. Use original course models and lower claimed scope if a real course and scoring dataset is unavailable. [PGA Tour eligibility](https://www.pgatour.com/eligibility) · [Korn Ferry Tour points](https://www.pgatour.com/korn-ferry-tour/pointslist/overview) · [2028 structure announcement](https://www.pgatour.com/article/news/latest/2026/11/16/future-competitions-committee-completes-competitive-model-with-inclusion-of-developmental-system) · [LPGA Race to the CME Globe](https://www.lpga.com/stats-and-rankings/race-to-cme-globe) · [USGA player and caddie rules](https://www.usga.org/content/usga/home-page/custom-search-pages/rules/2019-golf-rules-and-interpretations/pe-rule-10.html) · [2K25 golf career benchmark](https://support.2k.com/hc/en-us/articles/38456619523987-PGA-TOUR-2K25-Game-Modes)

**Test decision.** An entrant close to the cut with low travel funds can play conservatively for the weekend or aim for a risky birdie to make position, with the caddie giving reasoned advice and the player controlling the decision. Demonstrate qualifying, three multi-day events, a cut, money earned and a next-year category decision. Then verify three seasons, tee and scoring integrity, ties and playoffs, withdraw economy, a failed-card return route, course and stroke-specific choices, and independent world-ranking and points changes.

### Aussie Rules

**Baseline.** `/aussie-rules-manager` includes clubs, rounds, multi-year list movement, draft and a current wildcard preset alongside a classic top-eight format. Use its player list, eligibility and ladder. Put an athlete job on the same contest and movement ledger once the deeper club rules are established. [Manager engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/aussieRulesManager.ts) · [Format sources and presets](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/aussieRulesFormat.ts)

**Club list manager and senior coach.** Represent senior and rookie lists and documented list dates. Keep trade compensation, free-agent status, rookie elevation, price and future pick ownership distinct. Treat National Draft, Rookie Draft and permitted replacement windows as different intake mechanisms. Model father-son and academy rights as conditional bids with season-specific point rules. Give coaches zones, forward pressure, controllable matchups, ruck share, kick-in plans, fatigue and bench selection. Feed tactical quality into inside-50 attempts and conversion. Track goals and behinds, disposal/contest contributions, marks and hit-outs in context.

**Athlete.** Choose talent pathway, draft nomination, second-tier or rookie fallback, and role at a club. Build from VFL/SANFL/WAFL or comparable pathway evidence when supported by the selected world. Place planned ruck minutes, team structure, match fitness and specialist instruction in the selection logic. A swing player can seek a new role or club while list commitment, medical readiness and development opportunities change independently. Allow mature-age players to reach the senior list and retired players to move into recruiting or coaching.

**Rule and finance depth.** In the 2026 format ladder spots 7 and 10 meet, as do 8 and 9, with the top six through. Use the AFL's documented post-wildcard ranking for the next bracket. Pin the classic structure for older saves. From the 2026 draft, some concession bids use tighter pick matching and adjusted values. Encode total player payments, additional services agreements, published rookie/senior floors, and category-specific balances separately. Player wages are shown only under the factual standards below. [AFL wildcard and re-ranking](https://www.afl.com.au/news/1589531/what-is-wildcard-round-and-how-does-it-work-rankings-system-explained-finals-history-and-more/) · [AFL movement changes](https://www.afl.com.au/news/1508240) · [AFL free agency](https://www.afl.com.au/about-afl/free-agency) · [AFL and AFLW CBA](https://www.aflplayers.com.au/wp-content/uploads/2023/10/2023-2027-AFL-and-AFLW-CBA-MASTER-LONG-FORM-FINAL-DISTRIBUTION-VERSION.pdf)

**Test decision.** A rebuilding club can use valuable picks to match an eligible academy bid or keep two picks for needed positions. Both options affect its cash and future board. The rookie can earn a spot by meeting a contested-ball role in reserve matches, then face different selection incentives in wildcard week. Test a 10th-placed club winning its wildcard and reseeding correctly, a traded pick used once, and a promotion posting to the right list and payment category. Scale to five years with viable recruiting, retention, draft and tactical strategies.

### Rugby League

**Baseline.** `/nrl-team-manager` already has a multi-season tour with starting 13, role compatibility, bench, recruitment, finances, preparation, pathway decisions, judiciary and representative modules. Existing NRL Origin and international code supplies a bridge into representative selection. Read the configured model for a save before applying a 2027 expansion or on-field rule. [Match and roster engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nrlManager.ts) · [Career engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nrlCareer.ts) · [Origin](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nrlOrigin.ts) · [International module](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/nrlWorldCup.ts)

**Club management.** Track Top 30 and supplementary registration, recruitment deadlines, cap reserve, covered benefits, exemptions, retention and availability. Let staff propose domestic pathway call-ups. Distinguish active availability from judiciary, representative duty and medical clearance. Build a set-based game around field position, completion rate, ruck speed, kick chase, tackle number and fatigue. The bench plan prioritizes a fresh middle, replacement hooker or injury cover. The 2026 ARLC change permits up to eight interchanges using up to four of six named bench players. Store restarts and interchange rules by season and competition.

**Athlete.** Enter from the junior system or reserve grade and compete for a role opening. A halfback can build kick placement and organization. A middle forward spends preparation on repeat efforts and tackling technique. A utility has more coverage but fewer guaranteed high-quality reps. Retention considers club role, contract, pathway quality and representative opportunities. Eligibility for club selection, State of Origin or national teams belongs to separate rules. Representative commitments affect fatigue, travel and domestic availability.

**Expansion and finance.** The NRL publishes a 2027 base Top 30 cap of AUD 11.7 million and AUD 12.1 million including the named vehicle and veteran/developed allowances. Treat those as distinct categories and measure the club under each. The Top 30 thresholds and signing deadlines change the roster state. Perth's entry in 2027 should use the dated 18-club rules and actual opening terms where verifiable. Full expansion draft logic would be grounded in an actual applicable process. Recruitment in a fictional expansion can use published offers and pathways as its modeled rules. [Official salary cap table](https://www.nrl.com/operations/integrity/salary-cap/) · [NRL and NRLW CBA](https://www.rlpa.com.au/the-cba/) · [ARLC interchange and restarts](https://www.nrl.com/news/2026/02/04/arlc-confirms-2026-on-field-rule-changes-following-extensive-consultation/) · [Perth expansion](https://www.nrl.com/news/2025/05/08/arlc-reaches-historic-agreement-with-wa-government-for-18th-team/)

**Test decision.** The club loses a starting forward to representative duty and has a ready supplementary player, one roster slot and a contract deadline. Promote with a legal cap charge, shift a utility temporarily or sign outside help. During the match, preserve one interchange in case the middle tires. Verify roster and match effects in the player and club views, rep eligibility and return, cap charging once, and academy development over five seasons.

### Boxing and MMA

**Baseline.** `/fight-career`, `/fight-gym` and `/fight-promoter` supply distinct role entries. The current career has money, camp, matchmaking, rivalry and wear, and the promoter has events, attendance and booking. The source shows a boxing-oriented career scoring foundation. Audit `/cage-clash` as a separate action game with its own mechanics. Bring the three management roles together after establishing two distinct simulated rulebooks and a shared booking and result ledger. [Career engine](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/fightCareer.ts) · [Gym](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/fightGym.ts) · [Promoter](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/lib/fightPromoter.ts)

**Athlete and gym.** Boxing has rounds, clean scoring events, defense, pacing, corner adjustments, judge cards and commission status. MMA has different divisions and scoring, with standing, clinch and grappling phases represented as abstract sport states, strike/grapple effectiveness and round decisions. Give both careers camp time, travel costs, opponent scouting, contract terms, substitution offers, mandated eligibility and division decisions. A gym allocates coach attention across several fighters, overlaps camps, changes fee or purse share, and balances health clearance against business costs. All medical status in generated saves follows game rules and fictional staff. Present it as eligibility or recovery progress and avoid turning it into a real conditioning or treatment guide.

**Promoter and sanctioning.** Reserve a date and venue, validate both fighters and their weights, hold the purse, record bout contract and cancellation terms, fill card slots under budget and manage competition from rival events. Build original promotion rankings with a traceable contender and title calendar. Treat pro boxing sanctioning organizations and regional titles, professional MMA promotions and commission rules, and Olympic boxing federation selection as different domains. Handle rematches, interim-title conditions, draws, cancellations and reschedules explicitly. Use fiction for booking drama and generated fighter records. Verify public historical bout dates and official records if used in puzzle or roster facts. [Association of Boxing Commissions unified rules](https://www.abcboxing.com/unified-rules/) · [MMA scoring clarification](https://www.abcboxing.com/wp-content/uploads/2025/08/ABC-MMA-Scoring-Criteira-Clarification-7.2025.pdf) · [World Boxing LA28 qualifications](https://worldboxing.org/competitions/la28-olympics/) · [Undisputed career reference](https://www.playundisputed.com/news/career-mode-and-character-creator) · [UFC 6 career reference](https://www.ea.com/sports/news/ufc-6-game-modes-deep-dive)

**Test decision.** A booked opponent becomes unavailable. The replacement changes draw, eligibility, expected purse and camp time. The boxer can decline, negotiate, or take a sanctioned fallback. The commission eligibility, replacement purse, new gate estimate, record and training state can be followed through all three jobs. Run two seasons from local events to credible contender, then five with contract expiry, promotion rivalry, vacancies, recoveries and financial swings. Include supported split decisions and point deductions in boxing and rule-specific judging and outcomes in MMA.

### World and Olympic Games

**Baseline.** `/olympics` is the Medal Games athlete puzzle. `/hall-of-champions`, `/idle-arena` and other multi-sport games are distinct modes. Lower-risk new simulation entry is an athletics-focused career plus national-team high performance director, then add federations one by one. Keep domestic sport, championship, team quota, federation nomination and Olympic entry records independent. [World category in game registry](https://github.com/PapiSalgueroM/ballpark-hero/blob/43c9a14c6/src/data/gameRegistry.ts)

**Athlete and federation.** A sprinter, jumper or endurance athlete sets a season peak, races at different meet levels, uses training and travel weeks, meets entry requirements and competes at national trials. A coach or national director assigns coaching and medical support, distributes a budget across event groups, chooses camps and eligible relay athletes, and publishes selection criteria before trials. A sponsor or grant can make a long qualification campaign affordable. A team manager works with published quotas and can enter, decline or nominate alternates on deadlines. Above all, a single good result can be eligible for rankings, meet entry or national selection by different rules.

**Cycle and scoring.** For athletics, pin the specific qualification period, event standard, rankings score and competing field, permissible results such as wind conditions, national quotas and final confirmation for an Olympic cycle. Support indoor and outdoor seasons, continental championships where meaningful, Worlds, qualifying and heats through finals. Build qualification charts that show the next way to gain eligibility. An athlete meets a time, the ranking may qualify another athlete, and the federation makes a separate selection subject to quota. Later add swimming with lanes/heats and time standards, distinct technical event scoring and team sports through those sports' existing international engines. New sports require their own governing federation rules and adapters before release. [IOC qualification systems](https://www.olympics.com/ioc/news/first-qualification-systems-for-la28-approved?displayAsWebView=true) · [World Athletics LA28 event windows and standards](https://worldathletics.org/download/download?filename=39f40a8d-3d15-4743-9222-6538a86f56cf.pdf&urlslug=LA28+qualification+system+and+entry+standards) · [World Athletics rules for overall rankings](https://worldathletics.org/world-ranking-rules/overall-rankings-2026)

**Test decision.** A sprinter near the ranking cutoff can target strong opponents at a travel-heavy meet or peak for trials, with the ranking window, eligibility and qualifying standard shown up front. A director chooses a reserve for a relay whose qualification and selection are separate from individual entries. Replay an entire four-year cycle, verify the qualifying result survives rewind or update, and continue into a second cycle with retirements, age-group development and qualification against changed rules.

## Named rulesets and checklists

Each title is the label a user should see on setup, history and save info. The identifier is a planned stable save value. Preserve existing named or legacy formats when adding these options. A checked item means the complete behavior described here has a linked test and a verified playthrough, even when pieces are already on main. Keep progress and retest notes under the item as rounds land. The [sport chapters](#sport-by-sport-plan) give the rule sources and decision scenarios for these acceptance lists.

### Soccer checklist

**Premier League 2026-27, 38 matches** · `soccer-premier-league-2026-27`. Other countries, historical leagues and UEFA competitions use their own packs.

- [ ] Negotiate salary, duration, bonuses, transfer fees, installments and loan clauses. Test accounting, domestic squad eligibility and continental sustainability at their deadlines.
  - [x] Seed published opening terms for 36 permanent players and the distinct loan and parent dates for Ronald Araújo in `club-contracts-2026-v1`. Mark unpublished opening ends, keep wages labeled as estimates, and carry signed deals and expiry decisions through job changes and saves. [Opening contract audit](audits/SOCCER-OPENING-CONTRACTS-2026-12-09.md)
  - [ ] Expand verified contract and loan coverage to every club. Add sourced clause exercise, pre-contract rules and deliberate AI renewal, expiry and free-agency decisions.

- [ ] Recruit for a logged role and evidence range. Let dated interest, bids, rivals, registrations, loans and free agents compete for it until the player signs or the window closes.
- [ ] Prepare, rotate and give instructions over three fixtures, with actual match events and a post-match receipt. Use the player's minutes and role to settle selection feedback.
  - [x] In a new Soccer Career, train or recover before the coach picks the squad across the first three played Premier League fixtures. Make a decision at an actual minute on the pitch, track how the coach responds and keep the three receipts with the played season. Older saves retain their original format.
  - [x] Pin played Premier League scoring separately as `played-premier-league-scoring-2026-v1`. It applies to later played seasons in the same career. Use the audited September 2026 United squad for the opening depth chart, with verified ages and labeled game ratings. [Manchester United opening squad audit](audits/MAN-UNITED-SOCCER-CAREER-OPENING-2026-12-09.md)
  - [ ] Extend role decisions and the selection model through a full season, and connect both to the dated availability, named league scorers and actual squad pool.
- [ ] Tie position-specific training, physical load, rehab, recovery, aging, morale and squad chemistry to role performance and future availability.
  - [x] Pin managed Premier League match injury recovery to calendar dates, show expected returns, and test availability and duration with 1,000 seasons plus an independent sample. [Managed injury comparison](audits/SOCCER-REALISM-2026-12-09.md#managed-premier-league-match-availability)
  - [x] Track league match availability and rotation for Premier League rivals. The opponent's team sheet drives kickoff and the record book, and a 1,000-season sample measures lineup changes, match minutes and time loss. [Opponent selection comparison](audits/SOCCER-AI-SELECTION-2026-12-09.md)
  - [ ] Add verified reserve depth and compare training, other competitions and wider workload with observations at their own exposure.
    - [x] Verify a dated opening reserve pack and managed call-up path. Keep match decisions, temporary playing registration and canonical player records in agreement across saves. [Opening reserves audit](audits/PREMIER-LEAGUE-OPENING-RESERVES-2026-12-09.md) · [1,000-season comparison](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48298567882/job/148288315454)
- [ ] Take an academy player through training, loan or reserve appearances, evaluation and first-team competition.
- [ ] Finish a season with financial, owner and supporter objectives, action-based media, job offers, discipline and sensible exits.
- [ ] Keep team, player, standings, awards, legacy and retired-to-manager histories aligned over at least ten seasons.
- [ ] Show rivals conserving money and competing for registrations, minutes and targets, with a proactive AI capable of pressuring a bad lineup or transfer.

December 9 progress. Arsenal's 25 opening records were audited, and the shared roster repair applies to Club Manager and Soccer Career. Manchester City's 22 audited records cover the Club Manager opening, including five corrected ages. The named Premier League scoring and managed match availability editions passed the season comparison. [Arsenal record audit](audits/ARSENAL-OPENING-2026-12-09.md) · [Manchester City record audit](audits/MANCHESTER-CITY-OPENING-2026-12-09.md) · [Premier League simulation record](audits/SOCCER-REALISM-2026-12-09.md)

### NFL checklist

**NFL 2026, 17 games in 18 weeks** · `nfl-2026-17x18`.

- [ ] Reconcile current and future cap, cash, guarantees, prorated bonus, dead cap, tags and fifth-year options.
- [ ] Draft and trade from a positional scouting brief, manage waivers, IR, practice squad and game-day elevations at real deadlines.
- [ ] Set depth charts, personnel packages, special teams, matchup counters and plays in eligible situations. Grades use the actual snaps.
- [ ] Grow skills and roles through camp and weekly reps, with rehab, aging, fatigue, morale and unit cohesion affecting opportunity.
- [ ] Run combine, draft, undrafted invite, practice squad, injury cover and promotion to the active roster.
- [ ] Track ownership spending, staff goals, pressure, locker room, media and jobs through a draft and a failed season.
- [ ] Track weekly results, stat leaders, awards, Hall of Fame and staff/athlete career histories through ten seasons.
- [ ] Make contenders, cap-stressed teams and rebuilders price picks and veterans differently and adapt personnel to the matchup.

### NBA checklist

**NBA 2026-27, 82 regular-season games** · `nba-2026-27-82`. Includes separately dated Cup rules if enabled.

- [ ] Test contract options, incentives, cap holds, Bird rights, exceptions, trade matching, tax and both apron boundaries with visible reasons.
- [ ] Audit draft, trade protection and rollovers, waivers, free agency, assignment, recall and conversion through one ledger.
- [ ] Have opening five, role, matchup, substitutions, minutes, fouls and closeout groups produce consistent boxes and selection.
- [ ] Connect load, rehab, aging, playing chemistry, development and coach trust to the rotation and next week's opportunities.
- [ ] Verify summer, camp, draft, G League and two-way paths with exact standard and two-way slots and rights.
- [ ] Tie the owner, staff and fans to spending, draft commitments, promises, performance and job changes. Media uses game events and original voices.
- [ ] Link player and team playoffs, awards, history and eventual Hall of Fame through season rollover and ten saved years.
- [ ] Give small, contending and rebuilding clubs different roster and retention priorities. Make legal AI rotations exploit an obvious matchup weakness.

### MLB checklist

**MLB 2026, 162 games under the 2022-26 CBA** · `mlb-2026-162`. Future labor rules are confirmed before adopting a future pack.

- [ ] Show salary, bonuses, club control, arbitration, eligible free agency, deferred cash and CBT separately.
- [ ] Implement draft, trade, protection, waivers, options, recalls, 26/40-man eligibility and service time with official target cases.
- [ ] Resolve lineup/platoon, defensive substitutions, baserunning, rotation, bullpen selection and workload against actual play events.
- [ ] Develop tools and role fit with aging, injuries, playing form, team morale and staff continuity. Roster decisions react to the available replacement.
- [ ] Take prospects through amateur, draft/international and multiple affiliate levels, rehab assignment and major-league call-up.
- [ ] Set owner budgets, staff and job targets. Derive local interest, fan reaction and gate effects from actual results and promised spending.
- [ ] Record pennant race, playoffs, awards, records, Hall of Fame and service histories through ten seasons.
- [ ] Distinguish spreading service and prospect opportunity from buying immediate contention. Make AI use the same roster and cash constraints.

### NHL checklist

**NHL 2026-27, 84 games** · `nhl-2026-27-84`. Apply contract terms and the playoff cap by applicable date.

- [ ] Calculate cap hits, trade retention, earlier and new term limits, injured roster exceptions and playoff compliance for the 20 dressed players.
- [ ] Cover scouting, draft rights, RFA and UFA, no-move terms, waivers, actual affiliate appearance, recall and deadline trade.
- [ ] Track even strength, power play, penalty kill, shifts, faceoffs, an extra attacker, goalie rest and eligible substitutions in the matchup.
- [ ] Develop skating and role skills, goalie adaptation, rehab, load, aging, line chemistry and coach trust.
- [ ] Follow junior, college, international and affiliate prospects to lawful professional assignment and recall.
- [ ] Manage owner spending, cap direction, staff, player/fan expectations, media and job reviews over multiple seasons.
- [ ] Carry standings, playoff series, team and individual awards, records and Hall of Fame candidacy through ten saves.
- [ ] Test contender and rebuild price differences, goalie competition, matchup adjustments, and one case where an AI club exploits an inadequate special-teams unit.

### College football checklist

**FBS 2026-27, 12-team CFP** · `cfb-fbs-2026-27-cfp12`. Separate **FBS 2027-28, 24-team CFP** · `cfb-fbs-2027-28-cfp24`.

- [ ] Account for scholarship, institutional benefits and compliant third-party NIL by opt-in and year. Track promises and nonfinancial conditions.
- [ ] Allocate evaluations, visits and offers, sign and enroll, manage retention and the transfer portal and plausibly evaluate pro interest.
- [ ] Coordinate eligible personnel, play packages, conference slate, championship game, bowl and bracket under the selected pack.
- [ ] Track credits/eligibility, redshirt participation, drills, role growth and regression, recovery, morale and unit chemistry.
- [ ] Carry high school, junior college or walk-on intake through roster status, competition and optional pro draft handoff.
- [ ] Make staff markets, athletic director expectations, program resources, fan/media pressure and viable coaching jobs react to the season.
- [ ] Preserve honors, school and player records, championship history and eligibility across ten seasons.
- [ ] Make AI recruit and use athletes by need and role, react to coach changes, and build different schemes with legal roster coverage.

### College basketball checklist

**Division I men's basketball 2026-27, 76-team NCAA tournament** · `cbb-d1m-2026-27-76`. Keep Classic 32 as its own quick format.

- [ ] Account for roster limit, organized benefits, compliant NIL and visits separately. Verify each offer and retention deadline.
- [ ] Scout and recruit high school and transfers, give a dated declaration and withdrawal path through applicable pro rules.
- [ ] Track rotation, pace, shot profile, fouls, venue, conference bids, at-large decisions and seed movement.
- [ ] Build role and minutes from development, workload, injury recovery, aging within the college timeline, chemistry and coach trust.
- [ ] Support young prospect, transfer, walk-on and returning player paths from enrollment through graduation or pro development.
- [ ] Give small and large programs distinct scheduling, staff, revenue, director, fan, media and job pressure.
- [ ] Preserve bid, bracket, coach, player and school histories and honors across ten seasons.
- [ ] Verify AI recruitment and bench policies fit player role and resource constraints, and can adapt to work against a strong opponent.

### Formula 1 checklist

**FIA Formula 1 2027, 24 Grands Prix and 10 Sprints** · `f1-2027-24-10`.

- [ ] Record race seat, expiry and optional terms, wages where disclosed, R&D cap buckets, testing limits and cash budgets separately.
- [ ] Scout and sign drivers, engineers and staff, with reserve duties, junior movement and team-to-team competition.
- [ ] Run sessions, two-car tactical risk, tire/fuel rules, ordered pit sequences, weather, race control, penalties and classification.
- [ ] Build driving and setup feedback, consistency, skills and age curves, readiness, team/teammate trust and recovery.
- [ ] Model feeder steps and reserve eligibility before seat offers, with opportunities for promotion based on results plus available seats.
- [ ] Sequence design and build costs, spare parts, sponsors, owner and fans, staff pressure, media and team jobs.
- [ ] Keep driver and constructor points, race history, records, awards and career dossiers through ten seasons.
- [ ] Have AI optimize for its two drivers, workshop capacity and resource constraints, then punish a strategically poor pit or upgrade decision.

### NASCAR checklist

**NASCAR Cup 2026, 36 races and top-16 Chase** · `nascar-cup-2026-chase16`.

- [ ] Model seat and operating agreements, sponsors and repair costs with dated published rules and labeled finance.
- [ ] Scout crew and drivers, negotiate full or part-time entry, substitutions and manufacturer support.
- [ ] Simulate stage points, draft, lines, fuel, tire choice, cautions and restarts using track type and the relevant series pack.
- [ ] Develop crew and driver strengths, track adaptation, fatigue and recovery, aging, trust and crew chemistry.
- [ ] Build fictional regional starts and verified lower-series structures through national-series invitations and Cup.
- [ ] Make finances, scheduling pressure, sponsor goals, owner confidence, fan interest, media and staff jobs affect the garage.
- [ ] Record driver/owner points separately, full Chase, awards, race records and long careers.
- [ ] Test AI draft partners, pit timing, race risk, retirements and spending across well-funded and independent teams.

### Tennis checklist

**ATP singles 2026, rolling 52-week ranking** · `tennis-atp-singles-2026`. WTA, ITF and Slam stages use distinct packs.

- [ ] Keep coaches, support contracts, prize pools, actual cash and sponsor estimates in separate records.
- [ ] Scout players and staff, enter events through eligible qualifying, direct, wildcard or protected status and handle withdrawals.
- [ ] Resolve matches with correct points, games, sets, fatigue, surface, live point plans and permitted coaching.
- [ ] Make training, aging, recovery, injuries, readiness, confidence and team fit change match and schedule options.
- [ ] Grow academy athletes into lower-tier events and tours with actual acceptance and weekly competition.
- [ ] Budget coaching, facilities, travel, staff roles, sponsor and supporter interest, media and director retention.
- [ ] Store championships, rankings, defense/expiry, earning and athlete/academy histories through ten seasons.
- [ ] Let AI players choose events by competitive need, points, travel and readiness. Require distinct matchup and surface tactics.

### Golf checklist

**PGA Tour 2026, FedExCup and tour status** · `golf-pga-2026`. 2028 two-series, LPGA and developmental tours get separate packs.

- [ ] Track caddie and coaching agreements, sponsor commitments, earnings, travel, entry costs and dated prize rules.
- [ ] Evaluate talent, staff, sponsorship and caddie placement, and use actual qualifying, exemptions and priority dates.
- [ ] Resolve hole decisions, scoring, ties, cuts, withdrawals, no-cut fields and playoffs with golfer/caddie authority respected.
- [ ] Model progress and aging by skills, form, load, recovery, injury availability and chemistry with a coach/caddie.
- [ ] Run amateur, Q-School and developmental pathways with specific tour entry and card changes.
- [ ] Manage coaching or support operations with course preparation limits, sponsor priorities, media, fan/supporter goals and jobs.
- [ ] Carry player records, majors, season points, world rank, earnings and status across ten seasons.
- [ ] Have AI select course fits, target points and use risk differently when competing, making the cut or protecting status.

### Aussie Rules checklist

**AFL 2026, 18 clubs and top-10 wildcard finals** · `afl-2026-wildcard`. Keep Classic Final Eight separate.

- [ ] Track total player payments, additional services and minimums; distinguish senior/rookie contracts and options.
- [ ] Resolve restricted and unrestricted free agents, list dates, draft, traded picks, father-son and academy bidding.
- [ ] Set match units, ruck share, zones, marks, pressure and scoring entries; use actual wildcard re-ranking.
- [ ] Feed reserves, conditioning, workload, aging, injury and role/bench chemistry into playing time.
- [ ] Support academies, juniors, state leagues, rookie elevation and mature-age recruit paths.
- [ ] Use owner and board budgets, staff, fan/media reactions and coach reviews to affect the next roster cycle.
- [ ] Preserve ladder, final series, club/athlete awards and records through ten seasons.
- [ ] Give AI clubs different ruck and list needs, draft investment and rebuilding strategies with actual opportunity costs.

### Rugby League checklist

**NRL 2026, 17 clubs with top-eight finals** · `nrl-2026-17`. **NRL 2027, 18 clubs with Perth** · `nrl-2027-18`.

- [ ] Validate Top 30 and supplementary contracts, included benefits, deadlines, allowances and distinct cap categories.
- [ ] Scout, recruit, extend, promote and release from local pathways, representative pools and club contracts.
- [ ] Manage starting 13, interchange, completion, kicks, ruck, discipline and field position under the dated match laws.
- [ ] Develop specialists, younger talent and utility players through reps, fatigue, injury, regression and team chemistry.
- [ ] Connect junior and reserve grade to first-grade debuts and verified representative eligibility and return.
- [ ] Track revenues, staff, player promises, board, supporter and media pressure and job gaps.
- [ ] Archive domestic and representative records, finals, honors and linked careers over ten seasons.
- [ ] Let AI target position balance, cap reserves and set tactics, and adjust when injuries or Origin change their team.

### Boxing checklist

**Professional Boxing 2026, commission and sanction settings** · `boxing-pro-abc-2026`. Local rule and approval source is part of the save.

- [ ] Track bout agreements, purses, cancellation, options, fees and cost clearly.
- [ ] Evaluate public or generated bout history, scout style and eligibility, book, cancel and replace a fighter lawfully.
- [ ] Score rounds, manage corner decisions, judge cards, deductions and stoppages under the selected commission rules.
- [ ] Model camp, age and readiness, training and accumulated wear, clearance and coach relationships in the fictional world.
- [ ] Progress from amateur, developmental and regional opportunities to ranked opposition and titles.
- [ ] Run venue and card budgets, fees, attendance, gym/promoter goals, fans, press and staff security.
- [ ] Track divisions, titles, defenses, judging, wins and long-term records across athlete, gym and promoter.
- [ ] Give opponents bounded match and booking behavior by style, risk, money, opportunity and eligibility.

### MMA checklist

**Professional MMA 2026, ABC Unified Rules and commission settings** · `mma-pro-unified-2026`.

- [ ] Track bout and promotion agreements, earnings, costs, renewals, conditional offers and jurisdictional eligibility.
- [ ] Scout prospects and camp fit, matchmake, sign and fill card vacancies.
- [ ] Score the MMA phases and round criteria, point deductions, stoppages, submissions and decisions under verified rules.
- [ ] Let targeted practice, age, readiness, injury/recovery and gym relationships change effective skill and opportunity.
- [ ] Develop regional and prospect references into eligible contender and title fights.
- [ ] Balance card and gym finances, staff effort, public interest, athlete and promoter objectives, and job stability.
- [ ] Keep rankings, division changes, title and athlete records over ten simulated years.
- [ ] Test AI opponent strategy, matchmaking, availability, rival event timing and consequences of poor contract or camp decisions.

### World and Olympic Games checklist

**LA28 athletics qualification and meet rules, 2025-28 cycle** · `world-athletics-la28`. Each additional discipline requires its own rules, source proof and same coverage.

- [ ] Budget published limits, athlete support grants, entry funding, sponsorship and fictional compensation where needed.
- [ ] Evaluate regional talent and performances, choose trials, apply quotas and handle nomination, reserve and entry rules.
- [ ] Run preparation and selection, wind/result eligibility, lanes or attempts, heats, finals and relay order as applicable.
- [ ] Pace development, fitness, age, recovery, injuries, trust in coaches and role/relay chemistry across seasons.
- [ ] Take age-group athletes through club, domestic meet, national team selection and international meets.
- [ ] Give federations and national directors budgets and selection policies, grants, staff accountability, press and supporter expectations.
- [ ] Track personal bests, qualification, official and in-save result categories, medals and personnel through two Olympic cycles and ten seasons.
- [ ] Model competitor calendars and athlete entry, national selection approaches, relay and peak strategy, and adaptation to a missed qualifying mark.

## Real ages, contracts, rankings and ratings

| Field | Source and storage plan | What a player sees |
| --- | --- | --- |
| Player identity and age | Stable internal ID, external identifiers, name variants, date of birth, date precision, two independent corroborations and a dated snapshot. Derive age against the save's as-of date and actual birthday. Freeze historical age and keep imported opening facts attached to their snapshot. | Opening age and reference date. If only a year is verified, show that precision or omit age. |
| Club, team, program or seat | Record membership or appearance dates, the assignment type, status, effective date and entity ID. Distinguish signed, announced, conditional and officially registered. Cross-check a league, team or tour reference with a truly independent source. | Dated membership, data coverage and whether a future assignment is only announced. |
| Contract term and money | Each field has its own source set, scope, unit and classification. Store base salary, paid cash by year, guaranteed amounts, signing and performance bonuses, team/player options, deferrals, tax/cap charge and reserve rights separately where relevant. A guarantee can apply on one date and an option on another. | Confirmed term where two sources agree. Dates and published terms transfer into opening rights. Undisclosed wage remains undisclosed. A budget can model a cost and show it as a simulation amount. |
| Real stats and rankings | Record season/date, competition, stat definition, unit, population and source references. Official ranking, world ranking score, points, money list and game rating are separate. Capture discrepancies and rule definitions before adopting a dataset. | A date and metric name. The profile can show a real observation beside an explicitly modeled rating. |
| Ability and potential | Version a DoUKnowBall model per sport/position and use permitted, dated observations. Shrink early estimates toward role and league baselines. Include measurement uncertainty and recency. Separate opponent/context impact, real evidence, underlying fictional growth and temporary form. | Skills and fit support decisions even when the game shows a simple overall. A scout range narrows through play. “Model estimate” labels calibrated sporting abilities where no real universal rating exists. |
| Fictional futures | Use separate identity namespaces and an event journal for generated athletes, awards, results, contracts and character stories. Pin fiction state to the save. Audit all real-name narrative surfaces before opening a historical/current scenario. | “In this save” for simulated future events. A fact card can still link the verified opening data. |

**Source intake.** For a feed or manually assembled group, record season coverage, fields, identifiers, access and commercial redistribution terms. A public leaderboard, club announcement, player tracker, ranking, game roster or tour feed may have publication and reuse conditions. Verify them before copying a dataset. Prefer provider-maintained documents for rules and results, published releases for membership and terms, and the repo's current evidence receipts where usable. A single wire article syndicated twice counts as one source. Two numbers can be accurate for different purposes, such as Shohei Ohtani's reported annual cash and competitive-balance-tax cost. Reconcile the meaning before displaying either. [MLB explanation of deferrals](https://www.mlb.com/news/shohei-ohtani-dodgers-deal-deferrals-explained) · [Cowboys contract restructure release](https://www.dallascowboys.com/news/dak-prescott-s-contract-among-cowboys-restructures-before-free-agency)

**Release evidence.** For each opening roster, publish field coverage and as-of date in the internal audit. A modern scenario needs a competition-complete grid or team group for the level it claims and enough verified positions/roles to field legal teams. List unresolved terms and any missing roster regions explicitly. Use the established partial-data convention where applicable. Import corrections into a new snapshot. Open saves hold their facts and simulation results. Do not use a guessed expiry to trigger an exit, a league minimum as a real wage, a termination or declined option as an assumption, or an official game attribute database as a generic ratings feed.

## Build order and release criteria

1. **Soccer first, through the full checklist.** Fix known opening roster truth or material simulation failures first. Establish a reference three-fixture plan in Club Manager, then the player selection chapter in Soccer Career. Finish the existing finance, squad, match, staff, pathways, AI and saved history work against the checklist. The first club loop can be played independently. Link roles and markets after their outcomes and saves are individually reliable. Finish Soccer's next applicable acceptance item before starting feature work for another sport.
2. **NFL.** Make a complete weekly personnel, preparation and calendar system, then the dated offseason cap and rights ledger. Finish athlete opportunity, coaching, opposition behavior and long-save checks.
3. **NBA.** Extend the linked 82-game season through offseason and carry actual second-year rights and payroll. Audit existing branch work before further simulation design. Finish the NBA checklist.
4. **MLB.** Bring active, reserve, minor, service and options transactions under one dated operating season. Finish genuine farm and draft cycles, role development, opposition AI and long saves using confirmed rules.
5. **NHL.** Deliver a named 84-game calendar with a rule-accurate roster and affiliate flow, then connect shift roles, goalie workload, playoff payroll and headless history.
6. **Remaining sports, one at a time by player traffic.** For each eligible sport, aggregate 28-day Search Console clicks across canonical game routes and compare with the period's direct pageviews and available game-start counts. Use game starts and all-channel pageviews to resolve ties or search bias. Exclude home, redirect and sport navigation pages. Use the most recent complete ranking to choose the next sport, and document date, routes and totals. Courses, tours, feeder series and Olympic disciplines each require their own rule evidence.

The authenticated host analytics for November 9 to December 8, 2026 show 237,893 total pageviews, including 54,574 on Soccer Career and 22,609 on Club Manager. These two routes account for 32.4 percent of measured pageviews. NBA My Career had 4,412, NFL My Career 2,964 and MLB My Career 2,133. The API returned only the ten leading pages. These counts ground the Soccer priority. A complete fresh Search Console ranking was unavailable in this review, so ranks for the remaining sports after NHL are pending a qualifying traffic export. Older Search Console evidence put Fight Career ninth among Google landing pages as of November 26. It is an initial signal for combat sports, with the final queue determined at the decision date. [Host analytics](https://lovable.dev/projects/c29d224f-a662-4a15-b809-d86fa3b3f0ad) · [November 26 traffic priorities](https://github.com/PapiSalgueroM/ballpark-hero/blob/753b072bb/docs/TRAFFIC-PRIORITIES-2026-11-26.md)

The independent connected-season worktree includes NBA multi-season and related NFL, MLB and NHL work, along with a soccer retirement handoff. Audit it against the new scope and check open drafts when reaching those systems. Preserve branch work while avoiding competing engines or duplicate contract or role paths.

### Round protocol

1. Read this blueprint and [Project State](PROJECT-STATE.md) on the current main revision. Choose the highest-impact unresolved check for the first incomplete sport, with known data and realism faults ahead of features. Inspect current ownership and PR overlap.
2. Audit **at least 20 real players per round**. Record each player's ID/name, snapshot date, checked fields, exact value or missing status, and sources in a round receipt. Two independent sources for each real fact added or changed. Cover representative roles and edge cases such as split-team moves, options, conflicting dates and same names. Verify every guessable identity against the roster/answer rules of each game that uses it. Fix mismatches before adding fresh game behavior.
3. Run or refresh the sport's **1,000-season realism test** before adding features. Use 1,000 reproducible completed seasons through the production engine and pinned roster/rules where available. Compare scores and their tails, standings spread, injury rates per comparable exposure, and stat leaders against named real seasons under compatible rules. Select recent complete seasons and use a holdout season or cohort. Record exposure, sample size, ranges, calibration targets and limits of coverage. For racing, tennis, golf, combat and Olympic disciplines, use the equivalent race margin, standings or rankings spread, withdrawal/unavailability and champion or performance distributions. Store enough data to diagnose team, athlete and role errors without retaining a massive replay file.
4. If any measured distribution is meaningfully off, fix the biggest cause in the sim before adding another feature. Measure the old and updated policies with matched seeds and holdout schedules. Declare comparison tolerances before evaluating the candidate. Add a negative control that removes a genuine decision or eligibility effect and demonstrates the check catches it. Match a good and bad user decision against responsive AI to prove there is a consequence.
5. Finish one system end to end. Test the normal production entry, full season or necessary transition, and actual old save recovery at **320, 390, 768 and 1366 CSS pixels**. Verify rules, instructions and a worked example before play, accessible help, local save and resume, responsive layout and casual site text. Run the production release checks on the candidate that will merge.
6. Update the chapter's checkboxes, receipt and Project State with what passed and what still needs work. Open a PR against current main, resolve required checks and merge once they pass. Verify the merge and actual publication state separately. Give a short round report with what shipped, the data and gameplay evidence, and the highest remaining gap. Then continue with the next round.

### What passing means

- **Competition correctness.** Every supported world tests standings and tie-breaks, scheduled contest counts, valid entries, conserved minutes or attempts, no duplicate entrants or result posts, eligible substitutes and exact qualifying slots. Validate one edition against selected official completed examples and include ties, withdrawals, postponements and rollover dates. Fixtures and rule exceptions carry evidence.
- **Causal depth.** Each mode proves at least three decisions with a short-term, next-window or next-season consequence. Measure a paired seeded set against a default policy. Test negative controls that remove the decision's real effect and verify the tests fail. Compare with multi-year target distributions for performance and progression from league data. Report sample size and tolerances. Underpowered private datasets can support qualitative direction and a smaller claim.
- **Opponent behavior.** Use a long-run sample that can distinguish roster, recruitment and preparation policies. Monitor league-wide roster completeness, competitive balance, contention cycles, retirements, finances and entry flows. Test that teams who see the same legal candidate and have different needs can act differently. Verify no impossible debt, doubled salary, unpaid prize, duplicated signing, infinite standings or unreachable transition.
- **Save and device reliability.** A resumed contest is stable. Verify migration and rollback on real saved format fixtures. Interrupt after an offer, during a contest and during rollover. Test storage write failure, explicit discard, stale second tab, canceled background work and corrupted import. Check all four widths. Capture quick-resolve, full-view and role handoff behavior. Measure p95 time and retained save size on a mid-range device, then pin initial budgets before broad release. Initial design targets are visible acknowledgment within 100 ms, a typical single short advance under one second, responsive cancellable long advances and a ten-year solo export under 10 MB after archiving.
- **Actual guest experience.** Each new or changed mode has how-to rules and a worked example before play, re-openable through help, no forced account and no jump on a mobile action. Typecheck the app tsconfig, verify the production build, run the repo's relevant sim and snapshot gates after build completion, and verify realistic completion with browser playthroughs. Correct proof failures before shipping the mode. Preview deployment and publication are separate documented steps.
- **Research maintenance.** Assign current ruleset, coverage date and owner to each sport. For upcoming seasons validate calendars, caps, CBA transitions and competition changes before enabling them, and retain earlier packs. Record material disputes with links. Review operational successors, including the still-open MLB labor rules, before presenting a future edition as real.

## Every other game in the catalog

Depth applies to the form of each game. A daily puzzle should offer a fair answer set and a satisfying explanation quickly. A management game should give choices that matter years later. Use the same identity and facts infrastructure across them and allow simulated career histories to stay specific to their save.

| Existing game family | Improvement to ship with sport work | Acceptance proof |
| --- | --- | --- |
| Guessers, career paths, grids, chains | Verify the answer pool against the exact eligibility conditions and competition era. Add accepted aliases and partial spelling that respect distinct identities. Give consent to reveal an answer explanation with factual career stops after play. | A valid answer is reachable wherever the prompt requires their record. Ambiguous names disambiguate. Unsupported or temporarily unverified answers use existing no-penalty paths. |
| Higher/lower, lineups, rankings, archived challenges | Version the source date and stat definition, test ties and duplicate identities, improve clue sequencing and difficulty based on evidence. Keep the original date and solution when visiting the archive and when a record changes later. | Compare known and disputed pairs against source receipts. Replays and sharing never mix editions. |
| Arcade, idle, scenario and action games | Improve controls and the short feedback loop, teach a worked example, add meaningful operating constraints, and give a quick entry into the corresponding deep sport. Existing Hot Seat, academy and gym campaigns are useful short previews. | Mobile and keyboard can complete the normal loop. A completed scenario credits once. Links open stable records or the right career. |
| Cross-sport trivia and museum | Curate real competitions, dates and medal/championship definitions across different sports. Maintain clear separation between shared historical fact and personal career achievements. | Historic captions and scores cite the right date and competition. A user's fictional title can appear in their own records without entering the public factual answer pool. |

Work sport by sport so a verified player correction can fix each game relying on that identity. Keep each game's current normal entry and play length unless the mode needs a separate optional setting. Audit route reachability, mobile, save/guest behavior, answer proof and production build for affected areas as each round lands.
