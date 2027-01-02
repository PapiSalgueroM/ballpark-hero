import assert from 'node:assert/strict';
import { choose } from './soccerCareerEurope2022.mjs';

// The dates and locations are historical. Opponents, scores and shootouts
// come from these particular Bayern careers, not the real finals.
const cases = [
  [2005, 2, '17 May 2006', 'Stade de France, Saint-Denis', 'Lyon', '1-0'],
  [2006, 12, '23 May 2007', 'Olympic Stadium, Athens', 'Celtic', '3-2'],
  [2007, 1, '21 May 2008', 'Luzhniki Stadium, Moscow', 'Manchester United', '3-3', 'left', '3-4'],
  [2008, 10, '27 May 2009', 'Stadio Olimpico, Rome', 'CFR Cluj', '2-0'],
  [2009, 17, '22 May 2010', 'Santiago Bernabéu, Madrid', 'Marseille', '2-2', 'left', '2-4'],
  [2010, 13, '28 May 2011', 'Wembley Stadium, London', 'Ajax', '0-3'],
  [2011, 2, '19 May 2012', 'Allianz Arena, Munich', 'Shakhtar Donetsk', '1-0'],
  [2012, 3, '25 May 2013', 'Wembley Stadium, London', 'CFR Cluj', '2-1'],
  [2013, 1, '24 May 2014', 'Estádio da Luz, Lisbon', 'Schalke 04', '2-1'],
  [2014, 0, '6 Jun 2015', 'Olympiastadion, Berlin', 'Zenit Saint Petersburg', '3-2'],
  [2015, 1, '28 May 2016', 'San Siro, Milan', 'Olympiacos', '2-0'],
  [2016, 1, '3 Jun 2017', 'National Stadium of Wales, Cardiff', 'Club Brugge', '1-1', 'centre', '5-4'],
  [2017, 13, '26 May 2018', 'NSC Olimpiyskiy, Kyiv', 'Beşiktaş', '0-2'],
  [2018, 21, '1 Jun 2019', 'Estadio Metropolitano, Madrid', 'Schalke 04', '4-1'],
  [2019, 2],
  [2020, 9, '29 May 2021', 'Estádio do Dragão, Porto', 'Midtjylland', '4-3'],
  [2021, 1, '28 May 2022', 'Stade de France, Saint-Denis', 'Ajax', '2-1'],
  [2022, 8, '10 Jun 2023', 'Atatürk Olympic Stadium, Istanbul', 'Benfica', '0-2'],
  [2023, 3, '1 Jun 2024', 'Wembley Stadium, London', 'Manchester United', '1-3'],
];

export function closingDay(game, graduate, year, n, { begin, seed, reload }, inspect) {
  const { E } = game;
  const club = graduate.currentClub;
  const prior = { ...graduate.seasons.at(-1), year: year - 1, type: 'playing', club, clubCountry: 'Germany',
    leagueSize: 18, leagueFinish: 2, leagueTitle: false };
  let state = begin({ ...graduate, age: 23, currentClubTier: 1, overall: 92, seasons: [prior], playerName: 'Pro ' + n,
    germanCalendar2025: 1, germanCalendar2024: 1, germanCalendar2022: 1,
    germanGroups2023: 1, germanGroupDrawFrom: 2021, germanLeagueThrough: 2021,
    germanPokalThrough: 2021, germanEurope2020: 1, germanAwayGoalsFrom: 2020, germanEuropeThrough: 2019,
    germanCupCalendar: 1, germanCupCalendarThrough: 2017, earlyGermanEurope: 1,
    germanLisbonDraw: 1, germanMadridDraw: 1, germanKyivDraw: 1, germanQualifyingDrawFrom: 2015,
    germanCoefficientDrawFrom: 2005, germanLiveFinal: 1 });
  for (let i = 0; i < 108; i++) {
    const v = E.readPendingPlayedLeague(state), cup = E.pokalMatchView(state);
    inspect?.(v);
    if (v.state === 'finished' && !cup) break;
    assert.equal(v.europeanFinal, undefined);
    const action = v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
      : choose(seed, v, cup, inspect ? 'round' : 'next-decision');
    const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
    assert.ok(next !== state);
    state = reload(next);
  }
  return state;
}

