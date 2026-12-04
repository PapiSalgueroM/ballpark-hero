import type { FinderFilters, FinderOffer } from '@/lib/tradeFinder';

interface TradeFinderFiltersProps {
  teams: Record<string, { players: readonly { pos: string }[] }>;
  myTeam: string;
  filters: FinderFilters;
  onChange: (filters: FinderFilters) => void;
  allowPickOffers?: boolean;
}

export function TradeFinderFilters({ teams, myTeam, filters, onChange, allowPickOffers = true }: TradeFinderFiltersProps) {
  const positions = [...new Set(Object.entries(teams)
    .filter(([team]) => team !== myTeam)
    .flatMap(([, team]) => team.players.map(player => player.pos)))].sort();

  return (
    <div className="grid gap-1 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-xs sm:grid-cols-3">
      <label className="flex min-h-10 items-center justify-between gap-2 sm:justify-start">
        Incoming position
        <select value={filters.position ?? ''} onChange={event => onChange({ ...filters, position: event.target.value })}
          className="min-h-9 rounded-md border border-border bg-background px-2 text-foreground">
          <option value="">Any</option>
          {positions.map(position => <option key={position} value={position}>{position}</option>)}
        </select>
      </label>
      <label className="flex min-h-10 cursor-pointer items-center gap-2">
        <input type="checkbox" checked={filters.noSalaryIncrease ?? false}
          onChange={event => onChange({ ...filters, noSalaryIncrease: event.target.checked })} />
        No salary increase
      </label>
      {allowPickOffers && (
        <label className="flex min-h-10 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={filters.keepPicks ?? false}
            onChange={event => onChange({ ...filters, keepPicks: event.target.checked })} />
          Keep draft picks
        </label>
      )}
    </div>
  );
}

export function TradeFinderOfferDetails({ offer, outgoingSalary }: { offer: FinderOffer; outgoingSalary: number }) {
  const change = Math.round((offer.playerSalary - outgoingSalary) * 100) / 100;
  const salaryChange = change === 0 ? 'same salary' : `salary ${change > 0 ? 'up' : 'down'} $${Math.abs(change)}M`;
  return (
    <span className="block text-[10px] text-muted-foreground">
      age {offer.playerAge} · ${offer.playerSalary}M · {salaryChange} · {offer.sweeten ? 'costs one pick' : 'keeps your picks'}
    </span>
  );
}
