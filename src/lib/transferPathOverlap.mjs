// The club's split season puts both names in 2022-23, but their senior spells
// did not overlap. Keep the career spell and apply the correction to the link.
// https://www.fcbarcelona.com/en/football/first-team/news/2893651/fc-barcelona-2-0-almeria-this-ones-for-you-gerard
// https://www.fcbarcelona.com/en/matches/78124/fc-barcelona-betis-la-liga-2022-2023
// https://fbref.com/en/squads/206d90db/2022-2023/matchlogs/schedule/Barcelona-Scores-and-Fixtures
// https://elpais.com/deportes/resultados/futbol/primera/2022_2023/directo/regular-a-32-408582/
export function transferPathSpellsOverlap(a, b, club) {
  return club !== 'Barcelona'
    || !((a === 'Gerard Piqué' && b === 'Lamine Yamal') || (a === 'Lamine Yamal' && b === 'Gerard Piqué'));
}
