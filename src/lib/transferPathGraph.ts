import type { CareerPlayer } from '@/types/career';
import { isActivePlayer, isEuropeanClub, seasonSpan, type TransferPathRule } from '@/lib/transferPathModes';
import { hasKnownTransferPathNonOverlap } from '@/lib/transferPathStintEvidence.mjs';

/* Round 475: the link rule, in one place the page can be read from.
   -------------------------------------------------------------------------
   Transfer Path links two players when they were at the same club in the same
   season (owner 2026-07-10). Until now that was judged on one string,
   `club::season`, and the career table writes the same club in two styles:
   a European club keeps split seasons ("2020-2021") and a South American or
   North American club keeps calendar years ("2020"), sometimes both for one
   man (Julián Álvarez's River Plate rows run 2018-2019, 2019-2020, 2020, 2021
   and 2022). Where the two styles met, real teammates never linked and the
   board told a player they were never there together. A report on
   /transfer-path on 2026-09-06 was exactly that: a chain ending on Álvarez
   with Enzo Fernández, his River Plate teammate, refused.

   THE RULE, and it is asymmetric on purpose. Two spells at the same club link
   when their season strings are EQUAL, or when one is a calendar year Y and
   the other is a split season whose range runs through Y. Verified spells
   that did not overlap are excluded even within the same season. It never
   links two split seasons that merely share a year: at a European club that would put a
   man who left in the summer of 2020 in the same dressing room as one who
   arrived in it, which invents teammates and is worse than the refusal it
   fixes. So a plain set of strings cannot carry this. Each spell contributes
   to three buckets instead, and only calendar meets span:

     exact     `club::season` written out, matched against exact
     calendar  `club::YYYY` from a calendar row, matched against span
     span      `club::YYYY` for every year a split row runs through, matched
               against calendar

   scripts/lib/transferPathHints.mjs carries the same rule for the generator
   and the fences, and scripts/simTransferPathSeasons.mjs rebuilds both graphs
   over the whole pool and fails if they disagree about a single player. */

/** The keys one player's career contributes. See the note above for what each bucket meets. */
export interface ClubSeasonKeys {
  exact: Set<string>;
  calendar: Set<string>;
  span: Set<string>;
}

/** `club::YYYY` and `club::2020-2021` both carry the club before the separator. */
export function clubOfKey(key: string): string {
  return key.slice(0, key.indexOf('::'));
}

const CALENDAR_SEASON = /^\d{4}$/;

function addSpell(keys: ClubSeasonKeys, club: string, season: string): void {
  const written = String(season).trim();
  keys.exact.add(`${club}::${season}`);
  if (CALENDAR_SEASON.test(written)) {
    keys.calendar.add(`${club}::${written}`);
    return;
  }
  const span = seasonSpan(written);
  if (!span) return;
  for (let year = span[0]; year <= span[1]; year += 1) keys.span.add(`${club}::${year}`);
}

type StintPlayer = {
  name: string; career: ReadonlyArray<Pick<CareerPlayer['career'][number], 'club' | 'season'>>;
};

function playerWithAnchor<T extends StintPlayer>(players: readonly T[], name: string, club: string, season: string): T | undefined {
  const matches = players.filter(player => player.name === name);
  const player = matches.length === 1 ? matches[0] : undefined;
  return player?.career.some(stint => stint.club === club && stint.season === season) ? player : undefined;
}