export async function verifyGroupFinals(game, { sign, begin, seed, reload, checkFinalStats }, browser) {
  const { E } = game;
  const club = 'Bayern Munich';
  const graduate = sign(club, 2000, 13);
  const samples = [];
  const totals = { seasons: 0, finals: 0, legacy: 0, decisions: 0, extra: 0, kicks: 0, wins: 0, moments: 0 };
  const step = (s, a) => E.advanceCareerPlayedLeague(s, E.FALLBACK_CLUBS, a);
  const live = action => ({ kind: 'european-final', action });
  const finish = s => { seed(15); return reload(step(s, { kind: 'finish' })).seasons.at(-1); };
  for (const [year, n, date, venue, opponent, score, aim, penalties] of cases) {
    const state = closingDay(game, graduate, year, n, { begin, seed, reload });
    const view = E.readPendingPlayedLeague(state);
    assert.equal(view.state, 'finished');
    const offer = view.europeanFinal;
    const old = { ...state };
    delete old.germanLiveFinal;
    const legacy = reload(old);
    assert.equal(E.readPendingPlayedLeague(legacy).europeanFinal, undefined);
    const skipped = finish(state);
    assert.deepEqual(finish(legacy), skipped);
    assert.equal(skipped.playedEuropeanFinal, undefined);
    totals.seasons++;
    totals.legacy++;
    if (year === 2019) {
      assert.equal(offer, undefined);
      assert.equal(view.europeanProgress.bracket.at(-1).round, 'R16');
      assert.equal(skipped.clubCupRun.matches.at(-1).round, 'Final');
      continue;
    }
    assert.deepEqual([offer.date, offer.venue, offer.game.opponent, offer.started], [date, venue, opponent, false]);
    assert.equal(view.europeanProgress.games.at(-1).score, undefined);
    assert.deepEqual(view.europeanProgress.bracket.at(-1).ties[0].scores, []);
    const fixture = offer.game.fixture;
    const start = live({ kind: 'cup-start', fixture });
    assert.ok(step(legacy, start) === legacy);
    let current = reload(step(state, start));
    const calls = [], stops = [];
    for (let i = 0; i < 6; i++) {
      const pending = E.readPendingPlayedLeague(current);
      assert.ok(pending.europeanFinal.started);
      assert.equal(pending.europeanProgress.games.at(-1).score, undefined);
      const { result, view: { match, extraNeeded } } = game.simulateNeutralFinal(pending.europeanFinal.game, 'ucl');
      if (result) break;
      const branch = match.stop ? { kind: 'cup-call', id: match.stop.id, choice: 'commit' }
        : extraNeeded ? { kind: 'cup-extra', fixture } : { kind: 'cup-kick', fixture, aim };
      if (match.stop) calls.push(branch.choice);
      if (extraNeeded) totals.extra++;
      current = reload(step(current, live(branch)));
      assert.ok(step(current, live(branch)) === current);
      assert.ok(step(current, { kind: 'finish' }) === current);
      stops.push(current.pendingPlayedLeague.europeanLive);
    }
    const confirm = live({ kind: 'cup-confirm', fixture });
    seed(15);
    const settled = reload(step(current, confirm));
    assert.ok(step(settled, confirm) === settled);
    const row = settled.seasons.at(-1);
    assert.equal(row.year, year);
    assert.ok(E.readCareerPlayedLeague(row));
    assert.deepEqual(row, settled.pendingSummary);
    assert.deepEqual(row.playedLeague, skipped.playedLeague);
    assert.deepEqual(row.cupRun, skipped.cupRun);
    assert.deepEqual(row.clubCupRun.firstStage, skipped.clubCupRun.firstStage);
    assert.deepEqual(row.clubCupRun.matches.slice(0, -1), skipped.clubCupRun.matches.slice(0, -1));
    const record = game.readEuropeanFinal(row);
    const last = row.clubCupRun.matches.at(-1);
    const won = (penalties ?? score).split('-').map(Number).reduce((a, b) => a - b) > 0;
    assert.equal(record.mark.minutes, calls.length === 3 ? 120 : 90);
    assert.equal(last.playerGoals, record.mark.scored);
    assert.deepEqual([last.won, row.championsLeague, last.home], [won, won, false]);
    assert.equal(last.goalsFor + '-' + last.goalsAgainst, score);
    if (penalties) assert.equal(last.pensFor + '-' + last.pensAgainst, penalties);
    const cup = game.savedSeasonCompetitions(settled, row).find(c => c.id === 'club');
    const index = cup.matches.length - 1;
    const filed = cup.matches[index];
    assert.ok(filed.neutral && filed.note.includes(venue));
    assert.equal(filed.germanDateLabel, date);
    checkFinalStats(row, record);
    const steps = game.savedCupSteps(settled, row, cup, index);
    assert.equal(steps.filter(s => !s.shootout).at(-1).score.join('-'), score);
    assert.equal(steps.at(-1).score.join('-'), penalties ?? score);
    assert.equal(steps.filter(s => s.shootout).length, record.game.shootout?.kicks.length ?? 0);
    for (const edit of [
      r => { r.clubCupRun.firstStage.stages[0].leagueScores[0]++; },
      r => { r.playedEuropeanFinal.fixture += 'x'; },
      r => { r.playedEuropeanFinal.calls.pop(); },
    ]) {
      const broken = structuredClone(row);
      edit(broken);
      assert.equal(E.readCareerPlayedLeague(broken), null);
      assert.equal(game.recordedEuropeanFinalTotals(broken), null);
      assert.deepEqual(game.savedCupSteps(settled, broken, cup, index), []);
    }
    totals.finals++;
    totals.decisions += calls.length;
    totals.kicks += steps.filter(s => s.shootout).length;
    totals.wins += Number(won);
    totals.moments += steps.length;
    if (year === 2007 || year === 2023) samples.push({ n, state, stops, calls, aim, offer, score, penalties, won, steps, index, row });
    console.log('Group final', year, opponent, score, penalties, won);
  }
  console.log('Group finals', JSON.stringify(totals));
  if (browser) {
    const { verifyFinalScreens } = await import('./soccerCareerEuropeanFinalScreens.mjs');
    await verifyFinalScreens(game, samples);
  }
}
