import assert from 'node:assert/strict';
import { choose } from './soccerCareerEurope2022.mjs';
import { edition, checkSeason } from './soccerCareerEurope2024.mjs';

const scenarios = [
  // Year, player seed, first call, return call, deciding method, through.
  [2024, 0, 'contain', 'attack', 'penalties', true],
  [2024, 1, 'contain', 'attack', 'aggregate', true],
  [2024, 3, 'contain', 'attack', 'penalties', false],
  [2025, 8, 'attack', 'contain', 'aggregate', true],
  [2025, 12, 'contain', 'attack', 'extraTime', false],
  [2025, 24, 'contain', 'attack', 'extraTime', true],
  [2025, 29, 'attack', 'contain', 'extraTime', true],
  [2025, 40, 'attack', 'contain', 'aggregate', false],
];

export async function verifyTiePlans(game, { sign, begin, seed, reload }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const samples = [];
  const counts = { direct: 0, playoff: 0, out: 0, finals: 0, matches: 0, rejected: 0,
    seasons: 0, plans: 0, refused: 0, replays: 0, waiting: 0, changed: 0 };
  const covered = new Set();
  for (const [year, n, opening, returning, method, through] of scenarios) {
    const draw = edition(year);
    const club = year === 2024 ? 'Stuttgart' : 'Dortmund';
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    const input = { ...graduate, currentClub: club, seasons, germanCalendar2022: 1, germanCalendar2024: 1,
      ...(year === 2025 && { germanCalendar2025: 1 }), playerName: 'Pro ' + n, currentClubTier: 1, germanPhasePlans: 1 };
    const cutoffs = draw.cutoffs.map((v, i) => draw.source.europe[i].exceptions?.[club] ?? v);
    function play(mode, jump) {
      const old = mode === 'legacy';
      const selecting = mode === 'changed' || mode === 'balanced';
      let state = begin(old ? input : { ...input, germanTiePlans: 1 });
      let progress;
      const domestic = [], choices = [], before = [], locked = [], after = [];
      const act = action => E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      const refuse = action => { assert.ok(act(action) === state); counts.refused++; };
      for (let i = 0; i < 130; i++) {
        const view = E.readPendingPlayedLeague(state);
        assert.ok(view, [year, n, mode, i].join(' '));
        const p = view.europeanProgress;
        const cup = E.pokalMatchView(state);
        if (cup?.step === 'ready') domestic.push([view.roundsPlayed, cup.opponent, cup.window ?? game.pokalDateText(cup.opening)]);
        if (progress) {
          const known = progress.games.filter(g => g.score);
          assert.deepEqual(p.games.slice(0, known.length), known);
        }
        progress = p;
        const offer = view.nextTiePlan;
        const next = p.games.find(g => !g.score);
        const waiting = next?.opponent.startsWith('Winner of ');
        if (waiting && !old) counts.waiting++;
        const done = p.games.slice(8).filter(g => g.score).length;
        if (selecting && done && !cup && !view.pending && !after[done - 1]) after[done - 1] = state;
        if (old || waiting || cup || view.pending || !next || p.group.through < 8 || next.round === 'Final') {
          assert.equal(offer, undefined);
        } else {
          assert.ok(offer, [year, n, mode, i, next.round, next.opponent, view.roundsPlayed].join(' '));
          assert.equal(offer.leg, done % 2 + 1);
          assert.equal(offer.opponent, next.opponent);
          assert.equal(offer.home, next.home);
          assert.equal(offer.index, 8 + done);
          if (offer.leg === 2) assert.equal(offer.first.join('-'), p.games[offer.index - 1].score);
          else assert.equal(offer.first, undefined);
          if (selecting && !offer.call) {
            assert.equal(done, choices.length);
            const call = mode === 'balanced' || done >= 2 ? 'balance' : done === 0 ? opening : returning;
            const action = { kind: 'tie-plan', fixture: offer.fixture, call };
            refuse({ ...action, fixture: offer.fixture + 'x' });
            refuse({ ...action, call: 'invalid' });
            refuse({ ...action, kind: 'group-plan' });
            if (choices.length) refuse(choices.at(-1));
            before.push(state);
            const result = act(action);
            assert.ok(result !== state);
            state = reload(result);
            const saved = E.readPendingPlayedLeague(state);
            assert.equal(saved.nextTiePlan.call, call);
            assert.deepEqual(saved.europeanProgress, p);
            assert.deepEqual(saved.table, view.table);
            refuse(action);
            refuse({ ...action, call: call === 'balance' ? 'attack' : 'balance' });
            assert.equal(E.readPendingPlayedLeague({ ...state, germanTiePlans: undefined }), null);
            const wrong = structuredClone(state);
            wrong.pendingPlayedLeague.ledger.tiePlans.at(-1).opponent = club;
            assert.equal(E.readPendingPlayedLeague(wrong), null);
            locked.push(state);
            choices.push(action);
            covered.add(offer.round);
            counts.plans++;
            continue;
          }
        }
        const action = choose(seed, view, cup, jump ? 'next-decision' : 'round');
        const result = act(action);
        assert.ok(result !== state);
        if (!old && next && action.kind === 'next-decision') {
          const limit = waiting ? cutoffs[9] : next.after;
          assert.ok(result.pendingPlayedLeague.ledger.rounds.length <= limit);
        }
        state = reload(result);
        if (action.kind === 'finish') break;
      }
      checkSeason(game, state, domestic, progress, counts, draw, cutoffs);
      counts.seasons++;
      const row = state.seasons.at(-1);
      const matches = row.clubCupRun.matches;
      const cup = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club');
      if (selecting) {
        assert.equal(choices.length, matches.filter(m => m.round !== 'Final').length);
        assert.equal(choices.length, row.playedLeague.tiePlans.length);
        for (const [i, action] of choices.entries()) {
          assert.equal(row.playedLeague.tiePlans[i].call, action.call);
          const steps = game.savedCupSteps(state, row, cup, i + 8);
          const leg = matches[i];
          const label = { attack: 'Push up', contain: 'Track back', balance: 'Stay balanced' }[action.call];
          assert.ok(cup.matches[i + 8].note.includes(label));
          assert.ok(steps[leg.leg - 1].detail.includes(label));
          assert.deepEqual(steps[leg.leg - 1].score, [0, 0]);
          assert.deepEqual(steps.filter(s => !s.shootout).at(-1).score, [leg.goalsFor, leg.goalsAgainst]);
          if (leg.leg === 2) {
            const first = matches[i - 1];
            assert.deepEqual(steps[0].score, [first.goalsFor, first.goalsAgainst]);
            assert.ok(steps.filter(s => !s.shootout).at(-1).detail.includes(leg.aggFor + '-' + leg.aggAgainst + ' on aggregate'));
            assert.equal(!!steps.at(-1).shootout, leg.decidedBy === 'penalties');
          }
          const edited = structuredClone(cup);
          edited.matches[i + 8].home = !leg.home;
          assert.deepEqual(game.savedCupSteps(state, row, edited, i + 8), []);
          counts.replays++;
        }
        const damaged = structuredClone(row);
        damaged.playedLeague.tiePlans[0].call = 'bad';
        assert.equal(E.readCareerPlayedLeague(damaged), null);
        assert.ok(!game.savedSeasonCompetitions(state, damaged).some(c => c.id === 'club'));
        damaged.playedLeague.tiePlans = {};
        assert.ok(!game.savedSeasonCompetitions(state, damaged).some(c => c.id === 'club'));
      } else {
        assert.equal(row.playedLeague.tiePlans, undefined);
        assert.deepEqual(game.savedCupSteps(state, row, cup, 8), []);
      }
      return { year, n, before, locked, after, state, row, matches, cup };
    }
    const old = play('legacy', false);
    assert.deepEqual(play('skip', true).row, old.row);
    assert.deepEqual(play('balanced', false).row.clubCupRun, old.row.clubCupRun);
    const changed = play('changed', true);
    assert.deepEqual(play('changed', false).row, changed.row);
    assert.deepEqual(changed.row.playedLeague.rounds, old.row.playedLeague.rounds);
    assert.deepEqual(changed.row.clubCupRun.firstStage, old.row.clubCupRun.firstStage);
    assert.equal(changed.matches[1].decidedBy, method);
    assert.equal(changed.matches[1].won, through);
    if (old.matches[1].won !== through) counts.changed++;
    const summary = run => run.matches.slice(0, 2).map(g => g.goalsFor + '-' + g.goalsAgainst).join('/');
    console.log('Legs', year, n, changed.matches[0].opponent, summary(old), summary(changed), method, through,
      changed.matches.map(g => g.round).join(' '));
    if ([0, 8, 12].includes(n)) samples.push(changed);
  }
  assert.deepEqual(covered, new Set(['PO', 'R16', 'QF', 'SF']));
  assert.equal(counts.changed, 7);
  assert.ok(counts.waiting);
  assert.equal(counts.seasons, 40);
  assert.equal(counts.plans, counts.replays);
  console.log('Leg comparisons', JSON.stringify(counts), [...covered]);
  if (browser) {
    const { verifyTieScreens } = await import('./soccerCareerTiePlanScreens.mjs');
    await verifyTieScreens(game, samples);
  }
}

