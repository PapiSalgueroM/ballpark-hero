# Club World Cup scoring, 2025

This is the US tournament played from 14 June through 13 July 2025. The 32 real entrants and groups are fixed. All scores and player credits come from the simulation. The campaign belongs to the 2024 season in both games.

## Squad sources

- [FIFA squad lists](https://fdp.fifa.org/assetspublic/ce233/pdf/SquadLists-English.pdf), 4 July 2025 at 14:14 UTC, version 1. The file has one page for each of 32 clubs. SHA-256 `1f08cb6f9e71e0aa304588102e6e95b69bb4a6224e63f187c5ae1365a6cbc220`.
- [Tournament squads and registration notes](https://en.wikipedia.org/wiki/2025_FIFA_Club_World_Cup_squads), retrieved 22 December 2026. This transcription also relies on FIFA. It provides common display names and notes on mid-tournament changes. The original HTML used here had SHA-256 `6db22483768f902db91f583dd0ed7450fba1bda2cc453da72cdcf7817aaab4f3`. A later page revision may differ.

All 1,000 official entries matched by team, shirt, position and birth date. The web list also included Samuel Portugal, the Porto keeper replaced during the event. Excluding all 119 keepers leaves 881 outfield players. The simulation has no mid-tournament registration window. Leave out João Pedro at Chelsea and Abderrazak Hamdallah at Al Hilal, both registered on 2 July. The [scoring pool](../src/data/clubWorldCupOutfield2025.ts) retains just the shirt, broad role and name for 879 players. Different clubs can have players with the same name. Each ID includes team and number.

To regenerate with Python, lxml and Poppler installed, save both sources locally and run these commands from the repository root.

```sh
python3 -B scripts/qa/summerRoster.py SquadLists-English.pdf squads.html > /tmp/clubWorldCupOutfield2025.ts
cmp /tmp/clubWorldCupOutfield2025.ts src/data/clubWorldCupOutfield2025.ts
```

## Simulation boundaries

The additional names are available only in new historical Club Manager saves that reach the summer of 2025. Use the manager's squad or the club's existing simulated players first. The tournament file supplies only visitors without a league or roster in the save. Screen names against the original squads, transfers, loans, retired and released names, free agents, academy and historical arrivals. These checks can miss different spellings and can block two people who share a name. Visitor positions supply relative goal weights at the club’s strength. The game never adds visitors to a transfer pool or an existing career's history.

Save the seed, strength tiers and one slot for each goal. The player directory is indexed within this edition. Recheck the group table, stage, fixture order, scores and winner before showing the list. Extra time counts. Penalty kicks after a tied game do not. Own goals have a separate count. A missing name leaves a goal unassigned. Withhold a conclusive lead when unassigned goals could change it. The screen reports goals, without conferring a new trophy, transfer value or rating.

In Soccer Career the game keeps the player's own appearances, goals and assists. It checks the club's three games against its final row and the known part of the other rows. It rejects impossible credits, duplicate group opponents, an incompatible opening knockout draw, qualification from the bottom two, a second chance after elimination and a shootout goal. This check cannot prove every tiebreak without the three remaining group games. It does not assign names to missing opponents in an old personal save.

## Reproduction

- Run `node scripts/qa/clubWorldGoals.mjs` to compare 32 tournaments and all 1,024 team entries. The control assigns one named test scorer per club. In 2,016 games it reconciled 5,638 goals, including 110 in extra time and 50 separate shootouts. With and without the player, team results matched. The personal records included 3,072 appearances, 428 goals and 404 assists.
- Run `node scripts/qa/clubManagerEraLists.mjs` for real career progress from 2020 through the 2025 summer, or add `--browser` against a local production build. The first two runs without visiting squad data each left 91 goals unassigned.

The same two careers with the dated visitors left zero goals unassigned. These examples test the simulation and do not represent real 2025 statistics.

| Saved manager | All goals | Player credits | Own goals | Unassigned | Different scorers | Clubs with a credited goal | Added record, UTF-8 bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bayern Munich | 166 | 161 | 5 | 0 | 120 | 32 | 3,317 |
| Real Madrid | 180 | 175 | 5 | 0 | 125 | 31 | 3,431 |

Open work includes dates for list changes, starting elevens for visiting teams, full scorer attribution in Soccer Career, later tournament editions and a check on a published build.

## Other careers on the same page

Run `node scripts/qa/clubManagerEraLists.mjs --long` with the same process and no network. The long paths use generated saves with dismissal disabled. Each season renews eligible players, plays to the end, reloads through the real save reader, checks every final row, turns the season and reloads again. A step can take in a European night and the next league game. Count league games from the fixture list and final table. Verify all home and away opponents, games, points, wins against losses, drawn results in pairs, and goals for against goals conceded.

The first two attempts both ran the original 2020 Madrid example after four other careers. Madrid missed the knockout phase. The example had qualified in a new process. The comparison still requires both original clubs to reach that phase.

In a diagnostic copy in memory, holding the fixture seed, clock and random stream fixed, I changed only the starting youth counter. All three starts had world seed `1625760608`. I also loaded the other three era rosters before the third run and left the inbox counter advanced.

| Starting youth counter | First new player ID | League points in 2020, 2021, 2022, 2023 | Knockout list | Scorer record, bytes |
| ---: | --- | --- | --- | ---: |
| 0 | `youth-msm6dy8w-1-844` | 78, 75, 91, 93 | Open | 3,431 |
| 50 | `youth-msm6dy8w-51-844` | 78, 78, 87, 73 | Eliminated | 3,440 |
| 0 | `youth-msm6dy8w-1-844` | 78, 75, 91, 93 | Open | 3,431 |

In-season rating changes use the player ID in the random seed. The old youth ID included the clock and a counter shared across careers. An unrelated youth signing could therefore change the next club's season, even when that club started with the same world seed.

New historical careers use the existing academy class system for every club. The opening squad uses the edition until the world seed exists. Later intakes, emergency cover and academy prospects use the save's seed, club, season and place within that intake. Existing player IDs are retained. The new marker is absent from old saves, custom and edited starts, daily starts and the current era. The reader rejects an unsupported marker or a missing world seed in a marked save.

The long run compares Madrid on both sides of the other careers. It checks the entire squad, league table, calendar, world seed, results, continental draws, history and budget. The two original unmarked registration examples still run between these two checks.

The repeated Madrid comparison matched on every checked value. Both unmarked examples still reached the knockout phase, and the two scorer records retained the original sizes above. The four intervening careers used the new ID rules. Each reached 2025-26 with an unchanged 63-game competition after reload, no named scorer from outside the manager's available outfield players for that club and zero goals with unknown scorers.

| Opening club | First year | Seasons | League games in this save | Different 2025 scorers, all clubs |
| --- | ---: | ---: | ---: | ---: |
| Chelsea | 2005 | 20 | 760 | 118 |
| Inter Milan | 2010 | 15 | 570 | 122 |
| PSG | 2015 | 10 | 380 | 119 |
| Bayern Munich | 2020 | 5 | 170 | 120 |

All 1,880 league games fit the schedules in the saves. The [French schedule](FRENCH-SEASONS.md) needs a separate correction. These four runs check continuity under the no-sack option. Normal board decisions, device storage pressure and the full balance of transfer markets over twenty years remain open.
