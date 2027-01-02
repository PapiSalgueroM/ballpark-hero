// Run with TZ=UTC. Full calendar, storage, player totals and completed cup replay.
import assert from 'node:assert/strict';
import { checkCoach } from './soccerCareerCupCoach.mjs';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { game, view, datedMadrid, nextCopa, copaDriver } from './soccerCareerSpanishFixture.mjs';

const driver = copaDriver();
const { reload, turn, play } = driver;
let assists = 0;
// Optional local measurement. Keep time budgets out of the correctness assertions.
const profile = process.argv.includes('--profile');
const timings = [], samples = { legs: 0, moments: 0, decisions: 0, shots: 0, onTarget: 0, saves: 0, goals: 0, blocks: 0, extra: 0, kicks: 0 };
function checkRepeat(closed, row, report, replay, tie) {
  const before = JSON.stringify(closed);
  const original = Math.random;
  try {
    Math.random = () => { throw Error('Reading a saved cup match consumed a random draw'); };
    for (let n = 0; n < (profile ? 100 : 1); n++) {
      const start = performance.now();
      const again = game.savedCupSteps(closed, row, report, 2);
      if (profile) timings.push(performance.now() - start);
      assert.deepEqual(again, replay);
    }
  } finally { Math.random = original; }
  assert.equal(JSON.stringify(closed), before);
  samples.legs += tie.sheets.length;
  samples.moments += replay.filter(m => m.attempts).length;
  samples.kicks += tie.kicks?.length ?? 0;
  for (const sheet of tie.sheets) {
    samples.extra += Number(!!sheet.extra);
    samples.decisions += sheet.player?.plays.length ?? 0;
    for (const [, , kind] of sheet.shots) {
      samples.shots++;
      if (kind === 'goal' || kind === 'save') samples.onTarget++;
      if (kind === 'goal') samples.goals++;
      if (kind === 'block') samples.blocks++;
      if (kind === 'save') samples.saves++;
    }
  }
}

