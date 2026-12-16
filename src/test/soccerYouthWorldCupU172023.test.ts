import { describe, expect, it } from 'vitest';
import {
  YOUTH_WORLD_CUP_U17_2023 as edition,
  YOUTH_WORLD_CUP_U17_2023_GROUP_FIXTURES as groupFixtures,
  YOUTH_WORLD_CUP_U17_2023_KNOCKOUT as knockoutFixtures,
} from '@/data/soccerYouthWorldCupU172023';

const teamCodes: Record<string, string> = {
  Indonesia: 'IDN', Ecuador: 'ECU', Panama: 'PAN', Morocco: 'MAR',
  Spain: 'ESP', Canada: 'CAN', Mali: 'MLI', Uzbekistan: 'UZB',
  Brazil: 'BRA', Iran: 'IRN', 'New Caledonia': 'NCL', England: 'ENG',
  Japan: 'JPN', Poland: 'POL', Argentina: 'ARG', Senegal: 'SEN',
  France: 'FRA', 'Burkina Faso': 'BFA', 'South Korea': 'KOR', USA: 'USA',
  Mexico: 'MEX', Germany: 'GER', Venezuela: 'VEN', 'New Zealand': 'NZL',
};

// Matches played in Indonesia according to the official numbered schedule and Global Sports Archive.
const expectedGroupFixtures = {
  A: '1 10 IDN ECU, 2 10 PAN MAR, 13 13 IDN PAN, 14 13 MAR ECU, 25 16 MAR IDN, 26 16 ECU PAN',
  B: '3 10 ESP CAN, 4 10 MLI UZB, 15 13 ESP MLI, 16 13 UZB CAN, 27 16 UZB ESP, 28 16 CAN MLI',
  C: '5 11 BRA IRN, 6 11 NCL ENG, 17 14 BRA NCL, 18 14 ENG IRN, 29 17 ENG BRA, 30 17 IRN NCL',
  D: '7 11 JPN POL, 8 11 ARG SEN, 19 14 JPN ARG, 20 14 SEN POL, 31 17 SEN JPN, 32 17 POL ARG',
  E: '9 12 FRA BFA, 10 12 KOR USA, 21 15 FRA KOR, 22 15 USA BFA, 33 18 USA FRA, 34 18 BFA KOR',
  F: '11 12 MEX GER, 12 12 VEN NZL, 23 15 MEX VEN, 24 15 NZL GER, 35 18 NZL MEX, 36 18 GER VEN',
};

function assertGroupSchedule(fixtures: typeof groupFixtures) {
  expect(fixtures.map(({ number }) => number)).toEqual(Array.from({ length: 36 }, (_, index) => index + 1));
  for (const [group, expected] of Object.entries(expectedGroupFixtures)) {
    const actual = fixtures.filter(fixture => fixture.group === group);
    expect(actual.every(fixture => fixture.date.startsWith('2023-11-'))).toBe(true);
    expect(actual.map(({ number, date, home, away }) => `${number} ${date.slice(-2)} ${teamCodes[home]} ${teamCodes[away]}`))
      .toEqual(expected.split(', '));
  }
}

describe('Indonesia 2023 U-17 World Cup', () => {
  it('keeps the published birth cohort, 24 countries and round-of-16 advancement', () => {
    expect(edition).toMatchObject({
      id: 'u17-2023', year: 2023, host: 'Indonesia', ageGrade: 17, birthYears: [2006, 2008],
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

  it('retains the actual local date and published sides of every group fixture', () => {
    assertGroupSchedule(groupFixtures);
  });

  it('detects the England home-side reversal in the RSSSF listing of match 6', () => {
    const original = groupFixtures.find(fixture => fixture.number === 6)!;
    expect(original.home).toBe('New Caledonia');
    const reversed = { ...original, home: original.away, away: original.home };
    expect(reversed).not.toEqual(original);
    expect(() => assertGroupSchedule(groupFixtures.map(fixture => fixture === original ? reversed : fixture))).toThrow();
  });

  it('uses the 16 numbered Indonesia knockout slots and their actual dates', () => {
    expect(knockoutFixtures.map(({ number, date, home, away }) => `${number} ${date} ${home} ${away}`)).toEqual([
      '37 2023-11-20 2A 2C', '38 2023-11-20 1B 3A/C/D',
      '39 2023-11-22 1E 2D', '40 2023-11-21 1D 3B/E/F',
      '41 2023-11-21 1A 3C/D/E', '42 2023-11-22 1C 3A/B/F',
      '43 2023-11-21 2B 2F', '44 2023-11-21 1F 2E',
      '45 2023-11-24 W38 W44', '46 2023-11-24 W37 W40',
      '47 2023-11-25 W39 W42', '48 2023-11-25 W43 W41',
      '49 2023-11-28 W46 W45', '50 2023-11-28 W47 W48',
      '51 2023-12-01 L49 L50', '52 2023-12-02 W49 W50',
    ]);
  });

  it('keeps the stage windows aligned and every tied knockout straight to penalties', () => {
    for (const [index, window] of edition.calendar.entries()) {
      const fixtures = index === 0 ? groupFixtures : knockoutFixtures.filter(fixture => fixture.stage === window.stage);
      const dates = fixtures.map(({ date }) => date).sort();
      expect(dates[0]).toBe(window.from);
      expect(dates[dates.length - 1]).toBe(window.through);
    }
    expect(edition.knockoutTie).toBe('straight-to-penalties');
    expect(knockoutFixtures.map(({ tie }) => tie)).toEqual(Array(16).fill('straight-to-penalties'));
  });
});
