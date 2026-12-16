# Who Am I round save acknowledgement

An ignored ordinary write left the latest guess visible while the accepted save still showed the earlier guess count. An ignored final write could report a completion while the older playable state remained on disk. Both behaviors reproduced in the mounted predecessor.

Each write now checks the bytes it prepared. The active route keeps the latest refused draft and retries it before an app-controlled refresh. A saved playable round records its completion after the result reads back. If a different round already owns storage, the previous tab preserves it and asks the player to reload. A round played in a browser that has never accepted its bytes can still credit the visit once.

All 16 focused cases passed. The two new cases each forced the browser to return normally without writing. They checked the exact earlier bytes, held retry, one accepted final completion and the same restored guess or result. Existing cases also checked network lookup ownership, newer-tab receipts, denied reads and writes, and mode changes. [Mounted checks](../../src/test/whoAmIGuessOwnership.test.tsx)
