// Pair unmodified careers with the same draws under optional team plans.
// These controls keep all four sides of the two qualification lines.
import assert from 'node:assert/strict';
import { choose } from './soccerCareerEurope2022.mjs';
import { edition, standings, checkSeason } from './soccerCareerEurope2024.mjs';

const scenarios = [
  // Season, player, tier, previous place, selected game, call, new place.
  [2024, 14, 1, 8, 3, 'contain', 9],
  [2024, 56, 1, 9, 4, 'attack', 5],
  [2024, 79, 2, 24, 2, 'contain', 27],
  [2024, 47, 2, 25, 3, 'attack', 21],
  [2025, 10, 1, 8, 5, 'contain', 10],
  [2025, 0, 1, 9, 8, 'contain', 8],
  [2025, 259, 2, 24, 8, 'contain', 27],
  [2025, 104, 2, 25, 8, 'attack', 23],
];

export async function verifyPhasePlans(game, { sign, seed, begin, reload }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const samples = [];
  const counts = { seasons: 0, direct: 0, playoff: 0, out: 0, finals: 0, matches: 0, rejected: 0,
    tables: 0, choices: 0, replayed: 0, stale: 0, jumps: 0 };
  for (const [year, n, tier, previousPlace, day, tactic, newPlace] of scenarios) {
    const draw = edition(year);
    const club = year === 2024 ? 'Stuttgart' : 'Dortmund';
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    const input = { ...graduate, currentClub: club, seasons, germanCalendar2022: 1, germanCalendar2024: 1,
      ...(year === 2025 && { germanCalendar2025: 1 }), playerName: 'Pro ' + n, currentClubTier: tier };
    const cutoffs = draw.cutoffs.map((v, i) => draw.source.europe[i].exceptions?.[club] ?? v);
    function play(mode, jump) {
      const legacy = mode === 'legacy';
      let state = begin(legacy ? input : { ...input, germanPhasePlans: 1 });
      let progress, before, after, pending;
      const ties = [], tables = [], actions = [];
      const act = action => E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      const reject = action => { assert.ok(act(action) === state); counts.stale++; };
      for (let i = 0; i < 125; i++) {
        const view = E.readPendingPlayedLeague(state);
        assert.ok(view, [year, n, i, mode, jump].join(' '));
        const p = view.europeanProgress;
        const cup = E.pokalMatchView(state);
        if (cup?.step === 'ready') ties.push([view.roundsPlayed, cup.opponent, cup.window ?? game.pokalDateText(cup.opening)]);
        const through = cutoffs.slice(0, 8).filter(x => x <= view.roundsPlayed).length;
        assert.equal(p.group.through, through);
        assert.equal(p.games.slice(0, 8).filter(m => m.score).length, through);
        if (through < 8) assert.equal(p.bracket, undefined);
        if (!tables[through]) {
          standings(draw, club, p, through);
          tables[through] = p.group;
          counts.tables++;
        } else assert.deepEqual(p.group, tables[through]);
        if (progress) {
          const length = progress.group.through;
          assert.deepEqual(p.games.slice(0, length), progress.games.slice(0, length));
        }
        progress = p;
        if (!cup && !view.pending && through === day && !after) after = state;
        const offer = view.nextGroupPlan;
        if (legacy || cup || view.pending || through >= 8) assert.equal(offer, undefined);
        else {
          assert.equal(offer.game, through + 1);
          if (!offer.call && mode !== 'skip') {
            const call = mode === 'balanced' || offer.game !== day ? 'balance' : tactic;
            const action = { kind: 'group-plan', fixture: offer.fixture, call };
            assert.equal(offer.game, actions.length + 1);
            if (offer.game === day) before = state;
            if (actions.length) reject(actions.at(-1));
            reject({ ...action, call: 'fake' });
            reject({ ...action, fixture: action.fixture + 'x' });
            const current = state.pendingPlayedLeague;
            const next = act(action);
            assert.ok(next !== state);
            state = reload(next);
            actions.push(action);
            counts.choices++;
            if (offer.game === day) pending = state;
            const held = E.readPendingPlayedLeague(state);
            assert.equal(held.nextGroupPlan.call, call);
            assert.deepEqual(held.europeanProgress.group, p.group);
            assert.equal(held.europeanProgress.games[through].score, undefined);
            assert.deepEqual(state.pendingPlayedLeague.ledger.rounds, current.ledger.rounds);
            reject(action);
            reject({ ...action, call: call === 'balance' ? 'attack' : 'balance' });
            assert.equal(E.readPendingPlayedLeague({ ...state, germanPhasePlans: undefined }) === null, true);
            const damaged = structuredClone(state);
            damaged.pendingPlayedLeague.ledger.groupPlans.at(-1).game = 9;
            assert.equal(E.readPendingPlayedLeague(damaged) === null, true);
            continue;
          }
        }
        const action = choose(seed, view, cup, jump ? 'next-decision' : 'round');
        const next = act(action);
        assert.ok(next !== state);
        if (through < 8 && !legacy && action.kind === 'next-decision') {
          assert.ok(next.pendingPlayedLeague.ledger.rounds.length <= cutoffs[through]);
          counts.jumps++;
        }
        state = reload(next);
        if (action.kind === 'finish') break;
      }
      assert.equal(tables.filter(Boolean).length, 9);
      checkSeason(game, state, ties, progress, counts, draw, cutoffs);
      counts.seasons++;
      const row = state.seasons.at(-1);
      const stage = row.clubCupRun.firstStage.stages[0];
      assert.equal(stage.position, mode === 'changed' ? newPlace : previousPlace);
      const cup = game.savedSeasonCompetitions(state, row).find(r => r.id === 'club');
      if (actions.length) {
        assert.equal(actions.length, 8);
        assert.deepEqual(row.playedLeague.groupPlans, actions.map((a, i) => ({ game: i + 1, call: a.call })));
        let points = 0;
        for (const [index, match] of cup.matches.slice(0, 8).entries()) {
          const steps = game.savedCupSteps(state, row, cup, index);
          assert.equal(steps.length, 2);
          const played = row.pokalPlayer.europe.includes(index);
          assert.equal(steps[1].detail.startsWith('You didn’t play'), !played);
          assert.deepEqual(steps[1].score, [match.goalsFor, match.goalsAgainst]);
          points += match.goalsFor > match.goalsAgainst ? 3 : Number(match.goalsFor === match.goalsAgainst);
          assert.ok(steps[1].detail.includes(points + ' league phase point'));
          assert.equal(points, tables[index + 1].table.find(r => r.club === club).pts);
          const changed = structuredClone(cup);
          changed.matches[index].goalsFor++;
          assert.deepEqual(game.savedCupSteps(state, row, changed, index), []);
          counts.replayed++;
        }
        const edit = structuredClone(row);
        edit.playedLeague.groupPlans.pop();
        assert.equal(E.readCareerPlayedLeague(edit) === null, true);
      } else {
        assert.equal(row.playedLeague.groupPlans, undefined);
        assert.deepEqual(game.savedCupSteps(state, row, cup, 7), []);
      }
      return { stage, row, tables, before, pending, after, state, cup };
    }
    const legacy = play('legacy', false);
    const skipped = play('skip', true);
    assert.deepEqual(skipped.row, legacy.row);
    const normal = play('balanced', false);
    assert.deepEqual(normal.row.clubCupRun, legacy.row.clubCupRun);
    const changed = play('changed', true);
    assert.deepEqual(play('changed', false).row, changed.row);
    assert.deepEqual(changed.tables.slice(0, day), legacy.tables.slice(0, day));
    assert.deepEqual(changed.tables[8].results, legacy.tables[8].results);
    assert.deepEqual(changed.row.playedLeague.rounds, legacy.row.playedLeague.rounds);
    for (const [i, match] of changed.stage.games.entries()) {
      if (i + 1 !== day) assert.deepEqual(match, legacy.stage.games[i]);
    }
    console.log('League phase plan', year, n, day, tactic, previousPlace, newPlace, changed.stage.games[day - 1].opponent);
    if ((year === 2024 && n === 14) || (year === 2025 && day === 8)) {
      samples.push({ ...changed, year, n, day, tactic, newPlace });
    }
  }
  assert.equal(counts.seasons, 40);
  assert.equal(counts.tables, 360);
  assert.equal(counts.choices, 192);
  assert.equal(counts.replayed, 192);
  console.log('League phase comparisons', JSON.stringify(counts));
  if (browser) {
    const { verifyPhaseScreens } = await import('./soccerCareerPhasePlanScreens.mjs');
    await verifyPhaseScreens(game, samples);
  }
}

