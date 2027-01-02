import { describe, expect, it } from 'vitest';
import { coppaExtraTime, laterCoppaYear, validCoppaClock } from '@/lib/clubManagerItalianCup';
import { CUP_LABELS, type CareerState, type CupRound } from '@/lib/clubManager';

function career(year: number) {
  return {
    historicalItalianPyramid: 1, italianLeagueSizes: 1, italianCupSeasons: 1,
    eraId: 'era2010', startYear: 2010, season: year - 2009, clubName: 'Rowan Borough',
    leagueOverrides: { seriea2010: ['AC Milan'], serieb2010: ['Rowan Borough', 'Chievo Verona'] },
    calendar: [], cupBracket: [{ round: 'R16', slot: 0, home: 'Rowan Borough', away: 'Chievo Verona',
      winner: 'Chievo Verona', pens: true, homeGoals: 2, awayGoals: 2, mine: true }],
  } as unknown as CareerState;
}
const singles: CupRound[] = ['R16', 'QF', 'F'];
describe('Coppa Italia single matches after a change of season', () => {
  it.each(Array.from({ length: 15 }, (_, i) => 2011 + i))('uses the season starting in %i for both divisions', year => {
    const state = career(year);
    for (const clubName of ['Rowan Borough', 'AC Milan']) {
      const club = { ...state, clubName };
      expect(laterCoppaYear(club)).toBe(year);
      expect(singles.map(r => coppaExtraTime(club, r, CUP_LABELS[r]))).toEqual([year < 2024, year < 2024, year !== 2019]);
      expect(coppaExtraTime(club, 'SF', CUP_LABELS.SF)).toBe(false);
      expect(coppaExtraTime(club, 'F', CUP_LABELS.F, 'england')).toBe(false);
    }
  });
  it('does not switch clock for an earlier save, a different country or an unsupported year', () => {
    const s = career(2018);
    expect(coppaExtraTime({ ...s, italianCupSeasons: undefined }, 'R16', CUP_LABELS.R16)).toBe(false);
    expect(laterCoppaYear({ ...s, clubName: 'Arsenal' })).toBeUndefined();
    expect(laterCoppaYear(career(2026))).toBeUndefined();
    expect(laterCoppaYear(career(2010))).toBeUndefined();
    expect(validCoppaClock({ ...s, italianLeagueSizes: undefined }, CUP_LABELS)).toBe(false);
  });
  it('requires extra time before penalties against Chievo in 2018 and disallows it in 2024', () => {
    for (const year of [2018, 2024]) {
      const s = career(year);
      expect(validCoppaClock(s, CUP_LABELS)).toBe(year === 2024);
      s.cupBracket![0].aet = true;
      expect(validCoppaClock(s, CUP_LABELS)).toBe(year === 2018);
    }
  });
});
