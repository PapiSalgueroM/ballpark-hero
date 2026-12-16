# Finals Sprint Practice save retry

A silent browser storage refusal could show a new Practice round even though the saved round was still missing. The next guess then closed the round. A silently refused move could also show a new clue before the score and clue reverted to their earlier state.

Practice now holds its latest round in the current tab when a write returns without retaining the bytes. The player can keep answering, finish on the original clock and retry the same saved result. Retry checks the earlier stored round and opens a different accepted peer round without replacing it. The existing Practice path for a thrown storage quota error and the Daily save and midnight rules continue through their original checks. [Finals Sprint](../../src/components/game/FinalsSprintPreview.tsx)

Both new mounted controls failed on the earlier source. It dropped the active board on the first guess after an ignored opening and held nothing when a mid-round write was ignored. The full ten-case file passed after the fix. The main control kept two answers, finished on the original deadline, retried the same result bytes, and reopened the same result. The peer control recovered the other tab's accepted deferred clue without a write. [Mounted tests](../../src/test/FinalsSprintPreview.test.tsx)
