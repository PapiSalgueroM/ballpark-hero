import type { CareerState, SeasonRecord } from './soccerCareerEngine';

export type DevelopmentBranch = 'specialist' | 'team';
export type DevelopmentSchedule = 'extra' | 'regular' | 'personal';
type Metric = 'goals' | 'assists' | 'cleanSheets';

export interface CareerDevelopment {
  version: 1;
  branch: DevelopmentBranch;
  milestones: number[];
  schedule?: { year: number; id: DevelopmentSchedule };
}

export interface DevelopmentSeasonRecord {
  branch: DevelopmentBranch;
  rank: number;
  schedule: DevelopmentSchedule;
  morale: number;
  partnerTrust: number;
}

type Branch = { titles: readonly [string, string, string]; metric: Metric; target: number };
const KEEPER: Record<DevelopmentBranch, Branch> = {
  specialist: { titles: ['Shot stopper', 'Reaction saves', 'Last line'], metric: 'cleanSheets', target: 10 },
  team: { titles: ['Box organiser', 'Sweeper keeper', 'Defensive leader'], metric: 'cleanSheets', target: 8 },
};
const DEFENDER: Record<DevelopmentBranch, Branch> = {
  specialist: { titles: ['Marker', 'Penalty area defender', 'Defensive anchor'], metric: 'cleanSheets', target: 8 },
  team: { titles: ['Build-up defender', 'Progressive passer', 'First outlet'], metric: 'assists', target: 5 },
};
const MIDFIELDER: Record<DevelopmentBranch, Branch> = {
  specialist: { titles: ['Playmaker', 'Tempo controller', 'Chance creator'], metric: 'assists', target: 8 },
  team: { titles: ['Late runner', 'Box-to-box midfielder', 'Second wave'], metric: 'goals', target: 6 },
};
const FORWARD: Record<DevelopmentBranch, Branch> = {
  specialist: { titles: ['Finisher', 'Penalty area forward', 'Clinical scorer'], metric: 'goals', target: 12 },
  team: { titles: ['Link-up forward', 'Creative runner', 'Attack organiser'], metric: 'assists', target: 8 },
};

export const DEVELOPMENT_BRANCHES = ['specialist', 'team'] as const;
export const DEVELOPMENT_SCHEDULES = {
  extra: { label: 'Extra training', scale: 1.5, injury: 0.03, morale: -4, partner: -5 },
  regular: { label: 'Regular schedule', scale: 1, injury: 0, morale: 0, partner: 0 },
  personal: { label: 'Protect personal time', scale: 0.5, injury: 0, morale: 6, partner: 5 },
} as const;
export const DEVELOPMENT_METRIC_LABELS: Record<Metric, string> = { goals: 'goals', assists: 'assists', cleanSheets: 'clean sheets' };
const SCHEDULES = ['extra', 'regular', 'personal'] as const;
const SENIOR_EXCLUSIONS = ['BANNED', 'BANNED (PED)', 'PRISON', 'CONVICTED'];
const yearOf = (career: CareerState) => career.seasons.at(-1)?.year ?? 0;
const validYear = (year: unknown): year is number => typeof year === 'number' && Number.isSafeInteger(year) && year > 0;
const creditedSeniorYear = (row: SeasonRecord) => row.type === 'playing' && validYear(row.year)
  && Number.isSafeInteger(row.apps) && row.apps > 0 && !SENIOR_EXCLUSIONS.includes(row.club);

export function developmentBranches(position: string): Record<DevelopmentBranch, Branch> {
  if (position === 'GK') return KEEPER;
  if (['CB', 'LB', 'RB'].includes(position)) return DEFENDER;
  if (['CDM', 'CM', 'CAM'].includes(position)) return MIDFIELDER;
  return FORWARD;
}

export function readCareerDevelopment(career: CareerState): CareerDevelopment | null {
  const tree = career.developmentTree;
  if (!tree || tree.version !== 1 || !DEVELOPMENT_BRANCHES.includes(tree.branch) || !Array.isArray(tree.milestones)
    || tree.milestones.length < 1 || tree.milestones.length > 3
    || !Array.from(tree.milestones).every((year, index) => validYear(year) && (index === 0 || year > tree.milestones[index - 1])
      && career.seasons.some(row => row.year === year && creditedSeniorYear(row)))) return null;
  return tree;
}

