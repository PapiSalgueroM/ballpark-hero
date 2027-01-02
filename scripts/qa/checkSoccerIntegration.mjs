// These files were unchanged in the original reviews. The combined PR
// subsequently moved the practice hint and added dated international duty.
// Hold the entire file on both sides of each change, including file modes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const [base, scope] = process.argv.slice(2);
assert.match(base, /^[0-9a-f]{40}$/);
const changes = {
  duty: ['src/lib/clubManagerInternationals.ts', 'fb2bfbebe8a891294ae757f92c6545e332f8e269',
    '1f853162b221b4353f7666f73380ba2fe6d3431a', 45, 10],
  training: ['src/components/soccer-career/TrainingPanel.tsx', '7a97ccf20606eaac3b4bafff4c0f4df124f726e9',
    'f5f2362ede8e0c55a9396341f243526260a87b3b', 3, 1],
};
assert(Object.hasOwn(changes, scope));
const [file, original, added, insertions, deletions] = changes[scope];
const before = '08fa006c341ddff9e7ad251b17ebb62e97636781';
const combined = '8ae2ef355e8c5d0c3e2ad68dd3d94937ba3f28eb';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const hold = (a, b) => git('diff', '--exit-code', a, b, '--', file);
git('merge-base', '--is-ancestor', base, 'HEAD');
git('diff', '--exit-code', 'HEAD', '--', file);
const blob = ref => git('rev-parse', ref + ':' + file);
if (blob(base) === blob('HEAD')) {
  hold(base, 'HEAD');
} else {
  git('merge-base', '--is-ancestor', combined, 'HEAD');
  hold(base, before);
  assert.equal(blob(before), original);
  assert.equal(blob(combined), added);
  assert.equal(git('diff', '--numstat', before, combined, '--', file), [insertions, deletions, file].join('\t'));
  hold(combined, 'HEAD');
  console.log(git('diff', '--full-index', before, combined, '--', file));
}
console.log('Source held', file, base, blob(base), blob('HEAD'));
