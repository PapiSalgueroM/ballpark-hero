import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, type NbaSharedResult } from './nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason } from './nbaSharedSeasonSave';

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 } as const;
const unreadable = 'This shared season could not be read. Its saved data is still on this device.';

function storedWorld(initial: unknown) {
  let world = structuredClone(initial);
  const put = vi.fn();
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request = {
        onsuccess: () => {},
        result: {
          close: () => {},
          transaction: () => {
            let aborted = false;
            let updated: unknown = undefined;
            const transaction = {
              oncomplete: () => {},
              onabort: () => {},
              abort: () => { aborted = true; },
              objectStore: () => ({
                get: () => {
                  const read = { result: structuredClone(world), onsuccess: () => {} };
                  queueMicrotask(() => {
                    read.onsuccess();
                    if (aborted) transaction.onabort();
                    else {
                      if (updated !== undefined) world = updated;
                      transaction.oncomplete();
                    }
                  });
                  return read;
                },
                put: (next: unknown, key: string) => {
                  put(next, key);
                  updated = structuredClone(next);
                },
              }),
            };
            return transaction;
          },
        },
      };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  });
  return { bytes: () => JSON.stringify(world), put };
}

afterEach(() => vi.unstubAllGlobals());

function updateFirst(rows: NbaSharedResult[], changes: Record<string, unknown>) {
  return [{ ...rows[0], ...changes }, ...rows.slice(1)];
}

describe('NBA Shared Season saved results', () => {
  it.each([
    ['a repeated result ID', (rows: NbaSharedResult[]) => [...rows, rows[0]]],
    ['a second ID for the same fixture', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], id: 'r1-99' }]],
    ['a score string', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: '100' })],
    ['a tied score', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: 100, awayPoints: 100 })],
    ['an unknown club', (rows: NbaSharedResult[]) => updateFirst(rows, { home: 'FAKE' })],
    ['an unplayed regular round', (rows: NbaSharedResult[]) => updateFirst(rows, { round: 2, id: 'r2-1' })],
    ['a playoff result before the playoffs', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], stage: 'postseason', id: 'p1', round: 42 }]],
    ['a missing fixture from a completed round', (rows: NbaSharedResult[]) => rows.slice(1)],
  ] as const)('does not load or write over a season with %s', async (_, damaged) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld({ ...world, results: damaged(world.results) });
    const original = storage.bytes();
    const change = vi.fn(advanceNbaSharedSeason);

    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    await expect(commitNbaSharedSeason(world, change)).rejects.toThrow(unreadable);
    expect(change).not.toHaveBeenCalled();
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it.each([
    ['a table total', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, league: {
        ...world.league, teams: { ...world.league.teams, BOS: { ...world.league.teams.BOS, wins: world.league.teams.BOS.wins + 1 } },
      },
    })],
    ['a premature postseason', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, phase: 'postseason' })],
    ['a different featured-box score', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, games: world.games.map((game, index) => index > 0 ? game : ({
        ...game, box: { ...game.box, home: { ...game.box.home, pts: game.box.home.pts + 1 } },
      })),
    })],
    ['a missing featured box', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, games: world.games.slice(1) })],
  ] as const)('preserves the saved bytes when %s contradicts the results', async (_, makeInvalid) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(makeInvalid(world));
    const original = storage.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it('rejects a bad result before committing the new revision', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(world);
    const original = storage.bytes();

    await expect(commitNbaSharedSeason(world, current => current && ({
      ...current,
      results: [{ ...current.results[0], awayPoints: -1 }, ...current.results.slice(1)],
    }))).rejects.toThrow(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
    await expect(loadNbaSharedSeason()).resolves.toEqual(world);
  });

  it('keeps the same eligibility delay on a settled fixture and its featured report', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const first = world.games[0];
    const delay = { recoveryRounds: 1, required: 8, clubs: [{ team: first.box.home.team, available: 7 }] } as const;
    const delayedWorld = {
      ...world,
      results: world.results.map(result => result.id === first.id ? { ...result, availabilityDelay: delay } : result),
      games: [{ ...first, availabilityDelay: delay }, ...world.games.slice(1)],
    };
    const intact = storedWorld(delayedWorld);
    await expect(loadNbaSharedSeason()).resolves.toEqual(delayedWorld);
    expect(intact.put).not.toHaveBeenCalled();

    const damaged = storedWorld({
      ...delayedWorld,
      games: [{ ...first, availabilityDelay: { ...delay, recoveryRounds: 2 } }, ...world.games.slice(1)],
    });
    const original = damaged.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(damaged.put).not.toHaveBeenCalled();
    expect(damaged.bytes()).toBe(original);
  });

  it('loads opening, regular-season and playoff version 1 saves without rewriting them', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    await expect(loadNbaSharedSeason()).resolves.toEqual(opening);
    expect(storage.put).not.toHaveBeenCalled();

    const regular = await commitNbaSharedSeason(opening, world => world && advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
    const regularBytes = storage.bytes();
    expect(regular).toMatchObject({ phase: 'postseason', revision: 1 });
    expect(regular?.results).toHaveLength(1230);
    await expect(loadNbaSharedSeason()).resolves.toEqual(regular);
    expect(storage.bytes()).toBe(regularBytes);

    const complete = await commitNbaSharedSeason(regular, world => world && advanceNbaSharedSeason(world));
    const completeBytes = storage.bytes();
    expect(complete).toMatchObject({ phase: 'complete', revision: 2 });
    expect(complete?.results.some(row => row.stage === 'postseason')).toBe(true);
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(completeBytes);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });
});
