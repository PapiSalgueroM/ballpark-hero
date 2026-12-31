// Check the league, domestic cup and Champions League on a single clock.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDates, checkStandings } from './soccerCareerGermanSeason.mjs';
import { checkArchive, checkPots } from './soccerCareerEurope2018.mjs';
import { verifyPokalHistory } from './soccerCareerPokal2018.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const data = read('scripts/data/germanEuropeanWindows2018.json');
const fields = read('src/data/bundesligaFixtures2018.json');
const dayOf = g => g.match.germanWindowDay ?? g.match.pokalOpening?.date;

// These are real draws in the simulation. Bremen draws the delayed tie
// twice but reaches the European quarter-finals in just one of them.
const special = [
  [2020, 'Werder Bremen', 20], [2020, 'Werder Bremen', 374], [2020, 'Schalke 04', 91],
  [2020, 'Hertha Berlin', 42], [2021, 'Mainz', 6], [2021, 'Augsburg', 20],
];

export function compareTimeline(game, state, ties, snapshots, counts) {
  const row = state.seasons.at(-1);
  const { year, club } = row;
  const ledger = game.E.readCareerPlayedLeague(row);
  const matches = game.cupCalendar(game.savedSeasonCompetitions(state, row), 34);
  const cups = matches.filter(g => g.competition === 'domestic');
  const europe = matches.filter(g => g.competition === 'club');
  const league = game.league.playedLeagueView(ledger).rounds.flatMap(r => r.matches);
  const own = league.filter(m => [m.home, m.away].includes(club));
  assert.equal(league.length, 306);
  assert.equal(own.length, 34);
  assert.deepEqual(cups.map(g => [g.match.opponent, g.afterLeague, g.dateLabel]), ties);
  const dates = matches.filter(g => ['domestic', 'club'].includes(g.competition)).map(dayOf);
  assert.deepEqual(dates, [...dates].sort());
  for (const d of dates) {
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(own.every(m => Math.abs(Date.parse(m.date) - Date.parse(d)) >= 2 * 86400000), club + ' ' + d);
  }
  for (let i = 1; i < dates.length; i++) assert.ok(Date.parse(dates[i]) - Date.parse(dates[i - 1]) >= 2 * 86400000);
  for (const tie of cups) assert.equal(tie.afterLeague, own.filter(m => m.date < dayOf(tie)).length);
  for (const g of europe) assert.notEqual(dayOf(g), '2021-12-09');
  if (year === 2020 && club === 'Schalke 04') {
    assert.equal(dayOf(cups[0]), europe.length ? '2020-11-02' : '2020-11-03');
    assert.equal(!!cups[0].match.pokalOpening.movedForGroups, !!europe.length);
    if (europe.length) assert.equal(dayOf(europe[2]), '2020-11-04');
  }
  const bremen = year === 2020 && club === 'Werder Bremen' && cups[3]?.match.opponent === 'Jahn Regensburg';
  const berlin = year === 2020 && club === 'Hertha Berlin';
  const april = year === 2021 && ['Augsburg', 'Mainz'].includes(club);
  const moved = !!((bremen || april) && europe[8] || berlin && europe[10]);
  assert.equal(!!ledger.germanEuropeanMove, moved);
  if (bremen) {
    assert.equal(dayOf(cups[3]), moved ? '2021-04-08' : '2021-04-07');
    if (moved) assert.equal(dayOf(europe[8]), '2021-04-06');
    counts.bremen.push(moved);
  }
  const changes = league.filter(m => m.movedForGroups);
  assert.deepEqual(changes.map(m => m.date), moved && !bremen ? [berlin ? '2021-05-07' : '2022-04-07'] : []);
  if (berlin || april) {
    const original = berlin ? '2021-05-06' : '2022-04-06';
    assert.equal(own.some(g => g.date === original), !moved);
    if (moved) assert.equal(dayOf(europe[berlin ? 11 : 8]), berlin ? '2021-05-05' : '2022-04-05');
  }
  if (moved) {
    counts.moves.add(club);
    const edited = structuredClone(row);
    delete edited.playedLeague.germanEuropeanMove;
    assert.equal(game.E.readCareerPlayedLeague(edited), null);
  }
  // Compare each screen to the final calendar, even when two European
  // legs fall between the same two league games. A result in the
  // domestic match panel is still awaiting the player's confirmation.
  for (const [n, pending, shown, rescheduled] of snapshots) {
    const before = pending === undefined ? null : dayOf(cups[pending]);
    const due = europe.filter(g => g.afterLeague <= n && g.afterLeague < 34);
    const visible = due.filter(g => !before || dayOf(g) < before);
    assert.equal(shown, visible.length, [year, club, state.playerName, n, before].join(' '));
    assert.equal(rescheduled, moved && shown >= (berlin ? 10 : 8));
    if (visible.length < due.length) counts.withheld++;
  }
  for (const m of row.clubCupRun?.matches ?? []) {
    if (m.round === 'Final') assert.equal(m.leg, 1);
    if (m.decidedBy === 'awayGoals') {
      assert.equal(year, 2020);
      assert.equal(m.leg, 2);
      counts.away++;
    }
  }
}

