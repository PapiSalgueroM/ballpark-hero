import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { CareerState, CMPlayer } from '@/lib/clubManager';
import { CM_AGE_CURVE } from '@/lib/cmAgeRead';

export type WorldRosterPlayer = CMPlayer & { worldRosterKey?: string };
export interface WorldRosterOrigin {
  club: string;
  name: string;
  position: CMPlayer['position'];
  /** A simulation age anchor, not a real date of birth. */
  birthYear: number;
  since: number | null;
}
export interface WorldRosterRecord {
  key: string;
  origin: WorldRosterOrigin;
  owner: string | null;
  status: 'owned' | 'released' | 'retired';
  /** A purchase without negotiated terms at this owner. Older
   * records can have neither this field nor a dated contract. */
  acquiredSeason?: number;
  /** The world year of this complete player payload. */
  year: number;
  player: WorldRosterPlayer;
}
export interface WorldRosterState {
  version: 1;
  eraId: string;
  records: WorldRosterRecord[];
  /** Complete records, encoded without dropping player fields. */
  packedRecords?: string;
  packedFormat?: 'rows-v1';
  /** Round 1600 fix: the age curve of today's world the career that owns this ledger was started on (2, the age
   *  read on 1 August ages). Absent on every ledger written before Round 1600 and on one the engine starts later
   *  (adoption, a rewrite of an unreadable one): see nearAges. */
  curve?: number;
}
export type WorldRosterCareer = CareerState & { squad: WorldRosterPlayer[]; worldRoster?: WorldRosterState };
export type WorldRosterContext = Pick<WorldRosterCareer, 'eraId' | 'startYear' | 'season' | 'worldRoster'>;
type WorldRosterWriteContext = WorldRosterContext & Pick<WorldRosterCareer, 'clubName' | 'squad' | 'sandbox'>;
export interface WorldRosterTransfer {
  player: WorldRosterPlayer;
  from: string | null;
  to: string | null;
  kind: 'permanent' | 'loan' | 'loan-return' | 'release' | 'retire' | 'snapshot' | 'sandbox';
  key?: string;
  since?: number;
  marketPurchase?: boolean;
  /** Original position certified by the actual projected source, before retraining. */
  originPosition?: CMPlayer['position'];
}

const packedRecordCache = new WeakMap<object, { packed: string; format: 'rows-v1' | undefined; records: unknown[] }>();

const positions = new Set(['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST']);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
/* Release AZ fix (reviewer 1, minor 1): structuredClone needs Safari 15.4, Chrome 98 and Firefox 94, and vite builds
   for older browsers than that with no polyfill, so on those the first deal of a seeded career threw. Everything
   the ledger copies is plain save data (objects, arrays, strings, numbers, booleans, null), so this copy is equal to
   structuredClone there, a key whose value is undefined included: a JSON round trip drops those keys, and
   simManagerWorldContinuity holds a bought man to every field he had (onLoan: undefined among them). The engine and
   the calendar use this one. */
export function plainCopy<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => plainCopy(item)) as unknown as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      /* An own key named __proto__ (JSON.parse makes one, and PR224's round trip case holds it) must stay an own
         key: a plain assignment would set the copy's prototype instead. */
      if (key === '__proto__') Object.defineProperty(out, key, { value: plainCopy(item), writable: true, enumerable: true, configurable: true });
      else out[key] = plainCopy(item);
    }
    return out as T;
  }
  return value;
}
function yearOf(career: WorldRosterContext): number | null {
  const start = career.startYear === undefined ? 2026 : career.startYear;
  if (!count(start) || !count(career.season) || career.season < 1) return null;
  const year = start + career.season - 1;
  return count(year) ? year : null;
}
function validPlayer(value: unknown): value is WorldRosterPlayer {
  if (!object(value)) return false;
  return text(value.id) && text(value.name) && typeof value.position === 'string' && positions.has(value.position)
    && count(value.age) && typeof value.rating === 'number' && Number.isFinite(value.rating)
    && typeof value.fitness === 'number' && Number.isFinite(value.fitness)
    && typeof value.morale === 'number' && Number.isFinite(value.morale)
    && (value.value === undefined || typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0)
    && (value.potential === undefined || count(value.potential) && value.potential <= 99)
    && (value.worldRosterSince === undefined || count(value.worldRosterSince))
    && count(value.injuryWeeks) && count(value.suspendedMatches) && typeof value.isYouth === 'boolean'
    && count(value.seasonGoals) && count(value.seasonAssists)
    && (value.onLoan === undefined || typeof value.onLoan === 'boolean')
    && (value.worldRosterKey === undefined || text(value.worldRosterKey))
    && (value.worldRatingForecast === undefined || validRatingForecast(value.worldRatingForecast))
    && (value.worldRatingStart === undefined || Array.isArray(value.worldRatingStart) && value.worldRatingStart.length === 2
      && count(value.worldRatingStart[0]) && typeof value.worldRatingStart[1] === 'number'
      && value.worldRatingStart[1] >= 0 && value.worldRatingStart[1] <= 1);
}

