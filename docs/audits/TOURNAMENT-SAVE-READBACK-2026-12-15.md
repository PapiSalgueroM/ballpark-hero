# Tournament save acknowledgement

Missing XI Unlimited uses the browser lock when replacing or clearing the current draft. Storage can return successfully from a deletion while the previous bytes are still present. The board now waits for the expected bytes or the confirmed empty key before advancing. If the save changed under another tab, the stale tab leaves the newer board in place.

The local build `index-B-mkCiJa.js` passed the real route at 390 and 1280 pixels. Each browser reopened the earlier V1 save, queued actions behind a held Web Lock, exercised a stale reveal, ignored one actual deletion and ran the exact retry. The old `index-DmKvBCAg.js` reached the ignored deletion and failed the check for the refusal message. Eight checks passed in the mounted Missing XI draft suite.

Soccer Perfect Season now requires a matching readback before clearing the pending match or crediting a completed season. Its mounted refusal cases leave the previous score and award untouched, then reopen the exact retry and credit once. A control against the predecessor observed the premature award.

NHL Perfect Season Daily Draft now checks the actual stored bytes before applying a reroll. Its mounted check keeps the original candidate when storage ignores a write and applies the held replacement on retry. The predecessor advanced through the ignored write. The selected Soccer and NHL Perfect Season tests passed 39 cases. The two Perfect Season checks use mounted application paths with controlled storage.
