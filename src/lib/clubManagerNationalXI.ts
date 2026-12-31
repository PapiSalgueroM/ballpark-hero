import { nationalProspects, type NationalOrigin, type NationalProspect } from './clubManagerNationalProspects';
import { nationalityOf } from '@/data/playerNationalities';
import {
  FORMATIONS, generatedRosterNation, refreshWorldRoster, worldRosterFor, worldYear, yearsOn,
  type CareerState, type CMPlayer,
} from '@/lib/clubManager';
import { rosterFederation } from './clubManagerInternationals';
import { eraRosters, isHistoricEra } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { FIT_PENALTY, gradeFit } from '@/lib/positionFit';
import { managerFormatYear, nationStrength, tournamentForYear, SQUAD_PLACES, positionGroup } from '@/lib/soccerInternational';

export type NationalPlayer = Pick<CMPlayer, 'name' | 'position' | 'secondaryPositions' | 'rating' | 'age'> & {
  key: string;
  club: string | null;
  generated?: true;
  origin?: NationalOrigin;
};

export interface NationalXI {
  year: number;
  formation: number;
  keys: string[];
}

export interface NationalSquad {
  year: number;
  keys: string[];
}

export const NATIONAL_SQUAD_SIZE = Object.values(SQUAD_PLACES).reduce((sum, places) => sum + places, 0);
export const NATIONAL_KEEPER_PLACES = SQUAD_PLACES.GK;
export const NATIONAL_OUTFIELD_PLACES = NATIONAL_SQUAD_SIZE - NATIONAL_KEEPER_PLACES;

export function resolveNationalSquad(plan: NationalSquad | undefined, pool: readonly NationalPlayer[]) {
  if (!Array.isArray(plan?.keys) || plan.keys.length !== NATIONAL_SQUAD_SIZE || new Set(plan.keys).size !== plan.keys.length) return null;
  const players = plan.keys.map(key => pool.find(player => player.key === key));
  if (!players.every((player): player is NationalPlayer => !!player)) return null;
  return players.filter(player => player.position === 'GK').length === NATIONAL_KEEPER_PLACES ? players : null;
}

export function defaultNationalSquad(pool: readonly NationalPlayer[], xi: readonly string[]): string[] {
  // An unavailable keeper's place has to stay open, even with enough
  // outfield players to fill the rest of the draft.
  const keepers = pool.filter(p => p.position === 'GK').length;
  const limit = NATIONAL_OUTFIELD_PLACES + Math.min(keepers, NATIONAL_KEEPER_PLACES);
  const keys = new Set(xi.filter(key => pool.some(player => player.key === key)));
  for (const [group, places] of Object.entries(SQUAD_PLACES)) {
    const candidates = pool.filter(p => positionGroup(p.position) === group);
    let held = candidates.filter(p => keys.has(p.key)).length;
    for (const p of candidates) {
      if (held >= places || keys.size >= limit) break;
      if (!keys.has(p.key)) { keys.add(p.key); held++; }
    }
  }
  for (const p of pool) {
    if (keys.size >= limit) break;
    if (p.position !== 'GK') keys.add(p.key);
  }
  return [...keys];
}

export function nationalSummerOf(career: CareerState) {
  const job = career.nationJob;
  if (!job || career.startYear === undefined || isHistoricEra(career.eraId)) return null;
  const year = worldYear(career) + 1;
  const format = tournamentForYear(job.nation, managerFormatYear(year));
  return format ? { name: format.name, year } : null;
}

export function nationalPool(career: CareerState): NationalPlayer[] {
  return nationalAvailability(career).eligible;
}

