import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundle } from './lib/gmGameDayFleet.mjs';

const fault = process.env.SCOUT_SHORTLIST_CONTROL;
if (fault && fault !== 'cost') throw new Error('Unknown shortlist control');
const { M, fired } = await bundle([
  "export * from './src/lib/careerShortlist';",
  "export * from './src/lib/careerShortlistFacts';",
  "export { baseballCareerPuzzles } from './src/data/baseballCareerPlayers';",
  "export { nbaCareerPuzzles } from './src/data/nbaCareerPlayers';",
  "export { hockeyCareerPuzzles } from './src/data/hockeyCareerPlayers';",
  "export { nflCareerPlayers } from './src/data/nflCareerPlayers';",
], fault ? [{ file: 'src/lib/careerShortlist.ts', from: '[0, 1, 2, 3]', to: '[0, 1, 2, 1]' }] : [], 'career-shortlist');
assert.equal(fired.size, fault ? 1 : 0);

const pools = [
  ['MLB', M.baseballCareerPuzzles.map(M.baseballScout)],
  ['NBA', M.nbaCareerPuzzles.map(M.basketballOrHockeyScout)],
  ['NHL', M.hockeyCareerPuzzles.map(M.basketballOrHockeyScout)],
  ['NFL', M.nflCareerPlayers.map(M.footballScout)],
];
const prices = [0, 1, 2, 3];
const baseballRecord = JSON.parse(readFileSync(new URL('./data/mlbCareerPathVerified2026-10.json', import.meta.url), 'utf8'));
const cutoff = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(baseballRecord.seasonEnd));
for (const row of baseballRecord.players) {
  const player = pools[0][1].find(p => p.name === row.name);
  assert.deepEqual(player.facts, [row.position.text, `${row.teams.franchises} through ${cutoff}`, row.firstTeam.text, row.draftInfo.text]);
}
const targets = run => run.cases.map(card => card.names[card.answer].name);
for (const [sport, pool] of pools) {
  const identity = new Map(pool.map(player => [player.name, player.facts]));
  assert.equal(identity.size, pool.length);
  assert.equal(new Set(pool.map(player => JSON.stringify(player.facts))).size, pool.length);
  const poolBytes = JSON.stringify(pool);
  const seen = new Set();
  let purchases = 0, withChoice = 0;
  for (let seed = 0; seed < 256; seed++) {
    let run = M.dealShortlist(pool, seed);
    assert.deepEqual(run, M.dealShortlist(pool, seed));
    assert.equal(new Set(run.cases.flatMap(card => card.names.map(player => player.name))).size, 18);
    let cash = 6;
    let correct = 0;
    for (let round = 0; round < 3; round++) {
      const card = run.cases[round], answer = card.names[card.answer];
      seen.add(answer.name);
      for (const player of card.names) assert.deepEqual(player.facts, identity.get(player.name));
      const fields = [0, 1, 2, 3];
      [fields[0], fields[card.opener]] = [fields[card.opener], fields[0]];
      let possible = card.names.filter(player => player.facts[card.opener] === answer.facts[card.opener]);
      assert(possible.length >= 2, 'The free clue gave away the case');
      assert.equal(card.names.filter(player => player.facts.every((v, j) => v === answer.facts[j])).length, 1);
      const options = [1, 2, 3].filter(i => new Set(possible.map(p => p.facts[fields[i]])).size > 1);
      assert(options.length, 'There must be a clue which can narrow the field');
      if (options.length > 1) withChoice++;
      // Mix cheap, expensive and repeated purchases. Count only real reductions.
      const chosen = options[(round + seed) % options.length];
      for (const clue of [chosen, chosen, 3]) {
        const before = run;
        const actual = possible.filter(row => row.facts[fields[clue]] === answer.facts[fields[clue]]);
        const shouldBuy = prices[clue] <= cash && actual.length < possible.length;
        run = M.playShortlist(run, round, { buy: clue });
        assert.equal(run !== before, shouldBuy);
        if (shouldBuy) { cash -= prices[clue]; possible = actual; purchases++; }
        assert.equal(M.scoutCredits(run), cash);
        assert.deepEqual(M.readShortlist(JSON.stringify(run)), run);
      }
      const pick = seed % 3 === round ? (card.answer + 1) % 6 : card.answer;
      if (pick === card.answer) correct++;
      run = M.playShortlist(run, round, { pick });
      assert.equal(M.playShortlist(run, round, { pick: card.answer }), run);
      assert.equal(M.playShortlist(run, round, { buy: 1 }), run);
      assert.deepEqual(M.readShortlist(JSON.stringify(run)), run);
      run = M.advanceShortlist(run);
      assert.equal(run.stage, round + 1);
    }
    assert.deepEqual(run.best, { correct, credits: cash });
    assert.deepEqual(M.readShortlist(JSON.stringify(run)), run);
    const rematch = M.dealShortlist(pool, seed, run);
    assert(!targets(rematch).some(name => targets(run).includes(name)));
    assert.deepEqual(rematch.best, run.best);
    assert.equal(M.scoutCredits(rematch), 6);
    assert.equal(M.readShortlist(JSON.stringify({ ...rematch, stage: 2 })), null);
    let improved = rematch;
    for (const [round, card] of rematch.cases.entries()) improved = M.advanceShortlist(M.playShortlist(improved, round, { pick: card.answer }));
    assert.deepEqual(improved.best, { correct: 3, credits: 6 });
    let weaker = M.dealShortlist(pool, seed + 1, improved);
    for (const [round, card] of weaker.cases.entries()) weaker = M.advanceShortlist(M.playShortlist(weaker, round, { pick: (card.answer + 1) % 6 }));
    assert.deepEqual(weaker.best, improved.best);
    const bad = structuredClone(run);
    bad.cases[0].bought.push(3, 3, 3);
    assert.equal(M.readShortlist(JSON.stringify(bad)), null);
    const badOpener = structuredClone(rematch);
    badOpener.cases[1].opener = 4;
    assert.equal(M.readShortlist(JSON.stringify(badOpener)), null);
  }
  for (let seed = 256; seen.size < pool.length && seed < 4096; seed++) targets(M.dealShortlist(pool, seed)).forEach(name => seen.add(name));
  assert.equal(seen.size, pool.length, 'Every archived player must be available as a mystery player');
  assert.equal(JSON.stringify(pool), poolBytes);
  assert(withChoice >= 0.85 * 768, 'Too few cases offer different informative clues');
  console.log(`${sport}: ${pool.length} archived players, ${seen.size} mystery players, ${withChoice}/768 cases with multiple informative clues, ${purchases} paid reveals.`);
}
