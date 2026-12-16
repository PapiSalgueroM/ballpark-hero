import { readMlbOctoberScoredMatches } from '@/lib/mlbFoOctoberRuns';
import type { MlbSeriesResult } from '@/lib/mlbFrontOffice';

export function MlbOctoberScores({ rows, season, team, worldId, label }: {
  rows: MlbSeriesResult[];
  season: number;
  team: string;
  worldId?: string;
  label: (id: string) => string;
}) {
  const scored = rows.flatMap((row, index) => {
    const games = readMlbOctoberScoredMatches(row, index, season, team, worldId);
    return games ? [{ row, games }] : [];
  });
  if (!scored.length) return null;
  return (
    <section aria-label="October game scores" className="rounded-2xl border border-border bg-card p-3 text-xs">
      <h2 className="font-semibold">October game scores</h2>
      {scored.map(({ row, games }) => (
        <details key={games[0].id} className="mt-2 rounded-lg border border-border px-2">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{row.name} · {label(row.home)} vs {label(row.away)}</summary>
          <ol aria-label="Game scores" className="space-y-1 pb-2 text-muted-foreground">
            {games.map((game, index) => (
              <li key={game.id} className="flex flex-wrap justify-between gap-x-2">
                <span>Game {index + 1}</span>
                <span className="font-medium text-foreground">{label(game.home)} {game.homeScore} · {label(game.away)} {game.awayScore}</span>
              </li>
            ))}
          </ol>
        </details>
      ))}
    </section>
  );
}