// Both club match reports verify the 2015 teammates. Keep this evidence in the
// Transfer Path graph so career-clue rows stay intact.
// https://www.newyorkcityfc.com/news/new-york-city-fc-dc-united-recap
// https://www.dcunited.com/news/dc-united-clinches-berth-audi-2015-mls-cup-playoffs
// Isak and Van Dijk both started the 2025-26 match against Atletico Madrid.
// https://www.liverpoolfc.com/news/confirmed-liverpool-line-v-atletico-madrid-1
// https://www.uefa.com/newsfiles/UCL/2026/2045911_FR.pdf
// Trent assisted Mbappé at Athletic Club; Rashford assisted Lewandowski at Celta.
// https://www.laliga.com/en-GB/match/temporada-2025-2026-laliga-ea-sports-athletic-club-real-madrid-19
// https://www.realmadrid.com/en-US/news/football/first-team/reports/athletic-club-real-madrid-03-12-2025
// https://www.laliga.com/en-GB/match/temporada-2025-2026-laliga-ea-sports-rc-celta-fc-barcelona-12
// https://www.fcbarcelona.com/en/football/first-team/news/4399570/lewandowski-a-killer-inside-the-box
// ESPN's 2025-26 Al Nassr appearances and FotMob's league goalscorers both
// include Ronaldo and Félix (scripts/data/connectionsVerified2026-10/squads.json).
const verifiedSpells = [
  { name: 'Frank Lampard', nationality: 'England', position: 'CM', anchor: ['Chelsea', '2013-2014'], club: 'New York City FC', season: '2015' },
  { name: 'Alexander Isak', nationality: 'Sweden', position: 'ST', anchor: ['Newcastle', '2024-2025'], club: 'Liverpool', season: '2025-2026' },
  { name: 'Virgil van Dijk', nationality: 'Netherlands', position: 'CB', anchor: ['Liverpool', '2024-2025'], club: 'Liverpool', season: '2025-2026' },
  { name: 'Trent Alexander-Arnold', nationality: 'England', position: 'RB', anchor: ['Liverpool', '2024-2025'], club: 'Real Madrid', season: '2025-2026' },
  { name: 'Kylian Mbappé', nationality: 'France', position: 'ST', anchor: ['Real Madrid', '2024-2025'], club: 'Real Madrid', season: '2025-2026' },
  { name: 'Marcus Rashford', nationality: 'England', position: 'LW', anchor: ['Aston Villa', '2024-2025'], club: 'Barcelona', season: '2025-2026', active: true },
  { name: 'Robert Lewandowski', nationality: 'Poland', position: 'ST', anchor: ['Barcelona', '2024-2025'], club: 'Barcelona', season: '2025-2026', active: true },
  { name: 'Cristiano Ronaldo', nationality: 'Portugal', position: 'ST', anchor: ['Al-Nassr', '2024-2025'], club: 'Al-Nassr', season: '2025-2026', active: true },
  { name: 'João Félix', nationality: 'Portugal', position: 'CF', anchor: ['Chelsea', '2024-2025'], club: 'Al-Nassr', season: '2025-2026', active: true },
] as const;

export function verifiedTransferPathStints(
  identities: readonly CareerPlayer[], rule: TransferPathRule, pool: readonly StintPlayer[] = identities,
) {
  return verifiedSpells.flatMap(spell => {
    const { name, nationality, position, anchor, club, season } = spell;
    // Active opt-ins also need to be present in the verified Active player pool.
    if (rule === 'active' && !('active' in spell && spell.active)) return [];
    if (rule === 'europe' && !isEuropeanClub(club)) return [];
    const [priorClub, priorSeason] = anchor;
    const identity = playerWithAnchor(identities, name, priorClub, priorSeason);
    if (identity?.nationality !== nationality || identity.position !== position) return [];
    if (rule === 'active' && !isActivePlayer(identity)) return [];
    if (pool !== identities && !playerWithAnchor(pool, name, priorClub, priorSeason)) return [];
    return [{ player: name, club, season }];
  });
}

/** name -> the keys the link rule is judged on */
export function clubSeasonsOf(players: CareerPlayer[], rule?: TransferPathRule): Map<string, ClubSeasonKeys> {
  const map = new Map<string, ClubSeasonKeys>();
  for (const p of players) {
    const keys: ClubSeasonKeys = { exact: new Set(), calendar: new Set(), span: new Set() };
    for (const s of p.career) addSpell(keys, s.club, s.season);
    map.set(p.name, keys);
  }
  if (rule) {
    for (const { player, club, season } of verifiedTransferPathStints(players, rule)) {
      addSpell(map.get(player)!, club, season);
    }
  }
  return map;
}

