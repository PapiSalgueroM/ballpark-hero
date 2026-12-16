# NBA Front Office earned draft history

The classic earned draft now records each actual signing with its overall number, round, place in that round, club, original prospect ID and signed roster player ID. The picks enter the same accepted save as the draft cursor and roster. Standings lets players browse the last 40 recorded draft editions after the league rolls forward.

A marked franchise already part way through a draft records from its saved cursor. The archive marks that edition partial and gives the recorded slot range. Passed slots count toward the range and have no signing row. Earlier editions with no recorded selections remain absent. The abbreviated ordinary draft and unversioned save paths continue with their existing behavior.

All six mounted draft and offseason cases passed, along with 36 retained earned draft checks. The archive check matches all 60 numbered slots to the current club, original prospect and signed roster player, and verifies that the 2027 and 2028 editions can be opened from Standings. Refused commands hold the earlier bytes and retry the exact preparation. The partial fixture and the ordinary and legacy paths also passed. [Mounted tests](../../src/components/nba-front-office/NbaDraftRng.test.tsx)

Removing the archive assignment from an isolated copy failed both the complete and resumed draft assertions. No source case timed out.

The exact `index-DCAtE2r6.js` Chromium run opened all 60 earned signings in Standings after rollover at 390 and 1280 pixels. Their saved archive digests were `28062482eb0112656273a1e955795e13df89ae38c14af8f93229dfe079e3f783` and `7e1c59904b204da119c629e495fe546f1d17c3d3bc342e304e77457f6a0f9bf0`. Both widths replayed an ordinary draft without an earned archive. The preceding `index-DxQ7quHS.js` reached the earned class and failed the missing accepted season receipt check. [Native runner](../../scripts/qa/playNbaFrontOfficeRegularRng.mjs)
