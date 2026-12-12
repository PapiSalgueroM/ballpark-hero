import { OFC_2027_CIRCUIT, OFC_2027_CLUBS } from '@/data/clubManagerOfc2027Fixtures';
import type { CalDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import { poissonGoals } from '@/lib/soccerInternational';

// OFC's competition regulations, articles 3.2, 7.1, 7.3 and 8.
// https://www.oceaniafootball.com/cms/wp-content/uploads/2026/10/OFC-Pro-League-Competition-Regulations-ENG.pdf
export const OFC_2027_FINAL: CalDate = { y: 2027, m: 6, d: 6 };
type OfcClub = (typeof OFC_2027_CLUBS)[keyof typeof OFC_2027_CLUBS];
type OfcStage = 'Play-off' | 'Quarter-final' | 'Semi-final' | 'Final';

interface OfcScore {
  date: CalDate;
  clubA: OfcClub;
  clubB: OfcClub;
  goalsA: number;
  goalsB: number;
}

export interface OfcCircuitMatch extends OfcScore {
  conductA: number;
  conductB: number;
}

interface OfcKnockoutMatch extends OfcScore {
  stage: OfcStage;
  winner: OfcClub;
  decidedBy: 'full time' | 'extra time' | 'penalties';
}

interface OfcTableRow {
  club: OfcClub;
  points: number;
  goals: number;
  goalDifference: number;
  conduct: number;
}

export interface Ofc2027Record {
  version: 1;
  circuit: OfcCircuitMatch[];
  table: OfcTableRow[];
  knockout: OfcKnockoutMatch[];
  champion: OfcClub;
  qualifier: OfcClub;
}

function conductScore(draw: () => number): number {
  const yellows = poissonGoals(1.8, draw);
  const red = draw();
  // The four weighted sanctions in article 8.5.3. Only one sanction counts per player.
  return yellows + (red < 0.01 ? 5 : red < 0.045 ? 4 : red < 0.08 ? 3 : 0);
}

function standings(clubs: readonly OfcClub[], matches: readonly OfcCircuitMatch[]): OfcTableRow[] {
  const rows = new Map(clubs.map(club => [club, { club, points: 0, goals: 0, goalDifference: 0, conduct: 0 }]));
  for (const match of matches) {
    const a = rows.get(match.clubA);
    const b = rows.get(match.clubB);
    if (!a || !b) continue;
    const diff = match.goalsA - match.goalsB;
    a.points += diff > 0 ? 3 : diff === 0 ? 1 : 0;
    b.points += diff < 0 ? 3 : diff === 0 ? 1 : 0;
    a.goals += match.goalsA;
    b.goals += match.goalsB;
    a.goalDifference += diff;
    b.goalDifference -= diff;
    a.conduct += match.conductA;
    b.conduct += match.conductB;
  }
  return [...rows.values()];
}

function compareTable(a: OfcTableRow, b: OfcTableRow): number {
  return b.points - a.points || b.goalDifference - a.goalDifference || b.goals - a.goals;
}

export function rankOfcCircuit(matches: readonly OfcCircuitMatch[], drawLots: () => number): OfcTableRow[] {
  const table = standings(Object.values(OFC_2027_CLUBS), matches).sort(compareTable);
  const ranked: OfcTableRow[] = [];
  for (let next = 0; next < table.length;) {
    const first = next++;
    while (next < table.length && compareTable(table[first], table[next]) === 0) next++;
    if (next === first + 1) {
      ranked.push(table[first]);
      continue;
    }
    const group = table.slice(first, next);
    const miniTable = standings(group.map(row => row.club), matches);
    const tied = group.map((row, i) => ({ row, headToHead: miniTable[i], lot: drawLots() }));
    tied.sort((a, b) => compareTable(a.headToHead, b.headToHead) || a.row.conduct - b.row.conduct || a.lot - b.lot);
    ranked.push(...tied.map(item => item.row));
  }
  return ranked;
}

export function simulateOfc2027(seed: string): Ofc2027Record {
  const draw = keyedRng('club-manager-ofc-pro-league|2027|' + seed);
  // The game uses a neutral scoring model for this offscreen competition.
  const circuit = OFC_2027_CIRCUIT.map(([m, d, a, b]) => ({
    date: { y: 2027, m, d }, clubA: OFC_2027_CLUBS[a], clubB: OFC_2027_CLUBS[b],
    goalsA: poissonGoals(1.4, draw), goalsB: poissonGoals(1.4, draw),
    conductA: conductScore(draw), conductB: conductScore(draw),
  }));
  const table = rankOfcCircuit(circuit, draw);
  const [first, second, third, fourth, fifth, sixth, seventh, eighth] = table.map(row => row.club);
  const play = (stage: OfcStage, m: number, d: number, clubA: OfcClub, clubB: OfcClub): OfcKnockoutMatch => {
    let goalsA = poissonGoals(1.4, draw);
    let goalsB = poissonGoals(1.4, draw);
    let decidedBy: OfcKnockoutMatch['decidedBy'] = 'full time';
    if (goalsA === goalsB) {
      goalsA += poissonGoals(1.4 / 3, draw);
      goalsB += poissonGoals(1.4 / 3, draw);
      decidedBy = goalsA === goalsB ? 'penalties' : 'extra time';
    }
    const winner = (goalsA === goalsB ? draw() < 0.5 : goalsA > goalsB) ? clubA : clubB;
    return { date: { y: 2027, m, d }, stage, clubA, clubB, goalsA, goalsB, winner, decidedBy };
  };
  const playOff1 = play('Play-off', 5, 25, fifth, eighth);
  const playOff2 = play('Play-off', 5, 25, sixth, seventh);
  const quarter1 = play('Quarter-final', 5, 29, fourth, playOff1.winner);
  const quarter2 = play('Quarter-final', 5, 29, third, playOff2.winner);
  const semi1 = play('Semi-final', 6, 2, first, quarter1.winner);
  const semi2 = play('Semi-final', 6, 2, second, quarter2.winner);
  const final = play('Final', OFC_2027_FINAL.m, OFC_2027_FINAL.d, semi1.winner, semi2.winner);
  const champion = final.winner;
  const qualifier = champion === OFC_2027_CLUBS.SMB
    ? (champion === final.clubA ? final.clubB : final.clubA)
    : champion;
  return { version: 1, circuit, table, knockout: [playOff1, playOff2, quarter1, quarter2, semi1, semi2, final], champion, qualifier };
}
