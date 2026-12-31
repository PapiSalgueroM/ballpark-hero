import { describe, expect, it } from 'vitest';
import { historicalLigue1Members } from '@/lib/soccerCareerHistoricalLigue1';
import { drawFrenchPlayoff, frenchPlayIns, frenchPlayoffSeason, simulateFrenchPlayoff } from '@/lib/soccerLigue1Playoff';
import { settleSurvivalTie, survivalAggregate } from '@/lib/soccerSurvivalTie';
import { advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague, survivalSeal } from '@/lib/soccerCareerPlayedLeague';
import { isFrenchRun, replaySurvival, survivalKickoff } from '@/lib/soccerCareerSurvival';

function season() {
  const club = 'Nantes';
  const members = historicalLigue1Members(2020, club)!.map(club => ({ club, strength: 64 }));
  return openPlayedLeague({ year: 2020, seed: 24, league: 'Ligue 1', club, members, frenchCalendar: 'ligue-1-v1',
    frenchPlayoff: 'ligue-1-2020-v1',
    player: { position: 'ST', goalShare: .3, assistShare: .2, appearances: Array(38).fill(null) } })!;
}

it('sends third straight to the 2016/17 playoff, with Troyes at home first', () => {
  const rules = frenchPlayoffSeason(2016)!;
  expect(rules).toMatchObject({ place: 18, third: 'Troyes', away: '25 May', home: '28 May' });
  expect(frenchPlayIns('may', rules)).toEqual([]);
  expect(drawFrenchPlayoff(2016, 'Lorient', 'may', rules.version)?.first).toBe('Troyes');
  expect(drawFrenchPlayoff(2016, 'Troyes', 'may', rules.version)).toBeNull();
  expect(drawFrenchPlayoff(2018, 'Dijon', 'may', rules.version)).toBeNull();
  expect(settleSurvivalTie([2016, 'Troyes', 'Lorient', [2, 1], [0, 0]], 'Ligue 1')).toMatchObject({
    aggregate: [2, 1], winner: 'Troyes', loser: 'Lorient', extraTime: false, awayGoals: false,
  });
});

it('counts away goals in extra time before penalties in 2016/17', () => {
  expect(settleSurvivalTie([2016, 'Troyes', 'Lorient', [0, 0], [1, 1], true], 'Ligue 1'))
    .toMatchObject({ winner: 'Troyes', awayGoals: true });
  expect(settleSurvivalTie([2016, 'Troyes', 'Lorient', [0, 0], [1, 1], true, [5, 4]], 'Ligue 1')).toBeNull();
  expect(settleSurvivalTie([2016, 'Troyes', 'Lorient', [2, 0], [2, 0], true, [5, 4]], 'Ligue 1')?.winner).toBe('Lorient');
});

