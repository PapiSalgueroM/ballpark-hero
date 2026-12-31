// Run node scripts/qa/clubWorldGoals.mjs. The simulated edition has 32 clubs, 63 games and no third-place game.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerClubWorldCup';
    export * from './src/lib/clubManagerSummerScorers';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cup = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = Object.values(cup.CLUB_WORLD_CUP_2025_GROUPS).flat();
const form = { overall: 90, lastGoals: 20, lastRating: 8, position: 'ST', isCaptain: false, age: 25 };
const copy = value => JSON.parse(JSON.stringify(value));
const counts = { tournaments: 0, entries: 0, fixtures: 0, goals: 0, extraGoals: 0, shootouts: 0, apps: 0, playerGoals: 0, assists: 0 };
let maxBytes = 0;
const random = Math.random;
try {
  Math.random = () => { throw new Error('Cup drew from the rest of the career'); };
  for (let round = 0; round < 32; round++) {
    const seed = 'award run ' + round;
    const tiers = new Map(clubs.map((name, index) => [name, 1 + ((index + round) % 4)]));
    const tier = name => tiers.get(name);
    const tournament = cup.simulateClubWorldCup2025(seed, tier);
    counts.tournaments++;
    assert.equal(tournament.matches.length, 63);
    const appearances = new Map();
    const expected = new Map();
    const star = name => ({ id: 'line-' + name, club: name, name: 'Forward ' + name });
    // One known test scorer per club lets us verify the independent goal totals exactly.
    const sheet = cup.worldGoalBook(seed, tiers, tournament, match => {
      counts.fixtures++;
      const result = [];
      const extra = match.extraTime;
      if (extra) counts.extraGoals += extra.homeGoals + extra.awayGoals;
      if (match.penalties) counts.shootouts++;
      for (const [name, goals] of [[match.home, match.homeGoals + (extra?.homeGoals ?? 0)],
        [match.away, match.awayGoals + (extra?.awayGoals ?? 0)]]) {
        expected.set(name, (expected.get(name) ?? 0) + goals);
        appearances.set(name, (appearances.get(name) ?? 0) + 1);
        counts.goals += goals;
        for (let i = 0; i < goals; i++) result.push(star(name));
      }
      return result;
    });
    maxBytes = Math.max(maxBytes, Buffer.byteLength(JSON.stringify(sheet)));
    for (const [i, name] of clubs.entries()) {
      const campaign = cup.clubWorldCup2025Campaign(name, seed, tier, { ...form, position: i % 2 ? 'ST' : 'GK' }, 0.76);
      const saved = copy({ year: 2024, club: name, clubWorldCup: campaign });
      assert.deepEqual(cup.readClubWorldCup(saved), saved.clubWorldCup);
      assert.equal(campaign.matches.length, appearances.get(name));
      assert.equal(campaign.champion, tournament.champion);
      const absent = cup.clubWorldCup2025Campaign(name, seed, tier, null, 1);
      assert.equal(absent.apps + absent.goals + absent.assists, 0);
      assert.deepEqual(campaign.matches.map(({ player: _player, ...game }) => game), absent.matches);
      assert.ok(campaign.goals + campaign.assists <= expected.get(name));
      counts.entries++;
      counts.apps += campaign.apps;
      counts.playerGoals += campaign.goals;
      counts.assists += campaign.assists;
      const played = copy({ ...absent, scorers: sheet });
      const snapshot = JSON.stringify(played);
      const { race, fixtures } = cup.summerScorers(played);
      assert.equal(fixtures.length, 63);
      assert.equal(race.ownGoals + race.unresolved, 0);
      const actual = new Map(race.rows.map(row => [row.club, row.goals]));
      for (const [club, total] of expected) assert.equal(actual.get(club) ?? 0, total);
      const high = Math.max(...expected.values());
      assert.deepEqual(race.leaders.map(p => p.club).sort(), clubs.filter(name => expected.get(name) === high).sort());
      assert.equal(JSON.stringify(played), snapshot);
      assert.equal(cup.summerScorers(absent), undefined);
    }
  }
  for (const count of Object.values(counts)) assert.ok(count > 0);
  console.log('Scorer reconciliation', counts, 'largest test book', maxBytes);
} finally {
  Math.random = random;
}
