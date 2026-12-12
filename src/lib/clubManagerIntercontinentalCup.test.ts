import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTERCONTINENTAL_CUP_SCHEDULE, intercontinentalCupSchedule, intercontinentalCupDate, simIntercontinentalCupMatch, type IntercontinentalCupMatch } from '@/lib/clubIntercontinentalCup';
import { eraClubDefFor, finishSeason, loadCareer, playNextEntry, saveCareer, SAVE_KEY, startCareer, startNextSeason, uclHolderOf, type CareerState } from '@/lib/clubManager';
import { dateKey, entryDatesOf } from '@/lib/clubManagerCalendar';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { saveFence } from '@/lib/saveFence';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

function next(career: CareerState) {
  return playNextEntry(career, { skipHalftime: true }).state;
}

function beforeFinal(career: CareerState): CareerState {
  const week = entryDatesOf(career).findIndex(date => dateKey(date) >= 20251217);
  return { ...career, week };
}

function results(seed: string, tierOf: (club: string) => number = () => 2) {
  const matches: IntercontinentalCupMatch[] = [];
  for (const _fixture of INTERCONTINENTAL_CUP_SCHEDULE) {
    matches.push(simIntercontinentalCupMatch(matches, seed, tierOf));
  }
  return matches;
}

describe('Club Manager 2024 inaugural Intercontinental Cup', () => {
  beforeAll(async () => { await ensureEraRosters('era2020'); });
  afterEach(() => vi.restoreAllMocks());

  it('settles the published 2024 bracket through ordinary calendar games, retaining it only for pinned careers', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1791921400000);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-2024-intercontinental'));
    let career = turnOnNoSack(startCareer('Real Madrid', 'era2020', undefined, undefined, undefined, undefined,
      { historicalIntercontinental: true }))!;
    while (career.season < 5) {
      while (career.week < career.calendar.length) career = next(career);
      expect(career.intercontinentalCup2024).toHaveLength(0);
      career = startNextSeason(finishSeason(career).state);
    }
    const expectedDates = [20240922, 20241029, 20241211, 20241214, 20241218];
    let beforeFinal = career;
    while (career.week < career.calendar.length) {
      beforeFinal = career;
      career = next(career);
      const through = dateKey(entryDatesOf(career)[career.week - 1]);
      const due = expectedDates.filter(date => date <= through).length;
      expect(career.intercontinentalCup2024).toHaveLength(due);
      if (due === 5) break;
    }
    const afterFinal = career;
    const loaded = loadCareer(JSON.stringify(beforeFinal))!;
    expect(loaded.intercontinentalCup2024).toHaveLength(4);
    expect(next(loaded).intercontinentalCup2024).toEqual(afterFinal.intercontinentalCup2024);
    const [first, pacific, americas, challenger, final] = afterFinal.intercontinentalCup2024!;
    expect([[first.home, first.away], [pacific.home, pacific.away], [americas.home, americas.away],
      [challenger.home, challenger.away], [final.home, final.away]]).toEqual([
      ['Al Ain', 'Auckland City'], ['Al Ahly', first.winner], ['Botafogo', 'Pachuca'],
      [americas.winner, pacific.winner], ['Real Madrid', challenger.winner],
    ]);
    expect(afterFinal.intercontinentalCup2024?.slice(0, 4)).toEqual(beforeFinal.intercontinentalCup2024);
    expect(loadCareer(JSON.stringify(afterFinal))?.intercontinentalCup2024).toEqual(afterFinal.intercontinentalCup2024);
    const review = finishSeason({ ...afterFinal, week: afterFinal.calendar.length });
    expect(startNextSeason(review.state).intercontinentalCup2024).toEqual(afterFinal.intercontinentalCup2024);

    const legacy = { ...beforeFinal };
    expect(delete legacy.intercontinentalCup2024).toBe(true);
    expect(next(loadCareer(JSON.stringify(legacy))!).intercontinentalCup2024).toBeUndefined();
  }, 30000);
});

