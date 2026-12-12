import {
  CAF_2027_GROUP_FIXTURES, CAF_2027_GROUPS, CAF_2027_KNOCKOUT_WINDOWS,
  type Caf2027Club, type Caf2027Group, type Caf2027GroupFixture, type Caf2027Window,
} from '@/data/clubManagerCaf2027Fixtures';
import { keyedRng } from '@/lib/keyedRng';
import { shuffled } from '@/lib/keyedShuffle';
import { poissonGoals } from '@/lib/soccerInternational';

// Group tiebreakers and the knockout phase are in chapter III, articles 16–23.
// https://www.cafonline.com/media/5lcnnvja/caf-cl-regulations.pdf#page=8

interface CafScore extends Caf2027Window {
  home: Caf2027Club;
  away: Caf2027Club;
  homeGoals: number;
  awayGoals: number;
}

export interface CafGroupMatch extends CafScore, Caf2027GroupFixture {
  homeConduct: number;
  awayConduct: number;
}

interface CafStanding {
  club: Caf2027Club;
  points: number;
  goalDifference: number;
  goals: number;
  awayGoals: number;
  conduct: number;
}

type CafKnockoutStage = keyof typeof CAF_2027_KNOCKOUT_WINDOWS;
type CafDecider = 'aggregate' | 'away goals' | 'penalties';

interface CafKnockoutTie {
  stage: CafKnockoutStage;
  legs: [CafScore, CafScore];
  winner: Caf2027Club;
  decidedBy: CafDecider;
}

export interface Caf2027Record {
  version: 1;
  groupMatches: CafGroupMatch[];
  groups: Record<Caf2027Group, CafStanding[]>;
  knockout: CafKnockoutTie[];
  champion: Caf2027Club;
}

function standings(clubs: readonly Caf2027Club[], matches: readonly CafGroupMatch[]): CafStanding[] {
  const table = new Map(clubs.map(club => [club, { club, points: 0, goalDifference: 0, goals: 0, awayGoals: 0, conduct: 0 }]));
  for (const match of matches) {
    const home = table.get(match.home);
    const away = table.get(match.away);
    if (!home || !away) continue;
    const diff = match.homeGoals - match.awayGoals;
    home.points += diff > 0 ? 3 : diff === 0 ? 1 : 0;
    away.points += diff < 0 ? 3 : diff === 0 ? 1 : 0;
    home.goalDifference += diff;
    away.goalDifference -= diff;
    home.goals += match.homeGoals;
    away.goals += match.awayGoals;
    away.awayGoals += match.awayGoals;
    home.conduct += match.homeConduct;
    away.conduct += match.awayConduct;
  }
  return [...table.values()];
}

const points = (a: CafStanding, b: CafStanding) => b.points - a.points;
const difference = (a: CafStanding, b: CafStanding) => b.goalDifference - a.goalDifference;
const goals = (a: CafStanding, b: CafStanding) => b.goals - a.goals;
const awayGoals = (a: CafStanding, b: CafStanding) => b.awayGoals - a.awayGoals;
const conduct = (a: CafStanding, b: CafStanding) => a.conduct - b.conduct;

function tiedRows<T>(sorted: readonly T[], compare: (a: T, b: T) => number): T[][] {
  const ties: T[][] = [];
  for (const row of sorted) {
    const current = ties.at(-1);
    if (current && compare(current[0], row) === 0) current.push(row);
    else ties.push([row]);
  }
  return ties;
}

export function rankCafGroup(clubs: readonly Caf2027Club[], matches: readonly CafGroupMatch[], draw: () => number): CafStanding[] {
  const overall = standings(clubs, matches).sort(points);
  const lots = shuffled(clubs, draw);
  const drawOrder = (a: CafStanding, b: CafStanding) => lots.indexOf(a.club) - lots.indexOf(b.club);
  const compareHeadTwo = (a: CafStanding, b: CafStanding) => points(a, b) || difference(a, b) || awayGoals(a, b);
  const compareHeadMany = (a: CafStanding, b: CafStanding) => points(a, b) || difference(a, b) || goals(a, b) || awayGoals(a, b) || conduct(a, b);
  const compareOverall = (a: CafStanding, b: CafStanding) => difference(a, b) || goals(a, b) || conduct(a, b) || drawOrder(a, b);
  const compareOverallMany = (a: CafStanding, b: CafStanding) => difference(a, b) || goals(a, b) || awayGoals(a, b) || conduct(a, b) || drawOrder(a, b);

  return tiedRows(overall, points).flatMap(tied => {
    if (tied.length === 1) return tied;
    const byClub = new Map(tied.map(row => [row.club, row]));
    const mini = standings(tied.map(row => row.club), matches);
    if (tied.length === 2) return mini.sort((a, b) => compareHeadTwo(a, b) || compareOverall(byClub.get(a.club)!, byClub.get(b.club)!))
      .map(row => byClub.get(row.club)!);

    return tiedRows(mini.sort(compareHeadMany), compareHeadMany).flatMap(subset => {
      if (subset.length === 2) {
        const two = standings(subset.map(row => row.club), matches);
        return two.sort((a, b) => compareHeadMany(a, b) || compareOverallMany(byClub.get(a.club)!, byClub.get(b.club)!))
          .map(row => byClub.get(row.club)!);
      }
      return subset.map(row => byClub.get(row.club)!).sort(compareOverallMany);
    });
  });
}

