import { describe, expect, it } from 'vitest';
import { YOUTH_WORLD_CUPS_2025 } from '@/data/soccerYouthWorldCup2025';
import { youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const [u20, u17] = YOUTH_WORLD_CUPS_2025;

function fixtureResults(edition: typeof u20, level = false) {
  const teams = edition.groups.flatMap(group => group.teams);
  return youthWorldCupGroupFixtures(edition).map(({ id, group, home, away }) => {
    const chart = edition.groups.find(entry => entry.id === group)!.teams;
    return {
      id,
      homeGoals: level ? 0 : 3 - chart.indexOf(home),
      awayGoals: level ? 0 : 3 - chart.indexOf(away),
      homeConduct: level ? 0 : teams.indexOf(home),
      awayConduct: level ? 0 : teams.indexOf(away),
    };
  });
}

describe('2025 youth World Cup group ranking', () => {
  it.each([u20, u17])('derives places and qualifying thirds from all %s group results', edition => {
    const results = fixtureResults(edition);
    const ranked = settleYouthWorldCupGroups(edition.id, results)!;
    expect(ranked.groupFinishes.map(finish => finish.teams)).toEqual(edition.groups.map(group => group.teams));
    expect(ranked.bestThirdGroups).toEqual(edition.groups.slice(0, edition.bestThirdPlaces).map(group => group.id));
    expect(ranked.tables[0].rows[0]).toMatchObject({ nation: edition.groups[0].teams[0], points: 9, wins: 3, goalDifference: 6 });
    if (ranked.editionId === 'u17-2025') {
      expect(ranked.rankedWinners.map(row => row.group)).toEqual(edition.groups.map(group => group.id));
      expect(ranked.rankedRunnersUp.map(row => row.group)).toEqual(edition.groups.map(group => group.id));
      expect(ranked.rankedThirds).toHaveLength(8);
    }
  });

  it('keeps the whole three-team mini-table before using total goals and conduct', () => {
    const results = fixtureResults(u20);
    // Published Group A scorelines and verified total conduct deductions for Chile (5) and Egypt (7).
    // https://www.rsssf.org/tablesw/wyc2025.html
    // https://www.fifa.com/en/tournaments/mens/u20worldcup/chile-2025/articles/high-drama-as-chile-ukraine-and-paraguay-progress
    const groupScores = [
      [2, 1, 1, 0], [2, 0, 0, 3], [0, 2, 1, 0],
      [1, 2, 2, 0], [2, 1, 2, 3], [0, 3, 0, 0],
    ];
    for (const [i, [homeGoals, awayGoals, homeConduct, awayConduct]] of groupScores.entries()) {
      Object.assign(results[i], { homeGoals, awayGoals, homeConduct, awayConduct });
    }
    const settled = settleYouthWorldCupGroups(u20.id, results)!;
    expect(settled.groupFinishes[0].teams).toEqual(['Japan', 'Chile', 'Egypt', 'New Zealand']);
    expect(settled.tables[0].rows.map(row => [row.nation, row.points, row.goalDifference, row.conduct])).toEqual([
      ['Japan', 9, 7, 0], ['Chile', 3, -2, 5], ['Egypt', 3, -2, 7], ['New Zealand', 3, -3, 0],
    ]);
    // Reversing the conduct advantage changes the two tied positions and no other place.
    results[4].awayConduct = 6;
    expect(settleYouthWorldCupGroups(u20.id, results)?.groupFinishes[0].teams)
      .toEqual(['Japan', 'Egypt', 'Chile', 'New Zealand']);
  });

  it('uses the head-to-head result before all-group goal difference', () => {
    const results = fixtureResults(u20);
    const groupScores = [[2, 0], [0, 5], [0, 1], [0, 2], [0, 1], [4, 0]];
    for (const [index, [homeGoals, awayGoals]] of groupScores.entries()) Object.assign(results[index], { homeGoals, awayGoals });
    // Chile and New Zealand both have six points. Chile beat New Zealand here and
    // advances above them even though goal difference favors New Zealand.
    const tied = settleYouthWorldCupGroups(u20.id, results)!;
    const [chile, newZealand] = tied.tables[0].rows.filter(row => row.nation === 'Chile' || row.nation === 'New Zealand');
    expect(chile).toMatchObject({ nation: 'Chile', points: 6 });
    expect(newZealand).toMatchObject({ nation: 'New Zealand', points: 6 });
    expect(chile.goalDifference).toBeLessThan(newZealand.goalDifference);
  });

  it('requires a real draw of lots for a final tie and refuses malformed fixture receipts', () => {
    const results = fixtureResults(u17, true);
    const lots = u17.groups.flatMap(group => [...group.teams].reverse()).reverse();
    expect(settleYouthWorldCupGroups(u17.id, results)).toBeNull();
    const settled = settleYouthWorldCupGroups(u17.id, results, lots)!;
    expect(settled.groupFinishes[0].teams).toEqual([...u17.groups[0].teams]);
    expect(settled.bestThirdGroups).toEqual(u17.groups.slice(4).map(group => group.id).reverse());
    const reversed = settleYouthWorldCupGroups(u17.id, results, [...lots].reverse())!;
    expect(reversed.groupFinishes[0].teams).toEqual([...u17.groups[0].teams].reverse());
    expect(settleYouthWorldCupGroups(u17.id, results, [...lots, 'Retired association'])).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, results, [...lots, lots[0]])).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, results.slice(1), lots)).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, [results[1], ...results.slice(1)], lots)).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, [{ ...results[0], homeConduct: -1 }, ...results.slice(1)], lots)).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, [{ ...results[0], awayGoals: 1.5 }, ...results.slice(1)], lots)).toBeNull();
    expect(settleYouthWorldCupGroups(u17.id, [Object.assign({ ...results[0] }, {
      group: 'F', home: 'Brazil', away: 'France',
    }), ...results.slice(1)], lots)).toEqual(settled);
  });
});
