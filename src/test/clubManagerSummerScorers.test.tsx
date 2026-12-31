import { SUMMER_OUTFIELD } from '@/data/clubWorldCupOutfield2025';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { ClubWorldCupCard } from '@/components/club-manager/ClubWorldCupCard';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { finishSeason, loadCareer, startCareer, startNextSeason, trimCareer } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { finishScore, summerScorers, type SummerCup } from '@/lib/clubManagerSummerScorers';

beforeAll(async () => { await ensureEraRosters('era2020'); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function opening() {
  const season = startCareer('Chelsea', 'era2020', undefined, undefined, undefined, undefined, { historicalWorldScoring: 1 });
  return { ...season, week: season.calendar.length, season: 5, worldSeed: 34 };
}

function play() {
  const first = finishSeason(opening()).state;
  return { first, cup: first.clubWorldCup2025! };
}

it('adds only the scorer book to the historical draw, with the same random calls and saved team', () => {
  const rng = vi.spyOn(Math, 'random').mockImplementation(keyedRng('start'));
  const start = opening();
  // Deliberately remove all visitor credits to retain the missing-data
  // case after adding the official 2025 visitor list.
  const unavailable = [...SUMMER_OUTFIELD.values()].flat().map(([, , name]) => name);
  const ready = { ...start, goneNames: [...(start.goneNames ?? []), ...unavailable] };
  expect(ready.historicalWorldScoring).toBe(1);
  const original = JSON.stringify(ready);
  const run = (tracked: boolean) => {
    const input = JSON.parse(original);
    if (!tracked) delete input.historicalWorldScoring;
    rng.mockClear().mockImplementation(keyedRng('summer'));
    const { state } = finishSeason(input);
    return { state, calls: rng.mock.calls.length };
  };
  const old = run(false);
  const next = run(true);
  const cup = next.state.clubWorldCup2025!;
  const { scorers, ...draw } = cup;
  expect(scorers?.goals).toHaveLength(63);
  expect(draw).toEqual(old.state.clubWorldCup2025);
  expect(old.state.clubWorldCup2025?.scorers).toBeUndefined();
  expect(next.calls).toBe(old.calls);
  expect(next.state.squad).toEqual(old.state.squad);
  expect(next.state.trophies).toEqual(old.state.trophies);
  expect(JSON.stringify(ready)).toBe(original);
  const saved = loadCareer(JSON.stringify(trimCareer(next.state)))!;
  const moved = startNextSeason(saved, 'Arsenal');
  expect(moved.clubName).toBe('Arsenal');
  expect(moved.clubWorldCup2025).toEqual(cup);
  const summary = summerScorers(moved.clubWorldCup2025!)!;
  expect(summary.fixtures).toHaveLength(63);
  expect(summary.race.rows.some(t => t.club === 'Chelsea')).toBe(true);
  expect(summary.race.unresolved).toBeGreaterThan(0);
  expect(summary.race.leaders).toHaveLength(0);
  const total = summary.fixtures.reduce((sum, f) => {
    const { hg, ag } = finishScore(f.match);
    expect(f.credits).toHaveLength(hg + ag);
    return sum + hg + ag;
  }, 0);
  expect(summary.race.rows.reduce((sum, t) => sum + t.goals, 0) + summary.race.unresolved + summary.race.ownGoals).toBe(total);
});

it('uses the dated pool only for a visiting club and leaves no second copy of a retired or transferred player', () => {
  const start = opening();
  const playWith = (extra: Partial<typeof start>) => {
    const finished = finishSeason({ ...start, ...extra }).state.clubWorldCup2025!;
    return summerScorers(finished)!;
  };
  const normal = playWith({});
  const visitor = normal.race.rows.find(row => row.club === 'Al Ahly' || row.club === 'Auckland City' || row.club === 'Ulsan HD');
  expect(visitor).toBeDefined();
  const name = visitor!.name;
  const retired = playWith({ retiredNames: [...(start.retiredNames ?? []), name] });
  const transferred = playWith({ goneNames: [...(start.goneNames ?? []), name] });
  for (const check of [retired, transferred]) {
    expect(check.fixtures.map(row => row.match)).toEqual(normal.fixtures.map(row => row.match));
    expect(check.race.rows.some(t => t.club === visitor!.club && t.name === name)).toBe(false);
  }
  for (const row of normal.race.rows.filter(r => r.club === 'Chelsea')) {
    expect(start.squad.some(p => p.name === row.name && p.position !== 'GK' && !p.injuryWeeks)).toBe(true);
  }
});

it('keeps 32 distinct squads and omits keepers and late registrations', () => {
  expect(SUMMER_OUTFIELD.size).toBe(32);
  expect([...SUMMER_OUTFIELD.values()].flat()).toHaveLength(879);
  expect(SUMMER_OUTFIELD.get('Chelsea')!.some(([, , name]) => name === 'João Pedro')).toBe(false);
  expect(SUMMER_OUTFIELD.get('Al Hilal')!.some(([, , name]) => name === 'Abderrazak Hamdallah')).toBe(false);
  for (const list of SUMMER_OUTFIELD.values()) {
    expect(new Set(list.map(([shirt]) => shirt)).size).toBe(list.length);
    expect(new Set(list.map(([, , name]) => name)).size).toBe(list.length);
    expect(list.every(([, line]) => ['ATT', 'MID', 'DEF'].includes(line))).toBe(true);
  }
});

it('keeps scorers from incomplete or damaged records off the results page', () => {
  const { cup } = play();
  const before = JSON.stringify(cup);
  const breakBook = (change: (c: SummerCup) => void) => {
    const copy: SummerCup = JSON.parse(before);
    change(copy);
    expect(summerScorers(copy)).toBeUndefined();
  };
  breakBook(c => { delete c.scorers; });
  breakBook(c => { c.scorers!.tiers[0] = -1; });
  breakBook(c => { c.scorers!.seed += 'different'; });
  breakBook(c => { c.scorers!.names[0][0] = (c.scorers!.names[0][0] + 1) % 32; });
  breakBook(c => { c.scorers!.goals.pop(); });
  breakBook(c => { c.scorers!.goals[0].push(0); });
  breakBook(c => { c.matches[0].homeGoals++; });
  breakBook(c => { c.scorers!.goals.find(line => line.length)![0] = 100000; });
  expect(JSON.stringify(cup)).toBe(before);
});

it('opens the saved club filter and the fixtures behind a recorded scorer', () => {
  const { cup } = play();
  const totals = summerScorers(cup)!;
  const first = totals.race.rows.find(row => row.club === 'Chelsea')!;
  const view = render(<ClubWorldCupCard cup={cup} />);
  fireEvent.click(screen.getByText(/Cup scorers · 63 matches/));
  const select = screen.getByRole('combobox', { name: 'Show scorers for' });
  expect(select.children).toHaveLength(33);
  fireEvent.change(select, { target: { value: 'Chelsea' } });
  fireEvent.click(screen.getByText(first.name));
  const matches = screen.getByText(first.name).closest('details')!.querySelectorAll('li');
  expect(matches).toHaveLength(totals.fixtures.filter(f => f.credits.some(c => c && c !== 'own-goal' && c.id === first.id)).length);
  view.rerender(<ClubWorldCupCard cup={{ ...cup, scorers: undefined }} />);
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByText(/no scorer list/)).toBeVisible();
});
