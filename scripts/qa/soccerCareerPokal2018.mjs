// Replay all 72 Bundesliga memberships and the draws that exercise
// postponed ties. The generated runtime windows are not the reference.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewGermanHistory } from './soccerCareerGermanSeason.mjs';
import { checkLeague } from './soccerCareerGermanLater.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const fields = read('src/data/bundesligaFixtures2018.json');
const windows = read('scripts/data/germanCup2018.json');
const postponed = {
  '2021-01-12': 'leverkusen21',
  '2021-01-13': 'kiel21',
  '2021-04-07': 'regensburg21',
};
const conflicts = {
  2018: ['april', '2019-04-20'],
  2020: ['may', '2021-05-18'],
};
const special = [
  [2020, 'Hertha Berlin', 33], [2020, 'Schalke 04', 1],
  [2018, 'Frankfurt', 0], [2018, 'Wolfsburg', 6],
  [2019, 'Frankfurt', 0], [2019, 'Leverkusen', 4], [2021, 'Leipzig', 7],
  [2020, 'Bayern Munich', 2], [2020, 'Leverkusen', 28], [2020, 'Frankfurt', 42],
  [2020, 'Werder Bremen', 3],
];

function dates(year, club, opponent, round) {
  const list = windows[year].filter(row => row.round === round);
  for (const row of list) {
    const i = row.delayed?.findIndex(pair => pair.includes(club) && pair.includes(opponent));
    if (i >= 0) return [row.dates[i]];
  }
  return list.find(row => !row.delayed).dates;
}

