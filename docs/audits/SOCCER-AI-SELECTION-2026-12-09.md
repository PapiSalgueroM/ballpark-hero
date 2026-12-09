# Premier League opponent selection and availability

## Observed selection

The real comparison uses the 2024/25 and 2025/26 Premier League. Match dates and starters come from the historical export built from official match records. Each season contains 380 matches, 760 complete starting elevens and 740 changes between a club's successive league matches. Sort by actual match date. Count a new starter once when that player's identity was absent from the last starting eleven. The first match establishes the team's eleven. The comparison counts changes from every cause, including injuries, suspensions, transfers and planned rest.

| Measure | 2024/25 | 2025/26 |
| --- | ---: | ---: |
| Mean changes between starting elevens | 2.278 | 2.193 |
| Unchanged starting elevens | 12.16% | 13.51% |
| Four or more changes | 20.41% | 19.73% |
| Mean changes after one to four days | 2.567 | 2.482 |
| Mean changes after five or more days | 2.219 | 2.128 |
| Substitute appearances per team match | 4.220 | 4.121 |
| Mean unique players used in one club season | 28.70 | 27.55 |
| Mean unique starters in one club season | 25.00 | 24.15 |
| Mean club share of used players who started | 87.31% | 87.94% |

In 2025/26 the export and an independent count both show Arsenal made 94 changes, Chelsea 121, Everton 58, Liverpool 78 and Manchester City 88. The Premier League reports averages of 2.5 changes per transition for European participants and 1.9 for the other clubs. That grouping also reflects squad depth, injuries and schedules. The elapsed-day rows above use gaps between league matches. They can miss minutes played in another competition. Use the gap result as a comparison for league congestion and keep cross-competition workload as a separate measure. [Pinned match record export](https://github.com/ethankaufman/PL-History-Dashboard/tree/721d866cee82b6ee4eb6b24eccbfc07f26e61d63/data) · [Independent starting XI counts](https://dugout.starting11.com/stats/static-xi/) · [Premier League and Opta analysis](https://www.premierleague.com/en/news/4698386/does-playing-in-europe-affect-a-clubs-premier-league-performance)

The 2026/27 handbook permits up to nine substitute players on a league team sheet and five ordinary substitutions. The separate concussion protocol applies when appropriate. An elite football study associates short recovery more clearly with muscle injuries than all match injuries combined. Use the established match injury incidence model and measure the workload effect on selection separately. [Premier League handbook, section L, PDF page 123](https://resources.premierleague.pulselive.com/premierleague/document/2026/10/22/24902579-d9e8-44b3-a9e4-777c7b3d7134/TM2040_PL-Handbook-and-Collateral-2026-27_Digital_21.10.pdf#page=123) · [Fourteen-year match injury study](https://bjsm.bmj.com/content/52/17/1116)

## Build and prove the system

1. Pin a new selection edition on fresh ordinary modern Premier League careers. Use the saved world roster's player identities and new transfers, loans and promotions. Store active injuries, elapsed recovery and the match load that still matters for selection. Older saves retain their own edition. Check a saved mid-match team sheet and a new season on each side of the edition boundary.
2. Select the best available team for the upcoming fixture from fit, role, recovery, recent match load and credible bench depth. Carry the resulting sheet into the played opponent and quick background fixtures. Follow the same selection when crediting minutes, goals, assists and clean sheets. Prove with a controlled absence, a tight turnaround, and a deliberate fault that uses the unavailable player.
3. Settle both sides' availability once in every completed Premier League fixture covered by the edition. Use the dated injury model and actual simulated minutes. Record the last sheet and the reasons for relevant absences for the player to read. Reopening, batch advancement, a job change, a transfer and season rollover need to agree with the settled calendar.
4. Audit 1,000 full seasons plus an independent sample. Keep the scoring, standings, leading scorer and injury endpoints from the earlier rounds. Compare AI lineup changes, unchanged elevens, heavy rotation, substitute use and start concentration with both observed seasons. Report coverage and changes by years outside the top flight. Check role fit, eligibility, attribution and duplicate settlement separately from statistical averages.

## Calendar and integration checks

The new save edition is `premier-league-rival-availability-2026-v1`. The calendar draws five Wednesday rounds and seven three- or four-day gaps between league fixtures. It uses the Saturday of the opening weekend and the final Sunday in May. All clubs share the same simulated league dates. The placement check covered all 20 club calendars, retaining all 68 scheduled European nights and at least three days between playable opening entries. A potential March domestic semifinal has its own date one day before the next league match if reached. This audit measures league-only rotation and match injury exposure. Training, international games and concurrent continental workloads have separate exposures.

A four-season replay managed Arsenal, Liverpool and Real Madrid and then returned to Arsenal. It settled 38 league matches each season and preserved the new save edition through each reload and job change. Each managed Premier League season recorded 722 rival team sheets. While managing in Spain the Premier League still completed 38 rounds and kept dated squad selection for all 20 clubs. In separate controlled fixtures an opponent's injury kept him out of the actual lineup and a transfer carried his existing return date to his new club.

The existing scorer book can keep 16 named outfield rows per club. The fresh edition raises that capacity to 40 for a rotated league squad. Each simulated background goal uses the players on the pitch at its minute and the report reads the same result. A first trial with the previous cap counted 1,179 unnamed rival goals in 20 seasons and could confirm seven Golden Boots. After using the full-squad book, the tuning run confirmed all 20 with zero unnamed rival goals.

The large sample found a specific emergency at Hull City. Eleven players were eligible, with two keepers and nine outfield players. The prior selection used only ten. The new rule put Jack Butland at centre-back, kept Konstantinos Tzolakis in goal and gave each player the correct registered identity. Replaying the original season reconciled all 722 rival team sheets.

## Season comparison

The completed 1,000-season sample recorded 722,000 complete rival team sheets and 703,000 consecutive-lineup comparisons. The 100 independent seasons recorded another 72,200 full sheets. Every originally screened goal, standings, leading scorer and managed injury measure passed with 976 confirmed Golden Boots. Match goals averaged 2.841, the points gap averaged 59.612, and the median top scorer had 26 goals. Using the same eligible lineup for pre-match forecasts reproduced the entire aggregate exactly. [First successful comparison](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48288321551/job/148250243048) · [Final source comparison](https://github.com/PapiSalgueroM/ballpark-hero/actions/runs/48289039365/job/148253467351)

| Rival measure | 1,000 seasons | 100 independent seasons |
| --- | ---: | ---: |
| Starting lineup changes | 2.209 | 2.220 |
| Unchanged starting elevens | 13.87% | 13.85% |
| Four or more changes | 19.65% | 19.77% |
| Changes after one to four days | 2.721 | 2.736 |
| Changes after five or more days | 2.090 | 2.100 |
| Substitute appearances per team match | 4.104 | 4.100 |
| Match injuries per 1,000 nominal player-hours | 24.962 | 25.063 |
| Unique players used per club | 22.925 | 22.976 |
| Unique starters per club | 20.817 | 20.844 |

The season sample averaged 24.92 opening players per club. Real clubs used an average of 27.55 to 28.70 over the observed seasons. The smaller simulated player pool limits who can make a start. A mean of 90.82 percent of used players started at least one match, above the observed 87.31 to 87.94 percent. Further registered reserve coverage is needed for the raw season totals. League-only short-gap rotation ran about 0.63 changes higher than longer gaps, compared with about 0.35 in the observed seasons. Both stayed within the predeclared screening ranges.
