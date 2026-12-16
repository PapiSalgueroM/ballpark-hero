# NHL Front Office postseason replay

New dated NHL Front Office franchises enroll in postseason RNG version 1 independently of regular round RNG. The final regular round uses the original ambient draws for its games, injuries, goalie trial and rival roster moves. The resulting league and staff state then supplies the existing playoff bracket. Only that playoff engine consumes the world-and-season stream.

Earlier franchises, including saves enrolled in regular round RNG alone, retain their original final-round and playoff stream. The playoff scorebook keeps its existing game and series order. Individual playoff dates remain unknown. An unsupported postseason version or a missing world identity opens the existing save error view and preserves its bytes.

## Verified source

- Five NHL suites passed 18 cases in 20.82 seconds. The source log is `D:/dukb-dec16-s-nhl-playoff-rng-source.log`.
- A normal Round 19 saved the first two starts of a booked development trial. Resuming the final stretch consumed the exact original final-round tape, retained all four starts and the development result, and produced the existing engine's expected goals and all 15 playoff scorebooks in order.
- Different ambient tails after the same final regular tape prepared identical postseason save bytes. A silently ignored final write kept the previous checkpoint. Retry wrote the exact prepared bytes without another random draw.
- The earlier regular-only and unmarked final-stretch compatibility tests matched their complete ambient draw tapes and all scores. Older date advance and the separately malformed regular and postseason marker controls also passed.

## Exact predecessor

The `index-QOLaRjUD.js` build, SHA-256 `46928fc2fff0e653b2f525092af6ffe58cb204589a2c5e3c5c24a0e0ca24aa2f`, opened a dated Montreal franchise, saved the real goalie booking and carried the expected regular RNG marker. The 390-pixel control then failed on the missing postseason marker. The log is `D:/dukb-dec16-s-nhl-playoff-rng-predecessor.log`.

## Verified Chromium build

- The exact `index-B4cFBT0y.js` build, SHA-256 `e2563bb5b01ecf2e3d253229609c54b0d087684430814a41efaf091231ebceea`, passed at 390 and 1280 pixels. The log is `D:/dukb-dec16-s-nhl-playoff-rng-native.log`.
- At 390 pixels the final regular round used 586 original draws and the playoffs recorded 88 keyed scores. At 1280 pixels it used 584 original draws and recorded 84 keyed scores. Each fixture completed all four booked goalie starts and all 15 series in bracket order.
- Both widths used the same final-round tape with different following ambient values. The successful close and the silently refused attempt prepared identical bytes. Retry drew no further simulation numbers, and the final scorebook reopened on reload with the exact accepted bytes and unknown individual game dates.
