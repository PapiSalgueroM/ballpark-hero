// Market values from the 2026/27 squad archive dated Oct 12, converted at
// the same fixed USD rate as scripts/data/staleSweep2026.json. Ages and
// previousUsd identify the exact older row in the site's 2026 pool.
// https://github.com/CrispyChicken2/Champions-League-26-27-Predictions/tree/e4a2e9c0fc2793fcca74fe6ce878cf5cba13431d/matchday-02/source
// Oct 14 England update (including Estêvão) and confirmation for Fernández:
// https://github.com/oladeeayo/pl-catalogue/blob/7427e6b18b800db8bca75b1ba0e2c3d2241f357e/data/2026-27/market.csv
export const TRIVIA_EUR_USD = 1.08;
export const triviaMarketValues = [
  // squad_fc-barcelona.txt, #6 born 2004-08-05, €25M. The older $32M
  // record was already present in scripts/data/rebuildMarket.json on Sep 5.
  { name: 'Gavi', nationality: 'Spain', age: 21, club: 'FC Barcelona', position: 'Central Midfield', previousUsd: 32_000_000, usd: 27_000_000 },
  { name: 'Pau Cubarsí', nationality: 'Spain', age: 18, club: 'FC Barcelona', position: 'Centre-Back', previousUsd: 86_000_000, usd: 108_000_000 },
  // His September valuation was higher, retained for peak-only questions.
  // https://github.com/pabloroman/virtua-fc/blob/2ba18ecbccdc74b63504820263e618fa6bad44fa/data/2026/ESP1/teams.json (576024)
  { name: 'Julián Alvarez', nationality: 'Argentina', age: 25, club: 'Atlético de Madrid', position: 'Centre-Forward', previousUsd: 97_000_000, usd: 118_800_000, peakUsd: 129_600_000 },
  { name: 'Khvicha Kvaratskhelia', nationality: 'Georgia', age: 24, club: 'Paris Saint-Germain', position: 'Left Winger', previousUsd: 97_000_000, usd: 151_200_000 },
  { name: 'Enzo Fernández', nationality: 'Argentina', age: 24, club: 'Manchester City', position: 'Central Midfield', previousUsd: 97_000_000, usd: 129_600_000 },
  { name: 'Arda Güler', nationality: 'Türkiye', age: 20, club: 'Real Madrid', position: 'Attacking Midfield', previousUsd: 97_000_000, usd: 108_000_000 },
  { name: 'Federico Valverde', nationality: 'Uruguay', age: 27, club: 'Real Madrid', position: 'Central Midfield', previousUsd: 130_000_000, usd: 97_200_000 },
  { name: 'Fermín López', nationality: 'Spain', age: 22, club: 'FC Barcelona', position: 'Attacking Midfield', previousUsd: 108_000_000, usd: 118_800_000 },
  { name: 'Jamal Musiala', nationality: 'Germany', age: 22, club: 'Bayern Munich', position: 'Attacking Midfield', previousUsd: 130_000_000, usd: 86_400_000 },
  { name: 'Estêvão', nationality: 'Brazil', age: 18, club: 'Chelsea FC', position: 'Right Winger', previousUsd: 86_000_000, usd: 86_400_000 },
];
