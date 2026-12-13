import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NbaMyCareerBoard from '@/components/nba-my-career/NbaMyCareerBoard';
import { keyedRng } from '@/lib/keyedRng';
import { NBA_CAREER_SPORT as sport } from '@/lib/nbaCareerSport';
import { setNbaRestPlan, simNbaSeason, type NbaCareerState } from '@/lib/nbaMyCareer';
import { deriveSeasonOrWhy } from '@/lib/season/core';
import { NBA_SEASON } from '@/lib/season/nba';
import { buildUsSeason } from '@/lib/season/us';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const teamQuality = 76;
const open = () => render(<MemoryRouter><NbaMyCareerBoard /></MemoryRouter>);
const injuryLabel = 'Games missed with injury';

function fixture(year = 2029): NbaCareerState {
  const era = year < 2026 ? 'y2004' : 'now';
  const c = sport.startCareer('Availability Audit Athlete', 'PG', sport.create.archetypes.PG[0], keyedRng('availability nba'), null, era);
  c.year = year - 1;
  const { line } = simNbaSeason(c, teamQuality, () => 0.8);
  sport.progress(c, keyedRng('first healthy winter'), line.seasonRating);
  delete c.rival;
  delete c.pendingRivalryChoice;
  delete c.pendingRivalryEvent;
  return { ...c, role: 'starter', health: 69, ovr: 92, contractYears: 3, pot: 95, purchased: [] };
}

function save(c: NbaCareerState) {
  const bytes = JSON.stringify({ c, phase: 'season', teamQuality, coach: null });
  localStorage.setItem(sport.saveKey, bytes);
  return bytes;
}

async function review(view: ReturnType<typeof open>, year: number) {
  fireEvent.click(await view.findByRole('button', { name: 'Review ' + year + ' season' }));
  fireEvent.click(view.getByRole('button', { name: 'Regular season' }));
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it.each([
  { name: 'injured', random: [0.8, 0, 0.139], games: 62, missed: 12 },
  { name: 'healthy', random: [0.8, 0.8, 0], games: 70, missed: undefined },
])('reopens the $name NBA year with eight scheduled rest games', async ({ random, games, missed }) => {
  const c = fixture();
  save(c);
  const view = open();
  fireEvent.change(view.getByRole('combobox', { name: /Rest plan for this season/ }), { target: { value: 'rest' } });
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.7);
  for (const draw of random) rng.mockReturnValueOnce(draw);
  fireEvent.click(view.getByRole('button', { name: 'Play the ' + c.year + ' season' }));
  expect(await view.findByText(/Sat 8 games as planned/)).toBeInTheDocument();
  if (missed) expect(await view.findByText(/Missed 12 games hurt/)).toBeInTheDocument();
  const accepted = localStorage.getItem(sport.saveKey)!;
  const saved = JSON.parse(accepted).c as NbaCareerState;
  const line = saved.seasons.at(-1)!;
  expect(line).toMatchObject({ year: c.year, games, restGames: 8 });
  expect(line.injuryGamesMissed).toBe(missed);
  expect(saved.seasons[0]).toEqual(c.seasons[0]);
  view.unmount();

  const history = open();
  fireEvent.click(await history.findByRole('button', { name: /Career Log/ }));
  await review(history, line.year);
  expect(history.getByText('8 planned games')).toBeVisible();
  if (missed) expect(history.getByText(injuryLabel).nextElementSibling).toHaveTextContent(/^12$/);
  else expect(history.queryByText(injuryLabel)).toBeNull();
  if (missed) {
    const row = { ...line };
    const older = { ...line };
    delete older.injuryGamesMissed;
    const built = buildUsSeason(NBA_SEASON, saved, row, sport.teamLabelOf);
    const prior = buildUsSeason(NBA_SEASON, saved, older, sport.teamLabelOf);
    if (built.ok === false) throw new Error(built.line);
    if (prior.ok === false) throw new Error(prior.line);
    const replay = deriveSeasonOrWhy(built.sport, row, built.ctx);
    if (typeof replay === 'string') throw new Error(replay);
    expect(replay.games.filter(game => game.played)).toHaveLength(62);
    expect(replay.games.filter(game => game.why === 'rested')).toHaveLength(8);
    expect(deriveSeasonOrWhy(prior.sport, older, prior.ctx)).toEqual(replay);
  }
  fireEvent.click(history.getByRole('button', { name: 'Back to seasons' }));
  await review(history, c.seasons[0].year);
  expect(history.queryByText(injuryLabel)).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(accepted);
});

it.each([
  { year: 2011, draw: 0.139, games: 50, restGames: 6, missed: 10 },
  { year: 2020, draw: 0.999, games: 28, restGames: 7, missed: 37 },
])('records the note on the actual shortened $year slate', ({ year, draw, games, restGames, missed }) => {
  const c = setNbaRestPlan(fixture(year), true);
  const tape = [0, draw];
  const { line, notes } = simNbaSeason(c, teamQuality, () => tape.shift() ?? 0.7);
  expect(line).toMatchObject({ year, games, restGames, injuryGamesMissed: missed });
  expect(notes.some(note => note.includes('Missed ' + missed + ' games hurt.'))).toBe(true);
  expect(sport.reviewStats(line, 'PG').regular).toContainEqual({ label: injuryLabel, value: String(missed) });
});

it.each([undefined, null, '12', 12.5, 13])('keeps the exact earlier archive with optional NBA injury value %s', async value => {
  const c = setNbaRestPlan(fixture(), true);
  const tape = [0, 0.139];
  const { line } = simNbaSeason(c, teamQuality, () => tape.shift() ?? 0.7);
  expect(line).toMatchObject({ games: 62, restGames: 8, injuryGamesMissed: 12 });
  if (value === undefined) delete line.injuryGamesMissed;
  else Reflect.set(line, 'injuryGamesMissed', value);
  sport.progress(c, keyedRng('second healthy winter'), line.seasonRating);
  const original = save(c);
  const view = open();
  fireEvent.click(await view.findByRole('button', { name: /Career Log/ }));
  await review(view, line.year);
  expect(view.getByText('Points per game')).toBeVisible();
  expect(view.getByText('8 planned games')).toBeVisible();
  expect(view.queryByText(injuryLabel)).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(original);
});


it('does not classify four generic healthy absences as an injury', () => {
  const c = setNbaRestPlan(fixture(), true);
  const tape = [0.8, 0];
  const { line } = simNbaSeason(c, teamQuality, () => tape.shift() ?? 0.7);
  expect(line).toMatchObject({ games: 70, restGames: 8 });
  expect(line.injuryGamesMissed).toBeUndefined();
  const mislabeled = { ...line, injuryGamesMissed: 4 };
  expect(sport.reviewStats(mislabeled, 'PG').regular.some(stat => stat.label === injuryLabel)).toBe(false);
});
