import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  careerFixtureCoverage, careerRoundPairs, customBoardPreview, engineRegistrations, ensureAllEraRosters,
  fixtureFor, loadCareer, restoreEngineRegistrations, roundPairs, startCareer, trimCareer,
  type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { keyedRng } from '@/lib/keyedRng';
import { spanishManagerGames } from '@/lib/clubManagerSpanishCalendar';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';

const prior = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Spanish calendar')); });
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(prior);
  vi.restoreAllMocks();
});
const open = (year: number, custom?: CustomClubSpec) => startCareer(custom?.name ?? 'Barcelona',
  'era' + year, custom, undefined, undefined, undefined, CAREER_RULES);
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const seasons = [
  [2005, 'Alavés', '27 Aug 2005', 'Athletic Club'],
  [2010, 'Racing Santander', '29 Aug 2010', 'Málaga'],
  [2015, 'Athletic Club', '23 Aug 2015', 'Granada'],
  [2020, 'Elche', '24 Feb 2021', 'Eibar'],
] as const;

it.each(seasons)('keeps all original %i matchdays, including the delayed opener', (year, first, date, last) => {
  const state = open(year);
  expect(state.historicalSpanishCalendar).toBe(1);
  const saved = reload(state)!;
  const matches = spanishManagerGames(saved)!;
  expect(matches).toHaveLength(38);
  expect(matches[0]).toEqual(year === 2020 ? { home: 'Barcelona', away: first, date } : { home: first, away: 'Barcelona', date });
  expect(matches[37]).toMatchObject({ home: last, away: 'Barcelona' });
  const clubs = [...state.leagueClubs].sort();
  const schedule = saved.calendar.filter(e => e.type === 'league').sort((a, b) => a.round - b.round);
  expect(schedule.map(e => e.round)).toEqual(Array.from({ length: 38 }, (_, i) => i));
  expect(schedule).toHaveLength(38);
  const played = schedule.flatMap((entry, index) => {
    const pairs = careerRoundPairs(saved, index);
    expect(pairs.flat().sort()).toEqual(clubs);
    const { home, away } = matches[index];
    expect(fixtureFor(saved, entry)).toMatchObject({ home: home === saved.clubName, opponent: home === saved.clubName ? away : home });
    return pairs.map(pair => pair.join('|'));
  });
  expect(new Set(played).size).toBe(380);
  expect(careerRoundPairs(saved, 0, saved.leagueClubs.slice().reverse())).toEqual(careerRoundPairs(state, 0));
  const next = { ...saved, season: 2 };
  expect(careerRoundPairs(next, 0)).toEqual(roundPairs(next.leagueClubs, 0, !!next.balancedFixtures));
  expect(spanishManagerGames(next)).toBeNull();
  expect(reload(next)).toBeNull();
  expect(reload({ ...saved, leagueClubs: ['Unknown club', ...saved.leagueClubs.slice(1)] })).toBeNull();
  expect(reload({ ...saved, historicalSpanishCalendar: 2 } as unknown as CareerState)).toBeNull();
});

it('keeps custom names in only their own slot without changing any of the other nineteen clubs', () => {
  const real = open(2005);
  function build(name: string) {
    const club: CustomClubSpec = { name, leagueId: 'laliga2005', stadium: 'Park', replacedClub: '',
      budgetTier: 'mid', identity: 'balanced', crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'FC' } };
    club.replacedClub = customBoardPreview(club, 'era2005').replaced!;
    return open(2005, club);
  }
  const first = build('Rowan Borough'), second = build('Oak Athletic');
  for (const s of [first, second]) {
    const slot = s.customClub!.replacedClub;
    expect(careerFixtureCoverage(s)?.label).toContain(slot);
    const saved = reload(s)!;
    for (let round = 0; round < 38; round++) {
      const fixtures = careerRoundPairs(real, round).map(pair => pair.map(c => c === slot ? s.clubName : c));
      expect(careerRoundPairs(saved, round)).toEqual(fixtures);
    }
    expect(reload({ ...saved, customClub: { ...s.customClub!, replacedClub: 'Barcelona' } })).toBeNull();
  }
});

it('leaves old shuffled fixtures intact, including careers with the existing Spanish table rules', () => {
  const old = startCareer('Barcelona', 'era2005', undefined, undefined, undefined, undefined, { historicalSpanishTable: 1 });
  const s = reload(old)!;
  expect(careerFixtureCoverage(s)).toBeNull();
  expect(spanishManagerGames(s)).toBeNull();
  for (let r = 0; r < 38; r++) expect(careerRoundPairs(s, r)).toEqual(roundPairs(old.leagueClubs, r, !!old.balancedFixtures));
});

it('jumps to the saved fixture without simulating to the date of the postponed match', () => {
  const state = open(2020);
  const before = JSON.stringify(state);
  const simulate = vi.fn();
  render(<CalendarScreen career={state} onSimTo={simulate} onSetTraining={vi.fn()} />);
  fireEvent.click(screen.getByText('La Liga schedule · 38 rounds'));
  const list = within(screen.getByRole('list', { name: 'La Liga matchdays' }));
  expect(list.getAllByRole('button')).toHaveLength(38);
  for (const filter of ['Away', 'Home']) {
    fireEvent.click(screen.getByRole('button', { name: filter }));
    expect(list.getAllByRole('button')).toHaveLength(19);
  }
  fireEvent.click(list.getByRole('button', { name: /1\. Elche.*Home.*24 Feb 2021/ }));
  expect(screen.getByTestId('cm-calendar-day').textContent).toContain('Elche');
  expect(simulate).not.toHaveBeenCalled();
  expect(JSON.stringify(state)).toBe(before);
});
