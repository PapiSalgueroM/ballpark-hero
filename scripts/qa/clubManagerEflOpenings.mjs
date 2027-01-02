// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --efl-openings
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

export function checkEflOpenings({ game, storage, reopen, hash }) {
  const { cm } = game, seed = 143;
  const rules = { ...historicalRules, historicalEnglishPyramid: 1, historicalEfl: 1,
    academyNameRules: 1, openingEnglishSeed: seed, playerDestinations: 1, deadlineHistory: 1,
    exactSaleBalance: 1, exactTransferCosts: 1 };
  const field = cm.openingEnglishField('era2020', 1);
  const clubs = new Set(Object.values(field).flat());
  assert.equal(clubs.size, 92);
  const report = { reloads: 0, peakChars: 0, jobs: 0, matches: 0, transfers: 0 };
  const fingerprint = s => hash([s.historicalEfl, s.leagueOverrides, s.calendar, s.world, s.pairResults,
    s.clubStrengths, s.squad.map(p => [p.id, p.name, p.worldRosterKey]), s.table, s.cupBracket]);
  const reload = s => {
    const stamp = fingerprint(s);
    const restored = reopen(s, report);
    assert.equal(fingerprint(restored), stamp, s.clubName);
    return restored;
  };
  const random = Math.random, clock = Date.now;
  try {
    for (const [id, members] of Object.entries(field)) {
      const board = cm.englishOpeningBoard('era2020', seed, id);
      const generated = id !== 'premier2020';
      const rounds = generated ? 46 : 38;
      for (const club of members) {
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        let tick = Date.UTC(2026, 7, 1);
        Date.now = () => tick++;
        Math.random = game.keyedRng('efl-opening|' + club);
        const start = cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, rules);
        let s = reload(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: 1 })));
        assert.equal(cm.careerLeagueOf(s).id, id);
        assert.deepEqual(s.leagueOverrides, field);
        assert.equal(s.calendar.filter(e => e.type === 'league').length, rounds);
        assert.equal(game.entryDatesOf(s).length, s.calendar.length);
        assert.equal(game.entryDatesOf(s)[0].m, 9);
        assert.equal(cm.careerPlace(s)?.home, ['Newport County', 'Swansea City', 'Cardiff City'].includes(club) ? 'Wales' : 'England');
        if (generated) {
          const suffix = id === 'championship2020' ? ' (EFL)' : ' (Simulated)';
          assert.equal(s.squad.length, 24, club);
          assert.equal(new Set(s.squad.map(p => p.worldRosterKey)).size, 24);
          assert.ok(s.squad.every(p => p.generated && p.name.endsWith(suffix) && p.nation && p.worldRosterKey), club);
          const expected = board.get(club);
          assert.equal(s.clubStrengths[club], expected.rating);
          assert.equal(cm.seasonExpectation(s, cm.eraClubDefFor(club, s.eraId, s)), expected.rank);
        }
        const market = cm.marketForScreen(s);
        assert.ok(!market.some(p => p.club === club));
        const lower = market.filter(p => field.leagueOne2020.includes(p.club) || field.leagueTwo2020.includes(p.club));
        assert.equal(lower.length, 24 * (id.startsWith('league') ? 47 : 48), club);
        assert.equal(new Set(lower.map(p => p.worldRosterKey)).size, lower.length);
        const cup = s.cupBracket.flatMap(t => [t.home, t.away]);
        assert.equal(new Set(cup).size, 16);
        assert.equal(cup.filter(c => c === club).length, 1);
        assert.ok(cup.every(c => clubs.has(c)));
        report.jobs++;
        if (!['Everton', 'Sheffield Wednesday', 'Hull City', 'Newport County'].includes(club)) continue;
        const card = lower.find(p => !cm.doorRefusal(s, p, 'buy') && cm.listedTransferAsk(p) <= s.budget
          && cm.wageBill(s) + cm.wageFor(p) <= cm.wageCapOf(s));
        assert.ok(card, club);
        assert.equal(cm.buyPlayer(s, { ...card, price: 0 }), null);
        assert.equal(cm.buyPlayer(s, { ...card, club: 'Arsenal' }), null);
        const cost = cm.listedTransferAsk(card);
        const bought = reload(cm.buyPlayer(s, card));
        assert.equal(bought.budget, Math.round((s.budget - cost) * 100) / 100);
        const owned = p => p.worldRosterKey === card.worldRosterKey;
        assert.equal(bought.squad.filter(owned).length, 1);
        assert.ok(!cm.worldRosterFor(bought, card.club).some(owned));
        assert.ok(!cm.marketForScreen(bought).some(owned));
        assert.equal(cm.buyPlayer(bought, card), null);
        report.transfers++;
        s = game.turnOnNoSack(bought);
        for (let i = 0; i < 120 && !s.table.every(t => t.w + t.d + t.l === rounds); i++) {
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          assert.ok(!turn.blocked, turn.blocked);
          s = turn.state;
          if (turn.kind !== 'match') continue;
          report.matches++;
          if (report.matches % 10 === 0) s = reload(s);
        }
        s = reload(s);
        for (const [league, teams] of Object.entries(field)) {
          const table = league === id ? s.table : s.world[league].table;
          assert.ok(table.every(t => t.w + t.d + t.l === 2 * (teams.length - 1)), league);
          const results = s.pairResults[league];
          assert.equal(Object.keys(results).length, teams.length * (teams.length - 1));
          for (const a of teams) for (const b of teams) if (a !== b) assert.ok(results[a + '|' + b]);
        }
        console.log('Played and resumed', club, rounds, 'league matches');
      }
      console.log('Opened', id, members.length);
    }
    assert.equal(report.jobs, 92);
    assert.equal(report.transfers, 4);
    console.log('English openings', JSON.stringify(report));
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}

