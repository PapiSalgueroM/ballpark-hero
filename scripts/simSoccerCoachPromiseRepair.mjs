import { spawnSync } from 'node:child_process';

const result = spawnSync(process.execPath, [
  'node_modules/vitest/vitest.mjs', 'run', 'src/test/soccerCareerCoachPromiseRepair.test.ts',
  '--reporter=verbose', '--maxWorkers=1', '--minWorkers=1', '--testTimeout=20000', '--hookTimeout=20000',
], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
