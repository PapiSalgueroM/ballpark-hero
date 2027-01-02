import { clubKeyOf } from '@/data/clubRivalries';
import { frenchFixtures2019, frenchOrder } from '@/data/ligue1Seasons';

type Fixture = { date: string; sourceRound: number; pair: [number, number] };
const slots = [...frenchOrder[2019]].sort().map(clubKeyOf);
const fullCalendar: Fixture[][] = [];
let lastBlock = -1;
for (const [date, sourceRound, home, away] of frenchFixtures2019) {
  // The three postponed games form a single midweek between rounds 20 and 21.
  const block = date === '2020-01-15' ? 0 : sourceRound;
  if (block !== lastBlock) fullCalendar.push([]);
  fullCalendar.at(-1)!.push({ date, sourceRound, pair: [slots.indexOf(clubKeyOf(home)), slots.indexOf(clubKeyOf(away))] });
  lastBlock = block;
}

// One playable game per advance. If a club sits out, carry the other
// results into its next match, or close the table on its last advance.
function throughOwnMatches(weeks: Fixture[][], slot: number): Fixture[][] {
  const result: Fixture[][] = [];
  let pending: Fixture[] = [];
  for (const week of weeks) {
    pending.push(...week);
    if (week.some(game => game.pair.includes(slot))) {
      result.push(pending);
      pending = [];
    }
  }
  result.at(-1)?.push(...pending);
  return result;
}

const byClub = new Map(slots.map((key, i) => [key, throughOwnMatches(fullCalendar, i)]));
/** Soccer Career validates the entire alphabetically ordered field before use. */
export function shortSeasonFor(club: string) {
  return byClub.get(clubKeyOf(club));
}

type RecordLine = { pts: number; w: number; d: number; l: number; gf: number; ga: number };
const played = (line: RecordLine) => line.w + line.d + line.l;
export function compareAverages(a: RecordLine, b: RecordLine) {
  return b.pts * played(a) - a.pts * played(b);
}

// Do not award a head-to-head advantage to the only home team in a
// cancelled return fixture. Require both legs throughout the level group.
export function shortSeasonTiebreak<T extends RecordLine>(group: T[], score: (home: T, away: T) => readonly number[] | undefined) {
  const points = new Map(group.map(line => [line, 0]));
  let complete = true;
  for (const home of group) for (const away of group) {
    if (home === away) continue;
    const match = score(home, away);
    if (!match) { complete = false; continue; }
    const [h, a] = match;
    points.set(home, points.get(home)! + (h > a ? 3 : h === a ? 1 : 0));
    points.set(away, points.get(away)! + (h < a ? 3 : h === a ? 1 : 0));
  }
  return (a: T, b: T) => (complete ? points.get(b)! - points.get(a)! : 0)
    || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf;
}

type World = { historicalFrenchCalendar?: 1; startYear?: number; season?: number };
export function isShortFrenchSeason(state: World, id: string) {
  return state.historicalFrenchCalendar === 1 && !!state.startYear && id === 'ligue1' + state.startYear
    && state.startYear + (state.season ?? 1) - 1 === 2019;
}

export const frenchWeeks = fullCalendar.length;

// A manager can reach 2019 with different clubs. Preserve each matching
// club's slot. Fill the vacancies in a stable order independent of standings.
function assignSlots(clubs: string[]) {
  if (clubs.length !== slots.length) return null;
  const names = new Map(clubs.map(name => [clubKeyOf(name), name]));
  if (names.size !== slots.length) return null;
  const substitutes = [...names.keys()].filter(key => !slots.includes(key)).sort();
  let i = 0;
  const field = slots.map(key => names.get(key) ?? names.get(substitutes[i++])!);
  const games = new Map(field.map((club, index) => [club, byClub.get(slots[index])!.length]));
  const weeks = fullCalendar.map(week => week.map(({ pair: [home, away], date, sourceRound }) => ({
    home: field[home], away: field[away], date, sourceRound,
  })));
  return { games, weeks, replacements: substitutes.length };
}

const assignments = new WeakMap<string[], { key: string; draw: ReturnType<typeof assignSlots> }>();
export function shortFrenchDraw(clubs: string[]) {
  const key = JSON.stringify(clubs);
  const held = assignments.get(clubs);
  if (held?.key === key) return held.draw;
  const draw = assignSlots(clubs);
  assignments.set(clubs, { key, draw });
  return draw;
}

export function shortFrenchStandings<T extends RecordLine & { club: string }>(rows: T[], pairs: Record<string, [number, number]>) {
  const draw = shortFrenchDraw(rows.map(row => row.club));
  if (!draw || rows.some(row => played(row) !== draw.games.get(row.club))) return null;
  const order = [...rows].sort(compareAverages);
  const result: T[] = [];
  for (let start = 0; start < order.length;) {
    let end = start + 1;
    while (end < order.length && !compareAverages(order[start], order[end])) end++;
    const level = order.slice(start, end);
    const compare = shortSeasonTiebreak(level, (a, b) => pairs[a.club + '|' + b.club]);
    result.push(...level.sort((a, b) => compare(a, b) || a.club.localeCompare(b.club)));
    start = end;
  }
  return result;
}
