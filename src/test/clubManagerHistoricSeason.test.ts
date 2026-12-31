import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  beginLeagueCoachSeason, careerLeagueOf, finishSeason, leagueRounds, loadCareer, playNextEntry,
  registerLeagueOverrides, SAVE_KEY, saveCareer, startCareer, startNextSeason, worldLeagueDefs,
} from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { swapClubs } from '@/lib/clubManagerWorldEdit';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

const editions = ['era2005', 'era2010', 'era2015', 'era2020'];
beforeAll(async () => { await Promise.all(editions.map(ensureEraRosters)); }, 90000);
// No assertion inspects the RNG call log. Keep the exact stream
// without retaining every draw made by every club for the season.
const originalRandom = Math.random;
afterEach(() => {
  Math.random = originalRandom;
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

it.each(editions)('plays an edited %s season through both halves, awards and a second kickoff', era => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 15));
  Math.random = keyedRng('world-editor-season|' + era);
  const edit = swapClubs(null, 'Arsenal', 'Bayern Munich', era)!;
  let state = beginLeagueCoachSeason(startCareer('Arsenal', era, undefined, undefined, undefined, edit));
  const league = careerLeagueOf(state);
  const venues = new Set<string>();
  let rounds = 0;
  let saved = false;
  for (let step = 0; step < 200 && state.week < state.calendar.length; step++) {
    const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
    state = next.state;
    if (next.kind !== 'match' || next.report.competition !== 'league') continue;
    const { home, away } = next.report;
    expect([home, away]).toContain('Arsenal');
    expect(league.clubs).toContain(home);
    expect(league.clubs).toContain(away);
    venues.add(home + ' / ' + away);
    if (++rounds === 17) {
      expect(saveCareer(state)).toBe(true);
      registerLeagueOverrides(null);
      state = loadCareer()!;
      expect(state.leagueOverrides).toEqual(edit);
      saved = true;
    }
  }
  expect(saved).toBe(true);
  expect(state.week).toBe(state.calendar.length);
  expect(rounds).toBe(34);
  expect(venues.size).toBe(rounds);
  const clubs = new Set<string>();
  for (const division of worldLeagueDefs(state)) {
    const rows = division.id === league.id ? state.table : state.world![division.id].table;
    expect(rows.map(row => row.club).sort()).toEqual([...division.clubs].sort());
    for (const row of rows) {
      expect(clubs.has(row.club)).toBe(false);
      expect(row.w + row.d + row.l).toBe(leagueRounds(division.clubs.length));
      clubs.add(row.club);
    }
  }
  const end = finishSeason(state);
  expect(end.state.history.at(-1)?.leagueId).toBe(league.id);
  expect(end.summary.clubSeasonAward?.leagues).toBe(5);
  const start = startNextSeason(end.state);
  expect(start.season).toBe(2);
  expect(careerLeagueOf(start).id).toBe(league.id);
  expect(start.leagueOverrides).toEqual(edit);
  const opening = playNextEntry(start, { skipHalftime: true, noCoach: true });
  expect(opening.state.week).toBeGreaterThan(start.week);
  console.log(era, rounds, 'league reports,', clubs.size, 'unique clubs, five complete tables and next kickoff');
}, 180000);
