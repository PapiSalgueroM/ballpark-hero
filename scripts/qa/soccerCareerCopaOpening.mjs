// Run in UTC. Reload every decision in an actual historical season.
import assert from 'node:assert/strict';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { game, view, act, clubs, datedMadrid, nextCopa, copaDriver } from './soccerCareerSpanishFixture.mjs';

const driver = copaDriver();
const { reload, turn, play } = driver;
const totals = { seasons: 0, matches: 0, played: 0, shots: 0, extra: 0, kicks: 0, goals: 0, assists: 0, finals: 0 };
const counts = { games: 0, home: 0, away: 0, shots: 0, saves: 0, goals: 0, extra: 0, kicks: 0 };
function checkAttempts(row, report, reviews, live, closed) {
  const cup = row.cupRun;
  const all = { games: 0, shots: 0, onTarget: 0, saves: 0, goals: 0 };
  const endings = report.matches.flatMap((_, i) => game.savedCupSteps(closed, row, report, i)
    .filter(step => /(?:Full-time|After extra time)$/.test(step.label)));
  const games = cup.copa.games.flatMap(tie => tie.sheets ?? (tie.single ? [tie.single] : []));
  const final = cup.moments?.ties.find(tie => tie.stage === 'F');
  if (final) games.push(final);
  assert.equal(endings.length, games.length);
  const before = JSON.stringify(row);
  for (const [i, sheet] of games.entries()) {
    if (live[i]) {
      const { match, shots } = live[i];
      const club = match.home ? 0 : 1;
      assert.deepEqual(sheet.shots, shots.map(([minute, team, kind]) => [minute, Number(team !== club), kind]));
      counts[match.home ? 'home' : 'away']++;
    }
    const shots = [0, 0], saves = [0, 0], goals = [0, 0];
    for (const [, team, kind] of sheet.shots) {
      shots[team]++;
      if (kind === 'save') saves[1 - team]++;
      if (kind === 'goal') goals[team]++;
    }
    const onTarget = goals.map((goals, side) => goals + saves[1 - side]);
    assert.deepEqual(endings[i].score, goals);
    assert.equal(reviews[i].score, goals.join('-'));
    assert.ok(endings[i].detail.startsWith('Shots ' + shots.join('-') + ' · On target ' + onTarget.join('-') + ' · Saves ' + saves.join('-')));
    all.games++;
    all.shots += shots[0];
    all.goals += goals[0];
    all.onTarget += onTarget[0];
    all.saves += saves[0];
    counts.games++;
    counts.shots += sheet.shots.length;
    counts.saves += saves[0] + saves[1];
    counts.goals += goals[0] + goals[1];
    counts.extra += Number(!!sheet.extra);
    counts.kicks += (sheet.kicks ?? sheet.shootout?.kicks ?? '').length;
  }
  assert.deepEqual(game.recordedCupTotals(row), all);
  assert.equal(JSON.stringify(row), before);
}
function season(year, draw, choices) {
  let day = reload(datedMadrid(year, draw, 2));
  const reviews = [], live = [];
  for (let i = 0; i < 5; i++) {
    day = nextCopa(day);
    const { copa } = view(day);
    if (!copa.due) break;
    const { fixture } = copa.next;
    assert.equal(copa.canPlayLeg, i < 4 ? true : undefined);
    assert.equal(copa.done.length, i);
    assert.deepEqual(copa.done, reviews);
    assert.equal(copa.next.score, undefined);
    assert.ok(act(day, clubs, { kind: 'copa-sim', fixture: 'stale' }) === day);
    const choice = choices[i];
    day = choice ? play(day, choice, i === 4, match => { live[i] = match; }) : turn(day, { kind: 'copa-sim', fixture });
    const review = view(day).copa;
    assert.equal(review.review, true);
    const last = review.done.at(-1);
    assert.equal(last.fixture, fixture);
    assert.equal(last.opponent, copa.next.opponent);
    assert.equal(last.date, copa.next.date);
    assert.equal(last.ground, copa.next.ground);
    assert.equal(review.done.length, i + 1);
    if (i < 2) {
      assert.equal(last.aggregate, undefined);
      assert.ok(!last.decision?.includes('Away goals'));
      const sheet = day.pendingPlayedLeague.copa.opening[i];
      assert.equal(!!sheet.player, !!choice);
      assert.deepEqual(last.mark, game.copaMark(sheet));
      if (choice) assert.equal(last.mark.minutes, sheet.extra ? 120 : 90);
      if (last.outcome === 'Out') assert.equal(review.next, undefined);
      else assert.equal(review.next.round, i === 0 ? 'Quarter-final' : 'Semi-final · Leg 1');
    }
    reviews.push(last);
    day = turn(day, { kind: 'copa-continue', fixture });
    assert.deepEqual(view(day).copa.next, review.next);
    assert.ok(act(day, clubs, { kind: 'copa-continue', fixture }) === day);
  }
  day = nextCopa(day);
  assert.equal(view(day).state, 'finished');
  const { ledger, baseline, copa } = day.pendingPlayedLeague;
  const closed = turn(day, { kind: 'finish' });
  const row = closed.seasons.at(-1);
  const path = game.readCupRun(row);
  assert.ok(path);
  assert.equal(game.copaChampion(path, row.club), closed.phone.world.cups['La Liga']);
  const singles = path.copa.games.filter(g => g.single);
  assert.deepEqual(singles.map(g => g.single), copa.opening);
  assert.deepEqual(path.copa.games.find(g => g.sheets)?.sheets ?? [], copa.sheets);
  assert.equal(singles.length, Math.min(reviews.length, 2));
  assert.ok(!path.moments?.ties.some(t => ['early', 'QF'].includes(t.stage)));
  const marks = [...copa.opening, ...copa.sheets].map(game.copaMark).filter(Boolean);
  if (choices[4] && reviews.length === 5) {
    marks.push(game.readDomesticFinal(row).mark);
    totals.finals++;
  }
  const annual = game.clubWorldCupAnnualStats(row);
  const stats = game.playedLeagueStats(ledger);
  const n = baseline.otherApps;
  assert.equal(annual.apps, stats.apps + n);
  for (const [key, base, credit] of [['goals', 'otherGoals', 'scored'], ['assists', 'otherAssists', 'assists'], ['cleanSheets', 'otherSheets', 'clean']]) {
    assert.equal(annual[key], stats[key] + Math.round(baseline[base] * (n - marks.length) / n)
      + marks.reduce((v, m) => v + Number(m[credit]), 0));
  }
  const reserved = marks.reduce((n, m) => n + m.assists, 0);
  assert.equal(game.clubCampaignAssistLimit(row, 'saved'), annual.assists - stats.assists - reserved);
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  checkAttempts(row, report, reviews, live, closed);
  for (const [i, match] of singles.entries()) {
    const sheet = match.single, tie = path.stages[i], line = report.matches[i], result = reviews[i];
    const mark = game.copaMark(sheet);
    const replay = game.savedCupSteps(closed, row, report, i);
    checkLegReplay(replay.filter(step => !step.shootout), sheet);
    for (const step of replay.filter(step => step.shootout)) assert.equal(step.attempts, undefined);
    assert.equal(line.opponent, result.opponent);
    assert.equal(line.home, result.ground === 'Home');
    assert.equal(line.result, result.outcome);
    assert.equal(replay[0].label, 'Kickoff');
    assert.equal(replay[0].detail.split(' · ')[0], result.ground);
    if (mark) assert.ok(line.note.includes('Rating ' + mark.value.toFixed(1)));
    const end = replay.find(s => s.label === (sheet.extra ? 'After extra time' : 'Full-time'));
    assert.equal(end.score.join('-'), result.score);
    assert.equal(end.statsCaption, sheet.kicks ? '' : result.outcome);
    if (sheet.extra) assert.deepEqual(replay.find(s => s.label === '90 minutes').score, tie.regulation);
    const labels = { goal: 'Goal', save: 'Shot saved', wide: 'Shot wide', block: 'Shot blocked' };
    for (const [minute, team, kind] of sheet.shots) {
      const name = team ? result.opponent : row.club;
      assert.ok(replay.some(s => s.label === minute + '′ · ' + labels[kind] && s.detail.startsWith(name)));
    }
    assert.equal(replay.filter(s => s.detail?.includes('You scored')).length, mark?.scored ?? 0);
    assert.equal(replay.filter(s => s.detail?.includes('Your assist')).length, mark?.assists ?? 0);
    for (const p of sheet.player?.plays ?? []) assert.ok(replay.some(s => s.label === p.minute + '′ · ' + p.label));
    const penalties = replay.filter(s => s.shootout && s.label.startsWith('Kick '));
    assert.equal(penalties.length, sheet.kicks?.length ?? 0);
    if (sheet.kicks) {
      assert.equal(replay.at(-1).detail, result.outcome);
      assert.deepEqual(replay.at(-1).score, [tie.pensFor, tie.pensAgainst]);
      assert.equal(penalties.filter(s => s.detail.includes('You aimed left')).length, Number(!!mark));
    }
    totals.matches++;
    totals.played += Number(!!mark);
    totals.goals += mark?.scored ?? 0;
    totals.assists += mark?.assists ?? 0;
    totals.extra += Number(!!sheet.extra);
    totals.kicks += penalties.length;
    totals.shots += sheet.shots.length;
    for (const change of [s => { s.regulation[0]++; }, s => { s.shots[0][0] = 121; }, s => { s.kicks = '11'; }]) {
      const bad = structuredClone(row);
      change(bad.cupRun.copa.games.filter(g => g.single)[i].single);
      assert.equal(game.readCupRun(bad), null);
    }
  }
  totals.seasons++;
  console.log(year, draw, reviews.map(r => r.opponent + ' ' + r.score + ' ' + (r.decision ?? r.outcome)).join(', '));
  return { path, row, reviews };
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  for (const [year, draw, stage, changed] of [
    [2020, 11423, 0, 'commit'], [2021, 11420, 0, 'support'],
    [2019, 11423, 1, 'fast'], [2025, 11427, 1, 'fast'],
  ]) {
    const base = season(year, draw, []);
    const calls = [];
    calls[stage] = changed;
    const live = season(year, draw, calls);
    assert.notEqual(base.path.stages[stage].won, live.path.stages[stage].won);
    assert.deepEqual(live.reviews.slice(0, stage), base.reviews.slice(0, stage));
    assert.deepEqual(base.row.playedLeague, live.row.playedLeague);
    const round = p => p.copa.games.slice(0, stage ? 12 : 8).filter(m => !m.single);
    assert.deepEqual(round(base.path), round(live.path));
  }
  for (const [year, draw, first, second] of [
    [2020, 11423, 'support', 'fast'], [2020, 11420, 'fast', 'support'], [2020, 11422, 'fast', 'commit'],
    [2021, 11420, 'commit', 'support'], [2022, 11420, 'fast', 'fast'], [2023, 11420, 'fast'],
    [2023, 11427, 'fast', 'fast'], [2024, 11422, 'fast', 'fast'], [2025, 11426, 'fast', 'fast'],
    [2025, 11420, 'fast', 'fast'], [2019, 11423, 'fast', 'fast'],
  ]) {
    const { reviews } = season(year, draw, [first, second, 'fast', 'fast', 'commit']);
    if (year === 2024) assert.deepEqual([reviews[1].opponent, reviews[1].ground], ['Pontevedra', 'Away']);
  }
  assert.ok(totals.goals && totals.assists && totals.kicks && totals.finals);
  assert.ok(counts.home && counts.away && counts.saves && counts.extra && counts.kicks);
  console.log('Cup attempts', JSON.stringify(counts));
  console.log('Copa openings', JSON.stringify({ ...totals, reloads: driver.reloads }));
} finally {
  Date.now = clock;
  Math.random = random;
}
