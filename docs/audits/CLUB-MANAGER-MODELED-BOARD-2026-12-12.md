# Board expectations for modeled Korean and Japanese teams

Every playable K League 1 and J1 club initially received a title demand in the model. The generated squads were close enough in simulated strength to trigger the whole league's title band. The board harness caught four lower-ranked Korean clubs with that target. Opening actual Korean and Japanese careers reproduced the title demand.

New appointments and season objectives for these generated-squad leagues now use the same top-half policy as the modeled Chinese Super League. The six focused checks cover new Korean and Japanese careers, the existing Chinese policy, Arsenal's title objective and reopening an earlier saved target. The saved older objective remains in place. The fuller board harness also passed after the change. [Season-opening checks](../../src/test/clubManagerModeledBoard.test.ts) and [Board expectation harness](../../scripts/simBoard.mjs)

The `index-B0T63wW7.js` build showed the new top-half targets for Incheon United and Avispa Fukuoka in the actual board view at 390 and 1280 pixels. Incheon held sixth and Avispa held tenth as the qualifying positions. Both widths still showed the original title target from an earlier save and kept its exact bytes. [Loopback verification](../../scripts/qa/playClubManagerModeledBoard.mjs)
