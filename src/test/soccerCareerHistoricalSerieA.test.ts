import { describe, expect, it } from 'vitest';
import { historicalSerieAMembers, historicalSerieAStrength, italianCalendar } from '@/lib/soccerCareerHistoricalSerieA';
import { formatForSeason, italianDirectPlaces } from '@/lib/soccerCareerPlayedFormats';
import { openPlayedLeague, playedLeagueFinalOrder, playedLeagueView, readPlayedLeague, settlePlayedLeagueTiebreak } from '@/lib/soccerCareerPlayedLeague';

const open = (year: number) => {
  const members = historicalSerieAMembers(year, 'Inter Milan')!.map(club => ({ club, strength: 64 }));
  return openPlayedLeague({ year, members, seed: 42, club: members[19].club, league: 'Serie A', italianCalendar: 'serie-a-v1',
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
};

describe('Italian player career seasons', () => {
  it('uses the correct clubs, including the summer Juventus changed divisions', () => {
    expect(historicalSerieAMembers(2005, 'Juventus')).toContain('Treviso');
    expect(historicalSerieAMembers(2006, 'Juventus')).toBeNull();
    expect(historicalSerieAMembers(2007, 'Juventus')).toContain('Napoli');
    expect(historicalSerieAMembers(2015, 'Carpi')).toContain('Frosinone');
    for (const year of [2004, 2016.5, 2026, NaN]) expect(historicalSerieAMembers(year, 'Inter Milan')).toBeNull();
    expect(historicalSerieAMembers(2015, 'Como')).toBeNull();
    expect(historicalSerieAStrength(2015)('Juventus')).toBe(4.5);
    expect(historicalSerieAStrength(2015)('Carpi')).toBe(1);
    const saved = historicalSerieAMembers(2015, 'Inter Milan')!;
    expect(historicalSerieAStrength(2016, saved)(saved[0])).toBe(4.5);
  });

  it('uses the completion day of suspended games and retains the original round', () => {
    for (const [year, home, away, round, date] of [
      [2005, 'Cagliari', 'Fiorentina', 29, '2006-03-22'], [2008, 'Roma', 'Sampdoria', 9, '2009-01-14'],
      [2011, 'Catania', 'Roma', 18, '2012-02-08'], [2023, 'Udinese', 'Roma', 32, '2024-04-25'],
      [2024, 'Fiorentina', 'Inter Milan', 14, '2025-02-06'],
    ] as const) {
      const table = historicalSerieAMembers(year, home)!;
      for (const club of [home, away]) {
        const rows = italianCalendar(year, club)!.flat().filter(({ pair: [h, a] }) => table[h] === home && table[a] === away);
        expect(rows).toEqual([{ pair: [table.indexOf(home), table.indexOf(away)], date, sourceRound: round }]);
      }
    }
    const milan = italianCalendar(2019, 'AC Milan')!;
    expect(milan[0][0].date).toMatch(/^2019-08/);
    expect(milan.at(-1)!.at(-1)!.date).toBe('2020-08-02');
  });

  it('keeps Italian saves distinct from generated, modified and foreign draws', () => {
    const fixture = open(2015);
    expect(readPlayedLeague(fixture)).toBeTruthy();
    expect(readPlayedLeague({ ...fixture, italianCalendar: undefined })).toBeNull();
    expect(readPlayedLeague({ ...fixture, spanishCalendar: 'laliga-v1' })).toBeNull();
    expect(openPlayedLeague({ ...fixture, year: 2026 })).toBeNull();
    expect(openPlayedLeague({ ...fixture, league: 'Serie B' })).toBeNull();
    expect(openPlayedLeague({ ...fixture, members: fixture.members.slice().reverse() })).toBeNull();
    expect(openPlayedLeague({ ...fixture, club: 'Como' })).toBeNull();
  });

  it.each([[2005, 2, 4], [2008, 3, 4], [2011, 2, 3], [2016, 2, 3], [2017, 4, 4], [2023, 5, 5], [2024, 4, 4]])('uses the %i access list and splits ties at both limits', (year, direct, all) => {
    const format = formatForSeason('Serie A', year);
    expect(italianDirectPlaces(year)).toBe(direct);
    expect(format.qualifiedPlaces).toBe(all);
    expect(format.cutoffs).toEqual(expect.arrayContaining([1, direct, all, 17]));
  });

  it.each([[2021, 0], [2021, 16], [2022, 0], [2022, 16]])('separates head-to-head from the restored playoff in %i at offset %i', (year, top) => {
    const league = open(year);
    const members = league.members.map(c => c.club);
    league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
      const scores = matches.map(({ home, away }): [number, number] => {
        const h = members.indexOf(home), a = members.indexOf(away);
        if (Math.min(h, a) === top && Math.max(h, a) === top + 1) return h === top ? [1, 0] : [3, 0];
        return h < a ? [1, 0] : [0, 1];
      });
      const own = matches.findIndex(m => m.home === league.club || m.away === league.club);
      return { scores, appearance: null, goals: [{ minute: 62, side: scores[own][0] ? 'home' : 'away' }] };
    });
    const final = playedLeagueView(league)!;
    expect(final.table[top].points).toBe(final.table[top + 1].points);
    if (year < 2022) {
      expect(playedLeagueFinalOrder(league)![top]).toBe(members[top + 1]);
    } else {
      expect(playedLeagueFinalOrder(league)).toBeNull();
      const settled = settlePlayedLeagueTiebreak(league, final.tiebreak!.id);
      expect(playedLeagueFinalOrder(settled)![top]).toBe(playedLeagueView(settled)!.tiebreakResults[0].winner);
    }
  });
});
