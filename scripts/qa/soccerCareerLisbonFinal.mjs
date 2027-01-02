import assert from 'node:assert/strict';
import { closingDay } from './soccerCareerGroupFinals.mjs';

// The 2019-20 Bundesliga finished before the July cup final and the
// August European restart. A league round alone cannot reveal these ties.
export async function verifyLisbon(game, helpers, browser) {
  const { sign, seed, reload } = helpers;
  const { E } = game;
  const graduate = sign('Bayern Munich', 2000, 13);
  const labels = ['7-8 Aug 2020', '12-15 Aug 2020', '18-19 Aug 2020', '23 Aug 2020'];
  const rounds = ['R16', 'QF', 'SF', 'Final'];
  const samples = [];
  const advance = (s, action) => E.advanceCareerPlayedLeague(s, E.FALLBACK_CLUBS, action);
  const reject = (s, action) => assert.ok(advance(s, action) === s, action.kind);
  const review = s => E.readPendingPlayedLeague(s);
  const sim = s => { seed(15); return reload(advance(s, { kind: 'finish' })).seasons.at(-1); };
  for (const [n, expected, score, opponent] of [[7, 1], [0, 3], [2, 3, '2-1', 'Liverpool'], [3, 3, '0-1', 'Dortmund']]) {
    const restart = closingDay(game, graduate, 2019, n, helpers);
    const legacy = reload({ ...restart, germanLiveFinal: undefined });
    assert.equal(review(legacy).augustRestart, undefined);
    let state = restart;
    const skipped = sim(legacy);
    assert.deepEqual(sim(state), skipped);
    for (let i = 0; i < expected; i++) {
      const { europeanProgress: p, europeanFinal, augustRestart: offer } = review(state);
      assert.equal(europeanFinal, undefined);
      assert.equal(offer.stage, i + 1);
      assert.equal(p.games.at(-1).date, labels[i]);
      assert.equal(p.games.at(-1).score, undefined);
      assert.equal(p.bracket.at(-1).round, rounds[i]);
      assert.equal(p.bracket.at(-1).neutral === true, i > 0);
      for (const tie of p.bracket.at(-1).ties) {
        if (i || tie.dates.at(-1) === labels[i]) assert.equal(tie.scores.length, i ? 0 : 1);
      }
      const action = { kind: 'august-restart', fixture: offer.fixture };
      reject(legacy, action);
      reject(state, { ...action, fixture: action.fixture + '-stale' });
      const before = state;
      state = reload(advance(state, action));
      reject(state, action);
      assert.deepEqual(state.pendingPlayedLeague.ledger, before.pendingPlayedLeague.ledger);
      assert.deepEqual(state.seasons, restart.seasons);
      const edit = structuredClone(state);
      edit.pendingPlayedLeague.augustRound++;
      assert.equal(review(edit), null);
      const after = review(state).europeanProgress;
      const played = after.games[p.games.length - 1];
      assert.ok(played.score);
      assert.deepEqual(after.games.slice(0, p.games.length - 1), p.games.slice(0, -1));
      assert.ok(!i || !played.decision.includes('Agg'));
      assert.deepEqual(sim(state), skipped);
    }
    const { europeanFinal: offer, augustRestart, europeanProgress: p } = review(state);
    assert.equal(augustRestart, undefined);
    assert.equal(p.out, !score);
    if (!score) {
      assert.equal(offer, undefined);
      assert.ok(p.games.at(-1).score);
      continue;
    }
    assert.equal(offer.venue, 'Estádio da Luz, Lisbon');
    assert.equal(offer.date, labels[3]);
    assert.equal(offer.game.opponent, opponent);
    assert.equal(p.games.at(-1).score, undefined);
    assert.deepEqual(p.bracket.at(-1).ties[0].scores, []);
    const fixture = offer.game.fixture;
    const action = (kind, extra = {}) => ({ kind: 'european-final', action: { kind, fixture, ...extra } });
    reject(restart, action('cup-start'));
    const stops = [], calls = ['commit', 'commit'];
    let current = reload(advance(state, action('cup-start')));
    for (const choice of calls) {
      const match = game.simulateNeutralFinal(review(current).europeanFinal.game, 'ucl').view.match;
      current = reload(advance(current, action('cup-call', { choice, id: match.stop.id })));
      stops.push(current.pendingPlayedLeague.europeanLive);
      reject(current, { kind: 'finish' });
    }
    seed(15);
    const settled = reload(advance(current, action('cup-confirm')));
    const row = settled.seasons.at(-1);
    assert.deepEqual(row, settled.pendingSummary);
    assert.deepEqual(row.cupRun, skipped.cupRun);
    assert.deepEqual(row.playedLeague, skipped.playedLeague);
    assert.deepEqual(row.clubCupRun.matches.slice(0, -1), skipped.clubCupRun.matches.slice(0, -1));
    const record = game.readEuropeanFinal(row);
    assert.equal(record.row.goalsFor + '-' + record.row.goalsAgainst, score);
    assert.equal(row.championsLeague, n === 2);
    const cup = game.savedSeasonCompetitions(settled, row).find(c => c.id === 'club');
    const index = cup.matches.length - 1;
    assert.equal(cup.matches[index].germanDateLabel, labels[3]);
    helpers.checkFinalStats(row, record);
    const steps = game.savedCupSteps(settled, row, cup, index);
    assert.equal(steps.at(-1).score.join('-'), score);
    const edited = structuredClone(row);
    delete edited.playedEuropeanFinal.restart;
    assert.equal(E.readCareerPlayedLeague(edited), null);
    assert.equal(game.recordedEuropeanFinalTotals(edited), null);
    assert.deepEqual(game.savedCupSteps(settled, edited, cup, index), []);
    if (n === 2) samples.push({ n, state, restart, stops, calls, offer, score, won: true, steps, index, row });
    console.log('Lisbon', opponent, score, steps.length);
  }
  if (browser) {
    const { verifyFinalScreens } = await import('./soccerCareerEuropeanFinalScreens.mjs');
    await verifyFinalScreens(game, samples);
  }
}