function validRatingForecast(value: unknown): boolean {
  if (!object(value) || !count(value.year) || !object(value.ratings)) return false;
  const { from, to, value: price, phase } = value.ratings;
  return count(from) && from >= 40 && from <= 99 && count(to) && to >= 40 && to <= 99
    && typeof price === 'number' && Number.isFinite(price) && price >= 0
    && typeof phase === 'number' && phase >= 0 && phase < 1;
}
function keyOf(eraId: string, origin: WorldRosterOrigin): string {
  return JSON.stringify([eraId, origin.club, origin.name, origin.position, origin.birthYear, origin.since]);
}
function samePlayer(player: CMPlayer, origin: WorldRosterOrigin, year: number, near = false): boolean {
  return player.name === origin.name && bornNear(year - player.age, origin.birthYear, near);
}
/* Round 1600 fix (both reviews, MAJOR 1): the ledger names a man by the birth year his age gave, and Round 1600
   moved most ages of today's main squads file a year on (1 January to 1 August, scripts/data/cmAgesBasis2026.json).
   A record written before that holds the old birth year, so the club he left projected him again under the new
   one and he stood at two clubs. The rule for those ledgers: a ledger of today's world without the stamp a career
   started on the age world gets (curve, written by startCareer) reads a man of the PROJECTED world a year either
   side of the birth year it recorded, wherever it matches a projected row against a record (worldRosterClub here;
   pruneWorldRoster, recordActualRosterTransfer, adoptLivingWorld and the released free agent in clubManager.ts).
   Nothing in the save is rewritten, so the save stays byte for byte what it was. A stamped ledger and every past
   season's ledger (their files' ages never moved) keep the exact year. The worst a near match costs is a namesake
   of the same club and position born a year apart going unlisted there (scripts/simCmOldLedger.mjs section 1
   holds that today's files list no such pair). That harness loads saves the engine before Round 1600 writes and
   holds the rule on them (CM_OLD_LEDGER_CONTROL=exact takes it out). */
