import { readNhlPlayoffScoredMatches } from '@/lib/nhlFoPlayoffGoals';
import type { NhlSeriesResult } from '@/lib/nhlFrontOffice';

export function NhlPlayoffScores({ rows, season, worldId, label }: {
  rows: NhlSeriesResult[];
  season: number;
  worldId?: string;
  label: (id: string) => string;
}) {
  const scored = rows.flatMap((row, index) => {
    const games = readNhlPlayoffScoredMatches(row, index, season, worldId);
    return games ? [{ row, games }] : [];
  });
  if (!scored.length) return null;
  return (
    <section aria-label="Modeled playoff game scores" className="rounded-lg border border-border px-3 text-xs">
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Modeled playoff game scores</summary>
        <div className="grid items-start gap-2 pb-3 sm:grid-cols-2">
          {scored.map(({ row, games }) => (
            <details key={games[0].id} className="rounded-lg border border-border px-2">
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
        </div>
      </details>
    </section>
  );
}
