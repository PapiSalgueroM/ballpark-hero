import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NbaSharedSeasonEntry from '@/components/nba-shared-season/NbaSharedSeasonEntry';
import { advanceNbaSharedSeason, createNbaSharedSeason, startNextNbaSharedSeason, tradeNbaSharedPlayers, type NbaSharedGame, type NbaSharedSeason } from '@/lib/nbaSharedSeason';
import { readNbaSharedStarterCover } from '@/lib/nbaSharedStarterCover';
import { advanceNbaSharedSeasonWithEvents, type NbaSharedTurnCommand } from '@/lib/nbaSharedSeasonEvents';
import { commitNbaSharedSeason, loadNbaSharedSeason } from '@/lib/nbaSharedSeasonSave';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 26 } as const;
const starterCover = [{ slot: 4, preferred: { id: 'BOS-athlete', name: 'Riley Mercer' }, replacementId: 'BOS-8' }];
const playoffCover = [{ slot: 3, preferred: { id: 'BOS-4', name: 'Quentin Oakhurst' }, replacementId: 'BOS-8' }];
const regularLine = 'Starter 5 · Jalen Castleton covered for Riley Mercer.';
const playoffLine = 'Starter 4 · Jalen Castleton covered for Quentin Oakhurst.';
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

function savedWorld(world: NbaSharedSeason, sibling?: NbaSharedSeason) {
  const states = new Map<string, NbaSharedSeason>([['active', clone(world)], ...(sibling ? [['slot-2', clone(sibling)] as const] : [])]);
  let refuse = false;
  const put = vi.fn((value: NbaSharedSeason, key: string) => {
    if (refuse) throw new DOMException('Fixture save refusal', 'QuotaExceededError');
    states.set(key, clone(value));
  });
  vi.stubGlobal('indexedDB', { open: () => {
    const request = { onsuccess: () => {}, result: { close: () => {}, transaction: () => {
      let aborted = false;
      const transaction = { oncomplete: () => {}, onabort: () => {}, abort: () => { aborted = true; }, objectStore: () => ({
        put, get: (key: string) => {
          const read = { result: clone(states.get(key) ?? null) ?? undefined, onsuccess: () => {} };
          queueMicrotask(() => {
            read.onsuccess();
            if (aborted) transaction.onabort();
            else transaction.oncomplete();
          });
          return read;
        },
      }) };
      return transaction;
    } } };
    queueMicrotask(() => request.onsuccess());
    return request;
  } });
  return {
    put, hold: (blocked: boolean) => { refuse = blocked; },
    raw: (key = 'active') => JSON.stringify(states.get(key)),
  };
}

const turn = (world: NbaSharedSeason, role: NbaSharedTurnCommand['role'], action: NbaSharedTurnCommand['action']) =>
  advanceNbaSharedSeasonWithEvents(world, { worldId: world.id, season: world.league.season, round: world.league.round, role, action });

const clubBox = (game: NbaSharedGame) => [game.box.home, game.box.away].find(side => side.team === 'BOS')!;
const mount = (role: 'career' | 'front-office') => render(<HelmetProvider>
  <MemoryRouter initialEntries={[(role === 'career' ? '/nba-my-career' : '/nba-front-office') + '?season=shared']}>
    <NbaSharedSeasonEntry role={role}>{null}</NbaSharedSeasonEntry>
  </MemoryRouter>
</HelmetProvider>);

function boxReport(view: ReturnType<typeof mount>, game: string, name: string, minutes: number) {
  fireEvent.change(view.getByRole('combobox', { name: 'Completed games' }), { target: { value: game } });
  const summary = view.getByText('Full box score', { exact: true });
  if (!summary.closest('details')?.open) fireEvent.click(summary);
  const table = view.getByRole('table', { name: 'Boston Celtics' });
  const row = within(table).getByRole('row', { name: new RegExp('^' + name + ' ') });
  expect(within(row).getAllByRole('cell')[0].textContent).toBe(String(minutes));
  return view.queryByRole('list', { name: 'Starter cover' });
}

