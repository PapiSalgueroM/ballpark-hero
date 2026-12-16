# Snapshot loading status

The built snapshot cover now shows a short status while React waits for the shared stylesheet. If the app entry fails or the cover reaches its 12-second deadline, the original guide and links become visible. A late app entry still replaces the cover and guide when it mounts. Vite applies this to the built snapshots. [Cover and recovery](../../vite.config.ts) · [App entry](../../src/main.tsx)

The earlier 768-pixel College Grid sweep sampled zero body text. A deliberate stylesheet delay reproduced it on the earlier build, while three uncontrolled loads and the held route module followed their usual app paths. The original sample has no individual resource timings. [Earlier sweep evidence](OFFLINE-REGRESSION-BATCHES-2026-12-12.md#whole-site-route-sweep)

At 320, 390, 768 and 1366 pixels, `index-BH2bO1L8.js` showed the loading text on College Grid and Football Grid while the real shared stylesheet was held. React removed the cover when it mounted. Blocking the app entry exposed the exact stored guide markup and internal links. Holding that same entry past the deadline also showed the guide, and releasing it opened the game. The scope includes a stylesheet hold past the app's five-second escape. The earlier build failed the visible-text assertion. [Browser controls](../../scripts/playSnapshotBootStatus.mjs)

The route sweep recognizes this specific visible status at its existing checkpoint and waits for the cover to clear. It then reads the visible page and applies the same copy and layout assertions. An unsuccessful body read appears as a browser failure with its reason. [Route sweep](../../scripts/sweepGames.mjs)
