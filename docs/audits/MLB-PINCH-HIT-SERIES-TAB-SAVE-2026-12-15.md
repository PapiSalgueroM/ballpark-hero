# MLB Pinch-Hit Series tab save

Pinch-Hit could show a finished scorecard and its best result after session storage refused the write. The visible warning explained the loss on reload, but offered no retry and left the result out of the app's pending saves.

The drill still uses session storage for the current tab. It keeps the prepared scorecard until reading the exact bytes back from that store, and Retry save uses the same result. The app's reload check now waits on a refused scorecard. The career save and unrelated local record stay separate. [Pinch-Hit Series](../../src/components/mlb-my-career/MlbPinchHitSeries.tsx)

Both mounted controls failed before the change because a finished five-RBI result was missing from the pending save check. Both passed afterward with a silent refusal and a caught quota refusal. In each case, the final card and five-RBI Best stayed visible, the page check detected the held bytes, Retry saved the identical bytes to session storage, and the next mount opened the same result. Neither the original career bytes nor the local record under the same key changed. [Mounted controls](../../src/components/mlb-my-career/MlbPinchHitSeriesSave.test.tsx)

Native Chromium on the exact L entry index-Dh4eLqt1.js passed at 390 and 1280 pixels. Each finished card stayed visible during a silent session storage refusal. Retry wrote the same bytes, and same-tab reload restored the five-RBI result and Best. The career and the same-name local record stayed exact. The build entry SHA256 was 70c98489c87faff775b122c3d48a032cb6e5f40dd3f946e17fd030f239806d59. [Native drill runner](../../scripts/qa/playCareerDrillWriteReadback.mjs)
