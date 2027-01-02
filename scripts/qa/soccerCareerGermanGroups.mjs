// Cross-check the live view against results recorded independently on each matchday.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  checkCompetitionDates, checkDates, checkLeague, checkStandings, earlierQualifierCalls, expectedMoves,
  laterSources, leagues, sources,
} from './soccerCareerGermanSeason.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const fields = read('src/data/germanEuropeanDraw.json');
const autumn2006 = read('scripts/data/germanQualifyingDomesticDates.json').find(row => row.year === 2006).clubs;
const slots = [
  ['Werder Bremen', 'Werder Bremen'], ['Hamburg', 'Hamburg'], ['Werder Bremen', 'Stuttgart'],
  ['Atlético Madrid', 'Werder Bremen'], ['Stuttgart', 'Wolfsburg'], ['Werder Bremen', 'Schalke 04'],
  ['Bayern Munich', 'Dortmund'], ['Dynamo Kyiv', 'Dortmund'], ['Schalke 04', 'Leverkusen'],
  ['Leverkusen', 'Leverkusen'],
];
function field(year, club, playoff) {
  const pots = fields[year];
  const countries = new Map(pots.flat());
  assert.equal(countries.size, 32);
  const [qualifier, fallback] = slots[year - 2005];
  const slot = playoff ? qualifier : countries.has(club) ? club : fallback;
  const association = team => year === 2005 && team === 'Liverpool' ? 'holder' : countries.get(team);
  const seed = team => pots.findIndex(pot => pot.some(([name]) => name === team));
  return { slot, association, seed, countries };
}

function verifyDraws(game) {
  let paths = 0, draws = 0;
  const exceptions = new Set();
  for (let year = 2005; year < 2015; year++) {
    for (const club of leagues[year].clubs) for (const playoff of [true, false]) {
      const { slot, association, seed, countries } = field(year, club, playoff);
      const draw = game.germanEuropeanDraw(year, club, playoff);
      assert.deepEqual(draw.opponents, [...countries.keys()].filter(t => t !== slot && t !== club));
      const walk = teams => {
        if (teams.length === 3) {
          draws++;
          if (teams.includes('Liverpool') && teams.includes('Chelsea')) exceptions.add(year);
          const nations = teams.map(association);
          if (nations.includes('Russia') && nations.includes('Ukraine')) exceptions.add(year);
          return;
        }
        const allowed = draw.candidates(teams.length, teams);
        const taken = ['Germany', ...teams.map(association)];
        assert.ok(allowed.length);
        assert.equal(new Set(allowed).size, allowed.length);
        for (const t of allowed) {
          assert.ok(draw.opponents.includes(t));
          assert.ok(!taken.includes(association(t)));
          assert.ok(![slot, ...teams].map(seed).includes(seed(t)), [year, club, slot, t].join(' '));
          if (year >= 2014) {
            assert.ok(!(association(t) === 'Russia' && taken.includes('Ukraine')));
            assert.ok(!(association(t) === 'Ukraine' && taken.includes('Russia')));
          }
          walk([...teams, t]);
        }
      };
      walk([]);
      paths++;
    }
  }
  assert.equal(paths, 360);
  for (const year of [2005, 2009, 2011]) assert.ok(exceptions.has(year));
  console.log('Earlier German group choices', paths, 'paths', draws, 'legal groups');
}