describe('Ligue 1 survival in 2020/21', () => {
  it('replays the two real games with Toulouse hosting first and no shootout', () => {
    const real = [2020, 'Toulouse', 'Nantes', [1, 2], [0, 1]] as const;
    expect(settleSurvivalTie(real)).toMatchObject({
      aggregate: [2, 2], winner: 'Nantes', loser: 'Toulouse', extraTime: false, awayGoals: true, shootout: undefined,
    });
    expect(settleSurvivalTie([...real, true, [4, 5]])).toBeNull();
    expect(settleSurvivalTie([2020, 'Toulouse', 'Nantes', [0, 1], [1, 2]])).toMatchObject({ winner: 'Toulouse', awayGoals: true });
    expect(survivalAggregate(2020, [1, 2], [1, 2]).winner).toBeNull();
    expect(settleSurvivalTie([2020, 'Toulouse', 'Nantes', [1, 2], [1, 2], true, [4, 3]])?.winner).toBe('Nantes');
    expect(settleSurvivalTie([2020, 'Toulouse', 'Nantes', [1, 2], [1, 2], true, [3, 4]])?.winner).toBe('Toulouse');
  });

  it('selects the challenger from two simulated play-ins without depending on the top-flight opponent', () => {
    const winners = new Set<string>();
    let penalties = 0;
    for (let i = 0; i < 100; i++) {
      const id = 'edition-' + i;
      const [opener, decider] = frenchPlayIns(id);
      expect(opener).toMatchObject({ home: 'Grenoble', away: 'Paris FC', date: '18 May' });
      expect(decider).toMatchObject({ home: 'Toulouse', away: opener.winner, date: '21 May' });
      for (const match of [opener, decider]) {
        const [a, b] = match.pens ?? match.score;
        expect(match.winner).toBe(a > b ? match.home : match.away);
        expect(a).not.toBe(b);
        if (match.pens) {
          penalties++;
          expect(match.extra).toBe(true);
          expect(match.score[0]).toBe(match.score[1]);
        }
      }
      expect(drawFrenchPlayoff(2020, 'Brest', id)?.first).toBe(decider.winner);
      const tie = simulateFrenchPlayoff(2020, 'Nantes', id)!;
      expect(tie.first).toBe(decider.winner);
      expect(tie.second).toBe('Nantes');
      winners.add(tie.first);
    }
    expect(penalties).toBeGreaterThan(0);
    expect(winners).toEqual(new Set(['Paris FC', 'Grenoble', 'Toulouse']));
  });

  it('opts in for the dated season only and keeps the table and calendar identical', () => {
    const current = season();
    const old = openPlayedLeague({ ...current, frenchPlayoff: undefined })!;
    expect(current.edition).toBe(old.edition);
    expect(openPlayedLeague({ ...current, frenchCalendar: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, frenchPlayoff: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, frenchPlayoffSeal: undefined })).toBeNull();
    for (const year of [2019, 2021, 2022]) expect(drawFrenchPlayoff(year, 'Nantes', current.edition)).toBeNull();
    let a = current, b = old;
    for (let i = 0; i < 38; i++) {
      const v = playedLeagueView(a)!;
      expect(v.frenchPlayoff).toBeUndefined();
      expect(v.frenchPlayIns).toBeUndefined();
      a = advancePlayedLeague(a);
      b = advancePlayedLeague(b);
    }
    const v = playedLeagueView(a)!;
    expect(v.roundsPlayed).toBe(38);
    expect(v.table).toEqual(playedLeagueView(b)!.table);
    expect(a.rounds).toEqual(b.rounds);
    expect(playedLeagueView(b)!.frenchPlayoff).toBeUndefined();
    expect(v.frenchPlayoff!.second).toBe(v.table[17].club);
    expect(v.frenchPlayoff!.first).toBe(v.frenchPlayIns![1].winner);
    expect(playedLeagueView(JSON.parse(JSON.stringify(a)))!.frenchPlayoff).toEqual(v.frenchPlayoff);
  });

  it('rejects a premature return, extra time, shootout, cross-competition call or early settlement', () => {
    const league = season();
    const kickoff = survivalKickoff(league);
    if (!isFrenchRun(kickoff) || kickoff.leg !== 1) throw new Error('Expected an away opener');
    expect(replaySurvival(league, kickoff)?.view.match).toMatchObject({ round: 1, home: false });
    expect(replaySurvival(league, { ...kickoff, leg: 2 })).toBeNull();
    expect(replaySurvival(league, { ...kickoff, home: ['support'] })).toBeNull();
    expect(replaySurvival(league, { ...kickoff, extra: true })).toBeNull();
    expect(replaySurvival(league, { ...kickoff, aim: 'centre' })).toBeNull();
    expect(replaySurvival({ ...league, frenchPlayoff: undefined }, kickoff)).toBeNull();
    expect(readPlayedLeague({ ...league, frenchSurvival: kickoff, frenchSurvivalSeal: survivalSeal(league, kickoff) })).toBeNull();
  });
});

