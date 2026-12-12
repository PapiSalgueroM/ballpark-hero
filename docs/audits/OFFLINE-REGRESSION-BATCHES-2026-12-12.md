# Offline site regression batches

The first two groups were run on the exact December 12 candidate at `984801e24`. The first 18 discovered checks reported nine passes. The next 12 reported five. Some checks reached old checkpoint assertions. Others needed an external service, hit limits on the Windows host or failed to prove that their Vitest worker ran. The complete Node harness sweep is still open.

| Check | Verified disposition |
| --- | --- |
| Achievements | The synthetic test ladder ended at 13 sports while the app's registry had 14. The corrected harness uses the registry count and builds its three-day case from actual game slugs. One duplicated day leaves a sport short. Existing unreachable and inflated-count controls passed at their expected assertions. The two-day control was also detected. |
| Club Manager completion activity | On the earlier exact source, the full-season case exceeded Vitest's five-second default. With a 30-second allowance limited to that case, the real season reported one completion and the match activity remained covered. The original per-match control still failed with zero activity calls and 40 completions. |
| A-League squad evidence | The offline runner classified two lines of output as empty. The direct data check verified 12 clubs and 312 rows. The aggregate runner's four-line minimum caused the empty verdict. |
| Live-service gates | The offline run blocked the anonymous admin, authentication and answer service requests. A read-only database metadata check verified active report RLS, admin-gated reads and updates, fresh public submissions with no triage fields, and no anonymous execution grant for the role helper. Remote request-level qualification is still open. |
| Earlier checkpoint or worker runs | Old appearance and authorization source hashes, AFL and valuation checkpoints, Academy heap use, and the worker-result checks remain open for independent qualification. |
