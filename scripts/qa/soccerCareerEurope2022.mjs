// Replay the 2022 and 2023 fields from opening day through the final table.
// Never include browser-only saves in the historical comparison.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDates, checkStandings } from './soccerCareerGermanSeason.mjs';
import { checkLeague } from './soccerCareerGermanLater.mjs';
import { checkArchive, checkPots } from './soccerCareerEurope2018.mjs';
import { verifyPokalHistory } from './soccerCareerPokal2018.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const editions = [2022, 2023];

function career(graduate, year, club) {
  const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
  return { ...graduate, seasons, currentClub: club, germanLeagueThrough: 2021,
    germanPokalThrough: 2021, germanEurope2020: 1 };
}

export function choose(seed, view, cup, kind) {
  if (cup) return { kind: 'pokal', fixture: cup.fixture, step: cup.step === 'ready' ? 'sim' : 'confirm' };
  if (view.pending) return { kind: 'goal', id: view.pending.id, choice: 'fast' };
  if (view.tiebreak) return { kind: 'tiebreak', id: view.tiebreak.id };
  if (view.state === 'finished') {
    seed(15);
    return { kind: 'finish' };
  }
  return { kind };
}

export function checkPreviousCalendars(game, { sign, begin, seed, reload }, years = editions) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  for (const year of years) {
    for (const club of game.historicalBundesligaMembers(year, 'Bayern Munich')) {
      let state = begin(career(graduate, year, club));
      for (let i = 0; i < 108; i++) {
        const view = E.readPendingPlayedLeague(state);
        assert.ok(view, year + ' ' + club);
        assert.equal(state.pendingPlayedLeague.ledger.germanCalendar, undefined);
        const action = choose(seed, view, E.pokalMatchView(state), 'round');
        const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
        assert.ok(next !== state, club);
        state = reload(next);
        if (action.kind === 'finish') break;
      }
      const row = state.seasons.at(-1);
      assert.equal(row.year, year);
      assert.equal(E.readCareerPlayedLeague(row).rounds.length, 34);
    }
    console.log('Previous calendars', year, '18 clubs');
  }
}

const fields = read('src/data/bundesligaFixtures2022.json');
const source = read('scripts/data/germanLeague2022.json');
const archive = read('scripts/data/germanCalendars2022.json');
const delayed = {
  'Bayern Munich': { '2024-01-24': 'bayern24' },
  'Union Berlin': { '2024-01-24': 'unionJan24', '2024-02-07': 'unionFeb24' },
  Mainz: { '2024-02-07': 'mainz24' },
};

function checkCup(game, initial, opening, counts) {
  const { year, club } = initial;
  const field = fields[year];
  assert.equal(opening.date, field.cup[field.clubs.indexOf(club)]);
  const moved = game.playedPokalOpening(initial, true, 2022, 1);
  assert.equal(moved.opponent, opening.opponent);
  assert.equal(moved.afterLeague, year === 2022 ? 4 : 5);
  if (['Bayern Munich', 'Leipzig'].includes(club)) assert.deepEqual(moved, opening);
  else {
    assert.equal(moved.movedForSupercup, true);
    assert.equal(moved.date, year === 2022 ? '2022-08-31' : '2023-09-27');
  }
  // Try every special pairing as both an exact match and a different draw.
  for (const slot of archive[year].cup) {
    if (slot.pair && !slot.pair.includes(club)) continue;
    const opponent = slot.pair?.find(c => c !== club);
    const match = game.pokalWindow(slot.round - 1, opening, opponent);
    assert.equal(match.after, slot.exceptions[club] ?? slot.afterLeague);
    assert.equal(match.day, slot.dates[0]);
    if (slot.pair) {
      const regular = archive[year].cup.find(w => w.round === slot.round && !w.pair);
      const other = game.pokalWindow(slot.round - 1, opening, 'Other opponent');
      assert.equal(other.day, regular.dates[0]);
      assert.notEqual(other.day, match.day);
      counts.special++;
    }
  }
}

function checkCalendar(game, state, ties, snapshots) {
  const row = state.seasons.at(-1);
  const { year, club } = row;
  const ledger = game.E.readCareerPlayedLeague(row);
  const view = game.league.playedLeagueView(ledger);
  const exception = source.find(s => s.year === year).exceptions.find(e => e.club === club);
  checkLeague(view, fields[year], club, exception);
  const own = view.rounds.flatMap(r => r.matches).filter(m => [m.home, m.away].includes(club));
  assert.deepEqual(own.filter(m => m.rescheduled).map(m => [m.sourceRound, m.date, m.round]), exception?.delayed ?? []);
  const entries = game.cupCalendar(game.savedSeasonCompetitions(state, row), 34);
  const cups = entries.filter(g => g.competition === 'domestic');
  const europe = entries.filter(g => g.competition === 'club');
  const day = g => g.match.germanWindowDay ?? g.match.pokalOpening?.date;
  assert.deepEqual(cups.map(g => [g.match.opponent, g.afterLeague, g.dateLabel]), ties);
  const dates = entries.filter(g => ['domestic', 'club'].includes(g.competition)).map(day);
  for (const [i, date] of dates.entries()) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    if (i) assert.ok(Date.parse(date) - Date.parse(dates[i - 1]) >= 2 * 86400000, club + ' ' + date);
    assert.ok(own.every(m => Math.abs(Date.parse(m.date) - Date.parse(date)) >= 2 * 86400000), club + ' ' + date);
  }
  for (const tie of cups) assert.equal(tie.afterLeague, own.filter(m => m.date < day(tie)).length);
  for (const [n, pending, shown] of snapshots) {
    const before = pending === undefined ? null : day(cups[pending]);
    const visible = europe.filter(g => g.afterLeague <= n && g.afterLeague < 34 && (!before || day(g) < before));
    assert.equal(shown, visible.length, [year, club, n, before].join(' '));
  }
  for (const m of row.clubCupRun?.matches ?? []) assert.notEqual(m.decidedBy, 'awayGoals');
}

