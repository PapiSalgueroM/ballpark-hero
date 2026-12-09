import { clubKeyOf } from '../data/clubRivalries';
import { PREMIER_STRENGTH_SEASONS, PROMOTED_TO_PREMIER_2026 } from '../data/soccerCareerPremierStrengthSeasons';
import { keyedRng } from './keyedRng';
import { LAW } from './leagueScoreLaw';

export const PREMIER_STRENGTH_V1 = 'played-premier-club-strength-2026-v1' as const;

const BASIS = ['prior-results', 'promoted', 'league-baseline'] as const;
type Basis = typeof BASIS[number];
type Strength = [attack: number, allowed: number, basis: Basis];
type Club = { club: string };

export interface PremierStrength {
  version: typeof PREMIER_STRENGTH_V1;
  /** The schedule's club order, capturing effective log rates in thousandths. */
  clubs: Strength[];
}

export interface PremierClubEstimate {
  club: string;
  attack: number;
  allowed: number;
  basis: Basis;
}

const PROMOTED_ATTACK = 0.720135527512845;
const PROMOTED_CONCESSION = 1.2334503911150467;
const RATE_SCALE = 1.05;
const STRUCTURAL_LIMIT = 0.60;
const FORM_LIMIT = 0.45;
const FORM_ATTACK_VARIANCE = 0.02016588;
const FORM_COVARIANCE = -0.01993055;
const FORM_CONCESSION_VARIANCE = 0.02884878;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const bounded = (value: number, limit: number) => clamp(value, -limit, limit);
const integerTrait = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) <= 1050;
const round = (value: number) => Math.round(value) || 0;

export function validPremierStrength(raw: unknown): raw is PremierStrength {
  if (!raw || typeof raw !== 'object') return false;
  const value = raw as PremierStrength;
  return value.version === PREMIER_STRENGTH_V1 && Array.isArray(value.clubs) && value.clubs.length === 20
    && Array.from(value.clubs).every(row => Array.isArray(row) && row.length === 3
      && integerTrait(row[0]) && integerTrait(row[1]) && BASIS.includes(row[2]));
}

function structuralPrior(key: string, promoted: boolean): Strength {
  const latest = PREMIER_STRENGTH_SEASONS[2025];
  const recent = latest.clubs.find(row => clubKeyOf(row[0]) === key);
  if (promoted || !recent) return [Math.log(PROMOTED_ATTACK), Math.log(PROMOTED_CONCESSION), promoted ? 'promoted' : 'league-baseline'];

  const previous = PREMIER_STRENGTH_SEASONS[2024];
  const older = previous.clubs.find(row => clubKeyOf(row[0]) === key);
  const observations = 12 + 38 + (older ? 19 : 0);
  const strength = (column: 1 | 2) => Math.log(
    (12 + recent[column] / latest.goalsPerClubGame + (older ? 0.5 * older[column] / previous.goalsPerClubGame : 0)) / observations,
  );
  return [strength(1), strength(2), 'prior-results'];
}

function seasonForm(key: string, year: number, seed: number): [number, number] {
  const rng = keyedRng(`${PREMIER_STRENGTH_V1}|${year}|${seed}|${key}`);
  const radius = Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, rng())));
  const angle = 2 * Math.PI * rng();
  const x = radius * Math.cos(angle);
  const y = radius * Math.sin(angle);
  const attackDeviation = Math.sqrt(FORM_ATTACK_VARIANCE);
  const shared = FORM_COVARIANCE / attackDeviation;
  return [x * attackDeviation, x * shared + y * Math.sqrt(FORM_CONCESSION_VARIANCE - shared * shared)];
}

export function capturePremierStrength(members: readonly Club[], year: number, seed: number, promoted: readonly string[] = []): PremierStrength | null {
  if (!Number.isInteger(year) || year < 2026 || members.length !== 20) return null;
  const keys = members.map(member => clubKeyOf(member.club));
  if (new Set(keys).size !== keys.length || keys.some(key => !key)) return null;
  const arrivals = new Set(promoted.map(clubKeyOf));
  if (year === 2026) for (const club of PROMOTED_TO_PREMIER_2026) arrivals.add(clubKeyOf(club));
  return {
    version: PREMIER_STRENGTH_V1,
    clubs: keys.map(key => {
      const [attack, allowed, basis] = structuralPrior(key, arrivals.has(key));
      const [attackForm, allowedForm] = seasonForm(key, year, seed);
      return [
        round((bounded(attack, STRUCTURAL_LIMIT) + bounded(attackForm, FORM_LIMIT)) * 1000),
        round((bounded(allowed, STRUCTURAL_LIMIT) + bounded(allowedForm, FORM_LIMIT)) * 1000),
        basis,
      ];
    }),
  };
}

const rateCache = new WeakMap<PremierStrength, { attack: number[]; allowed: number[]; totalAttack: number; totalAllowed: number; centre: number }>();
const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);

function rateFactors(strength: PremierStrength) {
  const existing = rateCache.get(strength);
  if (existing) return existing;
  const attack = strength.clubs.map(row => Math.exp(row[0] * RATE_SCALE / 1000));
  const allowed = strength.clubs.map(row => Math.exp(row[1] * RATE_SCALE / 1000));
  const totalAttack = sum(attack);
  const totalAllowed = sum(allowed);
  const sameClub = attack.reduce((total, factor, index) => total + factor * allowed[index], 0);
  const centre = (totalAttack * totalAllowed - sameClub) / (attack.length * (attack.length - 1));
  const factors = { attack, allowed, totalAttack, totalAllowed, centre };
  rateCache.set(strength, factors);
  return factors;
}

export function premierMatchRates(strength: PremierStrength, home: number, away: number, neutral = false): [number, number] {
  const { attack, allowed, centre } = rateFactors(strength);
  const homeBase = neutral ? 1.36 : 1.525;
  const awayBase = neutral ? 1.36 : 1.315;
  return [
    clamp(homeBase * attack[home] * allowed[away] / centre, LAW.min, LAW.max),
    clamp(awayBase * attack[away] * allowed[home] / centre, LAW.min, LAW.max),
  ];
}

export function premierClubEstimates(strength: PremierStrength, members: readonly Club[]): PremierClubEstimate[] {
  const { attack, allowed, totalAttack, totalAllowed } = rateFactors(strength);
  const percent = (value: number, total: number) => round(100 * (value * members.length / total - 1));
  return members.map(({ club }, index) => ({
    club, attack: percent(attack[index], totalAttack), allowed: percent(allowed[index], totalAllowed), basis: strength.clubs[index][2],
  }));
}