it('commits actual starter cover once, refuses altered receipts and preserves both slots', async () => {
  const opening = createNbaSharedSeason(options);
  const sibling = createNbaSharedSeason({ ...options, slot: 2 });
  const store = savedWorld(opening, sibling);
  const before = store.raw(), neighbor = store.raw('slot-2');
  const planned = turn(opening, 'career', 'play-round');
  expect(planned.games.map(game => [game.id, game.box.home.pts, game.box.away.pts])).toEqual([['r1-10', 126, 104], ['r1-20', 95, 112]]);
  expect(planned.games.map(game => game.starterCover)).toEqual([starterCover, starterCover]);
  for (const mutation of ['omitted', 'bench', 'other starter'] as const) {
    const wrong = clone(planned);
    if (mutation === 'omitted') delete wrong.games[0].starterCover;
    else if (mutation === 'bench') wrong.games[0].starterCover![0].slot = 5;
    else wrong.games[0].starterCover![0].replacementId = 'BOS-1';
    expect(wrong.games[0].starterCover).not.toEqual(planned.games[0].starterCover);
    await expect(commitNbaSharedSeason(opening, () => wrong)).rejects.toThrow('Starter cover must match the settled games.');
    expect(store.put).not.toHaveBeenCalled();
    expect(store.raw()).toBe(before);
  }

  const next = () => planned;
  store.hold(true);
  await expect(commitNbaSharedSeason(opening, next)).rejects.toThrow('Fixture save refusal');
  expect(store.raw()).toBe(before);
  const refused = JSON.stringify(store.put.mock.calls[0][0]);
  store.hold(false);
  const accepted = (await commitNbaSharedSeason(opening, next))!;
  expect(store.raw()).toBe(refused);
  expect(store.put.mock.calls.map(([, id]) => id)).toEqual(['active', 'active']);

  const attempted = turn(accepted, 'front-office', 'play-round');
  const changed = clone(attempted);
  delete changed.games[0].starterCover;
  await expect(commitNbaSharedSeason(accepted, () => changed)).rejects.toThrow('Starter cover must match the settled games.');
  expect(store.raw()).toBe(refused);
  const second = (await commitNbaSharedSeason(accepted, () => attempted))!;
  expect(second.games.slice(0, 2)).toEqual(accepted.games);
  expect(second.games.slice(2).map(game => game.starterCover)).toEqual([starterCover, starterCover]);
  expect(store.raw('slot-2')).toBe(neighbor);
  expect(await loadNbaSharedSeason(2)).toEqual(sibling);
});

it('reopens both same-round covers and the actual regular and playoff returns in both roles', async () => {
  const opening = createNbaSharedSeason(options);
  const active = turn(opening, 'career', 'play-round');
  expect(active.injuryEvents?.[0].payload.initialRecoveryRounds).toBe(2);
  const second = turn(active, 'front-office', 'play-round');
  const restored = turn(second, 'career', 'play-round');
  expect(restored.league.teams.BOS.rotation).toEqual(opening.league.teams.BOS.rotation);
  expect(restored.rotationEvents).toBeUndefined();
  const regular = turn(restored, 'front-office', 'sim-regular-season');
  const ended = turn(regular, 'career', 'play-postseason');
  const store = savedWorld(regular);
  const corrupt = clone(ended);
  delete corrupt.games.find(game => game.id === 'p18')!.starterCover;
  await expect(commitNbaSharedSeason(regular, () => corrupt)).rejects.toThrow('Starter cover must match the settled games.');
  expect(store.put).not.toHaveBeenCalled();
  const finished = (await commitNbaSharedSeason(regular, () => ended))!;
  const archived = (await commitNbaSharedSeason(finished, world => startNextNbaSharedSeason(world!)))!;
  expect(archived.seasonArchive?.[0].results).toHaveLength(1319);
  expect(archived.seasonArchive?.[0].games).toEqual(finished.games);
  for (const id of ['p16', 'p17', 'p18', 'p19']) {
    const game = ended.games.find(row => row.id === id)!;
    expect(game.starterCover).toEqual(playoffCover);
    expect(clubBox(game).men[3]).toMatchObject({ id: 'BOS-8', starter: true });
    expect(game.minutes['BOS-8']).toBe(32);
  }
  expect(ended.games.find(game => game.id === 'p20')?.starterCover).toBeUndefined();
  expect(clubBox(ended.games.find(game => game.id === 'p20')!).men[3]).toMatchObject({ id: 'BOS-4', starter: true });

  for (const role of ['career', 'front-office'] as const) for (const [world, previous] of [[active, false], [archived, true]] as const) {
    const held = savedWorld(world);
    const bytes = held.raw();
    const view = mount(role);
    fireEvent.click(await view.findByRole('button', { name: previous ? 'Season archive' : 'Schedule and results' }));
    for (const id of ['r1-10', 'r1-20']) expect(boxReport(view, id, 'Jalen Castleton', 30)).toHaveTextContent(regularLine);
    expect(view.queryByRole('region', { name: 'Availability delay' })).toBeNull();
    if (previous) {
      expect(boxReport(view, 'r3-2', 'Riley Mercer', 30)).toBeNull();
      expect(boxReport(view, 'p18', 'Jalen Castleton', 32)).toHaveTextContent(playoffLine);
      expect(boxReport(view, 'p20', 'Quentin Oakhurst', 32)).toBeNull();
    }
    expect(held.put).not.toHaveBeenCalled();
    expect(held.raw()).toBe(bytes);
    view.unmount();
  }
}, 45000);

