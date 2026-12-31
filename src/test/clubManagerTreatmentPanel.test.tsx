import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ClubManagerTreatmentPanel from '@/components/club-manager/ClubManagerTreatmentPanel';
import { isAvailable, loadCareer, startCareer, type CareerState } from '@/lib/clubManager';
import { treatmentTile } from '@/lib/clubManagerHubLines';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { addDays, isoDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function sample() {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('treatment-panel'));
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  const state = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { premierLeagueAvailability: 'premier-league-availability-2026-v1' });
  state.week = state.calendar.findIndex(e => e.type === 'league');
  const kickoff = entryDatesOf(state)[state.week];
  const injuredOn = isoDate(addDays(kickoff, -7));
  function injury(days: number) {
    return { injuryWeeks: Math.ceil((days + 1) / 7),
      matchInjury: { injuredOn, days, returnDate: isoDate(addDays(kickoff, days - 6)) } };
  }
  // One due back exactly at kickoff, one the day after, one banned,
  // one both, one long-term and one with only a weekly estimate.
  [injury(6), injury(7), { suspendedMatches: 2 }, { ...injury(6), suspendedMatches: 1 },
    injury(125), { injuryWeeks: 3 }].forEach((row, i) => Object.assign(state.squad[i], row));
  return state;
}

function show(state: CareerState) {
  const snapshot = JSON.stringify(state);
  const out = state.squad.filter(p => !isAvailable(p));
  const onCommit = vi.fn();
  render(<ClubManagerTreatmentPanel career={state} unavailable={out} onCommit={onCommit} />);
  expect(JSON.stringify(state)).toBe(snapshot);
  expect(onCommit).not.toHaveBeenCalled();
  return out;
}

it('counts six players once, separates bans and marks only the return by kickoff', () => {
  const state = sample();
  const out = show(state);
  expect(treatmentTile(out)).toEqual({ value: '6 out now', sub: '4 injured · 1 banned · 1 injured and banned' });
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(6);
  expect(screen.getAllByText('Due back by kickoff')).toHaveLength(1);
  expect(within(rows[0]).getByText('Due back by kickoff')).toBeTruthy();
  expect(rows[1].textContent).toContain('7 days out in total');
  expect(rows[2].textContent).toContain('Banned for 2 more matches');
  expect(rows[3].textContent).toContain('6 days out in total');
  expect(rows[3].textContent).toContain('Banned for 1 more match');
  expect(rows[4].textContent).toContain('125 days out in total');
  expect(rows[5].textContent).toContain('About 3 more weeks out');
  expect(treatmentTile([out[2]]).sub).toBe(out[2].name + ' · Banned');
  expect(treatmentTile([out[3]]).sub).toBe(out[3].name + ' · Injured and banned');
});

it('does not promise a return across a transfer window or hide a longer diagnosis', () => {
  const state = sample();
  const p = state.squad[4];
  p.majorInjury = { kind: 'acl', returnDate: p.matchInjury!.returnDate };
  state.week = state.calendar.findIndex(e => e.type === 'window');
  expect(state.week).toBeGreaterThanOrEqual(0);
  show(state);
  expect(screen.queryByText('Due back by kickoff')).toBeNull();
  expect(screen.getByText(/ACL tear, expected back .*125 days out in total/)).toBeTruthy();
});

it('leaves the medical record intact through a real save round trip', () => {
  const state = sample();
  const original = JSON.stringify(state);
  show(state);
  cleanup();
  const reloaded = loadCareer(original)!;
  const byId = new Map(reloaded.squad.map(p => [p.id, p]));
  for (const p of state.squad.filter(p => p.matchInjury)) {
    expect(byId.get(p.id)?.matchInjury).toEqual(p.matchInjury);
  }
  expect(treatmentTile([])).toEqual({ value: 'All fit', sub: 'No injuries or bans' });
});
