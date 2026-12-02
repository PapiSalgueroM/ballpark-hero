/* HL_CONFIDENCE_CONTROL=tie debits a boost on equal totals. The refund check must turn red. */
import assert from 'node:assert/strict';
import { bundle } from './lib/gmGameDayFleet.mjs';
const control = process.env.HL_CONFIDENCE_CONTROL;
assert(!control || control === 'tie', 'Unknown confidence control');
const { M, fired } = await bundle(["export * from './src/lib/higherLowerConfidence';"], control ? [{
  file: 'src/lib/higherLowerConfidence.ts', from: 'answer.boosted && !tie', to: 'answer.boosted',
}] : [], 'higher-lower-confidence');
assert.equal(fired.size, Number(!!control));
const pool = Array.from({ length: 32 }, (_, value) => ({ name: 'Fixture ' + value, value, through: '2025', clue: '' }));
const deal = () => M.dealConfidence(pool, [], () => 0);
const settle = (run, side, boost = false) => M.pickConfidence({ ...run, armed: boost }, side);
const next = run => ({ ...run, reveal: false });
assert.equal(M.dealConfidence(pool.slice(0, 15)), null);
const screened = M.dealConfidence([pool[0], { ...pool[0], name: 'Unconfirmed', through: 'unverified' },
  { ...pool[1], name: 'Missing value', value: null }, ...pool], [], () => 0);
assert.deepEqual(screened.cards, pool.slice(0, 16));
const rematch = M.dealConfidence(pool, screened.cards, () => 0);
for (let i = 0; i < rematch.cards.length; i += 2) {
  const last = screened.cards.findIndex(c => c.name === rematch.cards[i].name);
  const oldOpponent = last % 2 === 0 ? last + 1 : last - 1;
  assert.notEqual(screened.cards[oldOpponent].name, rematch.cards[i + 1].name);
}
console.log('Deals require 16 unique, checked totals and accept a recorded zero.');

let combinations = 0;
for (let correct = 0; correct < 256; correct++) {
  for (let first = 0; first < 7; first++) for (let second = first + 1; second < 8; second++) {
    let run = deal(), expected = 0;
    for (let i = 0; i < 8; i++) {
      const right = (correct & (1 << i)) !== 0, boost = i === first || i === second;
      expected += right ? (boost ? 20 : 10) : (boost ? -10 : 0);
      const reveal = settle(run, right ? 1 : 0, boost);
      assert.equal(M.pickConfidence(reveal, right ? 0 : 1), reveal);
      run = next(reveal);
    }
    assert.equal(M.confidenceLedger(run).score, expected);
    assert.equal(M.confidenceLedger(run).boosts, 0);
    assert.equal(M.pickConfidence(run, 1), run);
    combinations++;
  }
}
console.log(`Reconciled ${combinations} eight-round scorecards, including boosts spent on the last pick.`);

let run = deal();
run.cards[1] = { ...run.cards[1], value: run.cards[0].value };
run = settle(run, 0, true);
assert.deepEqual(M.confidenceLedger(run), { rounds: [{ tie: true, correct: true, spent: false, points: 10 }], score: 10, boosts: 2 });
assert.deepEqual(M.parseConfidence(JSON.stringify(run)), run);
run = settle(next(run), 0, true);
assert.equal(M.confidenceLedger(run).score, 0);
assert.equal(M.confidenceLedger(run).boosts, 1);
assert.deepEqual(M.parseConfidence(JSON.stringify(run)), run);
console.log('A boosted tie returns the boost; a boosted miss deducts ten. Reveal and score survive reload.');

const invalid = [null, {}, { ...run, armed: true }, { ...run, answers: [], reveal: true },
  { ...run, answers: Array.from({ length: 5 }, () => ({ side: 0, boosted: true })) },
  { ...run, cards: [run.cards[1], ...run.cards.slice(1)] }, { ...run, answers: [{ side: 2, boosted: false }] }];
for (const corrupt of invalid) assert.equal(M.parseConfidence(JSON.stringify(corrupt)), null);
assert.equal(M.parseConfidence('{'), null);
const resumed = M.parseConfidence(JSON.stringify(run));
pool[2].value += 1000;
assert.equal(run.cards[2].value, 2);
assert.equal(resumed.cards[2].value, 2);
console.log('Malformed saves are refused and a running challenge keeps its original totals.');