export function developmentProgress(career: CareerState, branch: DevelopmentBranch) {
  const senior = [...new Map(career.seasons.filter(creditedSeniorYear)
    .map(row => [row.year, row])).values()];
  const apps = senior.reduce((total, row) => total + row.apps, 0);
  const regular = senior.filter(row => row.apps >= 20);
  const { metric, target } = developmentBranches(career.position)[branch];
  const best = regular.reduce((total, row) => Number.isSafeInteger(row[metric]) ? Math.max(total, row[metric]) : total, 0);
  const rank = apps < 15 ? 0 : regular.length < 2 ? 1 : regular.length >= 3 && best >= target ? 3 : 2;
  const held = readCareerDevelopment(career);
  const latest = career.seasons.at(-1);
  const canClaim = canChoose(career) && !!latest && creditedSeniorYear(latest)
    && (career.developmentTree === undefined || !!held)
    && rank > (held?.milestones.length ?? 0)
    && (!held || (held.branch === branch && latest.year > held.milestones[held.milestones.length - 1]));
  return { apps, regularSeasons: regular.length, best, target, rank, canClaim };
}

function canChoose(career: CareerState): boolean {
  return career.phase === 'playing' && !career.retired && !career.pendingPlayedLeague && !career.pendingRehab;
}

export function trainDevelopmentBranch(career: CareerState, branch: DevelopmentBranch): CareerState {
  if (!DEVELOPMENT_BRANCHES.includes(branch) || !developmentProgress(career, branch).canClaim) return career;
  const previous = readCareerDevelopment(career);
  return { ...career, developmentTree: { ...previous, version: 1, branch, milestones: [...(previous?.milestones ?? []), yearOf(career)] } };
}

export function developmentScheduleOf(career: CareerState, year = yearOf(career) + 1): DevelopmentSchedule {
  const schedule = readCareerDevelopment(career)?.schedule;
  return schedule && schedule.year === year && SCHEDULES.includes(schedule.id) ? schedule.id : 'regular';
}

export function planDevelopmentSchedule(career: CareerState, id: DevelopmentSchedule): CareerState {
  const tree = readCareerDevelopment(career);
  if (!tree || !canChoose(career) || !SCHEDULES.includes(id) || id === developmentScheduleOf(career)) return career;
  return { ...career, developmentTree: { ...tree, schedule: { year: yearOf(career) + 1, id } } };
}

export function developmentTrait(position: string, branch: DevelopmentBranch, rank: number, id: DevelopmentSchedule) {
  const { metric } = developmentBranches(position)[branch];
  const { scale, injury } = DEVELOPMENT_SCHEDULES[id];
  const percent = (branch === 'specialist' ? [0, 8, 12, 16] : [0, 6, 9, 12])[rank] * scale;
  // A clean sheet is a team result in the played league. Position training still affects personal form there.
  const baseRating = branch === 'team' ? [0, 0.08, 0.12, 0.16][rank] : metric === 'cleanSheets' ? rank * 0.04 : 0;
  return { metric, percent, rating: Math.round(baseRating * scale * 100) / 100, injury };
}

const NEUTRAL = { goalMult: 1, assistMult: 1, cleanSheetMult: 1, ratingDelta: 0, injuryDelta: 0 };
export function careerDevelopmentEffects(career: CareerState) {
  const tree = readCareerDevelopment(career);
  if (!tree) return NEUTRAL;
  const effect = developmentTrait(career.position, tree.branch, tree.milestones.length, developmentScheduleOf(career));
  const factor = 1 + effect.percent / 100;
  return {
    goalMult: effect.metric === 'goals' ? factor : 1,
    assistMult: effect.metric === 'assists' ? factor : 1,
    cleanSheetMult: effect.metric === 'cleanSheets' ? factor : 1,
    ratingDelta: effect.rating, injuryDelta: effect.injury,
  };
}

function move(value: number, amount: number) {
  return Math.min(100, Math.max(0, value + amount));
}

/** Settle once, after the final club line has been recorded. No random draws. */
export function settleCareerDevelopment(career: CareerState, season: SeasonRecord): void {
  const tree = readCareerDevelopment(career);
  if (!tree || season.development || !creditedSeniorYear(season)
    || tree.milestones[0] >= season.year) return;
  const schedule = developmentScheduleOf(career, season.year);
  const change = DEVELOPMENT_SCHEDULES[schedule];
  const morale = change.morale && Number.isFinite(career.morale) ? move(career.morale, change.morale) - career.morale : 0;
  career.morale += morale;
  let partnerTrust = 0;
  if (change.partner && (career.hasRelationship || career.family?.isMarried) && career.phone && Array.isArray(career.phone.threads)) {
    const partner = career.phone.threads.find(thread => thread?.c === 'partner' && Number.isFinite(thread.rel));
    if (partner) {
      partnerTrust = move(partner.rel, change.partner) - partner.rel;
      if (partnerTrust) career.phone = { ...career.phone, threads: career.phone.threads.map(thread => thread === partner
        ? { ...partner, rel: partner.rel + partnerTrust } : thread) };
    }
  }
  season.development = { branch: tree.branch, rank: tree.milestones.length, schedule, morale, partnerTrust };
  if (tree.schedule?.year === season.year) {
    const earned = { ...tree };
    delete earned.schedule;
    career.developmentTree = earned;
  }
}
