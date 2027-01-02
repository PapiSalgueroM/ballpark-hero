// The 2024 final moved to Villeneuve-d'Ascq for the Olympic year.
export const frenchFinalVenue = (year: number) => year === 2023 ? 'Stade Pierre-Mauroy' as const : 'Saint-Denis' as const;

// Season keys are the year of kickoff. Lega Serie A notices 235 (June
// 2020) and 253 (May 2024) changed which tied games skip extra time.
// Away goals lasted one season longer in Italy than in UEFA competitions.
export function coppaRules(year: number, round?: string, league = 'Serie A') {
  if (league === 'Ligue 1') return {
    straightToPenalties: (year >= 2020 && year <= 2025) && round !== 'Final', awayGoals: false, finalCity: frenchFinalVenue(year),
  };
  const straightToPenalties = (year === 2019 && (round === 'Semi-final' || round === 'Final'))
    || (year >= 2024 && (round === 'Round of 16' || round === 'Quarter-final'));
  return {
    straightToPenalties,
    awayGoals: year < 2022,
    finalCity: year === 2020 ? 'Reggio Emilia' as const : 'Rome' as const,
  };
}
