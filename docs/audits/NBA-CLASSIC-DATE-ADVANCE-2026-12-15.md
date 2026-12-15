# Classic NBA Front Office date advance

The Play panel can settle several regular rounds up to a selected modeled date. It runs each round through the ordinary rotation, recovery, staff and standings logic. A saved rest decision applies to the opening round only. The batch stops after recording a new injury or staff offer so the next round stays available for a decision.

The last live trade window stays available when the GM desk is open, and the final stretch and playoffs still need their own Play action. Earlier or damaged calendars leave the ordinary round controls available with their save bytes held. [Earlier calendar evidence](NBA-CLASSIC-ROUND-CALENDAR-2026-12-15.md)

A batch prepares one save from the accepted franchise. The lock checks the same source bytes as the existing writer. The round history, standings, injuries and staff state reach the board after the write reads back exactly. A refused write holds the previous save and retries the same prepared bytes without running the simulation again.

All six new source checks passed within a 175-test run covering classic NBA and the other Front Office save readers. Three ordinary rounds and one date advance from the same post-tipoff roster consumed the same draws and produced a byte-for-byte save, including the one-round rest, rating records and standings. A silent refusal under the career lock produced exactly two attempts at the same save. The remaining checks exercised an injury, an actual staff approach, the trade and playoff boundaries, and two invalid calendar shapes. [Mounted source checks](../../src/components/nba-front-office/NbaDateAdvance.test.tsx)

## Exact browser verification

The candidate served `index-DvBWaO7M.js` with SHA-256 `b10a017fffe4feb4ea2b2d372b2c639b02f83e8bf6365bea0ff1df1cf6e8d47a`. At 390 and 1280 pixels, a normal Boston start played Round 1, entered a rest choice and reached November 23, 2026 through both the three ordinary rounds and a date advance. Each width saved the same 16 games and four round tallies in the two paths with 1,440 identical game draws. The accepted rest receipt remained in Round 2 only. An ignored write held the prior bytes and Retry saved the same prepared batch once. Reload reopened the exact save. The accepted-write control failed at the prior-byte assertion. [Native runner](../../scripts/qa/playNbaFrontOfficeDateAdvance.mjs)

| Width | Accepted save and reopened SHA-256 |
| --- | --- |
| 390 pixels | `2336965ddd0927465103b81f95a1632990e12912ac821e20fb040b84c979d991` |
| 1280 pixels | `c971f26a7bcff53a552075fb6210f5d2fe734dd20b0b5c79ea1ca91f54da2eb7` |

Both widths stopped after Round 5 when the simulation recorded a Jayson Tatum injury, leaving Round 6 available. An earlier undated branch reopened with exactly its original bytes and the ordinary Play control. The exact predecessor served `index-vzEhk8AF.js` with SHA-256 `4ffb4481301470e97e4f5fe01c0f17aad2db037846e8866839ac880571f171cb`. It created Boston, played the first round, saved the rest choice and completed the three ordinary comparison rounds. It failed the date selector assertion on the same admitted starting position.

The first browser comparison traced two additional global random draws in ordinary play to Supabase Auth's lazy storage capability probe. The browser runner leaves that client's calls on the native stream and feeds both simulation paths the same seeded stream. Production still uses the browser random stream for a new round. Persisting a separate game stream across fresh sessions remains open.
