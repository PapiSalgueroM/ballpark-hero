import { REAL_LEAGUES, type CareerState } from './clubManager';
import { isoDate } from './calDate';
import { entryDatesOf } from './clubManagerCalendar';

// FA men's player criteria effective 15 June 2026, paragraphs 13-17,
// 22-33 and tables 1-6. See docs/SOCCER-ACCEPTANCE.md for the snapshot.
// A scouting calculation is never evidence of nationality or permission.
export type Band = 1 | 2 | 3 | 4 | 5 | 6;
const bands: Record<string, Band> = {
  premier: 1, bundesliga: 1, laliga: 1, seriea: 1, ligue1: 1,
  primeira: 2, eredivisie: 2, proleague: 2, brasileirao: 2, championship: 2,
  mlsEast: 3, mlsWest: 3, ligamx: 3, superlig: 3, scottish: 3,
  croatia: 4, switzerland: 4, segunda: 4, bundesliga2: 4, greece: 4, austria: 4,
  denmark: 4, russia: 4, j1: 4, ligue2: 4, serieb: 5, kleague1: 5, aleague: 5, saudi: 6,
};

function division(c: CareerState, name: string) {
  // Avoid leagueOf's Premier League fallback and other open saves' overrides.
  if (c.leagueClubs?.includes(name)) {
    const own = REAL_LEAGUES.filter(l => (c.leagueOverrides?.[l.id] ?? l.clubs).includes(c.clubName));
    return own.length === 1 ? own[0].id : undefined;
  }
  const found = Object.entries(c.world ?? {}).filter(([, l]) => l.table?.some(p => p.club === name));
  return found.length === 1 ? found[0][0] : undefined;
}

const englishPyramid = (id?: string) => id === 'premier' || id === 'championship';
export function faPermitWindow(c: CareerState) {
  if (c.startYear !== 2026 || c.season !== 1 || c.customClub || !c.calendar?.[c.week]
    || !englishPyramid(division(c, c.clubName))
    || ['Cardiff City', 'Swansea City', 'Wrexham'].includes(c.clubName)) return false;
  const date = entryDatesOf(c)[c.week];
  return !!date && isoDate(date) >= '2026-06-15' && isoDate(date) <= '2027-05-31';
}

export function permitSource(c: CareerState, club?: string) {
  const id = club ? division(c, club) : undefined;
  return { band: id ? bands[id] : undefined, domesticLoan: englishPyramid(id) };
}

export const rankingGroups = ['1 to 10', '11 to 20', '21 to 30', '31 to 50', '51 or lower'] as const;
const auto = [30, 40, 60, 70, null] as const;
export const finishes = ['Unknown or relegated', 'Mid-table', 'Band 2 qualifiers', 'Band 2 main stage',
  'Band 1 qualifiers', 'Band 1 main stage', 'Title winner', 'Promoted'] as const;
export const stages = ['Unknown or none', 'League or group stage', 'Play-offs or last 32', 'Last 16',
  'Quarter-final', 'Semi-final', 'Final'] as const;

// Percentages supplied are the eligible, availability-adjusted figures.
// Use hundredths so 29.50 always rounds up. Missing figures earn no credit.
export function permitPercent(value: string): number | null {
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(value) || Number(value) > 100) return null;
  return Math.round(Number(value));
}

export interface PermitScenario {
  rank?: number;
  international?: number;
  league?: Band;
  minutes?: number;
  eligibleClub?: boolean;
  youthDebut?: boolean;
  minutesLeague?: Band;
  parentAppearance?: Band;
  finish?: number;
  lastLeague?: Band;
  competition?: 1 | 2 | 3;
  continent?: number;
  progression?: number;
  lastCompetition?: 1 | 2 | 3;
}

function credit(percent: number, maximum: number) {
  return percent < 30 ? 0 : Math.max(0, maximum - 9 + Math.min(9, Math.floor(percent / 10)));
}

export function permitEstimate(s: PermitScenario) {
  const { rank, league, lastLeague, finish, progression, lastCompetition } = s;
  const percentage = s.international ?? 0;
  const target = rank == null ? null : auto[rank] ?? null;
  const automatic = target != null && percentage >= target;
  const international = automatic || !percentage || rank == null ? 0 :
    rank === 0 ? percentage >= 20 ? 10 : percentage >= 10 ? 9 : 8 :
    rank === 1 ? percentage >= 30 ? 10 : percentage >= 20 ? 9 : percentage >= 10 ? 8 : 7 :
    rank === 2 ? percentage >= 20 ? 5 + Math.floor(percentage / 10) : 0 :
    rank === 3 ? percentage >= 60 ? 10 : percentage >= 30 ? 3 + Math.floor(percentage / 10) : 0 :
    percentage >= 90 ? 2 : percentage >= 80 ? 1 : 0;
  const max = league ? 14 - 2 * league : 0;
  // The best league actually played in can differ from the current club.
  // A senior debut is tied to its own club. Neither route can be added twice.
  const domestic = Math.max(credit(s.minutes ?? 0, s.minutesLeague ? 14 - 2 * s.minutesLeague : max),
    s.youthDebut ? max / 2 : 0);
  // Paragraph 47 improves table 6 only. A bench place at the parent is insufficient.
  const parent = league && s.parentAppearance && s.parentAppearance < league ? 14 - 2 * s.parentAppearance : 0;
  const quality = Math.max(s.eligibleClub ? max : 0, parent);
  const continental = s.competition ? credit(s.continent ?? 0, [0, 10, 5, 2][s.competition]) : 0;
  const position = !lastLeague || !finish ? 0 : finish === 7 ? Number(lastLeague > 1) : Math.max(0, finish + 1 - lastLeague);
  const progress = !lastCompetition || !progression ? 0 :
    Math.max(0, progression + [0, 4, 1, -4][lastCompetition]);
  const total = international + domestic + quality + continental + position + progress;
  return { target, automatic, international, domestic, quality, continental, position, progress,
    total, short: Math.max(0, 15 - total) };
}

