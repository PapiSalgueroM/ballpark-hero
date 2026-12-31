// Compare historical and current Club Manager draws without writing game storage.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const revision = '4b66afb8d241c047bbd1464cf840ac31223ca180';
const read = (file) => execFileSync('git', ['show', revision + ':' + file], {encoding: 'utf8', maxBuffer: 16*1024*1024});
const sig = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,16);
function tape(seed, run) {
  const original = Math.random;
  let draws = 0;
  Math.random = () => {
    draws++;
    seed = (seed + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(seed ^ seed >>> 15, seed | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
  };
  try { return { value: run(), draws }; } finally { Math.random = original; }
}

async function run(root, prior, historicalCover = false) {
  const { outputFiles } = await build({
    stdin: { resolveDir: root, contents: `
      export * from './src/lib/clubManager';
      export { turnOnNoSack } from './src/lib/clubManagerStart';
      export { ensureEraRosters } from './src/lib/clubManagerEras';
    ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
    absWorkingDir: root, nodePaths: [join(process.cwd(), 'node_modules')], alias: { '@': join(root, 'src') },
    plugins: prior.map(file => ({ name: file, setup(b) {
      b.onLoad({ filter: new RegExp('/' + file.replaceAll('.', '\\.') + '$') }, () => ({ contents: read(file), loader: 'ts' }));
    }})),
  });
  const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const rows = {};
  const madrid = 116137, chelsea = 0x1503b;
  const prepare = (club, seed, era) => {
    const { value: state, draws } = tape(seed, () => game.startCareer(club, era));
    return { state, info: [draws, state.worldSeed, state.worldComps?.ucl?.seed, sig(state.squad.map(p => [p.name,p.position,p.age,p.rating,p.potential])), sig(state.calendar)] };
  };
  await game.ensureEraRosters('era2005');
  let { state, info } = prepare('Real Madrid', madrid, 'era2005');
  const trace = [];
  while (state.week < 16) {
    const through = state.week + 1;
    const advance = () => game.playNextEntry(state, { skipHalftime: true, untilWeek: through });
    const play = () => historicalCover ? game.withLegacyKeeperSelection(advance) : advance();
    let { value, draws } = tape(madrid + through, play);
    if (value.kind === 'window' && value.state.week === state.week) {
      state = value.state;
      const second = tape(madrid + through + 0x1000000, play);
      value = second.value;
      draws += second.draws;
    }
    assert.equal(value.state.week, through);
    state = value.state;
    const report = value.report;
    trace.push([through, draws, report?.home, report?.away, report?.homeGoals, report?.awayGoals,
      report?.oppScorers?.map(s => [s.name,s.minute])]);
  }
  rows.spain = { info, trace };
  ({ state, info } = prepare('Chelsea', chelsea));
  state = game.turnOnNoSack(state);
  let reopened = false;
  for (let i = 0; state.week < state.calendar.length && i < 160; i++) {
    state = tape(chelsea + i + 1, () => game.playNextEntry(state, { skipHalftime: true, noCoach: true })).value.state;
    if (game.worldUclNightsDone(state) === 4 && !reopened) {
      reopened = true;
      state = game.loadCareer(JSON.stringify(game.trimCareer(state)));
    }
  }
  assert.ok(reopened);
  assert.equal(state.week, state.calendar.length);
  const { winner, runnerUp, nightsDone } = game.evalWorldUcl(state);
  const { leaders, unresolved, status } = game.championsLeagueScorerRace(state);
  rows.england = { info, winner, runnerUp, nightsDone, leaders, unresolved, status };
  return rows;
}
const now = Date.now;
Date.now = () => 1791633600000;
const work = mkdtempSync(join(tmpdir(), 'scorer-proof-'));
try {
  assert.equal(execFileSync('git', ['rev-parse', revision + '^{tree}'], { encoding: 'utf8' }).trim(), '7924ff1a147829ef59313c8ea9eecc2de9092af1');
  const archive = execFileSync('git', ['archive', '--format=tar', revision, 'src', 'scripts/lib', 'package.json', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', work], { input: archive });
  const old = await run(work, []);
  assert.deepEqual(old.spain.trace[8], [9, 584, 'Real Madrid', 'Real Betis', 5, 0, []]);
  assert.deepEqual(old.spain.trace[15], [16, 292, 'PSV', 'Real Madrid', 2, 2, [['Jefferson Farfán',40],['Alex',85]]]);
  function checkCup(cup, roster) {
    assert.equal(cup.status, 'winner');
    assert.equal(cup.nightsDone, 17);
    assert.equal(cup.winner, 'Real Madrid');
    assert.equal(cup.runnerUp, roster ? 'Manchester City' : 'Manchester United');
    assert.equal(cup.unresolved, 2);
    assert.deepEqual(cup.info.slice(0,3), roster ? [734, 2680847646, 882681874] : [734, 3016932585, 3684243807]);
    assert.deepEqual(cup.leaders.map(p => [p.name,p.club,p.goals]), roster
      ? [['Lautaro Martínez','Inter Milan',16]] : [['Kylian Mbappé','Real Madrid',14]]);
  }
  checkCup(old.england, true);
  let active;
  for (const prior of [[], ['src/data/clubManagerRosters.ts'], ['src/lib/clubManagerEras.ts']]) {
    const current = await run(process.cwd(), prior);
    if (!prior.length) active = current;
    const index = current.spain.trace.findIndex((row,i) => JSON.stringify(row) !== JSON.stringify(old.spain.trace[i]));
    assert.deepEqual(current.spain.info, old.spain.info);
    assert.equal(index, 8);
    assert.deepEqual(current.spain.trace[8], [9, 598, 'Real Madrid', 'Real Betis', 2, 0, []]);
    assert.deepEqual(current.spain.trace[15], [16, 277, 'PSV', 'Real Madrid', 2, 2, [['Jefferson Farfán',40],['Jefferson Farfán',59]]]);
    const previousRoster = prior.includes('src/data/clubManagerRosters.ts');
    checkCup(current.england, previousRoster);
    assert.deepEqual(current.england, previousRoster ? old.england : active.england);
    console.log(JSON.stringify({ prior, info: current.spain.info, index, diff: current.spain.trace[index],
      psv: current.spain.trace.find(r => r[2] === 'PSV'), watch: current.england }));
  }
  const former = await run(process.cwd(), [], true);
  assert.deepEqual(former.spain, old.spain);
  assert.deepEqual(former.england, active.england);
  console.log('All 16 Madrid match records and draw counts recovered under the former keeper rules.');
} finally {
  Date.now = now;
  rmSync(work, { recursive: true, force: true });
}
