// Run with clubManagerCareerContinuity.mjs --recovery. Cases are the complete
// set of dismissals at or above the league target in the batch 88 survival run.
// Reproduce each result before comparing a different response to the warning.
import assert from 'node:assert/strict';
import { manage } from './clubManagerHistoricBoard.mjs';
import { strategy } from './clubManagerInterventions.mjs';

// Opening seed, recruitment, halftime changes, club and difficulty.
const cases = [
  ['board-check', false, false, '2020 Nîmes normal'],
  ['board-check', false, true, '2020 Dijon normal'],
  ['board-check', true, false, '2020 Nîmes normal'],
  ['board-check', true, true, '2005 Duisburg normal'],
  ['board-check', true, true, '2015 Las Palmas normal'],
  ['second-opening', false, false, '2015 Las Palmas normal'],
  ['second-opening', true, true, '2010 Cesena normal'],
  ['third-opening', false, true, '2020 Nîmes normal'],
  ['third-opening', true, true, '2010 Cesena normal'],
  ['third-opening', true, true, '2020 Nîmes normal'],
  ['board-check', true, false, '2005 Duisburg hard'],
  ['second-opening', false, false, '2015 Deportivo La Coruña hard'],
  ['second-opening', true, false, '2015 Deportivo La Coruña hard'],
  ['second-opening', true, false, '2020 Dijon hard'],
  ['second-opening', true, true, '2015 Las Palmas hard'],
  ['second-opening', true, true, '2020 Nîmes hard'],
  ['third-opening', false, false, '2020 Dijon hard'],
  ['third-opening', false, true, '2020 Dijon hard'],
  ['third-opening', false, true, '2020 Nîmes hard'],
  ['third-opening', true, false, '2015 Deportivo La Coruña hard'],
  ['third-opening', true, false, '2020 Nîmes hard'],
  ['third-opening', true, true, '2020 Dijon hard'],
  ['third-opening', true, true, '2020 Nîmes hard'],
  ['board-check', true, true, '2015 Deportivo La Coruña legend'],
  ['second-opening', false, false, '2015 Deportivo La Coruña legend'],
  ['second-opening', false, true, '2015 Deportivo La Coruña legend'],
  ['second-opening', false, true, '2020 Nîmes legend'],
  ['second-opening', true, false, '2010 Cesena legend'],
  ['second-opening', true, true, '2015 Deportivo La Coruña legend'],
  ['second-opening', true, true, '2020 Nîmes legend'],
  ['third-opening', true, false, '2020 Nîmes legend'],
];

