// Open August qualifying, commit a plan before the next group game and
// compare that same season under each choice, including no intervention.
import assert from 'node:assert/strict';
import { choose } from './soccerCareerEurope2022.mjs';

export async function verifyGroupPlans(game, { sign, seed, begin, reload }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const labels = { attack: 'Push up', balance: 'Stay balanced', contain: 'Track back' };
  let decisions = 0, rejected = 0, replays = 0;
  const samples = [];
  function opening(year, number, legacy = false) {
    const club = year === 2005 ? 'Werder Bremen' : 'Hamburg';
    return begin({ ...graduate, currentClub: club, germanLeagueThrough: 2021, germanPokalThrough: 2021,
      germanEurope2020: 1, germanEuropeThrough: 2019, germanCupCalendarThrough: 2017, germanKyivDraw: 1,
      germanMadridDraw: 1, germanQualifyingDrawFrom: 2015, earlyGermanEurope: 1,
      ...(!legacy && { germanCoefficientDrawFrom: year }), germanCupCalendar: 1, playerName: 'Pro ' + number,
      seasons: graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) });
  }
  function play(initial, mode) {
    const seen = [];
    let first, after, state = initial;
    const act = action => E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
    const reject = action => {
      assert.equal(act(action) === state, true);
      rejected++;
    };
    for (let step = 0; step < 130; step++) {
      const view = E.readPendingPlayedLeague(state);
      assert.ok(view);
      const { qualifier: q, nextGroupPlan: offer, europeanProgress: progress } = view;
      const cup = E.pokalMatchView(state);
      if (q || cup || view.pending || mode === 'legacy') assert.equal(offer, undefined);
      if (cup && view.year === 2006 && view.roundsPlayed === 3) {
        assert.equal(cup.opponent, 'Stuttgarter Kickers');
        assert.equal(progress.group.through, 0);
        assert.equal(progress.games[0].score, undefined);
      }
      if (progress) {
        for (const [i, match] of progress.games.slice(0, 6).entries()) {
          assert.equal(match.round, 'Group game ' + (i + 1));
          if (i >= progress.group.through) assert.equal(match.score, undefined);
          else if (seen[i]) assert.deepEqual(match, seen[i]);
          else seen.push(match);
        }
        if (seen.length === 1 && !after && !cup && !view.pending) after = state;
      }
      if (offer && !offer.call && labels[mode] && (offer.game === 1 || mode === 'attack')) {
        assert.equal(offer.game, progress.group.through + 1);
        const call = offer.game === 1 ? mode : offer.game % 2 === 0 ? 'contain' : 'attack';
        const action = { kind: 'group-plan', fixture: offer.fixture, call };
        reject({ ...action, fixture: offer.fixture + '-later' });
        reject({ ...action, call: 'fake' });
        if (!first) first = state;
        const prev = state;
        state = reload(act(action));
        const updated = E.readPendingPlayedLeague(state);
        assert.equal(updated.nextGroupPlan.call, call);
        assert.equal(updated.roundsPlayed, view.roundsPlayed);
        assert.deepEqual(updated.table, view.table);
        assert.deepEqual(updated.europeanProgress.group, progress.group);
        assert.deepEqual(state.pendingPlayedLeague.qualifier, prev.pendingPlayedLeague.qualifier);
        assert.equal(updated.europeanProgress.games[offer.game - 1].score, undefined);
        reject(action);
        reject({ ...action, call: 'balance' });
        const edited = structuredClone(state);
        edited.pendingPlayedLeague.ledger.groupPlans.at(-1).call = call === 'balance' ? 'attack' : 'balance';
        assert.equal(E.readPendingPlayedLeague(edited), null);
        decisions++;
        continue;
      }
      const action = q?.due ? q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
        : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? 'attack' : 'contain' }
        : choose(seed, view, cup, 'round');
      const next = act(action);
      assert.ok(next !== state);
      state = reload(next);
      if (action.kind === 'finish') break;
    }
    const row = state.seasons.at(-1);
    const ledger = E.readCareerPlayedLeague(row);
    assert.ok(ledger && ledger.rounds.length === 34);
    const run = row.clubCupRun;
    assert.deepEqual(run.qualifying.calls, ['attack', 'contain']);
    const cup = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club');
    if (!labels[mode]) {
      assert.equal(ledger.groupPlans, undefined);
      assert.equal(ledger.groupPlanSeal, undefined);
      if (mode === 'legacy') assert.equal(cup?.europeanDraw, undefined);
      return { row, run, ledger, cup };
    }
    assert.equal(ledger.groupPlans.length, mode === 'attack' ? 6 : 1);
    assert.equal(seen.length, 6);
    let points = 0;
    for (const [i, match] of seen.entries()) {
      const record = cup.matches[i];
      const saved = run.firstStage.stages[0].games[i];
      assert.equal(record.opponent, match.opponent);
      assert.equal(record.home, match.home);
      assert.equal(record.goalsFor + '-' + record.goalsAgainst, match.score);
      assert.ok(row.pokalPlayer);
      const played = row.pokalPlayer.europe.includes(i);
      if (!played) assert.equal(saved.playerGoals, 0);
      assert.equal(record.playerGoals, played ? saved.playerGoals : undefined);
      assert.ok(saved.playerGoals <= record.goalsFor);
      points += record.goalsFor > record.goalsAgainst ? 3 : Number(record.goalsFor === record.goalsAgainst);
      const steps = game.savedCupSteps(state, row, cup, i);
      const plan = ledger.groupPlans.find(p => p.game === i + 1);
      if (!plan) { assert.deepEqual(steps, []); continue; }
      assert.ok(record.note.includes('Your plan · ' + labels[plan.call]));
      assert.equal(steps.length, 2);
      assert.ok(steps[0].detail.startsWith(labels[plan.call]));
      assert.equal(steps[1].score.join('-'), match.score);
      assert.ok(steps[1].detail.startsWith(played ? 'You scored ' + saved.playerGoals : 'You didn’t play'));
      assert.ok(steps[1].detail.includes(points + ' group point'));
      const altered = structuredClone(cup);
      altered.matches[i].goalsAgainst++;
      assert.deepEqual(game.savedCupSteps(state, row, altered, i), []);
      replays++;
    }
    assert.equal(run.firstStage.stages[0].myRow.pts, points);
    const edited = structuredClone(row);
    edited.playedLeague.groupPlans[0].game = 7;
    assert.equal(E.readCareerPlayedLeague(edited), null);
    return { first, after, row, run, cup, ledger, state };
  }
  for (const [year, number, scores] of [[2005, 3, ['3-0', '3-1', '3-0']], [2006, 1, ['1-2', '1-3', '1-1']]]) {
    const initial = opening(year, number);
    const original = play(initial, 'default');
    play(opening(year, number, true), 'legacy');
    for (const [n, mode] of ['balance', 'attack', 'contain'].entries()) {
      const result = play(initial, mode);
      assert.deepEqual(result.ledger.rounds, original.ledger.rounds);
      const games = result.run.firstStage.stages[0].games;
      assert.equal(games[0].goalsFor + '-' + games[0].goalsAgainst, scores[n]);
      if (mode === 'balance') assert.deepEqual(result.run, original.run);
      if (mode === 'contain') assert.deepEqual(games.slice(1), original.run.firstStage.stages[0].games.slice(1));
      assert.deepEqual(result.cup.europeanDraw[0].groupHistory.slice(1), original.cup.europeanDraw[0].groupHistory.slice(1));
      if (mode === (year === 2005 ? 'attack' : 'contain')) samples.push({ year, ...result, mode, label: labels[mode] });
    }
  }
  console.log('Group decisions', { decisions, rejected, replays });
  if (browser) {
    const { verifyGroupPlanScreens } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGroupPlanScreens(game, samples);
  }
}

