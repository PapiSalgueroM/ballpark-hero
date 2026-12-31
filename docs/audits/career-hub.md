# Career Hub release notes

The home page links to [/career-hub](../../src/pages/CareerHub.tsx). The [directory](../../src/lib/careerWorld/catalog.ts) has 16 entries across 14 site categories. College basketball and football each have a card, as do boxing and mixed martial arts. Each card offers a playing role and a management role.

## Career paths and live decisions

- Finish an athlete season in any of the ten Career Hub circuits, then open **View management jobs**. Management starts in its own empty slot. The original career stays playable. A return to the former team starts with high trust. A rebuilding job starts with more XP. A top-third finish opens a contender job. Seasons, titles and training in the athlete’s best skill earn up to 75 extra starting XP. The manager retains a copy of the athlete’s record and starts a fresh competition.
- In Formula racing and stock car racing, select **Run qualifying** to lock training and setup. The grid uses the race’s actual qualifying draws. Formula drivers select starting tyres and then pace at 30% distance. Stock cars race one stage per call. Managers can issue separate calls for both cars. Call history reconstructs race progress on reload. A single settlement records the finish, stage and sprint points, rewards and costs.
- In all four US Front Office games, open **Trades → Target a player → Find a trade partner**. Look for different-position swaps that improve your core without opening a gap for either side. Check a group of up to twelve proposals against actual club rules. Review each side’s starter gains and replacement costs before confirming. The search omits unavailable players and respects your protected list.
- In NFL, NBA, MLB and NHL My Career, use **Set your own counteroffer** during extension or free agency talks. Ask for a raise in five-point steps up to 20%, up to two extra years, or both. Offers stay within five years. A farewell season stays at one. The club can accept, hold or withdraw. The incumbent free agent offer and final live free agent offer cannot be withdrawn. Sending terms spends the same single negotiation as the standard push. Unsent requests have no effect.

## Existing games

Soccer Career, Club Manager, the four US pro career and front office pairs, Fight Career and Fight Promoter keep their existing routes and saves. The full college Dynasty games and the existing Aussie Rules and Rugby League manager games also remain available directly from the directory.

* Soccer Career offers a permanent choice between two development paths. The first rank requires 15 senior club appearances. The next two require sustained playing time and, for rank three, a position-specific milestone. Training and personal commitments influence performance and wellbeing. The profile shows both the requirements and the effects.
* Club Manager's Tactics screen uses the real schedule, fitness rules and eligible squad. The rotation planner defaults to three changes. Choose fitness, youth or cup rotation, set a limit of one to eleven changes, protect individual starters and control the allowed rating drop before saving an XI.
* US careers give each supported position two ranked skill paths. A player may take one capstone trait. Yearly off-field decisions affect training, health or income. Training is optional. A career with no development choices retains its original simulation path.
* The four US front offices can search trades by age, annual salary, full remaining salary, contract length, rating, position and offered picks where permitted. The salary comparison uses the current annual amount until expiry and adds exercised NFL fifth-year options at their own rate. It excludes future extensions and replacement salaries. Projections include roster depth and both clubs' budgets. The NFL desk includes dead charges. NBA search checks future first-round availability. Each game applies its existing transaction rules when the player accepts an offer.

### World Cup Years

Choose Soccer → World Cup Years in Career Hub or follow the link on either soccer setup screen. The [international mode](../../src/components/classic-cup/ClassicCup.tsx) offers 197 team campaigns in 11 editions from 1950 through 1990. Each year and role has an independent browser save. Switching editions preserves the last committed decision. Unsaved team selection changes take effect at kickoff.

