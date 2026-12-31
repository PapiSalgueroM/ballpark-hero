// Run with clubManagerCareerContinuity.mjs --rehire-seasons.
// Keep the earlier appointment's first report and random checkpoint intact.
import assert from 'node:assert/strict';
import { checkRehire, compareBoards, manage } from './clubManagerHistoricBoard.mjs';
import { improveXI } from './clubManagerEnglishCareers.mjs';

function playSeason(inputs, opening, reload, policy, saves) {
  const { cm } = inputs.game;
  const { game, hash, reopen, checkTable } = inputs;
  const recruits = [], windows = [], timeline = [];
  const coaching = { answers: 0, promises: 0, changed: 0, light: 0 };
  let matches = 1, cups = 0, appearances = 0, status;
  // Keep separate signatures to identify the first differing fixture and field.
  const stamp = s => ({
    week: s.week, window: s.transferWindow, budget: s.budget, club: s.clubName,
    board: hash([s.boardConfidence, s.boardObjectives, cm.objectiveStatuses(s), s.sacked]),
    table: hash([s.table, s.pairResults]), cups: hash([s.cupRound, s.cupExit, s.cupBracket]),
    jobs: hash([s.careerStats, s.history, s.jobHunt]),
    squad: hash(s.squad.map(p => [p.id, p.name, p.position, p.rating, p.age, p.contractYears,
      p.injuryWeeks, p.suspendedMatches, p.fitness, p.comp])),
  });
  const save = s => {
    const before = stamp(s);
    const after = reload ? reopen(s, saves) : s;
    assert.deepEqual(stamp(after), before, s.clubName + ' at week ' + s.week);
    timeline.push(before);
    return after;
  };
  let s = opening;
  for (let step = 0; step < 150 && !s.sacked; step++) {
    if (s.transferWindow && !windows.includes(s.transferWindow)) {
      windows.push(s.transferWindow);
      s = save(s);
      if (policy === 'recruit') {
        assert.equal(s.exactTransferCosts, 1);
        s = improveXI(game, s, 'flex', recruits, 2);
        s = save(s);
      }
    }
    if (policy !== 'passive') s = manage(cm, s, coaching);
    const before = s;
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    s = turn.state;
    if (turn.kind === 'seasonOver') {
      const review = cm.finishSeason(save(s));
      checkTable(review);
      s = review.state;
      status = 'review';
      break;
    }
    if (turn.report) {
      matches++;
      const report = turn.report;
      assert.equal(report.confidence, game.boardMeter(s).value);
      timeline.push([s.week, hash(report)]);
      if (report.competition === 'cup') {
        cups++;
        const eligible = cm.withUpcomingMatchAvailability(before).squad;
        const used = s.squad.filter(p => (p.comp?.cup?.apps ?? 0) >
          (before.squad.find(b => b.id === p.id)?.comp?.cup?.apps ?? 0));
        assert.ok(used.length >= 11, s.clubName + ' cup team');
        for (const p of used) {
          const pre = eligible.find(q => q.id === p.id);
          assert.ok(pre && cm.isAvailable(pre), s.clubName + ' ineligible ' + p.name);
          assert.ok(!before.loanedOut?.some(loan => loan.player.id === p.id));
          // onLoan means borrowed, so check his actual parent and the last
          // date of the registered loan. Zambrano stayed a second season.
          if (pre.onLoan) {
            assert.ok(pre.loanFrom && pre.loanFrom !== before.clubName);
            assert.equal(game.worldRosterOwner(before, pre.worldRosterKey), pre.loanFrom);
            const match = s.resultLog.at(-1);
            assert.equal(match.competition, 'cup');
            const date = game.isoDate(game.entryDatesOf(before)[match.week]);
            assert.ok(pre.openingLoan?.endDate && date <= pre.openingLoan.endDate);
            if (pre.name === 'Carlos Zambrano') {
              assert.equal(before.clubName, 'St. Pauli');
              assert.equal(pre.loanFrom, 'Schalke 04');
              assert.equal(pre.openingLoan.endDate, '2012-06-30');
            }
          }
          appearances++;
        }
      }
    }
    if (step % 8 === 4 || turn.report?.competition === 'cup') s = save(s);
  }
  if (s.sacked) status = 'dismissed';
  assert.ok(status, opening.clubName);
  const last = save(s);
  const own = last.table.find(row => row.club === s.clubName);
  assert.equal(s.season, opening.season);
  assert.equal(s.clubName, opening.clubName);
  assert.equal(game.levelFrom(s), game.levelFrom(opening));
  const result = { status, matches, cups, appearances, windows, recruits, rank: cm.leaguePosition(s),
    points: own.pts, confidence: s.boardConfidence, budget: s.budget, timeline, draw: Math.random() };
  if (status === 'review') result.next = checkNextOpening(inputs, last, reload);
  return result;
}

