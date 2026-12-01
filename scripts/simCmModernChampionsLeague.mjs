import { spawnSync } from 'node:child_process';

const result = spawnSync(process.execPath, [
  'node_modules/vitest/vitest.mjs', 'run', 'src/test/clubManagerModernChampionsLeague.test.ts',
  '--reporter=verbose', '--minWorkers=1', '--maxWorkers=1',
], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
