// Full seasons before and after the change to single games in Lisbon.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDates, checkStandings } from './soccerCareerGermanSeason.mjs';
import { verifyPokalHistory } from './soccerCareerPokal2018.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const data = { ...read('scripts/data/germanEuropeanWindows2018.json'), ...read('scripts/data/germanCalendars2022.json') };
const fields = read('src/data/bundesligaFixtures2018.json');

function field(year, club) {
  const { pots } = data[year];
  const countries = new Map(pots.flat());
  const slot = countries.has(club) ? club : { 2018: 'Hoffenheim', 2019: 'Leipzig', 2020: 'Gladbach', 2021: 'Wolfsburg',
    2022: 'Leverkusen', 2023: 'Union Berlin' }[year];
  return { slot, countries, pot: team => pots.findIndex(p => p.some(([c]) => c === team)) };
}

export function checkPots(game, year, club) {
  const { slot, countries, pot } = field(year, club);
  const draw = game.germanEuropeanDraw(year, club, false);
  assert.equal(game.germanEuropeanDraw(year, club, true), undefined);
  assert.deepEqual(draw.opponents, [...countries.keys()].filter(team => team !== slot));
  let paths = 0;
  function visit(selected) {
    if (selected.length === 3) { paths++; return; }
    const allowed = draw.candidates(selected.length, selected);
    const used = [slot, ...selected].map(pot);
    const next = [0, 1, 2, 3].find(n => !used.includes(n));
    const associations = new Set(['Germany', ...selected.map(team => countries.get(team))]);
    const expected = data[year].pots[next].filter(([, association]) => !associations.has(association)
      && !(association === 'Russia' && associations.has('Ukraine'))
      && !(association === 'Ukraine' && associations.has('Russia')));
    assert.deepEqual(allowed, expected.map(([team]) => team));
    assert.ok(allowed.length);
    for (const team of allowed) visit([...selected, team]);
  }
  visit([]);
  return paths;
}

function expectedWindows(year, club) {
  const windows = data[year].windows;
  const second = windows[7].actual[club] || (year === 2019 && ['Gladbach', 'Koln'].includes(club))
    || (year === 2020 && ['Werder Bremen', 'Arminia Bielefeld'].includes(club));
  return [...windows.slice(0, 6), windows[second ? 7 : 6], windows[second ? 9 : 8], ...windows.slice(10)];
}

