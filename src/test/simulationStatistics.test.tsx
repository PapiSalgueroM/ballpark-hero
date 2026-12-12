import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { NBA_ROTATION_MINUTES } from '@/lib/nbaRotation';
import { advanceNbaSharedSeason, createNbaSharedSeason, setNbaSharedRotation } from '@/lib/nbaSharedSeason';
import { advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { countContestStarts, SIMULATION_MINUTES_PLAYED, SIMULATION_STARTS, sumContestMinutes } from '@/lib/simulationStatistics';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('shows minutes from the settled appearances when reopening a legacy played league', () => {
  const members = Array.from({ length: 20 }, (_, index) => ({ club: `Test club ${index + 1}`, strength: 65 }));
  const opening = openPlayedLeague({
    league: 'Premier League', year: 2031, club: members[0].club, members, seed: 81,
    player: { position: 'CM', goalShare: 0, assistShare: 0,
      appearances: Array.from({ length: 38 }, (_, index) =>
        index === 1 ? null : index === 2 ? { onAt: 72, offAt: 91 } : { onAt: 1, offAt: 91 }),
    },
  })!;
  const legacy = advancePlayedLeague(advancePlayedLeague(advancePlayedLeague(opening)));
  expect(legacy.version).toBe(1);
  expect(legacy.rounds.map(({ appearance }) => appearance)).toEqual([{ onAt: 1, offAt: 91 }, null, { onAt: 72, offAt: 91 }]);
  const key = 'simulation-statistics-legacy-test';
  const bytes = JSON.stringify(legacy);
  localStorage.setItem(key, bytes);
  const write = vi.spyOn(Storage.prototype, 'setItem');

  const view = playedLeagueView(readPlayedLeague(JSON.parse(localStorage.getItem(key)!))!)!;
  expect(view.nextOwn).toMatchObject({ round: 4, homeGoals: null, awayGoals: null });
  expect(view.stats.apps).toBe(2);
  const screen = render(<PlayedLeagueSeason view={view} disabled readOnly />);
  fireEvent.click(screen.getByRole('button', { name: 'Matchday' }));
  const matchday = within(screen.getByRole('region', { name: 'Matchday' }));
  expect(matchday.getByText('Starts').nextElementSibling).toHaveTextContent(/^1$/);
  expect(matchday.getByText('Minutes played').parentElement).toHaveTextContent('109');
  fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
  expect(screen.getByText('19 minutes played')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Matchday', { selector: 'select' }), { target: { value: '2' } });
  expect(screen.getByText('You did not make an appearance.')).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe(bytes);
  expect(write).not.toHaveBeenCalled();
});

it('counts the two distinct NBA games within one saved round and refuses a repeated fixture', () => {
  const opening = createNbaSharedSeason({ name: 'Riley Mercer', team: 'BOS', position: 'G', seed: 48219 });
  const settled = advanceNbaSharedSeason(setNbaSharedRotation(opening, 0, opening.athleteId));
  const bytes = JSON.stringify(settled);
  const reopened = JSON.parse(bytes) as typeof settled;
  expect(SIMULATION_MINUTES_PLAYED).toMatchObject({ key: 'minutes-played', version: 1, precision: 0, sports: ['soccer', 'basketball'] });
  expect(reopened.games.map(({ round }) => round)).toEqual([1, 1]);
  const minutes = reopened.games.map(game => ({ fixtureId: game.id, minutes: game.minutes[reopened.athleteId] }));
  expect(minutes.map(row => row.minutes)).toEqual([NBA_ROTATION_MINUTES[0], NBA_ROTATION_MINUTES[0]]);
  expect(sumContestMinutes(minutes)).toBe(NBA_ROTATION_MINUTES[0] * 2);
  expect(() => sumContestMinutes([...minutes, minutes[0]])).toThrow(/duplicate participation/i);
  expect(() => sumContestMinutes([{ ...minutes[0], minutes: -1 }])).toThrow(/invalid minutes/i);
  expect(JSON.stringify(reopened)).toBe(bytes);
});

it('keeps a known bench appearance distinct from a missing start flag', () => {
  const starter = { fixtureId: 'game-1', started: true };
  const bench = { fixtureId: 'game-2', started: false };
  expect(SIMULATION_STARTS).toMatchObject({ key: 'starts', version: 1, unit: 'contests', sports: ['soccer', 'basketball'] });
  expect(countContestStarts([starter, bench])).toBe(1);
  expect(countContestStarts([bench])).toBe(0);
  expect(countContestStarts([starter, { fixtureId: 'game-3' }])).toBeNull();
  expect(() => countContestStarts([starter, starter])).toThrow(/duplicate participation/i);
});
