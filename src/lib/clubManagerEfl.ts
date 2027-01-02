import type { CareerState } from './clubManager';
import { promotionWinner, type ChampionshipPlayoffs } from './clubManagerChampionshipPlayoffs';
import { englishPyramidExchange, englishPyramidRace, validEnglishDraw } from './clubManagerEnglishMovement';
import type { LeagueFinish } from './clubManagerLeagueFinish';
import { sameLeagueMembers, type Membership } from './clubManagerMembership';
import { englishExchange2020, nationalArrivals, nationalQualifiers, nationalRace, nationalSeason2020, type NationalRecord } from './clubManagerNationalLeague';

export const eflIds = ['premier2020', 'championship2020', 'leagueOne2020', 'leagueTwo2020'] as const;
export const conferenceId = 'conference2020';
// Direct places, last playoff position and the number relegated.
export function eflPlaces(id: string, season = 2) {
  if (id === 'championship2020') return { direct: 2, playoff: season >= 7 ? 8 : 6, drop: 3, tier: 2 };
  if (id === 'leagueOne2020') return { direct: 2, playoff: 6, drop: 4, tier: 3 };
  if (id === 'leagueTwo2020') return { direct: 3, playoff: 7, drop: 2, tier: 4 };
  if (id === conferenceId) return { direct: 1, playoff: 7, drop: season >= 3 ? 4 : 3, tier: 5 };
}

export interface EflPlayoffs {
  one: ChampionshipPlayoffs;
  two: ChampionshipPlayoffs;
  national?: NationalRecord;
  conference?: ChampionshipPlayoffs;
}
type Tables = [LeagueFinish, LeagueFinish, LeagueFinish, LeagueFinish];
type Race = NonNullable<ReturnType<typeof englishPyramidRace>> & { fifth?: NonNullable<ReturnType<typeof nationalRace>> };

export function eflTableSet(state: CareerState): LeagueFinish[] {
  const read = (id: string): LeagueFinish => {
    const clubs = state.leagueOverrides![id];
    return { clubs, season: state.season, results: state.pairResults?.[id] ?? {},
      table: clubs.includes(state.clubName) ? state.table : state.world?.[id]?.table ?? [] };
  };
  const fields: Tables = [read(eflIds[0]), read(eflIds[1]), read(eflIds[2]), read(eflIds[3])];
  return state.season >= 2 ? [...fields, read(conferenceId)] : fields;
}

function fromTables(inputs: LeagueFinish[], seed: number, history?: EflSummer): Race | null {
  const race = englishPyramidRace(inputs[0], inputs[1], inputs[2], inputs[3], seed, history);
  if (!race || race.upper.season === 1) return race;
  const fifth = inputs[4] && nationalRace(inputs[4], seed);
  return fifth ? { ...race, fifth } : null;
}

export function eflRace(state: CareerState) {
  if (!state.historicalEfl || !Number.isSafeInteger(state.season) || state.season < 1 || !state.leagueOverrides || state.worldSeed === undefined) return null;
  if (eflIds.some(id => !Array.isArray(state.leagueOverrides![id]))
    || (state.season >= 2 && !Array.isArray(state.leagueOverrides[conferenceId]))) return null;
  return fromTables(eflTableSet(state), state.worldSeed, state.eflSummer);
}

export function englishBracket(state: CareerState) {
  if (state.historicalEfl) {
    if (state.leagueOverrides?.leagueOne2020?.includes(state.clubName)) return state.eflPlayoffs?.one;
    if (state.leagueOverrides?.leagueTwo2020?.includes(state.clubName)) return state.eflPlayoffs?.two;
    if (state.leagueOverrides?.[conferenceId]?.includes(state.clubName)) return state.eflPlayoffs?.conference;
  }
  return state.championshipPlayoffs;
}

// Every unplayed division must have a completed bracket, even while the
// manager is between legs in another division.
export function checkEflDraws(state: CareerState, race: Race) {
  const saved = state.eflPlayoffs;
  if (!saved || !state.championshipPlayoffs) return false;
  const active = englishBracket(state);
  if (race.fifth) {
    if (saved.national !== undefined || !saved.conference || !validEnglishDraw(race.fifth, saved.conference)
      || (active !== saved.conference && !promotionWinner(saved.conference))) return false;
  } else if (saved.conference !== undefined || !saved.national || !nationalSeason2020(state.worldSeed!, { saved: saved.national })) return false;
  return ([[race.upper, state.championshipPlayoffs], [race.one, saved.one], [race.two, saved.two]] as const)
    .every(([division, field]) => validEnglishDraw(division, field) && (field === active || promotionWinner(field)));
}

