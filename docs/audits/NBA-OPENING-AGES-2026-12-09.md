# NBA Front Office opening ages

Collected December 9, 2026 (ET) against the 300 players in the existing NBA Front Office seed at 43c9a14c6. Ages are measured on October 20, 2026, the first day of the 2026-27 regular season. The NBA and its broadcast partner independently list October 20 on their schedules. [NBA schedule release](https://www.nba.com/news/2026-27-nba-regular-season-schedule) · [NBC Sports schedule](https://www.nbcsports.com/pressbox/press-releases/nbc-sports-announces-its-complete-2026-27-nba-regular-season-schedule-featuring-100-games-across-nbc-peacock-and-nbcsn)

The game retains its curated opening roster. Team and position in each saved source key come from the game seed. The observed December clubs were used to find biographies and do not establish opening-day team membership. This audit verifies birth dates only. It does not verify contracts, ratings, current membership or real-world retirement status.

## Source coverage

- Nikola Jokic roster sources. [NBA roster](https://www.nba.com/team/1610612743/nuggets/roster) · [ESPN roster](https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/7/roster)
- Kevin Durant roster sources. [NBA roster](https://www.nba.com/team/1610612745/rockets/roster) · [ESPN roster](https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/10/roster)
- Victor Wembanyama roster sources. [NBA roster](https://www.nba.com/team/1610612759/spurs/roster) · [ESPN roster](https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/24/roster)

- NBA.com returned 30 public 2026-27 team roster pages with 525 listed player rows. The roster payload includes `PLAYER_ID`, `PLAYER` and `BIRTH_DATE`.
- ESPN independently returned 30 public 2026-27 team roster responses with 529 listed athlete rows. The response includes `id`, `displayName` and `dateOfBirth`.
- Players absent from one or both current lists were checked against their NBA player profiles and either an archived 2025-26 ESPN roster or a separate biographical source. The ESPN archive was read through the SportsDataverse mirror. The archive SHA-256 was `6353a0891daa2949b24888fedbf111cd53f08548bfe3d1641430405bbe0d3b0a`. [ESPN roster archive](https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_nba_rosters/rosters_2026.parquet)

The join strips accents, case, punctuation and spaces for comparisons only. It requires a unique source identity and the exact same calendar date. Listed names matched the seed directly or used one of the reviewed aliases below. No approximate spelling matches or inferred ages were used. The output has 300 distinct seed keys and 300 distinct NBA player IDs, with matching dates for 285 current roster pairs, 11 NBA profile and archived ESPN pairs, and four NBA profile and independent biography pairs. Every date round-trips as a calendar date and yields a plausible opening age.

### Name variants

- Bobby Portis appears as Bobby Portis Jr. with NBA ID 1626171 and Bobby Portis with ESPN ID 3064482.
- Jimmy Butler appears as Jimmy Butler III with NBA ID 202710 and ESPN ID 6430.
- Nicolas Claxton appears as Nic Claxton with NBA ID 1629651 and ESPN ID 4278067.
- Ron Holland II appears as Ronald Holland II with NBA ID 1641842 and ESPN ID 4683771.

### NBA profiles and archived ESPN roster

| Seed name | NBA profile | Archived ESPN ID |
| --- | --- | --- |
| Bruce Brown | [1628971](https://www.nba.com/player/1628971) | 4065670 |
| Jonas Valanciunas | [202685](https://www.nba.com/player/202685) | 6477 |
| Maxi Kleber | [1628467](https://www.nba.com/player/1628467) | 2960236 |
| Andre Jackson Jr. | [1641748](https://www.nba.com/player/1641748) | 4432190 |
| Antonio Reeves | [1641810](https://www.nba.com/player/1641810) | 4592686 |
| Kelly Olynyk | [203482](https://www.nba.com/player/203482) | 2489663 |
| Ron Holland II | [1641842](https://www.nba.com/player/1641842) | 4683771 |
| Tyrese Martin | [1631213](https://www.nba.com/player/1631213) | 4397179 |
| Ochai Agbaji | [1630534](https://www.nba.com/player/1630534) | 4397018 |
| Guerschon Yabusele | [1627824](https://www.nba.com/player/1627824) | 4017844 |
| Rob Dillingham | [1642265](https://www.nba.com/player/1642265) | 4684275 |

### Independently checked biographies

ESPN lists March 14, 2002 for Zach Edey. The NBA, Purdue and FIBA agree on May 14, 2002. The shipped date follows those three sources.

- Zach Edey. [NBA profile](https://www.nba.com/player/1641744) · [Independent biography](https://purduesports.com/sports/mens-basketball/roster/season/2023-24/player/zach-edey) · [FIBA profile](https://www.fiba.basketball/en/players/252306-zach-edey)
- Lonzo Ball. [NBA profile](https://www.nba.com/player/1628366) · [Independent biography](https://www.basketball-reference.com/players/b/balllo01.html)
- Keon Johnson. [NBA profile](https://www.nba.com/player/1630553) · [Independent biography](https://utsports.com/sports/mens-basketball/roster/keon-johnson/12645)
- Jaden Ivey. [NBA profile](https://www.nba.com/player/1631093) · [Independent biography](https://purduesports.com/sports/mens-basketball/roster/player/jaden-ivey)

The application adds individual biographical facts indexed by the existing game seed. Source pages, images, copy and statistical feeds are excluded from the application. No general republication license for those source services was established. [NBA site terms](https://www.nba.com/termsofuse)
