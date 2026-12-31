import { describe, expect, it } from 'vitest';
import { activePlan, planKey, readPlan, salaryDelta, togglePlan } from './tradeShortlist';
import { compareTargets, rankedDeals, type TargetDeal } from './tradeTargets';

const player = (id: string) => ({ id, name: 'Smith', pos: 'G', age: 23, ovr: 83, salary: 4, years: 2 });
const row = (id: string) => ({ teamId: 'north', player: player(id) });
const deal = (id: string, gain: number, room: number, sweeten = false): TargetDeal => {
  const side = { before: { room: 10, payroll: 70 }, after: { room, payroll: 80 - room } };
  return {
    outgoing: player('out' + id),
    offer: {
      teamId: 'north', playerId: id, playerName: 'Smith', playerPos: 'G', playerAge: 23, playerOvr: 83,
      playerSalary: 14 - room, playerYears: 2, gain, sweeten, finances: { mine: side, partner: side },
      depth: [{ position: 'G', slots: 1, before: [80], after: [83] }],
    },
  };
};

describe('Trade shortlist and protected roster', () => {
  it('bounds and deduplicates browser data and separates clubs and leagues', () => {
    for (const input of [null, undefined, '{', 'null', '{}', '{"protected":"p1","targets":42}']) {
      expect(readPlan(input)).toEqual({ targets: [], protected: [] });
    }
    const plan = readPlan('{"targets":[null,2,"","a","b","a","c","d"],"protected":["p","p",false]}');
    expect(plan).toEqual({ targets: ['a', 'b', 'c'], protected: ['p'] });
    expect(togglePlan(plan, 'targets', 'd')).toBe(plan);
    expect(togglePlan(togglePlan(plan, 'targets', 'a'), 'targets', 'd').targets).toEqual(['b','c','d']);
    expect(planKey('nba', 'A')).not.toBe(planKey('nba', 'B'));
    expect(planKey('nba', 'A')).not.toBe(planKey('nfl', 'A'));
  });

  it('tracks current affiliations by ID and drops departed, acquired and inactive players', () => {
    const plan = { targets: ['a', 'b', 'c'], protected: ['p', 'gone'] };
    const mine = [player('p'), player('b')];
    const moved = { teamId: 'south', player: { ...player('a'), salary: 9 } };
    const after = activePlan(plan, [row('other'), moved], mine);
    expect(after.targets).toEqual([moved]);
    expect(after.eligible).toEqual([mine[1]]);
    expect(after.plan).toEqual({ targets: ['a'], protected: ['p'] });
    expect(activePlan(plan, [row('new')], [player('new2')]).plan).toEqual(readPlan(null));
  });

  it('reranks accepted packages within and across targets without losing rejected alternatives', () => {
    const a = deal('a', 9, 3, true), b = deal('b', -1, 12), alt = deal('a', 0, 8);
    alt.offer.depth![0].after = [];
    b.offer.depth![0].before = [60];
    const rows = [{ row: row('none'), deals: [] }, { row: row('a'), deals: [a, alt] }, { row: row('b'), deals: [b] }];
    const before = JSON.stringify(rows);
    expect(compareTargets(rows, 'value', false, false)[0].best).toBe(a);
    expect(compareTargets(rows, 'lineup', false, false)[0].best).toBe(b);
    expect(compareTargets(rows, 'room', false, false)[0].best).toBe(b);
    expect(compareTargets(rows, 'value', true, false)[0].best).toBe(alt);
    const safe = compareTargets(rows, 'value', true, true);
    expect(safe.map(r => [r.row.player.id, r.count, r.total])).toEqual([['b', 1, 1], ['none', 0, 0], ['a', 0, 2]]);
    expect(JSON.stringify(rows)).toBe(before);
  });

  it('uses full commitments including exercised NFL options and sorts unknown costs last', () => {
    const short = deal('short', 1, 9), option = deal('option', 2, 12), unknown = deal('unknown', 90, 13);
    short.offer.playerYears = 1;
    short.outgoing.fifthYearOption = { season: 2028, salary: 1.35 };
    option.offer.optionSalary = 10;
    unknown.offer.playerYears = undefined;
    expect(salaryDelta(short)).toBe(-4.35);
    expect(salaryDelta(option)).toBe(6);
    expect(salaryDelta(unknown)).toBeNull();
    expect(rankedDeals([unknown, option, short], 'cost', false, false)).toEqual([short, option, unknown]);
    const rows = [option, short].map(d => ({ row: row(d.offer.playerId), deals: [d] }));
    expect(compareTargets(rows, 'cost', false, false)[0].best).toBe(short);
  });
});
