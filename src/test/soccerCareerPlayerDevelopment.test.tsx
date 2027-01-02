import { useState } from 'react';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { advanceProSeason, calcOverall, careerGrowthForecast, effectivePotential, FALLBACK_CLUBS, repairCareer,
  type CareerState, type PrimeType } from '@/lib/soccerCareerEngine';
import { applyGrowthCurve, enableGrowthCurve, recentInjuries } from '@/lib/soccerGrowthCurve';
import { pickCareerPreparation } from '@/lib/soccerCareerPreparation';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { mulberry32 } from '@/lib/leagueCore';
import { PreseasonPlanTile } from '@/components/soccer-career/PreseasonPlanTile';
import { DevelopmentReview } from '@/components/soccer-career/CareerGrowthForecast';

const source = JSON.parse(readFileSync('scripts/data/careerLeagueWorldSaves1100.json', 'utf8'));
const older: CareerState = source.saves.find((row: { id: string }) => row.id === 'ere').state;
function player(age: number, profile: PrimeType, overall: number, position = 'ST'): CareerState {
  const club = FALLBACK_CLUBS.find(row => row.name === 'Arsenal')!;
  return {
    ...structuredClone(older), age, primeType: profile, overall, peakOverall: overall, potential: 97, position,
    currentClub: club.name, currentClubTier: club.tier, currentClubCountry: club.country, currentLeague: club.league,
    pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall,
    contractYearsLeft: 7, retirementSuggested: true, phase: 'playing', potentialEarned: 0, eliteStreak: 0,
  };
}

afterEach(() => { vi.restoreAllMocks(); cleanup(); });

