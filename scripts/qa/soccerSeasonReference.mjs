import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// The early save checks predate several competition records and vote scoring.
// Compare the two older games first. Use the last gameplay release before
// CI work for a second full comparison on the new competitions and scoring.
// No caller can supply an arbitrary tree or point the reference at HEAD.
const original = 'c176be815dc4af57dfd7185a485e28357aa0d41e';
const gameplay = '533880b8e43f5451ae6cb1f0f4216fa35b550bf2';
const tree = '5cddf12c78a1bbf19c7fd5529d7abcbeafdfcb9e';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

export function seasonReference() {
  if (!process.env.SOCCER_SEASON_PROOF) return original;
  assert.equal(process.env.SOCCER_SEASON_PROOF, 'integrated');
  assert.equal(git('rev-parse', gameplay + '^{tree}'), tree);
  // These features and their economic rules must still match the original.
  git('diff', '--exit-code', original, gameplay, '--',
    'src/lib/soccerInternationalReturn.ts', 'src/lib/soccerAgentReview.ts',
    'src/lib/soccerCareerFarewell.ts', 'src/lib/soccerCareerLife.ts');
  return gameplay;
}