export async function verifyEurope2022(game, { sign, begin, seed, reload }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const cases = {};
  const counts = { groups: 0, shown: 0, matches: 0, both: 0, finals: { 2022: 0, 2023: 0 },
    special: 0, paths: 0, seasons: 0, reloads: 0 };

  function play(year, club, runnerUp) {
    const entrants = Object.keys(archive[year].windows[0].actual);
    assert.equal(entrants.length, year === 2022 ? 5 : 4);
    const expected = runnerUp || entrants.includes(club);
    const input = { ...career(graduate, year, club), germanCalendar2022: 1 };
    const prior = { ...input.seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    let state = begin(runnerUp ? { ...input, age: 23, overall: 92, currentClubTier: 1, seasons: [prior] } : input);
    const ledger = state.pendingPlayedLeague.ledger;
    assert.equal(ledger.germanCalendar, 'bundesliga-pokal-v1');
    assert.equal(ledger.germanGroupStatus, expected ? 'groups' : 'out');
    assert.equal(E.readPendingPlayedLeague({ ...state, germanCalendar2022: undefined }), null);
    for (const status of [undefined, expected ? 'out' : 'groups']) {
      const edited = structuredClone(state);
      edited.pendingPlayedLeague.ledger.germanGroupStatus = status;
      assert.equal(E.readPendingPlayedLeague(edited), null);
    }
    if (!runnerUp) checkCup(game, ledger, state.pendingPlayedLeague.pokal.opening, counts);
    const windows = archive[year].windows.slice(0, 6).map(w => ({ ...w, days: w.dates }));
    const snapshots = [], ties = [];
    let played = [], other = [], table;
    for (let i = 0; i < 108; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v, [year, club, runnerUp, i].join(' '));
      const c = E.pokalMatchView(state);
      const progress = v.europeanProgress;
      if (expected) {
        checkDates(club, v.groupWindows, windows);
        const through = v.groupWindows.filter(w => w.afterLeague <= v.roundsPlayed
          && (!c?.opening || w.day < c.opening.date)).length;
        checkStandings(club, progress, through);
        const visible = progress.games.filter(g => g.score);
        assert.deepEqual(visible.slice(0, played.length), played);
        assert.deepEqual(progress.group.results.slice(0, other.length), other);
        assert.ok(progress.games.slice(visible.length).every(g => !g.score && !g.decision));
        played = visible;
        other = progress.group.results;
        if (through < 6) {
          assert.equal(progress.games.length, 6);
          assert.equal(progress.place, undefined);
        } else {
          if (table) assert.deepEqual(progress.group.table, table);
          table = progress.group.table;
          assert.equal(progress.games.length, played.length + Number(!progress.out));
        }
      } else {
        assert.equal(progress, undefined);
        assert.equal(v.groupWindows, undefined);
      }
      if (c?.step === 'ready') ties.push([c.opponent, v.roundsPlayed, c.window ?? game.pokalDateText(c.opening)]);
      if (!c && !v.pending && v.nextOwn?.rescheduled && !runnerUp) {
        const name = delayed[club][v.nextOwn.date];
        assert.ok(name && !cases[name]);
        cases[name] = state;
      }
      snapshots.push([v.roundsPlayed, c ? ties.length - 1 : undefined, played.length]);
      const action = choose(seed, v, c, 'round');
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state, [year, club, runnerUp, action.kind].join(' '));
      state = reload(next);
      counts.reloads++;
      if (action.kind === 'finish') break;
    }
    assert.equal(state.seasons.at(-1).year, year);
    checkArchive(game, state, played, other, table, counts);
    checkCalendar(game, state, ties, snapshots);
    counts.seasons++;
  }
  for (const year of editions) {
    for (const club of fields[year].clubs) {
      counts.paths += checkPots(game, year, club);
      play(year, club, false);
      play(year, club, true);
    }
    console.log('Final group calendar', year, JSON.stringify(counts));
  }
  assert.equal(counts.seasons, 72);
  assert.equal(counts.groups, 45);
  assert.equal(counts.paths, 9427);
  assert.equal(counts.special, 7);
  assert.ok(counts.finals[2022] && counts.finals[2023]);
  assert.deepEqual(Object.keys(cases).sort(), ['bayern24', 'mainz24', 'unionFeb24', 'unionJan24']);
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
  verifyPokalHistory(game, {
    seed, reload,
    sign: (club, year, age, flags) => sign(club, year, age, {
      ...flags, germanEuropeThrough: 2019, germanEurope2020: 1, germanCalendar2022: 1,
    }),
  }, true);
}
