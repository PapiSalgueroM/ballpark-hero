import { afterEach, describe, expect, it, vi } from 'vitest';
import { beginLeagueCoachSeason, finishSeason, registerLeagueOverrides, saveCareer, startCareer, startNextSeason, loadCareer } from './clubManager';
import { clubManagerSeasonReport } from './clubManagerSeasonReport';
import { buildReportContext, registerClubManagerReport } from './reportContext';
import './clubManagerTactics';

afterEach(() => {
  registerLeagueOverrides(null);
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
});

describe('Club Manager voluntary season reports', () => {
  it.each([17, 18])('keeps the tied finish in place %i through the review, reload and summer', place => {
    const c = beginLeagueCoachSeason(startCareer('Hull City'));
    c.week = c.calendar.length;
    const clubs = [...c.table.map(row => row.club).filter(name => name !== c.clubName)];
    clubs.splice(place - 1, 0, c.clubName);
    // Clubs 17 and 18 split their two matches. The upper side wins its game by three.
    c.table = clubs.map((club, index) => {
      const split = index === 16 || index === 17;
      const w = split ? 5 : (19 - index) * 2, l = 38 - w;
      return { club, w, d: 0, l, gf: w + (index === 16 ? 2 : 0), ga: l + (index === 17 ? 2 : 0), pts: w * 3 };
    });
    // The older two-division format promotes the first three clubs on their recorded order.
    delete c.championshipPlayoffRules;
    c.world!.championship.table = c.world!.championship.table.map((row, i) => ({
      ...row, w: 46 - i * 2, d: 0, l: i * 2, pts: 3 * (46 - i * 2),
    }));
    const focused = finishSeason(c).state;
    expect(saveCareer(focused)).toBe(true);
    const read = loadCareer()!;
    const state = { phase: 'seasonEnd' as const, career: read, slots: [], saveFailed: false, saveMoved: false };
    const numbers = clubManagerSeasonReport(state);
    expect(numbers).toMatchObject({
      competition: 'Premier League', season: 1, rank: place, points: 15, leagueMatchesPlayed: 38, leagueMatchesRemaining: 0,
      automaticDropBoundary: { lastOutsideDropRank: 17, pointsGap: 0 },
      review: { season: 1, rank: place, points: 15, outcome: place === 17 ? 'escape' : 'down',
        nextLeague: place === 17 ? 'Premier League' : 'EFL Championship' },
    });
    const readOnce = vi.fn(() => clubManagerSeasonReport(state));
    const release = registerClubManagerReport(readOnce);
    try {
      window.history.replaceState({}, '', '/club-manager/');
      const random = vi.spyOn(Math, 'random');
      const write = vi.spyOn(Storage.prototype, 'setItem');
      expect(readOnce).not.toHaveBeenCalled();
      for (const source of ['game-report-button', 'footer-report-button'] as const) {
        const report = buildReportContext({}, source);
        expect(report.clubManagerSeason).toEqual(numbers);
        expect(report.contextTruncated).toBe(false);
        expect(JSON.stringify(report)).not.toMatch(/Hull City|squad|worldSeed|clubName|playerId/);
      }
      expect(readOnce).toHaveBeenCalledTimes(2);
      expect(random).not.toHaveBeenCalled();
      expect(write).not.toHaveBeenCalled();
      window.history.replaceState({}, '', '/soccer-career');
      expect(buildReportContext()).not.toHaveProperty('clubManagerSeason');
      expect(readOnce).toHaveBeenCalledTimes(2);
    } finally { release(); }
    window.history.replaceState({}, '', '/club-manager');
    expect(buildReportContext()).not.toHaveProperty('clubManagerSeason');
    const next = startNextSeason(read);
    expect(clubManagerSeasonReport({ ...state, phase: 'hub', career: next })).toMatchObject({
      season: 2, competition: numbers.review?.nextLeague, leagueMatchesPlayed: 0, review: numbers.review,
    });
  });

  it('can report a damaged or moved slot with no readable career', () => {
    expect(clubManagerSeasonReport({ career: null, phase: 'resume', saveFailed: true, saveMoved: true,
      slots: [{ active: true, damaged: true, slot: 2, summary: null }] })).toEqual({
      phase: 'resume', save: { writeWarning: true, moved: true, restoredCheckpoint: false, slot: 'damaged' },
    });
  });
});
