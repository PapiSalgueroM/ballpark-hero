import { useEffect, useState } from 'react';
import { selectedPick, squadPickVerifies, type WorldCupSquad } from '@/lib/buildXiSquad';
import { searchPlayers, type PlayerEntity, type PlayerSourceConfig } from '@/lib/playerSearch';
import type { PositionRole, TeamAssignment } from '@/types/lineupBuilder';

type Props = {
  team: TeamAssignment;
  role: PositionRole;
  source: PlayerSourceConfig;
  squad: WorldCupSquad;
  exclude: Set<string>;
  disabled: boolean;
  onSelect: (player: PlayerEntity) => void;
};

export function SquadChoices({ team, role, source, squad, exclude, disabled, onSelect }: Props) {
  const [players, setPlayers] = useState<PlayerEntity[] | null>(null);
  useEffect(() => {
    const call = new AbortController();
    setPlayers(null);
    const timer = setTimeout(() => { call.abort(); setPlayers([]); }, 5000);
    void searchPlayers({
      source: {
        ...source,
        filters: [...(source.filters ?? []), { column: 'name_folded', op: 'in', value: [...squad.births.keys()] }],
      },
      query: '', minChars: 0, browseOrderColumn: 'id', signal: call.signal, exclude,
    }).then(({ results }) => {
      if (call.signal.aborted) return;
      const verified = results.filter(player => {
        const pick = selectedPick(player);
        return pick.value && pick.value > 0 && squadPickVerifies(team, role, player.name, pick, squad);
      });
      setPlayers(verified.slice(0, 5));
    }).catch(() => { if (!call.signal.aborted) setPlayers([]); })
      .finally(() => clearTimeout(timer));
    return () => { call.abort(); clearTimeout(timer); };
  }, [team, role, source, squad, exclude]);

  if (!players) return <p role="status" className="text-sm">Looking for verified squad records...</p>;
  if (!players.length) return <p role="status" className="text-sm">No verified {role} records available. You can still search.</p>;
  return <div className="space-y-1 rounded-xl border border-border bg-card p-2">
    <p className="px-2 text-xs text-muted-foreground">Verified for {team.name} at {role} from World Cup and market records</p>
    {players.map(player => <button type="button" key={player.meta.recordId} disabled={disabled}
      onClick={() => onSelect(player)}
      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm hover:bg-secondary disabled:opacity-50">
      <span className="font-semibold">{player.name}</span>
      <span className="text-right text-xs text-muted-foreground">{player.meta.position} · {player.meta.year}</span>
    </button>)}
  </div>;
}