export async function verifyEurope2020(game, { sign, begin, seed, reload }, browser) {
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const cases = {};
  const counts = { seasons: 0, paths: 0, groups: 0, shown: 0, matches: 0, both: 0, finals: { 2020: 0, 2021: 0 },
    moves: new Set(), bremen: [], away: 0, withheld: 0, reloads: 0 };
  function actionFor(c, v, kind) {
    if (c) return { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
    if (v.pending) return { kind: 'goal', id: v.pending.id, choice: 'fast' };
    if (v.tiebreak) return { kind: 'tiebreak', id: v.tiebreak.id };
    if (v.state === 'finished') {
      seed(15);
      return { kind: 'finish' };
    }
    return { kind };
  }
  function compareSkip(input, completed) {
    let state = begin(input);
    for (let i = 0; i < 108; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v);
      const action = actionFor(E.pokalMatchView(state), v, 'next-decision');
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state, input.playerName + ' ' + action.kind);
      state = reload(next);
      if (action.kind === 'finish') {
        assert.deepEqual(state.seasons.at(-1), completed);
        return;
      }
    }
    assert.fail('Skipping did not finish the season');
  }
  function play(year, club, runnerUp, n) {
    const entrants = Object.keys(data[year].windows[0].actual);
    assert.equal(entrants.length, 4);
    const expected = runnerUp || entrants.includes(club);
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    const prior = { ...seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    const input = { ...graduate, seasons, currentClub: club, germanLeagueThrough: 2021, germanPokalThrough: 2021,
      germanEurope2020: 1, ...(n !== undefined && { playerName: 'Pro ' + n }),
      ...(runnerUp && { age: 23, overall: 92, currentClubTier: 1, seasons: [prior] }) };
    let state = begin(input);
    assert.equal(state.pendingPlayedLeague.ledger.germanGroupStatus, expected ? 'groups' : 'out');
    assert.equal(E.readPendingPlayedLeague({ ...state, germanEurope2020: undefined }), null);
    for (const status of [undefined, expected ? 'out' : 'groups']) {
      const edited = structuredClone(state);
      edited.pendingPlayedLeague.ledger.germanGroupStatus = status;
      assert.equal(E.readPendingPlayedLeague(edited), null);
    }
    const windows = data[year].windows.slice(0, 6).map(w => ({ ...w, days: w.dates.slice(0, 2) }));
    const snapshots = [], ties = [];
    let played = [], other = [], table;
    for (let i = 0; i < 108; i++) {
      const v = E.readPendingPlayedLeague(state);
      assert.ok(v, [year, club, n, i].join(' '));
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
      if (c?.step === 'ready') {
        ties.push([c.opponent, v.roundsPlayed, c.window ?? game.pokalDateText(c.opening)]);
        if (n === 91 && ties.length === 1) cases.schalke20 = state;
        if (n === 374 && ties.length === 4) cases.bremen21 = state;
        if (n === 6 && ties.length === 4) cases.mainz22 = state;
      }
      snapshots.push([v.roundsPlayed, c ? ties.length - 1 : undefined, played.length,
        !!state.pendingPlayedLeague.ledger.germanEuropeanMove]);
      const action = actionFor(c, v, 'round');
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.ok(next !== state, [year, club, n, action.kind].join(' '));
      state = reload(next);
      counts.reloads++;
      if (action.kind === 'finish') break;
    }
    assert.equal(state.seasons.at(-1).year, year);
    checkArchive(game, state, played, other, table, counts);
    compareTimeline(game, state, ties, snapshots, counts);
    if (n !== undefined) compareSkip(input, state.seasons.at(-1));
    counts.seasons++;
  }
  for (const [year, club, n] of special) play(year, club, true, n);
  assert.deepEqual(Object.keys(cases).sort(), ['bremen21', 'mainz22', 'schalke20']);
  assert.deepEqual(counts.bremen, [false, true]);
  console.log('Identical matchday and next-decision seasons', special.length);
  assert.deepEqual(counts.moves, new Set(['Werder Bremen', 'Hertha Berlin', 'Augsburg', 'Mainz']));
  assert.ok(counts.withheld);
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
  for (const year of [2020, 2021]) {
    for (const club of fields[year].clubs) {
      counts.paths += checkPots(game, year, club);
      play(year, club, false);
      play(year, club, true);
    }
    console.log('European calendar', year, JSON.stringify({ ...counts, moves: [...counts.moves] }));
  }
  assert.equal(counts.seasons, 78);
  assert.equal(counts.groups, 50);
  assert.equal(counts.paths, 8828);
  console.log('Reloads', counts.reloads, 'hidden until confirmed', counts.withheld, '2020-21 away goal decisions', counts.away);
  assert.ok(counts.finals[2020] && counts.finals[2021]);
  assert.ok(counts.away > 0);
  verifyPokalHistory(game, {
    seed, reload,
    sign: (club, year, age, flags) => sign(club, year, age, { ...flags, germanEuropeThrough: 2019, germanEurope2020: 1 }),
  });
}
