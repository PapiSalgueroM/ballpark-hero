// Exercise the exact source blocks used by the history scripts on the
// current game. The original historical SHA checks still run on their
// corresponding revisions. This check cannot certify historical parity.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inverseSoccerMorale } from '../lib/careerSoccerMorale1523.mjs';
import { inverseSoccerDeck } from '../lib/careerSoccerDeck1334.mjs';
import { inverseWorldTruth } from '../lib/careerWorldTruth1329.mjs';
import { inverseDeckFair } from '../lib/careerDeckFair1327.mjs';

const engine = 'src/lib/soccerCareerEngine.ts';
const source = readFileSync(engine, 'utf8');
function apply(fn, input, expected) {
  const receipt = [];
  const result = fn(engine, input, receipt);
  assert.equal(receipt.length, expected);
  assert.equal(new Set(receipt.map(r => r.addition)).size, expected);
  assert.ok(receipt.every(r => r.file === engine));
  return result;
}
function compare(text) {
  const withoutMorale = apply(inverseSoccerMorale, text, 20);
  const first = apply(inverseWorldTruth, withoutMorale, 5);
  const withoutDeck = apply(inverseSoccerDeck, text, 36);
  const second = apply(inverseWorldTruth, withoutDeck, 5);
  const previous = apply(inverseDeckFair, second, 16);
  for (const output of [first, previous]) {
    if (text.includes('const bootSlot = picked.indexOf(closedGoldenBoot);')) {
      assert.equal(output.split('const all = getAllEvents(state, true);').length, 2);
      assert.equal(output.split('const bootSlot = picked.indexOf(closedGoldenBoot);').length, 2);
    }
    assert.ok(!output.includes('legacyMonthDraws('));
    assert.ok(!output.includes('const poyCoin ='));
    assert.ok(output.includes('completedFrenchQualifier'));
    assert.ok(output.includes('nationalDecision(prev, event)'));
  }
}

compare(source);
let caught = 0;
const controls = [
  ['const all = getAllEvents(state, true);', 'deck-helpers-and-gate'],
  ['legacyLine.rating >= 8.0 && s.overall >= 82', 'awards-engine-6'],
  ['legacyLine.goals >= 15 && s.overall >= 80', 'awards-engine-7'],
  ['legacyLine.goals >= 25 && s.currentClubTier <= 2', 'awards-engine-8'],
  ['legacyLine.cleanSheets >= 12', 'awards-engine-9'],
  ['s.age < 23 && legacyLine.rating >= 7.5', 'awards-engine-10'],
  ['season.championsLeague && legacyLine.rating >= 8.0', 'awards-engine-11'],
  ['awardSeason.prevRating <= 6.5 && legacyLine.rating >= 7.8', 'awards-engine-12'],
  ['legacyLine.rating >= 7.5 && legacyLine.apps >= 25', 'awards-engine-13'],
  ['legacyMonthDraws(legacyLine.goals)', 'engine-4'],
  ['else if (s.retired && s.phase === "retirement_ceremony") s.legacy = calculateLegacy(s);', 'engine-2'],
];
for (const [target, name] of controls) {
  assert.equal(source.split(target).length, 2, target);
  assert.throws(() => compare(source.replace(target, 'false')), new RegExp('the ' + name + ' row'));
  caught++;
}
assert.throws(() => compare(source + '\n' + source), /exactly once/);
console.log('Current engine. Both source comparisons passed. Caught', caught, 'edits and a duplicated source.');