describe('Ligue 1 survival in 2021/22', () => {
  const version = 'ligue-1-2021-v1';
  const club = 'Saint-Étienne';
  const members = historicalLigue1Members(2021, club)!.map(club => ({ club, strength: 64 }));

  it('gives Auxerre the shootout after two 1-1 draws without adding penalties to the aggregate', () => {
    const real = [2021, 'Auxerre', club, [1, 1], [1, 1]] as const;
    expect(settleSurvivalTie(real, 'Ligue 1')).toBeNull();
    expect(settleSurvivalTie([...real, false, [4, 5]], 'Ligue 1')).toBeNull();
    expect(settleSurvivalTie([...real, true, [4, 5]], 'Ligue 1')).toMatchObject({
      winner: 'Auxerre', loser: club, aggregate: [2, 2], extraTime: true, awayGoals: false, shootout: [4, 5],
    });
  });

  it('keeps away goals through extra time under LFP article 519 ter while Germany drops them', () => {
    const line = [2021, 'Auxerre', club, [1, 2], [0, 1]] as const;
    expect(settleSurvivalTie(line, 'Ligue 1')).toMatchObject({ winner: club, awayGoals: true });
    expect(settleSurvivalTie(line, 'Bundesliga')).toBeNull();
    expect(settleSurvivalTie([...line, true, [5, 3]], 'Ligue 1')).toBeNull();
    // At 90 minutes the second leg is also 1-1. Both score in extra time.
    const extra = [2021, 'Auxerre', club, [1, 1], [2, 2], true] as const;
    expect(settleSurvivalTie(extra, 'Ligue 1')).toMatchObject({
      aggregate: [3, 3], winner: 'Auxerre', extraTime: true, awayGoals: true,
    });
    expect(settleSurvivalTie(extra, 'Bundesliga')).toBeNull();
    expect(settleSurvivalTie([...extra, [5, 4]], 'Ligue 1')).toBeNull();
  });

  it('plays the two qualifying games in order and checks the version independently of the league seed', () => {
    const season = frenchPlayoffSeason(2021)!;
    const winners = new Set<string>();
    let penalties = 0, awayWins = 0;
    for (let n = 0; n < 120; n++) {
      const id = 'barrage-' + n;
      const [fourth, third] = frenchPlayIns(id, season);
      expect(fourth).toMatchObject({ home: 'Paris FC', away: 'Sochaux', date: '17 May' });
      expect(third).toMatchObject({ home: 'Auxerre', away: fourth.winner, date: '20 May' });
      for (const game of [fourth, third]) {
        if (game.pens) {
          penalties++;
          expect(game.extra).toBe(true);
          expect(game.score[0]).toBe(game.score[1]);
        }
        const [home, away] = game.pens ?? game.score;
        expect(home).not.toBe(away);
        expect(game.winner).toBe(home > away ? game.home : game.away);
      }
      const tie = simulateFrenchPlayoff(2021, club, id, version)!;
      expect(tie.first).toBe(third.winner);
      expect(tie.second).toBe(club);
      expect(drawFrenchPlayoff(2021, 'Troyes', id, version)?.first).toBe(tie.first);
      if (tie.awayGoals) {
        awayWins++;
        expect(tie.shootout).toBeUndefined();
        expect(tie.winner).toBe(tie.leg1[1] > tie.leg2[1] ? club : tie.first);
      }
      winners.add(third.winner);
    }
    expect(winners).toEqual(new Set(['Auxerre', 'Sochaux', 'Paris FC']));
    expect(penalties).toBeGreaterThan(0);
    expect(awayWins).toBeGreaterThan(0);
    expect(drawFrenchPlayoff(2021, 'Sochaux', 'barrage', version)).toBeNull();
    expect(drawFrenchPlayoff(2020, club, 'barrage', version)).toBeNull();
  });

  it('leaves the 38 dated matches and both point deductions alone and rejects wrong-season saves', () => {
    const ledger = openPlayedLeague({ ...season(), club, members, year: 2021, frenchPlayoff: version })!;
    const old = openPlayedLeague({ ...ledger, frenchPlayoff: undefined })!;
    expect(ledger.edition).toBe(old.edition);
    expect(openPlayedLeague({ ...ledger, frenchCalendar: undefined })).toBeNull();
    expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2020-v1' })).toBeNull();
    expect(readPlayedLeague({ ...ledger, frenchPlayoff: undefined })).toBeNull();
    expect(readPlayedLeague({ ...ledger, frenchPlayoffSeal: undefined })).toBeNull();
    let a = ledger, b = old;
    for (let i = 0; i < 38; i++) {
      const view = playedLeagueView(a)!;
      expect(view.frenchPlayoff).toBeUndefined();
      expect(view.frenchPlayIns).toBeUndefined();
      a = advancePlayedLeague(a);
      b = advancePlayedLeague(b);
    }
    const view = playedLeagueView(a)!;
    expect(view.roundsPlayed).toBe(38);
    expect(view.table).toEqual(playedLeagueView(b)!.table);
    expect(view.table.filter(t => t.pointDeductionDate)).toHaveLength(2);
    expect(a.rounds).toEqual(b.rounds);
    expect(view.frenchPlayoff!.second).toBe(view.table[17].club);
    expect(view.frenchPlayoff!.first).toBe(view.frenchPlayIns![1].winner);
    expect(playedLeagueView(b)!.frenchPlayoff).toBeUndefined();
  });
});