// Enter via the previous season's table. The same club and qualifying
// place isolate the change in format from 2023-24 to 2024-25.
export function verifyPlanEditions(game, { sign, seed, begin, reload }) {
  const { E } = game;
  const club = 'Bayern Munich';
  const graduate = sign(club, 2000, 13);
  const counts = { groups: 0, phase: 0, planned: 0, played: 0, absent: 0 };
  for (let year = 2005; year <= 2025; year++) {
    const prior = { ...graduate.seasons.at(-1), year: year - 1, type: 'playing', club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    let state = begin({ ...graduate, age: 23, currentClubTier: 1, overall: 92, seasons: [prior],
      germanCalendar2025: 1, germanCalendar2024: 1, germanCalendar2022: 1,
      germanGroups2023: 1, germanGroupDrawFrom: 2021, germanLeagueThrough: 2021,
      germanPokalThrough: 2021, germanEurope2020: 1, germanAwayGoalsFrom: 2020, germanEuropeThrough: 2019,
      germanCupCalendar: 1, germanCupCalendarThrough: 2017, earlyGermanEurope: 1,
      germanLisbonDraw: 1, germanMadridDraw: 1, germanKyivDraw: 1, germanQualifyingDrawFrom: 2015,
      germanCoefficientDrawFrom: 2005 });
    const classic = year < 2024;
    const plans = [];
    for (let i = 0; i < 120; i++) {
      const view = E.readPendingPlayedLeague(state);
      assert.equal(view.year, year);
      const offer = view.nextGroupPlan;
      const act = action => E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      if (!classic) assert.equal(offer, undefined);
      if (offer && !offer.call) {
        const plan = { kind: 'group-plan', fixture: offer.fixture, call: ['attack', 'balance', 'contain'][plans.length % 3] };
        assert.equal(offer.game, plans.length + 1);
        if (plans.length) assert.equal(act(plans.at(-1)) === state, true);
        plans.push(plan);
        state = reload(act(plan));
        counts.planned++;
        continue;
      }
      const action = choose(seed, view, E.pokalMatchView(state), 'round');
      const next = act(action);
      assert.ok(next !== state);
      state = reload(next);
      if (action.kind === 'finish') break;
    }
    const row = state.seasons.at(-1);
    assert.equal(row.year, year);
    const ledger = E.readCareerPlayedLeague(row);
    assert.ok(ledger);
    assert.equal(row.clubCupRun.firstStage.kind, classic ? 'groups' : 'leaguePhase');
    const report = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club');
    if (!classic) {
      assert.equal(ledger.groupPlans, undefined);
      assert.equal(row.clubCupRun.firstStage.stages[0].games.length, 8);
      counts.phase++;
      continue;
    }
    assert.equal(plans.length, 6, String(year));
    assert.deepEqual(ledger.groupPlans, plans.map((p, index) => ({ game: index + 1, call: p.call })));
    for (const [index, match] of report.matches.slice(0, 6).entries()) {
      const steps = game.savedCupSteps(state, row, report, index);
      assert.equal(steps.length, 2, year + ' game ' + (index + 1));
      assert.deepEqual(steps.at(-1).score, [match.goalsFor, match.goalsAgainst]);
      const featured = row.pokalPlayer.europe.includes(index);
      assert.equal(steps.at(-1).detail.startsWith('You didn’t play'), !featured);
      if (featured) counts.played++; else counts.absent++;
    }
    counts.groups++;
  }
  assert.equal(counts.groups, 19);
  assert.equal(counts.phase, 2);
  assert.equal(counts.planned, 114);
  assert.equal(counts.absent + counts.played, counts.planned);
  console.log('Group plans across 21 editions', counts);
}

// Rotate the chosen date across six games at three strength levels. Compare
// the same draw each time. No group or club in this sample is a real result.
export function verifyGroupPlanBalance({ planGroupScore, firstStageShape, playFirstStage, keyedRng }) {
  for (const strength of [-0.75, 0, 0.75]) {
    const results = Object.fromEntries(['balance', 'attack', 'contain'].map(call => [call,
      { goals: 0, against: 0, points: 0, progress: 0, gained: 0, lost: 0 }]));
    for (let i = 0; i < 1900; i++) {
      const year = 2005 + i % 19, day = i % 6 + 1, key = 'plan-comparison-v1|' + strength + '|' + i;
      const play = call => playFirstStage(firstStageShape(year, true), 'Club', strength, ['A', 'B', 'C'],
        keyedRng(key), n => Math.ceil(n / 2), undefined, true, call && planGroupScore(key, [{ game: day, call }]));
      const base = play();
      for (const [call, row] of Object.entries(results)) {
        const test = play(call);
        if (call === 'balance') assert.deepEqual(test, base);
        const games = test.stages[0].games;
        for (const [index, match] of games.entries()) {
          if (index !== day - 1) assert.deepEqual(match, base.stages[0].games[index]);
        }
        const { goalsFor, goalsAgainst } = games[day - 1];
        row.goals += goalsFor;
        row.against += goalsAgainst;
        row.points += goalsFor > goalsAgainst ? 3 : Number(goalsFor === goalsAgainst);
        row.progress += Number(test.through);
        if (base.through !== test.through) row[test.through ? 'gained' : 'lost']++;
      }
    }
    const { attack, balance, contain } = results;
    for (const key of ['goals', 'against']) assert.ok(attack[key] > balance[key] && balance[key] > contain[key]);
    for (const row of [attack, contain]) assert.ok(row.gained && row.lost);
    console.log('Group plan balance', strength, JSON.stringify(results));
  }
}