export function checkRecovery({ game, storage, reopen, checkTable, hash, rules, squadChoices = false }) {
  const { cm } = game;
  const saved = { reloads: 0, peakChars: 0 };
  const rebuild = s => [...s.boardObjectives.filter(o => !game.isBoardAsk(o.id)), ...game.buildBoardAsks(s)];
  // A positive meter at the review only counts as keeping the job if the
  // manager can actually stay, reopen the new year and play the first game.
  const summer = { reloads: 0, peakChars: 0, stays: 0, renewals: 0, expired: 0, retained: 0, retired: 0 };
  function checkStay(end, key, policy, position) {
    const review = end.pendingSummary;
    assert.equal(review?.position, position, key);
    assert.equal(review.club, end.clubName);
    assert.equal(review.season, end.season);
    assert.ok(!cm.legacySeason(end));
    const promiseNet = cm.objectiveStatuses(end).filter(item => item.objective.promised)
      .reduce((n, item) => n + (item.status === 'done' ? 1 : -1), 0);
    const objectives = review.objectives.map((item, index) => ({ id: end.boardObjectives[index].id, hit: item.hit }));
    assert.equal(objectives.length, end.boardObjectives.length);
    const expected = game.boardOpening(end, game.openingConfidence({
      grade: review.verdictGrade, playedExpectation: cm.seasonExpectation(end, cm.eraClubDefFor(end.clubName, end.eraId)),
      finish: position, objectives, promiseNet,
    }));

    const expiring = cm.expiringDeals(end);
    let deal;
    for (const { player, loanClub } of expiring) {
      if (loanClub || player.age >= 30) continue;
      const terms = cm.renewalTerms(player, 3);
      const signed = cm.renewContract(end, player.id, 3);
      if (!signed) continue;
      deal = { id: player.id, name: player.name, terms };
      assert.equal(signed.budget, Math.round((end.budget - terms.fee) * 10) / 10);
      end = reopen(signed, summer);
      const renewed = end.squad.find(p => p.id === player.id);
      assert.equal(renewed.contractYears, 3);
      assert.equal(renewed.wage, terms.wage);
      assert.equal(hash(end.pendingSummary), hash(review));
      assert.ok(!cm.expiringDeals(end).some(d => d.player.id === player.id));
      summer.renewals++;
      break;
    }
    const rollover = cm.startNextSeason(end);
    assert.equal(rollover.season, end.season + 1);
    const start = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...rollover, worldRatingSeason: rollover.season }));
    const fresh = reopen(start, summer);
    assert.equal(fresh.sacked, false);
    assert.equal(fresh.clubName, end.clubName);
    assert.equal(fresh.eraId, end.eraId);
    assert.equal(cm.worldYear(fresh), cm.worldYear(end) + 1);
    assert.equal(game.levelFrom(fresh), game.levelFrom(end));
    assert.equal(fresh.pendingSummary, null);
    assert.equal(fresh.week, 0);
    assert.equal(game.boardMeter(fresh).value, expected);
    // Rollover adds the final W/D/L and goals from the reviewed table.
    // Check the whole archive including this addition against the old save.
    const { wins: w, draws: d, losses: l, gf, ga } = review;
    const finalLine = end.table.find(row => row.club === end.clubName);
    assert.deepEqual({ w, d, l, gf, ga }, { w: finalLine.w, d: finalLine.d, l: finalLine.l, gf: finalLine.gf, ga: finalLine.ga });
    const archive = end.history.map(row => row.season === end.season && row.club === end.clubName
      ? { ...row, leagueRecord: { w, d, l, gf, ga } } : row);
    assert.equal(hash(fresh.history), hash(archive));
    assert.deepEqual(fresh.history.find(row => row.season === end.season).leagueRecord, { w, d, l, gf, ga });
    assert.equal(new Set(fresh.squad.map(p => p.id)).size, fresh.squad.length);
    for (const p of end.squad) {
      if (p.onLoan || !(p.contractYears > 1)) continue;
      const signed = fresh.squad.find(next => next.id === p.id);
      const retired = fresh.retiredLastSummer.some(r => r.name === p.name && r.age === p.age + 1);
      assert.ok(!fresh.freeAgents.some(agent => agent.name === p.name && agent.age === p.age + 1), p.name);
      if (retired) {
        assert.ok(!signed, p.name);
        summer.retired++;
      } else {
        assert.equal(signed?.contractYears, p.contractYears - 1, p.name);
        assert.equal(signed.name, p.name);
        summer.retained++;
      }
    }
    for (const { player } of expiring) {
      const retained = fresh.squad.find(p => p.id === player.id);
      if (player.id === deal?.id) {
        assert.equal(retained?.contractYears, 2);
        assert.equal(retained.name, player.name);
        assert.equal(retained.age, player.age + 1);
      } else {
        assert.ok(!retained, player.name);
        summer.expired++;
      }
    }
    let state = fresh;
    for (let i = 0; i < fresh.calendar.length; i++) {
      const turn = cm.playNextEntry(state, { skipHalftime: true });
      state = turn.state;
      if (!turn.report) continue;
      const resumed = reopen(state, summer);
      assert.equal(resumed.sacked, false);
      assert.equal(resumed.clubName, end.clubName);
      assert.equal(game.boardMeter(resumed).value, turn.report.confidence);
      assert.equal(resumed.week, state.week);
      assert.ok(resumed.week > 0);
      if (deal) assert.equal(resumed.squad.find(p => p.id === deal.id)?.contractYears, 2);
      summer.stays++;
      console.log('Stayed through opening match', JSON.stringify({ key, policy, position, grade: review.verdictGrade,
        expiring: expiring.length, renewed: deal?.name, opening: expected, afterMatch: resumed.boardConfidence }));
      return;
    }
    assert.fail('No opening match for ' + key);
  }

  function run([seed, market, interval, key], react, policy) {
    const [year, ...words] = key.split(' ');
    const level = words.pop();
    const club = words.join(' ');
    let now = Date.UTC(2026, 7, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng([seed, year, club].join('|'));
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const fresh = cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, rules);
    const start = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season }));
    let s = reopen(game.setUpCareer(start, { level, noSack: false }, rebuild), saved);
    assert.equal(game.levelFrom(s), level, key);
    assert.ok(!s.startOptions?.noSack, key);
    const sample = { market, interval, survival: true, answers: 0, promises: 0, changed: 0, light: 0,
      reports: 0, windows: 0, signed: 0, changes: 0, breaks: 0, outsideAtExit: 0, lost: [], safeExits: [] };
    const plan = strategy(game, key, sample);
    let warning, recovered, firstChange, changed = 0, complete = false;
    const path = [];
    let warnings = 0, lastPosition, lastConfidence;
    for (let step = 0; step < 280 && !s.sacked; step++) {
      s = plan.recruit(s);
      // Keep the same team selection and training. Only after the first
      // warning, prefer a non-promise with the strongest board response.
      s = manage(cm, s, sample, (choices, preferred) => {
        if (!react || !warning) return preferred;
        const safe = choices.filter(o => !o.promise);
        if (!safe.length) return preferred;
        const best = safe.reduce((a, b) => b.board > a.board ? b : a);
        if (best !== preferred) {
          firstChange ??= s.week;
          changed++;
        }
        return best;
      });
      // Keep the original press and recruitment policy in both branches.
      // Choose the XI only after the original plan has set its workload.
      if (warning && policy === 'lineup') {
        const { squad } = cm.withUpcomingMatchAvailability(s);
        const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[s.formationIndex], false);
        if (xiIds.some((id, i) => id !== s.xiIds[i])) {
          firstChange ??= s.week;
          changed++;
          s = { ...s, xiIds };
        }
      }
      if (warning && policy === 'training' && s.training.intensity !== 'light') {
        firstChange ??= s.week;
        changed++;
        const xi = s.xiIds;
        s = cm.setTrainingPlan(s, { ...s.training, intensity: 'light' });
        assert.equal(s.training.intensity, 'light');
        assert.deepEqual(s.xiIds, xi);
      }
      const before = s;
      const turn = plan.play(s);
      s = turn.state;
      if (turn.kind === 'seasonOver') {
        const end = cm.finishSeason(s);
        checkTable(end);
        s = end.state;
        complete = true;
        break;
      }
      if (!turn.report) continue;
      const { confidence, events } = turn.report;
      assert.equal(game.boardMeter(s).value, confidence, key);
      assert.equal(confidence === 0, s.sacked, key);
      const low = events.some(e => e.includes('running out of patience'));
      assert.equal(low, confidence > 0 && confidence < 22, key);
      if (low || s.sacked) plan.review(s, turn.report, before);
      path.push([s.week, confidence]);
      lastConfidence = confidence;
      lastPosition = cm.sortedLeagueTable(s).findIndex(r => r.club === club) + 1;
      assert.ok(lastPosition > 0);
      if (low) warnings++;
      if (low && !warning) {
        s = reopen(s, saved);
        warning = { week: s.week, signature: hash(s), confidence };
      }
      if (warning && confidence >= 22) recovered ??= s.week;
    }
    assert.ok(warning && (complete || s.sacked), key);
    assert.ok(firstChange === undefined || firstChange >= warning.week, key);
    const end = reopen(s, saved);
    assert.equal(end.sacked, s.sacked, key);
    assert.equal(end.boardConfidence, s.boardConfidence, key);
    if (policy && !end.sacked) checkStay(end, key, policy, lastPosition);
    return { warning, changed, firstChange, recovered, fired: s.sacked, end: s.week, warnings, lastPosition, lastConfidence,
      safeExit: sample.safeExits[0], path: hash(path), last: hash(s) };
  }

  const baseline = [];
  const alternatives = squadChoices ? ['lineup', 'training'] : [];
  const variants = Object.fromEntries(alternatives.map(name => [name, { changed: 0, recovered: 0, keptJob: 0,
    dismissedLater: 0, dismissedEarlier: 0, sameWeek: 0, warnings: 0, behind: 0 }]));
  const summary = ({ changed, firstChange, recovered, fired, end, warnings, lastPosition, lastConfidence }) =>
    ({ changed, firstChange, recovered, fired, end, warnings, lastPosition, lastConfidence });
  const totals = { changed: 0, recoveredBefore: 0, recoveredAfter: 0, dismissedLater: 0,
    dismissedEarlier: 0, sameWeek: 0, keptJob: 0 };
  for (const row of cases) {
    const [seed, market, interval, key] = row;
    const before = run(row, false);
    assert.ok(before.fired && before.safeExit, key);
    baseline.push([seed, market, interval, before.safeExit]);
    for (const policy of alternatives) {
      const trial = run(row, false, policy);
      assert.deepEqual(trial.warning, before.warning, key);
      const result = variants[policy];
      if (!trial.changed) assert.deepEqual(trial, before, key);
      else result.changed++;
      if (trial.recovered) result.recovered++;
      if (!trial.fired) result.keptJob++;
      else if (trial.end > before.end) result.dismissedLater++;
      else if (trial.end < before.end) result.dismissedEarlier++;
      else result.sameWeek++;
      if (trial.lastPosition > before.safeExit.target) result.behind++;
      result.warnings += trial.warnings;
      console.log('Squad response', JSON.stringify({ seed, market, interval, key, policy, target: before.safeExit.target,
        week: before.warning.week, before: summary(before), after: summary(trial) }));
    }
    const after = run(row, true);
    assert.deepEqual(after.warning, before.warning, key);
    if (!after.changed) assert.deepEqual(after, before, key);
    else totals.changed++;
    if (before.recovered) totals.recoveredBefore++;
    if (after.recovered) totals.recoveredAfter++;
    if (!after.fired) totals.keptJob++;
    else if (after.end > before.end) totals.dismissedLater++;
    else if (after.end < before.end) totals.dismissedEarlier++;
    else totals.sameWeek++;
    console.log('Recovery', JSON.stringify({ seed, market, interval, key, week: before.warning.week,
      before: before.end, after: after.end, fired: after.fired, firstChange: after.firstChange,
      answers: after.changed, recovered: after.recovered }));
  }
  assert.equal(cases.length, 31);
  // Digest of the ordered [seed, market, interval, safeExit] rows emitted
  // by --survival, including the position, missed goals and exact trust loss.
  assert.equal(hash(baseline), '8a6f7f693a1d5b281e6ddf670a0b99b4f3062cb821b853a97788c697f2881323');
  assert.equal(totals.dismissedEarlier + totals.dismissedLater + totals.sameWeek + totals.keptJob, cases.length);
  for (const [policy, result] of Object.entries(variants)) {
    assert.equal(result.dismissedLater + result.dismissedEarlier + result.sameWeek + result.keptJob, cases.length);
    assert.ok(result.changed > 0, policy);
    console.log('Squad totals', policy, JSON.stringify(result));
  }
  if (squadChoices) {
    assert.equal(summer.stays, variants.lineup.keptJob + variants.training.keptJob);
    assert.ok(summer.stays && summer.renewals && summer.expired);
    console.log('Survivors into next season', JSON.stringify(summer));
  }
  console.log('Recovery totals', JSON.stringify({ ...totals, ...saved }));
}
