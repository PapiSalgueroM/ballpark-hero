# NFL Career Path Daily saves

NFL Career Path previously credited a Daily finish as soon as it appeared on screen. A refused storage write left the puzzle playable again after reload, which could record a second completion for the same day. The retry knew about the failed result, but an automatic app refresh did not wait for it.

The Daily now uses the existing local save writer. It holds the prepared bytes while a write is queued or refused, and keeps the result available for retry. A confirmed terminal receipt earns credit in the same callback so an app refresh can follow safely. A competing saved result is adopted with its existing bytes and does not earn credit in the current tab. Earlier saves still use the same key and remain readable. The date is pinned when the Daily is dealt, and Unlimited remains separate.

All 14 NFL Career Path cases passed, including thrown and ignored writes, exact retry, automatic refresh, a manual reload after refusal, a competing readback and two tabs submitting the same answer. Four shared completion cases and six targeted no-double-record cases also passed. The exact `052eb3013` predecessor failed all five new or strengthened refusal and ownership cases. [Mounted tests](../../src/test/nflCareerPathProgress.test.tsx)

The existing Play Unlimited and midnight control anchors were updated for the revised writer. One-worker runs applied each exact substitution to a copy. The Play Unlimited control failed at the mode switch and the midnight control failed at the saved date. Five neighboring cases passed in each run. The unrestricted full-table attempt ran out of worker memory.