/**
 * The club two players shared a season at, or null. Equal season strings are
 * tried first, so a pair that already linked before Round 475 is still told
 * about the same club.
 */
export function shareClub(keys: Map<string, ClubSeasonKeys>, a: string, b: string): string | null {
  const ka = keys.get(a);
  const kb = keys.get(b);
  if (!ka || !kb) return null;
  const meets = [
    [ka.exact, kb.exact],
    [ka.calendar, kb.span],
    [ka.span, kb.calendar],
  ];
  for (const [held, other] of meets) {
    for (const key of held) {
      if (!other.has(key)) continue;
      const club = clubOfKey(key);
      if (!hasKnownTransferPathNonOverlap(a, b, club)) return club;
    }
  }
  return null;
}

/** key -> the players who hold it, one map per bucket. Powers the give up path search. */
export interface SeasonIndex {
  exact: Map<string, string[]>;
  calendar: Map<string, string[]>;
  span: Map<string, string[]>;
}

export function buildSeasonIndex(keys: Map<string, ClubSeasonKeys>): SeasonIndex {
  const index: SeasonIndex = { exact: new Map(), calendar: new Map(), span: new Map() };
  for (const [name, k] of keys) {
    for (const bucket of ['exact', 'calendar', 'span'] as const) {
      for (const key of k[bucket]) {
        const arr = index[bucket].get(key);
        if (arr) arr.push(name);
        else index[bucket].set(key, [name]);
      }
    }
  }
  return index;
}

/**
 * Everyone linked to one player, with the club the link runs through. The
 * player himself comes back too (he holds his own keys); a search that has
 * already seen him drops him.
 */
export function* linkedFrom(index: SeasonIndex, keys: ClubSeasonKeys, from: string): Generator<{ name: string; club: string }> {
  const meets: [Set<string>, Map<string, string[]>][] = [
    [keys.exact, index.exact],
    [keys.calendar, index.span],
    [keys.span, index.calendar],
  ];
  for (const [held, others] of meets) {
    for (const key of held) {
      const club = clubOfKey(key);
      for (const name of others.get(key) ?? []) {
        if (!hasKnownTransferPathNonOverlap(from, name, club)) yield { name, club };
      }
    }
  }
}

/** Round 1010a: what the "More help" tier counts. Counts only, never a name. */
export interface TransferPathDoors {
  /** Distinct pool players linked to the head, played names left out. */
  total: number;
  /** How many of those sit one step closer to the target than the head does. */
  onRoute: number;
  /** Per club the links run through. A man linked through two clubs counts at both. */
  byClub: { club: string; players: number; onRoute: number }[];
  /** Distinct pool players linked to the target, played names left out. */
  intoTotal: number;
  /** The same per club, for the target's side. */
  into: { club: string; players: number }[];
}

const byPlayersThenClub = (x: { club: string; players: number }, y: { club: string; players: number }) =>
  y.players - x.players || x.club.localeCompare(y.club);

/** Linked players with every club the link runs through, the man himself and `skip` left out. */
function doorMap(index: SeasonIndex, keys: ClubSeasonKeys, from: string, skip: ReadonlySet<string>, identityOf: (name: string) => string): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const self = identityOf(from);
  for (const { name, club } of linkedFrom(index, keys, from)) {
    const identity = identityOf(name);
    if (identity === self || skip.has(identity)) continue;
    const clubs = out.get(identity);
    if (clubs) clubs.add(club);
    else out.set(identity, new Set([club]));
  }
  return out;
}

/**
 * Round 1010a, the second hint tier. Counts the doors out of the head and into
 * the target on the graph the game is actually playing (pass the RULE graph),
 * with every played name left out, so it can never point at a refusal or a
 * duplicate (the Round 294 and Round 536 lessons).
 *
 * THE ATTRIBUTION RULE: a man counts under every club he links through, and
 * `total` counts distinct men, so the club figures can add up to more than
 * `total`. onRoute is one search from the target that skips the played names
 * (the head excepted): a neighbour is on a route when his distance is the
 * head's minus one, the same search findPath runs.
 *
 * A verified identity key prevents two spellings of the same player from
 * inflating these counts. Link membership still uses the rule graph's names.
 *
 * null when either end is not in the graph, the head is the target, or no
 * route is left from the head (the stranded state says that instead).
 */
