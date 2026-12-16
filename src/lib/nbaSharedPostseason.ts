import { resolveSlot, type FinalsTie, type Slot, type TieOutcome } from './finalsBracket';
import { EAST, WEST, type SeriesResult } from './nbaFrontOffice';

export const NBA_SHARED_POSTSEASON_STAGES = ['Play-in', 'First round', 'Conference semifinals', 'Conference finals', 'NBA Finals'] as const;

export type NbaSharedPostseasonTurn = { stage: number; role: 'career' | 'front-office' };
export type NbaSharedPostseasonProgress = { v: 1; stages: NbaSharedPostseasonTurn[] };

type PostseasonTie = FinalsTie & { label: string };
const seed = (rank: number): Slot => ({ seed: rank });
const winner = (id: string): Slot => ({ winnerOf: id });
const loser = (id: string): Slot => ({ loserOf: id });

function conferenceTies(conference: 'East' | 'West', offset: number): PostseasonTie[] {
  const at = (rank: number) => seed(offset + rank);
  const tie = (name: string, week: number, label: string, home: Slot, away: Slot) =>
    ({ id: conference + name, week, label: conference + ' ' + label, home, away });
  const won = (name: string) => winner(conference + name);
  return [
    tie('78', 1, 'Play-In 7v8', at(7), at(8)),
    tie('910', 1, 'Play-In 9v10', at(9), at(10)),
    tie('8', 1, 'Play-In final', loser(conference + '78'), won('910')),
    tie('A', 2, 'R1', at(1), won('8')),
    tie('B', 2, 'R1', at(4), at(5)),
    tie('C', 2, 'R1', at(3), at(6)),
    tie('D', 2, 'R1', at(2), won('78')),
    tie('AB', 3, 'Semis', won('A'), won('B')),
    tie('CD', 3, 'Semis', won('C'), won('D')),
    tie('Final', 4, 'Finals', won('AB'), won('CD')),
  ];
}

export const NBA_SHARED_POSTSEASON_TIES: readonly PostseasonTie[] = [
  ...[...conferenceTies('East', 0), ...conferenceTies('West', 10)].sort((a, b) => a.week - b.week),
  { id: 'Final', week: 5, label: 'NBA Finals', home: winner('EastFinal'), away: winner('WestFinal') },
];

export function nbaSharedPostseasonSeeds(standings: string[]): string[] {
  return [EAST, WEST].flatMap(conference => standings.filter(team => conference.includes(team)).slice(0, 10));
}

export function nbaSharedPostseasonPair(tie: PostseasonTie, seeds: string[], standings: string[], settled: Record<string, TieOutcome>) {
  const home = resolveSlot(tie.home, seeds, settled);
  const away = resolveSlot(tie.away, seeds, settled);
  if (!home || !away || home === away) return undefined;
  return tie.week > 1 && standings.indexOf(away) < standings.indexOf(home)
    ? { home: away, away: home } : { home, away };
}

export function nbaSharedSeriesOutcome(series: SeriesResult): TieOutcome {
  return { winner: series.winner, loser: series.winner === series.home ? series.away : series.home };
}

export function nbaSharedPostseasonGameStage(label?: string): number | undefined {
  return NBA_SHARED_POSTSEASON_TIES.find(tie => tie.label === label)?.week;
}

export function nextNbaSharedPostseasonStage(progress: NbaSharedPostseasonProgress): number | undefined {
  return progress.stages.length < NBA_SHARED_POSTSEASON_STAGES.length ? progress.stages.length + 1 : undefined;
}