function label(days) {
  const month = d => new Date(d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const a = days[0], b = days.at(-1);
  return Number(a.slice(-2)) + (month(a) === month(b) ? '' : ' ' + month(a))
    + (a === b ? '' : '-' + Number(b.slice(-2))) + ' ' + month(b) + ' ' + b.slice(0, 4);
}

function checkDraw(game, row, league, view, observed, counters) {
  const { club, year } = row;
  const draw = game.readPokalBracket(row);
  assert.equal(draw.flat().length, 63);
  const reference = structuredClone(fields[year]);
  const conflict = windows[year].find(r => r.conflicts.length);
  let changed = false;
  if (conflict) {
    const [[original, home, away]] = conflict.conflicts;
    const [move, target] = conflicts[year];
    changed = draw[conflict.round - 1].some(m => m.teams.includes(home) || m.teams.includes(away));
    assert.equal(league.germanCupMoves, changed ? move : undefined);
    const altered = structuredClone(row);
    altered.playedLeague.germanCupMoves = changed ? undefined : move;
    assert.equal(game.readPokalBracket(altered), null);
    if (changed) {
      const match = reference.rounds.flat().find(([day, h, a]) => day === original
        && reference.clubs[h] === home && reference.clubs[a] === away);
      match[0] = target;
      counters[move]++;
    } else counters.unchanged++;
  }
  const fixtures = view.rounds.flatMap(r => r.matches);
  assert.equal(fixtures.filter(m => m.movedForPokal).length, Number(changed));
  checkLeague(view, reference, club);
  const datesByTeam = new Map(reference.clubs.map(team => [team,
    fixtures.filter(m => m.home === team || m.away === team).map(m => m.date)]));
  for (const [i, ties] of draw.entries()) {
    if (!i) continue;
    for (const { teams: [a, b] } of ties) {
      const when = dates(year, a, b, i + 1);
      for (const team of [a, b]) {
        for (const day of datesByTeam.get(team) ?? []) {
          assert.ok(when.every(d => Math.abs(Date.parse(day) - Date.parse(d)) >= 2 * 86400000),
            [team, day, when].join(' '));
        }
      }
    }
  }
  for (const [i, match] of observed.entries()) {
    if (!i) continue;
    const days = dates(year, club, match.opponent, i + 1);
    assert.equal(match.window, label(days));
    assert.equal(match.after, datesByTeam.get(club).filter(d => d < days[0]).length);
  }
  counters.seasons++;
  counters.league += fixtures.length;
  counters.cup += observed.length;
  counters.field += draw.flat().length;
}

function checkHistory(game, state, row, view, observed) {
  const entries = game.savedSeasonCompetitions(state, row);
  const matches = game.cupCalendar(entries, 34).filter(g => g.competition === 'domestic');
  assert.equal(matches.length, observed.length);
  for (const [index, m] of matches.entries()) {
    const actual = observed[index];
    assert.deepEqual([m.afterLeague, m.dateLabel, m.match.opponent],
      [actual.after, actual.window, actual.opponent]);
    assert.equal(row.cupRun.pokal.calls[index].afterLeague, actual.after);
    if (index) assert.equal(m.match.germanWindowDay, dates(row.year, row.club, actual.opponent, index + 1)[0]);
  }
  const stale = structuredClone(row);
  stale.cupRun.pokal.calls.at(-1).afterLeague++;
  assert.equal(game.readPokalBracket(stale), null);
  const totals = entries.find(c => c.id === 'domestic').pokalTotals;
  const selected = (entries.find(c => c.id === 'club')?.matches ?? []).filter(m => m.playerGoals !== undefined);
  assert.equal(row.apps, view.stats.apps + totals.apps + selected.length);
  assert.equal(row.goals, view.stats.goals + totals.goals + selected.reduce((n, m) => n + m.playerGoals, 0));
  assert.equal(row.assists, view.stats.assists + totals.assists + (row.clubCupRun?.playerAssists ?? 0));
}

export async function verifyLaterPokal(game, { begin, sign, seed, reload }, browser = false) {
  const { E, league } = game;
  const bremen = sign('Werder Bremen', 2000, 13);
  const counters = { seasons: 0, league: 0, cup: 0, field: 0, april: 0, may: 0, unchanged: 0, reloads: 0, decisions: 0 };
  const cases = {};
  const all = Object.entries(fields).flatMap(([year, field]) => field.clubs.map(club => [Number(year), club]));
  async function run([year, club, example]) {
    const seasons = bremen.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    const input = { ...bremen, currentClub: club, seasons, germanLeagueThrough: 2021, germanPokalThrough: 2021,
      ...(example !== undefined && { playerName: 'Pro ' + example }) };
    let state = begin(input);
    const l = state.pendingPlayedLeague.ledger;
    assert.equal(l.germanCalendar, 'bundesliga-pokal-v1');
    assert.equal(l.germanGroupStatus, undefined);
    assert.equal(league.readPlayedLeague({ ...l, germanCalendar: 'bundesliga-v1' }), null);
    assert.equal(league.readPlayedLeague({ ...l, germanCupMoves: 'march' }), null);
    assert.equal(E.readPendingPlayedLeague({ ...state, germanPokalThrough: undefined }), null);
    const changedClub = structuredClone(state);
    changedClub.pendingPlayedLeague.pokal.opening.windowClub = 'Different';
    assert.equal(E.readPendingPlayedLeague(changedClub), null);
    const observed = [];
    let before, advertised;
    for (let i = 0; i < 100; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v, [year, club, example, i, 'lost checkpoint'].join(' '));
      const { ledger, pokal } = state.pendingPlayedLeague;
      const c = E.pokalMatchView(state);
      if (before) {
        assert.deepEqual(v.rounds.slice(0, before.length), before);
        before = undefined;
      }
      if (ledger.germanCupMoves && v.nextOwn?.movedForPokal && !c && !v.pending) {
        const when = ledger.germanCupMoves === 'may' ? 'may21' : 'april19';
        cases[when] ??= state;
      }
      let action;
      if (c) {
        if (c.step === 'ready') {
          const window = c.window ?? game.pokalDateText(c.opening);
          const index = observed.length;
          const after = v.roundsPlayed;
          if (index) {
            const days = dates(year, club, c.opponent, index + 1);
            assert.equal(window, label(days));
            assert.deepEqual(advertised, { round: c.round, opponent: c.opponent, window, afterLeague: after });
            if (postponed[days[0]]) cases[postponed[days[0]]] ??= state;
          }
          if (c.round === 'Final' && year === 2020) {
            assert.equal(c.leagueToPlay, true);
            if (club === 'Hertha Berlin') cases.hertha21 = state;
          }
          if (year === 2020 && club === 'Hertha Berlin' && c.round === 'Semi-final') {
            assert.equal(after, 28);
            cases.herthaSemi = state;
          }
          observed.push({ after, window, opponent: c.opponent });
          advertised = undefined;
        }
        assert.ok(['ready', 'result'].includes(c.step));
        action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
        assert.equal(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, { kind: 'round' }), state);
      } else {
        if (v.upcomingPokal?.window) {
          if (advertised) assert.deepEqual(v.upcomingPokal, advertised);
          advertised = v.upcomingPokal;
          assert.ok(advertised.afterLeague > v.roundsPlayed);
        }
        if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
        else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
        else if (v.state === 'finished') {
          seed(15);
          action = { kind: 'finish' };
        } else action = { kind: 'round' };
      }
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state, JSON.stringify([year, club, example, action]));
      const moves = next.pendingPlayedLeague?.ledger.germanCupMoves;
      if (moves && moves !== ledger.germanCupMoves) {
        if (c) assert.equal(c.step, 'result');
        before = v.rounds.slice(0, v.roundsPlayed);
        const stale = structuredClone(next);
        delete stale.pendingPlayedLeague.ledger.germanCupMoves;
        assert.equal(E.readPendingPlayedLeague(stale), null);
        assert.deepEqual(E.advanceCareerPlayedLeague(reload(state), E.FALLBACK_CLUBS, action), next);
        counters.decisions++;
      }
      if (c && c.step === 'ready') assert.equal(moves, ledger.germanCupMoves);
      if (c && c.step === 'result') assert.equal(pokal.calls.at(-1).afterLeague, v.roundsPlayed);
      state = reload(next);
      counters.reloads++;
      if (action.kind === 'finish') break;
    }
    const row = state.seasons.at(-1);
    const saved = E.readCareerPlayedLeague(row);
    assert.ok(saved, [club, year, example].join(' '));
    const view = league.playedLeagueView(saved);
    checkDraw(game, row, saved, view, observed, counters);
    checkHistory(game, state, row, view, observed);
    if (example !== undefined || counters.seasons % 18 === 11) {
      console.log('Pokal', year, club, example, JSON.stringify(counters));
    }
  }
  for (const input of special) await run(input);
  for (const key of [...Object.values(postponed), 'april19', 'may21', 'hertha21', 'herthaSemi']) assert.ok(cases[key], key);
  for (const input of all) await run(input);
  assert.equal(counters.seasons, 83);
  assert.equal(counters.league, 83 * 306);
  assert.equal(counters.field, 83 * 63);
  assert.ok(counters.april && counters.may && counters.unchanged);
  assert.equal(counters.decisions, counters.april + counters.may);
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}

