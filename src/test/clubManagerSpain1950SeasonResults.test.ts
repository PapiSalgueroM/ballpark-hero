import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_OPENING_RESULTS } from '@/data/clubManagerSpain1950OpeningResults';
import { SPAIN_1950_LEAGUE_RESULTS } from '@/data/clubManagerSpain1950SeasonResults';

type Results = typeof SPAIN_1950_LEAGUE_RESULTS;
// Independently matched for all 240 pairings in the three cited archives.
const archiveFingerprint = '966473aa1b43dd348f0b96d2d4ec7afe482d3473f82e4cce10cb18a74b241389';

function fingerprint(results: Results) {
  const rows = results.map(({ round, date, home, away, homeGoals, awayGoals }) =>
    [round, date, home, away, homeGoals, awayGoals].join('|'));
  return createHash('sha256').update(rows.sort().join('\n')).digest('hex');
}

function goalTotals(results: Results) {
  return results.reduce(([home, away], result) => [home + result.homeGoals, away + result.awayGoals], [0, 0]);
}

describe('1950-51 Spanish First Division results', () => {
  it('has one exact archival score per calendar fixture in chronological fixture order', () => {
    const calendar = SPAIN_1950_LEAGUE_CALENDAR.flatMap(({ round, date, fixtures }) =>
      fixtures.map(fixture => ({ round, date, ...fixture })));
    expect(SPAIN_1950_LEAGUE_RESULTS).toHaveLength(240);
    expect(SPAIN_1950_LEAGUE_RESULTS.map(({ round, date, home, away }) => ({ round, date, home, away }))).toEqual(calendar);
    for (const { homeGoals, awayGoals } of SPAIN_1950_LEAGUE_RESULTS) {
      expect(Number.isInteger(homeGoals) && homeGoals >= 0 && Number.isInteger(awayGoals) && awayGoals >= 0).toBe(true);
    }
    expect(fingerprint(SPAIN_1950_LEAGUE_RESULTS)).toBe(archiveFingerprint);
  });

  it('recovers the opening scores, aggregate goals and two split-date fixtures', () => {
    expect(SPAIN_1950_LEAGUE_RESULTS.filter(({ round }) => round === 1))
      .toEqual(SPAIN_1950_OPENING_RESULTS.map(result => ({ round: 1, date: '1950-09-10', ...result })));
    expect(goalTotals(SPAIN_1950_LEAGUE_RESULTS)).toEqual([726, 312]);
    expect(SPAIN_1950_LEAGUE_RESULTS.filter(({ date }) => date === '1951-01-30' || date === '1951-04-21')).toEqual([
      { round: 20, date: '1951-01-30', home: 'Real Madrid', away: 'UD Lérida', homeGoals: 7, awayGoals: 0 },
      { round: 30, date: '1951-04-21', home: 'CD Alcoyano', away: 'Real Valladolid Deportivo', homeGoals: 1, awayGoals: 4 },
    ]);
  });

  it('detects scores reassigned between fixtures even if total goals stay the same', () => {
    const edited = SPAIN_1950_LEAGUE_RESULTS.slice();
    const [first, second] = edited.slice(8, 10);
    expect([first.homeGoals, first.awayGoals]).not.toEqual([second.homeGoals, second.awayGoals]);
    edited[8] = { ...first, homeGoals: second.homeGoals, awayGoals: second.awayGoals };
    edited[9] = { ...second, homeGoals: first.homeGoals, awayGoals: first.awayGoals };
    expect(goalTotals(edited)).toEqual([726, 312]);
    expect(fingerprint(edited)).not.toBe(archiveFingerprint);
  });
});
