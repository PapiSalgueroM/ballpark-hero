import { keyedRng } from './keyedRng';

export type KillRead = 'point' | 'seam';
export type KillUnit = 'first' | 'second';
export interface KillBooking { reads: KillRead[]; coverage: KillRead }
export interface KillLine { unit: KillUnit; coverage: KillRead; shifts: number; clears: number; goalsAgainst: number }
type Season = { year: number; team: string; games: number; penaltyKill?: KillLine };
type Career = { name: string; pos: string; year: number; team: string; seasons: readonly Season[] };

export const KILL_LABEL = 'Penalty-kill audition';
export const killReadLabel = { point: 'Pressure the point', seam: 'Protect the seam' };
export const isKillWinger = (pos: string) => pos === 'LW' || pos === 'RW';
const isRead = (read: unknown): read is KillRead => read === 'point' || read === 'seam';
const opposite = (read: KillRead): KillRead => read === 'point' ? 'seam' : 'point';
const shiftsFor = (games: number, unit: KillUnit) => Math.floor(games / (unit === 'first' ? 2 : 3));

/** Our simulated practice unit changes its passing lane when the winger repeats the same read. */
export function killLook(c: Pick<Career, 'name' | 'team' | 'year'>, reads: readonly KillRead[]): KillRead {
  if (reads.length === 2 && reads[0] === reads[1]) return opposite(reads[1]);
  return keyedRng(JSON.stringify(['pk practice', c.name, c.team, c.year, reads.length]))() < 0.5 ? 'point' : 'seam';
}

export function killAuditionScore(c: Pick<Career, 'name' | 'team' | 'year'>, reads: readonly KillRead[]) {
  return reads.filter((read, index) => read === killLook(c, reads.slice(0, index))).length;
}

export function bookedKill(c: Pick<Career, 'name' | 'team' | 'year'>, booking?: KillBooking): booking is KillBooking {
  return !!booking && isRead(booking.coverage) && Array.isArray(booking.reads) && booking.reads.length === 3
    && [0, 1, 2].every(i => isRead(booking.reads[i])) && killAuditionScore(c, booking.reads) >= 2;
}

export function validKillLine(line: Season | undefined): line is Season & { penaltyKill: KillLine } {
  const kill = line?.penaltyKill;
  return !!line && !!kill && (kill.unit === 'first' || kill.unit === 'second') && isRead(kill.coverage)
    && Number.isSafeInteger(line.games) && line.games > 0 && line.games <= 84
    && kill.shifts === shiftsFor(line.games, kill.unit) && kill.shifts > 0
    && Number.isSafeInteger(kill.clears) && kill.clears >= 0 && Number.isSafeInteger(kill.goalsAgainst) && kill.goalsAgainst >= 0
    && kill.clears + kill.goalsAgainst === kill.shifts;
}

export function earnedKillRole(line: Season | undefined): boolean {
  return validKillLine(line) && line.penaltyKill.shifts >= 12 && line.penaltyKill.clears * 4 >= line.penaltyKill.shifts * 3;
}

export function retainedKillRole(c: Career): boolean {
  const last = c.seasons.at(-1);
  return isKillWinger(c.pos) && last?.year === c.year - 1 && last.team === c.team && earnedKillRole(last);
}

export function expectedKillLook(c: Career): KillRead {
  const last = c.seasons.at(-1);
  if (last?.year === c.year - 1 && last.team === c.team && validKillLine(last)) return opposite(last.penaltyKill.coverage);
  return keyedRng(JSON.stringify(['pk scouting', c.team, c.year]))() < 0.5 ? 'point' : 'seam';
}

export function playKillShifts(c: Career, booking: KillBooking, games: number, form: number): KillLine | undefined {
  const unit = retainedKillRole(c) ? 'first' : 'second';
  const shifts = shiftsFor(games, unit);
  if (!shifts) return;
  const scout = expectedKillLook(c);
  const rng = keyedRng(JSON.stringify(['pk season', c.name, c.team, c.year]));
  const skill = Math.max(-0.06, Math.min(0.06, (form - 75) * 0.003));
  let clears = 0;
  for (let shift = 0; shift < shifts; shift++) {
    const look = rng() < 0.75 ? scout : opposite(scout);
    if (rng() < (look === booking.coverage ? 0.91 : 0.54) + skill) clears++;
  }
  return { unit, coverage: booking.coverage, shifts, clears, goalsAgainst: shifts - clears };
}

/** Offer amounts are stored in tenths of a million. */
export function killRetentionSalary(salary: number): number {
  return (Math.round(salary * 10) + Math.max(1, Math.round(salary * 0.5))) / 10;
}
