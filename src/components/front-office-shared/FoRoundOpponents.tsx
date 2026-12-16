import { foRoundOpponentProfiles } from '@/lib/foRoundOpponentProfiles';
import { formatSimulationTeamRecord } from '@/lib/simulationTeamProfile';

type Props = {
  league: Parameters<typeof foRoundOpponentProfiles>[0];
  club: string;
  competition: 'MLB' | 'NHL';
  games: number;
  label: (team: string) => string;
  worldId?: string;
};

export function FoRoundOpponents({ league, club, competition, games, label, worldId }: Props) {
  const opponents = foRoundOpponentProfiles(league, club, competition, games, label, worldId);
  if (!opponents) return null;
  return (
    <section aria-label="Round opponents" className="space-y-1 rounded-2xl border border-border bg-card p-3 text-left text-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h3 className="font-semibold">Round {league.round} opponents</h3>
        <p className="text-muted-foreground">Regular season records</p>
      </div>
      <ul className="divide-y divide-border/60">
        {opponents.map(({ home, team }) => (
          <li key={team.name} className="flex flex-wrap justify-between gap-x-2 py-1">
            <span className="font-medium">{home ? 'vs' : 'at'} {team.name}</span>
            <span className="text-muted-foreground">{formatSimulationTeamRecord(team.record)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
