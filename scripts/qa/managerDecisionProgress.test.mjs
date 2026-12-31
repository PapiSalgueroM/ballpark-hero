import assert from 'node:assert/strict';
import test from 'node:test';
import { watchDecisionProgress } from './managerDecisionProgress.mjs';

const phases = [
  '5. declining is main: 4 of 4 seasons byte identical, 131 desk cards met and declined',
  '7. summers: 7 crossed with a desk on the save, 0 cards carried across',
  '4. answers: 2019 applied, 36 of 36 card answers walked, 74 met a bound, from 85 kept states',
];

test('a slow replay can finish each real phase within the original two minutes', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const watch = watchDecisionProgress(() => assert.fail('healthy phase timed out'));
  for (const phase of phases) {
    t.mock.timers.tick(119_999);
    watch.line(phase);
  }
  t.mock.timers.tick(119_999);
  watch.stop();
  t.mock.timers.tick(120_000);
});

test('noise, incomplete milestones, reordering and repetition cannot hide a stall', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (let i = 0; i <= phases.length; i++) {
    const stalls = [];
    const watch = watchDecisionProgress(last => stalls.push(last));
    phases.slice(0, i).forEach(watch.line);
    t.mock.timers.tick(119_999);
    for (const line of ['log', '5. declining is main:', ...phases.slice(0, i), ...phases.slice(i + 1)]) watch.line(line);
    assert.deepEqual(stalls, []);
    t.mock.timers.tick(1);
    assert.deepEqual(stalls, [phases[i - 1] ?? 'startup']);
    watch.stop();
  }
});
