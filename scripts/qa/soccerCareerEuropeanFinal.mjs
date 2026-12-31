import assert from 'node:assert/strict';
import { choose } from './soccerCareerEurope2022.mjs';
import { edition, checkSeason } from './soccerCareerEurope2024.mjs';

// Each pair shares a career and a completed domestic season. The final
// actions are the only difference. Kicks are excluded from goal credit.
const scenarios = [
  [2024, 0, 'ST', 'Manchester City', [['ccc', 'centre', '2-2', '4-3', true, 0, 0]]],
  [2025, 28, 'ST', 'PSV', [['cc', null, '2-1', null, true, 1, 0], ['sc', null, '2-1', null, true, 0, 1]]],
  [2025, 69, 'ST', 'Inter Milan', [['ccc', null, '2-3', null, false, 1, 0], ['csc', null, '2-3', null, false, 0, 1]]],
  [2025, 146, 'ST', 'Union Saint-Gilloise', [['ccc', 'left', '0-0', '7-6', true, 0, 0], ['ccc', 'centre', '0-0', '3-5', false, 0, 0]]],
  [2025, 322, 'GK', 'Slavia Prague', [['cc', null, '1-0', null, true, 0, 0], ['fcc', 'right', '1-1', '4-5', false, 0, 0]]],
];

const choices = { c: 'commit', s: 'support', f: 'fast' };

