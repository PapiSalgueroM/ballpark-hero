import { act, renderHook, waitFor } from '@testing-library/react';
import { joinClubNow, simToWeek } from '@/lib/clubManagerCalendar';
import { useClubManager } from '@/hooks/useClubManager';
import { jobHuntOf } from '@/lib/clubManagerJobHunt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DAILY_START, SAVE_KEY, acceptWildernessJob, enterWilderness, careerLeagueOf, finishSeason, fixtureFor, leagueRounds, livePenaltyEligible, loadCareer,
  playNextEntry, registerCustomClub, registerLeagueOverrides, resumeMatch, saveCareer, secondLegContext,
  sortedLeagueTable, sortedWorldTable, startCareer, startNextSeason, type CareerState, type StartCareerOptions,
} from '@/lib/clubManager';
import { ensureRealLeagueFixtures } from '@/lib/clubManagerFixtures';
import { drawSpanishFinal, openSpanishPlayoffs, simulateSpanishLeg } from '@/lib/clubManagerSpanishPlayoffs';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { saveFence } from '@/lib/saveFence';
import { mulberry32 } from '@/lib/leagueCore';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
}));

const RULES = { spanishPlayoffs: true } as const;
const quick = { skipHalftime: true, noCoach: true } as const;
function finalDay(place: number, club = 'Girona', opts: StartCareerOptions = RULES) {
  const state = startCareer(club, undefined, undefined, undefined, undefined, undefined, opts);
  const ordered = state.leagueClubs.filter(name => name !== club);
  ordered.splice(place - 1, 0, club);
  const table = (clubs: string[], games: number) => clubs.map((name, i) => {
    const pts = games * 3 - 5 - 4 * i;
    const w = Math.floor(pts / 3), d = pts % 3;
    return { club: name, w, d, l: games - w - d, pts, gf: games * 2 - i, ga: i };
  });
  state.table = table(ordered, 37);
  for (const world of Object.values(state.world ?? {})) {
    world.round = leagueRounds(world.table.length);
    if (world.table.length === 20) world.table = table(world.table.map(row => row.club), world.round);
  }
  state.week = state.calendar.findIndex(entry => entry.type === 'league' && entry.round === 37);
  state.boardConfidence = 100;
  return state;
}
function lastDay(place: number, club?: string, opts?: StartCareerOptions) {
  const state = playNextEntry(finalDay(place, club, opts), quick).state;
  expect(sortedLeagueTable(state)[place - 1].club).toBe(state.clubName);
  return state;
}
// No assertion inspects the RNG call log. Keep the exact stream
// without retaining every draw made by every club for the season.
const originalRandom = Math.random;
beforeEach(async () => {
  localStorage.clear();
  saveFence.release(SAVE_KEY);
  registerLeagueOverrides(null);
  registerCustomClub(null);
  Math.random = mulberry32(542);
  await ensureRealLeagueFixtures('laliga-2026-27-v1');
});
afterEach(() => {
  Math.random = originalRandom;
  saveFence.release(SAVE_KEY);
  registerLeagueOverrides(null);
  registerCustomClub(null);
  vi.restoreAllMocks();
});