// Start in the academy and keep the same unedited career through both
// calendar boundaries. Replay older years again after every summer.
export function verifyPokalHistory(game, { sign, seed, reload, inspectArchive }, through2023 = false, phase = false, through2025 = false) {
  const { E } = game;
  const clubs = E.FALLBACK_CLUBS;
  const inputs = { germanCupCalendarThrough: 2017, germanLeagueThrough: 2021, germanPokalThrough: 2021 };
  let checks = 0;
  const moves = [];
  for (const club of ['Bayern Munich', 'Dortmund', 'Leverkusen', 'Frankfurt']) {
    let state = sign(club, 2015, 16, inputs);
    const archive = [];
    assert.equal(state.seasons[0].year, 2015);
    for (let year = 2017; year <= (through2025 ? 2026 : phase ? 2025 : through2023 ? 2024 : 2022); year++) {
      const key = club + ' ' + year;
      assert.equal(state.currentClub, club);
      assert.equal(E.nextSeasonYear(state), year);
      seed(1388345438);
      state = reload(E.advanceProSeason(state, clubs, true, false, false, true));
      assert.equal(state.phase, 'played_league', key);
      const later = year >= 2018 && year <= (through2025 ? 2025 : phase ? 2024 : through2023 ? 2023 : 2021);
      const initial = state.pendingPlayedLeague.ledger;
      const opening = state.pendingPlayedLeague.pokal?.opening;
      if (through2023 && (year === 2022 || year === 2023)) {
        const qualified = !!state.pendingPlayedLeague.season.germanSupercup;
        const original = game.playedPokalOpening(initial, false, 2022, 1);
        assert.equal(opening.opponent, original.opponent);
        assert.equal(Boolean(opening.movedForSupercup), qualified && !original.afterLeague);
        if (opening.movedForSupercup) {
          moves.push(key);
          assert.equal(opening.date, year === 2022 ? '2022-08-31' : '2023-09-27');
          assert.equal(opening.afterLeague, year === 2022 ? 4 : 5);
        } else assert.deepEqual(opening, original);
      }
      assert.equal(initial.germanCalendar, later ? 'bundesliga-pokal-v1' : year === 2017 ? 'bundesliga-v1' : undefined);
      const ties = [];
      for (let i = 0; i < 90; i++) {
        const v = E.readPendingPlayedLeague(state);
        assert.ok(v, key);
        const c = E.pokalMatchView(state);
        let action;
        if (c) {
          if (c.step === 'ready') {
            ties.push([c.opponent, v.roundsPlayed, c.window ?? (c.opening && game.pokalDateText(c.opening))]);
          }
          action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
        } else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
        else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
        else if (v.state === 'finished') {
          seed(15);
          action = { kind: 'finish' };
        } else action = { kind: 'next-decision' };
        const next = E.advanceCareerPlayedLeague(state, clubs, action);
        assert.ok(next !== state, key + ' ' + action.kind);
        state = reload(next);
        if (action.kind === 'finish') break;
      }
      const row = state.seasons.at(-1);
      const saved = E.readCareerPlayedLeague(row);
      assert.equal(row.year, year);
      assert.equal(saved.rounds.length, 34);
      assert.equal(saved.edition, initial.edition);
      const calendar = game.cupCalendar(game.savedSeasonCompetitions(state, row), 34);
      const domestic = calendar.filter(m => m.competition === 'domestic');
      if (year === 2026) {
        // The modern simulation has no archived first-round draw or historical kickoff.
        assert.equal(game.readPokalBracket(row), null);
        assert.equal(row.cupRun.pokal, undefined);
        assert.equal(ties.length, 0);
        assert.ok(domestic.length > 0);
        assert.deepEqual(domestic.map(m => m.match.opponent), row.cupRun.stages.map(s =>
          s.stage === 'early' && row.cupRun.opening ? row.cupRun.opening.opp : s.opp ?? null));
      } else {
        assert.equal(game.readPokalBracket(row).flat().length, 63);
        assert.deepEqual(domestic.map(m => [m.match.opponent, m.afterLeague, m.dateLabel]), ties);
        assert.equal(row.cupRun.pokal.opening.windowClub, later ? club : undefined);
      }
      if (through2023 && (year === 2022 || year === 2023)) {
        assert.deepEqual(row.cupRun.pokal.opening, opening);
        assert.equal(domestic[0].afterLeague, opening.afterLeague);
      }
      archive.push({ year, saved, cup: row.cupRun, calendar });
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reload(reviewGermanHistory(E, state));
      }
      assert.equal(state.phase, 'playing', key);
      for (const past of archive) {
        const records = state.seasons.filter(s => s.year === past.year);
        assert.equal(records.length, 1);
        const [old] = records;
        assert.deepEqual(E.readCareerPlayedLeague(old), past.saved, key);
        assert.deepEqual(old.cupRun, past.cup, key);
        const savedCompetitions = game.savedSeasonCompetitions(state, old);
        assert.deepEqual(game.cupCalendar(savedCompetitions, 34), past.calendar, key);
        inspectArchive?.(old, savedCompetitions, year);
        checks++;
      }
      console.log(key, 'retained', archive.length, 'season records and', ties.length, 'cup dates');
    }
  }
  if (through2023) {
    assert.deepEqual(moves, ['Leverkusen 2022', 'Leverkusen 2023']);
    console.log('Simulated Supercup postponements', JSON.stringify(moves));
    if (through2025) assert.equal(checks, 220);
    else if (phase) assert.equal(checks, 180);
    else assert.equal(checks, 144);
  } else assert.equal(checks, 84);
  console.log('Pokal boundary history comparisons', checks);
}