describe('Ligue 1 survival in 2023/24', () => {
  it('takes tied Ligue 2 games straight to penalties and sends the winner to host 16th', () => {
    const season = frenchPlayoffSeason(2023)!;
    expect(season).toMatchObject({ place: 16, away: '30 May', home: '2 Jun' });
    const clubs = new Set<string>();
    let shootouts = 0;
    for (let i = 0; i < 100; i++) {
      const edition = 'may-24-' + i;
      const [first, second] = frenchPlayIns(edition, season);
      expect(first).toMatchObject({ home: 'Rodez', away: 'Paris FC', date: '21 May' });
      expect(second).toMatchObject({ home: 'Saint-Étienne', away: first.winner, date: '24 May' });
      for (const match of [first, second]) {
        expect(match.extra).toBe(false);
        expect(Boolean(match.pens)).toBe(match.score[0] === match.score[1]);
        const [a, b] = match.pens ?? match.score;
        expect(a).not.toBe(b);
        expect(match.winner).toBe(a > b ? match.home : match.away);
        if (match.pens) shootouts++;
      }
      const playoff = simulateFrenchPlayoff(2023, 'Metz', edition, season.version)!;
      expect(playoff.first).toBe(second.winner);
      expect(playoff.second).toBe('Metz');
      clubs.add(second.winner);
    }
    expect(shootouts).toBeGreaterThan(0);
    expect(clubs).toEqual(new Set(['Saint-Étienne', 'Rodez', 'Paris FC']));
  });

  it('uses extra time in Metz despite unequal away goals and keeps the historical aggregate', () => {
    expect(survivalAggregate(2021, [1, 2], [0, 1], 'Ligue 1').winner).not.toBeNull();
    expect(survivalAggregate(2023, [1, 2], [0, 1], 'Ligue 1').winner).toBeNull();
    expect(settleSurvivalTie([2023, 'Saint-Étienne', 'Metz', [2, 1], [2, 2], true], 'Ligue 1')).toMatchObject({
      aggregate: [4, 3], winner: 'Saint-Étienne', loser: 'Metz', extraTime: true, awayGoals: false,
    });
  });
});

it('plays the 2025 promotion games on the recorded dates with Reims at home in the return', () => {
  const season = frenchPlayoffSeason(2024)!;
  expect(season).toMatchObject({ place: 16, away: '21 May', home: '29 May' });
  const [first, second] = frenchPlayIns('may-25', season);
  expect(first).toMatchObject({ home: 'Dunkerque', away: 'Guingamp', date: '14 May', extra: false });
  expect(second).toMatchObject({ home: 'Metz', away: first.winner, date: '17 May', extra: false });
  expect(survivalAggregate(2024, [1, 2], [0, 1], 'Ligue 1').winner).toBeNull();
  expect(settleSurvivalTie([2024, 'Metz', 'Reims', [1, 1], [1, 3], true], 'Ligue 1')).toMatchObject({
    aggregate: [4, 2], winner: 'Metz', loser: 'Reims', extraTime: true, awayGoals: false,
  });
});

it('takes a tied 2026 Ligue 2 qualifier straight to kicks and counts all five goals in Nice', () => {
  const season = frenchPlayoffSeason(2025)!;
  expect(season).toMatchObject({ place: 16, away: '26 May', home: '29 May' });
  let shootouts = 0;
  for (let i = 0; i < 100; i++) {
    const [first, second] = frenchPlayIns('may-26-' + i, season);
    expect(first).toMatchObject({ home: 'Red Star', away: 'Rodez', date: '12 May', extra: false });
    expect(second).toMatchObject({ home: 'Saint-Étienne', away: first.winner, date: '15 May', extra: false });
    for (const match of [first, second]) {
      expect(!!match.pens).toBe(match.score[0] === match.score[1]);
      if (match.pens) shootouts++;
    }
  }
  expect(shootouts).toBeGreaterThan(0);
  expect(survivalAggregate(2025, [1, 2], [0, 1], 'Ligue 1').winner).toBeNull();
  expect(settleSurvivalTie([2025, 'Saint-Étienne', 'Nice', [0, 0], [4, 1]], 'Ligue 1')).toMatchObject({
    aggregate: [1, 4], winner: 'Nice', loser: 'Saint-Étienne', extraTime: false, awayGoals: false,
  });
});

it('plays the 2019 preliminaries with extra time and keeps away goals for the two-leg tie', () => {
  const season = frenchPlayoffSeason(2018)!;
  expect(season).toMatchObject({ place: 18, away: '30 May', home: '2 Jun' });
  let shootouts = 0;
  for (let i = 0; i < 100; i++) {
    const [first, second] = frenchPlayIns('may-19-' + i, season);
    expect(first).toMatchObject({ home: 'Paris FC', away: 'Lens', date: '21 May' });
    expect(second).toMatchObject({ home: 'Troyes', away: first.winner, date: '24 May' });
    for (const match of [first, second]) if (match.pens) {
      expect(match.extra).toBe(true);
      shootouts++;
    }
  }
  expect(shootouts).toBeGreaterThan(0);
  expect(survivalAggregate(2018, [1, 2], [0, 1], 'Ligue 1').byAwayGoals).toBe(true);
  expect(settleSurvivalTie([2018, 'Lens', 'Dijon', [1, 1], [3, 1]], 'Ligue 1')).toMatchObject({
    aggregate: [2, 4], winner: 'Dijon', loser: 'Lens', extraTime: false, awayGoals: false,
  });
});