export function checkArchive(game, state, played, other, table, counts) {
  const row = state.seasons.at(-1);
  const { club, year } = row;
  const ledger = game.E.readCareerPlayedLeague(row);
  assert.ok(ledger, club);
  const view = game.league.playedLeagueView(ledger);
  const entries = game.savedSeasonCompetitions(state, row);
  const calendar = game.cupCalendar(entries, 34);
  const run = entries.find(c => c.id === 'club');
  const matches = calendar.filter(m => m.competition === 'club');
  const player = matches.filter(s => s.match.playerGoals !== undefined);
  const cup = entries.find(c => c.id === 'domestic').pokalTotals;
  assert.equal(row.apps, view.stats.apps + cup.apps + player.length);
  assert.equal(row.goals, view.stats.goals + cup.goals + player.reduce((n, m) => n + m.match.playerGoals, 0));
  assert.equal(row.assists, view.stats.assists + cup.assists + (row.clubCupRun?.playerAssists ?? 0));
  if (ledger.germanGroupStatus === 'groups') assert.equal(row.clubCupRun.qualified, true);
  else assert.equal(row.clubCupRun, undefined);
  if (!played.length) {
    assert.equal(matches.length, 0);
    assert.equal(ledger.germanGroupStatus, 'out');
    return;
  }
  assert.deepEqual(row.clubCupRun.firstStage.stages[0].table, table);
  assert.equal(other.length, 6);
  const windows = expectedWindows(year, club);
  const { slot, countries, pot } = field(year, club);
  const rivals = [...new Set(matches.slice(0, 6).map(m => m.match.opponent))];
  assert.deepEqual([slot, ...rivals].map(pot).sort(), [0, 1, 2, 3]);
  assert.equal(new Set(['Germany', ...rivals.map(team => countries.get(team))]).size, 4);
  const afterLeague = calendar.filter(m => m.afterLeague === 34 && m.match.germanWindowDay);
  const days = afterLeague.map(m => m.match.germanWindowDay);
  assert.deepEqual(days, [...days].sort());
  if (afterLeague.some(g => g.competition === 'domestic') && afterLeague.some(g => g.competition === 'club')) {
    counts.both++;
    assert.equal(afterLeague[0].competition, 'domestic');
  }
  const own = view.rounds.flatMap(r => r.matches).filter(m => [m.home, m.away].includes(club));
  assert.equal(own.length, 34);
  for (const [i, fixture] of matches.entries()) {
    const { match, afterLeague, dateLabel } = fixture;
    const { opponent, round, germanWindowDay: day } = match;
    const window = windows[i];
    assert.ok(countries.has(opponent) && opponent !== slot && opponent !== club);
    if (i < 8) assert.notEqual(countries.get(opponent), 'Germany');
    if (i === 6 || i === 7) assert.ok(!rivals.includes(opponent));
    assert.ok(window.dates.includes(day));
    if (i < 6 && window.actual[club]) assert.equal(day, window.actual[club]);
    if (i >= 6) assert.equal(round.replace(', leg ', ' leg '), window.round.replace('Last 16', 'Round of 16'));
    assert.equal(afterLeague, own.filter(m => m.date < day).length);
    assert.ok(own.every(m => Math.abs(Date.parse(day) - Date.parse(m.date)) >= 2 * 86400000));
    if (i < played.length) {
      const m = played[i];
      assert.deepEqual([m.opponent, m.after, m.date, m.home, m.score],
        [opponent, afterLeague, dateLabel, match.home, match.goalsFor + '-' + match.goalsAgainst]);
    } else assert.equal(afterLeague, 34);
    if (year === 2019 && i >= 8) {
      assert.ok(['Quarter-final', 'Semi-final', 'Final'].includes(round));
      assert.equal(match.home, undefined);
      if (round !== 'Final') assert.equal(match.neutral, true);
      const gameData = row.clubCupRun.matches[i - 6];
      assert.equal(gameData.leg, 1);
      assert.ok(gameData.decidedBy && gameData.decidedBy !== 'awayGoals');
      const steps = game.savedCupSteps(state, row, run, i);
      if (gameData.afterExtraTime || gameData.decidedBy === 'penalties') {
        assert.ok(steps.length >= 2);
        assert.deepEqual(steps.filter(step => !step.shootout).at(-1).score, [match.goalsFor, match.goalsAgainst]);
        counts.replays++;
      } else {
        // With only a regulation score the existing reader has no event
        // record. Never invent a kickoff, a scorer or a penalty sequence.
        assert.equal(gameData.decidedBy, 'aggregate');
        assert.deepEqual(steps, []);
        assert.deepEqual([gameData.aggFor, gameData.aggAgainst], [match.goalsFor, match.goalsAgainst]);
      }
      counts.lisbon++;
    }
    if (round === 'Final') counts.finals[year]++;
  }
  counts.groups++;
  counts.shown += played.length;
  counts.matches += matches.length;
}