// Preserve the original last draw and all prior summaries. Only then
// compare the next season, including two different competition paths.
function checkNextOpening({ game, hash, reopen }, state, reload) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0 };
  const summary = state.pendingSummary;
  assert.equal(summary.season, state.season);
  const grade = summary.verdictGrade;
  if (state.clubName === 'Brescia' && summary.position === 19) {
    assert.equal(cm.italianSurvivalTarget(state), 17);
    assert.equal(summary.objectives[0].hit, false);
    assert.equal(grade, 'C');
    assert.ok(summary.verdict.includes('#19') && summary.verdict.includes('17'));
  }
  const save = s => reload ? reopen(s, log) : s;
  const fresh = cm.startNextSeason(state);
  let s = save(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season })));
  assert.equal(s.season, state.season + 1);
  assert.equal(s.clubName, state.clubName);
  assert.equal(s.worldSeed, state.worldSeed);
  assert.ok(s.boardObjectives.length && s.table.every(t => !t.w && !t.d && !t.l && !t.cupReply));
  const league = cm.careerLeagueOf(s).id;
  if (summary.fate === 'up' || summary.fate === 'down') assert.notEqual(league, cm.careerLeagueOf(state).id);
  const returns = [];
  for (const p of state.squad.filter(p => p.onLoan && p.openingLoan)) {
    if (p.openingLoan.endDate >= game.isoDate(game.entryDatesOf(s)[0])) continue;
    assert.ok(!s.squad.some(q => q.worldRosterKey === p.worldRosterKey));
    assert.equal(game.worldRosterOwner(s, p.worldRosterKey), p.loanFrom);
    returns.push([p.name, p.loanFrom]);
  }
  const opening = hash([s.history, s.squad.map(p => [p.name, p.id, p.rating, p.contractYears]),
    s.cupBracket, s.calendar, s.table, s.boardObjectives, s.boardConfidence, s.budget, summary.offers]);
  const games = {}, path = [];
  for (let step = 0; step < s.calendar.length && !s.sacked && !(games.cup && games.league); step++) {
    const before = s;
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    assert.notEqual(turn.kind, 'seasonOver');
    s = save(turn.state);
    path.push(hash([turn.report, s.table, s.boardConfidence, s.budget, s.cupBracket]));
    const type = turn.report?.competition;
    if ((type !== 'cup' && type !== 'league') || games[type]) continue;
    const match = s.resultLog.at(-1);
    const date = game.isoDate(game.entryDatesOf(before)[match.week]);
    const eligible = cm.withUpcomingMatchAvailability(before).squad;
    const used = s.squad.filter(p => (p.comp?.[type]?.apps ?? 0) >
      (before.squad.find(q => q.id === p.id)?.comp?.[type]?.apps ?? 0));
    assert.ok(used.length >= 11);
    for (const p of used) {
      const pre = eligible.find(q => q.id === p.id);
      assert.ok(pre && cm.isAvailable(pre), p.name);
      assert.ok(!before.loanedOut?.some(l => l.player.id === p.id));
      if (pre.onLoan) assert.equal(game.worldRosterOwner(before, pre.worldRosterKey), pre.loanFrom);
      if (pre.openingLoan) assert.ok(date <= pre.openingLoan.endDate);
    }
    games[type] = [match.opp, match.score, date, used.length];
  }
  assert.ok(games.league && games.cup, state.clubName);
  const result = { club: s.clubName, grade, league, returns, games, opening, path: hash(path), draw: Math.random() };
  if (reload) console.log('Third season', JSON.stringify({ ...result, reloads: log.reloads }));
  return result;
}

export function checkRehireSeasons(inputs, prior) {
  const saves = { reloads: 0, peakChars: 0 };
  const follow = (key, fired, policy) => {
    const { target, season } = checkRehire(inputs, key, fired,
      (start, reload) => playSeason(inputs, start, reload, policy, saves));
    const { timeline, next, ...outcome } = season;
    assert.equal(!!next, season.status === 'review');
    console.log('Next season', JSON.stringify({ key, target, policy, ...outcome, digest: inputs.hash(timeline) }));
    return season;
  };
  const reims = [...prior].filter(([key]) => key.startsWith('2020 Reims '));
  assert.equal(reims.length, 3);
  for (const [key, state] of reims) {
    for (const policy of ['passive', 'coach']) follow(key, state, policy);
  }
  const current = new Map();
  assert.equal(inputs.game.CAREER_RULES.exactTransferCosts, 1);
  compareBoards({ ...inputs, rules: inputs.game.CAREER_RULES,
    onDismissal: (key, state) => current.set(key, state) }, null, ['normal', 'hard', 'legend']);
  const jobs = [...current].map(([key, state]) => follow(key, state, 'recruit'));
  assert.ok(jobs.some(job => job.status === 'review') && jobs.some(job => job.status === 'dismissed'));
  assert.ok(jobs.some(job => job.recruits.some(r => r.window === 'january')));
  console.log('Second appointments', current.size, JSON.stringify(saves));
}