// Compare sustained tactics with the same opponent ratings, fixtures, score
// rolls and draw seeds. Count both improvements and setbacks at each line.
export function verifyPhaseBalance({ keyedRng, playGermanPhase, planGroupScore }) {
  const draws = [edition(2024), edition(2025)];
  for (const strength of [-0.75, 0, 0.75]) {
    const sample = () => ({ points: 0, gf: 0, ga: 0, direct: 0, playoff: 0, out: 0,
      gained8: 0, lost8: 0, gained24: 0, lost24: 0 });
    const rows = { balance: sample(), attack: sample(), contain: sample() };
    let campaigns = 0;
    for (const { year, entrants } of draws) {
      for (const club of entrants) {
        for (let n = 0; n < 200; n++) {
          const key = ['phase-tactics-1', year, club, n].join('|');
          const play = call => {
            const rng = keyedRng(key);
            const plans = Array.from({ length: 8 }, (_, index) => ({ game: index + 1, call }));
            const result = playGermanPhase(year, club, club, n, strength, rng, () => 0, undefined,
              call && planGroupScore(key, plans));
            return { stage: result.stage.stages[0], next: rng() };
          };
          const base = play();
          campaigns++;
          for (const [call, row] of Object.entries(rows)) {
            const { stage, next } = play(call);
            assert.equal(next, base.next);
            if (call === 'balance') assert.deepEqual(stage, base.stage);
            for (const stat of ['gf', 'ga']) row[stat] += stage.myRow[stat];
            row.points += stage.myRow.pts;
            row[stage.position <= 8 ? 'direct' : stage.position <= 24 ? 'playoff' : 'out']++;
            for (const cut of [8, 24]) {
              if (stage.position <= cut && base.stage.position > cut) row['gained' + cut]++;
              if (stage.position > cut && base.stage.position <= cut) row['lost' + cut]++;
            }
          }
        }
      }
    }
    assert.equal(campaigns, 1800);
    const { balance, attack, contain } = rows;
    for (const stat of ['gf', 'ga']) assert.ok(attack[stat] > balance[stat] && balance[stat] > contain[stat]);
    for (const row of [attack, contain]) {
      assert.equal(row.direct + row.playoff + row.out, campaigns);
      assert.equal(row.direct - balance.direct, row.gained8 - row.lost8);
      assert.equal(balance.out - row.out, row.gained24 - row.lost24);
      assert.ok(row.gained8 && row.lost8 && row.gained24 && row.lost24);
    }
    console.log('Sustained phase plans', strength, campaigns, JSON.stringify(rows));
  }
}
