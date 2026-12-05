import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `export * from './src/lib/soccerFrontier';
      export { SOCCER_CLUBS, SOCCER_REGIONS } from './src/data/soccerConquest';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'silent',
});
const { SOCCER_CLUBS, SOCCER_REGIONS, PREPARATION_SESSIONS, contestFront, frontierBoard, readFrontier } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.contents).toString('base64'));

function play(run, strategy, settle = contestFront) {
  let board = frontierBoard(run);
  while (!board.finished) {
    const rival = board.fronts[0];
    const requested = strategy === 'early' ? PREPARATION_SESSIONS : strategy === 'split' ? 1 : 0;
    const spent = Math.min(requested, board.sessionsLeft);
    const next = settle(run, rival.id, spent);
    assert.ok(next, 'every published challenge should play');
    run = next;
    board = frontierBoard(run);
    assert.equal(Object.keys(board.owners).length, SOCCER_REGIONS.length);
    assert.ok(board.sessionsLeft >= 0 && board.sessionsLeft <= PREPARATION_SESSIONS);
  }
  assert.deepEqual(readFrontier(JSON.stringify(run)), run);
  return { won: board.won, games: run.games };
}

const control = process.env.SIM_FRONTIER_CONTROL;
assert.ok(!control || control === 'no-spend', 'only no-spend is a valid control');
const start = { club: 'MUN', seed: 6, games: [] };
assert.ok(contestFront(start, 'AVL', 2).games[0].preparation, 'control fixture must commit training');
const settle = control ? (run, id) => contestFront(run, id) : contestFront;
const totals = { plain: 0, early: 0, split: 0, earlyOnly: 0, splitOnly: 0, sameFirstOpponent: 0 };
let firstDifference;
for (const club of SOCCER_CLUBS) {
  for (let seed = 0; seed < 24; seed += 1) {
    const draw = { club: club.id, seed, games: [] };
    const plain = play(draw, 'plain', settle);
    const early = play(draw, 'early', settle);
    const split = play(draw, 'split', settle);
    totals.plain += Number(plain.won);
    totals.early += Number(early.won);
    totals.split += Number(split.won);
    totals.earlyOnly += Number(early.won && !split.won);
    totals.splitOnly += Number(split.won && !early.won);
    totals.sameFirstOpponent += Number(plain.games[0].home === early.games[0].home && early.games[0].home === split.games[0].home);
    if (!firstDifference && early.games[0].winner !== plain.games[0].winner) {
      firstDifference = { club: club.id, seed, plain: plain.games[0], early: early.games[0] };
    }
  }
}

console.log('Frontier matched campaigns per plan:', SOCCER_CLUBS.length * 24);
console.log('Campaign wins:', { noTraining: totals.plain, bothEarly: totals.early, splitAcrossFixtures: totals.split });
console.log('Exclusive wins:', { bothEarly: totals.earlyOnly, splitAcrossFixtures: totals.splitOnly });
console.log('First switched fixture:', firstDifference);
assert.equal(totals.sameFirstOpponent, SOCCER_CLUBS.length * 24);
const usefulTraining = totals.early - totals.plain >= 25 && totals.split - totals.plain >= 25 &&
  totals.earlyOnly >= 8 && totals.splitOnly >= 8 && Boolean(firstDifference);
if (control) {
  assert.ok(!usefulTraining && totals.plain === totals.early && totals.plain === totals.split,
    'removing committed training must erase the gameplay benefit');
  console.log('Negative control changed trained games into their unprepared counterparts.');
} else {
  assert.ok(usefulTraining, 'spending early and saving for later should both produce exclusive wins');
}
