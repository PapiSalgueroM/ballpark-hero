import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { FO_DEPTH } from '@/data/frontOfficeDepth';
import { FO_HISTORY_CAP } from '@/lib/foSeasonClose';
import { initLeague, REGULAR_WEEKS, type GmGame, type LeagueState } from '@/lib/frontOffice';
import { archiveNflRegularSeason, readNflRegularSeasonArchive } from '@/lib/nflRegularSeasonArchive';
import { keyedRng } from '@/lib/keyedRng';
import legacyRecap from '../../../scripts/data/nflLegacyRecapFixture.json?raw';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'front-office-save-v1';
const raw = () => localStorage.getItem(key)!;
const read = () => JSON.parse(raw()) as { league: LeagueState; phase: string; postseason?: unknown };
const storedRecap = JSON.parse(legacyRecap).league as LeagueState;
const cells = (name: RegExp) => {
  const region = screen.getByRole('region', { name });
  return [...region.querySelectorAll('div.grid.max-h-56 > div')].map(row =>
    [row.firstElementChild?.textContent, row.lastElementChild?.textContent]);
};
const scores = (games: GmGame[]) => games.map(game => [`${game.home} ${game.homeScore}`, `${game.awayScore} ${game.away}`]);
const scoreTuples = (league: LeagueState) => league.schedule.map(week => week.map(game => [game.home, game.away, game.homeScore, game.awayScore]));

