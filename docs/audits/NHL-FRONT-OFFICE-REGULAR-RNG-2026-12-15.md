# NHL Front Office regular round replay

New dated NHL Front Office franchises opt in to regular round RNG version 1. Each ordinary round from 1 through 19 derives its stream from the saved world identity, season and round, then supplies it to the existing game simulation and rival roster moves. The staff desk tick already uses its deterministic inputs. The actual injuries, goalie trial, ratings, modeled scores and round reports follow the same engine and save receipt.

Earlier calendar and scorebook saves without the RNG marker retain their ambient round stream. Round 20 and its combined playoff action also use the original ambient stream. A save with an unsupported marker or a missing world identity opens the existing save error view and keeps its original bytes.

## Verified source

- Four NHL suites passed 16 cases in 16.30 seconds. The log is `D:/dukb-dec16-r-nhl-regular-rng-source.log`.
- Three ordinary rounds, one dated advance, and a restart from the first accepted checkpoint produced identical saves under different ambient random activity. The receipt carried 12 goal scores, four goalie trial starts and the development result. An ignored batch save retried the exact proposed bytes.
- A marked batch stopped after its second-round injury and retained the same injury and staff data as the original engine on the keyed stream.
- The combined last round and playoffs produced the same original draws and results on marked and earlier saves. The earlier dated advance kept its existing ambient behavior. Two malformed marker inputs opened the save error view with exact bytes preserved.
- The native runner syntax and `--seeded-rounds --fixture-only` preflight verified the real modeled end date, goalie booking, and suitable regular round fixtures.

## Verified Chromium builds

- The exact `index-DVTG3u28.js` predecessor, SHA-256 `dbad74d11240778a26f2bf7843e2aa8a48da80b4eebd4cbf5d0d4af21ac277e3`, opened a dated Montreal franchise and saved its goalie booking. The runner then failed on the missing prospective RNG marker. The log is `D:/dukb-dec16-r-nhl-regular-rng-predecessor.log`.
- The exact `index-QOLaRjUD.js` build, SHA-256 `46928fc2fff0e653b2f525092af6ffe58cb204589a2c5e3c5c24a0e0ca24aa2f`, passed at 390 and 1280 pixels. The real opening minted a world and its marker. The deterministic fixture replayed three ordinary rounds, one dated batch and a saved first-round checkpoint under distinct ambient values. Each width matched 12 goal scores, four goalie starts, the development receipt and the exact saved bytes.
- An ignored write preserved the earlier save until retry wrote the exact prepared bytes. The simulation used zero ambient draws through all three paths and retry. The runner isolated the lazy client's separate storage probe with the original browser random function. The counted log is `D:/dukb-dec16-r-nhl-regular-rng-native-ambient.log`.
