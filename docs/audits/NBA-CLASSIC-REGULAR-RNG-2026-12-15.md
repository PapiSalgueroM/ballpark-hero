# Classic NBA Front Office regular-season random stream

On the normal create-franchise path, new dated NBA Front Office worlds save regular-season stream version 1. A regular round derives its draws from the saved world ID, season and round number. The same accepted starting state and decisions produce identical records through ordinary play or date advance, even when browser activity draws different random numbers. Generated minimum signings at tipoff use IDs scoped to that accepted world and season.

Previously saved worlds keep their original simulation stream when they load, play or reach another season. A marked world whose calendar cannot be read still uses its versioned stream on the ordinary Play path. A save with an unsupported stream version or a marked save without a valid world ID enters recovery with the stored bytes held.

The regular games in Round 20 use the versioned stream. The play-in, playoffs, draft, summer and media choices still use their existing random inputs. The accepted archive retains earlier rounds, series and player IDs. The stream starts from the accepted opening roster and schedule already in the franchise save. Creating a new franchise does not regenerate an earlier league.

All 214 focused tests passed across 22 files. The mounted tests created Boston before tipoff and forked the same accepted save through three ordinary rounds and through the date selector. The exact candidate matched despite different ambient draws, with a stable unique ID for every generated reserve. An ignored write preserved the opening bytes and accepted the same prepared batch once on retry. A second Boston career reached its regular-season finale, played the playoffs, answered the press, delegated the draft and opened 2027. Two Round 1 attempts from that accepted 2027 state matched exactly and kept all original 2026 injury IDs available in the archive. An older dated franchise carried on to its next scheduled year without introducing the marker. [Mounted tests](../../src/components/nba-front-office/NbaRegularRng.test.tsx)

The separate tipoff forecast harness passed all 11 cases, including the real trade, waiver, signing and minimum-fill paths. Its standalone Node child used a test-only CommonJS export adapter for the installed text-compression package. [Tipoff harness](../../scripts/simNbaTipOffForecast.mjs)

## Exact browser verification

The verified build served `index-DmKvBCAg.js` with SHA-256 `7eae8a14b8a9d927717ce60bdecb5f61a61b28a21093f135daaffa0712620c4e`. At both 390 and 1280 pixels, starting Boston through the normal team chooser produced the saved version and a roster awaiting its minimum signings. The two paths each completed the same three rounds and kept the same 116 generated reserve IDs despite different browser random streams. An ignored write kept the original roster and save. Retry accepted the prepared bytes once.

| Width | Accepted save after Round 3 and retry | Accepted 2027 Round 1 from two new documents |
| --- | --- | --- |
| 390 pixels | `66d55d6951e75108da83c3c7512c2bd57f9a321565965a785281f66640a574da` | `c4f35f60cd2fb3074149257751def79832ea1002824062c8800003afcbdc0635` |
| 1280 pixels | `75ded774af12876ea1ba7ec04a788e6654d9b09c84657278b4333f3a8a662268` | `040a7b4330297559e2acf2dadc6712064951deab563d4f37d23c45b4de36af2a` |

The browser journeys also completed the 2026 playoffs and a delegated draft. Both later-season branches kept the recorded 2026 injury's player ID and agreed on the full 2027 Round 1 save. A control that removed the saved stream version reached the date action and failed exact pre-tipoff parity. The earlier exact build `index-NxUxAKaM.js` with SHA-256 `b1bb0c0677e7994a44c88a1fb778f32388bfc6ec562826d80ad0d614b30da0cc` failed when the normal chooser admitted Boston without the stream version. [Native runner](../../scripts/qa/playNbaFrontOfficeRegularRng.mjs)

The earlier date path was rechecked at both widths using a dated save in the pre-version format. Each branch kept its four round tallies, one-round rest, exact retry and later injury stop. The undated case reopened with its original bytes. The accepted-write control failed at the previous-byte assertion. [Date compatibility runner](../../scripts/qa/playNbaFrontOfficeDateAdvance.mjs)
