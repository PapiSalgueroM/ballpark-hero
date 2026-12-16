# NHL Perfect Season Daily results

The previous terminal save treated any readable result for that date as acknowledgement. If local storage returned a different tab's result after the write, the active tab could award itself credit and remove the saved draft. The terminal retry also issued a fresh save command while keeping the result reveal available.

NHL now uses the same confirmed Daily receipt as NBA and NFL. It holds the result and saved draft through a refused or ignored terminal write. An accepted result credits the current tab once and clears the draft when its saved bytes still match that tab's copy. A different accepted result reopens from storage without granting credit or clearing the draft. The existing draft format, wheel replay, Classic timing and Cup series still use their existing inputs.

All 16 cases in the combined NHL and MLB mounted file passed. The NHL cases cover exact refused retry, replaying a complete draft after reload, a different accepted peer returned during readback, and a newer draft arriving before terminal acknowledgement. Retained tests also cover the incomplete draft replay, Classic result timing and Cup series. [Mounted tests](../../src/test/perfectSeasonArchiveDaily.test.tsx)

The exact H predecessor `052eb3013` failed all four isolated terminal checks. It opened the reveal after a refused write, had no separate receipt identity when resuming the completed draft, removed the local draft on peer readback, and removed a newer draft during its own result write. The control completed without a timeout.

The complete focused run against the exact `index-DxQ7quHS.js` source passed 101 cases, including all 16 NHL and MLB Daily cases in the shared file. NHL used the mounted routes and controlled browser storage. The available offline NHL fixtures contain team and goalie responses. Native draft selection also requires a complete qualifying archive index. [Mounted NHL and MLB cases](../../src/test/perfectSeasonArchiveDaily.test.tsx)
