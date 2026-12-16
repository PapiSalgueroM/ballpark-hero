import { describe, expect, it } from 'vitest';
import {
  YOUTH_WORLD_CUP_2023 as edition,
  YOUTH_WORLD_CUP_2023_GROUP_FIXTURES as groupFixtures,
  YOUTH_WORLD_CUP_2023_KNOCKOUT as knockoutFixtures,
} from '@/data/soccerYouthWorldCup2023';

const teamCodes: Record<string, string> = {
  Argentina: 'ARG', Uzbekistan: 'UZB', Guatemala: 'GUA', 'New Zealand': 'NZL',
  USA: 'USA', Ecuador: 'ECU', Fiji: 'FIJ', Slovakia: 'SVK',
  Senegal: 'SEN', Japan: 'JPN', Israel: 'ISR', Colombia: 'COL',
  Italy: 'ITA', Brazil: 'BRA', Nigeria: 'NGA', 'Dominican Republic': 'DOM',
  Uruguay: 'URU', Iraq: 'IRQ', England: 'ENG', Tunisia: 'TUN',
  France: 'FRA', 'South Korea': 'KOR', Gambia: 'GAM', Honduras: 'HON',
};

// Numbered against official records and checked against RSSSF's report of games played.
// https://fdp.fifa.org/assetspublic/ce89/pdf/CompetitionSummary-Spanish.pdf
// https://www.rsssf.org/tablesw/wyc2023.html
const expectedGroupFixtures = {
  A: '1 20 GUA NZL, 2 20 ARG UZB, 13 23 UZB NZL, 14 23 ARG GUA, 26 26 UZB GUA, 28 26 NZL ARG',
  B: '3 20 USA ECU, 4 20 FIJ SVK, 15 23 USA FIJ, 16 23 ECU SVK, 25 26 ECU FIJ, 27 26 SVK USA',
  C: '5 21 ISR COL, 6 21 SEN JPN, 17 24 SEN ISR, 18 24 JPN COL, 30 27 COL SEN, 32 27 JPN ISR',
  D: '7 21 NGA DOM, 8 21 ITA BRA, 19 24 ITA NGA, 20 24 BRA DOM, 29 27 BRA NGA, 31 27 DOM ITA',
  E: '9 22 ENG TUN, 10 22 URU IRQ, 21 25 URU ENG, 22 25 IRQ TUN, 33 28 IRQ ENG, 35 28 TUN URU',
  F: '11 22 FRA KOR, 12 22 GAM HON, 23 25 FRA GAM, 24 25 KOR HON, 34 28 HON FRA, 36 28 KOR GAM',
};

function assertGroupSchedule(fixtures: typeof groupFixtures) {
  expect(fixtures.map(({ number }) => number)).toEqual(Array.from({ length: 36 }, (_, index) => index + 1));
  for (const [group, expected] of Object.entries(expectedGroupFixtures)) {
    const actual = fixtures.filter(fixture => fixture.group === group);
    expect(actual.every(fixture => fixture.date.startsWith('2023-05-'))).toBe(true);
    expect(actual.map(({ number, date, home, away }) => `${number} ${date.slice(-2)} ${teamCodes[home]} ${teamCodes[away]}`))
      .toEqual(expected.split(', '));
  }
}

describe('Argentina 2023 U-20 World Cup', () => {
  it('keeps the published inclusive birth cohorts, groups and advancement counts', () => {
    expect(edition).toMatchObject({
      id: 'u20-2023', year: 2023, host: 'Argentina', ageGrade: 20, birthYears: [2003, 2007],
      automaticPlacesPerGroup: 2, bestThirdPlaces: 4, roundOf: 16,
    });
    expect(edition.groups.map(({ id }) => id)).toEqual(Object.keys(expectedGroupFixtures));
    expect(edition.groups.flatMap(({ teams }) => teams).sort()).toEqual(Object.keys(teamCodes).sort());
    for (const group of edition.groups) {
      for (const [index, date] of group.matchdays.entries()) {
        const round = groupFixtures.filter(fixture => fixture.group === group.id && fixture.round === index + 1);
        expect(round.map(fixture => fixture.date)).toEqual([date, date]);
        expect(round.flatMap(({ home, away }) => [home, away]).sort()).toEqual([...group.teams].sort());
      }
      const pairs = groupFixtures.filter(fixture => fixture.group === group.id)
        .map(({ home, away }) => [home, away].sort().join('/'));
      expect(new Set(pairs).size).toBe(6);
    }
  });

  it('retains the actual Argentina date and home/away order of all 36 group fixtures', () => {
    assertGroupSchedule(groupFixtures);
  });

  it('detects a reversed match even when the same two countries play on the right date', () => {
    const original = groupFixtures[0];
    const reversed = { ...original, home: original.away, away: original.home };
    expect(reversed).not.toEqual(original);
    expect(() => assertGroupSchedule([reversed, ...groupFixtures.slice(1)])).toThrow();
  });

  it('preserves all 16 knockout draw slots and actual local dates', () => {
    // AFA's numbered progression and RSSSF's matches played, with 47 confirmed by its official match report.
    // https://www.afa.com.ar/es/posts/horarios-confirmados-de-los-partidos-del-mundial-sub-20-argentina-2023
    expect(knockoutFixtures.map(({ number, date, home, away }) => `${number} ${date} ${home} ${away}`)).toEqual([
      '37 2023-05-30 2A 2C', '38 2023-05-30 1B 3A/C/D',
      '39 2023-05-31 1E 2D', '40 2023-05-31 1D 3B/E/F',
      '41 2023-05-31 1A 3C/D/E', '42 2023-05-31 1C 3A/B/F',
      '43 2023-06-01 2B 2F', '44 2023-06-01 1F 2E',
      '45 2023-06-04 W38 W44', '46 2023-06-03 W37 W40',
      '47 2023-06-03 W42 W39', '48 2023-06-04 W43 W41',
      '49 2023-06-08 W45 W46', '50 2023-06-08 W47 W48',
      '51 2023-06-11 L49 L50', '52 2023-06-11 W49 W50',
    ]);
  });

  it('keeps each stage window aligned and applies the same-venue bronze tie exception only to match 51', () => {
    for (const [index, window] of edition.calendar.entries()) {
      const fixtures = index === 0 ? groupFixtures : knockoutFixtures.filter(fixture => fixture.stage === window.stage);
      const dates = fixtures.map(({ date }) => date).sort();
      expect(dates[0]).toBe(window.from);
      expect(dates[dates.length - 1]).toBe(window.through);
    }
    expect(knockoutFixtures.filter(({ tie }) => tie === 'straight-to-penalties').map(({ number, stage }) => [number, stage]))
      .toEqual([[51, 'third-place']]);
    expect(knockoutFixtures.filter(({ tie }) => tie === 'extra-time-then-penalties')).toHaveLength(15);
  });
});
