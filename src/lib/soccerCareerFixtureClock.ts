type Fixture = { pair: [number, number]; date: string; sourceRound: number };

// A played round ends on the player's next match date. The real matchday
// number stays on each fixture even when a game moved to another month.
export function fixtureClock(year: number, rounds: string[], mine: number, augustFinish = false, clubs: 18 | 20 = 20, startMonth: 7 | 8 = 8) {
  // MMDD and two letters indexing the alphabetical club list. No real
  // results, strength, or end-of-season positions enter the draw.
  const games = rounds.flatMap((line, index) => line.split(' ').map((token): Fixture => {
    const month = token.slice(0, 2);
    const day = token.slice(2, 4);
    const date = [(Number(month) < startMonth || (augustFinish && index === 37)) ? year + 1 : year, month, day].join('-');
    return { date, sourceRound: index + 1, pair: [token.charCodeAt(4) - 97, token.charCodeAt(5) - 97] };
  })).sort((a, b) => a.date.localeCompare(b.date));
  const own = games.filter(game => game.pair.includes(mine));
  let cursor = 0;
  const matches = own.map(({ date }, index) => {
    const start = cursor;
    // Your last whistle also settles clubs playing later on the final weekend.
    while (cursor < games.length && (games[cursor].date <= date || index === own.length - 1)) cursor++;
    return games.slice(start, cursor);
  });
  const appearances = 2 * (clubs - 1);
  if (rounds.length !== appearances || matches.length !== appearances || games.length !== clubs * (clubs - 1)
    || matches.some(row => row.filter(g => g.pair.includes(mine)).length !== 1)) {
    throw Error('Incomplete fixtures for ' + year);
  }
  return matches;
}
