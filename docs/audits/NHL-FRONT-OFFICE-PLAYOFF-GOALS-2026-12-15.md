# NHL Front Office playoff game scores

New NHL Front Office careers record a goal score and the actual simulated winner for each played game in the 15 best-of-seven playoff series. Each score uses the NHL goal law and a fixture stream seeded from the original game's draw. Team strength and staff edges still determine the game winner through the original probability. The bracket's two sides are shown by club name. Individual dates, venues and overtime status are unknown.

The score reader checks the saved season, bracket placement and clubs. It verifies every game winner against its score, counts both sides' wins, and requires the series to end at the fourth win. The existing bracket validation still checks division membership, advances each prior winner and matches the season champion. A damaged scorebook leaves that series total and the other valid scorebooks visible. Earlier saves continue to show the series totals they recorded.

## Verified source

- The new playoff tests, regular goal tests, goalie trial and NHL athlete postseason passed 20 cases across four files. The source log is `D:/dukb-dec16-n-nhl-playoff-goals-source-final.log`.
- Marked and older simulations matched complete draw tapes, the champion and all 15 aggregate rows, both with and without staff edges. Every stored game winner also matched the original draw against its series probability. Shared results use the exact saved scores and postseason slots, with unknown individual dates.
- Controls rejected reused series placement, mismatched clubs, a conflicting saved game winner and an extra game after the actual clinch. A changed bracket advancement was rejected independently.
- The mounted final stretch tested an ignored save, exact retry with the same random draw count, a current damaged series, and a draft rollover. The archive retained all 15 aggregate rows, the exact final scores and the separate regular-season receipt. The isolated damaged scorebook stayed unavailable.
- The offline QA preflight passed with `NHL_ROUND_OUTCOME_ARCHIVE=1` and `--playoff-goals --fixture-only`. It covered the existing regular fixture and 15 played playoff scorebooks through their clinchers.

## Verified Chromium build

- The `index-Dl9v2Vst.js` predecessor opened a new Boston world and failed at the playoff enrollment assertion. Its regular-season score receipt passed the same opening. The control log is `node_modules/dukb-dec16-n-nhl-predecessor.log` in the isolated verification checkout.
- The combined `index-CEckNoSv.js` build, SHA-256 `29372c606d0c666ac83ec1112ca1e82b5845c3fe539a13f3a640298b27e5a425`, passed at 390 and 1280 pixels. The first viewport accepted 86 playoff game scores and the second accepted 78, each across all 15 series. Both also verified all 80 regular scores. The counted log is `D:/dukb-dec16-n-nhl-playoff-goals-native-counted.log`.
- Both widths retried the exact ignored final-stretch save and the exact refused draft rollover, reopened the final, rejected a conflicting playoff game winner, and displayed all 15 verified series totals. An earlier totals-only playoff archive opened with its exact bytes. The regular-season overtime, calendar, and winner controls also passed.
