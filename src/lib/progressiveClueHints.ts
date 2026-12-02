interface ClueRound {
  revealedClues: number;
  guesses: string[];
  gameStatus: 'playing' | 'won' | 'lost';
  finalClueMiss?: boolean;
}

export function progressiveClueHints(round: ClueRound, maxClues: number): number | null {
  const { revealedClues, guesses, gameStatus, finalClueMiss } = round;
  let advances = guesses.length;
  if (gameStatus === 'won') advances--;
  if (gameStatus === 'lost' && revealedClues === maxClues) {
    // An old last-clue loss with fewer than six guesses could also be a surrender.
    if (finalClueMiss === undefined && guesses.length < maxClues) return null;
    if (finalClueMiss || guesses.length === maxClues) advances--;
  }
  const hints = revealedClues - 1 - advances;
  return hints >= 0 && hints < maxClues ? hints : null;
}
