# New signing clauses and player-agent records

## New contracts in Club Manager

Report `acd2992c` asked to add a release clause to an incoming player's contract. The personal terms screen now lets the manager choose a fresh clause with the new club. The player accepts a lower wage in return. The benefit uses the existing renewal concession and the clause itself follows the same valuation rule. The club-to-club fee and signing bonus still settle separately. Other clubs can trigger the new clause through the existing incoming-bid system.

In `index-BOsFkNew.js`, both widths signed Haaland on a five-year deal after retrying a refused write. The existing transfer cost £51m and the test signing bonus was £21.2m. Adding a future release clause wrote £102m to his Chelsea contract at 82k a week. The existing plain contract path at both widths left the new clause unset. The browser kept the held negotiation and generation when the new contract write was silently ignored. The real retry saved once, and the resumed result stayed exact after the existing recent-match field normalized. [Transfer browser runner](../../scripts/qa/playClubManagerReleaseClauseTerms.mjs)

The same underlying save repair applies to ordinary and packed Club Manager saves. A no-op keeps the old generation and offers a retry. If storage changed but the output could not be confirmed, the writer preserves the generation change and refuses to acknowledge those bytes. The packed rollover predecessor test reported success after a no-op. The current test keeps the old season review, saves its exact checkpoint when retried, and preserves the ordinary lost-readback guard. [Packed and legacy checks](../../src/test/clubManagerCheckpoint.test.tsx)

## Player-agent play

Report `ff451e91` asked to play as an agent. Club Manager Help now links directly to Contract Chaos, the existing agent game with Daily and Free Play. The agent negotiates for a generated client and follows five seasons. The saved book now shows the eight most recent clients, their signing clubs, their scores and final ratings. Existing scores and Daily records retain their original saved fields.

At both browser widths the real Help link opened Contract Chaos from a legacy save. The player countered for a starting role at lower wages. A silently refused signature kept the same terms and hid the unaccepted outcome. Retry committed the identical request, five seasons played through, and the recent client card reopened from the accepted receipt. The history limit and refusal rules have independent negative controls. A retry that can no longer verify an old receipt after eight other signings preserves the newer records and avoids counting the earlier signature again. [Native agent runner](../../scripts/qa/playContractChaosSigningSave.mjs) · [Retry and receipt tests](../../src/test/contractChaosSigningSave.test.tsx)