export function doorsFrom(
  index: SeasonIndex,
  keys: Map<string, ClubSeasonKeys>,
  head: string,
  target: string,
  played: readonly string[],
  identityOf = (name: string) => name,
): TransferPathDoors | null {
  const headKeys = keys.get(head);
  const targetKeys = keys.get(target);
  const headIdentity = identityOf(head);
  const targetIdentity = identityOf(target);
  if (!headKeys || !targetKeys || headIdentity === targetIdentity) return null;
  const playedSet = new Set(played.map(identityOf));
  const skip = new Set(playedSet);
  skip.delete(headIdentity);

  const dist = new Map<string, number>([[targetIdentity, 0]]);
  const queue = [target];
  for (let i = 0; i < queue.length && !dist.has(headIdentity); i += 1) {
    const cur = queue[i];
    const curKeys = keys.get(cur);
    if (!curKeys) continue;
    for (const { name } of linkedFrom(index, curKeys, cur)) {
      const identity = identityOf(name);
      if (dist.has(identity) || skip.has(identity) || (identity === headIdentity && name !== head)) continue;
      dist.set(identity, dist.get(identityOf(cur))! + 1);
      queue.push(name);
    }
  }
  const headDist = dist.get(headIdentity);
  if (headDist === undefined) return null;

  const out = doorMap(index, headKeys, head, playedSet, identityOf);
  const clubs = new Map<string, { club: string; players: number; onRoute: number }>();
  let onRoute = 0;
  for (const [name, via] of out) {
    const near = dist.get(name) === headDist - 1;
    if (near) onRoute += 1;
    for (const club of via) {
      const row = clubs.get(club) ?? { club, players: 0, onRoute: 0 };
      row.players += 1;
      if (near) row.onRoute += 1;
      clubs.set(club, row);
    }
  }

  const inward = doorMap(index, targetKeys, target, playedSet, identityOf);
  const intoClubs = new Map<string, number>();
  for (const via of inward.values()) for (const club of via) intoClubs.set(club, (intoClubs.get(club) ?? 0) + 1);

  return {
    total: out.size,
    onRoute,
    byClub: [...clubs.values()].sort(byPlayersThenClub),
    intoTotal: inward.size,
    into: [...intoClubs].map(([club, players]) => ({ club, players })).sort(byPlayersThenClub),
  };
}

const TOP_CLUBS = 4;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function clubList(rows: { club: string; players: number }[]): string {
  const shown = rows.slice(0, TOP_CLUBS).map(r => `${r.club} ${r.players}`).join(', ');
  const more = rows.length - TOP_CLUBS;
  return more > 0 ? `${shown}, and ${more} more ${plural(more, 'club', 'clubs')}` : shown;
}

/** The two "More help" lines. They name the head and the target and nobody else. */
export function moreHelpLines(doors: TransferPathDoors, head: string, target: string): string[] {
  const route = doors.total === 1
    ? 'He is on a shortest route.'
    : doors.onRoute === 1
      ? 'Just 1 of them is on a shortest route.'
      : `${doors.onRoute} of them are on a shortest route.`;
  const out = `🔎 From ${head}, ${doors.total} pool ${plural(doors.total, 'player', 'players')} shared a season with him: ${clubList(doors.byClub)}. ${route}`;
  const via = doors.into.length === 1
    ? `${doors.intoTotal === 1 ? '' : 'all '}through ${doors.into[0].club}`
    : `through ${clubList(doors.into)}`;
  const into = `🎯 Into ${target}: ${doors.intoTotal} pool ${plural(doors.intoTotal, 'player', 'players')}, ${via}.`;
  return [out, into];
}
