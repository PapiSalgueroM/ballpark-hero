/* The regular run exercises the academy's engine tests. Set SC_INVITATIONS_CONTROL=reselect
   to let graduation silently replace a booked host. The disappearing-host test must fail. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { getTests } from '@vitest/runner/utils';
import { startVitest } from 'vitest/node';

const root = fileURLToPath(new URL('../', import.meta.url));
const control = process.env.SC_INVITATIONS_CONTROL;
assert(!control || control === 'reselect', 'Unknown academy invitations control');

const suites = ['src/lib/soccerCareerAcademyCohort.test.ts', 'src/test/soccerAcademyFirstTeam.test.ts'];
const bookingCheck = "  if (career.academyCohortChoice) return booked && booked.academy === academy && hosts.some(c => c.name === booked.trialClub) ? booked : null;";
let mutations = 0;
const reselect = {
  name: 'academy-reselect-missing-host',
  enforce: 'pre',
  transform(source, id) {
    if (!id.split('?')[0].replaceAll('\\', '/').endsWith('/src/lib/soccerCareerAcademyCohort.ts')) return;
    assert.equal(source.split(bookingCheck).length, 2, 'The control must alter exactly one booking guard');
    mutations++;
    return source.replace(bookingCheck, '');
  },
};

const run = await startVitest('test', suites, {
  root, run: true, watch: false, maxWorkers: 1,
  ...(control && { testNamePattern: 'keeps a booked host' }),
}, { plugins: control ? [reselect] : [] });
try {
  const tests = getTests(run.state.getFiles()).filter(test => test.result && test.result.state !== 'skip');
  assert.equal(mutations, control ? 1 : 0);
  assert(tests.length >= (control ? 1 : 12), 'The expected academy tests must actually run');
  for (const test of tests) assert.equal(test.result.state, 'pass', test.name);
  console.log(`Verified ${tests.length} academy outcomes across ${run.state.getFiles().length} suites.`);
} finally {
  await run.close();
}