// Carry a different last-day qualification route into the actual knockout
// controls. These cases are deliberately separate from the leg-only hash.
export function verifyCombinedPlans(game, { sign, begin, seed, reload }) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + 20 }));
  for (const [n, tier, call, place] of [[0, 1, 'contain', 8], [104, 2, 'attack', 23], [259, 2, 'contain', 27]]) {
    let state = begin({ ...graduate, currentClub: 'Dortmund', playerName: 'Pro ' + n, currentClubTier: tier,
      seasons, germanCalendar2022: 1, germanCalendar2024: 1, germanCalendar2025: 1, germanPhasePlans: 1, germanTiePlans: 1 });
    const groupCalls = [], plans = [];
    let table;
    for (let i = 0; i < 110; i++) {
      const view = E.readPendingPlayedLeague(state);
      const { nextGroupPlan: group, nextTiePlan: leg, europeanProgress: p } = view;
      const cup = E.pokalMatchView(state);
      if (p.group.through === 8) {
        assert.equal(p.place, place);
        table ??= p.group.table;
        assert.deepEqual(p.group.table, table);
        assert.equal(group, undefined);
        if (place === 27) assert.equal(leg, undefined);
      } else assert.equal(leg, undefined);
      let action;
      if (group && !group.call) {
        action = { kind: 'group-plan', fixture: group.fixture, call: group.game === 8 ? call : 'balance' };
        groupCalls.push(action);
      } else if (leg && !leg.call) {
        assert.equal(groupCalls.length, 8);
        assert.equal(leg.index, 8 + plans.length);
        assert.ok(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, groupCalls.at(-1)) === state);
        action = { kind: 'tie-plan', fixture: leg.fixture, call: leg.leg === 1 ? 'contain' : 'attack' };
        plans.push({ ...leg, call: action.call });
      } else action = choose(seed, view, cup, 'next-decision');
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state);
      state = reload(next);
      if (action.kind === 'finish') break;
    }
    const row = state.seasons.at(-1);
    const saved = E.readCareerPlayedLeague(row);
    assert.equal(saved.groupPlans.length, 8);
    assert.equal(saved.groupPlans.at(-1).call, call);
    assert.deepEqual(row.clubCupRun.firstStage.stages[0].table, table);
    const cup = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club');
    assert.equal(game.savedCupSteps(state, row, cup, 7).length, 2);
    assert.equal(plans.length, row.clubCupRun.matches.filter(g => g.round !== 'Final').length);
    assert.equal(plans[0]?.round, place === 8 ? 'R16' : place === 23 ? 'PO' : undefined);
    assert.equal(saved.tiePlans?.length ?? 0, plans.length);
    for (const [i, plan] of plans.entries()) {
      assert.equal(saved.tiePlans[i].opponent, plan.opponent);
      assert.equal(saved.tiePlans[i].call, plan.call);
      assert.equal(cup.matches[i + 8].opponent, plan.opponent);
      assert.ok(game.savedCupSteps(state, row, cup, i + 8).length >= 2);
    }
    console.log('Last night against Inter', n, place, plans.length, plans[0]?.opponent);
  }
}
