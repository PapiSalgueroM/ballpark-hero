import assert from 'node:assert/strict';

// The engine draws the finish and the derbies before adding separate cup results.
// Rebuild the draws from the scorecards, independently of the Season Centre reader.
export function soccerAnnualReplay(row) {
  let annual = row;
  const cup = row.clubWorldCup;
  const opening = row.germanSupercup ?? row.extraCups?.[0];
  const remove = (source, players) => {
    if (!players.length) return;
    const apps = annual.apps - players.length;
    const rating = source.annualRating;
    assert(Number.isFinite(rating) && rating >= 0 && rating <= 10 && apps >= 0);
    const sum = key => players.reduce((n, p) => n + p[key], 0);
    assert.equal(Math.round((rating * apps + sum('rating')) * 10 / annual.apps) / 10, annual.rating,
      'Cup ratings reconcile with the season total');
    annual = { ...annual, apps, rating };
    for (const key of ['goals', 'assists', 'cleanSheets']) {
      annual[key] -= sum(key);
      assert(Number.isInteger(annual[key]) && annual[key] >= 0, 'Cup ' + key + ' fit the season total');
    }
  };
  if (cup) {
    const players = cup.matches.flatMap(({ player }) => player ? [{ ...player, cleanSheets: Number(player.cleanSheet) }] : []);
    assert.equal(players.length, cup.apps, 'Cup appearances match the lineups');
    remove(cup, players);
  }
  if (opening?.player.apps) remove(opening, [opening.player]);
  return annual;
}
