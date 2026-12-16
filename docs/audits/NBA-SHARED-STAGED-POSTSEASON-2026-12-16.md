# NBA Shared Season postseason rounds

New linked worlds save the postseason in five steps. Play-in, first round, conference semifinals, conference finals and NBA Finals are available in order to either role. Each accepted step records which role advanced it, adds only the games from that step and keeps all previously saved scores and boxes. The Finals crowns the champion, closes season stats and unlocks rollover. Earlier worlds still finish the postseason with their original single command. [Player Career](https://douknowball.com/nba-my-career?season=shared) · [Front Office](https://douknowball.com/nba-front-office?season=shared) · [Board](../../src/components/nba-shared-season/NbaSharedSeasonBoard.tsx)

A new 2026/27 world pins a modeled April 13 to June 25, 2027 postseason. The play-in window is April 13 to 16. The next four modeled windows partition the remaining dates, and the upcoming round displays its own window. A game keeps its saved league season and round 42 coordinates. The calendar continues to accept earlier calendar-less and V1 records under their existing rules. [Calendar model](../../src/lib/nbaSharedCalendar.ts)

The existing IndexedDB revision check protects each round. The saved receipt makes the next stage unambiguous even when the selected club was eliminated and has no new box. The commit recomputes the selected stage against the previous accepted record and rejects divergent bracket, scores, health or provenance. New stages use independent seeds derived from the world seed and stage ordinal. They reuse series scoring, home-court ordering and the nine-player game minimum, with accepted recovery carried between rounds. Linked Front Office can set the rotation between rounds. Rollover retains the accepted record and opens a fresh season. [Bracket](../../src/lib/nbaSharedPostseason.ts) · [Simulation](../../src/lib/nbaSharedSeason.ts) · [Save authority](../../src/lib/nbaSharedSeasonSave.ts) · [Match events](../../src/lib/nbaSharedSeasonEvents.ts)

## Verification

The final calendar candidate passed 82 tests across the linked save, availability and calendar suites. They covered the genuine staged creator, both mounted roles, first-season play-in dates, a refused IndexedDB write and exact retry, a stale revision and stale stage, a rotation between rounds, eligibility recovery and a refused contradictory bracket. The previous source pass returned 155 out of 155 across 15 linked and classic NBA suites before the first-season calendar update. [Save tests](../../src/lib/nbaSharedSeasonSave.test.ts) · [Availability tests](../../src/test/nbaSharedAvailability.test.ts) · [Calendar tests](../../src/lib/nbaSharedCalendar.test.ts)

A separate source check compared 24 complete serialized checkpoints against Git commit `65c5c8ce3b787df8f1ccbb0059d59f4b07265a4d`. The three seeds each completed two editions and covered an opening without a calendar, the 2026 V1 calendar and the 2027 V2 calendar. The digests below are of the full save after rollover. The opening, regular-season completion, postseason completion and rollover bytes all matched.

| Seed and club | Completed edition | Champion | Scores | Full next-save SHA-256 |
| --- | --- | --- | ---: | --- |
| 26 BOS | 2026 V1 | NYK | 1,319 | `e367b8807d30f5d8061db88d44010bff8cf6a2bf1d4211ba4fc3978fea813913` |
| 26 BOS | 2027 V2 | POR | 1,319 | `1ff4ac3f0eb2402bf91b4326e2de8f08e46fb06b8f6ee125f9b07bb4971ef5a8` |
| 48219 BOS | 2026 V1 | MIN | 1,319 | `0cb74af2f6fb5ea291a5cb819c3afe75054ad9037dcc415597ea55112d92f437` |
| 48219 BOS | 2027 V2 | BKN | 1,324 | `da49912e940413032081b605ac64b80c334399110550efb2fdd8fa20d382048a` |
| 1956 OKC | 2026 without calendar | UTA | 1,316 | `f074f6d402782889673d6769f803f76098730299b96f524e19f634c0c9827167` |
| 1956 OKC | 2027 V2 | ORL | 1,317 | `882328a277ff03c3afa1596dcc29e6a7f92b23eba8c1df12d273d0fbf9275a51` |

The exact earlier `index-C8uUaC-V.js` build passed the native control at 390 pixels. Front Office created and played the normal 41 regular-season rounds. The save had no staged receipt or next-round button. One Play postseason click saved all 21 series in one revision and kept all 1,230 regular-season scores. The entry SHA-256 was `ecbe38ead02a88a7153ebacacc5ffc381132c3756a32e1ca3c7f00e76e693e47`.

The exact `index-BWUfGeMa.js` build passed five offline Chromium runs. The 390-pixel witness admitted a new Front Office career, completed the 41 regular rounds, showed April 13 to 16, and accepted only six play-in fixtures. A reload returned to the first round with the same bytes and all 1,230 regular scores. The entry SHA-256 was `cc1601f597f2cbe57c421ee1fec6e177fc1a1653bf3b8dbda2312cddd1cab81d`.

At 390 and 1280 pixels, both linked roles showed the same saved play-in dates on either side of the 2026 rollover. Every postseason stage saved exactly one revision. The browser refused one Finals write and one rollover write, compared the prior bytes and accepted one retry each. Ordinary, staff and manager rollovers reopened the saved calendar, results and regular-season starts. The sibling world stayed exact. [Dated rollover](../../scripts/qa/playNbaSharedRollover.mjs)

On that same build and both widths, an earlier V1 world showed Play postseason and committed 21 series in a single revision. The test reopened its legacy edition, held both roles to the saved bracket and refused three contradictory recaps without a write. The shifted V2 window was also refused byte for byte. The league authority check reopened the saved 117 to 116 Oklahoma City win over Boston and its four-of-eight eligibility delay in Player Career. [Earlier one-click and bracket controls](../../scripts/qa/playNbaSharedCompetitionRules.mjs) · [Dated rollover](../../scripts/qa/playNbaSharedRollover.mjs)
