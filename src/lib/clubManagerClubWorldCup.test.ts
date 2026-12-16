import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { finishSeason, loadCareer, saveCareer, SAVE_KEY, startCareer, startNextSeason } from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { saveFence } from '@/lib/saveFence';
import { readClubWorldCupOtherKnockouts, readClubWorldCupOwnKnockouts } from '@/lib/soccerClubWorldCup';
import { CLUB_WORLD_CUP_2025_SCHEDULE } from '@/data/clubWorldCup2025Schedule';

describe('Club Manager 2025 Club World Cup', () => {
  beforeAll(async () => { await ensureEraRosters('era2020'); });
  beforeEach(() => { saveFence.release(SAVE_KEY); localStorage.clear(); });
  afterEach(() => { vi.restoreAllMocks(); saveFence.release(SAVE_KEY); });

  it('keeps a verified entrant’s simulated group and bracket through season review, save and club change', () => {
    const before = startCareer('Chelsea', 'era2020');
    const ready = { ...before, season: 5, week: before.calendar.length, worldSeed: 34 };
    const first = finishSeason(ready);
    const cup = first.state.clubWorldCup2025!;
    expect(cup).toMatchObject({ edition: 2025, club: 'Chelsea', group: 'D' });
    expect(cup.table.map(row => row.club).sort()).toEqual(['Chelsea', 'Esperance', 'Flamengo', 'LAFC']);
    const groupMatches = cup.matches.filter(match => match.stage === 'Group');
    expect(groupMatches.map(({ home, away }) => [home, away])).toEqual([
      ['Chelsea', 'LAFC'], ['Flamengo', 'Chelsea'], ['Esperance', 'Chelsea'],
    ]);
    expect(groupMatches.map(match => match.schedule)).toEqual([
      { matchNumber: 6, date: '2025-06-16', venue: 'Mercedes-Benz Stadium' },
      { matchNumber: 22, date: '2025-06-20', venue: 'Lincoln Financial Field' },
      { matchNumber: 40, date: '2025-06-24', venue: 'Lincoln Financial Field' },
    ]);
    expect(cup.otherGroupMatches?.map(match => [match.home, match.away, match.schedule?.matchNumber])).toEqual([
      ['Flamengo', 'Esperance', 8], ['LAFC', 'Esperance', 23], ['LAFC', 'Flamengo', 39],
    ]);
    const ownKnockouts = cup.matches.filter(match => match.stage !== 'Group');
    expect(cup.otherKnockoutMatches).toHaveLength(15 - ownKnockouts.length);
    expect([...ownKnockouts, ...cup.otherKnockoutMatches!].map(match => match.schedule?.matchNumber).sort())
      .toEqual(Array.from({ length: 15 }, (_, index) => 49 + index));
    expect(cup.matches.every(match => match.home === 'Chelsea' || match.away === 'Chelsea')).toBe(true);
    expect(finishSeason(ready).state.clubWorldCup2025).toEqual(cup);
    expect(first.state.squad).toEqual(ready.squad);
    expect(first.state.week).toBe(ready.week);
    expect(saveCareer(first.state)).toBe(true);
    const loaded = loadCareer()!;
    expect(loaded.clubWorldCup2025).toEqual(cup);
    expect(readClubWorldCupOtherKnockouts(loaded.clubWorldCup2025!)).toEqual(cup.otherKnockoutMatches);
    const moved = startNextSeason(loaded, 'Arsenal');
    expect(moved.clubName).toBe('Arsenal');
    expect(moved.clubWorldCup2025).toEqual(cup);

    // Older saves recorded the same simulated scores in draw-list order.
    const { otherGroupMatches: _otherGroupMatches, otherKnockoutMatches: _otherKnockoutMatches, ...olderCup } = cup;
    const archive = { ...olderCup, matches: [
      groupMatches[1], groupMatches[2], groupMatches[0], ...cup.matches.filter(match => match.stage !== 'Group'),
    ].map(({ schedule: _schedule, ...match }) => match) };
    expect(saveCareer({ ...ready, clubWorldCup2025: archive })).toBe(true);
    const loadedArchive = loadCareer()!;
    expect(loadedArchive.clubWorldCup2025).toEqual(archive);
    expect(finishSeason(loadedArchive).state.clubWorldCup2025).toEqual(archive);
    expect(loadedArchive.clubWorldCup2025!.otherGroupMatches).toBeUndefined();
    expect(readClubWorldCupOtherKnockouts(loadedArchive.clubWorldCup2025!)).toBeUndefined();
    expect(loadedArchive.clubWorldCup2025!.matches.every(match => !('schedule' in match))).toBe(true);
  });

  it('keeps non-entrants, incomplete seasons and other summers out of the historical event', () => {
    const arsenal = startCareer('Arsenal', 'era2020');
    expect(finishSeason({ ...arsenal, season: 5, week: arsenal.calendar.length }).state.clubWorldCup2025).toBeUndefined();
    const chelsea = startCareer('Chelsea', 'era2020');
    expect(finishSeason({ ...chelsea, season: 5, week: chelsea.calendar.length - 1 }).state.clubWorldCup2025).toBeUndefined();
    expect(finishSeason({ ...chelsea, season: 6, week: chelsea.calendar.length }).state.clubWorldCup2025).toBeUndefined();
  });

  it('adds the historical trophy to the cabinet and review exactly once for a simulated win', () => {
    const chelsea = startCareer('Chelsea', 'era2020');
    const ready = { ...chelsea, season: 5, week: chelsea.calendar.length };
    let winner: ReturnType<typeof finishSeason> | undefined;
    for (let worldSeed = 1; worldSeed <= 60 && !winner; worldSeed++) {
      const finished = finishSeason({ ...ready, worldSeed });
      if (finished.state.clubWorldCup2025?.result === 'Winner') winner = finished;
    }
    expect(winner).toBeDefined();
    const trophy = { name: 'Club World Cup', emoji: '🌐', season: 5, minor: true };
    expect(winner!.state.trophies.filter(t => t.name === trophy.name)).toEqual([trophy]);
    expect(winner!.summary.trophies).toContain(trophy.name);
    expect(finishSeason(winner!.state).state.trophies.filter(t => t.name === trophy.name)).toEqual([trophy]);

    const winningBytes = JSON.stringify(winner!.state);
    const original = loadCareer(winningBytes)!.clubWorldCup2025!;
    expect(readClubWorldCupOwnKnockouts(original)?.at(-1)).toMatchObject({ stage: 'Final', winner: original.club });
    const losingCopy = loadCareer(winningBytes)!;
    const losingFinal = losingCopy.clubWorldCup2025!.matches.at(-1)!;
    if (losingFinal.home === original.club) losingFinal.awayGoals = 20;
    else losingFinal.homeGoals = 20;
    const wrongDateCopy = loadCareer(winningBytes)!;
    const [date, venue] = CLUB_WORLD_CUP_2025_SCHEDULE[61];
    wrongDateCopy.clubWorldCup2025!.matches.at(-1)!.schedule = { matchNumber: 62, date, venue };
    for (const altered of [losingCopy, wrongDateCopy]) {
      const admitted = loadCareer(JSON.stringify(altered))!.clubWorldCup2025!;
      expect(readClubWorldCupOwnKnockouts(admitted)).toBeUndefined();
      expect(readClubWorldCupOtherKnockouts(admitted)).toBeUndefined();
      expect(admitted).toEqual(altered.clubWorldCup2025);
    }
    expect(JSON.stringify(winner!.state)).toBe(winningBytes);
  });
});
