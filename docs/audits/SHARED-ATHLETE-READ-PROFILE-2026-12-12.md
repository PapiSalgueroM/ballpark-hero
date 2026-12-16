# Shared athlete read profile

Soccer Career and NBA Shared Season use the same read shape for a saved athlete's name, age, position and overall rating. Each sport supplies its own units and saved position. The profile carries the existing actor and world identity when the source has those fields. Older Soccer Career saves can still display their profile without a world ID.

The initial 37 focused tests passed. A test first failed because Front office omitted the saved NBA age. Both NBA roles then displayed the same athlete and the updated age after rollover. An older Soccer Career save displayed its name, age, position and rating without changing its bytes. The profile read consumed no random draws or IDs. [Shared profile](../../src/lib/simulationAthleteProfile.ts) · [Profile tests](../../src/lib/simulationAthleteProfile.test.ts)

On the built route, Soccer Career kept the same world ID and exact save bytes through the academy, two senior seasons, a permanent transfer and reload. The NBA browser checked both roles at 320 and 1366 pixels. Both displayed the saved name, position, rating and renewed age while retaining the same 82-game season, 1,319 outcomes and following season. Opening a role did not write to the save. [Soccer browser](../../scripts/playSoccerCareerGoldenPath.mjs) · [NBA browser](../../scripts/qa/playNbaSharedSeason.mjs)