export function decideCafTie([first, second]: [CafScore, CafScore], draw: () => number): Pick<CafKnockoutTie, 'winner' | 'decidedBy'> {
  const difference = first.homeGoals + second.awayGoals - first.awayGoals - second.homeGoals;
  const awayDifference = second.awayGoals - first.awayGoals;
  const decidedBy = difference ? 'aggregate' : awayDifference ? 'away goals' : 'penalties';
  const winningMargin = difference || awayDifference;
  const homeWins = winningMargin ? winningMargin > 0 : draw() < 0.5;
  return { winner: homeWins ? first.home : first.away, decidedBy };
}

export function simulateCaf2027(seed: string): Caf2027Record {
  const draw = keyedRng('club-manager-caf-champions-league|2026-27|' + seed);
  const score = (home: Caf2027Club, away: Caf2027Club, window: Caf2027Window): CafScore => ({
    start: window.start, end: window.end, home, away, homeGoals: poissonGoals(1.4, draw), awayGoals: poissonGoals(1.2, draw),
  });
  const disciplinaryPoints = () => poissonGoals(1.8, draw) + (draw() < 0.08 ? 3 : 0);
  const groupMatches = CAF_2027_GROUP_FIXTURES.map(fixture => ({
    ...fixture, ...score(fixture.home, fixture.away, fixture), homeConduct: disciplinaryPoints(), awayConduct: disciplinaryPoints(),
  }));
  const groups = {
    A: rankCafGroup(CAF_2027_GROUPS.A, groupMatches, draw),
    B: rankCafGroup(CAF_2027_GROUPS.B, groupMatches, draw),
    C: rankCafGroup(CAF_2027_GROUPS.C, groupMatches, draw),
    D: rankCafGroup(CAF_2027_GROUPS.D, groupMatches, draw),
  };
  const tables = Object.values(groups);
  // Uniform choice among the nine ways to place the four runners-up in other groups' ties.
  const runnersUp = [
    [1, 0, 3, 2], [1, 2, 3, 0], [1, 3, 0, 2], [2, 0, 3, 1], [2, 3, 0, 1],
    [2, 3, 1, 0], [3, 0, 1, 2], [3, 2, 0, 1], [3, 2, 1, 0],
  ];
  const opponents = runnersUp[Math.floor(draw() * runnersUp.length)];
  const play = (stage: CafKnockoutStage, firstHome: Caf2027Club, firstAway: Caf2027Club): CafKnockoutTie => {
    const [first, second] = CAF_2027_KNOCKOUT_WINDOWS[stage];
    const legs: [CafScore, CafScore] = [score(firstHome, firstAway, first), score(firstAway, firstHome, second)];
    return { stage, legs, ...decideCafTie(legs, draw) };
  };
  const quarters = shuffled(tables.map((rows, i) => ({ winner: rows[0].club, runner: tables[opponents[i]][1].club })), draw)
    .map(({ winner, runner }) => play('Quarter-final', runner, winner));
  const [q1, q2, q3, q4] = quarters.map(tie => tie.winner);
  const semiOne = play('Semi-final', ...shuffled([q1, q2], draw) as [Caf2027Club, Caf2027Club]);
  const semiTwo = play('Semi-final', ...shuffled([q3, q4], draw) as [Caf2027Club, Caf2027Club]);
  const final = play('Final', ...shuffled([semiOne.winner, semiTwo.winner], draw) as [Caf2027Club, Caf2027Club]);
  return { version: 1, groupMatches, groups, knockout: [...quarters, semiOne, semiTwo, final], champion: final.winner };
}