describe('Senior development choices', () => {
  it('keeps the legacy curve and history until the player opts in, with no random draw to inspect or save a plan', () => {
    const legacy = repairCareer(structuredClone(older));
    const before = structuredClone(legacy);
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('unexpected main stream draw'); });
    expect(careerGrowthForecast(legacy)).toBeNull();
    const active = enableGrowthCurve(legacy);
    expect(enableGrowthCurve(active)).toBe(active);
    expect(enableGrowthCurve({ ...legacy, phase: 'season_summary' }).growthCurveVersion).toBeUndefined();
    const projection = careerGrowthForecast(active);
    const loaded = parseSoccerCareerSave(serializeSoccerCareerSave(active, 1)) as CareerState;
    expect(careerGrowthForecast(loaded)).toEqual(projection);
    expect(legacy).toEqual(before);
    expect(active).toEqual({ ...before, growthCurveVersion: 1 });
    expect(random).not.toHaveBeenCalled();
  });

  it('gives a young breakthrough, a different late peak and stronger preservation past 35', () => {
    const forecast = (age: number, prime: PrimeType, overall: number) =>
      careerGrowthForecast(enableGrowthCurve(player(age, prime, overall)))![2];
    expect(forecast(18, 'early', 65).balanced - forecast(18, 'late', 65).balanced).toBeGreaterThan(3);
    expect(forecast(26, 'late', 87).balanced - forecast(26, 'early', 87).balanced).toBeGreaterThan(3);
    const veteran = forecast(35, 'extended', 85);
    expect(veteran.balanced).toBeGreaterThan(forecast(35, 'normal', 85).balanced);
    expect(veteran.recovery).toBeGreaterThan(veteran.push);
    expect(veteran.recovery).toBeLessThan(85);
  });

  it.each(['GK', 'CB', 'CM', 'LW', 'ST'])('rewards minutes and form without giving %s an automatic 99', position => {
    const state = enableGrowthCurve(player(24, 'normal', 92, position));
    const [bench, , regular] = careerGrowthForecast(state)!;
    expect(regular.push).toBeGreaterThan(bench.push);
    expect(regular.balanced).toBeGreaterThan(regular.recovery);
    expect(regular.push).toBeGreaterThanOrEqual(94);
    expect(regular.push).toBeLessThan(97);
    // The imported save has +1 physical queued. Isolate the ceiling from that earned boost.
    const ceiling = careerGrowthForecast({ ...state, potential: state.overall, statBoostNextSeason: {} })![2];
    expect(ceiling.push).toBeLessThan(93);
  });

  it('settles the selected workload once through the senior engine and earns two ceiling points only on a repeated elite year', () => {
    const state = { ...player(22, 'normal', 91), potential: 94, eliteStreak: 1 };
    const random = vi.spyOn(Math, 'random');
    function play(career: CareerState) {
      random.mockImplementation(mulberry32(2));
      return advanceProSeason(pickCareerPreparation(career, 'push'), FALLBACK_CLUBS, true);
    }
    const active = enableGrowthCurve(state);
    const next = play(active);
    const row = next.seasons.at(-1)!;
    expect(row.growthCurve).toMatchObject({ profile: 'normal', adjustment: 2 });
    expect(row.preparation).toMatchObject({ id: 'push', adjustment: 1, outcome: 'completed' });
    expect(row.ratingPath?.[4]).toBe(calcOverall(next, next.position));
    expect(next.overall).toBe(row.ratingPath?.[4]);
    expect(next.potentialEarned).toBe(2);
    expect(effectivePotential(next)).toBe(96);
    expect(effectivePotential({ ...next, overall: 95 })).toBe(96);
    expect(effectivePotential({ ...next, overall: 97 })).toBe(97);
    expect(next.seasonPreparation).toBeUndefined();
    expect(play({ ...active, eliteStreak: 0 }).potentialEarned).toBe(0);
    const old = play(state);
    expect(old.seasons.at(-1)?.growthCurve).toBeUndefined();
    expect(old.overall).toBeLessThan(next.overall);
    const replay = parseSoccerCareerSave(serializeSoccerCareerSave(next)) as CareerState;
    expect(replay.seasons.at(-1)?.growthCurve).toEqual(row.growthCurve);
    render(<DevelopmentReview season={row} />);
    expect(screen.getByText(/\+2 OVR adjustment/)).toBeInTheDocument();
  });

  it('reduces growth after injury, protects recovery, and charges a push only for actual wear', () => {
    const start = player(20, 'early', 70);
    const hurt = structuredClone(start);
    hurt.seasons.at(-1)!.injurySevere = true;
    expect(recentInjuries(start)).toBe(false);
    expect(recentInjuries(hurt)).toBe(true);
    const run = (career: CareerState, weeks: number, plan: 'push' | 'recovery') => {
      const base = pickCareerPreparation(enableGrowthCurve(career), plan), after = { ...base };
      applyGrowthCurve(base, after, 26, 97, 32, 7.6, weeks, mulberry32(18), calcOverall);
      return after;
    };
    expect(run(hurt, 0, 'push').shooting).toBeLessThan(run(start, 0, 'push').shooting);
    expect(run(hurt, 0, 'recovery').pace).toBe(run(start, 0, 'recovery').pace);
    expect(run(start, 12, 'push').physical).toBe(start.physical - 1);
    expect(run(start, 12, 'recovery').physical).toBe(start.physical);
    const recovered = structuredClone(hurt);
    recovered.seasons.push(...Array.from({ length: 3 }, () => ({ ...start.seasons.at(-1)!, injuryWeeks: 0 })));
    expect(recentInjuries(recovered)).toBe(false);
  });

  it('makes the workload comparison actionable from a saved older career', () => {
    function Planner() {
      const [career, setCareer] = useState(() => player(19, 'early', 70));
      return <PreseasonPlanTile career={career} onCareer={setCareer} />;
    }
    render(<Planner />);
    fireEvent.click(screen.getByRole('button', { name: /Preseason plan/ }));
    fireEvent.click(screen.getByText(/Try the new development curves/));
    fireEvent.click(screen.getByRole('button', { name: /Use new growth/ }));
    expect(screen.getByRole('table', { name: 'Projected OVR at age 20' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Development push/ }));
    expect(screen.getByRole('button', { name: /Preseason plan/ })).toHaveTextContent(/Development push/);
  });
});
