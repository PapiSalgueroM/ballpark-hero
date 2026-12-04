# Shared basketball season audit and build plan

December 4, 2026. Source baseline is GitHub main at 622c53cf7. The Master Spec §22 and §30 and companion Blueprint §11 and §17 define the sport and additive rollout.

## Current paths

- NBA My Career enters through NbaMyCareer.tsx and lazily opens NbaMyCareerBoard and UsCareerBoard. Its v1 save can hold a prospect, active career, retired career or coach. Its yearly stats and team outcomes come from a separate career engine.
- NBA Front Office enters through NbaFrontOffice.tsx. Its v1 save already has a roster, rotation, league, scheduled fixtures, standings and draft/offseason flow. The default regular season is 80 games. The current engine derives regular season box totals from the same win draw it uses in the standings. It also supports postseason statistical replay.
- The standalone engines and their save keys are both active. Their previously simulated histories cannot be reconciled into one league record. The existing rotation-camp save code documents stale cross-renderer localStorage reads after a Web Lock, so the connected season stores its complete authoritative state in one IndexedDB transaction.

## Deliverable and checks

1. Add an opt-in Shared Season view at both existing URLs. Reuse Front Office schedule, rotation, scoring and playoff logic in a new modern world with fictional players. Verify 82 regular season games per team, 41 home games, unique results and a settled champion.
2. Give the athlete and team views one move and result ledger. Coach changes the lineup, athlete can train and see their actual rotation minutes, and either view can advance. Verify both agree after each navigation and reload. Compare points to the box totals and stats.
3. Save one revisioned season transactionally, including the offseason handoff. Run consecutive and batched turns with the same seed, reject stale writes and prove an interrupted write keeps the previous revision. Mount real older career and front-office saves and confirm the new mode never touches their keys.
