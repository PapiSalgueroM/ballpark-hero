import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GlobalCupsCard } from '@/components/club-manager/GlobalCupsCard';
import { closeGlobalCups, globalYear, replayCup, updateGlobalPlan } from '@/lib/clubManagerCupSeries';
import { startCareer, finishSeason, trimCareer, loadCareer, type CareerState } from '@/lib/clubManager';

afterEach(cleanup);
const teams = ['PSG', 'Everton', 'Bayern Munich', 'Porto', 'Dortmund', 'Inter Milan', 'Liverpool', 'Man City', 'Monaco', 'Benfica', 'Arsenal', 'Barcelona'];
const tables = teams.map(club => ({clubs:[club]}));
const close = (state: CareerState, name: string | null) => closeGlobalCups(state, name, tables, '7', () => 80, () => 2);
const base = () => ({...startCareer('Everton'), startYear: 2025});

describe('season-end global club tournaments', () => {
  it('requires an active plan, blocks failed saves, rejects incomplete campaigns and unknown European champions', () => {
    const career = base();
    expect(globalYear(career)).toBe(2026);
    expect(updateGlobalPlan({...career, startYear: 2024}, 'press')).toBeNull();
    expect(updateGlobalPlan({...career, live: {} as CareerState['live']}, 'balanced')).toBeNull();
    const commit = vi.fn(() => false);
    render(<GlobalCupsCard career={career} onCommit={commit} />);
    fireEvent.click(screen.getByText(/International tournaments/));
    fireEvent.click(screen.getByRole('button', {name:'Rotate'}));
    expect(screen.getByRole('status')).toHaveTextContent(/could not be saved/);
    const enabled = updateGlobalPlan(career, 'balanced')!;
    close(enabled, 'Everton');
    expect(enabled.cupSeries?.latest).toBeUndefined();
    enabled.week = enabled.calendar.length;
    close(enabled, null);
    expect(enabled.cupSeries?.latest).toBeUndefined();
    expect(updateGlobalPlan(enabled, 'press')).toBeNull();
  });
  it('replays two editions from compact saves and carries a former winner into the 32-team draw', () => {
    const c = updateGlobalPlan(base(), 'rotate')!;
    c.week = c.calendar.length;
    close(c,'Roma');
    c.season=4;
    close(c,'Everton');
    const record = c.cupSeries!.latest!;
    expect(record.europe).toHaveLength(12);
    expect(record.europe.slice(0,2)).toEqual(['Everton','Roma']);
    const played = replayCup(record)!;
    expect(played.annual.at(-1)?.home).toBe('Everton');
    expect(played.world?.matches).toHaveLength(63);
    const snapshot = JSON.stringify([c.cupSeries, c.trophies]);
    close(c,'PSG');
    expect(JSON.stringify([c.cupSeries,c.trophies])).toBe(snapshot);
    const loaded = loadCareer(JSON.stringify(trimCareer(c)))!;
    expect(replayCup(loaded.cupSeries?.latest)).toEqual(played);
    const {container} = render(<GlobalCupsCard career={loaded} review />);
    expect(container.querySelectorAll('[data-cm-global-cup]')).toHaveLength(2);
    c.season++;
    close(c,'Inter Milan');
    expect(replayCup(c.cupSeries?.lastWorld)).toEqual(played);
    expect(replayCup(c.cupSeries?.latest)?.world).toBeUndefined();
    expect(replayCup({...record, tiers:[]})).toBeNull();
    expect(c.cupSeries?.winners).toEqual([[2030, 'Inter Milan'],[2029, 'Everton']]);
  });
  it('records the actual European holder on season close without changing the regular season score', () => {
    const c = updateGlobalPlan(base(), 'press')!;
    c.week = c.calendar.length;
    c.uclBracket = [{round:'F', slot:0, mine:true, winner:'Everton', home:'Everton', away:'Roma', homeGoals:1, awayGoals:0}];
    const {state,summary} = finishSeason(c);
    const result = replayCup(state.cupSeries?.latest)!;
    expect(result.annual).toHaveLength(5);
    expect(summary.trophies.includes('Intercontinental Cup')).toBe(result.annual[4].winner === c.clubName);
    expect(state.table).toEqual(c.table);
    expect(c.trophies).toEqual([]);
  });
});
