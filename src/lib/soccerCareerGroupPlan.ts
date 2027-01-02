import { keyedRng } from './keyedRng';
import { validCall, type PathCall } from './soccerEuropeanQualifying';

export type GroupPlan = { game: number; call: PathCall };
export const groupPlanLabels = { attack: 'Push up', balance: 'Stay balanced', contain: 'Track back' };

export function groupPlanSeal(edition: string, plans: GroupPlan[]) {
  return Math.floor(keyedRng(JSON.stringify(['group-plan-1', edition, plans]))() * 0x100000000).toString(36);
}

export function validGroupPlans(edition: string, plans: GroupPlan[], seal?: string, limit: 6 | 8 = 6) {
  if (!Array.isArray(plans) || !plans.length || plans.length > limit) return false;
  let last = 0;
  for (const plan of plans) {
    if (!plan || !Number.isInteger(plan.game) || plan.game <= last || plan.game > limit || !validCall(plan.call)) return false;
    last = plan.game;
  }
  return seal === groupPlanSeal(edition, plans);
}

// Keep the original match rolls for both teams and for every other fixture.
// A forward run creates one more chance each way. Tracking back can stop
// a goal at either end. Both choices use the same fixture-specific rolls.
export function planGroupScore(edition: string, plans: GroupPlan[]) {
  return (day: number, home: boolean, score: [number, number]): [number, number] => {
    const call = plans.find(plan => plan.game === day)?.call;
    if (!call || call === 'balance') return score;
    const rng = keyedRng(edition + '|group-plan-1|' + day);
    const ours = home ? 0 : 1;
    const theirs = 1 - ours;
    const result: [number, number] = [...score];
    if (call === 'attack') {
      if (rng() < 0.34) result[ours]++;
      if (rng() < 0.31) result[theirs]++;
    } else {
      if (rng() < 0.31 && result[ours]) result[ours]--;
      if (rng() < 0.34 && result[theirs]) result[theirs]--;
    }
    return result;
  };
}
