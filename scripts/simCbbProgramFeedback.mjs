/* Actual CBB Program Board, unchanged hook/save/completion/share over fictional deals.
   Native timing, geometry and real production boot are separate acceptance checks. */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile, rm, rmdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const control = process.env.CBB_PROGRAM_FEEDBACK_CONTROL || '';
const completedSave = 'keeps a completed daily when an earlier opening request finishes loading';
const independent = 'holds independent original six-clue points exact saves full shares and once completion';
const expected = [
  completedSave,
  'never calls a committed first-clue win wrong at the old delayed boundary',
  'cues each actual repeated wrong append while preserving stable clues and the 600 win',
  'keeps unchanged clones and empty initial state quiet without restarting a live cue',
  'restores completed and partial dailies quietly without paying a restored finish',
  'reports the exhausted last miss truthfully and preserves exact zero-score loss',
  'clears reset and unmount timers rather than leaking delayed wrong work',
  'keeps immediate give-up separate from an active wrong cue and preserves zero-guess give-up',
  'binds complete previous-guess text to the owned wrapping rule',
  'binds finite once-only cues with a static reduced-motion override',
  independent,
];
const omitCompletedSave = control === 'omit-completed-save';
const staleAnchor = '  const previous = useRef(gameState);';
const staleCallback = `
  const handleGuess = (name: string) => {
    const captured = gameState;
    makeGuess(name);
    window.setTimeout(() => {
      if (captured?.gameStatus === 'playing') {
        setFeedback({ kind: 'wrong', turn: captured.guesses.length + 1, status: captured.gameStatus });
        window.setTimeout(() => setFeedback(null), 500);
      }
    }, 50);
  };`;