export function nationalAvailability(career: CareerState) {
  type Unavailable = NationalPlayer & { weeks: number };
  const empty = { eligible: [] as NationalPlayer[], injured: [] as Unavailable[], prospects: [] as NationalProspect[] };
  const injuries = new Map<string, Unavailable>();
  const nation = career.nationJob?.nation;
  if (!nation) return empty;
  const current = refreshWorldRoster(career);
  const ledger = worldRosterView(current);
  if (current.worldRoster && !ledger) return empty;
  const year = worldYear(current);
  const years = yearsOn(current);
  const players = new Map<string, NationalPlayer>();
  const anchors = new Map<string, string | null>();
  const blocked = new Set(current.retiredNames ?? []);
  const retiredKeys = new Set(ledger?.records.filter(row => row.status === 'retired').map(row => row.key));
  const identity = (name: string, age: number) => JSON.stringify([name, year - age]);
  function add(key: string, p: NationalPlayer, generated: boolean, listedNation?: string, weeks = 0) {
    players.delete(key);
    injuries.delete(key);
    const known = generated ? listedNation : nationalityOf(current.eraId, p.name);
    if (known && rosterFederation(known) === nation && !blocked.has(p.name) && !retiredKeys.has(key)) {
      if (generated) p.generated = true;
      if (weeks > 0) injuries.set(key, { ...p, weeks });
      else players.set(key, p);
    }
  }
  for (const club of Object.keys(eraRosters(current.eraId ?? 'now'))) {
    for (const p of worldRosterFor(current, club, years)) {
      const anchor = identity(p.n, p.a);
      const key = p.worldRosterKey ?? JSON.stringify([club, p.n, p.p, year - p.a, p.since]);
      anchors.set(anchor, !anchors.has(anchor) || anchors.get(anchor) === key ? key : null);
      if (club === current.clubName) continue;
      const country = p.g && current.nationJob?.marketCountries === 1
        ? generatedRosterNation(p, club, current.eraId) : p.nation;
      add(key, { key, name: p.n, position: p.p, rating: p.r, age: p.a, club }, !!p.g, country);
    }
  }
  for (const row of ledger?.records ?? []) {
    const p = row.player;
    if (row.status === 'retired') players.delete(row.key);
    else if (p.injuryWeeks > 0 || row.status === 'released') {
      add(row.key, { key: row.key, name: p.name, position: p.position, secondaryPositions: p.secondaryPositions, rating: p.rating, age: p.age, club: null },
        !!(p.generated || p.academyGrad || p.isYouth), p.nation, p.injuryWeeks);
    }
  }
  const include = (p: CMPlayer, club: string) => {
    const generated = !!(p.generated || p.academyGrad || p.isYouth);
    const key = p.worldRosterKey ?? anchors.get(identity(p.name, p.age)) ?? JSON.stringify(['squad', p.id]);
    if (key) {
      const oldKey = anchors.get(identity(p.name, p.age));
      if (oldKey && oldKey !== key) {
        players.delete(oldKey);
        injuries.delete(oldKey);
      }
      add(key, { key, name: p.name, position: p.position, secondaryPositions: p.secondaryPositions, rating: p.rating, age: p.age, club }, generated, p.nation, p.injuryWeeks);
    }
  };
  for (const p of current.squad) include(p, current.clubName);
  for (const loan of current.loanedOut ?? []) include(loan.player, loan.club);
  const summer = nationalSummerOf(career);
  const prospects = summer ? nationalProspects(career, summer.year) : [];
  const held = career.nationJob?.squad;
  // A new prospect is offered only in the manual squad editor. Opening
  // the lineup or asking for an automatic XI cannot make a first call-up.
  for (const player of prospects) {
    if (player.origin.choice || (held?.year === summer?.year && Array.isArray(held?.keys) && held.keys.includes(player.key))) {
      players.set(player.key, player);
    }
  }
  const eligible = [...players.values()].sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  return { eligible, injured: [...injuries.values()], prospects };
}

export function nationalCallUpPool(availability: ReturnType<typeof nationalAvailability>): NationalPlayer[] {
  const { eligible, prospects } = availability;
  const present = new Set(eligible.map(p => p.key));
  return [...eligible, ...prospects.filter(p => !present.has(p.key))];
}

