// Replay both legacy outcomes and compare current academy IDs across the
// same clocks. Use separate processes because legacy IDs share a counter.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const feedback = Date.UTC(2026, 11, 21, 23, 30, 30); // 08fa006c3
const achilles = Date.UTC(2026, 11, 29, 2, 26, 29, 389);

if (process.argv[2] !== '--child') {
  function replay(mode, time) {
    const data = JSON.parse(execFileSync(process.execPath,
      [fileURLToPath(import.meta.url), '--child', mode, String(time)], { encoding: 'utf8' }));
    const { id, weeks, diagnosis, points, rank, legs } = data;
    console.log(mode, new Date(time).toISOString(), id, weeks, 'weeks', diagnosis,
      points, 'league points, European rank', rank, 'playoff legs', legs);
    return data;
  }
  const first = replay('legacy', feedback);
  const other = replay('legacy', achilles);
  assert.deepEqual([first.weeks, first.points, first.rank, first.legs.length], [1, 68, 30, 0]);
  assert.deepEqual([other.weeks, other.diagnosis, other.points, other.rank, other.legs.length],
    [33, 'achilles', 69, 23, 2]);
  assert.deepEqual(other.legs, [['Stuttgart', '1-1'], ['Stuttgart', '0-1']]);
  const start = replay('academy', feedback);
  assert.deepEqual(replay('academy', achilles), start);
  console.log('Both historical paths preserved. Current IDs, injuries and scores match across clocks.');
  process.exit(0);
}

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
});
const { cm, keyedRng } = await import('data:text/javascript;base64,'
  + Buffer.from(outputFiles[0].contents).toString('base64'));

const result = { scores: [], legs: [], intake: [] };
function play(s) {
  result.intake.push(s.squad.filter(p => p.isYouth).map(p => p.id));
  for (let n = 0; n < 160; ++n) {
    const played = cm.playNextEntry(s, { skipHalftime: true });
    s = played.state;
    if (played.kind === 'seasonOver') return s;
    const last = s.resultLog.at(-1);
    result.scores.push([s.season, s.week, last?.opp, last?.score]);
    if (s.season === 1 && s.week === 11) {
      assert.equal(last.opp, 'Tottenham');
      const gk = s.squad.find(p => p.isYouth && p.position === 'GK');
      assert.equal(gk.name, 'Milo Reyes (Youth)');
      result.id = gk.id;
      result.weeks = gk.injuryWeeks;
      result.diagnosis = gk.majorInjury?.kind ?? 'minor';
      const saved = cm.loadCareer(JSON.stringify(s));
      const kept = saved.squad.find(p => p.id === gk.id);
      assert.equal(kept.injuryWeeks, gk.injuryWeeks);
      assert.deepEqual(kept.majorInjury, gk.majorInjury);
    }
    const night = s.calendar[s.week - 1].night;
    if (played.report?.competition === 'uclKo' && (night?.n === 8 || night?.n === 9)) {
      result.legs.push([last.opp, last.score]);
    }
  }
  throw Error('Season did not finish');
}

Date.now = () => Number(process.argv[4]);
Math.random = keyedRng('nov30-2');
const options = process.argv[3] === 'academy' ? { academyNameRules: 1 } : undefined;
const opening = cm.startCareer('Chelsea', 'now', undefined, undefined, undefined, undefined, options);
const previous = cm.finishSeason(play(opening));
assert.equal(previous.summary.position, 1);
assert.equal(previous.summary.qualifiedUcl, true);
result.points = previous.summary.points;
Math.random = keyedRng('chelsea-europe-2');
const end = play(cm.startNextSeason(previous.state));
const table = cm.evalWorldComp(end, 'ucl', 8).table;
result.rank = table.findIndex(row => row.club === 'Chelsea') + 1;
console.log(JSON.stringify(result));
