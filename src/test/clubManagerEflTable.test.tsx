import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { WorldTablesCard } from '@/components/club-manager/WorldTablesCard';
import { EnglishPromotionRace } from '@/components/club-manager/EnglishPromotionRace';
import { openEarlyChampionshipPlayoffs, middlesbroughDecision } from '@/lib/clubManagerChampionshipPlayoffs';
import { fixtureFor, loadCareer, playNextEntry, registerLeagueOverrides, sortedLeagueTable, startCareer } from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { clubManagerSeasonReport } from '@/lib/clubManagerSeasonReport';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  cleanup();
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it.each([
  ['Sheffield Wednesday', 2, 'the Premier League', 3, 'Third to sixth'],
  ['Hull City', 3, 'the Championship', 4, 'Third to sixth'],
  ['Newport County', 4, 'League One', 2, 'Fourth to seventh'],
] as const)('shows the right playoff and drop for %s after reopening', (club, tier, destination, drop, places) => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('efl tables'));
  const start = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1, historicalEfl: 1, openingEnglishSeed: 143,
  });
  const career = loadCareer(JSON.stringify(start))!;
  const before = JSON.stringify(career);
  const screen = render(<WorldTablesCard career={career} myRows={sortedLeagueTable(career)} />);
  const race = screen.getByRole('region', { name: 'English promotion race' });
  expect(race.textContent).toContain('Road to ' + destination);
  expect(race.textContent).toContain(places);
  expect(race.textContent).toContain('bottom ' + drop);
  expect(race.textContent).not.toContain('no drop');
  expect(screen.container.querySelectorAll('[data-club]')).toHaveLength(24);
  const report = clubManagerSeasonReport({ phase: 'hub', career, slots: [], saveFailed: false, saveMoved: false });
  expect(report).toMatchObject({ promotion: { tier, partnerTable: 'unfinished' }, leagueMatchesRemaining: 46,
    automaticDropBoundary: { lastOutsideDropRank: 24 - drop } });
  expect(JSON.stringify(report)).not.toContain(club);
  expect(JSON.stringify(career)).toBe(before);
  if (tier === 2) {
    const next = { ...career, season: 2 };
    const preview = (week: number) => screen.rerender(
      <WorldTablesCard career={{ ...next, week }} myRows={sortedLeagueTable({ ...next, week })} />
    );
    preview(0);
    expect(screen.queryByText(/lost .* points for/)).toBeNull();
    preview(next.calendar.length);
    expect(screen.getAllByText(/Derby County lost .* points for/)).toHaveLength(2);
    expect(screen.getByText(/Reading lost 6 points for/)).toBeTruthy();
  }
});

it.each(['Middlesbrough', 'Southampton'])('keeps the semifinal score and the correct next fixture for %s after reinstatement', club => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('efl decision'));
  const state = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1, historicalEfl: 1, openingEnglishSeed: 143,
  });
  // Exercise the manager's second leg from both sides of the same ruling.
  // The full, independently checked historical bracket is in EnglishMovement.
  state.season = 6;
  const draw = openEarlyChampionshipPlayoffs(6, ['Millwall', 'Southampton', 'Middlesbrough', 'Hull City']);
  draw.southamptonDecision = true;
  for (const tie of draw.ties) {
    tie.legs = 2;
    tie.leg1 = { homeGoals: 0, awayGoals: 3 };
  }
  state.championshipPlayoffs = draw;
  state.week = state.calendar.length;
  state.calendar.push({ type: 'promotion', round: 2 }, { type: 'promotion', round: 3 });
  const { state: after, report } = playNextEntry(state, { skipHalftime: true, noCoach: true });
  const played = after.championshipPlayoffs!;
  expect(played.ties[1].winner).toBe('Southampton');
  expect(report?.tie).toMatchObject({ leg: 2, through: club === 'Middlesbrough', reinstatement: true });
  expect(report?.events).toContain(middlesbroughDecision);
  expect(played.ties[2].away).toBe('Middlesbrough');
  const view = render(<EnglishPromotionRace career={after} lower leagueId="championship2020" />);
  expect(view.getByText(middlesbroughDecision)).toBeTruthy();
  expect(view.queryByText(/Southampton go through/)).toBeNull();
  if (club === 'Southampton') {
    expect(after.week).toBe(after.calendar.length);
    expect(played.ties[2].winner).toBeTruthy();
  } else {
    expect(played.ties[2].winner).toBeNull();
    expect(fixtureFor(after, after.calendar[after.week])?.home).toBeNull();
    const finished = playNextEntry(after, { skipHalftime: true, noCoach: true }).state;
    expect(finished.championshipPlayoffs?.ties[2].winner).toBeTruthy();
  }
});

it('includes the opening penalty when scouting a division before its first update', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('efl tables'));
  const career = startCareer('Everton', 'era2020', undefined, undefined, undefined, undefined, {
    historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1, historicalEfl: 1, openingEnglishSeed: 143,
  });
  // Exercise the preview without a simulated world table.
  career.season = 2;
  career.world = undefined;
  career.leagueOverrides!.conference2020 = JSON.parse(readFileSync('scripts/data/clubManagerNationalLeague.json', 'utf8')).next;
  const screen = render(<WorldTablesCard career={career} myRows={sortedLeagueTable(career)} />);
  fireEvent.click(screen.getByText('Browse leagues'));
  fireEvent.click(screen.getByText('National League'));
  expect(screen.getByText('Dover start 12 points down this season.')).toBeTruthy();
  const rows = screen.container.querySelectorAll('[data-club]');
  expect(rows.length).toBe(23);
  expect(rows[22].textContent).toContain('Dover Athletic');
  expect(rows[22].textContent).toContain('-12');
  expect(screen.getByText(/The table is ordered by points/)).toBeTruthy();
});
