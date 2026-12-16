import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_LEAGUE } from '@/lib/clubManagerSpain1950Rules';

const fixtures = SPAIN_1950_LEAGUE_CALENDAR.flatMap(({ round, date, fixtures: matches }) =>
  matches.map(({ home, away }) => ({ round, date, home, away })));
const clubs = SPAIN_1950_OPENING.fixtures.flatMap(({ home, away }) => [home, away]).sort();

describe('1950-51 Spanish Primera División league calendar', () => {
  it('contains one home fixture and one away fixture for each pair across all 30 matchdays', () => {
    expect(fixtures).toHaveLength(240);
    for (let round = 1; round <= SPAIN_1950_LEAGUE.rounds; round++) {
      const matchday = fixtures.filter(fixture => fixture.round === round);
      expect(matchday.flatMap(({ home, away }) => [home, away]).sort()).toEqual(clubs);
    }
    expect(fixtures.map(({ home, away }) => [home, away].join('|')).sort())
      .toEqual(clubs.flatMap(home => clubs.filter(away => away !== home).map(away => [home, away].join('|'))).sort());
  });

  it('matches both independent published date and opponent lists across all 240 fixtures', () => {
    const publishedCoordinates = fixtures.map(({ date, home, away }) => [date, home, away].join('|')).sort();
    const datedMatchdays = fixtures.map(({ round, date, home, away }) => [round, date, home, away].join('|')).sort();
    expect(createHash('sha256').update(publishedCoordinates.join('\n')).digest('hex'))
      .toBe('e0bfd68e7e01427fa9f1ea77a18a25866b09bbfbd5f1e398261d9744a6b4c2ea');
    expect(createHash('sha256').update(datedMatchdays.join('\n')).digest('hex'))
      .toBe('de695324b7893d874da6425b60c456fa77a71ae11494f1f01b101f6ef9423f2a');
  });

  it('preserves the actual match dates on the two split matchdays', () => {
    const groups = SPAIN_1950_LEAGUE_CALENDAR;
    const round20 = groups.filter(({ round }) => round === 20);
    const round30 = groups.filter(({ round }) => round === 30);
    expect(groups).toHaveLength(32);
    expect(groups.map(({ date }) => date)).toEqual(groups.map(({ date }) => date).sort());
    expect(groups[0]).toEqual({ round: 1, ...SPAIN_1950_OPENING });
    expect(round20.map(({ date, fixtures: matches }) => [date, matches.length]))
      .toEqual([['1951-01-28', 7], ['1951-01-30', 1]]);
    expect(round20[1]?.fixtures).toEqual([{ home: 'Real Madrid', away: 'UD Lérida' }]);
    expect(round30.map(({ date, fixtures: matches }) => [date, matches.length]))
      .toEqual([['1951-04-21', 1], ['1951-04-22', 7]]);
    expect(round30[0]?.fixtures).toEqual([{ home: 'CD Alcoyano', away: 'Real Valladolid Deportivo' }]);
  });
});
