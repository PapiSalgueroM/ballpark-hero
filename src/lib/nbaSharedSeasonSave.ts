import { isNbaSharedSlate, NBA_SHARED_ROUNDS, type NbaSharedSeason } from './nbaSharedSeason';

const DATABASE = 'dukb-nba-shared-season';
const STORE = 'worlds';
const SLOT = 'active';

type Revision = Pick<NbaSharedSeason, 'id' | 'revision'>;
export type NbaSharedSeasonChange = (world: NbaSharedSeason | null) => NbaSharedSeason | null;

export class NbaSharedSeasonConflict extends Error {
  constructor() {
    super('The shared season changed in another tab. Review the latest season and try again.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readWorld(value: unknown): NbaSharedSeason | null {
  if (value === undefined) return null;
  if (!isRecord(value) || value.version !== 1 || typeof value.id !== 'string' || !value.id
    || typeof value.revision !== 'number' || !Number.isSafeInteger(value.revision) || value.revision < 0
    || typeof value.seed !== 'number' || !Number.isInteger(value.seed)
    || typeof value.team !== 'string' || typeof value.athleteId !== 'string'
    || !isRecord(value.league) || !isRecord(value.league.teams)
    || !Number.isInteger(value.league.round) || !Number.isInteger(value.league.season)
    || !Array.isArray(value.league.schedule) || value.league.schedule.length !== NBA_SHARED_ROUNDS
    || !value.league.schedule.every(isNbaSharedSlate) || !Array.isArray(value.league.freeAgents)
    || !Array.isArray(value.games) || !Array.isArray(value.results) || !Array.isArray(value.postseason)
    || !['regular', 'postseason', 'complete'].includes(String(value.phase))) {
    throw new Error('This shared season could not be read. Its saved data is still on this device.');
  }
  const club = value.league.teams[value.team];
  if (!isRecord(club) || !Array.isArray(club.players)
    || !club.players.some((player: unknown) => isRecord(player) && player.id === value.athleteId)
    || !value.games.every((game: unknown) => isRecord(game) && typeof game.id === 'string'
      && isRecord(game.minutes) && isRecord(game.box) && isRecord(game.box.home) && isRecord(game.box.away)
      && Array.isArray(game.box.home.men) && Array.isArray(game.box.away.men))) {
    throw new Error('This shared season could not be read. Its saved data is still on this device.');
  }
  return value as unknown as NbaSharedSeason;
}

function openSeasonDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessSeason(
  mode: IDBTransactionMode,
  apply: (current: NbaSharedSeason | null, store: IDBObjectStore) => NbaSharedSeason | null,
): Promise<NbaSharedSeason | null> {
  const database = await openSeasonDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const store = transaction.objectStore(STORE);
      const request = store.get(SLOT);
      let next: NbaSharedSeason | null = null;
      let failure: unknown;
      request.onsuccess = () => {
        try {
          next = apply(readWorld(request.result), store);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(failure ?? transaction.error);
    });
  } finally {
    database.close();
  }
}

export function loadNbaSharedSeason(): Promise<NbaSharedSeason | null> {
  return accessSeason('readonly', current => current);
}

export function commitNbaSharedSeason(expected: Revision | null, change: NbaSharedSeasonChange): Promise<NbaSharedSeason | null> {
  return accessSeason('readwrite', (current, store) => {
    if (current?.id !== expected?.id || current?.revision !== expected?.revision) {
      throw new NbaSharedSeasonConflict();
    }
    const updated = change(current);
    if (!updated || updated === current) return current;
    if (current && updated.id !== current.id) throw new Error('Shared season identity changed.');
    const next = { ...updated, revision: (current?.revision ?? -1) + 1 };
    readWorld(next);
    store.put(next, SLOT);
    return next;
  });
}
