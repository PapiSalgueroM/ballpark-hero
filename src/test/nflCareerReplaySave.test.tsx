import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { compressToUTF16 } from 'lz-string';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import NflMyCareerBoard from '@/components/nfl-my-career/NflMyCareerBoard';
import UsSeasonCentre from '@/components/us-career/season/UsSeasonCentre';
import { keyedRng } from '@/lib/keyedRng';
import { NFL_CAREER_SPORT as sport } from '@/lib/nflCareerSport';
import type { CareerState, SeasonLine } from '@/lib/nflMyCareer';
import { NFL_SEASON, recordNflPlayedSeason } from '@/lib/season/nfl';
import { nflCareerCompletedMatches, readNflCareerReplay } from '@/lib/season/nflCareerReplay';
import type { UsRow } from '@/lib/season/us';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordCompletion: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() } }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const raw = () => localStorage.getItem(sport.saveKey)!;
const saved = () => JSON.parse(raw()) as { c: CareerState; phase: string };
const readReplay = (line: SeasonLine) => readNflCareerReplay(line as unknown as UsRow, NFL_SEASON);
const mount = () => render(<MemoryRouter><NflMyCareerBoard /></MemoryRouter>);

function install(contractYears = 3) {
  const career = sport.startCareer('Riley Mercer', 'QB', sport.create.archetypes.QB[0], keyedRng('NFL replay draft'), null, 'now');
  Object.assign(career, { ovr: 87, pot: 94, health: 100, role: 'starter', contractYears });
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL replay accepted press'));
  localStorage.setItem(sport.saveKey, JSON.stringify({ c: career, phase: 'season', teamQuality: 83, coach: null }));
  return career;
}

function expectSavedReplay() {
  const { c } = saved();
  expect(c.seasons).toHaveLength(1);
  const line = c.seasons[0];
  expect(line.nflReplay).toMatchObject({ version: 1, data: expect.any(String) });
  const replay = readReplay(line)!;
  expect(replay.season.games).toHaveLength(17);
  expect(replay.season.rounds.every(round => round.length === 1)).toBe(true);
  expect(replay.season.games.filter(game => game.played)).toHaveLength(line.games);
  expect(replay.season.games.reduce((total, game) => total + (game.line.passYds ?? 0), 0)).toBe(line.passYds);
  return { c, line, replay };
}

it('pins the same club schedule and results in Fast and Week by week and renders the saved receipt', async () => {
  const c = install();
  const initial = raw();
  const fast = mount();
  fireEvent.click(fast.getByRole('button', { name: `Play the ${c.year} season` }));
  await waitFor(() => expect(saved().c.seasons).toHaveLength(1));
  const first = expectSavedReplay();
  fast.unmount();

  localStorage.setItem(sport.saveKey, initial);
  vi.mocked(Math.random).mockImplementation(keyedRng('NFL replay accepted press'));
  const watch = mount();
  fireEvent.click(watch.getByRole('button', { name: /Week by week: watch the/ }));
  expect(await watch.findByText(/saved simulated fixtures and results/)).toBeInTheDocument();
  const second = expectSavedReplay();
  expect(second.line).toEqual(first.line);
  expect(second.replay).toEqual(first.replay);
  const bytes = raw();
  watch.unmount();

  const startOver = vi.spyOn(NFL_SEASON, 'deal').mockImplementation(() => { throw new Error('Must use recorded fixtures'); });
  const reopened = saved();
  const view = render(<UsSeasonCentre sport={sport} career={reopened.c} row={reopened.c.seasons[0]} onClose={() => {}} />);
  expect(await view.findByText(/saved simulated fixtures and results/)).toBeInTheDocument();
  expect(startOver).not.toHaveBeenCalled();
  expect(raw()).toBe(bytes);
});

it('pins the replay when accepting the final contract year without an extension', async () => {
  const c = install(1);
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: `Play the ${c.year} season` }));
  const finishYear = await view.findByRole('button', { name: /play the year out/i });
  expect(saved().c.seasons).toHaveLength(0);
  fireEvent.click(finishYear);
  await waitFor(() => expect(saved().c.seasons).toHaveLength(1));
  expectSavedReplay();
});

it('keeps old bytes on a refused load and rejects a second play from the same pending request', async () => {
  const c = install();
  const initial = raw();
  let resolve!: (record: typeof recordNflPlayedSeason) => void;
  const load = vi.spyOn(sport, 'loadSeasonRecorder').mockRejectedValueOnce(new Error('unavailable'))
    .mockImplementationOnce(() => new Promise(resume => { resolve = resume; }));
  const view = mount();
  const button = view.getByRole('button', { name: `Play the ${c.year} season` });
  fireEvent.click(button);
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The season replay could not load. Try playing again.'));
  expect(raw()).toBe(initial);
  fireEvent.click(button);
  fireEvent.click(button);
  expect(button).toBeDisabled();
  expect(load).toHaveBeenCalledTimes(2);
  expect(raw()).toBe(initial);
  await act(async () => resolve(recordNflPlayedSeason));
  expectSavedReplay();
});

it('cannot commit a loaded replay over a career replaced by a different tab', async () => {
  const c = install();
  let resolve!: (record: typeof recordNflPlayedSeason) => void;
  vi.spyOn(sport, 'loadSeasonRecorder').mockImplementationOnce(() => new Promise(resume => { resolve = resume; }));
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: `Play the ${c.year} season` }));
  const other = JSON.stringify({ ...saved(), c: { ...c, name: 'Other career' } });
  localStorage.setItem(sport.saveKey, other);
  await act(async () => resolve(recordNflPlayedSeason));
  expect(raw()).toBe(other);
  expect(saved().c.seasons).toHaveLength(0);
});

