# Career Ladder and Transfer Path table replay

The veteran-offers workflow blocks production traffic. It exercises all six sections of `simCareerFallback.mjs` using public football statistics read from Supabase on 21 December 2026. A pass establishes parity at capture time. The live checker still reads the tables by default when run directly in an authorized live environment.

The capture contains 253 professional players, 3,641 season rows and 418 independently selected season rows for 30 players. It contains no site accounts or career saves. The export substitutes each player's rank in UUID order for the database key. This preserves the sort order at page boundaries. The regular Supabase client still issues the player query, four season pages and two requests for each sampled player.

## Reproduce offline

```sh
export SIM_NETWORK=offline CAREER_FALLBACK_CAPTURE=1
ONLY=simCareerFallback node scripts/runAllSims.mjs --browser
for fault in split stale; do
  CAREER_CONTROL="$fault" NODE_OPTIONS="--require=$PWD/scripts/lib/offlineTransport.cjs" node scripts/simCareerFallback.mjs
done
```

## Refresh after reviewed data changes

Use a consistent read of the two public tables. Order players by name, seasons by player key then sort order. The arrays in `scripts/data/careerTableCapture20261221.json` use the following field order.

| Array | Row |
| --- | --- |
| players | UUID rank starting at 1, player_name, nationality, position |
| seasons | player UUID rank, sort_order, season, club, goals, assists, appearances, market_value |
| sample | player UUID rank, player_name, nationality, position, independently fetched season rows |

Select the sample in a separate query. Use zero-based name ranks `floor(i * player_count / 30)` for `i` from 0 through 29. For each player, query their seasons by player ID, ordered by sort_order. Return the six fields from season through market_value. Preserve null assists. Verify that every player and season key is unique and all sample rows agree with the full export.

Compare changes with the correction ledgers and the generated fallback before updating the dated capture, counts and SHA-256 in `scripts/lib/careerTableCapture.mjs`. Keep the capture independent of the generated TypeScript file. Run both controls and the normal comparison together.
