import { describe, expect, it } from 'vitest';
import { dutyRecovery, type DutyTrip } from './soccerCareerDutyRecovery';
import { advancePlayedLeague, openPlayedLeague, readPlayedLeague, recordDutyReturn, type PlayedLeague } from './soccerCareerPlayedLeague';

const trip: DutyTrip = {
  nation: 'England', clubCountry: 'England', round: 6, minutesPerGame: 65,
  dates: ['2026-09-26', '2026-09-29', '2026-10-03', '2026-10-06'],
};

function beforeBreak(seed: number, position = 'ST', entry: number | null = 1) {
  const members = Array.from({ length: 20 }, (_, i) => ({ club: 'Club ' + i, strength: 70 }));
  let league = openPlayedLeague({
    year: 2026, club: members[0].club, members, league: 'Premier League', seed,
    player: { position, goalShare: position === 'GK' ? 0 : 0.8, assistShare: 0.12,
      appearances: Array.from({ length: 38 }, () => entry ? { onAt: entry, offAt: 91 } : null) },
  })!;
  for (let i = 0; i < 5; i++) league = advancePlayedLeague(league);
  return league;
}

describe('First league game back from the 2026 Nations League', () => {
  it('counts listed hosts relative to the club and uses only games played', () => {
    const league = beforeBreak(2);
    const home = dutyRecovery(league, trip)!;
    const abroad = dutyRecovery(league, { ...trip, clubCountry: 'Wales' })!;
    expect(home).toMatchObject({ clearDays: 3, trips: 2, minutes: 70 });
    expect(abroad.trips).toBe(4);
    expect(abroad.minutes).toBeLessThan(home.minutes);
    expect(dutyRecovery(league, { ...trip, dates: ['2026-09-29'] })).toMatchObject({ clearDays: 10, trips: 1, minutes: 90 });
    expect(dutyRecovery(league, { ...trip, dates: ['2026-10-06'] })).toMatchObject({ clearDays: 3, trips: 0, minutes: 90 });
    expect(dutyRecovery(league, { ...trip, dates: [] })).toBeUndefined();
    expect(dutyRecovery(league, { ...trip, minutesPerGame: 34 })?.minutes).toBe(90);
  });

  it('never turns a rest into selection or an early goalkeeper substitution', () => {
    for (const [league, minutes] of [[beforeBreak(4, 'ST', null), 0], [beforeBreak(4, 'CM', 66), 25],
      [beforeBreak(4, 'GK'), 90]] as const) {
      const start = recordDutyReturn(league, { ...trip, minutesPerGame: 90 });
      expect(start.dutyReturns?.[0]).toMatchObject({ planned: minutes, minutes });
      expect(advancePlayedLeague(start).rounds[5].appearance).toEqual(league.player.appearances[5]);
      expect(recordDutyReturn(start, trip)).toBe(start);
    }
  });

  it('rejects other dates, repeated or reversed games, stale replies and corrupt return data', () => {
    const league = beforeBreak(4);
    for (const dates of [[], ['2026-09-27'], ['2026-11-15'], [...trip.dates].reverse(), [trip.dates[0], trip.dates[0]]]) {
      expect(recordDutyReturn(league, { ...trip, dates })).toBe(league);
    }
    expect(recordDutyReturn(league, { ...trip, round: 11 })).toBe(league);
    const after = advancePlayedLeague(league);
    expect(recordDutyReturn(after, trip)).toBe(after);
    const saved = advancePlayedLeague(recordDutyReturn(league, trip));
    for (const dutyReturns of [null, {}, [], [null], [undefined], undefined, [...saved.dutyReturns!, ...saved.dutyReturns!]]) {
      expect(readPlayedLeague({ ...saved, dutyReturns })).toBeNull();
    }
    for (const year of [2025, 2027]) expect(dutyRecovery({ ...league, year }, trip)).toBeUndefined();
    expect(dutyRecovery({ ...league, league: 'Championship' }, trip)).toBeUndefined();
  });

  it('removes only personal credit after the player comes off without moving a goal or a score', () => {
    const timeline = (league: PlayedLeague) => league.rounds[5].goals.map(({ minute, side }) => [minute, side]);
    let changed = 0;
    for (let seed = 0; seed < 32; seed++) {
      const start = beforeBreak(seed);
      const regular = advancePlayedLeague(start);
      const capped = advancePlayedLeague(recordDutyReturn(start, trip));
      expect(capped.edition).toBe(regular.edition);
      expect(capped.rounds[5].scores).toEqual(regular.rounds[5].scores);
      expect(timeline(capped)).toEqual(timeline(regular));
      expect(readPlayedLeague(JSON.parse(JSON.stringify(capped)))).toBeTruthy();
      for (const [index, goal] of regular.rounds[5].goals.entries()) {
        const final = capped.rounds[5].goals[index];
        if (goal.minute > 70 && goal.credit) changed++;
        expect(final.credit).toBe(goal.minute <= 70 ? goal.credit : undefined);
      }
    }
    expect(changed).toBeGreaterThan(0);
  });
});
