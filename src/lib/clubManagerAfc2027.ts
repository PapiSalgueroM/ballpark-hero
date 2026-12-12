import {
  AFC_2027_FINALS_WINDOW, AFC_2027_FIXTURES, AFC_2027_ROUND_OF_16_WINDOWS,
  type Afc2027Club, type Afc2027Fixture, type Afc2027Region, type Afc2027Window,
} from '@/data/clubManagerAfc2027Fixtures';
import { keyedRng } from '@/lib/keyedRng';
import { shuffled } from '@/lib/keyedShuffle';
import { poissonGoals } from '@/lib/soccerInternational';

// The expanded edition follows articles 8 to 10 in the amended April regulations.
// https://assets.the-afc.com/downloads/tournament-regulations/Amended-ACL-Elite-26-27-Competition-Regulations-Apr28upd.pdf
export interface AfcLeagueMatch extends Afc2027Fixture {
  homeGoals: number;
  awayGoals: number;
  homeConduct: number;
  awayConduct: number;
}

interface AfcStanding {
  club: Afc2027Club;
  points: number;
  goals: number;
  goalDifference: number;
  wins: number;
  conduct: number;
}

interface AfcLeagueShootout {
  date: string;
  home: Afc2027Club;
  away: Afc2027Club;
  winner: Afc2027Club;
}

interface AfcLeagueResult {
  table: AfcStanding[];
  shootouts: AfcLeagueShootout[];
}

export interface AfcKnockoutMatch extends Afc2027Window {
  home: Afc2027Club;
  away: Afc2027Club;
  homeGoals: number;
  awayGoals: number;
}

interface AfcKnockoutTie {
  stage: 'Round of 16' | 'Quarter-final' | 'Semi-final' | 'Final';
  legs: AfcKnockoutMatch[];
  winner: Afc2027Club;
  decidedBy: 'aggregate' | 'full time' | 'extra time' | 'penalties';
}

export interface Afc2027Record {
  version: 1;
  leagueMatches: AfcLeagueMatch[];
  regions: Record<Afc2027Region, AfcLeagueResult>;
  knockout: AfcKnockoutTie[];
  champion: Afc2027Club;
}

const compareSporting = (a: AfcStanding, b: AfcStanding) => b.points - a.points || b.goalDifference - a.goalDifference || b.goals - a.goals || b.wins - a.wins;

export function rankAfcLeague(clubs: readonly Afc2027Club[], matches: readonly AfcLeagueMatch[], draw: () => number): AfcLeagueResult {
  const standings = new Map(clubs.map(club => [club, { club, points: 0, goals: 0, goalDifference: 0, wins: 0, conduct: 0 }]));
  for (const match of matches) {
    const home = standings.get(match.home)!;
    const away = standings.get(match.away)!;
    const difference = match.homeGoals - match.awayGoals;
    home.points += difference > 0 ? 3 : difference === 0 ? 1 : 0;
    away.points += difference < 0 ? 3 : difference === 0 ? 1 : 0;
    home.goals += match.homeGoals;
    away.goals += match.awayGoals;
    home.goalDifference += difference;
    away.goalDifference -= difference;
    home.wins += Number(difference > 0);
    away.wins += Number(difference < 0);
    home.conduct += match.homeConduct;
    away.conduct += match.awayConduct;
  }
  const sporting = [...standings.values()].sort(compareSporting);
  const lots = shuffled(clubs, draw);
  const shootouts: AfcLeagueShootout[] = [];
  const table: AfcStanding[] = [];
  const lastRound = Math.max(...matches.map(match => match.round));
  for (let end = 0; end < sporting.length;) {
    const start = end++;
    while (end < sporting.length && compareSporting(sporting[start], sporting[end]) === 0) end++;
    const tied = sporting.slice(start, end);
    // The on-field tiebreak applies only to an exact pair in their final fixture.
    const last = tied.length === 2 ? matches.find(match => match.round === lastRound
      && tied.some(row => row.club === match.home) && tied.some(row => row.club === match.away)) : undefined;
    if (last) {
      const winner = draw() < 0.5 ? last.home : last.away;
      shootouts.push({ date: last.date, home: last.home, away: last.away, winner });
      tied.sort((a, b) => Number(b.club === winner) - Number(a.club === winner));
    } else tied.sort((a, b) => a.conduct - b.conduct || lots.indexOf(a.club) - lots.indexOf(b.club));
    table.push(...tied);
  }
  return { table, shootouts };
}