function playToRecap(firstWeek: number) {
  for (let week = firstWeek; week < REGULAR_WEEKS; week++) {
    fireEvent.click(screen.getByRole('button', { name: `Play Week ${week}` }));
    expect(read().league.week).toBe(week + 1);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Play the final week + playoffs' }));
  const recap = read();
  expect(recap.phase).toBe('recap');
  expect(recap.postseason).toBeDefined();
  return recap;
}

function draftNextPick() {
  fireEvent.click(screen.getAllByText(/· age \d+/u)[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm draft' }));
}

beforeAll(async () => { await loadNflCareerKit(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('commits a complete saved scoreboard with the draft rollover and reopens it without saving', () => {
  const league = initLeague(keyedRng('NFL Front Office regular archive audit'), { depth: FO_DEPTH, userTeam: 'SEA' });
  localStorage.setItem(key, JSON.stringify({ league, myTeam: 'SEA', phase: 'hub', trust: 100 }));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL archive rollover'));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  const recap = playToRecap(1);
  const closed = recap.league;
  const expected = scoreTuples(closed);
  expect(expected.flat()).toHaveLength(272);
  expect(closed.schedule.flat().every(game => game.winner)).toBe(true);

  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  expect(read().phase).toBe('draft');
  expect(read().league.schedule).toEqual(closed.schedule);
  expect(read().postseason).toEqual(recap.postseason);
  const setItem = Storage.prototype.setItem;
  const refused: string[] = [];
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, id, value) {
    if (id === key && JSON.parse(value).league.season === closed.season + 1) {
      refused.push(value);
      throw new DOMException('archive rollover fixture', 'QuotaExceededError');
    }
    setItem.call(this, id, value);
  });
  let previous = raw();
  for (let pick = 0; pick < 12 && !refused.length; pick++) {
    previous = raw();
    draftNextPick();
  }
  expect(refused).toHaveLength(1);
  expect(raw()).toBe(previous);
  expect(read().league.schedule).toEqual(closed.schedule);
  expect(JSON.parse(refused[0]).league.regularSeasonArchive).toEqual([{ v: 1, season: closed.season, weeks: expected }]);
  write.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(raw()).toBe(refused[0]);
  expect(read()).toMatchObject({ phase: 'hub', league: { season: closed.season + 1, week: 1, champions: closed.champions } });
  expect(read().league.schedule.flat().every(game => game.winner === '' && game.homeScore === 0 && game.awayScore === 0)).toBe(true);
  expect(read().postseason ?? null).toBeNull();

  cleanup();
  render(<FrontOfficeBoard />);
  const bytes = raw();
  const readWrites = vi.spyOn(Storage.prototype, 'setItem');
  fireEvent.click(screen.getByText('This week'));
  const prior = screen.getByRole('region', { name: /2026.*Week 17 league scores/ });
  fireEvent.change(within(prior).getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  expect(cells(/2026.*Week 1 league scores/)).toEqual(scores(closed.schedule[0]));
  expect(screen.queryByText('SEA rating changes')).not.toBeInTheDocument();
  expect(raw()).toBe(bytes);
  expect(readWrites.mock.calls.filter(([id]) => id === key)).toEqual([]);
  readWrites.mockRestore();

  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  const currentBytes = raw();
  const current = read();
  expect(cells(/^Week 1 league scores$/)).toEqual(scores(current.league.schedule[0]));
  expect(current.league.regularSeasonArchive).toEqual([{ v: 1, season: closed.season, weeks: expected }]);
  fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: String(closed.season) } });
  expect(cells(/2026.*Week 17 league scores/)).toEqual(scores(closed.schedule[16]));
  expect(raw()).toBe(currentBytes);

  const original = current.league.regularSeasonArchive![0];
  const corrupt = structuredClone(original);
  corrupt.weeks[0][0][2] = corrupt.weeks[0][0][3];
  expect(corrupt).not.toEqual(original);
  const damaged = structuredClone(current);
  damaged.league.regularSeasonArchive = [corrupt];
  expect(readNflRegularSeasonArchive(damaged.league)).toEqual([]);
  const damagedBytes = JSON.stringify(damaged);
  cleanup();
  localStorage.setItem(key, damagedBytes);
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(cells(/^Week 1 league scores$/)).toEqual(scores(current.league.schedule[0]));
  expect(screen.queryByRole('combobox', { name: 'Season' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: /2026.*league scores/ })).not.toBeInTheDocument();
  expect(raw()).toBe(damagedBytes);

  cleanup();
  localStorage.setItem(key, currentBytes);
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  const secondRecap = playToRecap(2);
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  for (let pick = 0; pick < 12 && read().phase === 'draft'; pick++) draftNextPick();
  const reopened = read();
  expect(reopened).toMatchObject({ phase: 'hub', league: { season: closed.season + 2, week: 1 } });
  const archive = reopened.league.regularSeasonArchive!;
  expect(archive).toEqual([original, { v: 1, season: closed.season + 1, weeks: scoreTuples(secondRecap.league) }]);
  console.log(`NFL regular scoreboard storage: ${Buffer.byteLength(JSON.stringify(archive[0]))} and ${Buffer.byteLength(JSON.stringify(archive[1]))} UTF-8 bytes for 272 scores each`);
  const withDamagedEarlier = { ...reopened.league, regularSeasonArchive: [corrupt, archive[1]] };
  expect(readNflRegularSeasonArchive(withDamagedEarlier)).toEqual([archive[1]]);
  const oldest = secondRecap.league.season - FO_HISTORY_CAP;
  const filled = Array.from({ length: FO_HISTORY_CAP }, (_, index) => ({ ...original, season: oldest + index }));
  const bounded = archiveNflRegularSeason({ ...secondRecap.league, regularSeasonArchive: filled });
  expect(bounded?.map(row => row.season)).toEqual([...filled.slice(1).map(row => row.season), secondRecap.league.season]);
  const repeated = structuredClone(original);
  repeated.weeks[0][1] = [...repeated.weeks[0][0]];
  expect(readNflRegularSeasonArchive({ ...reopened.league, regularSeasonArchive: [repeated, archive[1]] })).toEqual([archive[1]]);

  cleanup();
  const bothSeasons = raw();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(cells(/2027.*Week 17 league scores/)).toEqual(scores(secondRecap.league.schedule[16]));
  fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: String(closed.season) } });
  expect(cells(/2026.*Week 17 league scores/)).toEqual(scores(closed.schedule[16]));
  expect(raw()).toBe(bothSeasons);
}, 45_000);

it('leaves a genuine older recap with only fixtures readable without inventing scores for it', () => {
  expect(storedRecap.schedule.flat().every(game => game.winner === '')).toBe(true);
  localStorage.setItem(key, legacyRecap);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL older offseason'));
  render(<FrontOfficeBoard />);
  expect(read().phase).toBe('draft');
  for (let pick = 0; pick < 12 && read().phase === 'draft'; pick++) draftNextPick();
  expect(read()).toMatchObject({ phase: 'hub', league: { season: storedRecap.season + 1, week: 1 } });
  expect(read().league).not.toHaveProperty('regularSeasonArchive');
});
