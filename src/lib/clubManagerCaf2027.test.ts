import { describe, expect, it } from 'vitest';
import { CAF_2027_FINAL_WINDOW, CAF_2027_GROUP_FIXTURES, CAF_2027_GROUPS } from '@/data/clubManagerCaf2027Fixtures';
import { decideCafTie, rankCafGroup, simulateCaf2027, type CafGroupMatch } from '@/lib/clubManagerCaf2027';

const [esp, petro, nouadhibou, wiliete] = CAF_2027_GROUPS.A;
const groupMatch = (home: CafGroupMatch['home'], away: CafGroupMatch['away'], homeGoals: number, awayGoals: number,
  homeConduct = 0, awayConduct = 0): CafGroupMatch => ({
  home, away, homeGoals, awayGoals, group: 'A', round: 1, start: '2026-11-28', end: '2026-11-28', homeConduct, awayConduct,
});

describe('Club Manager 2026/27 African qualifier', () => {
  it('sets the published group positions, 48 listed home sides and fixture windows', () => {
    expect(CAF_2027_GROUP_FIXTURES).toHaveLength(48);
    expect(CAF_2027_GROUP_FIXTURES.filter(fixture => fixture.start === fixture.end)).toHaveLength(24);
    for (const [group, clubs] of Object.entries(CAF_2027_GROUPS)) {
      const schedule = CAF_2027_GROUP_FIXTURES.filter(fixture => fixture.group === group);
      expect(schedule).toHaveLength(12);
      expect(schedule.map(match => match.round)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
      const opponents = schedule.map(fixture => [fixture.home, fixture.away]);
      expect(opponents).toEqual([
        [clubs[0], clubs[3]], [clubs[1], clubs[2]], [clubs[2], clubs[0]], [clubs[3], clubs[1]],
        [clubs[3], clubs[2]], [clubs[0], clubs[1]], [clubs[2], clubs[3]], [clubs[1], clubs[0]],
        [clubs[3], clubs[0]], [clubs[2], clubs[1]], [clubs[0], clubs[2]], [clubs[1], clubs[3]],
      ]);
      expect(new Set(opponents.map(pair => pair.join('|'))).size).toBe(12);
    }
    expect(CAF_2027_GROUP_FIXTURES[0]).toMatchObject({ home: esp, away: wiliete, start: '2026-11-28', end: '2026-11-28' });
    expect(CAF_2027_GROUP_FIXTURES.find(fixture => fixture.home === 'MC Alger' && fixture.away === 'Zamalek SC'))
      .toMatchObject({ round: 2, start: '2026-12-04', end: '2026-12-04' });
    expect(CAF_2027_GROUP_FIXTURES.find(fixture => fixture.home === 'Pyramids FC' && fixture.away === 'Al Hilal Omdurman'))
      .toMatchObject({ round: 3, start: '2026-12-18', end: '2026-12-18' });
    expect(CAF_2027_GROUP_FIXTURES.at(-1)).toMatchObject({ home: 'Al Hilal Omdurman', away: 'MAS de Fès',
      start: '2027-01-22', end: '2027-01-24' });
  });

  it('honors the two-club and larger mini-table laws, including a second comparison within a subset', () => {
    const two = rankCafGroup(CAF_2027_GROUPS.A, [
      groupMatch(esp, petro, 2, 1), groupMatch(petro, esp, 1, 0),
      groupMatch(esp, nouadhibou, 4, 0), groupMatch(petro, wiliete, 1, 0),
    ], () => 0.5);
    expect(two.slice(0, 2).map(row => row.club)).toEqual([petro, esp]);
    expect(two.slice(0, 2).map(row => [row.points, row.goalDifference])).toEqual([[6, 1], [6, 4]]);

    const many = rankCafGroup(CAF_2027_GROUPS.A, [
      groupMatch(esp, petro, 2, 1), groupMatch(petro, esp, 1, 0),
      groupMatch(esp, nouadhibou, 1, 0), groupMatch(nouadhibou, esp, 3, 2),
      groupMatch(petro, nouadhibou, 2, 0), groupMatch(nouadhibou, petro, 3, 1),
    ], () => 0.5);
    expect(many.map(row => row.club)).toEqual([nouadhibou, petro, esp, wiliete]);
    expect(many.slice(0, 3).map(row => [row.points, row.goalDifference, row.goals, row.awayGoals]))
      .toEqual([[6, 0, 6, 0], [6, 0, 5, 2], [6, 0, 5, 2]]);

    const discipline = rankCafGroup(CAF_2027_GROUPS.A, [groupMatch(esp, petro, 0, 0, 4, 1)], () => 0.5);
    expect(discipline.slice(0, 2).map(row => row.club)).toEqual([petro, esp]);
  });

  it('settles two legs by aggregate, away goals and then penalties', () => {
    const noPenalties = () => { throw Error('a settled tie must not draw penalties'); };
    expect(decideCafTie([groupMatch(esp, petro, 2, 0), groupMatch(petro, esp, 1, 0)], noPenalties))
      .toEqual({ decidedBy: 'aggregate', winner: esp });
    expect(decideCafTie([groupMatch(esp, petro, 2, 1), groupMatch(petro, esp, 1, 0)], noPenalties))
      .toEqual({ decidedBy: 'away goals', winner: petro });
    expect(decideCafTie([groupMatch(esp, petro, 1, 0), groupMatch(petro, esp, 1, 0)], () => 0.7))
      .toEqual({ decidedBy: 'penalties', winner: petro });
  });

  it('holds the quarter-final draw to eligible opponents and reconciles the same dated champion on replay', () => {
    const fixtures = new Set();
    for (let seed = 0; seed < 64; seed++) {
      const save = simulateCaf2027(String(seed));
      expect(save.groupMatches).toHaveLength(48);
      expect(save.knockout).toHaveLength(7);
      const groups = Object.entries(save.groups);
      const quarters = save.knockout.slice(0, 4);
      expect(new Set(quarters.flatMap(tie => [tie.legs[0].away, tie.legs[0].home])).size).toBe(8);
      const quarterDraw = Object.values(save.groups).map(rows => {
        const tie = quarters.find(tie => tie.legs[0].away === rows[0].club)!;
        const other = groups.find(([, table]) => table[1].club === tie.legs[0].home)!;
        expect(other[1]).not.toBe(rows);
        return other[0];
      }).join('');
      fixtures.add(quarterDraw);
      const [q1, q2, q3, q4, sf1, sf2, final] = save.knockout;
      expect(new Set([sf1.legs[0].home, sf1.legs[0].away])).toEqual(new Set([q1.winner, q2.winner]));
      expect(new Set([sf2.legs[0].home, sf2.legs[0].away])).toEqual(new Set([q3.winner, q4.winner]));
      expect(new Set([final.legs[0].home, final.legs[0].away])).toEqual(new Set([sf1.winner, sf2.winner]));
      expect(save.champion).toBe(final.winner);
      expect(final.legs.map(({ start, end }) => ({ start, end }))).toEqual([CAF_2027_FINAL_WINDOW, CAF_2027_FINAL_WINDOW]);
      for (const tie of save.knockout) {
        const [first, second] = tie.legs;
        expect([first.home, first.away]).toEqual([second.away, second.home]);
        const traveled = first.awayGoals + second.awayGoals;
        if (tie.decidedBy === 'penalties') expect(traveled).toBe(first.awayGoals * 2);
      }
      expect(simulateCaf2027(String(seed))).toEqual(save);
    }
    expect(fixtures.size).toBe(9);
  });
});