// Four second legs had already been played before the season paused.
// Advancing the other four must never award a second result or player credit.
export function verifyMarchReturns(game, helpers) {
  const { sign, reload, seed } = helpers;
  const { E } = game;
  const graduate = sign('Bayern Munich', 2000, 13);
  const advance = (s, action) => E.advanceCareerPlayedLeague(s, E.FALLBACK_CLUBS, action);
  const read = s => E.readPendingPlayedLeague(s);
  const finish = s => { seed(15); return reload(advance(s, { kind: 'finish' })).seasons.at(-1); };
  for (const [club, n, march, finalist] of [
    ['Dortmund', 0, '0-2'], ['Dortmund', 27, '2-3', 'Lille'],
    ['Leipzig', 16, '1-0', 'Lille'], ['Leverkusen', 18, '1-1', 'Atlético Madrid'],
  ]) {
    const seen = new Set();
    function inspect(v) {
      if (v.roundsPlayed !== 24 && v.roundsPlayed !== 25) return;
      const current = v.europeanProgress.games.at(-1);
      assert.equal(current.date, '10-11 Mar 2020');
      assert.equal(current.score, v.roundsPlayed === 24 ? undefined : march);
      assert.equal(v.augustRestart, undefined);
      seen.add(v.roundsPlayed);
    }
    const june = closingDay(game, { ...graduate, currentClub: club }, 2019, n, helpers, inspect);
    assert.deepEqual([...seen], [24, 25]);
    const v = read(june);
    const played = v.europeanProgress.games;
    assert.equal(played.at(-1).date, '10-11 Mar 2020');
    assert.equal(played.at(-1).score, march);
    const ties = v.europeanProgress.bracket[0].ties;
    assert.deepEqual(ties.map(t => t.scores.length), [2, 2, 2, 2, 1, 1, 1, 1]);
    assert.equal(v.europeanProgress.out, !finalist);
    const expected = finish(reload({ ...june, germanLiveFinal: undefined }));
    assert.deepEqual(finish(june), expected);
    if (!finalist) {
      assert.equal(v.augustRestart, undefined);
      assert.equal(v.europeanFinal, undefined);
      continue;
    }
    let s = june;
    for (const [i, date] of ['12-15 Aug 2020', '18-19 Aug 2020', '23 Aug 2020'].entries()) {
      const offer = read(s).augustRestart;
      assert.equal(offer.stage, i + 1);
      const action = { kind: 'august-restart', fixture: offer.fixture };
      s = reload(advance(s, action));
      assert.ok(advance(s, action) === s);
      const p = read(s).europeanProgress;
      assert.deepEqual(p.games.slice(0, played.length), played);
      assert.deepEqual(p.bracket[0].ties.slice(0, 4), ties.slice(0, 4));
      assert.ok(p.bracket[0].ties.every(t => t.scores.length === 2 && t.winner));
      assert.equal(p.games.length, played.length + i + 1);
      assert.equal(p.games.at(-1).date, date);
      assert.equal(p.games.at(-1).score, undefined);
      assert.deepEqual(finish(s), expected);
    }
    assert.equal(read(s).augustRestart, undefined);
    assert.equal(read(s).europeanFinal.game.opponent, finalist);
    console.log('March through Lisbon', club, march, finalist);
  }
}