const controls = {
  stale: { test: 'never calls a committed first-clue win wrong', edits: [[staleAnchor, staleAnchor + staleCallback], ['onGuess={makeGuess}', 'onGuess={handleGuess}'], ['const shownFeedback = feedback && feedback.turn === guesses.length && feedback.status === gameStatus ? feedback : null;', 'const shownFeedback = feedback;']] },
  silent: { test: 'cues each actual repeated wrong append', edits: [["prior.gameStatus === 'playing' && gameState.guesses.length === prior.guesses.length + 1", 'false']] },
  cleanup: { test: 'clears reset and unmount timers', edits: [['return () => window.clearTimeout(timer);', 'return () => {};']] },
  settle: { test: 'keeps unchanged clones and empty initial state quiet', edits: [['window.setTimeout(() => setFeedback(null), 600);', 'window.setTimeout(() => setFeedback(null), 6000);']] },
  exhausted: { test: 'reports the exhausted last miss truthfully', edits: [["isOver ? 'Wrong guess. The answer is below.' : 'Wrong guess! Try again...'", "'Wrong guess! Try again...'"]] },
  finite: { test: 'binds finite once-only cues', css: true, edits: [['programReply 420ms ease-out 1;', 'programReply 420ms ease-out infinite;'], ['programWon 420ms ease-out 1;', 'programWon 420ms ease-out infinite;'], ['programLost 420ms ease-out 1;', 'programLost 420ms ease-out infinite;']] },
  reduced: { test: 'binds finite once-only cues', css: true, edits: [['.reply, .won, .lost { animation: none; }', '.reply, .won, .lost { animation: programReply 420ms ease-out 1; }']] },
  names: { test: 'binds complete previous-guess text', edits: [['${feedbackStyles.guessName} px-3 py-1', 'px-3 py-1']] },
};
const spec = controls[control];
assert.ok(!control || omitCompletedSave || Object.hasOwn(controls, control), 'Unknown CBB program feedback control');
const pageFile = 'src/components/cbb-program/CbbProgramBoard.tsx';
const cssFile = 'src/components/cbb-program/CbbProgramFeedback.module.css';
const testFile = 'src/test/cbbProgramFeedback.test.tsx';
const held = [testFile, pageFile, cssFile, 'src/hooks/useCbbProgram.ts', 'src/lib/cbbPrograms.ts', 'src/types/cbbProgram.ts', 'src/components/cbb-program/CbbProgramSearch.tsx', 'src/components/cbb-program/CbbProgramHowToPlay.tsx', 'src/lib/dailyRecord.ts', 'src/hooks/useGameCompletion.ts', 'src/lib/completions.ts', 'src/components/game/ShareButtons.tsx'];
const verifyBytes = [];
for (const file of held) { const bytes = await readFile(path.join(root, file)); verifyBytes.push(() => readFile(path.join(root, file)).then(current => assert.deepEqual(current, bytes, 'Only owned disposable copies may change'))); }
const page = (await readFile(path.join(root, pageFile), 'utf8')).replace(/\r\n/g, '\n');
const css = (await readFile(path.join(root, cssFile), 'utf8')).replace(/\r\n/g, '\n');
const temporary = path.join(root, '.sim-control');
await mkdir(temporary, { recursive: true });
const folder = await mkdtemp(path.join(temporary, 'cbb-program-feedback-'));
const report = path.join(folder, 'vitest.json');
const created = [report];
try {
  const env = { ...process.env, FORCE_COLOR: '0', DEBUG_PRINT_LIMIT: '1200' }; delete env.NO_DOUBLE_SWAP; delete env.CBB_PROGRAM_FEEDBACK_CSS;
  const args = [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', testFile, '--reporter=verbose', '--reporter=json',
    '--outputFile.json=' + report, '--testTimeout=60000', '--maxWorkers=1', '--no-file-parallelism'];
  if (omitCompletedSave) args.push('--testNamePattern', '^(?!.*' + completedSave + '$)');
  if (spec) {
    let changed = spec.css ? css : page;
    for (const [anchor, replacement] of spec.edits) { assert.equal(changed.split(anchor).length - 1, 1, 'Control changes one unique actual binding'); const before = changed; changed = changed.replace(anchor, replacement); assert.notEqual(changed, before); }
    const copy = path.join(folder, spec.css ? 'CbbProgramFeedback.module.css' : 'CbbProgramBoard.tsx');
    if (spec.css) {
      env.CBB_PROGRAM_FEEDBACK_CSS = copy;
      let boundPage = page;
      for (const name of ['CbbProgramSearch', 'CbbProgramHowToPlay', 'CbbProgramFeedback.module.css']) { const anchor = `from './${name}'`; assert.equal(boundPage.split(anchor).length - 1, 1); boundPage = boundPage.replace(anchor, `from '@/components/cbb-program/${name}'`); }
      const pageCopy = path.join(folder, 'CbbProgramBoard.tsx'); created.push(pageCopy); await writeFile(pageCopy, boundPage);
      env.NO_DOUBLE_SWAP = JSON.stringify({ '@/components/cbb-program/CbbProgramBoard': pageCopy, '@/components/cbb-program/CbbProgramFeedback.module.css': copy });
    } else {
      for (const name of ['CbbProgramSearch', 'CbbProgramHowToPlay']) { const anchor = `from './${name}'`; assert.equal(changed.split(anchor).length - 1, 1); changed = changed.replace(anchor, `from '@/components/cbb-program/${name}'`); }
      const anchor = "from './CbbProgramFeedback.module.css'"; assert.equal(changed.split(anchor).length - 1, 1); changed = changed.replace(anchor, "from '@/components/cbb-program/CbbProgramFeedback.module.css'");
      env.NO_DOUBLE_SWAP = JSON.stringify({ '@/components/cbb-program/CbbProgramBoard': copy });
    }
    created.push(copy); await writeFile(copy, changed); args.push('--testNamePattern', spec.test + '|' + independent);
  }
  const run = spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8', timeout: 180000 });
  const output = (run.stdout || '') + '\n' + (run.stderr || ''); process.stdout.write(output);
  assert.ok(!run.error, String(run.error)); assert.equal(run.signal, null, 'Terminated runners earn no credit');
  assert.match(output, /cbbProgramFeedback\.test\.tsx/);
  assert.doesNotMatch(output, /Failed to resolve import|Cannot find module|Failed to load url|No test files found|Unhandled Errors|Test timed out|RPC timeout/, 'Collection and timeout errors earn no control credit');
  const results = JSON.parse(await readFile(report, 'utf8'));
  assert.equal(Number(results.numUnhandledErrors ?? 0), 0);
  const rows = results.testResults.flatMap(result => result.assertionResults);
  assert.deepEqual(rows.map(row => row.title).sort(), [...expected].sort(), 'Exact declared mounted cases');
  const namesWith = (...states) => rows.filter(row => states.includes(row.status)).map(row => row.title);
  const passed = namesWith('passed');
  const failed = namesWith('failed');
  const skipped = namesWith('pending', 'skipped');
  const requireCompleteCoverage = () => {
    const missing = expected.filter(name => !passed.includes(name));
    assert.equal(missing.length, 0, 'Missing mounted passes: ' + missing.join(', '));
  };
  if (omitCompletedSave) {
    assert.equal(run.status, 0);
    assert.deepEqual(failed, []);
    assert.deepEqual(skipped, [completedSave]);
    assert.deepEqual([...passed].sort(), expected.filter(name => name !== completedSave).sort());
    assert.throws(requireCompleteCoverage, error => error.code === 'ERR_ASSERTION'
      && error.message.includes('Missing mounted passes: ' + completedSave));
    console.log('simCbbProgramFeedback omit-completed-save: coverage rejected the omitted same-day completed-save outcome.');
  } else if (spec) {
    assert.equal(run.status, 1);
    const target = expected.filter(name => name.startsWith(spec.test));
    assert.equal(target.length, 1, 'Control identifies one declared outcome');
    assert.deepEqual(failed, target);
    assert.deepEqual(passed, [independent]);
    assert.equal(skipped.length, expected.length - 2);
    assert.match(output, new RegExp('FAIL[^\\n]*' + spec.test));
    assert.match(output, /AssertionError|expected .* to|expect\((?:element|received)\)\.to/i);
    console.log('simCbbProgramFeedback ' + control + ': unique copied binding changed, one intended assertion fails and independent original six-clue outcome passes.');
  } else {
    assert.equal(run.status, 0, output.slice(-5000));
    requireCompleteCoverage();
    console.log('simCbbProgramFeedback: ' + expected.length + ' actual Board and unchanged-hook outcomes passed.');
  }
  console.log('simCbbProgramFeedback: original 1000/800/600/400/200/100, exact daily fields, full shares and once completion exercised.');
  console.log('simCbbProgramFeedback: repeated wrong inputs still advance clues; immediate give-up, clones and restored finishes stay truthful.');
  console.log('simCbbProgramFeedback: finite committed cue, reduced static rule, 600ms settlement and owned reset/unmount cleanup exercised.');
  console.log('simCbbProgramFeedback: Board/CSS/Search/hooks/data/types/save/completion/share bytes held; no production input changed.');
} finally { for (const file of created) await rm(file, { force: true }); await rmdir(folder); for (const verify of verifyBytes) await verify(); }
