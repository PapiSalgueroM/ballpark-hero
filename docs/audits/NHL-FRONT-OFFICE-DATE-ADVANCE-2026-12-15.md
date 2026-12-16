# NHL Front Office date advance

A franchise with an accepted modeled calendar and booked fixtures can play through the last day of a future round window. The batch uses the normal round simulation, including four managed matches, injuries, ratings, roster moves, the desk tick and any booked goalie trial. The selector shows the year because the NHL season spans two calendar years.

With the desk enabled, the open trade window caps date advance at Round 15. A pending staff offer pauses date advance, and a newly recorded club injury or staff offer stops a running batch immediately after that round. The last ordinary date step is Round 19. Round 20 and the playoffs still run through the final-stretch button. Earlier undated saves use their existing ordinary round action, and a missing fixture slate limits available dates.

The batch keeps its proposed league, staff and history together until the save authority reads back the exact serialized bytes. A refused write can retry without playing another round. If a different tab has already saved, its version remains authoritative.

## Verified source

- Four files passed 16 cases in 11.93 seconds, covering the new date flow plus goalie trial, regular goals and playoff scores. The source log is `D:/dukb-dec16-q-nhl-date-advance-source.log`.
- Three ordinary rounds and one date advance used the same random tape and produced identical save bytes, including 12 goal scores and the booked goalie trial's four starts and development result. No batch outcomes appeared while the save was held. Retrying wrote the exact proposed bytes, and reopening showed the next round.
- Separate controls verified a first new injury, a newly opened staff offer, the existing trade deadline, the independent final stretch, a shortened booking, an earlier undated save and a newer peer save.
- The native runner syntax and offline fixture preflight passed. The simulation verified an actual goalie booking, the modeled end date, and deterministic play streams for three clear rounds and for a second-round injury.

## Exact predecessor

The `index-DdIMAapg.js` build, SHA-256 `e7093b253e5366c3265f33ae213d19fe71257d148c9364f16f7f6cc4807faf85`, let a new Montreal franchise book Jacob Fowler's goalie trial and play an ordinary round with four saved goals. The 390-pixel control then failed at the dated-picker assertion as expected. The log is `D:/dukb-dec16-q-nhl-date-advance-predecessor.log`.

## Verified Chromium build

- The exact `index-DVTG3u28.js` build, SHA-256 `dbad74d11240778a26f2bf7843e2aa8a48da80b4eebd4cbf5d0d4af21ac277e3`, passed at 390 and 1280 pixels. The log is `D:/dukb-dec16-q-nhl-date-advance-native.log`.
- Both widths opened Montreal normally and booked Jacob Fowler through the contributors screen. One date advance and three ordinary rounds consumed the same 1,740 draws and produced identical saves with 12 final scores and the completed goalie trial. An ignored write kept the earlier bytes. Retry wrote the exact held snapshot, and Round 4 appeared after reload.
- Both widths stopped after a recorded second-round injury, capped the trading-period date at Round 15, kept the final stretch separate, and played an earlier undated opening through its ordinary action.
