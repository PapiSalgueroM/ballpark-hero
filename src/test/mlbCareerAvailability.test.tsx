import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import MlbMyCareerBoard from '@/components/mlb-my-career/MlbMyCareerBoard';
import { keyedRng } from '@/lib/keyedRng';
import { MLB_CAREER_SPORT as sport } from '@/lib/mlbCareerSport';
import { simMlbSeason, type MlbCareerState } from '@/lib/mlbMyCareer';
import { prepareUsCareerProgramme, saveUsCareerProgramme, usProgrammeDefaults } from '@/lib/usCareerProgramme';
import { careerRecoveryRisk } from '@/lib/usCareerRecovery';
import { deriveSeasonOrWhy } from '@/lib/season/core';
import { MLB_SEASON } from '@/lib/season/mlb';
import { buildUsSeason } from '@/lib/season/us';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const teamQuality = 76;
const open = () => render(<MemoryRouter><MlbMyCareerBoard /></MemoryRouter>);

function fixture(role: 'starter' | 'backup'): MlbCareerState {
  const c = sport.startCareer('Availability Audit Athlete', 'SP', sport.create.archetypes.SP[0], keyedRng('availability mlb'), null, 'now');
  const { line } = simMlbSeason(c, teamQuality, () => 0.8);
  sport.progress(c, keyedRng('first healthy winter'), line.seasonRating);
  delete c.rival;
  delete c.pendingRivalryChoice;
  delete c.pendingRivalryEvent;
  return { ...c, role, health: role === 'starter' ? 75 : 100, ovr: role === 'starter' ? 92 : 62, contractYears: 3, pot: 95, purchased: [] };
}

function save(c: MlbCareerState) {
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
  { role: 'starter', tape: [0.8, 0, 0.125, 0.2], note: /The elbow. Season shortened/, reported: true },
  { role: 'backup', tape: [0.8, 0.8, 0.8], note: /Long relief and spot duty: 13 starts/, reported: undefined },
] as const)('reopens the normal $role season with the same 13 starts and the actual availability', async ({ role, tape, note, reported }) => {
  const c = fixture(role);
  save(c);
  const view = open();
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.7);
  for (const draw of tape) rng.mockReturnValueOnce(draw);
  fireEvent.click(view.getByRole('button', { name: 'Play the ' + c.year + ' season' }));
  expect(await view.findByText(note)).toBeInTheDocument();
  await waitFor(() => expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.seasons).toHaveLength(2));
  const accepted = localStorage.getItem(sport.saveKey)!;
  const saved = JSON.parse(accepted).c as MlbCareerState;
  const line = saved.seasons.at(-1)!;
  expect(line).toMatchObject({ year: c.year, games: 13 });
  expect(line.injuryReported).toBe(reported);
  expect(saved.seasons[0]).toEqual(c.seasons[0]);
  view.unmount();

  const history = open();
  fireEvent.click(await history.findByRole('button', { name: /Career Log/ }));
  await review(history, line.year);
  if (reported) expect(history.getByText('Availability').nextElementSibling).toHaveTextContent(/^Injury reported$/);
  else expect(history.queryByText('Availability')).toBeNull();
  expect(history.getByText('Strikeouts')).toBeVisible();
  const built = buildUsSeason(MLB_SEASON, saved, { ...line }, sport.teamLabelOf);
  if (built.ok === false) throw new Error(built.line);
  const reconstructed = deriveSeasonOrWhy(built.sport, { ...line }, built.ctx);
  if (typeof reconstructed === 'string') throw new Error(reconstructed);
  expect(reconstructed.games.filter(game => game.played)).toHaveLength(13);
  expect(reconstructed.games.some(game => game.why === 'injured')).toBe(false);
  if (reported) {
    const earlierShape = { ...line };
    delete earlierShape.injuryReported;
    const prior = buildUsSeason(MLB_SEASON, saved, earlierShape, sport.teamLabelOf);
    if (prior.ok === false) throw new Error(prior.line);
    expect(deriveSeasonOrWhy(prior.sport, earlierShape, prior.ctx)).toEqual(reconstructed);
  }
  fireEvent.click(history.getByRole('button', { name: 'Back to seasons' }));
  await review(history, c.seasons[0].year);
  expect(history.queryByText('Availability')).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(accepted);
});

it.each([undefined, false, 'true'])('keeps the exact earlier archive with optional injury value %s', async value => {
  const c = fixture('starter');
  const draws = [0, 0.125, 0.2];
  const { line } = simMlbSeason(c, teamQuality, () => draws.shift() ?? 0.7);
  expect(line).toMatchObject({ games: 13, injuryReported: true });
  if (value === undefined) delete line.injuryReported;
  else Reflect.set(line, 'injuryReported', value);
  sport.progress(c, keyedRng('second healthy winter'), line.seasonRating);
  const original = save(c);
  const view = open();
  fireEvent.click(await view.findByRole('button', { name: /Career Log/ }));
  await review(view, line.year);
  expect(view.getByText('Strikeouts')).toBeVisible();
  expect(view.queryByText('Availability')).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(original);
});

it('keeps fatigue from an accepted spot-start plan separate from injury', () => {
  const c = saveUsCareerProgramme(fixture('backup'), 'mlb', { ...usProgrammeDefaults(), tactics: 'spot-starts' });
  const plan = prepareUsCareerProgramme(c, 'mlb');
  expect(plan?.plan.tactics).toBe('spot-starts');
  const risk = careerRecoveryRisk('mlb', c.purchased, (1 - c.archetype.durability) * 0.55 + (100 - c.health) / 250);
  const tape = [risk + 0.03];
  const { line, notes } = simMlbSeason(c, teamQuality, () => tape.shift() ?? 0.7, true, plan);
  expect(notes).toContain('🚑 Arm fatigue cut the spot-start plan short.');
  expect(plan?.mlbSpotStartOutcome).toBe('missed');
  expect(line).toMatchObject({ games: 8 });
  expect(line.injuryReported).toBeUndefined();
});