export async function verifyEarlierGroups(game, bremen, { begin, sign, reload, seed }, browser) {
  verifyDraws(game);
  const { E } = game;
  const cases = {};
  const spring = new Set();
  const counts = { seasons: 0, groups: 0, results: 0, other: 0, reads: 0 };
  function play(input, expected, calls) {
    const club = input.currentClub;
    let state = begin({ ...input, germanCupCalendar: 1, germanCupCalendarThrough: 2017, earlyGermanEurope: 1 });
    const { year } = state.pendingPlayedLeague.ledger;
    if (calls && expected) {
      const old = begin({ ...input, germanCupCalendar: 1, germanCupCalendarThrough: 2017 });
      assert.equal(E.readPendingPlayedLeague(old).europeanProgress, undefined);
      assert.equal(E.readPendingPlayedLeague({ ...old, earlyGermanEurope: 1 }), null);
      assert.equal(old.pendingPlayedLeague.ledger.edition, state.pendingPlayedLeague.ledger.edition);
    }
    const source = sources[year] ?? laterSources(year, club, expected);
    const prior = { ...state };
    delete prior.earlyGermanEurope;
    assert.equal(E.readPendingPlayedLeague(prior), null);
    const domestic = [];
    let previous = [], others = [], table;
    const checked = new Set();
    let finished = false;
    for (let i = 0; i < 110; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v, [year, club, i].join(' '));
      const c = E.pokalMatchView(state);
      const q = v.qualifier;
      const progress = v.europeanProgress;
      counts.reads++;
      if (!expected || (q && q.path.calls.length < 2)) {
        assert.equal(v.groupWindows, undefined);
        assert.equal(progress, undefined);
      } else {
        checkDates(club, v.groupWindows, source.groups);
        // Round three is followed by both the September cup weekend and
        // the group opener. Only the latter is due after cup confirmation.
        const firstCup = year === 2006 && v.roundsPlayed === 3 && c?.opening;
        if (firstCup) {
          const [day, opponent] = autumn2006[club].cup;
          assert.deepEqual([firstCup.date, c.opponent], [day, opponent]);
          assert.ok(day < v.groupWindows[0].day);
          assert.equal(v.groupWindows[0].afterLeague, 3);
          assert.equal(progress.games[0].score, undefined);
        }
        const through = v.groupWindows.filter(w => w.afterLeague <= v.roundsPlayed
          && (!firstCup || w.day < firstCup.date)).length;
        checkStandings(club, progress, through);
        checked.add(through);
        const played = progress.games.filter(g => g.score);
        assert.deepEqual(played.slice(0, previous.length), previous);
        assert.deepEqual(progress.group.results.slice(0, others.length), others);
        previous = played;
        others = progress.group.results;
        if (through < 6) {
          assert.equal(progress.games.length, 6);
          assert.equal(progress.place, undefined);
          assert.equal(progress.out, false);
        } else {
          assert.equal(progress.games.length, played.length + Number(!progress.out));
          if (table) assert.deepEqual(progress.group.table, table);
          table = progress.group.table;
        }
        for (const g of progress.games) {
          if (firstCup) assert.equal(g.score, undefined);
          else assert.equal(!!g.score, g.round !== 'Final' && g.after <= v.roundsPlayed);
          if (!g.score) assert.equal(g.decision, undefined);
        }
        if (!c && !v.pending && !q?.due && v.nextOwn) {
          if (year === 2005 && through === 1 && calls) cases.bremen05 ??= state;
          if (year === 2014 && through === 6 && calls && played.length === 6) cases.leverkusen14 ??= state;
          if (year === 2005 && ['Kaiserslautern', 'Stuttgart'].includes(club) && progress.games[7]) {
            if (v.roundsPlayed === 24) cases.beforeMarch ??= state;
            if (v.roundsPlayed === 25) cases.afterMarch ??= state;
          }
        }
      }
      let action;
      if (q?.due) {
        action = q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
          : { kind: 'qualifier', fixture: q.fixture, call: calls[q.leg - 1] };
      } else if (c) {
        if (c.step === 'ready') domestic.push([v.roundsPlayed, c.opponent, c.window]);
        action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
      } else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
      else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
      else if (v.state === 'finished') {
        seed(15);
        action = { kind: 'finish' };
      } else action = { kind: 'round' };
      const advanced = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(advanced !== state, JSON.stringify(action));
      state = reload(advanced);
      if (action.kind === 'finish') {
        finished = true;
        break;
      }
    }
    assert.ok(finished);
    const row = state.seasons.at(-1);
    const ledger = E.readCareerPlayedLeague(row);
    assert.equal(ledger.germanGroupStatus, expected ? 'groups' : 'out');
    assert.equal(!!row.clubCupRun.qualified, expected);
    const view = game.league.playedLeagueView(ledger);
    const bracket = game.readPokalBracket(row);
    const moves = year === 2007 ? expectedMoves(bracket) : {};
    if (year === 2013) moves.semi = bracket[4].some(m => m.teams.some(t => ['Frankfurt', 'Hannover 96'].includes(t)));
    checkLeague(club, view, expected, source, moves);
    const competitions = game.savedSeasonCompetitions(state, row);
    const games = game.cupCalendar(competitions, 34);
    checkCompetitionDates(games, view, domestic, club, source);
    const replay = games.filter(g => g.competition === 'club');
    const totals = competitions.find(c => c.id === 'domestic').pokalTotals;
    const selected = replay.map(g => g.match).filter(m => m.playerGoals !== undefined);
    assert.equal(row.apps, view.stats.apps + totals.apps + selected.length);
    assert.equal(row.goals, view.stats.goals + totals.goals + selected.reduce((n, m) => n + m.playerGoals, 0));
    assert.equal(row.assists, view.stats.assists + totals.assists + (row.clubCupRun.playerAssists ?? 0));
    counts.seasons++;
    if (!expected) {
      assert.equal(replay.length, 0);
      return;
    }
    assert.deepEqual([...checked], [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(table, row.clubCupRun.firstStage.stages[0].table);
    assert.equal(previous.length, replay.filter(g => g.match.round !== 'Final').length);
    const { slot, association, seed: pot, countries } = field(year, club, !!calls);
    const opponents = [...new Set(previous.slice(0, 6).map(g => g.opponent))];
    assert.deepEqual([slot, ...opponents].map(pot).sort(), [0, 1, 2, 3]);
    const nations = new Set(['Germany', ...opponents.map(association)]);
    assert.equal(nations.size, 4);
    if (year >= 2014) assert.ok(!(nations.has('Russia') && nations.has('Ukraine')));
    for (const [i, { match, afterLeague, dateLabel }] of replay.entries()) {
      assert.ok(countries.has(match.opponent));
      assert.notEqual(match.opponent, slot);
      assert.notEqual(match.opponent, club);
      if (i < 8) assert.notEqual(association(match.opponent), 'Germany');
      if (i === 6 || i === 7) assert.ok(!opponents.includes(match.opponent));
      if (match.round === 'Final') continue;
      const g = previous[i];
      assert.equal(g.date, dateLabel);
      assert.equal(g.after, afterLeague);
      assert.equal(g.opponent, match.opponent);
      assert.equal(g.home, match.home);
      assert.equal(g.score, match.goalsFor + '-' + match.goalsAgainst);
      if (i === 7 && ((year === 2005 && ['Kaiserslautern', 'Stuttgart'].includes(club))
        || (year === 2007 && ['Energie Cottbus', 'Stuttgart'].includes(club))
        || (year === 2010 && ['Hamburg', 'St. Pauli'].includes(club)))) spring.add(year + ' ' + club);
    }
    counts.groups++;
    counts.results += previous.length;
    counts.other += others.length;
  }

  const historical = read('scripts/data/germanQualifyingCalendar.json');
  for (const [year, playerName, win, loss, second] of [
    [2005, 'Jo Fields', 'attack', 'contain', 'contain'],
    [2006, 'Alex Reyes', 'attack', 'contain', 'contain'],
    [2007, 'Maya Green', 'balance', 'attack', 'contain'],
    ...earlierQualifierCalls,
  ]) {
    const base = year === 2007 ? sign('Werder Bremen', 2005, 16) : bremen;
    const { club } = historical.find(r => r.year === year);
    const entrant = { ...base, playerName, currentClub: club,
      seasons: base.seasons.map(s => ({ ...s, year: s.year + (year === 2007 ? 0 : year - 2005) })) };
    play(entrant, true, [win, second]);
    play(entrant, false, [loss, second]);
    for (const team of leagues[year].clubs) {
      const prior = { ...base.seasons.at(-1), type: 'playing', year: year - 1, club: team, clubCountry: 'Germany',
        leagueSize: 18, leagueFinish: year === 2005 ? 6 : 2, leagueTitle: false };
      const promoted = year === 2009 && ['Freiburg', 'Mainz', 'Nurnberg'].includes(team);
      const direct = { ...base, playerName: promoted ? 'Player 1' : base.playerName, currentClub: team,
        currentClubTier: 1, age: 23, overall: 92, seasons: [prior] };
      play(direct, true);
      // Also reach the return leg with the other side of each postponed league game.
      if ((year === 2005 && team === 'Kaiserslautern') || (year === 2007 && team === 'Energie Cottbus')) {
        play({ ...direct, playerName: 'Test 1' }, true);
      }
    }
    console.log(year, 'matched every group table, opponent and score after reload', JSON.stringify(counts));
  }
  assert.deepEqual([...spring].sort(), ['2005 Kaiserslautern', '2005 Stuttgart', '2007 Energie Cottbus',
    '2007 Stuttgart', '2010 Hamburg', '2010 St. Pauli']);
  assert.deepEqual(Object.keys(cases).sort(), ['afterMarch', 'beforeMarch', 'bremen05', 'leverkusen14']);
  assert.equal(counts.seasons, 202);
  assert.equal(counts.groups, 192);
  assert.equal(counts.other, 1152);
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}
