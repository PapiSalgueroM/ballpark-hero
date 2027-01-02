import { describe, expect, it } from 'vitest';
import { clubWorldCup2025Campaign, readClubWorldCup } from '@/lib/soccerClubWorldCup';
import { recordedClubWorldTotals, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { competitionCareer, cupSeason } from './fixtures/soccerSeasonCompetitions1173';

const form = { overall: 90, lastGoals: 20, lastRating: 8, position: 'ST', isCaptain: false, age: 25 } as const;
function season(club = 'Chelsea') {
  const cup = clubWorldCup2025Campaign(club, 'test-23', () => 3, form, 1, 'events')!;
  const row = { ...cupSeason, year: 2024, club: club.toLowerCase(), clubWorldCup: cup };
  const competition = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'club-world-cup')!;
  return { row, cup, competition, steps: (index: number) => savedCupSteps(competitionCareer, row, competition, index) };
}

describe('2025 Club World Cup attempts', () => {
  it('swaps both team columns for the away club and never shows future attempts', () => {
    const away = season(), home = season('Flamengo');
    const before = JSON.stringify(away.row);
    const first = away.steps(0);
    const other = home.steps(home.cup.matches.findIndex(m => m.away === 'Chelsea'));
    expect(first[0].attempts).toEqual({ shots: [0, 0], onTarget: [0, 0], blocks: [0, 0], saves: [0, 0] });
    expect(first.at(-1)).toMatchObject({ label: 'Full-time', score: [1, 1] });
    expect(first.length).toBe(other.length);
    for (const [i, step] of first.entries()) {
      expect(other[i].label).toBe(step.label);
      expect(other[i].score).toEqual([...step.score].reverse());
      for (const key of ['shots', 'onTarget', 'blocks', 'saves'] as const)
        expect(other[i].attempts![key]).toEqual([...step.attempts![key]].reverse());
    }
    expect(JSON.stringify(away.row)).toBe(before);
    expect(away.steps(0)).toEqual(first);
    away.competition.matches[0].goalsFor = 99;
    expect(away.steps(0)).toEqual([]);
  });

  it('credits the keeper and blocker on the defending team, even at the period boundary', () => {
    const { cup, steps } = season();
    const match = cup.matches[4];
    expect(match.home).toBe('Palmeiras');
    expect(match.penalties).toBe('Chelsea');
    const log = match.attempts!;
    log.shots = [[45, 1, 'save'], [46, 0, 'block'], [90, 0, 'save'], [91, 1, 'wide'], [105, 1, 'block'], [120, 0, 'save']];
    log.count = log.shots.length;
    const list = steps(4);
    expect(list.find(s => s.label === 'Half-time')?.attempts).toEqual({
      shots: [1, 0], onTarget: [1, 0], blocks: [0, 0], saves: [0, 1],
    });
    expect(list.find(s => s.label === '90 minutes')?.attempts).toEqual({
      shots: [1, 2], onTarget: [1, 1], blocks: [1, 0], saves: [1, 1],
    });
    expect(list.find(s => s.label === 'Extra time · Half-time')?.attempts?.blocks).toEqual([1, 1]);
    expect(list.find(s => s.label === 'After extra time')?.attempts).toEqual({
      shots: [3, 3], onTarget: [1, 2], blocks: [1, 1], saves: [2, 1],
    });
    expect(list.at(-1)?.detail).toBe('Chelsea won on penalties.');
    expect(list.filter(s => s.shootout).every(s => !s.attempts)).toBe(true);
  });

  it('assigns goals and assists once, only to team goals the player took part in', () => {
    const { cup, steps } = season();
    const actions = steps(3);
    const scorer = actions.filter(s => s.detail?.includes('You scored'));
    const assist = actions.filter(s => s.detail?.includes('Your assist'));
    expect(scorer).toHaveLength(1);
    expect(assist).toHaveLength(1);
    expect(scorer[0].label).not.toBe(assist[0].label);
    expect(scorer[0].detail).toBe('Chelsea · You scored');
    expect(assist[0].detail).toBe('Chelsea · Your assist');
    const record = cup.matches[3].attempts!;
    record.assists = record.goals.slice();
    expect(steps(3)).toEqual([]);
    record.assists = [record.shots.find(([, side, kind]) => side === 1 && kind === 'goal')![0]];
    expect(steps(3)).toEqual([]);
  });

  it('checks each period, not just the 120 minute total', () => {
    const { cup, row, competition, steps } = season();
    const match = cup.matches[4];
    Object.assign(match, { homeGoals: 1, awayGoals: 1 });
    expect(steps(4)).toEqual([]); // The competition still displays the original 0-0.
    Object.assign(competition.matches[4], { goalsFor: 1, goalsAgainst: 1 });
    const log = match.attempts!;
    log.shots = [[12, 1, 'goal'], [54, 0, 'goal'], [111, 1, 'save']];
    log.count = 3;
    expect(steps(4)[0].label).toBe('Kickoff');
    log.shots = [[12, 1, 'save'], [93, 1, 'goal'], [111, 0, 'goal']];
    expect(readClubWorldCup(row)).toBe(cup);
    expect(steps(4)[0].label).toBe('90 minutes');
    expect(steps(4).at(-1)?.detail).toBe('Chelsea won on penalties.');
  });

  it('ignores incomplete and damaged records without erasing other results or producing a zero total', () => {
    const { cup, row, steps } = season();
    expect(recordedClubWorldTotals(row)).toMatchObject({ games: 6, goals: 10 });
    const log = cup.matches[0].attempts!;
    for (const invalid of [null, {}, { ...log, v: 2 }, { ...log, fixture: 'Other' }, { ...log, shots: log.shots.slice(1) },
      { ...log, shots: Array(121).fill([1, 0, 'save']), count: 121 }, cup.matches[1].attempts]) {
      Object.assign(cup.matches[0], { attempts: invalid });
      expect(steps(0)).toEqual([]);
      expect(recordedClubWorldTotals(row)).toMatchObject({ games: 5, goals: 9 });
    }
    for (const bad of [null, [0, 0, 'goal'], [1, 2, 'wide'], [1, 1, 'penalty'], [91, 0, 'save'], log.shots[1]]) {
      Object.assign(cup.matches[0], { attempts: { ...log, shots: [bad, ...log.shots.slice(1)] } });
      expect(steps(0)).toEqual([]);
    }
    for (const game of cup.matches) delete game.attempts;
    expect(recordedClubWorldTotals(row)).toBeNull();
    expect(steps(0)).toEqual([]);
    expect(steps(4).some(step => step.shootout)).toBe(true);
    expect(readClubWorldCup(row)).toBe(cup);
  });
});
