import { describe, expect, it } from 'vitest';
import { planForLeg, tiePlanSeal, validTiePlans, type TiePlan } from '@/lib/soccerCareerTiePlan';

const first: TiePlan = { round: 'PO', home: true, leg: 1, opponent: 'Chelsea', call: 'attack' };
const second: TiePlan = { ...first, home: false, leg: 2, call: 'contain' };
const last: TiePlan = { ...second, round: 'SF', opponent: 'Inter Milan' };
const plans = [first, second, last];
const edition = '2025-test';

describe('two-leg plans', () => {
  it('keeps the calls separate across rounds, return legs and ground changes', () => {
    expect(planForLeg(plans, first)).toEqual(first);
    expect(planForLeg(plans, second)).toEqual(second);
    expect(planForLeg(plans, last)).toEqual(last);
    expect(planForLeg(plans, { ...second, home: true })).toBeUndefined();
    expect(planForLeg(plans, { ...second, round: 'QF' })).toBeUndefined();
    expect(planForLeg(plans, { ...first, opponent: 'Fulham' })).toBeUndefined();
    expect(planForLeg(undefined, first)).toBeUndefined();
  });

  it('accepts skipped dates and protects the actual calls and edition across a reload', () => {
    const seal = tiePlanSeal(edition, plans);
    expect(validTiePlans(edition, JSON.parse(JSON.stringify(plans)), seal)).toBe(true);
    expect(validTiePlans(edition, [second], tiePlanSeal(edition, [second]))).toBe(true);
    expect(validTiePlans(edition + '-other', plans, seal)).toBe(false);
    expect(validTiePlans(edition, plans, undefined)).toBe(false);
    expect(validTiePlans(edition, [first, { ...second, call: 'attack' }, last], seal)).toBe(false);
    expect(validTiePlans(edition, [first, last], seal)).toBe(false);
  });

  it('rejects out-of-order calls, duplicate legs and invalid fixtures even with matching markers', () => {
    for (const sample of [[], [null], [first, first], [second, first], [last, second],
      [{ ...first, round: 'Final' }], [{ ...first, leg: 3 }], [{ ...first, call: 'unknown' }],
      [{ ...first, home: 0 }], [{ ...first, opponent: ' ' }]]) {
      const input = sample as TiePlan[];
      expect(validTiePlans(edition, input, tiePlanSeal(edition, input))).toBe(false);
    }
  });
});
