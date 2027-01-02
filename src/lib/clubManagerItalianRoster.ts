import { ITALIAN_OPENING_2010, type ItalianOpeningClub, type ItalianRole } from '@/data/clubManagerItalianOpening';
import { ITALIAN_RIGHTS_2010, type ItalianRestriction } from '@/data/clubManagerItalianRights2010';
import { keyedRng } from './keyedRng';
import { bakedValueForRating, eraBakeRating, levelForShown, type ProjectedPlayer } from './clubManagerEras';
import type { Position } from '@/types/game';

const roles: Record<ItalianRole, Position> = { GK: 'GK', DEF: 'CB', MID: 'CM', ATT: 'ST' };
const rights = new Map(ITALIAN_RIGHTS_2010.map(r => [JSON.stringify(r.slice(0, 3)), r]));
const sources = new Map(ITALIAN_OPENING_2010.map(team => [team.club, team]));

// The first four rounds after the break start on January 7, 14, 21 and 28.
// Lock the roster once for each round, including postponed fixtures.
function firstRound(day: number) {
  return day <= 7 ? 21 : day <= 14 ? 22 : day <= 21 ? 23 : day <= 28 ? 24 : 25;
}

export interface ItalianRegistration {
  club: string;
  name: string;
  born: number;
  role: ItalianRole;
  position: Position;
  estimatedPosition: boolean;
  usd?: number;
  status: ItalianRestriction | 'unlisted';
  other?: string;
  winter?: { day: number; round: number; nextBorrower?: string };
}

function registration(team: ItalianOpeningClub, row: ItalianOpeningClub['players'][number]): ItalianRegistration {
  const [name, born, role, usd, exact] = row;
  const claim = rights.get(JSON.stringify([team.club, name, born]));
  const day = claim?.[5];
  return {
    club: team.club, name, born, role, position: exact ?? roles[role], estimatedPosition: !exact && role !== 'GK',
    ...(usd ? { usd } : {}), status: claim?.[3] ?? 'unlisted',
    ...(claim ? { other: claim[4] } : {}),
    ...(day ? { winter: { day, round: firstRound(day), ...(claim?.[6] ? { nextBorrower: claim[6] } : {}) } } : {}),
  };
}

const register = ITALIAN_OPENING_2010.flatMap(team => team.players.map(row => registration(team, row)));
const byClub = new Map(ITALIAN_OPENING_2010.map(({ club }) =>
  [club, register.filter(r => r.club === club && r.status !== 'away')]));

// No ownership right is created by being listed on a team sheet. Unlisted
// players still need the normal contract and transfer checks. Only a separate
// recorded agreement can clear a loan, a disputed entry or another club's share.
export function italianRestriction2010(club: string, name: string, born: number) {
  const registration = register.find(r => r.name === name && r.club === club && r.born === born);
  return registration?.status ?? null;
}

export interface ItalianSquadPlayer extends ProjectedPlayer {
  worldRosterKey: string;
  originClub: string;
  role: ItalianRole;
  estimatedPosition: boolean;
  registration: ItalianRegistration['status'];
  counterparty?: string;
  loan?: { from: string; end: string; basis: 'winter' | 'season' };
}

function project(r: ItalianRegistration, seed: number, winter: boolean): ItalianSquadPlayer {
  const team = sources.get(r.club)!;
  const teamKey = 'ita2-2010-v1|' + seed + '|' + r.club;
  const prior = team.previous;
  const base = prior === 'up' ? 61 : prior === 'down' ? 70 : 69 - 0.44 * prior;
  const strength = base + 5 * keyedRng(teamKey)() - 2.5;
  const rng = keyedRng(teamKey + '|' + r.name);
  const peak = r.role === 'GK' ? 31 : r.role === 'DEF' ? 29 : 27;
  const agePenalty = 0.72 * Math.max(0, Math.abs(2010 - r.born - peak) - 4);
  const priceBoost = r.usd ? Math.min(5, Math.log2(1 + r.usd / 1000000)) : 0;
  const ability = strength + (rng() + rng() - 1) * 10 + priceBoost - agePenalty;
  const rating = Math.max(45, Math.min(86, Math.round(ability)));
  // The rest of the 2010 world uses age on January 1 and values in £m.
  const age = 2009 - r.born;
  const level = levelForShown('era2010', rating, age);
  const price = r.usd ? r.usd * 0.75 / 1e6 : bakedValueForRating(eraBakeRating('era2010', level));
  const player: ItalianSquadPlayer = {
    n: r.name, a: age, p: r.position, r: rating, anchor: level, since: 0, v: Math.max(0.2, Math.round(price * 10) / 10),
    ...(level === rating ? {} : { lv: level }),
    originClub: r.club, role: r.role, estimatedPosition: r.estimatedPosition, registration: r.status,
    worldRosterKey: JSON.stringify(['era2010', r.club, r.name, r.position, 2010 - age, 0]),
    ...(r.other ? { counterparty: r.other } : {}),
  };
  if ((r.status === 'loan' || r.status === 'jointLoan') && r.other) {
    // The date is the switch to the next registration. Where no earlier
    // change is documented we model a season loan, including the playoffs.
    player.loan = !winter && r.winter
      ? { from: r.other, end: '2011-01-' + String(r.winter.day).padStart(2, '0'), basis: 'winter' }
      : { from: r.other, end: '2011-06-30', basis: 'season' };
  }
  return player;
}

export function validItalianSeed(seed: number) {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}

// For the historical AI league only. Do not insert later purchases, change
// contracts or move an owned player in a manager's saved world.
export function italianSquad2010(club: string, seed: number, round: number): ItalianSquadPlayer[] | null {
  const squad = byClub.get(club);
  if (!squad || !validItalianSeed(seed) || !Number.isInteger(round) || round < 1 || round > 43) return null;
  const home = squad.filter(r => !r.winter || round < r.winter.round).map(r => project(r, seed, false));
  const incoming = register.filter(r => r.winter?.nextBorrower === club && round >= r.winter.round);
  return [...home, ...incoming.map(r => project(r, seed, true))];
}

// Handoffs stay separate from the roster. Callers decide whether a real
// career still has the same contract before accepting a returned player.
export function italianLoanReturns2010(seed: number) {
  if (!validItalianSeed(seed)) return null;
  return register.flatMap(r => {
    if ((r.status !== 'loan' && r.status !== 'jointLoan') || !r.other) return [];
    const opening = project(r, seed, false);
    const returns = [{ key: opening.worldRosterKey, from: r.club, to: r.other, date: opening.loan!.end,
      basis: opening.loan!.basis, shared: r.status === 'jointLoan' }];
    if (r.winter?.nextBorrower) returns.push({ ...returns[0], from: r.winter.nextBorrower, date: '2011-06-30', basis: 'season' });
    return returns;
  }).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

const switches = new Map<number, Set<string>>();
for (const r of register) {
  if (!r.winter) continue;
  const affected = switches.get(r.winter.round) ?? new Set<string>();
  affected.add(r.club);
  if (r.winter.nextBorrower) affected.add(r.winter.nextBorrower);
  switches.set(r.winter.round, affected);
}

export function italianChangeDue2010(club: string, round: number) {
  return switches.get(round)?.has(club) ?? false;
}