function season(year, draw, first, second, final = false) {
  let day = reload(datedMadrid(year, draw, true));
  let steps = 0;
  for (; steps < 6; steps++) {
    day = nextCopa(day);
    const { copa } = view(day);
    if (!copa.due) break;
    const fixture = copa.next.fixture;
    assert.equal(copa.canPlayLeg, [2, 3].includes(steps) ? true : undefined);
    const choice = [null, null, first, second, final && 'commit'][steps];
    day = choice ? play(day, choice, steps === 4) : turn(day, { kind: 'copa-sim', fixture });
    assert.equal(view(day).copa.review, true);
    assert.equal(view(day).copa.done.length, steps + 1);
    day = turn(day, { kind: 'copa-continue', fixture });
  }
  const { copa, ledger, baseline } = day.pendingPlayedLeague;
  assert.equal(copa.sheets.length, 2);
  const reviewed = view(day).copa.done;
  assert.equal(reviewed[3].firstLeg, reviewed[2].score);
  assert.equal(view(day).state, 'finished');
  const closed = turn(day, { kind: 'finish' });
  assert.ok(!closed.pendingPlayedLeague);
  const row = closed.seasons.at(-1);
  const path = game.readCupRun(row);
  const g = path.copa.games.find(g => g.sheets);
  assert.deepEqual(g.sheets, copa.sheets);
  assert.equal(game.copaChampion(path, row.club), closed.phone.world.cups['La Liga']);
  const marks = g.sheets.map(game.copaMark).filter(Boolean);
  assert.equal(marks.length, Number(!!first) + Number(!!second));
  if (final && steps === 5) marks.push(game.readDomesticFinal(row).mark);
  const annual = game.clubWorldCupAnnualStats(row);
  const stats = game.playedLeagueStats(ledger);
  const n = baseline.otherApps;
  assert.equal(annual.apps, stats.apps + n);
  for (const [key, base, credit] of [['goals', 'otherGoals', 'scored'], ['assists', 'otherAssists', 'assists'], ['cleanSheets', 'otherSheets', 'clean']]) {
    assert.equal(annual[key], stats[key] + Math.round(baseline[base] * (n - marks.length) / n)
      + marks.reduce((v, m) => v + Number(m[credit]), 0));
  }
  const reserved = marks.reduce((n, m) => n + m.assists, 0);
  assists += g.sheets.reduce((n, s) => n + (game.copaMark(s)?.assists ?? 0), 0);
  assert.equal(game.clubCampaignAssistLimit(row, 'saved'), annual.assists - stats.assists - reserved);
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  for (const [i, sheet] of g.sheets.entries()) {
    const mark = game.copaMark(sheet);
    if (mark) assert.ok(report.matches[2].note.includes('Leg ' + (i + 1) + ' · Rating ' + mark.value.toFixed(1)));
    assert.deepEqual(reviewed[i + 2].mark, mark);
  }
  const replay = game.savedCupSteps(closed, row, report, 2);
  const review = game.savedCupReplay(closed, row, report, 2);
  assert.deepEqual(review.steps, replay);
  assert.equal(review.notes.length, 2);
  checkRepeat(closed, row, report, replay, g);
  for (const step of replay) {
    if (!step.label.startsWith('Leg ')) assert.equal(step.attempts, undefined, step.label);
  }
  assert.deepEqual(replay.filter(s => s.label.endsWith('Kickoff')).map(s => s.score), [[0, 0], [0, 0]]);
  for (let i = 0; i < 2; i++) {
    const events = replay.filter(s => s.label.startsWith('Leg ' + (i + 1) + ' · '));
    const sheet = g.sheets[i];
    checkLegReplay(events, sheet, i);
    checkCoach(review, review.notes[i], sheet, game.copaMark(sheet), review.steps.filter(s => s.label.startsWith('Leg ' + (i + 1) + ' · ')), i + 1);
    assert.equal(events.at(-1).score.join('-'), reviewed[i + 2].score);
    assert.equal(events.filter(e => e.label.endsWith(' · Goal')).length, sheet.shots.filter(s => s[2] === 'goal').length);
    if (sheet.player) for (const p of sheet.player.plays) assert.ok(events.some(e => e.label.endsWith(p.label)));
    if (sheet.extra) assert.deepEqual(events.find(e => e.label.endsWith('90 minutes')).score, path.copa.legs[0].at90);
  }
  assert.equal(replay.find(e => e.label === 'On aggregate').score.join('-'), reviewed[3].aggregate);
  assert.equal(replay.filter(e => e.shootout && e.label.startsWith('Kick ')).length, g.kicks?.length ?? 0);
  const tie = path.stages[2];
  if (g.kicks) {
    assert.deepEqual(replay.at(-1).score, [tie.pensFor, tie.pensAgainst]);
    if (second) assert.equal(replay.filter(e => e.detail?.includes('You aimed left')).length, 1);
  }
  for (const change of [
    m => { m.sheets[0].shots[0][0] = 121; },
    m => { m.sheets[1].regulation[1]++; },
    m => { m.sheets[0].shots[0][2] = m.sheets[0].shots[0][2] === 'goal' ? 'block' : 'goal'; },
    m => { m.sheets[1].kicks = '111'; },
  ]) {
    const bad = structuredClone(row);
    change(bad.cupRun.copa.games.find(g => g.sheets));
    assert.ok(!game.readCupRun(bad));
    assert.deepEqual(game.savedCupSteps(closed, bad, report, 2), []);
    assert.deepEqual(game.savedCupReplay(closed, bad, report, 2), { steps: [], notes: [] });
  }
  console.log(year, draw, first, second, reviewed[2].score, reviewed[3].score, reviewed[3].decision, reviewed[3].outcome, replay.length, driver.reloads);
  return { row, tie, g, reviewed };
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  for (const [year, draw, first, second] of [
    [2019, 11471, 'commit', 'fast'], [2021, 11420, 'fast', 'commit'],
    [2019, 11514, 'commit', 'fast'], [2019, 11455, 'fast', 'support'],
  ]) {
    const original = season(year, draw, 'fast', 'fast');
    const changed = season(year, draw, first, second, true);
    assert.notEqual(original.tie.won, changed.tie.won);
    assert.deepEqual(original.row.playedLeague, changed.row.playedLeague);
    assert.deepEqual(original.row.cupRun.copa.games.slice(0, 14).filter(m => !m.sheets),
      changed.row.cupRun.copa.games.slice(0, 14).filter(m => !m.sheets));
    assert.deepEqual(original.reviewed.slice(0, first === 'fast' ? 3 : 2), changed.reviewed.slice(0, first === 'fast' ? 3 : 2));
  }
  for (const [year, draw, first, second] of [[2020, 11420, null, 'commit'], [2022, 11420, 'support', null],
    [2023, 11426, null, null], [2024, 11443, 'fast', 'fast'], [2025, 11422, 'fast', 'fast'],
    [2025, 11422, null, null], [2019, 11444, null, null]]) {
    const { g } = season(year, draw, first, second);
    if (draw === 11443 || draw === 11422) assert.ok(g.kicks);
  }
  console.log('Semifinal assists reserved', assists);
  assert.ok(assists > 0);
  if (profile) {
    timings.sort((a, b) => a - b);
    const ms = fraction => Number(timings[Math.ceil(fraction * timings.length) - 1].toFixed(3));
    console.log('Saved moments', JSON.stringify(samples));
    console.log('Replay time', JSON.stringify({ runs: timings.length, medianMs: ms(.5), p95Ms: ms(.95), maxMs: ms(1) }));
  }
} finally {
  Date.now = clock;
  Math.random = random;
}