export function resolveNationalXI(plan: NationalXI, pool: readonly NationalPlayer[]) {
  const formation = FORMATIONS[plan.formation];
  if (!formation || plan.keys.length !== formation.slots.length || new Set(plan.keys).size !== plan.keys.length) return null;
  const xi = plan.keys.map(key => pool.find(player => player.key === key));
  if (!xi.every((player, i): player is NationalPlayer => !!player && (player.position === 'GK') === formation.slots[i].allowed.includes('GK'))) return null;
  const strength = xi.reduce((sum, p, i) => sum + p.rating - FIT_PENALTY[
    gradeFit([p.position, ...(p.secondaryPositions ?? [])], formation.slots[i].allowed)
  ], 0) / xi.length;
  return { xi, strength: Math.round(strength * 10) / 10 };
}

// Match the entire formation together. Picking the best adjusted rating
// one shirt at a time can put an elite winger at CB ahead of an actual CB
// or consume the only player who can fill a later slot.
export function defaultNationalXI(formation: number, pool: readonly NationalPlayer[]): string[] {
  const slots = FORMATIONS[formation].slots;
  const players = [...new Map(pool.filter(p => p.key && Number.isFinite(p.rating)).map(p => [p.key, p])).values()];
  // Rectangular minimum-cost assignment. One vacancy per shirt makes
  // missing keepers and short rosters safe without crossing the GK boundary.
  // Each priority outweighs the lower costs for the whole XI.
  const wrong = slots.length * (100 + FIT_PENALTY.wrong);
  const vacant = (slots.length + 1) * wrong;
  const cost = slots.map(slot => [
    ...players.map(p => {
      const grade = gradeFit([p.position, ...(p.secondaryPositions ?? [])], slot.allowed);
      if (grade === 'keeper') return 2 * vacant;
      return (grade === 'wrong' ? wrong : 0) + 100 - p.rating + FIT_PENALTY[grade];
    }),
    ...slots.map(() => vacant),
  ]);
  // Column zero holds the shirt being added. Find the cheapest alternating
  // path to a free column, moving earlier picks when that helps the side.
  const columns = players.length + slots.length;
  const rowPrice = new Float64Array(slots.length + 1);
  const colPrice = new Float64Array(columns + 1);
  const assigned = new Int32Array(columns + 1);
  const previous = new Int32Array(columns + 1);
  for (let shirt = 1; shirt <= slots.length; shirt++) {
    assigned[0] = shirt;
    let col = 0;
    const distance = new Float64Array(columns + 1).fill(Infinity);
    const seen = new Uint8Array(columns + 1);
    do {
      seen[col] = 1;
      const row = assigned[col];
      let delta = Infinity, next = 0;
      for (let k = 1; k <= columns; k++) {
        if (seen[k]) continue;
        const gap = cost[row - 1][k - 1] - rowPrice[row] - colPrice[k];
        if (gap < distance[k]) { distance[k] = gap; previous[k] = col; }
        if (distance[k] < delta) { delta = distance[k]; next = k; }
      }
      for (let k = 0; k <= columns; k++) {
        if (seen[k]) { rowPrice[assigned[k]] += delta; colPrice[k] -= delta; }
        else distance[k] -= delta;
      }
      col = next;
    } while (assigned[col]);
    do {
      const from = previous[col];
      assigned[col] = assigned[from];
      col = from;
    } while (col);
  }
  const keys = slots.map(() => '');
  players.forEach((p, i) => { if (assigned[i + 1]) keys[assigned[i + 1] - 1] = p.key; });
  return keys;
}

export function selectedNationalXI(career: CareerState, summer: number) {
  const job = career.nationJob;
  const squadPlan = job?.squad?.year === summer ? job.squad : undefined;
  const savedXI = job?.xi?.year === summer ? job.xi : undefined;
  if (!job || (!savedXI && !squadPlan)) return null;
  const eligible = nationalPool(career);
  const squad = resolveNationalSquad(squadPlan, eligible);
  const pool = squad ?? eligible;
  const plan = savedXI ?? (squadPlan ? { year: summer, formation: 0, keys: defaultNationalXI(0, pool) } : null);
  if (!plan || !Number.isInteger(plan.formation) || !Array.isArray(plan.keys)) return null;
  const result = resolveNationalXI(plan, pool);
  if (!result || (!squad && result.xi.some(p => p.origin && !p.origin.choice))) return null;
  const nationalStrength = nationStrength(job.nation);
  return { ...result, formation: FORMATIONS[plan.formation].name, squad, adjustment: Math.max(-8, Math.min(8, result.strength - nationalStrength)) };
}