type SavedReplay = NonNullable<ReturnType<typeof readReplay>>;

function changedReplay(change: (receipt: SavedReplay) => void) {
  const career = install();
  const line = sport.simSeason(career, 83, keyedRng('NFL saved replay summary')).line;
  recordNflPlayedSeason(career, line);
  const original = readReplay(line)!;
  expect(original.season.games).toHaveLength(17);
  const changed = structuredClone(original);
  change(changed);
  expect(changed).not.toEqual(original);
  return { ...line, nflReplay: { version: 1, data: compressToUTF16(JSON.stringify(changed)) } } as SeasonLine;
}

it('refuses a replay whose game stats disagree with the same saved season totals', () => {
  const altered = changedReplay(({ season }) => {
    const game = season.games.find(game => game.played && typeof game.line.passYds === 'number')!;
    expect(game.line.passYds).toBeLessThan(520);
    game.line.passYds++;
  });
  expect(readReplay(altered)).toBeNull();
});

it('refuses fully reconciled scores that put the club outside its saved season result', () => {
  const altered = changedReplay(({ season }) => {
    expect(season.target.kind).toBe('record');
    if (season.target.kind !== 'record') throw new Error('Expected a recorded team result');
    const wins = season.games.filter(game => game.us > game.them);
    const lossesNeeded = wins.length - season.target.winsMin + 1;
    expect(lossesNeeded).toBeGreaterThan(0);
    expect(wins.length).toBeGreaterThanOrEqual(lossesNeeded);
    for (const game of wins.slice(0, lossesNeeded)) {
      const fieldGoals = Math.floor((game.us - game.them) / 3) + 1;
      game.them += 3 * fieldGoals;
      for (let i = 0; i < fieldGoals; i++) game.events.push({ min: 60, kind: 'fg', side: 'them', pts: 3 });
      season.rounds[game.md - 1][0][game.home ? 3 : 2] = game.them;
    }
    expect(season.games.filter(game => game.us > game.them)).toHaveLength(season.target.winsMin - 1);
  });
  expect(readReplay(altered)).toBeNull();
});

it('rejects a named saved fixture that has the athlete’s club on both sides', () => {
  const altered = changedReplay(({ ctx, season }) => {
    expect(ctx.shape).toBeTruthy();
    const opponent = season.games[0].opp;
    expect(ctx.order[opponent]).not.toBe(ctx.team);
    ctx.order[opponent] = ctx.team;
    season.labels[opponent].key = ctx.team;
  });
  expect(readReplay(altered)).toBeNull();
});

it('reopens a saved field goal that preserves the recorded result', () => {
  let gameIndex = -1;
  let score = -1;
  const altered = changedReplay(({ season }) => {
    const game = season.games.find(g => g.them > g.us || g.us - g.them > 3)!;
    expect(game).toBeDefined();
    const original = Math.sign(game.us - game.them);
    game.them += 3;
    gameIndex = game.md - 1;
    score = game.them;
    game.events.push({ kind: 'fg', min: 60, side: 'them', pts: 3 });
    season.rounds[gameIndex][0][game.home ? 3 : 2] = score;
    expect(Math.sign(game.us - game.them)).toBe(original);
  });
  expect(readReplay(altered)?.season.games[gameIndex].them).toBe(score);
});

it('projects exactly 17 stored club fixtures without changing named or unnamed receipts', () => {
  for (const era of ['now', 'y2005'] as const) {
    const career = sport.startCareer('Archive Projection', 'QB', sport.create.archetypes.QB[0], keyedRng(era), null, era);
    Object.assign(career, { year: 2026, ovr: 87, role: 'starter' });
    const line = sport.simSeason(career, 82, keyedRng(`${era} record`)).line;
    recordNflPlayedSeason(career, line);
    const bytes = JSON.stringify(line);
    const replay = readReplay(line)!;
    expect(!!replay.ctx.shape).toBe(era === 'now');
    const matches = nflCareerCompletedMatches(replay, 'a'.repeat(32));
    expect(matches.size).toBe(17);
    const withoutWorld = nflCareerCompletedMatches(replay);
    for (const game of replay.season.games) {
      const opponent = replay.season.labels[game.opp].key;
      const id = `game-${game.md}`;
      expect(matches.get(id)).toEqual({
        id, kind: 'MatchCompleted', version: 1, stage: 'regular', round: game.md,
        home: game.home ? line.team : opponent, away: game.home ? opponent : line.team,
        homeScore: game.home ? game.us : game.them, awayScore: game.home ? game.them : game.us,
        edition: { competition: 'nfl-my-career', sport: 'american-football', startYear: 2026, worldId: 'a'.repeat(32) },
      });
      expect(withoutWorld.get(id)?.edition).not.toHaveProperty('worldId');
      if (!replay.ctx.shape) expect(opponent).toBe(`u${game.opp}`);
    }
    expect(JSON.stringify(line)).toBe(bytes);
  }
});

it('reconstructs older rows and treats an unreadable new receipt as an unavailable replay', async () => {
  const c = install();
  const old = sport.simSeason(c, 83, keyedRng('NFL old replay')).line;
  expect(readReplay(old)).toBeUndefined();
  const view = render(<UsSeasonCentre sport={sport} career={c} row={old} onClose={() => {}} />);
  expect(await view.findByText(/this career's own draw/)).toBeInTheDocument();
  const unreadable = { ...old, nflReplay: { version: 1, data: 'unreadable' } } as SeasonLine;
  expect(readReplay(unreadable)).toBeNull();
  view.rerender(<UsSeasonCentre sport={sport} career={c} row={unreadable} onClose={() => {}} />);
  expect(await view.findByText('The saved game replay could not be opened. Your season totals are still in Career Log.')).toBeVisible();
});
