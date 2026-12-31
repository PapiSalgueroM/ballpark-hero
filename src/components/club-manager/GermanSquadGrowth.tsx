import { useMemo } from 'react';
import { GERMAN_OPENING_ROSTERS } from '@/data/clubManagerGermanOpening';
import { germanDivisionSquad } from '@/lib/clubManagerGermanRoster';

const season = (year: number) => year + '-' + String(year + 1).slice(-2);

export function GermanSquadGrowth({ year, seed, team, elapsed }: {
  year: number; seed: number; team: string; elapsed: number;
}) {
  const view = useMemo(() => {
    const opening = germanDivisionSquad(year, seed, team, 0);
    const current = elapsed ? germanDivisionSquad(year, seed, team, elapsed) : opening;
    const source = GERMAN_OPENING_ROSTERS[year]?.find(t => t.club === team);
    const before = new Map(opening.map((p, i) => [p.worldRosterKey, {
      rating: p.r, role: source?.players[i][4] ?? source?.players[i][2] ?? p.p,
    }]));
    return current.map(player => ({ player, original: before.get(player.worldRosterKey) }))
      .sort((a, b) => b.player.r - a.player.r || a.player.n.localeCompare(b.player.n));
  }, [year, seed, team, elapsed]);
  if (!view.length) return null;
  const retained = view.filter(p => p.original).length;
  return (
    <details>
      <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">
        {elapsed ? 'Squad changes' : 'Squad values'} · {season(year + elapsed)}
      </summary>
      {elapsed > 0 && <p className="font-medium">
        {retained} of {view.length} remain from {season(year)}. OVR changes are from that first season.
      </p>}
      <p className="mb-2 text-muted-foreground">Ages use the start of the calendar year. Values are estimates in £m.
        {elapsed > 0 && ' New players are generated when someone leaves. This league has its own squads and no transfers yet.'}
      </p>
      <table className="w-full table-fixed text-right tabular-nums" aria-label={team + ' player values'}>
        <thead><tr>
          <th className="text-left">Player</th>
          <th className="w-8">Age</th>
          <th className="w-11">OVR</th>
          <th className="w-11">£m</th>
        </tr></thead>
        <tbody className="divide-y divide-border">
          {view.map(({ player, original }) => {
            const change = original ? player.r - original.rating : 0;
            return (
              <tr key={player.worldRosterKey}>
                <th scope="row" className="break-words py-2 text-left font-medium">{player.n.replace(/ \(Generated\)$/, '')}
                  <span className="block font-normal text-muted-foreground">
                    {original?.role ?? player.p}{player.g && ' · Generated'}
                  </span>
                </th>
                <td>{player.a}</td>
                <td>{player.r}{change !== 0 && <span className="block text-muted-foreground">
                  {change > 0 ? '+' : ''}{change}
                </span>}</td>
                <td>{player.v.toFixed(1)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}
