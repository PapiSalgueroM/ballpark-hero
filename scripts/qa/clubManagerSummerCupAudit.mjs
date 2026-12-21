// Opt-in preseason tournament. Preview and play use the ordinary manager engine.
// Run with Node for a repeatable sample, or import tourEngine in the browser test.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export async function tourEngine() {
  const temp = await mkdtemp(join(tmpdir(), 'cm-summer-cup-'));
  try {
    const outfile = join(temp, 'tour.cjs');
    await build({
      stdin: { resolveDir: process.cwd(), contents: `
        import { startCareer, finishSeason, SAVE_KEY, loadCareer, strengthOf } from '@/lib/clubManager';
        import { actOnOffseasonFriendly, summerCupOffers } from '@/lib/clubManagerFriendlies';
        import { summerCupResult, firstWon } from '@/lib/clubManagerSummerCup';
        import { keyedRng } from '@/lib/keyedRng';
        function review(club) {
          const previous = Math.random;
          Math.random = keyedRng('preseason-test');
          try {
            const c = startCareer(club);
            const end = finishSeason({ ...c, week: c.calendar.length }).state;
            return loadCareer(JSON.stringify({ ...end, jobHunt: undefined, squad: end.squad.map(p => ({ ...p, contractYears: 3 })) }));
          } finally { Math.random = previous; }
        }
        const play = (c, id, round, mentality) => actOnOffseasonFriendly(c, { type: 'cup', id, round, mentality });
        module.exports = { review, play, key: SAVE_KEY, summerCupOffers, summerCupResult, firstWon, strengthOf };
      ` },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally { await rm(temp, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { review, play, firstWon, summerCupResult, strengthOf } = await tourEngine();
  const count = 120;
  for (const club of ['OB', 'Brentford', 'Manchester City']) {
    const end = review(club);
    const bytes = JSON.stringify(end);
    const previous = Math.random;
    Math.random = () => { throw new Error('Unexpected career draw'); };
    try {
      for (const id of ['harbour', 'summit']) {
        const places = [0, 0, 0, 0];
        let shootouts = 0, switched = 0, prize = 0, level = 0, goalsLow = 0, goalsHigh = 0;
        for (let worldSeed = 1; worldSeed <= count; worldSeed++) {
          const c = { ...end, worldSeed };
          const first = play(c, id, 'semi', 'defensive');
          const alternate = play(c, id, 'semi', 'attacking');
          const low = first.offseasonFriendlies.cup;
          const high = alternate.offseasonFriendlies.cup;
          assert.deepEqual(high.opponents, low.opponents);
          assert.deepEqual(high.semi.other, low.semi.other);
          assert.equal(new Set([club, ...low.opponents]).size, 4);
          switched += Number(firstWon(low.semi.mine) !== firstWon(high.semi.mine));
          goalsLow += low.semi.mine.goals[0] + low.semi.mine.goals[1];
          goalsHigh += high.semi.mine.goals[0] + high.semi.mine.goals[1];
          level += low.opponents.reduce((n, name) => n + strengthOf(c, name), 0);
          const both = play(first, id, 'decider', 'attacking');
          const cup = both.offseasonFriendlies.cup;
          const result = summerCupResult(club, cup);
          assert.equal(result.winner === club, result.place === 1);
          assert.equal(result.place <= 2, firstWon(cup.semi.mine));
          assert.equal(result.place % 2 === 1, firstWon(cup.decider.mine));
          places[result.place - 1]++;
          prize += Math.round(result.prize * 100);
          for (const tie of [cup.semi.mine, cup.semi.other, cup.decider.mine, cup.decider.other]) {
            if (tie.goals[0] === tie.goals[1]) {
              assert.notEqual(tie.penalties[0], tie.penalties[1]);
              shootouts++;
            } else assert.equal(tie.penalties, undefined);
          }
        }
        assert.ok(goalsHigh > goalsLow && switched > 0 && shootouts > 0);
        console.log(club, id, count, 'opponent mean', (level / (count * 3)).toFixed(1),
          'places', places.join('/'), 'mean prize (k)', (prize * 10 / count).toFixed(1),
          'shootouts', shootouts, 'goals in defensive vs attacking semis', goalsLow, goalsHigh, 'changed winners', switched);
      }
      assert.equal(JSON.stringify(end), bytes);
    } finally { Math.random = previous; }
  }
}
