# NFL Front Office playoff match results

The selected live bracket, complete season recap, and earlier season archive use the shared scored match reader for previously settled NFL playoff games. The edition uses each saved bracket tie as its fixture identity and maps the four stages to modeled rounds 18 through 21. The original bracket's clubs and scores supply the match results. Individual kickoff dates are unknown.

The projection checks the season and the original bracket's frozen seeds, then replays that bracket's placement, score and winner validation. It carries forward only played ties, so a selected future round can show its pairings with empty scores. The archive also checks the saved champion. Earlier incomplete recaps retain their existing recorded display. The game logic, result rows and save schema stayed in place.

## Verified source

- Five source files passed 40 cases in 9.19 seconds, including the existing bracket draw comparison, shared bracket views, regular scored matches and four new playoff cases. The log is `D:/dukb-dec16-o-nfl-playoff-projection-source.log`.
- A normal live bracket showed all six exact Wild Card results and remained byte-identical while changing selection. Finishing the bracket through its normal control used the same shared reader for the complete 13-game recap.
- The previous season reopened all 13 exact scores with the same fixture identities. Changing the winner of its saved final removed the malformed bracket result while keeping its regular-season scores and original saved bytes.
- Independent controls rejected a duplicate tie, a game out of order, a winner outside the fixture, a game after a settled tie, an unsupported bracket version, an earlier format, and a malformed world ID.
- The offline `--playoff-projection --fixture-only` checks passed for a real simulated six-game live bracket and the complete 13-game playoff and 272-game regular archive fixture.

## Verified Chromium build

- The exact combined `index-DknFSGrH.js` build, SHA-256 `6ae7fec6b2188ee08ce84d9de2034d3912ac47356cfda1221705970ac5254870`, passed at 390 and 1280 pixels. The log is `D:/dukb-dec16-o-nfl-playoff-projection-native-reload.log`.
- Both widths showed the six exact Wild Card finals and the scheduled Divisional fixtures with empty scores. Changing between those rounds preserved the saved bracket bytes. Playing the rest produced 13 accepted finals and the displayed Super Bowl score. The accepted recap reopened byte-for-byte.
- A refused offseason save retried with the exact proposed bytes. The next season reopened 272 regular and 13 playoff scores. A tied saved playoff score withheld the affected bracket while keeping the regular results. A tied archived regular score rejected its edition.
- The source checks witness the shared reader invocation. The browser checks witness the same visible finals through the normal live, recap, and archive routes.
