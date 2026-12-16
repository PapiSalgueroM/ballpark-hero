# Fight Promoter save on sport change

Change sport previously left the active boxing or MMA promotion while its current save could still be waiting. Leaving unmounted the career writer and released the pending action. MMA can already show the pending change when local storage refuses the write.

The sport switch now checks the existing pending save before closing the promotion. A queued or refused save keeps the current promotion open with its existing save notice and Retry save action. The sport picker opens after that same action is accepted.

Both mounted cases passed under a controlled Web Lock. Each kept the current promotion open during a queued write and two refusals, retried the exact bytes, and switched only after acceptance. The other sport's save stayed unchanged. The exact `052eb3013` predecessor failed both cases at the queued switch assertion. [Mounted tests](../../src/test/fightManagementSaveConcurrency.test.tsx)
