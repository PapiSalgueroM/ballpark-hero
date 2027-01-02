// Run with an independent batch 336 source directory as the first argument.
// Open real outgoing loans there, then replay those saves on both engines.
// No reference files are read from or written into the player's storage.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';

const here = realpathSync(process.cwd());
assert.ok(process.argv[2], 'Pass the source directory for batch 336.');
const old = realpathSync(process.argv[2]);
assert.notEqual(here, old);

async function engine(dir) {
  const { outputFiles } = await build({
    absWorkingDir: dir, stdin: { resolveDir: dir, contents: `
      export * as cm from './src/lib/clubManager';
      export { turnOnNoSack } from './src/lib/clubManagerStart';
      export { ensureAllEraRosters } from './src/lib/clubManagerEras';
      export { keyedRng } from './src/lib/keyedRng';
      export { CAREER_RULES } from './src/hooks/useClubManager';
    ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  });
  const code = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
  const game = await import(code);
  await game.ensureAllEraRosters();
  return game;
}

const original = { now: Date.now, random: Math.random };
const prior = await engine(old);
const current = await engine(here);
assert.notEqual(prior.cm.loadCareer, current.cm.loadCareer);
assert.equal(prior.CAREER_RULES.managerLoanSquads, undefined);
assert.equal(current.CAREER_RULES.managerLoanSquads, 1);

function seed(game, tag) {
  const draw = game.keyedRng('away|' + tag);
  let tick = Date.UTC(2026, 7, 1), draws = 0;
  Math.random = () => { draws++; return draw(); };
  Date.now = () => tick++;
  return () => ({ draws, tick });
}
const encode = (cm, state) => JSON.stringify(cm.trimCareer(state));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function oldSave(era) {
  seed(prior, 'start|' + era);
  const { cm } = prior;
  const team = era === 'era2010' ? 'Udinese' : 'Everton';
  const start = prior.turnOnNoSack(cm.startCareer(team, era, undefined, undefined, undefined, undefined,
    { ...prior.CAREER_RULES, openingEnglishSeed: 143 }));
  const player = start.squad.find(p => !p.onLoan && !p.openingReserve && p.position !== 'GK' && !cm.loanOutRefusal(start, p.id));
  const host = start.leagueClubs.find(c => c !== team && cm.worldRosterFor(start, c).length < 30);
  assert.ok(player && host);
  const borrowed = cm.loanOutPlayer(start, player.id, host, undefined, 'straight');
  assert.ok(borrowed);
  return { save: encode(cm, borrowed), host, name: player.name };
}

function replay(game, era, { save, host, name }) {
  const { cm } = game;
  const counters = seed(game, 'season|' + era);
  const frames = [];
  let s = cm.loadCareer(save);
  assert.ok(s);
  assert.equal(s.managerLoanSquads, undefined);
  assert.ok(s.loanedOut.some(l => l.club === host && l.player.name === name));
  const record = label => frames.push({ label, ...counters(), state: digest(s), host: digest(cm.oppRosterFor(s, host)) });
  record('opening');
  let done = false;
  for (let i = 0; i < 160; i++) {
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    s = turn.state;
    record(i);
    if (turn.kind === 'seasonOver') { done = true; break; }
    if (i % 12 === 0) {
      s = cm.loadCareer(encode(cm, s));
      assert.ok(s);
      record('reload ' + i);
    }
  }
  assert.ok(done);
  const finished = cm.finishSeason(s);
  s = finished.state;
  record('review');
  s = cm.loadCareer(encode(cm, cm.startNextSeason(s)));
  assert.equal(s.season, 2);
  assert.equal(s.managerLoanSquads, undefined);
  record('next season');
  return { frames, summary: finished.summary, final: encode(cm, s) };
}

try {
  for (const era of ['era2005', 'era2010', 'era2015', 'era2020', 'now']) {
    const opening = oldSave(era);
    const baseline = replay(prior, era, opening);
    const actual = replay(current, era, opening);
    assert.equal(actual.frames.length, baseline.frames.length);
    for (const [i, frame] of baseline.frames.entries()) assert.deepEqual(actual.frames[i], frame, era + ' frame ' + i);
    assert.deepEqual(actual.summary, baseline.summary);
    assert.ok(actual.final === baseline.final, era + ' saved career differs');
    console.log(era, opening.name, 'at', opening.host, actual.frames.length, 'states and draw counts identical',
      actual.frames.at(-1).draws, 'draws', digest(actual.final));
  }
} finally {
  Date.now = original.now;
  Math.random = original.random;
}
