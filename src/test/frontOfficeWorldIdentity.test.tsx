import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import MlbFrontOfficeBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NbaFrontOfficeBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { mulberry32 } from '@/lib/leagueCore';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const sports = [
  { sport: 'NFL', Board: FrontOfficeBoard, team: /Seattle Seahawks/, key: 'front-office-save-v1' },
  { sport: 'NBA', Board: NbaFrontOfficeBoard, team: /Boston Celtics/, key: 'nba-front-office-save-v1' },
  { sport: 'MLB', Board: MlbFrontOfficeBoard, team: /New York Yankees/, key: 'mlb-front-office-save-v1' },
  { sport: 'NHL', Board: NhlFrontOfficeBoard, team: /Boston Bruins/, key: 'nhl-front-office-save-v1' },
];

interface OpeningSave {
  worldId?: string;
  myTeam: string;
  league: { season: number; teams: Record<string, {
    players: { name: string; pos: string; age: number; ovr: number; salary: number }[];
  }> };
}

const openingRoster = ({ league, myTeam }: OpeningSave) => league.teams[myTeam].players
  .map(({ name, pos, age, ovr, salary }) => ({ name, pos, age, ovr, salary }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

it.each(sports)('keeps a new $sport Front Office identity and reopens the earlier format', async ({ sport, Board, team, key }) => {
  const random = vi.spyOn(Math, 'random').mockImplementation(mulberry32(62));
  const read = () => localStorage.getItem(key);
  const open = async () => {
    const view = render(<Board />);
    fireEvent.click(view.getByRole('button', { name: team }));
    await waitFor(() => expect(read()).not.toBeNull(), { timeout: 10000 });
    return view;
  };
  const first = await open();
  const opening: OpeningSave = JSON.parse(read()!);
  expect(opening.worldId).toMatch(/^[a-f0-9]{32}$/);
  const beforeAnswer = read();
  const answer = first.container.querySelector<HTMLElement>('[data-gm-press] button')!;
  expect(answer).toBeDefined();
  fireEvent.click(answer);
  await waitFor(() => expect(read()).not.toBe(beforeAnswer));
  expect(JSON.parse(read()!).worldId).toBe(opening.worldId);

  const accepted = read()!;
  cleanup();
  render(<Board />);
  expect(read()).toBe(accepted);
  cleanup();
  const { worldId: discarded, ...older } = JSON.parse(accepted);
  expect(discarded).toBe(opening.worldId);
  const legacy = JSON.stringify(older);
  localStorage.setItem(key, legacy);
  render(<Board />);
  expect(read()).toBe(legacy);
  cleanup();
  const invalid = JSON.stringify({ ...older, worldId: 'invalid' });
  localStorage.setItem(key, invalid);
  const refused = render(<Board />);
  expect(refused.getByRole('button', { name: sport === 'MLB' ? 'Delete this save and choose a team' : team })).toBeVisible();
  expect(read()).toBe(invalid);
  cleanup();

  localStorage.removeItem(key);
  random.mockImplementation(mulberry32(62));
  await open();
  const next: OpeningSave = JSON.parse(read()!);
  expect(next.worldId).toMatch(/^[a-f0-9]{32}$/);
  expect(next.worldId).not.toBe(opening.worldId);
  expect(next.myTeam).toBe(opening.myTeam);
  expect(next.league.season).toBe(opening.league.season);
  expect(openingRoster(next)).toEqual(openingRoster(opening));
}, 30000);

it('retries the same new NBA world after its opening save is refused', async () => {
  const key = 'nba-front-office-save-v1';
  const setItem = Storage.prototype.setItem;
  const refused: string[] = [];
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      refused.push(value);
      throw new DOMException('Storage is full', 'QuotaExceededError');
    }
    setItem.call(this, name, value);
  });
  const view = render(<NbaFrontOfficeBoard />);
  fireEvent.click(view.getByRole('button', { name: /Boston Celtics/ }));
  const retry = await view.findByRole('button', { name: 'Retry save' });
  expect(refused).toHaveLength(1);
  expect(JSON.parse(refused[0]).worldId).toMatch(/^[a-f0-9]{32}$/);
  expect(localStorage.getItem(key)).toBeNull();
  refusal.mockRestore();
  fireEvent.click(retry);
  expect(localStorage.getItem(key)).toBe(refused[0]);
});
