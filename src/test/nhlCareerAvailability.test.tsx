import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NhlMyCareerBoard from '@/components/nhl-my-career/NhlMyCareerBoard';
import { keyedRng } from '@/lib/keyedRng';
import { NHL_CAREER_SPORT as sport } from '@/lib/nhlCareerSport';
import { setNhlTandem, simNhlSeason, type NhlCareerState } from '@/lib/nhlMyCareer';
import { NHL_SEASON } from '@/lib/season/nhl';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const teamQuality = 76;
const open = () => render(<MemoryRouter><NhlMyCareerBoard /></MemoryRouter>);
const injury = { label: 'Availability', value: 'Injury reported' };
const injuryNote = '🚑 Injuries bit into the season.';

function fixture(pos: 'G' | 'C' = 'G', year = 2027): NhlCareerState {
  const era = year < 2026 ? 'y2006' : 'now';
  const c = sport.startCareer('Availability Audit Athlete', pos, sport.create.archetypes[pos][0], keyedRng('availability nhl'), null, era);
  c.year = year - 1;
  const { line } = simNhlSeason(c, teamQuality, () => 0.8);
  sport.progress(c, keyedRng('first healthy winter'), line.seasonRating);
  delete c.rival;
  delete c.pendingRivalryChoice;
  delete c.pendingRivalryEvent;
  return { ...c, role: 'starter', health: 65, ovr: 92, contractYears: 3, pot: 95, purchased: [] };
}

function save(c: NhlCareerState) {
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
  { name: 'injured', tape: [0.8, 0.9, 0, 0.4], games: 32, reported: true },
  { name: 'healthy', tape: [0.8, 0.9, 0.8], games: 54, reported: undefined },
])('reopens the $name goalie season with its accepted shared-crease workload', async ({ tape, games, reported }) => {
  const c = fixture();
  save(c);
  const view = open();
  fireEvent.change(view.getByRole('combobox', { name: /Goalie workload for this season/ }), { target: { value: 'tandem' } });
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.7);
  for (const draw of tape) rng.mockReturnValueOnce(draw);
  fireEvent.click(view.getByRole('button', { name: 'Play the ' + c.year + ' season' }));
  expect(await view.findByText(/54 planned starts/)).toBeInTheDocument();
  if (reported) expect(await view.findByText(injuryNote)).toBeInTheDocument();
  await waitFor(() => expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.seasons).toHaveLength(2));
  const accepted = localStorage.getItem(sport.saveKey)!;
  const saved = JSON.parse(accepted).c as NhlCareerState;
  const line = saved.seasons.at(-1)!;
  expect(line).toMatchObject({ year: c.year, games, tandemStarts: 54 });
  expect(line.injuryReported).toBe(reported);
  expect(saved.seasons[0]).toEqual(c.seasons[0]);
  view.unmount();

  const history = open();
  fireEvent.click(await history.findByRole('button', { name: /Career Log/ }));
  await review(history, line.year);
  expect(history.getByText('Planned starts').nextElementSibling).toHaveTextContent(/^54$/);
  if (reported) expect(history.getByText(injury.label).nextElementSibling).toHaveTextContent(/^Injury reported$/);
  else expect(history.queryByText(injury.label)).toBeNull();
  if (reported) {
    const row = { ...line };
    const earlierShape = { ...line };
    delete earlierShape.injuryReported;
    const replay = NHL_SEASON.prepare(saved, row, sport.teamLabelOf);
    if (!replay) throw new Error('The accepted NHL season did not reopen.');
    expect(replay.season.games.filter(game => game.played)).toHaveLength(32);
    expect(replay.season.games.some(game => game.why === 'injured')).toBe(false);
    expect(NHL_SEASON.prepare(saved, earlierShape, sport.teamLabelOf)).toEqual(replay);
  }
  fireEvent.click(history.getByRole('button', { name: 'Back to seasons' }));
  await review(history, c.seasons[0].year);
  expect(history.queryByText(injury.label)).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(accepted);
});

it.each([undefined, 'true'])('keeps the unchanged NHL archive with optional injury value %s', async value => {
  const c = setNhlTandem(fixture(), true);
  const tape = [0.9, 0, 0.4];
  const { line } = simNhlSeason(c, teamQuality, () => tape.shift() ?? 0.7);
  expect(line.injuryReported).toBe(true);
  if (value === undefined) delete line.injuryReported;
  else Reflect.set(line, 'injuryReported', value);
  sport.progress(c, keyedRng('second healthy winter'), line.seasonRating);
  const exact = save(c);
  const view = open();
  fireEvent.click(await view.findByRole('button', { name: /Career Log/ }));
  await review(view, line.year);
  expect(view.getByText('Planned starts').nextElementSibling).toHaveTextContent(/^54$/);
  expect(view.queryByText(injury.label)).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(exact);
});

it('keeps injury distinct from backup starts and fourth-line minutes on both long and short schedules', () => {
  const roll = (c: NhlCareerState, tape: number[]) => simNhlSeason(c, teamQuality, () => tape.shift() ?? 0.7);
  const short = roll(setNhlTandem(fixture('G', 2012), true), [0.9, 0, 0.4]);
  expect(short.line).toMatchObject({ slate: 48, games: 19, tandemStarts: 32, injuryReported: true });
  expect(short.notes).toContain(injuryNote);
  expect(sport.reviewStats(short.line, 'G').regular).toContainEqual(injury);

  const backup = roll({ ...fixture(), role: 'backup' }, [0.9, 0.8]);
  expect(backup.line.games).toBe(23);
  expect(backup.notes.some(note => note.includes("The backup's crease"))).toBe(true);
  expect(backup.line.injuryReported).toBeUndefined();

  const skater = roll({ ...fixture('C'), role: 'backup' }, [0.9, 0, 0.4]);
  expect(skater.notes).toContain(injuryNote);
  expect(skater.notes.some(note => note.includes('Fourth-line minutes'))).toBe(true);
  expect(sport.reviewStats(skater.line, 'C').regular).toContainEqual(injury);
});
