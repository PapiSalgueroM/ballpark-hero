# Soccer Career and Club Manager reports, December 15, 2026

## Club Manager market and contracts

- `7a2f57b2` and `8c937ff2`. A club protecting a regular starter can now demand more than the scout valuation, and that amount drives the saved negotiation. Player willingness and wage demands account for the destination separately. In the fixed Everton checks, Manchester City's asking price was £109.2m for Enzo Fernández against a £72.8m scout estimate, and £87.8m for Elliot Anderson against £48.8m. These are game outcomes. Four market checks cover the displayed fee, acceptable bid, different wage, difficulty and reload.
- `184c201f`. The simulated rival bids against Barcelona no longer get through below the protected asking price. The same rules allow a legitimate rival transfer at adequate terms. Seven seeded checks cover ordinary, protected and rival sales. The reported save was unavailable.
- `acd2992c`. In the summer 2022 Dortmund world, Haaland's historical clause is £51m at the precision shown in the game. A clause opens personal talks. The selling club fee stays fixed, and the signing bonus, wages, role and contract length remain separate. The amount is specific to the correct historical club and summer. [Transfer announcement and reported fee](https://www.theguardian.com/football/2022/jun/13/erling-haaland-completes-51m-manchester-city-move-proud-day-borussia-dortmund) · [Independent fee report](https://www.skysports.com/football/news/12632988/erling-haaland-man-city-confirm-signing-of-borussia-dortmund-striker-in-51m)
- `ff451e91`. The existing squad and player cards expose appearances, goals and assists from each recorded Club Manager season, with totals for the available records. The card test follows a player with a verified prior season and checks the totals. The statistics request has this coverage. The broader agent and historical-moment requests are tracked separately.

The `index-D2vpaFh6.js` browser run at 390 and 1280 pixels opened Chelsea's live market from an actual game save. A refused contract write left the earlier negotiation, squad and budget intact. A retry signed Haaland once for five years with a separate £21.2m fixture bonus. The first reopen added the game's standard empty recent-match history for the new signing. Every other saved field matched, and the second reopen kept the same bytes. Seventeen focused checks covered the clause, market and player cards. The market and transfer simulation also passed all nine of its sections.

## Soccer Career entry and records

- `91c09c99`. New players may start at age 13 or the existing default of 16. The earlier start offers development through ages 13 to 17 with no senior salary, contract or caps before admission. The exact built browser played both paths to a Wolves senior contract at 390 and 1280 pixels, then reopened the accepted save. The old bundle failed both age-13 controls. U-17 and U-20 competitions and additional eras are tracked as separate work.
- While checking save boundaries, two retired careers in different slots were able to overwrite the same Past careers record book. The global archive lock now covers both admission and starting a new career when the record is owed. At both widths a third browser tab held that lock while two different real retired saves waited. Releasing the lock admitted exactly two records. The cards, underlying slot bytes and archive bytes survived reload. The preceding build wrote through the held lock and failed the same test.
- `9092708a`. The report stopped on career creation and omitted any action or error. Two complete fresh creation journeys in the preceding verified build developed through West Ham Youth, signed for West Ham and completed a first senior season. Both had 22 appearances, and the matching save reopened without a page error. The exact reported failure remains unverified.

## Age and the Ballon d'Or

The audit followed 6,281 ordinary age-19 seasons across all nine existing eras from creation and academy play to actual senior contracts. Of these, 5,230 were trophyless. The whole age-19 cohort produced no winners, one nomination and a high of 29 goals. A separate 6,480 age-18 season checks produced no winners. The earlier award fairness, nominee field and role checks also passed.

An isolated follow-up held the ballot and the rest of the season fixed in 18 trophyless age-19 worlds, with zero assists. Thirty and 40 goals produced no podiums. At 45 goals, four won and all 18 reached the podium. The same comparison yielded 12 wins at 55 goals, 17 at 65 and 18 at 75. Exceptional seasons can still win. The report omitted the original season and ballot, so this investigation leaves the award rules as they were.

## Reaching 90 overall

The Club Manager Training desk hid players once they turned 25, even with room under their ceilings. It now follows the positive age-growth range used to simulate the next birthday. Its mounted tests verify eligible ages 25 and 28, and keep players excluded once that range ends or they reach their ceiling. In seeded Barcelona and Arsenal careers, players who started below 90 reached 90 on Medium and Hard with the regular training and renewal controls.

Soccer Career first-roll comparisons followed 36 matched seeds per path through retirement. Two reached 90 by staying without practice, compared with five who took available practice and stronger transfer offers. One striker started at 55 with an 88 ceiling, earned three ceiling points and reached 92 at age 31. Independent runs repeated the selected checks. The investigation found a reachable normal progression path and no specific defect in the player's growth engine.

## Build evidence

Application types and Vite passed. The Soccer Career document was rebuilt from the exact candidate at three clock samples. It was the only URL with a new content-derived date. All 15 site-output checks passed with the new document and current build entry. [Clause browser check](../../scripts/qa/playClubManagerReleaseClauseTerms.mjs) · [Academy start browser check](../../scripts/qa/playSoccerCareerStartingAge.mjs) · [Archive lock browser check](../../scripts/qa/playSoccerCareerCompletedRecordLock.mjs)
