/** Piqué played his final match on November 5, 2022. Yamal debuted on April 29, 2023.
 * FBref match records: https://fbref.com/en/matches/b9cc54ac/ and https://fbref.com/en/matches/3da68242/
 * FotMob match records: https://www.fotmob.com/match/3918067 and https://www.fotmob.com/match/3918249
 */
export function hasKnownTransferPathNonOverlap(a, b, club) {
  return club === 'Barcelona' && (
    (a === 'Gerard Piqué' && b === 'Lamine Yamal') || (a === 'Lamine Yamal' && b === 'Gerard Piqué')
  );
}