describe('Club Manager 2025 Intercontinental Cup', () => {
  beforeAll(async () => { await ensureEraRosters('era2020'); });
  beforeEach(() => { saveFence.release(SAVE_KEY); localStorage.clear(); });
  afterEach(() => { saveFence.release(SAVE_KEY); });

  it('replays the five slots, including the UEFA bye to the final and both deciders', () => {
    const deciders = new Set<IntercontinentalCupMatch['decidedBy']>();
    for (let seed = 0; seed < 25; seed++) {
      const all = results(String(seed));
      const [opening, asianCup, americas, challenger, final] = all;
      expect([opening.home, opening.away]).toEqual(['Pyramids', 'Auckland City']);
      expect([asianCup.home, asianCup.away]).toEqual(['Al Ahli', opening.winner]);
      expect([americas.home, americas.away]).toEqual(['Cruz Azul', 'Flamengo']);
      expect([challenger.home, challenger.away]).toEqual([americas.winner, asianCup.winner]);
      expect([final.home, final.away]).toEqual(['PSG', challenger.winner]);
      for (const match of all) {
        deciders.add(match.decidedBy);
        if (match.decidedBy === 'penalties') {
          expect(match.homeGoals).toBe(match.awayGoals);
          expect([match.home, match.away]).toContain(match.winner);
        } else {
          expect(match.homeGoals).not.toBe(match.awayGoals);
          expect(match.winner).toBe(match.homeGoals > match.awayGoals ? match.home : match.away);
        }
      }
      expect(results(String(seed))).toEqual(all);
    }
    expect([...deciders].sort()).toEqual(['extra time', 'full time', 'penalties']);
  });

  it('reveals only the matches reached when playing, then keeps results through reload and rollover', () => {
    let career = { ...startCareer('Arsenal', 'era2020'), season: 6, worldSeed: 35 };
    expect(next(career).intercontinentalCup2025).toBeUndefined();
    const dates = entryDatesOf(career);
    const openingWeek = dates.findIndex(date => dateKey(date) >= 20250914);
    career = { ...career, week: openingWeek };
    const afterOpening = next(career);
    expect(afterOpening.intercontinentalCup2025).toEqual(results('35', name => eraClubDefFor(name, career.eraId).tier).slice(0, 1));
    expect(saveCareer(beforeFinal(afterOpening))).toBe(true);
    const loaded = loadCareer()!;
    expect(loaded.intercontinentalCup2025).toHaveLength(4);
    const afterFinal = next(loaded);
    expect(afterFinal.intercontinentalCup2025).toHaveLength(5);
    expect(afterFinal.intercontinentalCup2025?.slice(0, 4)).toEqual(loaded.intercontinentalCup2025);
    expect(afterFinal.trophies.some(trophy => trophy.name === 'Intercontinental Cup')).toBe(false);
    const review = finishSeason({ ...afterFinal, week: afterFinal.calendar.length });
    expect(startNextSeason(review.state).intercontinentalCup2025).toEqual(afterFinal.intercontinentalCup2025);
    expect(next({ ...career, season: 7 }).intercontinentalCup2025).toBeUndefined();
  });

  it('awards the current manager one trophy for winning and no trophy to a late arrival', () => {
    const career = { ...startCareer('PSG', 'era2020'), season: 6, boardConfidence: 95 };
    const seed = Array.from({ length: 24 }, (_, i) => i).find(i => results(String(i), name => eraClubDefFor(name, career.eraId).tier).at(-1)?.winner === 'PSG')!;
    expect(seed).toBeDefined();
    const before = beforeFinal({ ...career, worldSeed: seed });
    const after = next(before);
    expect(after.intercontinentalCup2025?.at(-1)?.winner).toBe('PSG');
    const won = after.trophies.filter(trophy => trophy.name === 'Intercontinental Cup');
    expect(won).toEqual([{ name: 'Intercontinental Cup', emoji: '🌐', season: 6, minor: true }]);
    expect(next(after).trophies.filter(trophy => trophy.name === 'Intercontinental Cup')).toEqual(won);
    expect(saveCareer({ ...before, week: after.week })).toBe(true);
    const loaded = loadCareer()!;
    expect(loaded.intercontinentalCup2025).toEqual(after.intercontinentalCup2025);
    expect(loaded.trophies.some(trophy => trophy.name === 'Intercontinental Cup')).toBe(false);
  });
});

describe('Club Manager dated 2026 Intercontinental Cup and later qualification', () => {
  afterEach(() => vi.restoreAllMocks());

  it('simulates the verified opening field on its dates and keeps it out of older saves', () => {
    const initial = startCareer('PSG', 'now', undefined, undefined, undefined, undefined,
      { intercontinentalEdition: 'intercontinental-cup-2026-v1' });
    const dates = entryDatesOf(initial);
    const week = dates.findIndex(date => dateKey(date) >= 20261216);
    const before = { ...initial, week };
    const saved = loadCareer(JSON.stringify(before))!;
    const matches = saved.annualIntercontinental?.openingMatches;
    const due = intercontinentalCupSchedule(2026).filter(fixture => dateKey(intercontinentalCupDate(fixture, 2026)) <= dateKey(dates[week - 1]));
    expect(matches).toHaveLength(due.length);
    const played = next(saved);
    const resolved = played.annualIntercontinental!.openingMatches;
    expect(resolved).toHaveLength(5);
    expect(resolved.slice(0, 3).map(({ home, away }) => [home, away])).toEqual([
      ['Al Ahli', 'Auckland FC'], ['Mamelodi Sundowns', resolved[0].winner], ['Palmeiras', 'Toluca'],
    ]);
    expect(resolved[3]).toMatchObject({ home: resolved[2].winner, away: resolved[1].winner });
    expect(resolved[4]).toMatchObject({ home: 'PSG', away: resolved[3].winner });
    expect(loadCareer(JSON.stringify(played))?.annualIntercontinental).toEqual(played.annualIntercontinental);
    const legacy = { ...before };
    delete legacy.annualIntercontinental;
    expect(next(legacy).annualIntercontinental).toBeUndefined();
  }, 30000);

  it('pins the saved Champions League winner for the next edition without creating unmodeled entrants', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
    let career = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
      { intercontinentalEdition: 'intercontinental-cup-2026-v1' }))!;
    while (career.week < career.calendar.length) career = next(career);
    const reviewed = finishSeason(career).state;
    const winner = uclHolderOf(reviewed);
    expect(winner).toBeTruthy();
    const summer = startNextSeason(reviewed);
    expect(summer.annualIntercontinental?.uefaQualifiers).toEqual([{ year: 2027, club: winner }]);
    expect(summer.annualIntercontinental?.openingMatches).toEqual(reviewed.annualIntercontinental?.openingMatches);
    expect(loadCareer(JSON.stringify(summer))?.annualIntercontinental).toEqual(summer.annualIntercontinental);
  }, 30000);
});
