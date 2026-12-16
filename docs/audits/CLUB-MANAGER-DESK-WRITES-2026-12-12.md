# Club Manager facility and academy saves

On the previous build, Training Ground showed level 7 while the browser's write lock was still held and storage still contained level 6. With a storage quota refusal, mounted Facilities and Academy views also displayed actions that had never reached the save. The same prospect could no longer be selected for retry.

Both actions now use the existing Club Manager write lock and publish results after it accepts the save. The academy commit also assigns the new graduate's squad role and recent appearance history using the same engine rule as the save reader. A native reload caught the earlier omission. The persisted graduate had neither field before the reader restored them, despite the signing itself succeeding.

The mounted controls refuse an actual write for the active save key, keep the old bytes and the available command, and accept the same command on retry. The promotion starts with an empty recent appearance record and receives the role chosen by the existing squad rules before the write. [Mounted regression checks](../../src/test/clubManagerDeskWrite.test.tsx)

The `index-UEHpFX3n.js` build passed both actual desks at 390 and 1280 pixels. With a native Web Lock held in a second tab, Facilities kept level 6 and Academy kept the prospect available. A quota refusal kept the exact bytes and produced no success cue. Retry wrote once. Facilities reopened at level 7, and Academy reopened with the single new graduate, the prospect removed and the exact accepted bytes. [Loopback browser check](../../scripts/qa/playClubManagerDeskWrites.mjs)
