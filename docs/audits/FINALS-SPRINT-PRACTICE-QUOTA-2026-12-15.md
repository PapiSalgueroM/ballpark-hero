# Finals Sprint Practice quota recovery

A browser quota error could leave the latest Practice result visible in the memory fallback even though the browser's saved record had not changed. The Practice retry checked the fallback and treated its value as saved. An automatic app reload could then proceed while those answers still existed only in the open tab.

Practice now checks the original browser storage for acknowledgement. The in-tab result stays playable while a write is refused. The existing reload check retries the exact prepared bytes and waits until the browser reflects them. If the browser contains an accepted replacement round, the tab opens that round without writing over it. [Finals Sprint](../../src/components/game/FinalsSprintPreview.tsx)

The focused predecessor control played two Practice answers under actual quota exceptions and showed that no pending save had been registered. The revised 12-case mounted file passed. Both real throws and ignored writes kept those answers, used the original deadline, stopped the automatic reload check, retried identical final bytes, and reopened the same finish. For both fault types, Retry also retained a different accepted peer move without issuing an extra write. The existing Daily and Practice cases passed on the same source. [Mounted checks](../../src/test/FinalsSprintPreview.test.tsx)