export function settleAfcTie(stage: AfcKnockoutTie['stage'], legs: AfcKnockoutMatch[], draw: () => number): AfcKnockoutTie {
  const first = legs[0];
  const last = legs.at(-1)!;
  const precedingDifference = legs.length === 2 ? first.awayGoals - first.homeGoals : 0;
  const finalDifference = precedingDifference + last.homeGoals - last.awayGoals;
  if (finalDifference) return {
    stage, legs, winner: finalDifference > 0 ? last.home : last.away, decidedBy: legs.length === 2 ? 'aggregate' : 'full time',
  };

  const homeExtra = poissonGoals(1.3 / 3, draw);
  const awayExtra = poissonGoals(1.3 / 3, draw);
  const decidingLeg = { ...last, homeGoals: last.homeGoals + homeExtra, awayGoals: last.awayGoals + awayExtra };
  const homeWins = homeExtra === awayExtra ? draw() < 0.5 : homeExtra > awayExtra;
  return { stage, legs: [...legs.slice(0, -1), decidingLeg], winner: homeWins ? last.home : last.away, decidedBy: homeExtra === awayExtra ? 'penalties' : 'extra time' };
}

export function simulateAfc2027(seed: string): Afc2027Record {
  const draw = (scope: string) => keyedRng(`club-manager-afc-champions-league-elite|2026-27|${seed}|${scope}`);
  const leagueMatches = AFC_2027_FIXTURES.map(fixture => {
    const rng = draw(`league|${fixture.home}|${fixture.away}`);
    const conduct = () => {
      const cards = poissonGoals(1.8, rng);
      const dismissal = rng();
      return cards + (dismissal < 0.018 ? 4 : dismissal < 0.08 ? 3 : 0);
    };
    return { ...fixture, homeGoals: poissonGoals(1.4, rng), awayGoals: poissonGoals(1.2, rng), homeConduct: conduct(), awayConduct: conduct() };
  });
  const standings = (region: Afc2027Region) => {
    const matches = leagueMatches.filter(match => match.region === region);
    const clubs = [...new Set(matches.map(match => match.home))];
    return rankAfcLeague(clubs, matches, draw(`standings|${region}`));
  };
  const regions = { West: standings('West'), East: standings('East') };
  const score = (home: Afc2027Club, away: Afc2027Club, window: Afc2027Window, neutral: boolean, rng: () => number): AfcKnockoutMatch => ({
    ...window, home, away, homeGoals: poissonGoals(neutral ? 1.3 : 1.4, rng), awayGoals: poissonGoals(neutral ? 1.3 : 1.2, rng),
  });
  const roundOf16 = (region: Afc2027Region) => {
    const table = regions[region].table;
    return table.slice(0, 4).map((higher, i) => {
      const lower = table[7 - i];
      const [first, second] = AFC_2027_ROUND_OF_16_WINDOWS[region];
      const rng = draw(`round-of-16|${higher.club}|${lower.club}`);
      return settleAfcTie('Round of 16', [score(lower.club, higher.club, first, false, rng), score(higher.club, lower.club, second, false, rng)], rng);
    });
  };
  const west = roundOf16('West');
  const east = roundOf16('East');
  const rank = (region: Afc2027Region, club: Afc2027Club) => regions[region].table.findIndex(row => row.club === club);
  const westWinners = west.map(tie => tie.winner).sort((a, b) => rank('West', a) - rank('West', b));
  const eastWinners = east.map(tie => tie.winner).sort((a, b) => rank('East', a) - rank('East', b));
  const westRank = rank('West', westWinners[0]);
  const eastRank = rank('East', eastWinners[0]);
  const westRow = regions.West.table[westRank];
  const eastRow = regions.East.table[eastRank];
  const finalsDraw = draw('finals-draw');
  const westFirst = (westRank - eastRank || compareSporting(westRow, eastRow) || westRow.conduct - eastRow.conduct || finalsDraw() - 0.5) < 0;
  const [firstSeed, ...firstPool] = westFirst ? westWinners : eastWinners;
  const [otherSeed, ...otherPool] = westFirst ? eastWinners : westWinners;
  const [firstA, firstB, firstC] = shuffled(firstPool, finalsDraw);
  const [otherA, otherB, otherC] = shuffled(otherPool, finalsDraw);
  const finalTie = (stage: AfcKnockoutTie['stage'], home: Afc2027Club, away: Afc2027Club) => {
    const rng = draw(`${stage}|${home}|${away}`);
    return settleAfcTie(stage, [score(home, away, AFC_2027_FINALS_WINDOW, true, rng)], rng);
  };
  const q1 = finalTie('Quarter-final', firstSeed, otherA);
  const q2 = finalTie('Quarter-final', firstA, otherB);
  const q3 = finalTie('Quarter-final', otherSeed, firstB);
  const q4 = finalTie('Quarter-final', otherC, firstC);
  const semiOne = finalTie('Semi-final', q1.winner, q2.winner);
  const semiTwo = finalTie('Semi-final', q3.winner, q4.winner);
  const final = finalTie('Final', semiOne.winner, semiTwo.winner);
  return { version: 1, leagueMatches, regions, knockout: [...west, ...east, q1, q2, q3, q4, semiOne, semiTwo, final], champion: final.winner };
}