it('shows exact earlier and damaged season boxes without claiming a cover', async () => {
  const opening = createNbaSharedSeason(options);
  const active = turn(opening, 'career', 'play-round');
  const completed = turn(turn(active, 'front-office', 'sim-regular-season'), 'career', 'play-postseason');
  const archived = startNextNbaSharedSeason(completed);
  const earlier = clone(active);
  delete earlier.games[0].starterCover;
  const damaged = clone(archived);
  const row = damaged.seasonArchive![0].games[0].starterCover![0];
  row.preferred = { id: 'ATL-1', name: 'Wrong club' };
  expect(damaged.seasonArchive![0].games[0].starterCover).not.toEqual(archived.seasonArchive![0].games[0].starterCover);
  for (const [world, previous] of [[earlier, false], [damaged, true]] as const) {
    const held = savedWorld(world);
    const bytes = held.raw();
    const view = mount(previous ? 'front-office' : 'career');
    fireEvent.click(await view.findByRole('button', { name: previous ? 'Season archive' : 'Schedule and results' }));
    expect(boxReport(view, 'r1-10', 'Jalen Castleton', 30)).toBeNull();
    expect(view.getByText('BOS 104, ATL 126', { selector: 'p' })).toBeVisible();
    expect(boxReport(view, 'r1-20', 'Jalen Castleton', 30)).toHaveTextContent(regularLine);
    expect(held.put).not.toHaveBeenCalled();
    expect(held.raw()).toBe(bytes);
    view.unmount();
  }
}, 30000);

it('verifies an earlier cover across two accepted trades of the original starter', async () => {
  const start = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, team: 'PHI', seed: 7070 }), 8);
  const selected = (world: NbaSharedSeason) => world.games.find(game => game.id === 'r5-7')!;
  const initialCover = readNbaSharedStarterCover(selected(start), start);
  expect(initialCover?.[0]).toMatchObject({ preferred: 'Jaylen Kingman' });
  const store = savedWorld(start);
  const away = (await commitNbaSharedSeason(start, world => tradeNbaSharedPlayers(world!, 'ATL', 'PHI-3', 'ATL-5')))!;
  expect(away.trades?.[0]).toMatchObject({ round: 9, outgoing: { id: 'PHI-3' } });
  expect(away.league.teams.ATL.players.some(player => player.id === 'PHI-3')).toBe(true);
  expect(readNbaSharedStarterCover(selected(away), away)).toEqual(initialCover);
  const played = (await commitNbaSharedSeason(away, world => advanceNbaSharedSeason(world!)))!;
  const returned = (await commitNbaSharedSeason(played, world => tradeNbaSharedPlayers(world!, 'ATL', 'PHI-4', 'PHI-3')))!;
  expect(returned.trades?.[1]).toMatchObject({ round: 10, incoming: { id: 'PHI-3' } });
  const bytes = store.raw();
  const reopened = (await loadNbaSharedSeason())!;
  expect(reopened).toEqual(returned);
  expect(readNbaSharedStarterCover(selected(reopened), reopened)).toEqual(initialCover);
  expect(selected(reopened)).toEqual(selected(start));
  expect(store.raw()).toBe(bytes);
  expect(store.put).toHaveBeenCalledTimes(3);
});
