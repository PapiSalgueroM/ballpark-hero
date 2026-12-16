# Confidence Challenge terminal save retry

The final score can be shown even when both the eighth pick and the move out of its reveal were refused by storage. The visible score used the eighth pick, but a reload could reopen only seven saved picks. The final view had no save retry.

Confidence Challenge now keeps the latest refused choices available to the existing save check and offers Retry save. The retry uses the exact prepared bytes under the previous stored round's write fence. When another tab has stored a new round, its accepted result opens without an overwrite. [Confidence Challenge](../../src/components/higher-lower/ConfidenceChallenge.tsx)

Both mounted controls failed before the fix because an ignored eighth pick and finish left no registered pending save. Both passed afterward. One recovered a 90-point final with the eighth pick and the original cards, and reopened the same bytes. The other kept a different 60-point result already accepted by another tab without issuing another write. [Mounted controls](../../src/components/higher-lower/ConfidenceChallenge.test.tsx)