// Check the table the manager sees, including after the last date and on
// reload. Changing divisions in year one can remove a club from this field.
export function checkChampionshipDay(game, state, counts) {
  const id = 'championship2020';
  const dates = game.entryDatesOf(state);
  const day = game.isoDate(dates[state.week] ?? dates.at(-1));
  if (state.season > 7) {
    // United can stay in the Premier League for several seasons before
    // the two-point sanction is due. Reconstruct the club's path by tier.
    const tiers = [];
    let history = state.eflSummer;
    for (let year = state.season - 1; year >= 5; year--) {
      tiers.unshift(history.leagues.findIndex(l => l.table.some(t => t.club === 'Sheffield United')) + 1);
      history = history.previous;
    }
    const served = tiers.some(t => [2, 3, 4].includes(t));
    const raw = game.cm.careerLeagueOf(state).id === id ? state.table : state.world[id].table;
    const sorted = game.cm.sortedWorldTable(state, id, raw);
    for (const t of sorted) {
      const deduction = t.club === 'Sheffield United' && !served ? 2 : 0;
      assert.equal(t.pts, 3 * t.w + t.d - (t.financialRuling?.deduction ?? 0) - deduction, t.club + ' ' + day);
      if (t.club === 'Sheffield United') {
        const key = (2020 + state.season) + ' ' + t.club + ' ' + deduction;
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    assert.deepEqual(game.cm.sortedWorldTable(state, id, sorted), sorted);
    return;
  }
  if (state.season >= 6) {
    const clubs = state.season === 6 ? [
      ['Sheffield Wednesday', day < '2025-10-24' ? 0 : day < '2025-12-01' ? 12 : 18],
      ['Leicester City', day < '2026-02-05' ? 0 : 6], ['West Brom', day < '2026-04-24' ? 0 : 2],
    ] : [['Southampton', 4]];
    const raw = game.cm.careerLeagueOf(state).id === id ? state.table : state.world[id].table;
    const sorted = game.cm.sortedWorldTable(state, id, raw);
    const applied = [];
    for (const [club, penalty] of clubs) {
      const row = raw.find(t => t.club === club);
      if (!row) continue;
      assert.equal(row.pts, 3 * row.w + row.d - (row.financialRuling?.deduction ?? 0));
      assert.equal(sorted.find(t => t.club === club).pts, row.pts - penalty, club + ' ' + day);
      const key = (2020 + state.season) + ' ' + club + ' ' + penalty;
      counts[key] = (counts[key] ?? 0) + 1;
      applied.push([club, penalty]);
    }
    assert.deepEqual(game.cm.sortedWorldTable(state, id, sorted), sorted);
    if (state.season === 7) return { day, sorted, applied };
  }
  if (state.season === 5 || state.season === 6) {
    const club = 'Sheffield United';
    const divisions = ['premier2020', id, 'leagueOne2020', 'leagueTwo2020', 'conference2020'];
    const league = divisions.find(k => state.leagueOverrides[k].includes(club));
    if (!league) return;
    const efl = divisions.slice(1, 4);
    const served = state.season === 6 && state.eflSummer.leagues.some((l, i) =>
      efl.includes(divisions[i]) && l.table.some(t => t.club === club));
    const penalty = !served && efl.includes(league) ? 2 : 0;
    const raw = game.cm.careerLeagueOf(state).id === league ? state.table : state.world[league].table;
    const row = raw.find(t => t.club === club);
    assert.equal(row.pts, 3 * row.w + row.d - (row.financialRuling?.deduction ?? 0));
    const sorted = game.cm.sortedWorldTable(state, league, raw);
    assert.equal(sorted.find(t => t.club === club).pts, row.pts - penalty, day);
    assert.deepEqual(game.cm.sortedWorldTable(state, league, sorted), sorted);
    const key = (2020 + state.season) + ' ' + club + ' ' + penalty;
    counts[key] = (counts[key] ?? 0) + 1;
    return { league, penalty, sorted, day };
  }
  if (state.season === 4) {
    for (const [league, club, penalty] of [
      ['premier2020', 'Everton', day < '2023-11-17' ? 0 : day < '2024-02-26' ? 10 : day < '2024-04-08' ? 6 : 8],
      ['premier2020', 'Nottingham Forest', day < '2024-03-18' ? 0 : 4],
      ['leagueOne2020', 'Wigan Athletic', 8],
      ['leagueOne2020', 'Reading', day < '2023-08-16' ? 0 : day < '2023-09-13' ? 1 : day < '2024-02-27' ? 4 : 6],
      ['conference2020', 'Southend United', day < '2023-08-23' ? 0 : 10],
    ]) {
      const raw = game.cm.careerLeagueOf(state).id === league ? state.table : state.world[league].table;
      const t = raw.find(row => row.club === club);
      if (!t) continue;
      const sorted = game.cm.sortedWorldTable(state, league, raw);
      const earned = 3 * t.w + t.d - (t.financialRuling?.deduction ?? 0);
      assert.equal(t.pts, earned);
      assert.equal(sorted.find(row => row.club === club).pts, earned - penalty, club + ' ' + day);
      assert.deepEqual(game.cm.sortedWorldTable(state, league, sorted), sorted);
      const key = '2024 ' + club + ' ' + penalty;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return;
  }
  const third = state.season === 3;
  for (const [club, penalty] of third ? [
    ['Wigan Athletic', day < '2023-03-20' ? 0 : 3],
    ['Reading', day < '2023-04-04' ? 0 : 6],
    ['Derby County', 0],
    ['Gateshead', day < '2023-03-01' ? 0 : 1],
  ] : [
    ['Derby County', day < '2021-09-22' ? 0 : day < '2021-11-16' ? 12 : 21],
    ['Reading', day < '2021-11-17' ? 0 : 6],
  ]) {
    const league = club === 'Gateshead' ? 'conference2020' : id;
    const raw = game.cm.careerLeagueOf(state).id === league ? state.table : state.world[league].table;
    const t = raw.find(row => row.club === club);
    if (!t) continue;
    const sorted = game.cm.sortedWorldTable(state, league, raw);
    assert.deepEqual(game.cm.sortedWorldTable(state, league, sorted), sorted);
    const earned = 3 * t.w + t.d - (t.financialRuling?.deduction ?? 0);
    assert.equal(t.pts, earned);
    assert.equal(sorted.find(row => row.club === club).pts, earned - penalty, club + ' ' + day);
    const key = (third ? '2023 ' : '') + club + ' ' + penalty;
    counts[key] = (counts[key] ?? 0) + 1;
  }
}