describe('Segunda promotion', () => {
  it('requires both semi-finals and gives the higher finisher the second leg of the final', () => {
    const field = openSpanishPlayoffs(1, ['3','4','5','6']);
    expect(field.semis.map(t => [t.home, t.away])).toEqual([['6','3'],['5','4']]);
    field.semis[0].winner = '6';
    drawSpanishFinal(field);
    expect(field.final).toBeUndefined();
    field.semis[1].winner = '5';
    drawSpanishFinal(field);
    expect(field.final).toMatchObject({ home: '6', away: '5' });
    const firstDraw = field.final;
    drawSpanishFinal(field);
    expect(field.final).toBe(firstDraw);
  });
  it.each([[0,0,'3'],[0,1,'6'],[1,0,'3']] as const)('settles a level aggregate after extra time (%i–%i)', (home, away, winner) => {
    const tie = openSpanishPlayoffs(1, ['3','4','5','6']).semis[0];
    simulateSpanishLeg(tie, 1, () => [2,1]);
    const calls: string[] = [];
    simulateSpanishLeg(tie, 2, (host, visitor, period) => {
      calls.push([host, visitor, period].join('/'));
      return period === 'return' ? [1,0] : [home,away];
    });
    expect(calls).toEqual(['3/6/return', '3/6/extra']);
    expect(tie).toMatchObject({ aet: true, homeGoals: 2 + away, awayGoals: 2 + home, winner });
    expect(tie.pens).toBeUndefined();
    simulateSpanishLeg(tie, 2, () => { throw Error('Played a finished tie again'); });
  });
  it.each([3,4,5,6])('schedules both rounds for position %i, without an invented finalist', place => {
    const state = lastDay(place);
    const knockout = state.calendar.filter(entry => entry.type === 'promotion');
    expect(knockout).toHaveLength(4);
    expect(knockout.map(entry => fixtureFor(state, entry)?.home)).toEqual([place > 4, place <= 4, undefined, undefined]);
    expect(startNextSeason(state)).toBe(state);
    expect(() => finishSeason(state)).toThrow(/fixtures still to play/);
  });
  it('keeps the existing third place exchange for saves without the rule', () => {
    const state = lastDay(3, 'Girona', {});
    expect(state.spanishPlayoffs).toBeUndefined();
    expect(careerLeagueOf(startNextSeason(state)).id).toBe('laliga');
  });
  it.each([2,7])('simulates the playoff for a club finishing %i', place => {
    const state = lastDay(place);
    expect(state.calendar.some(row => row.type === 'promotion')).toBe(false);
    expect(state.spanishPlayoffs?.final?.winner).toBeTruthy();
    expect(careerLeagueOf(startNextSeason(state)).id).toBe(place === 2 ? 'laliga' : 'segunda');
  });
  it('preserves the top-flight exchange and replaces only the three relegated clubs', () => {
    const state = lastDay(20, 'Real Madrid');
    const field = state.spanishPlayoffs!;
    expect(field.seeds).toContain(field.final?.winner);
    const done = playNextEntry(state, quick);
    expect(done.kind).toEqual('seasonOver');
    const next = startNextSeason(finishSeason(done.state).state);
    expect(next.leagueOverrides!.laliga).toContain(field.final!.winner);
    expect(next.leagueOverrides!.laliga.filter(name => !state.leagueClubs.includes(name))).toHaveLength(3);
    expect(new Set([...next.leagueOverrides!.laliga, ...next.leagueOverrides!.segunda]).size).toBe(40);
    expect(careerLeagueOf(next).id).toBe('segunda');
    expect(next.spanishPlayoffs).toBeUndefined();
    expect(next.spanishPlayoffRules).toBe(true);
  });
  it('excludes non-Spanish and Daily starts', () => {
    expect(startCareer('Burnley', undefined, undefined, undefined, undefined, undefined, RULES).spanishPlayoffRules).toBeUndefined();
    expect(startCareer('Girona', undefined, undefined, undefined, undefined, undefined, { ...DAILY_START, ...RULES }).spanishPlayoffRules).toBeUndefined();
  });

  it.each([[3, 2, true], [6, 7, false]] as const)('resolves a tied final for the club in position %i on its league finish', (place, seed, up) => {
    let state = lastDay(place);
    const table = structuredClone(state.table);
    Math.random = mulberry32(seed);
    const first = playNextEntry(state, quick);
    const second = playNextEntry(first.state, quick);
    expect(first.report?.tie?.leg).toBe(1);
    expect(second.report?.tie).toMatchObject({ leg: 2, through: true, leg1Mine: first.report?.tie?.aggMine });
    state = second.state;
    const home = place === 6;
    expect(fixtureFor(state, state.calendar[state.week])).toMatchObject({ home, compLabel: 'Segunda playoff final · first leg' });
    const awayLeg = playNextEntry(state, quick);
    const beforeReturn = awayLeg.state;
    expect(fixtureFor(beforeReturn, beforeReturn.calendar[beforeReturn.week])).toMatchObject({ home: !home, extraTime: true });
    expect(secondLegContext(beforeReturn, beforeReturn.week, 0, 0)).toMatchObject({
      leg1Home: home, awayGoalsRule: false, leg1Mine: awayLeg.report?.tie?.aggMine, leg1Theirs: awayLeg.report?.tie?.aggTheirs,
    });
    const decider = playNextEntry(beforeReturn, quick);
    expect(decider.report?.decidedBy).toBe('aet');
    expect(decider.report?.shootout).toBeUndefined();
    expect(decider.report?.tie).toMatchObject({ leg: 2, byLeaguePosition: true, through: up });
    expect(decider.report?.events.join(' ')).toMatch(/higher league finish/);
    expect(decider.state.table).toEqual(table);
    expect(decider.state.spanishPlayoffs?.final?.winner === 'Girona').toBe(up);
    const summary = finishSeason(decider.state);
    expect(summary.summary.fate === 'up').toBe(up);
    const next = startNextSeason(summary.state);
    expect(careerLeagueOf(next).id).toBe(up ? 'laliga' : 'segunda');
    expect(next.spanishPlayoffs).toBeUndefined();
    expect(next.spanishPlayoffRules).toBe(true);
  });
  it('keeps every played leg across storage, including a final stopped at halftime', () => {
    let state = lastDay(3);
    Math.random = mulberry32(1);
    for (const leg of [1, 2, 1, 2]) {
      const firstHalf = playNextEntry(state);
      expect(firstHalf.kind).toBe('halftime');
      expect(livePenaltyEligible(firstHalf.state)).toBe(false);
      expect(saveCareer(firstHalf.state)).toBe(true);
      const saved = localStorage.getItem(SAVE_KEY);
      const loaded = loadCareer()!;
      expect(loaded.live).toEqual(firstHalf.live);
      expect(loaded.spanishPlayoffs).toEqual(firstHalf.state.spanishPlayoffs);
      expect(localStorage.getItem(SAVE_KEY)).toBe(saved);
      const resumed = resumeMatch(loaded);
      expect(resumed.report?.tie?.leg).toBe(leg);
      state = resumed.state;
    }
    expect(state.week).toBe(state.calendar.length);
    expect(state.spanishPlayoffs?.final?.leg2).toBeDefined();
  });
  it('promotes sixth when the lower seed wins both rounds and puts the winner in the next division', () => {
    let state = lastDay(6);
    Math.random = mulberry32(5);
    for (let n = 0; n < 4; n++) state = playNextEntry(state, quick).state;
    expect(state.spanishPlayoffs?.final?.winner).toBe('Girona');
    expect(finishSeason(state).summary).toMatchObject({ position: 6, fate: 'up' });
    const next = startNextSeason(state);
    expect(next.leagueOverrides?.laliga).toContain('Girona');
    expect(next.leagueOverrides?.segunda).not.toContain('Girona');
  });
  it('drops both remaining dates after a semi-final defeat and still awards a promotion place', () => {
    const state = lastDay(3);
    Math.random = mulberry32(4);
    const first = playNextEntry(state, quick);
    const second = playNextEntry(first.state, quick);
    expect(second.report?.tie?.through).toBe(false);
    expect(second.state.week).toBe(second.state.calendar.length);
    expect(second.state.calendar.filter(d => d.type === 'promotion')).toHaveLength(2);
    const winner = second.state.spanishPlayoffs!.final!.winner!;
    expect(winner).not.toBe('Girona');
    expect(startNextSeason(second.state).leagueOverrides?.laliga).toContain(winner);
  });
  it('protects the first leg on dismissal and does not replay the season during a new appointment', () => {
    const first = playNextEntry(lastDay(6), quick).state;
    first.spanishPlayoffs!.semis[0].leg1 = { homeGoals: 15, awayGoals: 0 };
    first.jobHunt = { ...jobHuntOf(first),
      open: { club: 'Arsenal', league: 'premier', tier: 1, season: 1, week: first.week, matchesLeft: 0, roll: 0, status: 'accepted' } };
    expect(joinClubNow(first)).toBeNull();
    const sacked = enterWilderness({ ...first, sacked: true });
    const before = JSON.stringify(sacked);
    const next = acceptWildernessJob(sacked, 'Arsenal');
    expect(next).toMatchObject({ season: 2, clubName: 'Arsenal' });
    expect(next?.leagueOverrides?.laliga).toHaveLength(20);
    expect(JSON.stringify(sacked)).toBe(before);
  });
  it('plays the full Spanish calendar and exchanges only the automatic clubs and the playoff winner', () => {
    let state = turnOnNoSack(startCareer('Real Madrid', 'now', undefined, undefined, undefined, undefined, RULES));
    const opening = state.leagueClubs.slice();
    for (let n = 0; n < 100 && state.week < state.calendar.length; n++) {
      const previous = state.week;
      state = playNextEntry(state, quick).state;
      expect(state.week).toBeGreaterThan(previous);
    }
    expect(state.week).toBe(state.calendar.length);
    const upper = sortedLeagueTable(state);
    const lower = sortedWorldTable(state, 'segunda', state.world!.segunda.table);
    expect([...upper, ...lower].every(row => row.w + row.d + row.l === 38)).toBe(true);
    const field = state.spanishPlayoffs!;
    expect(field.seeds).toEqual(lower.slice(2, 6).map(row => row.club));
    for (const tie of [...field.semis, field.final!]) {
      expect(tie.homeGoals).toBe(tie.leg1!.homeGoals + tie.leg2!.homeGoals);
      expect(tie.awayGoals).toBe(tie.leg1!.awayGoals + tie.leg2!.awayGoals);
      expect(tie.winner).toBe(tie.homeGoals! > tie.awayGoals! ? tie.home : tie.away);
      expect(tie.pens).toBeUndefined();
    }
    const next = startNextSeason(finishSeason(state).state);
    const leagues = next.leagueOverrides!;
    expect(leagues.laliga.filter(club => !opening.includes(club)).sort())
      .toEqual([lower[0].club, lower[1].club, field.final!.winner].sort());
    expect(leagues.segunda.filter(club => opening.includes(club)).sort()).toEqual(upper.slice(-3).map(row => row.club).sort());
    expect(new Set([...leagues.laliga, ...leagues.segunda]).size).toBe(40);
  });
  it('opens the playable format in a new game and reaches the first semifinal from the calendar', async () => {
    const { result } = renderHook(() => useClubManager());
    await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
    act(() => result.current.chooseClub('Girona'));
    act(() => result.current.confirmClub());
    await waitFor(() => expect(result.current.phase).toBe('hub'));
    expect(result.current.career?.spanishPlayoffRules).toBe(true);
    const end = finalDay(3);
    const run = simToWeek(end, end.week + 1);
    expect(run.lastReport?.competition).toBe('league');
    const next = run.state.calendar.slice(run.state.week).find(entry => entry.type === 'promotion');
    expect(next).toBeDefined();
    expect(fixtureFor(run.state, next!)).toMatchObject({ home: false, compLabel: 'Segunda playoff semi-final · first leg' });
  });
});
