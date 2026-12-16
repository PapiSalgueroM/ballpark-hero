# NHL Front Office regular-season goal totals

New NHL Front Office careers store goals for the managed club's four booked games per round, up to 80 games in a modeled regular season. The goal stream uses the original settled game draw to seed a separate fixture stream. Team strength determines the simulated winner, and the original overtime draw determines the result type. The goal totals use the NHL Season Center's scoring law and cap, with the same goal distribution for every opponent. Every overtime result ends one goal apart.

The shared score reader checks club, season, round, original teams, winner, the saved overtime flag and the allowed score margin. The calendar shows the original modeled round window. Individual fixture dates are unknown. The archive retains the original club's goals when the next season starts, including when a GM leaves after being fired. A missing or invalid goal receipt leaves the existing game labels, standings, injuries, and playoff series available. Older saves display their recorded winner and overtime flag.

## Verified source

- Three dedicated cases passed alongside the existing goalie trial and NHL athlete postseason tests, 16 cases across three files. The source log is `D:/dukb-dec16-m-nhl-round-goals-source.log`.
- A scored season and the original winner-only season matched the complete random tape and engine reports. The comparison covered the actual goalie trial, injuries, all 20 rounds, subsequent team moves, all playoff series and the offseason.
- The archive checked all 80 scores with exact winner and overtime flags. A deliberately impossible two-goal overtime margin removed only its affected score report. The goal archive remained assigned to the original managed club before the next seat's draft.
- The mounted board opened an actual new Montreal career, held the four outcomes on an ignored native write, and revealed exact scores after retrying the same serialized bytes. Reload preserved the accepted result. A corrupted overtime flag and a winner-only save both retained the original game outcomes. The earlier save stayed winner-only after playing again.
- The extracted season scoring law matched the original random draws and goal totals in both supported hockey scoring eras. An independent 8,000-game fixture sample checked plausible combined goals, regulation one-goal games and shutouts.

## Verified Chromium build

- The `index-Dh4eLqt1.js` predecessor failed at the new-world score receipt assertion after a real Boston opening. The actual receipt was absent. The predecessor log is `node_modules/dukb-dec16-m-nhl-predecessor.log` in the isolated verification checkout.
- The combined `index-Dl9v2Vst.js` build, SHA-256 `810d8ab2c7afa42cdf5d651dd557172a412d350cd02839cd10b71accbd124810`, passed the same opening and complete season at 390 and 1280 pixels. The witness used the existing deterministic simulated schedule after establishing that the real opening opted in. The local log is `D:/dukb-dec16-m-nhl-regular-goals-native.log`.
- At both widths, Chromium held Round 1 scores after an ignored local save and stored the exact held bytes on retry. Round 1 reopened with the same displayed goals after Round 2 and after a refused draft rollover was retried. The archive matched all 80 played scores, both season windows, and 15 postseason series. Separate rejected overtime, calendar, winner and playoff totals left unaffected records available. Earlier winner-only archives reopened with their exact bytes.
