import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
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

const opponentTable = 'Your club against each opponent';
const opponentToggle = 'Against each opponent';

function reviewOpponents(view: ReturnType<typeof mount>) {
  expect(view.queryByText(opponentToggle)).not.toBeInTheDocument();
  fireEvent.click(view.getByRole('button', { name: /Straight to the season review/ }));
  fireEvent.click(view.getByText(opponentToggle));
  return view.getByRole('table', { name: opponentTable });
}

function opponentRow(table: HTMLElement, key: string) {
  const row = table.querySelector<HTMLElement>(`[data-record-opponent="${key}"]`)!;
  return [within(row).getByRole('rowheader').textContent, ...within(row).getAllByRole('cell').map(cell => cell.textContent)];
}

async function openArchive(view: ReturnType<typeof mount>, year: number) {
  fireEvent.click(view.getByRole('button', { name: /Career Log/ }));
  fireEvent.click(await view.findByRole('button', { name: `Review ${year} season` }));
  fireEvent.click(view.getByRole('button', { name: 'Regular season' }));
}

it('reads the opponent record after the normal accepted NFL season and leaves the save exact', async () => {
  install();
  localStorage.setItem('seasonCentre:help:nfl', '1');
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: /Week by week: watch the/ }));
  expect(await view.findByText(/saved simulated fixtures and results/)).toBeInTheDocument();
  const { line, replay } = expectSavedReplay();
  const bytes = raw();
  const writes = vi.spyOn(Storage.prototype, 'setItem');
  const table = reviewOpponents(view);
  const rows = [...table.querySelectorAll('[data-record-opponent]')];
  expect(rows).toHaveLength(new Set(replay.season.games.map(game => game.opp)).size);
  expect(line.team).toBe('HOU');
  for (const row of rows) {
    const slot = replay.season.labels.findIndex(label => label.key === row.getAttribute('data-record-opponent'));
    const games = replay.season.games.filter(game => game.opp === slot);
    expect(games.length).toBeGreaterThan(0);
    expect(opponentRow(table, replay.season.labels[slot].key)).toEqual([
      replay.season.labels[slot].name,
      String(games.filter(game => game.us > game.them).length),
      String(games.filter(game => game.us < game.them).length),
      String(games.filter(game => game.us === game.them).length),
      String(games.reduce((sum, game) => sum + game.us, 0)),
      String(games.reduce((sum, game) => sum + game.them, 0)),
    ]);
  }
  expect(table.closest('[data-record-panel]')).toHaveTextContent(/Division \d+-\d+.*Conference \d+-\d+/);
  expect(writes.mock.calls.filter(([key]) => key === sport.saveKey)).toEqual([]);
  expect(raw()).toBe(bytes);
});

it('reads the earlier named HOU record and shows one genuine added opposing field goal only there', async () => {
  const c = install();
  const rng = keyedRng('NFL replay accepted press');
  sport.campBattle(c, 83, rng);
  const archived = sport.simSeason(c, 83, rng, true).line;
  recordNflPlayedSeason(c, archived);
  c.year++;
  const latest = sport.simSeason(c, 83, keyedRng('NFL opponent latest')).line;
  recordNflPlayedSeason(c, latest);
  c.year++;
  c.pendingRivalryChoice = null;
  c.pendingRivalryEvent = null;
  expect(archived.team).toBe('HOU');
  const changed = readReplay(archived)!;
  const game = changed.season.games.find(game => changed.season.labels[game.opp].key === 'JAX' && game.them > game.us)!;
  expect(game).toBeDefined();
  game.them += 3;
  game.events.push({ min: 60, kind: 'fg', side: 'them', pts: 3 });
  changed.season.rounds[game.md - 1][0][game.home ? 3 : 2] = game.them;
  const edited = { ...archived, nflReplay: { version: 1, data: compressToUTF16(JSON.stringify(changed)) } } as SeasonLine;
  expect(edited.nflReplay).not.toEqual(archived.nflReplay);
  expect(readReplay(edited)?.season.games[game.md - 1].them).toBe(game.them);

  const reconstruct = vi.spyOn(NFL_SEASON, 'deal').mockImplementation(() => { throw new Error('Must use saved fixtures'); });
  for (const previous of [archived, edited]) {
    c.seasons = [previous, latest];
    const bytes = JSON.stringify({ c, phase: 'season', teamQuality: 83, coach: null });
    localStorage.setItem(sport.saveKey, bytes);
    localStorage.setItem('seasonCentre:help:nfl', '1');
    const view = mount();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    await openArchive(view, archived.year);
    fireEvent.click(view.getByRole('button', { name: 'Watch saved games' }));
    expect(await view.findByText(/saved simulated fixtures and results/)).toBeInTheDocument();
    const table = reviewOpponents(view);
    expect(table.querySelectorAll('[data-record-opponent]')).toHaveLength(14);
    expect(opponentRow(table, 'IND')).toEqual(['Indianapolis Colts', '1', '1', '0', '47', '37']);
    expect(opponentRow(table, 'JAX')).toEqual(['Jacksonville Jaguars', '1', '1', '0', '59', previous === edited ? '65' : '62']);
    expect(opponentRow(table, 'TEN')).toEqual(['Tennessee Titans', '1', '1', '0', '54', '44']);
    expect(raw()).toBe(bytes);
    expect(writes.mock.calls.filter(([key]) => key === sport.saveKey)).toEqual([]);
    writes.mockRestore();
    view.unmount();
  }
  expect(reconstruct).not.toHaveBeenCalled();
});

it('keeps earlier unnamed, absent and corrupt NFL receipts byte-identical without naming opponents', async () => {
  const career = sport.startCareer('Earlier NFL archive', 'QB', sport.create.archetypes.QB[0], keyedRng('older opponent draft'), null, 'y2005');
  Object.assign(career, { year: 2026, ovr: 87, role: 'starter', contractYears: 3 });
  const unnamed = sport.simSeason(career, 83, keyedRng('older opponent season')).line;
  recordNflPlayedSeason(career, unnamed);
  expect(readReplay(unnamed)?.ctx.shape).toBeNull();
  const { nflReplay: _replay, ...absent } = unnamed;
  const corrupt = { ...unnamed, nflReplay: { version: 1, data: 'unreadable' } } as SeasonLine;
  expect(readReplay(absent)).toBeUndefined();
  expect(readReplay(corrupt)).toBeNull();
  career.year++;
  career.pendingRivalryChoice = null;
  career.pendingRivalryEvent = null;
  for (const line of [unnamed, absent, corrupt]) {
    career.seasons = [line];
    const bytes = JSON.stringify({ c: career, phase: 'season', teamQuality: 83, coach: null });
    localStorage.setItem(sport.saveKey, bytes);
    localStorage.setItem('seasonCentre:help:nfl', '1');
    const view = mount();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(view.getByRole('button', { name: new RegExp(`Watch the ${line.year} season again`) }));
    if (line === corrupt) {
      expect(await view.findByText('The saved game replay could not be opened. Your season totals are still in Career Log.')).toBeVisible();
    } else {
      expect(await view.findByText(line === unnamed ? /saved simulated fixtures and results/ : /this career's own draw/)).toBeInTheDocument();
      fireEvent.click(view.getByRole('button', { name: /Straight to the season review/ }));
      expect(view.container.querySelector('[data-record-panel]')).toBeInTheDocument();
    }
    expect(view.queryByText(opponentToggle)).not.toBeInTheDocument();
    expect(raw()).toBe(bytes);
    expect(writes.mock.calls.filter(([key]) => key === sport.saveKey)).toEqual([]);
    writes.mockRestore();
    view.unmount();
  }
});
