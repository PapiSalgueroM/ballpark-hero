import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { YOUTH_WORLD_CUPS_2025 } from '@/data/soccerYouthWorldCup2025';
import { eligibleYouthWorldCups, readYouthWorldCupEntry, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';

describe('2025 Soccer Career youth World Cups', () => {
  // Digests of the independent RSSSF schedules in Group|Local date|First listed team|Second listed team order.
  it.each([
    ['u17-2025', 48, 72, 'e3a277b2b2e349b8f040d164b15920c03473e4c8d6de8922ff99f5c22af71310'],
    ['u20-2025', 24, 36, 'd78b303d0f136219e0a27f682473f388278f9ef5d195678b713726860f72a7ab'],
  ] as const)('matches the published field and dated fixtures for %s', (id, teams, matches, expected) => {
    const edition = YOUTH_WORLD_CUPS_2025.find(edition => edition.id === id)!;
    expect(new Set(edition.groups.flatMap(group => group.teams)).size).toBe(teams);
    const fixtures = youthWorldCupGroupFixtures(edition);
    expect(fixtures).toHaveLength(matches);
    expect(new Set(fixtures.map(fixture => fixture.id)).size).toBe(matches);
    const rows = fixtures.map(({ group, date, home, away }) => [group, date, home, away].join('|')).sort();
    const digest = (lines: string[]) => createHash('sha256').update(lines.join('\n')).digest('hex');
    expect(digest(rows)).toBe(expected);
    expect(digest(rows.slice(1))).not.toBe(expected);
  });

  it('uses separate birth cohorts, fields and host-local calendars', () => {
    const entries = (birthYear: number, nationality = 'Japan', year = 2025) => eligibleYouthWorldCups(year, nationality, birthYear);
    expect(entries(2004)).toEqual([]);
    expect(entries(2005).map(entry => entry.edition.id)).toEqual(['u20-2025']);
    expect(entries(2007).map(entry => entry.edition.id)).toEqual(['u20-2025']);
    expect(entries(2008).map(entry => entry.edition.id)).toEqual(['u20-2025', 'u17-2025']);
    expect(entries(2009).map(entry => entry.edition.id)).toEqual(['u20-2025', 'u17-2025']);
    expect(entries(2010).map(entry => entry.edition.id)).toEqual(['u17-2025']);
    expect(entries(2011)).toEqual([]);
    expect(entries(2008, 'Japan', 2026)).toEqual([]);
    expect(entries(2009, 'England').map(entry => entry.edition.id)).toEqual(['u17-2025']);
    expect(entries(2008, 'South Korea').map(entry => entry.group)).toEqual(['B', 'F']);
    expect(entries(2009, 'Northern Ireland')).toEqual([]);

    const [u20, u17] = entries(2008);
    expect(u20.edition).toMatchObject({ host: 'Chile', roundOf: 16, bestThirdPlaces: 4, knockoutTie: 'extra-time-then-penalties' });
    expect(u17.edition).toMatchObject({ host: 'Qatar', roundOf: 32, bestThirdPlaces: 8, knockoutTie: 'straight-to-penalties' });
    expect(u20.edition.calendar.at(-1)).toEqual({ stage: 'final', from: '2025-10-19', through: '2025-10-19' });
    expect(u17.edition.calendar.at(-1)).toEqual({ stage: 'final', from: '2025-11-27', through: '2025-11-27' });
    expect(u20.fixtures.map(fixture => fixture.date)).toEqual(['2025-09-27', '2025-09-30', '2025-10-03']);
    expect(u17.fixtures.map(fixture => fixture.date)).toEqual(['2025-11-03', '2025-11-06', '2025-11-09']);
  });

  it('reopens a tournament with its verified fixtures and rejects invalid youth entries', () => {
    const held = { editionId: 'u17-2025', nationality: 'Republic of Ireland', birthYear: 2009 };
    const entry = readYouthWorldCupEntry(JSON.parse(JSON.stringify(held)));
    expect(entry?.nationality).toBe('Ireland');
    expect(entry?.group).toBe('J');
    expect(entry?.fixtures.map(fixture => fixture.id)).toEqual(['u17-2025:J:1:2', 'u17-2025:J:2:2', 'u17-2025:J:3:1']);
    expect(readYouthWorldCupEntry({ ...held, editionId: 'u20-2025' })).toBeNull();
    expect(readYouthWorldCupEntry({ ...held, editionId: 'senior-world-cup' })).toBeNull();
    expect(readYouthWorldCupEntry({ ...held, nationality: 'Northern Ireland' })).toBeNull();
    expect(readYouthWorldCupEntry({ ...held, birthYear: '2009' })).toBeNull();
    expect(readYouthWorldCupEntry({ ...held, birthYear: 2009.5 })).toBeNull();
    expect(readYouthWorldCupEntry(null)).toBeNull();
  });
});