The [match records](../../src/data/classicCup) are derived from the public-domain [OpenFootball World Cup archive](https://github.com/openfootball/worldcup.json). Each file includes its source path and upstream blob ID. The 411 matches use recorded starters, captains, scores including extra time where applicable, penalty results and credited goals matched by name. South Korea against Turkey in 1954 has ten listed starters. The picker flags the missing name. The archive does not supply a full club database or a complete substitute pool.

The simulation uses original ratings and a fixed historical schedule. Six decisions, halftime tactics, the captain, training, energy and momentum affect scoring opportunities. In the challenge standings every win earns two points and a draw earns one. Goal difference breaks ties with the historical campaign. Tied knockout games use a simplified simulated shootout regardless of era. The match engine reconstructs the campaign from the saved seed and choices.

### More career decisions

* In Soccer Career, open **Player development** after claiming your first branch. Equip one of three position-specific signature moves. Playing a senior club season earns one mastery point, with one more at 20 appearances and another at 35. Each move ranks up at two and six points. Goalkeepers and defenders get a form boost where clean sheets depend on the team.
* In all four US My Career games, open **Endorsements** to choose a campaign. The local deal pays for appearances. Equipment and signature deals use position-specific regular-season stats and risk morale on a miss. A season with zero appearances has no payout or penalty. Earn two payouts or reach 75 fan points to unlock the signature deal.
* In all four US Front Office games, open **Trades → Target a player → Succession planner**. Project active roster salaries and depth one or two years ahead. Model renewals at current rates, including exercised option years in existing commitments. Use **Scout** to filter targets under contract in the chosen season. The model assumes current ratings and healthy players. Only a confirmed transaction changes your roster.
* In Fight Career, open **Virtual sparring** on the game plan screen to compare four plans over the same sample of simulated fights. Apply the preferred sequence or edit the three calls. In Fight Promoter, use **Matchmaker** for boxing or MMA to find available opponents and ticket prices. Boxing offers separate pricing by room. MMA suggests eligible bouts and a venue together. You still choose when to run the show.

### Specialties in ten Career Hub competitions

In **Development**, choose one player or coaching specialty alongside the existing trait. The [targets](../../src/lib/careerWorld/specialties.ts) use completed box scores. The first, third and sixth qualifying results unlock ranks. Changing positions keeps credit for earlier qualifying games. The more demanding option adds 6, 9 or 12 to a skill and uses 5 energy per event. The other adds 3, 5 or 7 without an energy cost. The 99 skill cap applies in practice and in competition. You can switch freely between events.

### Hometown academy in US My Career

In **Hometown academy**, choose which position skill to teach. Coach in person using one of this season’s new development points before the bank cap, or fund a grant with $0.1M of a successful endorsement. A missed target cannot spend existing savings. A year with no appearances runs no clinic. Every two completed clinics on a skill improve its effect by one percentage point from the next season, up to three before stat caps. Larger venues open after three and six clinics.

### Two-year trade outlook

All four pro front offices project each package over the next two seasons under **Trades → Target a player**. Sort by the change in the sum of projected starter ratings, or rule out trades which leave fewer covered slots at any affected position in either season. Review the players who would start with and without the deal and the annual change in salary. The [calculation](../../src/lib/tradeProjection.ts) assumes full health at current ratings and includes exercised options. It omits unsigned renewals, tax, dead money, new signings and future draft selections. Incomplete contract information disqualifies a package from the future coverage filter.

### Corner and ticket decisions

In **Virtual sparring**, ask the corner to compare all 64 three-call sequences over the same 40 simulations each. Filter by opener and rank by wins, finishes, average damage or stoppage losses. Apply a sequence to your fight plan without consuming the bout’s random draws. Results are estimates.

In the boxing promoter’s **Matchmaker & ticket desk**, vary attendance between 50% and 120% of projected demand. The desk prices every available venue for that scenario, shows the cash result at normal demand, and finds break-even ticket sales using the same rounding and guarantee or gate share as the actual show. Only the selected venue and price transfer to the card.

### Film room in US My Career

Open **Film room** below **Player development** in NFL, NBA, NHL or MLB My Career. Each season has two position reads and one team situation. Pick a call, read the coach’s explanation, then advance when ready. The 96 situations cover 29 positions. Players in similar roles share scenarios. Each position cycles through nine different situations over three consecutive years.

* Your first answer to each situation saves immediately. Score at least two out of three to earn one extra development point before playing. The bank holds five points. Spend a point before the third answer if the bank is full.
* Six distinct correct reads unlock **Anticipation**. Choose a position skill to add two percentage points to its effect before rounding and stat limits. The bonus carries into future seasons until you move it or select the same skill to remove it. Your base overall and camp rating stay unchanged.
* **Review your reads** keeps your choices and coaching notes by season. Incomplete sessions retain correct reads toward mastery. The point reward requires all three answers in the same season.

The order of plays and answers is independent of the season’s random draws. Run `node scripts/playCareerFilm.mjs` against the local production preview to test all four games, including a missed read, a mid-session reload, trait assignment and season settlement.

### Targeting a player in Front Office

Open **Trades → Target a player** in NFL, NBA, MLB or NHL Front Office. Search the other active rosters by name, team or position. Sort by overall rating, age or annual salary. Choose a player to test each member of your active roster in a swap. The other GM must accept under that league's current trade rules. The search tries the player alone first, then adds a pick if required and allowed.

* Rank packages by trade value, core lineup change or room left after the swap. **Keep all picks** hides packages that require a pick. **No new lineup gaps** keeps the number of filled core slots at each affected position at or above its previous count.
* Core change measures the difference in the sum of available starter ratings across the affected positions, with vacant slots worth zero. This preview uses ratings and availability. You still decide the lineup.
* Choose a package to review both clubs' finances, salary by season, draft compensation and projected depth before pressing **Confirm trade**. Returning to the list leaves the save untouched. A league or GM desk change invalidates the preview. If a second tab updates the save while you review the deal, reload to see the current roster.

### Comparing a shortlist

In **Trades → Target a player**, use the bookmark beside a name to save up to three players. You can search again, change teams or close the screen without losing the list. Open **Protect players** and check any teammates you want to keep. Those players are excluded from every targeted search. Manual trades and the separate option to shop a player remain available.

**Compare shortlist** finds each opponent’s accepted packages against your current roster. The offers are alternatives. Rank them by trade value, core change, cap or payroll room, or total contract change. A negative contract change means less salary committed through expiry. A new lineup gap means fewer filled starter slots at that position. **Keep all picks** and **No new lineup gaps** rerank the remaining options for every target. Open the package count to see alternatives or **Review deal** to inspect the top match before confirming.

The browser stores the two lists separately from the career, by sport and managed club. Only player IDs are saved. A player moving between opponents follows their current club. Players outside the eligible rosters disappear from the active lists. Confirming a targeted acquisition removes that bookmark. If a second tab changes the save or the lists during review, reload for fresh offers.

Run `node scripts/simTradeFinder.mjs` to compare offers against direct trades on fresh league copies. Run `node scripts/playTradeTargets.mjs` against the local preview below for touch, keyboard, shortlist comparisons, reload and two-tab checks.

## New circuits

The schedules, competitors, prize amounts and funding contracts below are fictional. A player sees the actual format and tiebreaks in setup and can reopen them during play. Results are simulations. No new league data feed, account requirement, shared cloud world or paid transaction is involved.

| Circuit | Competition | Management decisions |
| --- | --- | --- |
| College football | Eight schools, seven conference games. Drives, downs, field position and overtime decide the score. | Choose a focal unit and adjust the playbook. |
| College basketball | Eight schools, fourteen games. Possessions, shooting, rebounding and overtime. | Set the focal position, pace and shot approach. |
| Aussie Rules | Ten clubs, eighteen rounds. Goals and behinds, win and draw points, then percentage. | Prioritize a unit and choose how to create forward entries. |
| Rugby league | Ten clubs, eighteen rounds. Sets, field position, tries, conversions and golden point. | Choose a focal unit and balance territory against risk. |
| Formula racing | Eleven two-car teams, 24 Grands Prix, ten sprint weekends. Team totals use both cars. | Coordinate both cars, tyres and pit stops. |
| Stock cars | 36 races. Stage points and a 16-car title field after race 26. | Coordinate two drivers, fuel, drafting and pit timing. |
| Tennis | Six seeded eight-player knockout tournaments. Best of three sets, advantage games and tiebreaks. | Adapt the academy plan to the court and draw. |
| Golf | Six stroke-play events. A 36-hole cut, 72-hole totals and sudden death for first place. | Manage risk as a tour caddie. |
| Athletics | Six meets. Choose 100 m, 1500 m or long jump. Qualifying, finals and wind eligibility are recorded. | Set preparation as a federation director. |
| Mixed martial arts | Three selectable eight-person divisions, seven bouts per fighter. Decisions use three scorecards. | Pick a camp plan as the head coach. |

A circuit is a self-contained competition. Athlete and manager timelines advance independently. The college circuits cover conference play and allow four player seasons. Pro careers, tour careers and management roles allow twelve seasons. The new circuits model entry-level decisions at the event and season scale. Full recruiting offices, payroll negotiations and roster-wide trades remain in the established games.

## Season stories

Each circuit has a three-part story in both jobs. Play one event between decisions. The first season opens with a sport-specific problem. Later seasons cover media access, mentoring, sponsors, family commitments and the future of the organisation. The event following a choice determines the next performance bonus. Quick simulation can skip the remaining time to finish a story.

Finishing a story adds a permanent legacy rank to the chosen path, up to three per skill. The matching opening tactic adds two skill points per rank before the 99 cap. The preview, practice session and competition use the same boost. Saved decisions carry across jobs within the same career and are included in career backups.

## Skill paths and staff

Both jobs in every new circuit use the [development rules](../../src/lib/careerWorld/development.ts). The three base skills and permanent rank rewards follow you between seasons. Two choices last until the season ends.

* At rank two in any skill, choose one focus across the three skills. Game plan adds four to that skill when the opening tactic matches. Resilience adds five below 80 energy or while recovering and halves setback risk, rounded up. Rank three adds two more to the active bonus. The forecast shows the actual gain after the 99 cap, before any one-event peak.
* Each season has three named candidates. One hire costs $4,300 and adds four to their skill. Matching the specialist's preparation earns eight extra XP. Starting with the third match between preparation and specialty, that session adds another two to the skill in competition. Only settled events count. Saves with an earlier hire retain the original four-point bonus until renewal.

## Rival challenges

Both jobs can open [Rivals](../../src/components/career-world/Rivals.tsx) and compare ratings, individual skills, recent results and season totals. Once per season, select an opponent with at least three events left. The next three events count, including quick simulations. Comparing results on the same schedule allows challenges between competitors who never play each other directly.

* Each side starts at zero. The higher sum of event points wins. College teams compare wins. Racing managers add both drivers' race and bonus points, while drivers compete individually. The stock car championship reset does not change the challenge score.
* A private target pays 30 XP for winning against an opponent within four rating points. The reward rises to 45 against a stronger opponent and falls to 15 against a weaker one. Going public doubles the reward and puts six trust points at stake. A draw has no effect.
* Only complete events count. A multi-round event can be paused, but a challenge cannot be started or replaced mid-event. The final receipt includes XP and trust changes once. Previous seasons keep the competitors' original names even after a transfer.

## Opponent scouting and halftime

College football, college basketball, Aussie Rules and rugby league share these options in both careers.

* Open **Season schedule** during setup to see the first season's home and away dates, opponents and ratings for the selected team. Before each game, **Scout next opponent** shows the season record, points scored and allowed per game, the last five results and previous meetings. The head-to-head record follows the clubs when you move.
* Open **Standings → League fixtures** to compare any two teams scheduled to play each other. Choose a round and select a matchup. Form includes all completed rounds this season. Future scores stay hidden.
* Select **Play first half** to pause with the score, changes in the lead and both sides' statistics. You can keep your tactics or adjust them for the rest of the game. Managers can also switch which starter they build around. Preparation, spending and the lineup are locked at the break.
* Resume a halftime save in the same browser or restore a downloaded backup. The game checks the opening score and statistics against the saved simulation seed. Keeping the same plan reproduces uninterrupted play. Your decision affects the remaining action in your game, including extra time. Other fixtures use independent seeds.
* **Play second half** settles the result, pay and progression once. Open **Halftime breakdown** in the report to review your decision. **Play event** and quick simulation remain available for uninterrupted games.

## Team selection and records

College football, college basketball, Aussie Rules and rugby league model four or five key positions each. The [selection rules](../../src/lib/careerWorld/depth.ts) affect actual match opportunities and team strength.

* Athletes can open My role to compare their projected score with a named rival. Event OVR, trust and the last three performance grades determine selection. Starters get normal opportunities, rotation players 75% and reserves 45%. These are probability factors. The actual count depends on the plays in the match. The event report keeps the decision after a transfer.
* Managers pick one of two players at each modeled position. A start costs 14 fitness and a game on the bench restores 32. Each third start in a season earns one rating point up to the player's ceiling. Fitness below 85 reduces the match grade. The lineup adjustment uses 60% average grade and 40% focal player grade, with a neutral grade of 74. Quick sim respects the selected lineup for the first game and chooses by match grade after that.
* Scouting costs $400 per report. A manager can recruit once per season from the operating budget. The confirmation identifies the reserve who would leave and shows the remaining funds. College players graduate after year four and senior players retire after age 34. Returning players recover between seasons. A manager who moves inherits a new group.
* Stats aggregates the [saved box scores](../../src/lib/careerWorld/teamStats.ts) by season or across a career. Filter by athlete assignment or manager focus. Rates use combined attempts and each stat counts only the games in which it was tracked. Older saves receive a roster on load and retain historical results without inventing selections for past matches.

These are simplified rules for the fictional competitions. A depth chart covers key positions. It does not model every roster slot, scholarship rule, registration window or league salary cap.

## Garage and teammate comparison

The two racing circuits share [garage decisions](../../src/lib/careerWorld/garage.ts) and resolve them in the [race engine](../../src/lib/careerWorld/racing.ts). Both use fictional costs, schedules and development rules.

* A driver chooses the lead car setup. A manager can tune both cars independently and override the second car's pit strategy. Returning to the team preset restores the paired calls. The existing race model handles shared pit queues, changing weather, tyre wear, drafting and collision risk.
* Qualifying trim adds 5 pace at a cost of 5 care and 2 racecraft. Long-run trim trades 4 pace for 5 care and 1 racecraft. The preview and the race use the same ratings. The projections include setup and specialty modifiers beyond the base driver ratings.
* Managers fund engineering projects from the budget. Drivers spend XP on simulator work. Each rank adds 3 to one attribute for both cars after two weekends. Staying carries one rank from each finished two-rank project. Moving resets development. Setups and manual calls persist through quick sim and reset at season rollover.
* Each race saves two reports with the grid, strategy, pit service, retirement lap and points by source. The Teammates tab uses the original pairing for each season. It compares on-track points without counting the stock-car Chase reset as points earned. Weekends saved before this update have no car reports and are excluded from this comparison.

## Playing round by round

Tennis, golf, athletics and mixed martial arts support stepping through one round at a time alongside the existing full-event and quick sim controls. The [round controls](../../src/components/career-world/TourDesk.tsx) use each competition's own scoring engine.

* Tennis shows all four seeded quarterfinals. Each match records the opponent, sets, aces, double faults, service points, break points and tiebreaks. Winners can change tactics after seeing the next opponent.
* Golf maps exposure and guarded targets for all 18 holes. Each round records a scorecard, penalties, putts and a leaderboard using only rounds played to that point. The first round shows a projected cut. A missed cut ends play after two rounds.
* Athletics uses the base rating to seed heats before preparation. Track events show the automatic and time qualifiers. Long jump carries marks into the final three jumps. Marks over the wind limit are flagged. Qualifying effort contributes to recovery in the final.
* MMA shows the opponent's skills and record. The opening plan determines initial reserve use. A fighter or coach can change the pace between rounds. Judge scores appear only after the bout ends. Each bout has a separate random sequence, so a stoppage cannot change unrelated results on the card.

The [event engine](../../src/lib/careerWorld/engine.ts) locks preparation, off-field choices and spending during play. It saves completed rounds locally and replays the contest from its original seed with the committed tactics at each step. The engine publishes results, applies costs and awards XP once, on settlement. A stale round action cannot advance the next round or a different event. Older completed events keep their original summaries without invented round details.

## Relationships

Each new circuit uses the [relationship rules](../../src/lib/careerWorld/life.ts) in both jobs. Open Relationships or View invitations to plan an optional commitment. Choosing an invitation does not charge the save. Playing the event confirms the plan. Quick sim stops when the next reply is due. In a staged event the choice locks at the start and settles after the last round played.

A friend, professional contact and sponsor can each ask once per season. Keep the commitment for 15 relationship points, compromise for 3 or cancel for a loss of 18. The score stays between 0 and 100. From 65 onward a friend adds 4 morale on a recovery day, a professional contact adds 6 XP on the first training option and a sponsor adds $200 when the performance target is met. These benefits start at the next event. The sponsor adjusts the next rehearsal fee based on past delivery.

The season log holds the original people, replies and scores. The career reads each season once. Personal and sponsor relationships follow the player through a move. Staff, teammates and clients are tied to the organization. A return to the same contact restores the relationship. Older saves have no invented history.

## Practice room

Both jobs in the ten fictional circuits can compare all strategies in the [event planner](../../src/components/career-world/PracticeRoom.tsx). The [simulation](../../src/lib/careerWorld/practice.ts) uses the regular competition adapter, projected lineup and effective skills. Each strategy plays the entire event on the same 48 practice seeds. The real event uses a different stream. Results are estimates for this setup, with no effect on XP, finances, bookings, promises or season history.

Each card shows mean performance, the middle half of scores, event wins, bonus hits and applicable points. Managers in racing see the second car separately. Stock car points exclude playoff reseeding. Change preparation to update the comparison or choose a strategy directly.

## Life outside competition and team operations

[Bookings](../../src/lib/careerWorld/bookings.ts) cover up to three consecutive calendar events. A short end-of-season booking charges only for the dates left. Each has a single prepaid [statement entry](../../src/components/career-world/Finances.tsx) that also determines when it ends. Byes and simulated events count once. In an event with multiple rounds, only the final result uses the booking.

* Staying near training or providing recovery rooms costs $550 per event and adds up to 8 energy before the setback check.
* Sport-specific practice space costs $400 per event and adds 14 XP on training days. Rest days still use the space allocation.
* Mentoring or running clinics costs $300 per event and trades 4 energy for 3 trust and 5 morale. The preview uses actual changes after limits.

Choosing a routine shows the dates and balance before confirmation. Old careers can continue with no booking. Active bookings never renew automatically.

## Contracts, statements and records

Both roles in all ten new circuits can [negotiate funding](../../src/lib/careerWorld/agreements.ts) once before the first event of each season. Playing without a change keeps the original pay schedule. Athletes deal with a sponsor and managers with their board. The simulated offers are one-season amendments to the circuit funding deal.

* Trust contributes up to 50 points of bargaining power, sponsor reliability up to 30 and the previous finish up to 20. A debut starts with 10 points for reputation. Enhanced terms require 45 and maximum terms require 75. Requests above that limit receive a counteroffer.
* A guarantee raises base pay and reduces performance pay. A target reduces base pay by $100 per event. Higher target payments come with higher performance thresholds. A form target requires hitting the performance threshold in at least 55% of events. A standings target reflects the destination's previous finish. The last event settles the award and trust adjustment once.
* The [statement](../../src/components/career-world/Finances.tsx) combines event receipts with an itemized journal for specialists, scouting, signings, engineering, relocation and advances. It separates remaining base pay from available funds. Seasons begun before the journal was introduced show only known transactions. Complete statements resume with the next season.
* The [offseason preview](../../src/components/career-world/DestinationReport.tsx) runs the same renewal as signing, without saving. It shows the new professional contact and target. Team managers can review the opening depth chart. Team athletes can spend 90 XP to change positions at renewal. Their projected role uses the opening technical session and first life option.
* The [record book](../../src/lib/careerWorld/records.ts) links each personal best and milestone to its original event, including the roster at that time. Ties keep the earliest result. Golf compares full tournaments separately from rounds. Athletics excludes wind-assisted results. Two-car totals use on-track points.

## Simulation and storage

The [shared engine](../../src/lib/careerWorld/engine.ts) computes readiness and financial effects before handing an immutable field to a [sport adapter](../../src/lib/careerWorld/format.ts). The adapter returns one result per entrant. The engine rejects incomplete classifications and records the awards, table, decisions, net XP and net funds. A seed, season, event number and purpose determine each draw. Quick sim uses the chosen first plan, keeps its tactic, avoids later cash spending, rests below 80 energy and stops at setbacks. It does not accept a new deal or spend additional XP.

Rank three unlocks a permanent contest bonus. At that rank, the event planner can spend 110 XP for a one-event peak. A skill already at the cap incurs no charge. Offseason [offers](../../src/lib/careerWorld/market.ts) depend on trust and finish. A move and new funding agreement settle together, after checking trust at the destination. Each archive holds the closing entry names so an old result survives later transfers.

### Earned traits and backups

The [trait rules](../../src/lib/careerWorld/traits.ts) count each recorded event once, including at season review. Activate one trait between events under Development. Switching is free. The planner applies the benefit before competition and the event report includes the gain when it takes effect.

| Trait | Requirement | Active effect |
| --- | --- | --- |
| Second wind | Three events at 85 or higher readiness | Up to 8 more energy with a double session or intensive camp |
| Quick study | Three performance scores of 65 or more | 8 extra XP with technical training or film review |
| Dependable | Attend two promised events in person | Up to 2 more trust on recovery days or squad rest |
| Competitive edge | Win a three-event rivalry | 10 extra XP per event during a subsequent rivalry |

The [backup panel](../../src/components/career-world/CareerBackup.tsx) downloads one sport and job as a JSON file. On a new device, open that sport and job, choose the file, check the player, team and season, then confirm. The file includes current decisions and any in-progress event. The [reader](../../src/lib/careerWorld/portable.ts) rejects files above 8 MB, incorrect roles, unsupported versions and invalid saves. An existing career must be kept or separately cleared. The download is a manual snapshot and does not sync between devices.

[Local storage](../../src/lib/careerWorld/storage.ts) holds one versioned slot per sport and job. It checks the generation and bytes before writes, verifies stored data and returns an error on a stale tab, denied storage or quota failure. Saves over 65,536 JSON characters use UTF-16 compression. Browser storage still has a finite quota and clearing site data removes the careers. A stale tab should reload. A damaged slot stays intact until a confirmed clear. The soccer save paths are described in the [foundation audit](soccer-simulation-foundation.md).

Club Manager keeps using the existing compressed match ledger when a slot is parked in the opening week of a later season. The empty summer ledger previously switched the save back to plain text. In the default `node scripts/simClubManagerSlots.mjs` run, three season-15 careers took 596,948 characters across the active save, two parked saves and index. The same run on the base commit took 624,690. The budget remains 603,000. All 20 compared season outcomes stayed identical and all six refused swaps left the saved careers unchanged.

## Reproducible checks

Run the following from the repository root.

```sh
node_modules/.bin/tsc --noEmit -p tsconfig.app.json
node_modules/.bin/vitest run src/lib/careerWorld --maxWorkers=2
node scripts/simCareerWorld.mjs
npm run build
node_modules/.bin/vite preview --host 127.0.0.1 --port 45904 --strictPort
```

The browser checks cover practice selection and return to a saved job from the home page. The team scenarios compare the opening fixture with the match, resume at halftime and verify the final report, league fixtures, lineup edits, scouting, cancellation, signing, assignment history and statistics filters. In a second terminal, run `node scripts/playCareerWorld.mjs`. Set `CHROME_PATH` to the installed Chromium binary if Playwright has no bundled browser. The harness blocks external requests, uses an isolated browser profile, checks 20 new starts, advances events, reloads saves and checks a transfer and contract renewal at mobile width.

The sweep plays 25 two-season careers per role and circuit and independently replays each one. It rotates prepaid routines, alternates standard funding and each amendment, reconciles opening and closing balances, verifies event pay and checks the record book count. It checks 1,000 seasons and 14,200 events. It verifies replayability and accounting. Sampling a fixed rotation of strategies cannot establish real-world title odds or historical accuracy.
