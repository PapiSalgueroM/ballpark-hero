import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The 1178 inverses were written for the engine before played cups and
// performance voting. Keep those comparisons separate from the complete
// replay against the integrated engine before these CI repairs.
const root = fileURLToPath(new URL('../../', import.meta.url));
const releases = {
  historical: ['c176be815dc4af57dfd7185a485e28357aa0d41e', 'ed8df22d172568a61506fc9448414a5c86f58e80'],
  integrated: ['c3912a4d0861bd0fb75cf89ab6842c81aac02ba5', '9d22c5b58d544704dc995f52af9979b4b33819bf'],
};
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

export async function withHubRelease(label, receipts, run) {
  assert(Object.hasOwn(releases, label), 'Unknown career release');
  const [head, tree] = releases[label];
  assert.equal(git('rev-parse', head + '^{tree}'), tree);
  git('diff', '--exit-code', head, '--', 'scripts/data/careerAwardsNightFixture.json',
    'scripts/data/soccerBrandFixture835.json', 'scripts/lib/careerAwardsNightProbe.mjs',
    'scripts/lib/soccerBrandProbe835.mjs');
  // Keep the copy inside this checkout for dependency and git resolution.
  // No worktree, writes through source links, or mutable shared source dirs.
  const dir = mkdtempSync(path.join(root, '.career-replay-'));
  try {
    const archive = path.join(dir, 'sources.tar');
    execFileSync('git', ['archive', '--format=tar', '--output=' + archive, head,
      'src', 'package.json', 'tsconfig.json', 'tsconfig.app.json', 'scripts/lib'], { cwd: root });
    execFileSync('tar', ['-xf', archive, '-C', dir]);
    const result = await run(dir);
    receipts.push({ label, head, tree });
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
