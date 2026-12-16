# Soccer Career practice save retention

## Confirmed behavior

- Transition Cup applied legal moves to its open run when its storage write was refused. The app had no pending save to retry, and Back to practice discarded the run. Existing cup saves contain only the moves needed to replay the run.
- Break the Press displayed a refused best as available for the visit. Changing tactical boards, entering the Cup or leaving training discarded it. The training dialog could also unmount either game through Close, Escape or the backdrop.

## Changes

- Transition Cup uses the existing exact local save writer and locks on the original cup key. A refused turn stays playable and a later turn can extend the held move array. Retry writes the same deterministic move array. If a peer has already changed the cup, the board offers to reopen that peer's saved run.
- Break the Press uses the same writer on the original key for each board. A shorter winning path can improve a held path. The writer compares the expected bytes under the board lock and checks exact readback. If a peer saves meanwhile, the board replays the peer's path and keeps its bytes when it wins in the same number of passes or fewer. A strictly shorter local win can still save against the slower peer's exact bytes.
- Practice navigation and the training dialog's close controls retry outstanding practice storage before leaving. The boards stay open when the write is still refused or in progress. The same pending save protects app-initiated refresh. The cup and best records keep their existing array formats. Practice retains its existing separation from seasonal training rewards.

## Verification

- The one-worker offline source run passed 32 of 32 across `soccerTransitionCupBoard`, `breakThePress`, `soccerTransitionCup` and `soccerPracticeLifecycle`. It covers same-tab progress during refusal, byte-identical retry, reopening, the native lock boundary, a changed cup in a peer tab, and faster, equal and slower replayed bests. The mounted dialog exercises all three close controls.
- The same mounted tests with byte-pinned product files from `163ed79ad` reproduced six failures across the new cases and passed the six retained cases. With only `TrainingPanel` restored to its predecessor, a genuine held best still let Close, Escape and the backdrop invoke the dialog's owner callback three times. The current handlers invoke it only after the save settles.
- Source logs on the workstation are `D:/CodexScratch/dukb-soccer-practice-receipts-green.log`, `D:/CodexScratch/dukb-soccer-practice-receipts-red.log` and `D:/CodexScratch/dukb-soccer-practice-close-red.log`. Exact-build and browser verification are tracked by the combined candidate.
