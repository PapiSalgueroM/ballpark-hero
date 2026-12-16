# Soccer Career world identity at creation

Accepting a new career creates one world ID alongside the academy state. The normal slot entry and fallback entry use the same factory. A save retry retains its pending identity and its exact bytes. Checkpoints, portable imports, reloads and match events carry that identity. Existing saves can open and round-trip with the identity field absent.

The focused tests cover two separate created worlds, a refused write followed by an exact retry, retained identity through checkpoint restore and portable import, and a played match referencing the academy's identity. The seeded academy data and next random draws matched after excluding only the new optional archive field. [Creation and compatibility tests](../../src/test/soccerCareerWorldIdentity.test.tsx)

The wider 107-test suite passed. The built phone path kept the new 128-bit ID through the Bournemouth academy and 38-match senior season, a permanent move to Columbus Crew, the next senior season and two exact reloads. The changed-ID control failed at the original ID comparison after the move. [Browser journey](../../scripts/playSoccerCareerGoldenPath.mjs)
