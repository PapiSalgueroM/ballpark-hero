# Club Manager 2027 Intercontinental Cup opening rounds

Admin report `723add19` asks for more international club competitions. The first two matches can use the CAF champion, the eligible OFC representative and the AFC champion from the current Club Manager save. This audit records the evidence for the bracket and the policy for dates in the simulation.

## Bracket evidence

- FIFA's rules describe a yearly rotation for the CAF and AFC hosting order. Article 4 gives the odd-year pairing used in 2025, with the CAF representative hosting the OFC representative and the AFC representative hosting the winner. The completed 2026 fixtures demonstrate the opposite order. Orcland Football independently lists the same two pairings for 2027. The home assignments follow the FIFA rotation. [FIFA regulations, article 4](https://digitalhub.fifa.com/m/41ca9a261eb3f7d8/original/FIC2025_regulations_EN.pdf) · [FIFA 2026 opening matches](https://inside.fifa.com/organisation/news/qatar-host-final-matches-intercontinental-cup-2026) · [Orcland Football's 2027 pairings](https://www.orclandfc.com/fifa-intercontinental-cup/)
- The play-off and cup are each single-leg matches. A tie after normal time goes to extra time, then penalties if needed. The African-Asian-Pacific Cup winner eventually meets the Derby of the Americas winner, and that Challenger Cup winner faces the UEFA qualifier in the final. [FIFA regulations, articles 4 and 11](https://digitalhub.fifa.com/m/41ca9a261eb3f7d8/original/FIC2025_regulations_EN.pdf) · [FIFA's later 2026 rounds](https://inside.fifa.com/tournament-organisation/news/match-schedule-announced-ntercontinental-cup-qatar-2026)

## Save dates

The official 2027 match dates and specific grounds were still pending on December 12, 2026. Club Manager uses Saturday September 18 for the play-off and Saturday October 9 for the cup. These are simulation dates on either side of the September 20 through October 5 men's international window. Each simulated score becomes available only when the save reaches its date. The second match depends on the stored first winner. No specific ground is assigned. [AFC competition calendar](https://assets.the-afc.com/downloads/calendars/AFC-Competitions-Calendar-%28Jul-2027-Jun-2028%29-upd3Nov.pdf) · [England FA international dates](https://www.westeurope.englandfootball.com/articles/2026/Sep/11/when-are-england-men-playing-in-2026-27-season-20260911)

The Derby of the Americas, Challenger Cup and final have bracket routes. Their scores and dates remain pending while the Concacaf and CONMEBOL qualification paths are open. The 2029 Club World Cup remains a separate qualification task.

The versioned save record stores both fixtures and the results reached. The match model uses the save's world seed, a separate random stream, equal base strength and the established home advantage. The accepted 2024 through 2026 bracket uses its original date and score streams.

## Verification

- Twenty-one focused tests passed across the new mounted scenario, the three regional scorebooks and historical cups. The final mounted check also played through the rest of 2027 and reopened the exact record after the 2028 rollover.
- The exact candidate passed app types and the local Vite build. Chromium at 390 and 1280 pixels resumed the same seeded Arsenal career at each boundary, advanced through Quick Sim and opened Cups. The saved play-off was Colombe Sportive 2-1 Solomon Kings FC. The saved cup was Kashima Antlers 0-2 Colombe Sportive. The complete career bytes persisted across each reload.
- The 390-pixel control planted the complete valid scorebook before each boundary. The first open showed zero results before September 18. The second showed only the play-off before October 9. The same eligible clubs, winners and accepted prior results remained after advancing.
