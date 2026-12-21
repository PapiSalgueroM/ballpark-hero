import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// The early save checks predate several competition records and vote scoring.
// Compare the two older games first. Use the last gameplay release before
// CI work for a second full comparison on the new competitions and scoring.
// No caller can supply an arbitrary tree or point the reference at HEAD.
const original = 'c176be815dc4af57dfd7185a485e28357aa0d41e';
const gameplay = '588ac11c5411bd37d12ebb91a871432550e8fd3f';
const tree = 'aca4795ccd211f39d744e9b01a7e5e0f4969949b';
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