export function setNationalXI(career: CareerState, plan: NationalXI | null): CareerState | null {
  const job = career.nationJob;
  const summer = nationalSummerOf(career);
  if (!job || !summer || career.live || career.retired || career.sacked || career.wilderness) return null;
  if (plan) {
    const pool = nationalPool(career);
    const squad = job.squad?.year === summer.year ? resolveNationalSquad(job.squad, pool) : null;
    if (plan.year !== summer.year || !Number.isInteger(plan.formation) || !Array.isArray(plan.keys)) return null;
    const resolved = resolveNationalXI(plan, squad ?? pool);
    if (!resolved || (!squad && resolved.xi.some(p => p.origin && !p.origin.choice))) return null;
  }
  const updated = { ...job };
  if (plan) updated.xi = { ...plan, keys: [...plan.keys] };
  else delete updated.xi;
  return { ...career, nationJob: updated };
}

/** The original list travels with the request to prevent a stale editor
 * from restoring a withdrawn player or overwriting a newer squad. */
export type NationalSquadRequest = NationalSquad & { replacingFrom?: readonly string[] };

export function nationalInjuryCover(career: CareerState, plan: NationalSquadRequest, availability: ReturnType<typeof nationalAvailability>) {
  const held = career.nationJob?.squad;
  const original = plan.replacingFrom;
  if (!held || held.year !== plan.year || !Array.isArray(original) || original.length !== NATIONAL_SQUAD_SIZE
    || !Array.isArray(held.keys) || held.keys.length !== original.length
    || !held.keys.every((key, index) => key === original[index])) return null;
  const old = resolveNationalSquad(held, [...availability.eligible, ...availability.injured]);
  const players = resolveNationalSquad(plan, availability.eligible);
  if (!players || !old) return null;
  const swaps = new Map<string, string>();
  for (const [index, player] of old.entries()) {
    const next = players[index];
    if (next.key === player.key) continue;
    if (!availability.injured.some(p => p.key === player.key) ||
      (player.position === 'GK') !== (next.position === 'GK')) return null;
    swaps.set(player.key, next.key);
  }
  if (!swaps.size) return null;
  const xi = career.nationJob?.xi;
  if (!xi || xi.year !== plan.year) return { players, xi: null };
  if (!Number.isInteger(xi.formation) || !Array.isArray(xi.keys) || !resolveNationalXI(xi, old)) return null;
  const updated = { ...xi, keys: xi.keys.map(key => swaps.get(key) ?? key) };
  return resolveNationalXI(updated, players) ? { players, xi: updated } : null;
}

export function setNationalSquad(career: CareerState, plan: NationalSquadRequest | null): CareerState | null {
  const job = career.nationJob;
  const summer = nationalSummerOf(career);
  if (!job || !summer || career.pendingSummary || career.live || career.retired || career.sacked || career.wilderness) return null;
  const updated = { ...job };
  if (!plan) {
    delete updated.squad;
    if (updated.xi?.year === summer.year && Array.isArray(updated.xi.keys)
      && updated.xi.keys.some(key => typeof key === 'string' && key.startsWith('dual1|'))
      && !resolveNationalXI(updated.xi, nationalPool({ ...career, nationJob: updated }))) delete updated.xi;
  } else if (plan.replacingFrom !== undefined) {
    if (plan.year !== summer.year) return null;
    const cover = nationalInjuryCover(career, plan, nationalAvailability(career));
    if (!cover) return null;
    updated.squad = { year: plan.year, keys: [...plan.keys] };
    if (cover.xi) updated.xi = cover.xi;
  } else {
    const players = plan.year === summer.year ? resolveNationalSquad(plan, nationalCallUpPool(nationalAvailability(career))) : null;
    if (!players) return null;
    updated.squad = { ...plan, keys: [...plan.keys] };
    if (updated.xi?.year === summer.year && (!Array.isArray(updated.xi.keys) || !resolveNationalXI(updated.xi, players))) delete updated.xi;
  }
  return { ...career, nationJob: updated };
}
