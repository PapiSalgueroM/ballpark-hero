import { afterEach, describe, expect, it, vi } from 'vitest';
import { playNextEntry, startCareer, type CareerState } from './clubManager';
import { seasonDays, windowOpenLine } from './clubManagerCalendar';

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function calendar(career: CareerState, kind: 'summer' | 'january') {
  const days = seasonDays(career);
  const span = days.windows.find(w => w.kind === kind)!;
  return {
    strip: windowOpenLine(career, span, days.entryDates),
    markers: [...days.entryDays.values()].filter(d => d.deadline === kind).map(d => d.weekIdx),
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Club Manager transfer window calendar', () => {
  it.each([
    { club: 'Arsenal', seed: 3001, summerOrdinal: '5th', januaryOrdinal: '5th', summerNights: 1, januaryNights: 2 },
    { club: 'Everton', seed: 3000, summerOrdinal: '4th', januaryOrdinal: '3rd', summerNights: 0, januaryNights: 0 },
  ])('keeps the projection and the reviewed grid on the actual closing fixtures for $club', witness => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(witness.seed));
    vi.spyOn(Date, 'now').mockReturnValue(1757000000000);
    let state = startCareer(witness.club, 'now');
    let closed = 0;
    const summer = calendar(state, 'summer');
    let january: ReturnType<typeof calendar>;
    let januaryStart = 0;
    for (let i = 0; i < 80 && closed < 2 && !state.sacked; i++) {
      const before = state.transferWindow;
      const step = playNextEntry(state, { skipHalftime: true });
      state = step.state;
      if (step.kind === 'window') {
        januaryStart = state.week;
        january = calendar(state, 'january');
      }
      if (!before || state.transferWindow !== null) continue;
      const deadline = state.week - 1;
      const from = before === 'summer' ? 0 : januaryStart;
      const played = state.resultLog!.filter(r => r.week >= from && r.week <= deadline);
      const nights = played.filter(r => state.calendar[r.week].night);
      const ordinal = before === 'summer' ? witness.summerOrdinal : witness.januaryOrdinal;
      const date = before === 'summer' ? 'Sat 29 Aug' : 'Sat 23 Jan';
      const forecast = before === 'summer' ? summer : january!;
      expect(nights).toHaveLength(before === 'summer' ? witness.summerNights : witness.januaryNights);
      expect(nights.every(r => r.competition === 'uclGroup')).toBe(true);
      expect(played).toHaveLength(parseInt(ordinal));
      expect.soft(forecast.markers).toEqual([deadline]);
      expect.soft(forecast.strip).toContain(`Deadline day is ${date}, your ${ordinal} match`);
      const reopened = calendar(JSON.parse(JSON.stringify(state)), before);
      expect.soft(reopened.markers).toEqual([deadline]);
      expect.soft(reopened.strip).toBe(forecast.strip);
      closed++;
    }
    expect(closed).toBe(2);
  });
});