function linkedSummer(race: Race, second: ChampionshipPlayoffs, play: EflPlayoffs, seed: number, history?: EflSummer) {
  const field = play.conference;
  if (!race.fifth || play.national !== undefined || !field || !validEnglishDraw(race.fifth, field)) return null;
  const winner = promotionWinner(field);
  const moves = englishPyramidExchange(race, second, play.one, play.two);
  if (!moves || !winner) return null;
  const clubs = race.fifth.rows.map(row => row.club);
  const up = [race.fifth.direct, winner];
  const fourth = [...moves.leagueTwoCore, ...up];
  const season = race.fifth.season;
  const staying = clubs.slice(0, -eflPlaces(conferenceId, season)!.drop).filter(c => !up.includes(c));
  const active = [...moves.top, ...moves.second, ...moves.third, ...fourth, ...moves.bottomTwo, ...clubs];
  let incoming: string[];
  if (season <= 6) incoming = nationalArrivals(season, active);
  else {
    // Include clubs that started in the top two divisions even if they
    // later dropped out of the fifth. Only read previously checked summers.
    let opening = history;
    while (opening?.previous) opening = opening.previous;
    if (!opening) return null;
    const original = opening.leagues.slice(0, 2).flatMap(l => l.table.map(t => t.club));
    incoming = nationalQualifiers(season, seed, original, active).flatMap(group => group.up);
  }
  const national = [...staying, ...moves.bottomTwo, ...incoming];
  const all = [...moves.top, ...moves.second, ...moves.third, ...fourth, ...national];
  if (fourth.length !== 24 || national.length !== 24 || new Set(all).size !== 116) return null;
  return { ...moves, fourth, national };
}

function resolve(race: Race, second: ChampionshipPlayoffs, play: EflPlayoffs, seed: number, history?: EflSummer) {
  const moves = race.fifth ? linkedSummer(race, second, play, seed, history)
    : play.national && !play.conference && englishExchange2020(race, second, play.one, play.two, seed, { saved: play.national });
  if (!moves) return null;
  const fields: Membership = {
    premier2020: moves.top, championship2020: moves.second, leagueOne2020: moves.third,
    leagueTwo2020: moves.fourth, [conferenceId]: moves.national,
  };
  return { top: moves.top, second: moves.second,
    up: moves.top.filter(c => !race.upper.premier.some(t => t.club === c)),
    down: race.upper.down, fields };
}

export function eflChange(state: CareerState) {
  const race = eflRace(state);
  return race && state.championshipPlayoffs && state.eflPlayoffs
    ? resolve(race, state.championshipPlayoffs, state.eflPlayoffs, state.worldSeed!, state.eflSummer) : null;
}

// Retain each summer's evidence without repeating club names thousands
// of times. The table order determines the host and visitor for each pair.
interface RecordOfLeague {
  table: LeagueFinish['table'];
  goals: number[];
}
export interface EflSummer {
  previous?: EflSummer;
  secondDraw?: true;
  thirdDraw?: true;
  fourthDraw?: true;
  // Old saves could reach the last supported year without a draw.
  drawSeason?: number;
  leagues: RecordOfLeague[];
  championship: ChampionshipPlayoffs;
  playoffs: EflPlayoffs;
}

function pairKeys(clubs: readonly string[]) {
  return clubs.flatMap(home => clubs.filter(c => c !== home).map(away => home + '|' + away));
}

export function eflSummer(state: CareerState): EflSummer {
  const leagues = eflTableSet(state).map(({ table, results }) => {
    const goals = pairKeys(table.map(t => t.club)).flatMap(k => results[k]);
    return { table, goals };
  });
  return structuredClone({ leagues, championship: state.championshipPlayoffs!, playoffs: state.eflPlayoffs!,
    ...(state.season === 1 ? { secondDraw: true as const } : { previous: state.eflSummer }),
    ...(state.season === 2 && { thirdDraw: true as const }),
    ...(state.season === 3 && { fourthDraw: true as const }),
    ...(state.season >= 4 && { drawSeason: state.season + 1 }) });
}

// Check the new divisions against the actual season, including every
// playoff score. A list of the correct size can still put a club in the
// wrong league or let a losing finalist take the winner's place.
export function eflMembership(state: CareerState, opening: Membership) {
  const raw = state.leagueOverrides;
  if (!raw || state.startYear !== 2020 || state.worldSeed === undefined) return null;
  let expected = opening;
  if (!Number.isSafeInteger(state.season) || state.season < 1) return null;
  const summers: EflSummer[] = [];
  let summer = state.eflSummer;
  for (let year = state.season - 1; year > 0; year--) {
    if (!summer) return null;
    summers.unshift(summer);
    summer = summer.previous;
  }
  if (summer !== undefined) return null;
  for (const [index, record] of summers.entries()) {
    const year = index + 1;
    if (record?.drawSeason !== undefined && (year < 4 || record.drawSeason !== year + 1)) return null;
    const ids = year === 1 ? eflIds : [...eflIds, conferenceId];
    if (!record?.playoffs || !Array.isArray(record.leagues) || record.leagues.length !== ids.length) return null;
    const inputs: LeagueFinish[] = [];
    for (const [i, id] of ids.entries()) {
      const entry = record.leagues[i];
      if (!Array.isArray(entry?.table) || !Array.isArray(entry.goals)) return null;
      const clubs = entry.table.map(t => t?.club);
      if (!sameLeagueMembers(clubs, expected[id])) return null;
      const keys = pairKeys(clubs);
      if (entry.goals.length !== keys.length * 2) return null;
      const results: LeagueFinish['results'] = {};
      keys.forEach((key, n) => { results[key] = [entry.goals[2 * n], entry.goals[2 * n + 1]]; });
      inputs.push({ clubs, results, table: entry.table, season: year });
    }
    const race = fromTables(inputs, state.worldSeed, record.previous);
    const change = race && resolve(race, record.championship, record.playoffs, state.worldSeed, record.previous);
    if (!change) return null;
    expected = change.fields;
  }
  const checked: Membership = {};
  for (const [id, clubs] of Object.entries(expected)) {
    if (!Array.isArray(raw[id]) || !sameLeagueMembers(raw[id], clubs)) return null;
    checked[id] = [...raw[id]];
  }
  return checked;
}