export function nearAges(held: Pick<WorldRosterState, 'eraId' | 'curve'>): boolean {
  return held.eraId === 'now' && held.curve !== CM_AGE_CURVE;
}
export function bornNear(birthYear: number, recorded: number, near: boolean): boolean {
  return near ? Math.abs(birthYear - recorded) <= 1 : birthYear === recorded;
}
function samePayload(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function encodeRows(records: WorldRosterRecord[]): string {
  const saved: unknown = JSON.parse(JSON.stringify(records));
  const schemas: string[][] = [];
  const indices = new Map<string, number>();
  const encode = (value: unknown): unknown => {
    if (Array.isArray(value)) return [-1, ...value.map(encode)];
    if (!object(value)) return value;
    const keys = Object.keys(value), signature = JSON.stringify(keys);
    if (!indices.has(signature)) { indices.set(signature, schemas.length); schemas.push(keys); }
    return [indices.get(signature), ...keys.map(key => encode(value[key]))];
  };
  return JSON.stringify([schemas, encode(saved)]);
}
function decodeRows(saved: unknown): unknown[] | null {
  if (!Array.isArray(saved) || saved.length !== 2 || !Array.isArray(saved[0])) return null;
  const schemas: string[][] = [], signatures = new Set<string>();
  for (const keys of saved[0]) {
    if (!Array.isArray(keys) || keys.some(key => typeof key !== 'string') || new Set(keys).size !== keys.length) return null;
    const signature = JSON.stringify(keys);
    if (signatures.has(signature)) return null;
    signatures.add(signature); schemas.push(keys);
  }
  const decode = (value: unknown): unknown => {
    if (!Array.isArray(value)) {
      if (value !== null && typeof value !== 'string' && typeof value !== 'boolean' && (typeof value !== 'number' || !Number.isFinite(value))) throw new Error('Invalid packed scalar');
      return value;
    }
    if (value[0] === -1) return value.slice(1).map(decode);
    const index: unknown = value[0];
    if (!count(index) || index >= schemas.length || value.length !== schemas[index].length + 1) throw new Error('Invalid packed row');
    return Object.fromEntries(schemas[index].map((key, i) => [key, decode(value[i + 1])]));
  };
  const records = decode(saved[1]);
  return Array.isArray(records) && records.length ? records : null;
}

/** Missing or malformed optional data stays inactive and is never repaired by a read. */
export function readWorldRoster<T extends WorldRosterContext>(career: T): WorldRosterState | null {
  const year = yearOf(career);
  const raw: unknown = career.worldRoster;
  if (year === null || !object(raw) || raw.version !== 1 || raw.eraId !== (career.eraId ?? 'now') || !Array.isArray(raw.records)) return null;
  if (raw.packedFormat !== undefined && (raw.packedFormat !== 'rows-v1' || raw.packedRecords === undefined)) return null;
  let records: unknown[] = raw.records;
  const packed = raw.packedRecords !== undefined;
  if (packed) {
    if (typeof raw.packedRecords !== 'string' || !raw.packedRecords || raw.records.length !== 0) return null;
    try {
      let cached = packedRecordCache.get(raw);
      if (!cached || cached.packed !== raw.packedRecords || cached.format !== raw.packedFormat) {
        const decoded = decompressFromUTF16(raw.packedRecords);
        if (!decoded) return null;
        const saved: unknown = JSON.parse(decoded);
        const values: unknown = raw.packedFormat === 'rows-v1' ? decodeRows(saved) : saved;
        if (!Array.isArray(values) || !values.length) return null;
        cached = { packed: raw.packedRecords, format: raw.packedFormat === 'rows-v1' ? 'rows-v1' : undefined, records: values };
        packedRecordCache.set(raw, cached);
      }
      records = plainCopy(cached.records);
    } catch { return null; }
  }
  const keys = new Set<string>();
  for (const value of records) {
    if (!object(value) || !object(value.origin) || !validPlayer(value.player)) return null;
    const origin = value.origin;
    if (!text(origin.club) || !text(origin.name) || typeof origin.position !== 'string' || !positions.has(origin.position)
      || !count(origin.birthYear) || !(origin.since === null || count(origin.since) && origin.since <= year - (career.startYear ?? 2026))
      || !count(value.year) || value.year > year || !samePlayer(value.player, origin as unknown as WorldRosterOrigin, value.year)) return null;
    if (!text(value.key) || value.key !== keyOf(raw.eraId as string, origin as unknown as WorldRosterOrigin) || keys.has(value.key)
      || value.player.worldRosterKey !== value.key || value.player.onLoan === true) return null;
    if (value.status === 'owned' ? !text(value.owner) : (value.status !== 'released' && value.status !== 'retired') || value.owner !== null) return null;
    keys.add(value.key);
  }
  if (!packed) return raw as unknown as WorldRosterState;
  if (records.every(record => object(record) && record.status === 'owned')) return null;
  const normalized: Record<string, unknown> = { ...raw, records };
  delete normalized.packedRecords;
  delete normalized.packedFormat;
  return normalized as unknown as WorldRosterState;
}

/* Release AZ fix (reviewer 1, MAJOR 1): every save change on a seeded career rebuilt the market, which read
   this ledger about three times for each club of the world, and every read of a packed ledger cloned and
   re-checked every record. Deep in a career a formation tap froze a phone for over a second. readWorldRoster
   above keeps its contract (a fresh, isolated copy on every call, which PR224's own cases hold). The engine's
   read only paths share ONE verified read per ledger object and world year instead, through worldRosterView,
   which nothing may mutate. scripts/simCmLedgerBound.mjs times it against the same save with no ledger. */
interface ViewHit {
  year: number | null; start: unknown; eraId: unknown; version: unknown; rawEra: unknown; records: unknown;
  packed: unknown; format: unknown; view: WorldRosterState | null;
}
const viewCache = new WeakMap<object, ViewHit>();

/** The verified ledger for read only engine paths, shared between calls: never mutate what it returns. */
export function worldRosterView(career: WorldRosterContext): WorldRosterState | null {
  const raw: unknown = career.worldRoster;
  if (!object(raw)) return null;
  const year = yearOf(career);
  const hit = viewCache.get(raw);
  if (hit && hit.year === year && hit.start === career.startYear && hit.eraId === career.eraId && hit.version === raw.version
    && hit.rawEra === raw.eraId && hit.records === raw.records && hit.packed === raw.packedRecords && hit.format === raw.packedFormat) return hit.view;
  const view = readWorldRoster(career);
  viewCache.set(raw, { year, start: career.startYear, eraId: career.eraId, version: raw.version, rawEra: raw.eraId,
    records: raw.records, packed: raw.packedRecords, format: raw.packedFormat, view });
  return view;
}

/** Which clubs a verified ledger can change at all: its origin clubs, its owners and every key it holds. */
type TouchIndex = { clubs: Map<string, WorldRosterRecord[]>; keys: Set<string> };
const touchCache = new WeakMap<WorldRosterRecord[], TouchIndex>();
function touchOf(held: WorldRosterState): TouchIndex {
  let touch = touchCache.get(held.records);
  if (!touch) {
    const clubs = new Map<string, WorldRosterRecord[]>();
    touch = { clubs, keys: new Set() };
    const add = (club: string, record: WorldRosterRecord) => {
      const rows = clubs.get(club) ?? [];
      rows.push(record);
      clubs.set(club, rows);
    };
    for (const record of held.records) {
      add(record.origin.club, record);
      touch.keys.add(record.key);
      if (record.owner !== null && record.owner !== record.origin.club) add(record.owner, record);
    }
    touchCache.set(held.records, touch);
  }
  return touch;
}

/** Keep owned-only saves literal; compress complete records once an inactive identity exists. */
export function compactWorldRoster(state: WorldRosterState): WorldRosterState {
  if (!state.records.some(record => record.status !== 'owned')) return state;
  const packedRecords = compressToUTF16(encodeRows(state.records));
  return { ...state, records: [], packedRecords, packedFormat: 'rows-v1' };
}

/** Fresh transactions supply their actual source club; later moves carry this key unchanged. */
export function worldRosterKey(career: WorldRosterContext, originClub: string, player: CMPlayer, since?: number): string | null {
  const year = yearOf(career);
  if (year === null || !text(originClub) || !validPlayer(player) || year < player.age || (since !== undefined && (!count(since) || since > year - (career.startYear ?? 2026)))) return null;
  const carried = (player as WorldRosterPlayer).worldRosterKey;
  if (carried) {
    const record = worldRosterView(career)?.records.find(item => item.key === carried);
    if (record) return samePlayer(player, record.origin, year) ? record.key : null;
    const fresh = keyOf(career.eraId ?? 'now', { club: originClub, name: player.name, position: player.position,
      birthYear: year - player.age, since: since ?? null });
    return carried === fresh ? fresh : null;
  }
  const eraId = career.eraId ?? 'now';
  if (!text(eraId)) return null;
  return keyOf(eraId, { club: originClub, name: player.name, position: player.position, birthYear: year - player.age, since: since ?? null });
}

/** This records a real completed transaction; it does not charge money or decide a deal. */
/* Round 1344, the lead's ruling 4: `pack` false hands the ledger back unpacked, so a window that records several
   deals between other clubs packs it once at the end (recordAiDeals in clubManager.ts) instead of once a deal. The
   rules are the same either way; only the last step is left to the caller. */
export function recordWorldRosterTransfer<T extends WorldRosterWriteContext>(
  career: T, transfer: WorldRosterTransfer, pack = true,
): T & Pick<WorldRosterCareer, 'worldRoster'> {
  const year = yearOf(career);
  const held = worldRosterView(career);
  /* Release AZ, the lead's ruling Y2 (ruling C3 of Release AW): a ledger the reader cannot verify reads as
     absent, and the next honest write overwrites it with a fresh one. Until this release an unreadable ledger
     was returned unchanged here for every later deal, so the feature stayed off for the rest of that save while
     its string kept its place in the save. src/lib/clubManagerWorldRoster.test.ts holds it (the four unreadable
     ledgers of ruling Y2). */
  if (year === null || !validPlayer(transfer.player) || (transfer.from !== null && !text(transfer.from))
    || (transfer.originPosition !== undefined && !positions.has(transfer.originPosition))
    || transfer.player.onLoan === true || transfer.kind === 'loan' || transfer.kind === 'loan-return') return career;
  const editing = transfer.kind === 'sandbox' && career.sandbox === true;
  const snapshot = transfer.kind === 'snapshot' || editing;
  const owned = transfer.kind === 'permanent' || snapshot;
  if (!owned && transfer.kind !== 'release' && transfer.kind !== 'retire') return career;
  if (snapshot ? !text(transfer.from) || (!editing && transfer.from !== career.clubName) || transfer.to !== transfer.from
    : owned ? !text(transfer.to) || transfer.to === transfer.from : transfer.to !== null) return career;
  const matches = (held?.records ?? []).filter(record => samePlayer(transfer.player, record.origin, year));
  const carried = transfer.key ?? transfer.player.worldRosterKey;
  const previous = carried ? held?.records.find(record => record.key === carried) : matches.length === 1 ? matches[0] : undefined;
  const position = transfer.originPosition ?? transfer.player.position;
  const freshKey = transfer.from === null ? null : keyOf(career.eraId ?? 'now', { club: transfer.from,
    name: transfer.player.name, position, birthYear: year - transfer.player.age,
    since: transfer.since ?? null });
  if ((carried && !previous && carried !== freshKey) || (!carried && matches.length > 1)
    || (previous && !samePlayer(transfer.player, previous.origin, year))) return career;
  const owner = owned ? transfer.to : null;
  const status = owned ? 'owned' : transfer.kind === 'release' ? 'released' : 'retired';
  if (previous && (previous.owner !== transfer.from || previous.status === 'retired'
    || (previous.status === 'released' && transfer.kind !== 'permanent'))) return career;
  if (!previous && transfer.from === null) return career;
  const key = previous?.key ?? worldRosterKey(career, transfer.from!, { ...transfer.player, position }, transfer.since);
  if (!key) return career;
  const origin = previous?.origin ?? { club: transfer.from!, name: transfer.player.name, position,
    birthYear: year - transfer.player.age, since: transfer.since ?? null };
  const record: WorldRosterRecord = { key, origin: plainCopy(origin), owner, status, year,
    player: { ...plainCopy(transfer.player), worldRosterKey: key } };
  if (transfer.marketPurchase && transfer.kind === 'permanent'
    && (owner === career.clubName || transfer.from === career.clubName)) {
    record.acquiredSeason = career.season;
  } else if (snapshot && previous?.owner === owner && previous?.acquiredSeason !== undefined) {
    record.acquiredSeason = previous.acquiredSeason;
  }
  const records = (held?.records ?? []).filter(item => item.key !== key).map(item => plainCopy(item));
  records.push(record);
  const squad = owner === career.clubName
    ? career.squad.map(player => player.id === transfer.player.id && samePlayer(player, origin, year)
      ? { ...plainCopy(player), worldRosterKey: key } : player)
    : career.squad;
  /* Round 1600 fix: the stamp rides with the ledger (nearAges). */
  const ledger: WorldRosterState = { version: 1, eraId: career.eraId ?? 'now', records,
    ...(held?.curve === undefined ? {} : { curve: held.curve }) };
  return { ...career, squad, worldRoster: pack ? compactWorldRoster(ledger) : ledger };
}

/** Update established permanent identities from the actual departing squad, without backfilling unknown origins. */
export function snapshotWorldRosterClub(career: CareerState, club: string, players: readonly WorldRosterPlayer[] = career.squad): WorldRosterCareer {
  const held = worldRosterView(career);
  const year = yearOf(career);
  if (!held || year === null || !text(club)) return career;
  const updates = new Map<string, WorldRosterPlayer>();
  for (const player of players) {
    if (!validPlayer(player) || player.onLoan === true) continue;
    const matches = held.records.filter(record => record.owner === club && record.status === 'owned'
      && samePlayer(player, record.origin, year) && (player.worldRosterKey ? player.worldRosterKey === record.key : player.id === record.player.id));
    if (!matches.length) continue;
    if (matches.length !== 1 || updates.has(matches[0].key)) return career;
    updates.set(matches[0].key, { ...plainCopy(player), worldRosterKey: matches[0].key });
  }
  if (![...updates].some(([key, player]) => {
    const old = held.records.find(record => record.key === key)!;
    return old.year !== year || !samePayload(old.player, player);
  })) return career;
  return { ...career, worldRoster: compactWorldRoster({ ...held, records: held.records.map(record => updates.has(record.key)
    ? { ...plainCopy(record), year, player: updates.get(record.key)! } : plainCopy(record)) }) };
}

// Projected squads have enough identity to do this before constructing
// full match players. A transferred key can matter even at a different club.
export function worldRosterTouches(
  held: WorldRosterState, club: string, players: readonly { worldRosterKey?: string }[],
): boolean {
  const touch = touchOf(held);
  return touch.clubs.has(club) || players.some(p => p.worldRosterKey !== undefined && touch.keys.has(p.worldRosterKey));
}

/** Older records retain ownership, but their old payloads are not presented as current-year players. */
export function worldRosterClub<T extends WorldRosterContext>(
  career: T, club: string, fallback: readonly WorldRosterPlayer[], year = yearOf(career),
): readonly WorldRosterPlayer[] {
  const held = worldRosterView(career);
  if (!held || year === null || year !== yearOf(career) || !text(club)) return fallback;
  const records = held.records;
  if (!records.length) return fallback;
  /* A club the ledger names nowhere, holding no man by a key the ledger holds, comes back unchanged: the
     loops below would match nothing there, so skipping them changes no answer (Release AZ fix, MAJOR 1). */
  if (!worldRosterTouches(held, club, fallback)) return fallback;
  // Preserve the original first-match order, even in saves with nearby
  // birth years. A carried key can also refer to a third club's record.
  const { clubs, keys } = touchOf(held);
  const atClub = clubs.get(club) ?? [];
  const candidates = (player: WorldRosterPlayer) =>
    player.worldRosterKey !== undefined && keys.has(player.worldRosterKey) ? records : atClub;
  let changed = false;
  const near = nearAges(held);
  const out = fallback.filter(player => {
    const record = candidates(player).find(item => player.worldRosterKey === item.key || (item.origin.club === club && player.position === item.origin.position && samePlayer(player, item.origin, year, near)));
    if (record && (record.owner !== club || record.status !== 'owned')) { changed = true; return false; }
    return true;
  }).map(player => {
    const record = atClub.find(item => item.year === year && item.status === 'owned' && item.owner === club
      && (player.worldRosterKey === item.key || (item.origin.club === club && player.position === item.origin.position && samePlayer(player, item.origin, year, near))));
    if (!record) return player;
    changed = true;
    return plainCopy(record.player);
  });
  for (const record of atClub) {
    if (record.year === year && record.status === 'owned' && record.owner === club && !out.some(player => player.worldRosterKey === record.key)) {
      out.push(plainCopy(record.player)); changed = true;
    }
  }
  return changed ? out : fallback;
}

export function worldRosterOwner(career: CareerState, key: string): string | null | undefined {
  return worldRosterView(career)?.records.find(record => record.key === key)?.owner;
}
