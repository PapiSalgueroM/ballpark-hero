import type { CareerState, SeasonRecord } from './soccerCareerEngine';

export type DevelopmentBranch = 'specialist' | 'team';
export type DevelopmentSchedule = 'extra' | 'regular' | 'personal';
type Metric = 'goals' | 'assists' | 'cleanSheets';

export interface CareerDevelopment {
  version: 1;
  branch: DevelopmentBranch;
  milestones: number[];
  move?: { year: number; slot: MoveSlot };
  schedule?: { year: number; id: DevelopmentSchedule };
}

export interface DevelopmentSeasonRecord {
  move?: { slot: MoveSlot; xp: number; rank: number };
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

export type MoveSlot = 0 | 1 | 2;
const keeperMoves = ['Close the angle', 'Command the six-yard box', 'Direct the back line'];
const defenderMoves = ['Recovery tackle', 'Overlap and cut back', 'Read the offside line'];
const midfieldMoves = ['Arrive at the far post', 'Slide a pass between lines', 'Escape the press'];
const forwardMoves = ['First-time finish', 'Draw a centre-back out', 'Play with your back to goal'];

export function signatureMoves(career: CareerState, year = yearOf(career) + 1) {
  const tree = readCareerDevelopment(career);
  if (!tree) return [];
  const role = developmentBranches(career.position);
  const names = role === KEEPER ? keeperMoves : role === DEFENDER ? defenderMoves : role === MIDFIELDER ? midfieldMoves : forwardMoves;
  const selected = tree.move?.year === year ? tree.move?.slot : undefined;
  return ([0, 1, 2] as const).map(slot => {
    const xp = career.seasons.reduce((total, s) => {
      const record = s.development?.move;
      return total + (s.year < year && record?.slot === slot && [1, 2, 3].includes(record.xp) ? record.xp : 0);
    }, 0);
    const rank = xp >= 6 ? 3 : xp >= 2 ? 2 : 1;
    const percent = slot === 2 ? 0 : (role === KEEPER && slot === 1 ? 2 : 3) * rank;
    const metric: Metric = role === KEEPER || (slot === 0 && role === DEFENDER) ? 'cleanSheets' : slot === 0 ? 'goals' : 'assists';
    const rating = slot === 2 ? rank * 0.06 : metric === 'cleanSheets' ? rank * (slot === 1 ? 0.04 : 0.03) : 0;
    const injury = slot === 2 ? -0.01 * rank : slot === 0 ? 0.01 : 0;
    return { slot, name: names[slot], xp, rank, percent, metric, rating, injury, selected: selected === slot };
  });
}

export function selectSignatureMove(career: CareerState, slot: MoveSlot) {
  const tree = readCareerDevelopment(career);
  if (!tree || !canChoose(career) || ![0, 1, 2].includes(slot)) return career;
  const year = yearOf(career) + 1;
  const off = tree.move?.year === year && tree.move.slot === slot;
  return { ...career, developmentTree: { ...tree, move: off ? undefined : { year, slot } } };
}

const NEUTRAL = { goalMult: 1, assistMult: 1, cleanSheetMult: 1, ratingDelta: 0, injuryDelta: 0 };
export function careerDevelopmentEffects(career: CareerState) {
  const tree = readCareerDevelopment(career);
  if (!tree) return NEUTRAL;
  const effect = developmentTrait(career.position, tree.branch, tree.milestones.length, developmentScheduleOf(career));
  const move = signatureMoves(career).find(m => m.selected);
  const factor = (metric: Metric) => 1 + ((effect.metric === metric ? effect.percent : 0) + (move?.metric === metric ? move.percent : 0)) / 100;
  return {
    goalMult: factor('goals'),
    assistMult: factor('assists'),
    cleanSheetMult: factor('cleanSheets'),
    ratingDelta: effect.rating + (move?.rating ?? 0), injuryDelta: effect.injury + (move?.injury ?? 0),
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
  const chosen = signatureMoves(career, season.year).find(m => m.selected);
  if (chosen) {
    const xp = 1 + Number(season.apps >= 20) + Number(season.apps >= 35);
    season.development.move = { slot: chosen.slot, xp, rank: chosen.rank };
  }
  if (tree.schedule?.year === season.year || chosen) {
    const earned = { ...tree };
    if (chosen) delete earned.move;
    if (tree.schedule?.year === season.year) delete earned.schedule;
    career.developmentTree = earned;
  }
}
