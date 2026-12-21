import { afterEach, expect, it, vi } from 'vitest';
import { registerLeagueOverrides, startCareer } from '@/lib/clubManager';
import { clubManagerSeasonReport } from '@/lib/clubManagerSeasonReport';
import { openSpanishPlayoffs } from '@/lib/clubManagerSpanishPlayoffs';
import { gameScreenSummary } from '@/lib/gameScreenSummary';
import { buildReportContext, registerClubManagerReport, registerGameScreenReport } from '@/lib/reportContext';

afterEach(() => {
  registerLeagueOverrides(null);
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
});
it('shows the promotion stage and both table statuses without naming the club or reading when declined', () => {
  const c = startCareer('Girona', 'now', undefined, undefined, undefined, undefined, { spanishPlayoffs: true });
  c.spanishPlayoffs = openSpanishPlayoffs(1, ['Girona', 'Private FC', 'Other', 'Fourth']);
  c.week = c.calendar.length;
  c.calendar.push({ type: 'promotion', round: 8 }, { type: 'promotion', round: 9 });
  const upper = c.world!.laliga;
  upper.table = upper.table.map(row => ({ ...row, w: 0, d: 38, l: 0 }));
  const state = { phase: 'hub' as const, career: c, slots: [], saveFailed: true, saveMoved: false };
  const read = vi.fn(() => clubManagerSeasonReport(state));
  const clear = registerClubManagerReport(read);
  const search = registerGameScreenReport('club-manager', () => ({ phase: 'buy', searchActive: true, matches: 0 }));
  window.history.replaceState({}, '', '/club-manager');
  try {
    expect(buildReportContext({}, 'footer-report-button', false)).not.toHaveProperty('clubManagerSeason');
    expect(buildReportContext({}, 'footer-report-button', true, 'soccer-career')).not.toHaveProperty('clubManagerSeason');
    expect(read).not.toHaveBeenCalled();
    const before = JSON.stringify(c);
    const draw = vi.spyOn(Math, 'random');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const report = buildReportContext();
    expect(report).toMatchObject({
      contextTruncated: false,
      clubManagerSeason: { promotion: { format: 'segunda', partnerTable: 'complete', tier: 2, remaining: 2 } },
    });
    const combined = gameScreenSummary('site', report);
    expect(combined?.heading).toContain('Player search');
    for (const value of ['Save failed', 'Upper division table complete', 'Playoff dates left 2', 'No results', 'Segunda playoff']) {
      expect(combined?.details).toContain(value);
    }
    expect(JSON.stringify(report)).not.toMatch(/Girona|Private FC|worldSeed|clubName|squad/);
    expect(JSON.stringify(c)).toBe(before);
    expect(draw).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    search();
    c.spanishPlayoffs.final = { home: 'Private FC', away: 'Girona', homeGoals: 1, awayGoals: 1, winner: 'Girona' };
    c.week += 2;
    expect(gameScreenSummary('club-manager', buildReportContext())?.details).toContain('Won decider');
    upper.table[0].d--;
    expect(gameScreenSummary('site', buildReportContext())?.details).toContain('Upper division table unfinished');
    upper.table.pop();
    expect(gameScreenSummary('site', buildReportContext())?.details).toContain('Upper division table membership mismatch');
    upper.table = [];
    expect(gameScreenSummary('site', buildReportContext())?.details).toContain('Upper division table missing');
  } finally { clear(); search(); }
});
it('reads older reviews without a search and ignores foreign paths and unrecognized text', () => {
  const context = { path: '/club-manager/', clubManagerSeason: { phase: 'seasonEnd', rank: 'raw',
    competition: 'untrusted', season: 2, review: { season: 1, outcome: 'down' },
    promotion: { tier: 2, format: '__proto__', partnerTable: 'raw', remaining: -1, outcome: 'raw' },
    save: { slot: 'damaged', moved: true, restoredCheckpoint: true } } };
  const summary = gameScreenSummary('Club Manager', context);
  expect(summary?.heading).toBe('Club Manager · Season review');
  expect(summary?.details).toContain('Relegated in season 1');
  expect(summary?.details).toContain('Checkpoint restored');
  expect(summary?.details).not.toMatch(/untrusted|raw|proto|Playoff/);
  expect(gameScreenSummary('soccer-career', context)).toBeNull();
  expect(gameScreenSummary('site', { ...context, path: '/something-else' })).toBeNull();
  expect(gameScreenSummary('site', { ...context, clubManagerSeason: { phase: 'constructor' } })).toBeNull();
});