// FA paragraphs 30-33. Combine spells at the same club before weighting.
// The 12 months preceding any supported 2026/27 application contain 365 days.
// Only round the final ratio. A gap is part of the period, never extra minutes.
export interface MinutesRow {
  days: string;
  played: string;
  available: string;
  band: number; // 0 means this club did not play a continental competition
}

export type MinutesResult = { percent: number; band?: Band; singleCup: boolean } | { error: string };

export function weightedMinutes(clubs: MinutesRow[], gap: string, continental: boolean): MinutesResult {
  const valid = (value: string) => /^\d{1,5}$/.test(value);
  if (!valid(gap) || Number(gap) > 365) return { error: 'Enter 0 to 365 days without a club.' };
  if (!clubs.length) return { error: 'Add a club to use its minutes.' };
  let days = Number(gap);
  const entries = [];
  for (const [index, c] of clubs.entries()) {
    const label = 'Club ' + (index + 1);
    if (!valid(c.days) || Number(c.days) < 1 || Number(c.days) > 365) {
      return { error: label + ' needs 1 to 365 days.' };
    }
    days += Number(c.days);
    if (continental && c.band === 0) continue;
    if (!Number.isInteger(c.band) || c.band < 1 || c.band > (continental ? 3 : 6)) {
      return { error: 'Pick the band for ' + label + '.' };
    }
    if (!valid(c.played) || !valid(c.available) || Number(c.available) === 0) {
      return { error: 'Enter minutes played and available for ' + label + '. Available minutes must be above zero.' };
    }
    if (Number(c.played) > Number(c.available)) return { error: label + ' has more minutes played than available.' };
    entries.push(c);
  }
  if (days !== 365) {
    const count = Math.abs(365 - days);
    const unit = count === 1 ? 'day.' : 'days.';
    return { error: days < 365 ? 'Account for ' + count + ' more ' + unit : 'Remove ' + count + ' extra ' + unit };
  }
  const singleCup = continental && entries.length === 1;
  let numerator = BigInt(0), denominator = BigInt(1);
  let band: Band | undefined;
  for (const c of entries) {
    const played = BigInt(c.played), available = BigInt(c.available);
    const weight = singleCup ? BigInt(365) : BigInt(c.days);
    numerator = numerator * available + denominator * played * weight;
    denominator *= available;
    if (Number(c.played) && (!band || c.band < band)) band = c.band as Band;
  }
  denominator *= BigInt(365);
  const percent = Number((numerator * BigInt(200) + denominator) / (denominator * BigInt(2)));
  return { percent, band, singleCup };
}

// FA men's criteria, 2026/27, paragraphs 25-29, 53 and Appendix 1.
// This is a what-if calculation for a Premier League or Championship buyer.
// It deliberately takes the published, rounded weighted percentage. A squad's
// current nationality mix can't establish England-qualified minutes.
export function escPlaces(weighted: number, used: number, seniorBonus: boolean, youthBonus: boolean) {
  if (!Number.isInteger(weighted) || weighted < 0 || weighted > 100
    || !Number.isInteger(used) || used < 0 || used > 4) return;
  const base = weighted >= 35 ? 4 : weighted >= 30 ? 3 : weighted >= 25 ? 2 : weighted >= 20 ? 1 : 0;
  const limit = Math.min(4, base + Number(seniorBonus) + Number(youthBonus));
  // A smaller allocation never cancels existing registrations.
  const open = Math.max(0, limit - used);
  return { base, limit, used, open, afterSigning: open ? used + 1 : null };
}

export const escMatchTypes = ['Unknown', 'Senior international', 'Youth international',
  'Continental club', 'Continental youth', 'Domestic senior', 'Domestic youth'] as const;

export function escMinimum(match: number, rank?: number) {
  if (match === 1 || match === 2) {
    if (rank == null || !Number.isInteger(rank) || rank < 0 || rank >= rankingGroups.length) return;
    return rank < 4 ? 1 : 5;
  }
  if (match === 3 || match === 4) return 1;
  if (match === 5 || match === 6) return 5;
}

export const birthGroups = ['Unknown', 'Before 2003', '2003 or 2004', '2005 or later'] as const;

export function permitExceptions(score: Pick<ReturnType<typeof permitEstimate>, 'automatic' | 'total'>,
  birthGroup: number, match: number, games: number | undefined, rank?: number) {
  const ordinary = score.automatic || score.total >= 15;
  const panel = !ordinary && score.total >= 10;
  const minimum = escMinimum(match, rank);
  // Appendix 1 uses 2003. The separate youth panel uses the main 2005 definition.
  const youth = !ordinary && birthGroup === 3;
  const ageEligible = birthGroup === 1 ? false : birthGroup === 2 || birthGroup === 3 ? true : undefined;
  const appearances = games != null && Number.isInteger(games) && games >= 0 ? games : undefined;
  const enough = minimum == null || appearances == null ? undefined : appearances >= minimum;
  return { ordinary, panel, youth, ageEligible, minimum, enough,
    canShowEvidence: !ordinary && ageEligible === true && enough === true };
}
