# Saved staff profiles

Club Manager and the classic NBA Front Office staff desk read names, roles, levels and potential from their existing staff data. The NBA desk gives each tile an accessible name with both the role and the incumbent's full name. The profile shows tenure when the saved record establishes an earlier appointment. Older records that fall back to an opening staff assignment omit tenure.

Mounted tests drove both desks over complete and legacy saves. The complete records retained the named incumbents and vacant posts. Both desks remained read-only when a profile opened. Club Manager's existing resume step normalized the legacy staff data before the read-only check began. The classic NBA legacy save stayed byte-for-byte identical from the initial load. The pre-change test run failed all four mounted cases at the expected profile details.

Three neighboring mounted cases opened and closed the offensive coordinator in NFL, pitching coach in MLB and special teams assistant in NHL through their actual Front Office desks. Each case verified the saved name, level, potential and prior appointment, with exact save bytes and no write attempt. The clean baseline failed all three cases at the missing accessible tile name. [Neighboring Front Office cases](../../src/test/frontOfficeStaffProfiles.test.tsx)

Two broader fixture suites still failed on a clean checkout. The clean and candidate shared staff simulations reported the same 40 older Club Manager checkpoints and passed the staff rules across 214,560 ticks. The clean NFL and NHL Front Office paths also reproduced all 12 earlier save digest failures. [Mounted profile cases](../../src/test/simulationStaffProfiles.test.tsx)

The built routes passed all eight complete and legacy cases across 390 and 1280 pixels. A second tab held each real save lock while the staff desk opened. The views queued no lock and attempted no storage write. Both tabs retained exact save bytes. The control repeated a real write of the same bytes and failed at the write counter as intended. [Browser proof](../../scripts/qa/playSimulationStaffProfiles.mjs)