export async function verifyEuropeanFinals(game, { sign, begin, seed, reload, checkFinalStats }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const samples = [];
  const totals = { direct: 0, playoff: 0, out: 0, finals: 0, matches: 0, rejected: 0, actions: 0,
    denied: 0, corrupt: 0, replays: 0, moments: 0, decisions: 0, kicks: 0 };
  const advance = (state, action) => E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
  const deny = (state, action) => { assert.ok(advance(state, action) === state, action.kind); totals.denied++; };
  const step = (state, action) => {
    const next = advance(state, action);
    assert.ok(next !== state, action.kind);
    totals.actions++;
    return reload(next);
  };
  const european = action => ({ kind: 'european-final', action });
  const view = s => E.readPendingPlayedLeague(s)?.europeanFinal;
  for (const [year, n, position, opponent, variants] of scenarios) {
    const club = year === 2024 ? 'Stuttgart' : 'Dortmund';
    const venue = year === 2024 ? 'Allianz Arena, Munich' : 'Puskás Aréna, Budapest';
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    const draw = edition(year);
    const cutoffs = draw.cutoffs.map((v, i) => draw.source.europe[i].exceptions?.[club] ?? v);
    const base = { ...graduate, currentClub: club, playerName: 'Pro ' + n, currentClubTier: 1, position, seasons,
      germanCalendar2022: 1, germanCalendar2024: 1, ...(year === 2025 && { germanCalendar2025: 1 }),
      germanPhasePlans: 1, germanTiePlans: 1 };
    let state = begin({ ...base, germanLiveFinal: 1 });
    const domestic = [];
    for (let i = 0; i < 120; i++) {
      const v = E.readPendingPlayedLeague(state), cup = E.pokalMatchView(state), leg = v.nextTiePlan;
      if (!cup && v.state === 'finished') break;
      assert.equal(v.europeanFinal, undefined);
      if (cup?.step === 'ready') domestic.push([v.roundsPlayed, cup.opponent, cup.window ?? game.pokalDateText(cup.opening)]);
      const pending = state.pendingPlayedLeague.ledger.pending;
      const action = leg && !leg.call && year === 2024
        ? { kind: 'tie-plan', fixture: leg.fixture, call: leg.index === 8 ? 'contain' : leg.index === 9 ? 'attack' : 'balance' }
        : pending?.kind === 'defense' ? { kind: 'defense', id: pending.id, choice: 'fast' }
          : choose(seed, v, cup, 'next-decision');
      state = step(state, action);
    }
    const offer = view(state);
    assert.equal(offer.started, false);
    assert.equal(offer.game.opponent, opponent);
    assert.equal(offer.venue, venue);
    const progress = E.readPendingPlayedLeague(state).europeanProgress;
    assert.equal(progress.games.at(-1).score, undefined);
    assert.deepEqual(progress.bracket.at(-1).ties[0].scores, []);
    const fixture = offer.game.fixture;
    const start = european({ kind: 'cup-start', fixture });
    const confirm = european({ kind: 'cup-confirm', fixture });
    const old = { ...state };
    delete old.germanLiveFinal;
    const legacy = reload(old);
    assert.equal(view(legacy), undefined);
    deny(legacy, start);
    deny(state, confirm);
    deny(state, european({ kind: 'cup-start', fixture: fixture + 'x' }));
    const finish = s => { seed(15); return step(s, { kind: 'finish' }); };
    const skipped = finish(state).seasons.at(-1);
    assert.deepEqual(finish(legacy).seasons.at(-1), skipped);
    assert.equal(skipped.playedEuropeanFinal, undefined);
    assert.equal(skipped.clubCupRun.liveFinalSeal, undefined);
    if (year === 2024) assert.equal(skipped.championsLeague, false);
    let previous;
    for (const [letters, aim, score, penalties, won, goals, assists] of variants) {
      const calls = [...letters].map(l => choices[l]);
      let current = step(state, start);
      const stops = [];
      let finished;
      for (let i = 0; i < 8; i++) {
        const live = view(current);
        assert.ok(live.started);
        assert.equal(live.game.fixture, fixture);
        assert.equal(E.readPendingPlayedLeague(current).europeanProgress.games.at(-1).score, undefined);
        assert.deepEqual(current.seasons, state.seasons);
        assert.deepEqual(current.pendingPlayedLeague.ledger, state.pendingPlayedLeague.ledger);
        const simulated = game.simulateNeutralFinal(live.game, 'ucl');
        const { match, duel, extraNeeded } = simulated.view;
        deny(current, start);
        deny(current, { kind: 'finish' });
        deny(current, { kind: 'cup-confirm', fixture });
        deny(current, european({ kind: 'cup-kick', fixture: fixture + 'x', aim: 'left' }));
        const edited = structuredClone(current);
        edited.pendingPlayedLeague.europeanLive.opponent = club;
        assert.equal(E.readPendingPlayedLeague(edited), null);
        assert.equal(E.readPendingPlayedLeague({ ...current, germanLiveFinal: undefined }), null);
        if (simulated.result) {
          assert.deepEqual(live.game.calls, calls);
          assert.equal(live.game.aim, aim ?? undefined);
          finished = simulated.result;
          break;
        }
        deny(current, confirm);
        let next;
        if (match.stop) {
          assert.ok(match.goals.every(g => g.minute < match.stop.minute));
          totals.decisions++;
          const id = match.stop.id;
          deny(current, european({ kind: 'cup-call', id, choice: 'bad' }));
          const choice = calls[live.game.calls.length];
          assert.ok(choice);
          next = { kind: 'cup-call', id, choice };
        } else if (extraNeeded) next = { kind: 'cup-extra', fixture };
        else {
          assert.ok(duel && aim);
          assert.equal(duel.keeper, position === 'GK');
          next = { kind: 'cup-kick', fixture, aim };
        }
        current = step(current, european(next));
        stops.push(current.pendingPlayedLeague.europeanLive);
        deny(current, european(next));
      }
      assert.ok(finished);
      deny(current, european({ kind: 'cup-confirm', fixture: fixture + 'x' }));
      seed(15);
      const settled = step(current, confirm);
      deny(settled, confirm);
      const row = settled.seasons.at(-1);
      assert.equal(settled.seasons.length, state.seasons.length + 1);
      assert.equal(settled.pendingPlayedLeague, undefined);
      assert.deepEqual(settled.pendingSummary, row);
      const summary = settled.phase === 'newspaper' ? reload(E.dismissNewspaper(settled)) : settled;
      assert.equal(summary.phase, 'season_summary');
      assert.deepEqual(summary.pendingSummary, row);
      assert.deepEqual(row.playedLeague, skipped.playedLeague);
      assert.deepEqual(row.cupRun, skipped.cupRun);
      assert.deepEqual(row.clubCupRun.matches.slice(0, -1), skipped.clubCupRun.matches.slice(0, -1));
      assert.deepEqual(row.clubCupRun.firstStage, skipped.clubCupRun.firstStage);
      checkSeason(game, settled, domestic, progress, totals, draw, cutoffs);
      const read = game.readEuropeanFinal(row);
      assert.ok(read);
      assert.equal(read.mark.minutes, letters.length === 3 ? 120 : 90);
      assert.deepEqual([read.mark.scored, read.mark.assists], [goals, assists]);
      const final = row.clubCupRun.matches.at(-1);
      assert.deepEqual([final.goalsFor + '-' + final.goalsAgainst, final.won, row.championsLeague], [score, won, won]);
      assert.equal(final.home, false);
      assert.equal(final.playerGoals, goals);
      assert.equal(final.decidedBy, penalties ? 'penalties' : letters.length === 3 ? 'extraTime' : 'aggregate');
      if (penalties) assert.equal(final.pensFor + '-' + final.pensAgainst, penalties);
      if (previous) {
        assert.equal(row.apps, previous.row.apps);
        assert.deepEqual(row.pokalPlayer.europe, previous.row.pokalPlayer.europe);
        assert.equal(row.clubCupRun.leadingRivalGoals, previous.row.clubCupRun.leadingRivalGoals);
        assert.equal(row.clubCupRun.playerAssists - assists, previous.row.clubCupRun.playerAssists - previous.read.mark.assists);
        assert.equal(row.goals - previous.row.goals, goals - previous.read.mark.scored);
        assert.equal(row.assists - previous.row.assists, assists - previous.read.mark.assists);
        if (position === 'GK') assert.equal(previous.row.cleanSheets - row.cleanSheets, 1);
      }
      previous = { row, read };
      const cup = game.savedSeasonCompetitions(settled, row).find(c => c.id === 'club');
      const index = cup.matches.length - 1;
      assert.ok(row.pokalPlayer.europe.includes(index));
      assert.ok(cup.matches[index].neutral && cup.matches[index].note.includes(venue));
      assert.equal(cup.matches[index].germanDateLabel, offer.date);
      checkFinalStats(row, read);
      const steps = game.savedCupSteps(settled, row, cup, index);
      assert.ok(steps.length > 10);
      assert.equal(steps.filter(s => s.detail?.includes('You scored')).length, goals);
      assert.equal(steps.filter(s => s.detail?.includes('Your assist')).length, assists);
      assert.equal(steps.filter(s => !s.shootout).at(-1).score.join('-'), score);
      assert.equal(steps.filter(s => s.shootout).length, read.game.shootout?.kicks.length ?? 0);
      assert.equal(steps.at(-1).score.join('-'), penalties ?? score);
      totals.replays++;
      totals.moments += steps.length;
      totals.kicks += steps.filter(s => s.shootout).length;
      for (const mutate of [
        r => { r.playedEuropeanFinal.calls.pop(); }, r => { r.playedEuropeanFinal.fixture += 'x'; },
        r => { r.playedEuropeanFinal.gap = 3; }, r => { delete r.playedEuropeanFinal; },
        r => { r.championsLeague = !won; }, r => { r.clubCupRun.matches.at(-1).home = true; },
        r => { r.clubCupRun.matches.at(-1).goalsFor++; }, r => { r.clubCupRun.liveFinalSeal = 'wrong'; },
      ]) {
        const edited = structuredClone(row);
        mutate(edited);
        assert.equal(E.readCareerPlayedLeague(edited), null);
        assert.equal(game.recordedEuropeanFinalTotals(edited), null);
        assert.deepEqual(game.savedCupSteps(settled, edited, cup, index), []);
        totals.corrupt++;
      }
      for (const mutate of [
        r => { r.pokalPlayer.europe.pop(); }, r => { r.assists++; }, r => { r.apps++; },
      ]) {
        const edited = structuredClone(row);
        mutate(edited);
        assert.equal(game.recordedEuropeanFinalTotals(edited), null);
        assert.deepEqual(game.savedCupSteps(settled, edited, cup, index), []);
        totals.corrupt++;
      }
      console.log('European final', year, n, letters, aim, score, penalties, won, row.apps, row.goals, row.assists, row.cleanSheets);
      if (year === 2024 || (n === 28 && assists) || (position === 'GK' && aim))
        samples.push({ year, n, state, settled, row, stops, calls, aim, offer, score, penalties, won, steps, index });
    }
  }
  console.log('European final comparisons', JSON.stringify(totals));
  if (browser) {
    const { verifyFinalScreens } = await import('./soccerCareerEuropeanFinalScreens.mjs');
    await verifyFinalScreens(game, samples);
  }
}