export async function verifyEurope2018(game, { sign, begin, seed, reload }, browser) {
  const { E } = game;
  const cases = {};
  const counts = { seasons: 0, paths: 0, groups: 0, shown: 0, matches: 0, both: 0, lisbon: 0, replays: 0,
    finals: { 2018: 0, 2019: 0 }, reloads: 0 };
  const graduate = sign('Werder Bremen', 2000, 13);
  function play(input, expected) {
    const { currentClub: club } = input;
    let state = begin(input);
    const { year, germanGroupStatus } = state.pendingPlayedLeague.ledger;
    assert.equal(germanGroupStatus, expected ? 'groups' : 'out', club + ' ' + year);
    assert.equal(E.readPendingPlayedLeague({ ...state, germanEuropeThrough: undefined }), null);
    assert.equal(E.readPendingPlayedLeague({ ...state, europeanKnockoutRules: undefined }), null);
    const missing = structuredClone(state);
    delete missing.pendingPlayedLeague.ledger.germanGroupStatus;
    assert.equal(E.readPendingPlayedLeague(missing), null);
    const altered = structuredClone(state);
    altered.pendingPlayedLeague.ledger.germanGroupStatus = expected ? 'out' : 'groups';
    assert.equal(E.readPendingPlayedLeague(altered), null);
    const windows = data[year].windows.slice(0, 6).map(r => ({ ...r, days: r.dates }));
    let played = [], other = [], table;
    let finished = false;
    for (let i = 0; i < 108; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v, [club, year, i].join(' '));
      const c = E.pokalMatchView(state);
      const report = v.europeanProgress;
      if (expected) {
        checkDates(club, v.groupWindows, windows);
        const through = v.groupWindows.filter(w => w.afterLeague <= v.roundsPlayed).length;
        checkStandings(club, report, through);
        const visible = report.games.filter(g => g.score);
        assert.deepEqual(visible.slice(0, played.length), played);
        assert.deepEqual(report.group.results.slice(0, other.length), other);
        assert.ok(visible.every(g => g.after <= v.roundsPlayed && g.after < 34));
        assert.ok(report.games.slice(visible.length).every(g => !g.score && !g.decision));
        played = visible;
        other = report.group.results;
        if (through < 6) {
          assert.equal(report.games.length, 6);
          assert.equal(report.place, undefined);
        } else {
          assert.equal(report.games.length, played.length + Number(!report.out));
          if (table) assert.deepEqual(report.group.table, table);
          table = report.group.table;
        }
        if (!c && !v.pending) {
          if (year === 2018 && through === 3 && club === 'Hoffenheim') cases.hoffenheim18 ??= state;
          if (year === 2019 && played.length === 7 && report.games.at(-1).date === '7-8 Aug 2020'
            && v.roundsPlayed === 34) cases.restart20 ??= state;
        }
      } else {
        assert.equal(report, undefined);
        assert.equal(v.groupWindows, undefined);
      }
      let action;
      if (c) action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
      else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
      else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
      else if (v.state === 'finished') {
        action = { kind: 'finish' };
        seed(15);
      } else action = { kind: 'round' };
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state, [club, year, action.kind].join(' '));
      state = reload(next);
      counts.reloads++;
      if (action.kind === 'finish') { finished = true; break; }
    }
    assert.ok(finished);
    checkArchive(game, state, played, other, table, counts);
    counts.seasons++;
  }
  for (const year of [2018, 2019]) {
    const entrants = Object.keys(data[year].windows[0].actual);
    assert.equal(entrants.length, 4);
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    for (const club of fields[year].clubs) {
      const base = { ...graduate, seasons, currentClub: club, germanLeagueThrough: 2021,
        germanPokalThrough: 2021, germanEuropeThrough: 2019 };
      counts.paths += checkPots(game, year, club);
      play(base, entrants.includes(club));
      // Give every membership a simulated previous finish in second.
      const prior = { ...seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
        leagueSize: 18, leagueFinish: 2, leagueTitle: false };
      play({ ...base, currentClubTier: 1, age: 23, overall: 92, seasons: [prior] }, true);
    }
    console.log('European seasons', year, JSON.stringify(counts));
  }
  assert.equal(counts.seasons, 72);
  assert.equal(counts.groups, 44);
  assert.equal(counts.paths, 9252);
  assert.ok(counts.finals[2018] && counts.finals[2019]);
  assert.ok(counts.both >= 2 && counts.lisbon && counts.replays);
  assert.deepEqual(Object.keys(cases).sort(), ['hoffenheim18', 'restart20']);
  verifyEuropeanHistory(game, { sign, reload, seed });
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}

// Carry the same academy players over both boundaries. Check all
// historical calendars again after every summer, including August 2020.
function verifyEuropeanHistory(game, { sign, reload, seed }) {
  const entries = new Set();
  let groups = 0;
  verifyPokalHistory(game, {
    seed,
    sign: (club, year, age, flags) => sign(club, year, age, { ...flags, germanEuropeThrough: 2019 }),
    reload(career) {
      const state = reload(career);
      const ledger = state.pendingPlayedLeague?.ledger;
      if (ledger && [2018, 2019].includes(ledger.year)) {
        assert.ok(['groups', 'out'].includes(ledger.germanGroupStatus));
        const key = ledger.club + ' ' + ledger.year;
        if (!entries.has(key) && ledger.germanGroupStatus === 'groups') groups++;
        entries.add(key);
      }
      return state;
    },
  });
  assert.equal(entries.size, 8);
  assert.ok(groups > 0);
  console.log('Direct-entry history', entries.size, 'seasons and', groups, 'group entries');
}
