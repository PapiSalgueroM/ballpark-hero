import { salarySchedule, type FinderPlayer } from './tradeFinder';
import type { TargetDeal, TargetRow } from './tradeTargets';

export const targetLimit = 3;
export type TradePlan = { targets: string[]; protected: string[] };
export const planKey = (saveKey: string, club: string) => 'trade-plan-v1:' + saveKey + ':' + club;

// Persist only references. Names, contracts, affiliations and trade eligibility
// always come from the current active rosters, including after a job change.
export function readPlan(bytes: string | null | undefined): TradePlan {
  try {
    const value = JSON.parse(bytes ?? 'null');
    const ids = (list: unknown) => Array.isArray(list)
      ? [...new Set(list.filter((id): id is string => typeof id === 'string' && !!id))] : [];
    return { targets: ids(value?.targets).slice(0, targetLimit), protected: ids(value?.protected) };
  } catch {
    return { targets: [], protected: [] };
  }
}

export function activePlan(plan: TradePlan, rows: TargetRow[], mine: readonly FinderPlayer[]) {
  const available = new Map(rows.map(row => [row.player.id, row]));
  const targets = plan.targets.map(id => available.get(id)).filter((row): row is TargetRow => !!row);
  const protectedIds = plan.protected.filter(id => mine.some(player => player.id === id));
  return {
    targets,
    plan: { targets: targets.map(row => row.player.id), protected: protectedIds },
    eligible: mine.filter(p => !protectedIds.includes(p.id)),
  };
}

export function togglePlan(plan: TradePlan, list: keyof TradePlan, id: string): TradePlan {
  const ids = plan[list];
  if (ids.includes(id)) return { ...plan, [list]: ids.filter(item => item !== id) };
  if (list === 'targets' && ids.length >= targetLimit) return plan;
  return { ...plan, [list]: [...ids, id] };
}

export function salaryDelta({ outgoing, offer }: TargetDeal) {
  const sent = salarySchedule(outgoing.salary, outgoing.years, outgoing.fifthYearOption?.salary);
  const received = salarySchedule(offer.playerSalary, offer.playerYears, offer.optionSalary);
  return sent && received ? Math.round((received.total - sent.total) * 100) / 100 : null;
}
