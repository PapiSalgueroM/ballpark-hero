import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, startNextNbaSharedSeason, type NbaSharedGame, type NbaSharedSeason } from './nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason } from './nbaSharedSeasonSave';

const unreadable = 'This shared season could not be read. Its saved data is still on this device.';

function holdSave(saved: NbaSharedSeason) {
  let record = structuredClone(saved);
  const put = vi.fn((value: NbaSharedSeason) => { record = structuredClone(value); });
  vi.stubGlobal('indexedDB', {
    open: () => {
      const open = {
        onsuccess: () => {},
        result: {
          close: () => {},
          transaction: () => {
            let aborted = false;
            const transaction = {
              oncomplete: () => {},
              onabort: () => {},
              abort: () => { aborted = true; },
              objectStore: () => ({
                put,
                get: () => {
                  const request = { result: structuredClone(record), onsuccess: () => {} };
                  queueMicrotask(() => {
                    request.onsuccess();
                    if (aborted) transaction.onabort();
                    else transaction.oncomplete();
                  });
                  return request;
                },
              }),
            };
            return transaction;
          },
        },
      };
      queueMicrotask(() => open.onsuccess());
      return open;
    },
  });
  return { put, bytes: () => JSON.stringify(record) };
}

const corruptions: [string, (game: NbaSharedGame) => void][] = [
  ['null participant', game => { Reflect.set(game.box.home.men, 0, null); }],
  ['empty participant name', game => { game.box.home.men[0].name = ' '; }],
  ['duplicate opposing player ID', game => { game.box.home.men[0].id = game.box.away.men[0].id; }],
  ['non-numeric stat', game => { Reflect.set(game.box.home.men[0], 'pts', '12'); }],
  ['negative stat', game => { game.box.home.men[0].stl = -1; }],
  ['non-boolean recorded starter', game => { Reflect.set(game.box.home.men[0], 'starter', 'yes'); }],
  ['non-numeric minutes', game => { Reflect.set(game.minutes, game.box.home.men[0].id, '36'); }],
  ['out-of-range minutes', game => { game.minutes[game.box.home.men[0].id] = 49; }],
];

let active: NbaSharedSeason;
let archived: NbaSharedSeason;
beforeAll(() => {
  const opening = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });
  active = advanceNbaSharedSeason(opening);
  const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(active, NBA_SHARED_ROUNDS));
  archived = startNextNbaSharedSeason(complete);
});

afterEach(() => vi.unstubAllGlobals());

describe.each(['active', 'archive'])('%s saved featured boxes', kind => {
  const edition = (world: NbaSharedSeason) => kind === 'active' ? world : world.seasonArchive![0];
  const original = () => kind === 'active' ? active : archived;

  it('reads the exact old bytes with an omitted starter and participant-minute entry', async () => {
    const world = structuredClone(original());
    const game = edition(world).games[0];
    const player = [...game.box.home.men, ...game.box.away.men].find(row => row.id === world.athleteId)!;
    expect(typeof player.starter).toBe('boolean');
    expect(game.minutes[player.id]).toBeGreaterThan(0);
    Reflect.deleteProperty(player, 'starter');
    delete game.minutes[player.id];
    const store = holdSave(world);
    const bytes = store.bytes();
    expect(bytes).not.toBe(JSON.stringify(original()));
    expect(JSON.stringify(await loadNbaSharedSeason())).toBe(bytes);
    expect(store.bytes()).toBe(bytes);
    expect(store.put).not.toHaveBeenCalled();
  });

  it.each(corruptions)('refuses %s before a read or write can use it', async (_label, corrupt) => {
    const world = structuredClone(original());
    corrupt(edition(world).games[0]);
    const old = holdSave(world);
    const damaged = old.bytes();
    expect(damaged).not.toBe(JSON.stringify(original()));
    await expect(loadNbaSharedSeason().then(() => 'accepted', error => error.message)).resolves.toBe(unreadable);
    expect(old.bytes()).toBe(damaged);
    expect(old.put).not.toHaveBeenCalled();

    const healthy = holdSave(original());
    const good = healthy.bytes();
    await expect(commitNbaSharedSeason(original(), () => world).then(() => 'accepted', error => error.message)).resolves.toBe(unreadable);
    expect(healthy.bytes()).toBe(good);
    expect(healthy.put).not.toHaveBeenCalled();
  });
});
