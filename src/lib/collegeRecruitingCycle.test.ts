import { describe, expect, it } from 'vitest';
import { CFB_RECRUITING, CBB_RECRUITING, type ProgramPitchContext, type RecruitingSchool } from './collegeRecruiting';
import { advanceCollegeRecruiting, beginCollegePortal, createCollegeRecruiting, finishCollegeRecruiting, readCollegeRecruiting } from './collegeRecruitingCycle';

const schools: RecruitingSchool[] = [
  { id: 'A', prestige: 90, state: 'OH' }, { id: 'B', prestige: 85, state: 'MI' },
  { id: 'C', prestige: 84, state: 'FL' }, { id: 'D', prestige: 77, state: 'TX' },
];
const program: ProgramPitchContext = { schoolId: 'A', prestige: 90, state: 'OH', winPct: 0.8, coachYears: 3, openSpots: {}, nilPot: 70 };
const genName = () => 'Fictional Prospect';

describe.each([CFB_RECRUITING, CBB_RECRUITING])('$sport season recruiting', sport => {
  it('carries one NIL budget through two signing days and keeps the decision fixed on reload', () => {
    let cycle = createCollegeRecruiting(sport, schools, program, 2027, 'week seed', genName);
    const initial = JSON.stringify(cycle);
    const player = cycle.highSchool.recruits[0];
    const decisions = [{ kind: 'nil' as const, recruitId: player.id, amount: 20 }];
    const step = () => advanceCollegeRecruiting(sport, cycle, decisions, program, { home: false, won: false }, schools);
    const next = step();
    expect(next).toEqual(step());
    expect(JSON.stringify(cycle)).toBe(initial);
    expect(next?.highSchool.nilLeft).toBe(50);
    cycle = readCollegeRecruiting(JSON.parse(JSON.stringify(next)), sport, 'A', 2027)!;
    expect(cycle.highSchool.recruits[0].nilOffer).toBe(20);
    expect(readCollegeRecruiting(cycle, sport, 'B', 2027)).toBeNull();
    expect(beginCollegePortal(sport, cycle, [], [], schools, program, genName)).toBeNull();
    expect(finishCollegeRecruiting(cycle)).toBeNull();

    while (!cycle.highSchool.done) {
      const number = cycle.highSchool.week;
      cycle = advanceCollegeRecruiting(sport, cycle, [], program, { home: false, won: false }, schools)!;
      expect(cycle.highSchool.week).toBe(number + 1);
    }
    expect(cycle.highSchool.nilLeft + cycle.highSchool.nilPaid).toBe(70);
    const handled = beginCollegePortal(sport, cycle, [{ id: 'keep', name: 'Fictional Returner', pos: sport.positions[0], ovr: 79, cls: 'SO', starter: false }], ['keep'], schools, program, genName)!;
    expect(handled.portal?.nilLeft).toBe(cycle.highSchool.nilLeft);
    expect(handled.retained).toEqual(['keep']);
    expect(handled.lost).toEqual([]);
    expect(new Set([...handled.highSchool.recruits, ...handled.portal!.recruits].map(p => p.id)).size).toBe(sport.boardSize + sport.portalSize);
    cycle = handled;
    while (!cycle.portal?.done) cycle = advanceCollegeRecruiting(sport, cycle, [], program, { home: false, won: false }, schools)!;
    const settled = finishCollegeRecruiting(cycle)!;
    expect(settled.budgetLeft + settled.paid).toBe(70);
    expect(settled.signings.filter(entry => entry.player.signedWith === 'A').reduce((sum, entry) => sum + entry.player.nilOffer, 0)).toBe(settled.paid);
    expect(settled.signings.every(entry => schools.some(school => school.id === entry.player.signedWith))).toBe(true);
    expect(advanceCollegeRecruiting(sport, cycle, [], program, { home: false, won: false }, schools)).toBeNull();
    expect(readCollegeRecruiting(cycle, sport, 'A', 2027)).toEqual(cycle);
  });
});
