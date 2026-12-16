import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ClubManagerSeasonSummary from '@/components/club-manager/ClubManagerSeasonSummary';
import { finishSeason, loadCareer, saveCareer, SAVE_KEY, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { playNationalFinal, nationalFinalsView } from '@/lib/clubManagerNationalFinals';
import { nationalQualifierView, playNationalQualifier } from '@/lib/clubManagerNationalQualifiers';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

function playThroughSemifinal(nation: string, startYear: number, worldSeed: number): CareerState {
  const start = startCareer('Manchester City');
  let career = finishSeason({ ...start, startYear, week: start.calendar.length,
    nationJob: { nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null } }).state;
  career = { ...career, worldSeed };
  for (let qualifier = nationalQualifierView(career)?.next; qualifier; qualifier = nationalQualifierView(career)?.next) {
    career = playNationalQualifier(career, qualifier.id)!;
  }
  for (let final = nationalFinalsView(career)?.next; final; final = nationalFinalsView(career)?.next) {
    career = playNationalFinal(career, final.id, 'balanced')!;
    if (final.round === 'Semi-final') return career;
  }
  throw new Error(`The seeded ${nation} campaign never reached the semi-final.`);
}

describe('Club Manager national finals placement', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); saveFence.release(SAVE_KEY); localStorage.clear(); });

  it('plays and saves the two Copa America semi-final losers through the season review', () => {
    let career = playThroughSemifinal('Argentina', 2027, 10);
    const earlier = career.nationJob!.finals!.played;
    expect(earlier.at(-1)).toMatchObject({ round: 'Semi-final', home: 'Argentina', away: 'Brazil', winner: 'Brazil' });
    expect(nationalFinalsView(career)?.next).toMatchObject({ round: 'Third-place match', home: 'Mexico', away: 'Argentina' });
    expect(startNextSeason(career)).toBe(career);
    expect(saveCareer(career)).toBe(true);
    career = loadCareer()!;

    const g = {
      nextSeason: vi.fn(), startNew: vi.fn(),
      playNextNationalFinal: (id: string, mentality: 'defensive' | 'balanced' | 'attacking') => {
        const result = playNationalFinal(career, id, mentality);
        if (!result || !saveCareer(result)) return false;
        career = result;
        return true;
      },
    };
    const review = () => <ClubManagerSeasonSummary sm={career.pendingSummary!} c={career} g={g} />;
    const view = render(review());
    const panel = within(view.container.querySelector<HTMLElement>('[data-cm-national-finals]')!);
    fireEvent.change(panel.getByLabelText('Match tactics'), { target: { value: 'defensive' } });
    fireEvent.click(panel.getByRole('button', { name: 'Play Third-place match. Mexico vs Argentina' }));

    career = loadCareer()!;
    view.rerender(review());
    const finished = nationalFinalsView(career)!;
    const placement = finished.played.at(-1)!;
    const place = placement.winner === 'Argentina' ? 'Third place' : 'Fourth place';
    expect(finished.played.slice(0, -1)).toEqual(earlier);
    expect(placement).toMatchObject({ round: 'Third-place match', home: 'Mexico', away: 'Argentina', mentality: 'defensive' });
    expect(['Mexico', 'Argentina']).toContain(placement.winner);
    expect(panel.getByText(place)).toBeInTheDocument();
    expect(panel.getByText(/Third-place match · Mexico \d+-\d+ Argentina/)).toBeInTheDocument();
    expect(playNationalFinal(career, '2028-5')).toBeNull();
    expect(finished.completed?.bracket.at(-1)).toMatchObject({
      round: 'F', home: 'Ecuador', away: 'Brazil', homeGoals: 2, awayGoals: 2, pens: true, winner: 'Brazil',
    });
    const next = startNextSeason(career);
    expect(next.nationCampaign).toMatchObject({ result: place, matches: [...earlier, placement] });
    expect(next.nationJob?.won).toBe(0);
    expect(next.trophies.filter(trophy => trophy.name === finished.tournament)).toHaveLength(0);
    expect(saveCareer(next)).toBe(true);
    expect(loadCareer()?.nationCampaign).toEqual(next.nationCampaign);
  });

  it('offers the placement after a World Cup shootout loss and omits it after a Euro semi-final', () => {
    const worldCup = playThroughSemifinal('Argentina', 2029, 2);
    const held = nationalFinalsView(worldCup)!;
    expect(held.played.at(-1)).toMatchObject({ round: 'Semi-final', away: 'France', winner: 'France', pens: true });
    expect(held.next).toMatchObject({ round: 'Third-place match', home: 'Colombia', away: 'Argentina' });
    const completed = nationalFinalsView(playNationalFinal(worldCup, held.next!.id)!)!;
    expect(completed.completed?.champion).toBe('France');
    expect(completed.played.at(-1)).toMatchObject({ round: 'Third-place match', home: 'Colombia', away: 'Argentina' });

    const euros = nationalFinalsView(playThroughSemifinal('England', 2027, 3))!;
    expect(euros.played.at(-1)).toMatchObject({ round: 'Semi-final', home: 'England', winner: 'Croatia' });
    expect(euros.next).toBeNull();
    expect(euros.completed?.thirdPlace).toBeUndefined();
    expect(euros.result).toBe('Semi-final');
  });

  it('records the placement when the manager continues without manually starting the finals', () => {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('placement-quick-start'));
    const start = startCareer('Manchester City');
    const { state } = finishSeason({ ...start, startYear: 2027, week: start.calendar.length, worldSeed: 10,
      nationJob: { nation: 'Argentina', since: 1, played: 0, won: 0, lastResult: null, lastYear: null } });
    let next: CareerState | undefined;
    for (let seed = 0; seed < 24; seed++) {
      random.mockImplementation(keyedRng(`placement-quick-${seed}`));
      const candidate = startNextSeason(structuredClone(state));
      const semi = candidate.nationCampaign?.matches.find(match => match.round === 'Semi-final');
      if (semi?.winner && semi.winner !== 'Argentina') { next = candidate; break; }
    }
    expect(next, 'one fast campaign must lose its semi-final').toBeDefined();
    const campaign = next!.nationCampaign!;
    const [semi, placement] = campaign.matches.slice(-2);
    expect(semi.round).toBe('Semi-final');
    expect(placement.round).toBe('Third-place match');
    expect([placement.home, placement.away]).toContain('Argentina');
    expect([placement.home, placement.away]).not.toContain(semi.winner);
    const place = placement.winner === 'Argentina' ? 'Third place' : 'Fourth place';
    expect(campaign.result).toBe(place);
    expect(next!.nationJob?.lastResult).toBe(place);
  });

  it('continues old finals and preserves their saved scores and rules', () => {
    const seeded = playThroughSemifinal('Argentina', 2027, 10);
    const { year, played } = seeded.nationJob!.finals!;
    const legacy: CareerState = { ...seeded, nationJob: {
      ...seeded.nationJob!, finals: { year, played: played.slice(0, -1) },
    } };
    expect(saveCareer(legacy)).toBe(true);
    const bytes = localStorage.getItem(SAVE_KEY);
    const loaded = loadCareer()!;
    const beforeSemi = nationalFinalsView(loaded)!;
    expect(beforeSemi.next?.round).toBe('Semi-final');
    expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
    const oldFinals = playNationalFinal(loaded, beforeSemi.next!.id, 'balanced')!;
    expect(oldFinals.nationJob?.finals).toEqual({ year, played });
    expect(nationalFinalsView(oldFinals)).toMatchObject({ played, next: null, result: 'Semi-final' });
    expect(startNextSeason(oldFinals).nationCampaign).toMatchObject({ result: 'Semi-final', matches: played });
  });
});
