# Simulation verification

Use the [master checklist](PRODUCT_STATUS.md) for progress and [ship runbook](SHIP-PIPELINE.md) for release steps. This plan maps the master spec's gates to existing checks and identifies where new evidence is required.

| Gate | Existing check | Evidence needed for a new change |
| --- | --- | --- |
| App types and build | `tsc --noEmit -p tsconfig.app.json`, `npm run build` | The exact source and package lock being reviewed. Run current site output fences after the build finishes. |
| Soccer athlete journey | `scripts/playSoccerCareer.mjs`, `src/test/soccerCareerCreationRoll.test.tsx`, `src/test/soccerCareerSaveRecovery.test.tsx` | Player created once, senior terms signed, season and competition records reconcile, action and season views return after reload. A shared-world change additionally needs paired earlier saves with identical settled checkpoints. |
| Soccer manager journey | `scripts/playClubManager.mjs`, `scripts/playClubManagerSlots.mjs`, manager calendar and contract tests | Take a job, play and manage fixtures, sign or renew, finish the season and reopen the actual accounts of the matches, squad and finances. Verify an existing save in a separate slot. |
| Rules and calibration | `scripts/auditSoccerCareerLeagueBook.mjs`, `scripts/auditSoccerCareerStrengthHistory.mjs`, `scripts/simCareerChampionshipPromotion.mjs` | Reconcile schedule counts, standings, goals or points, injury exposure and participation. Compare against a named baseline, and check a separate seed block. Run applicable checks per competition or sport. |
| Save compatibility and concurrency | `src/test/saveKeeper.test.ts`, Soccer Career account and save tests, NBA Shared Season repository tests | Legacy and new fixtures reopen. An invalid backup leaves the active save usable. Stale or duplicate actions fail safely. A rejected operation leaves the previous revision and associated records intact. |
| First additional sport | [NBA Shared Season audit](audits/nba-shared-season-2026-12-04.md) | Create both seats in one world, play through the 82-game schedule and playoffs, verify all teams' standings and stats, transact legally and complete a save and reload. Verify the next season before claiming the deeper milestone. |
| Navigation and accessibility | The existing Playwright walks and targeted mounted tests | Keyboard and touch access, focus return, responsive game controls, reduced motion and readable feedback through the affected user routes. Run a negative control for a new scripted check. |
| Security and privacy | Owner-policy migrations, account backup tests and a read-only schema audit | Validate owner and role boundaries in an isolated test environment. Data changes require permissions at the authoritative storage boundary. Keep private account and report content out of test receipts. |

Run local test batches with the offline runner when available. A skipped or blocked check remains open. Before qualifying a release, run all site-output readers, test the affected routes on the actual Vite build and record exact outcomes. TypeScript, mounted tests and browser tests prove different things and each gets its own receipt.
