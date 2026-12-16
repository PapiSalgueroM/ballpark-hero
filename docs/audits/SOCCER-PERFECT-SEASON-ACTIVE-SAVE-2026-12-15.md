# Soccer Perfect Season active save recovery

A refused draft pick or match reveal advanced the local board, while the app's refresh guard retried only finished seasons. An app-initiated reload could discard the still-visible action. The active draft now registers with the same retry path as a finished season. Retry writes the held run against the original accepted bytes and checks readback. The board can continue locally while the save is refused.

Daily and Unlimited have independent holds. A retry from one open mode settles that mode. The app refresh guard settles both. If another tab stores different bytes, retry adopts that mode's accepted run and leaves the other mode open. Site credit remains tied to an accepted finish, and practice finishes stay outside the site score.

The one-worker source run passed all 25 cases across the mounted game suite and app reload guard. A legal Daily pick survived an ignored browser write. The actual chunk reload entry point stayed on the page, retried the exact bytes, and permitted reload after the write was accepted. A new mount resumed at pick two with no completion credit. The second case adopted a different accepted Daily draft during refresh settlement with zero writes and the original Unlimited board still mounted. The exact hook and page from `163ed79ad` reproduced both active failures, including permitting reload while the pick was still absent from storage. Both terminal refusal controls passed on that predecessor. [Mounted tests](../../src/test/useSoccerPerfectSeason.test.tsx)

The source logs are `D:/CodexScratch/dukb-soccer-perfect-season-active-green.log` and `D:/CodexScratch/dukb-soccer-perfect-season-active-red.log`.
