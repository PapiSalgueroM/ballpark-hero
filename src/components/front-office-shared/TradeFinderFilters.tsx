import type { ReactNode } from 'react';
import { ArrowDown, ArrowRight, ArrowUpDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { finderRosterNeeds, salarySchedule, type FinderDepthSlots, type FinderFilters, type FinderOffer, type FinderPlayer } from '@/lib/tradeFinder';
import { cn } from '@/lib/utils';

interface TradeFinderFiltersProps {
  teams: Record<string, { players: readonly { pos: string }[] }>;
  roster: readonly FinderPlayer[];
  depthSlots: FinderDepthSlots;
  myTeam: string;
  filters: FinderFilters;
  onChange: (filters: FinderFilters) => void;
  allowPickOffers?: boolean;
}

const selectClass = 'min-h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground';
const numericFilters = [
  { key: 'maxSalary', label: 'Maximum annual salary ($M)', step: 0.1, max: undefined },
  { key: 'maxRemaining', label: 'Maximum remaining salary ($M)', step: 0.1, max: undefined },
  { key: 'maxAge', label: 'Maximum age', step: 1, max: undefined },
  { key: 'minRating', label: 'Minimum rating', step: 1, max: 100 },
] as const;

export function TradeFinderFilters({ teams, roster, depthSlots, myTeam, filters, onChange, allowPickOffers = true }: TradeFinderFiltersProps) {
  const positions = [...new Set(Object.entries(teams)
    .filter(([team]) => team !== myTeam)
    .flatMap(([, team]) => team.players.map(player => player.pos)))].sort();
  const needs = finderRosterNeeds(roster, positions, depthSlots);

  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-background p-3 text-xs">
      {needs.length > 0 && (
        <div>
          <p className="mb-1.5 font-semibold text-foreground">Roster priorities</p>
          <div className="flex flex-wrap gap-1.5">
            {needs.map(need => (
              <button type="button" key={need.position} title={`Filter by ${need.position}`}
                aria-pressed={filters.position === need.position}
                onClick={() => onChange({ ...filters, position: need.position, sort: 'fit' })}
                className={cn('rounded-full border px-2.5 py-1.5 text-left', filters.position === need.position ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground')}>
                <b className="text-foreground">{need.position}</b>{' '}
                {need.openSlots ? `${need.openSlots} open depth ${need.openSlots === 1 ? 'slot' : 'slots'}` : `core depth at ${need.rating} OVR`}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="block">Incoming position</span>
          <select value={filters.position ?? ''} onChange={event => onChange({ ...filters, position: event.target.value })} className={selectClass}>
            <option value="">Any position</option>
            {positions.map(position => <option key={position} value={position}>{position}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block">Contract length</span>
          <select value={filters.contract ?? ''} onChange={event => onChange({ ...filters, contract: (event.target.value || undefined) as FinderFilters['contract'] })} className={selectClass}>
            <option value="">Any term</option>
            <option value="expiring">Expiring this season</option>
            <option value="multi">2+ seasons</option>
            <option value="long">3+ seasons</option>
          </select>
        </label>
        {numericFilters.map(({ key, label, step, max }) => (
          <label key={key} className="space-y-1">
            <span className="block">{label}</span>
            <Input type="number" min={0} max={max} step={step} placeholder="Any" value={filters[key] ?? ''}
              className="h-9 text-xs"
              onChange={event => {
                const value = event.target.valueAsNumber;
                onChange({ ...filters, [key]: Number.isFinite(value) ? Math.min(max ?? Infinity, Math.max(0, value)) : undefined });
              }} />
          </label>
        ))}
        <label className="col-span-2 space-y-1">
          <span className="flex items-center gap-1.5"><ArrowUpDown aria-hidden="true" className="size-3" />Rank offers by</span>
          <select value={filters.sort ?? 'value'} onChange={event => onChange({ ...filters, sort: event.target.value as FinderFilters['sort'] })} className={selectClass}>
            <option value="value">Net trade value</option>
            <option value="commitment">Lowest remaining salary</option>
            <option value="role">Projected roster role</option>
            <option value="fit">Improvement to roster depth</option>
            <option value="upside">Upside (younger players first)</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-h-8 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={filters.noSalaryIncrease ?? false}
            onChange={event => onChange({ ...filters, noSalaryIncrease: event.target.checked })} />
          No salary increase
        </label>
        {allowPickOffers && (
          <label className="flex min-h-8 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={filters.keepPicks ?? false}
              onChange={event => onChange({ ...filters, keepPicks: event.target.checked })} />
            Keep draft picks
          </label>
        )}
        <button type="button" onClick={() => onChange({})} className="ml-auto min-h-8 rounded px-2 text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Clear filters
        </button>
      </div>
    </div>
  );
}

const money = (amount: number) => `${amount < 0 ? '-' : ''}$${Math.abs(Math.round(amount * 100) / 100)}M`;
const term = (years?: number) => years === undefined ? 'Term unavailable' : `${years} ${years === 1 ? 'year' : 'years'} left`;

interface OfferProps {
  offer: FinderOffer;
  outgoing: FinderPlayer;
  teamLabel: string;
  partnerLabel: string;
  season: number;
  budgetLabel?: string;
  incomingRatingMark?: ReactNode;
  onAccept: () => void;
  confirmAtEnd?: boolean;
}

function ContractComparison({ offer, outgoing, season }: Pick<OfferProps, 'offer' | 'outgoing' | 'season'>) {
  const sent = salarySchedule(outgoing.salary, outgoing.years, outgoing.fifthYearOption?.salary);
  const received = salarySchedule(offer.playerSalary, offer.playerYears, offer.optionSalary);
  if (!sent || !received) return <p className="text-muted-foreground">Full salary comparison unavailable. A contract term is missing.</p>;
  const delta = Math.round((received.total - sent.total) * 100) / 100;
  const length = Math.max(sent.amounts.length, received.amounts.length);
  return <details className="rounded-lg border border-border/60 px-2.5">
    <summary className="cursor-pointer py-3 font-semibold">
      Remaining salary · {delta ? money(Math.abs(delta)) + (delta > 0 ? ' more' : ' less') : 'No change'}
    </summary>
    <table className="w-full text-right tabular-nums max-[400px]:text-[10px]">
      <caption className="sr-only">Salary remaining on both contracts</caption>
      <thead><tr><th className="text-left">Season</th><th>Send</th><th>Receive</th><th>Change</th></tr></thead>
      <tbody>
        {Array.from({ length }, (_, i) => {
          const before = sent.amounts[i], after = received.amounts[i];
          return <tr key={i} className="border-t border-border/50">
            <th className="py-1.5 text-left">{season + i}</th>
            <td>{before == null ? '—' : money(before)}</td><td>{after == null ? '—' : money(after)}</td>
            <td>{money((after ?? 0) - (before ?? 0))}</td>
          </tr>;
        })}
      </tbody>
      <tfoot className="border-t font-semibold"><tr><th className="py-2 text-left">Total</th>
        <td>{money(sent.total)}</td><td>{money(received.total)}</td><td>{money(delta)}</td>
      </tr></tfoot>
    </table>
    <p className="pb-2.5 leading-relaxed text-muted-foreground">Current annual rates through expiry. A dash means the contract has ended. Excludes renewals, tax, dead money and replacement costs.
      {(outgoing.fifthYearOption?.salary != null || offer.optionSalary != null) && ' Includes the exercised fifth-year option at its own rate.'}</p>
  </details>;
}

export function TradeFinderOfferDetails({
  offer, outgoing, teamLabel, partnerLabel, season, budgetLabel = 'Cap room', incomingRatingMark, onAccept, confirmAtEnd,
}: OfferProps) {
  const salaryChange = Math.round((offer.playerSalary - outgoing.salary) * 100) / 100;
  const depthLabel = (ratings: number[], slots: number) => (
    [...ratings.map(String), ...Array.from({ length: slots - ratings.length }, () => 'open')].join(' / ')
  );

  return (
    <article data-trade-offer={offer.teamId} className="space-y-3 rounded-xl border border-border bg-background p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-foreground">{partnerLabel} offer</p>
        {!confirmAtEnd && <button type="button" onClick={onAccept} className="min-h-9 shrink-0 rounded-full bg-primary px-3 font-semibold text-primary-foreground">
          Accept
        </button>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'You send', name: outgoing.name, age: outgoing.age, position: outgoing.pos, salary: outgoing.salary, years: outgoing.years, option: outgoing.fifthYearOption?.salary, rating: outgoing.ovr, mark: null },
          { label: 'You receive', name: offer.playerName, age: offer.playerAge, position: offer.playerPos, salary: offer.playerSalary, years: offer.playerYears, option: offer.optionSalary, rating: offer.playerOvr, mark: incomingRatingMark },
        ].map(player => (
          <div key={player.label} className="min-w-0 rounded-lg bg-card p-2.5">
            <p className="mb-1 text-muted-foreground">{player.label}</p>
            <p className="break-words font-bold text-foreground">{player.name}</p>
            <p>{player.position} <span aria-hidden="true">·</span> Age {player.age} <span aria-hidden="true">·</span> <b className="text-primary">{player.rating} OVR{player.mark}</b></p>
            <p className="text-muted-foreground">{money(player.salary)}/year <span aria-hidden="true">·</span> {term(player.years)}{player.option != null && <span className="block">+ 1 option year at {money(player.option)}</span>}</p>
          </div>
        ))}
      </div>
      <div className="space-y-1 rounded-lg border border-border/60 p-2.5">
        {offer.role && <p><b>Projected role</b> <span className="text-muted-foreground">{offer.role === 'Core' ? 'Core position group' : offer.role === 'Depth' ? 'Position depth' : 'Currently unavailable'}</span></p>}
        {offer.depth?.map(line => (
          <div key={line.position} className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
            <b className="text-foreground">{line.position} core depth</b>
            <span>{depthLabel(line.before, line.slots)}</span><ArrowRight aria-label="to" className="size-3 shrink-0" /><span>{depthLabel(line.after, line.slots)}</span>
          </div>
        ))}
        {offer.depth && <p className="text-[10px] text-muted-foreground">By available player ratings. Set the lineup on the roster screen.</p>}
      </div>
      <ContractComparison offer={offer} outgoing={outgoing} season={season} />
      {offer.finances && (
        <div className="grid grid-cols-2 gap-2">
          {[
            { team: teamLabel, ...offer.finances.mine },
            { team: partnerLabel, ...offer.finances.partner },
          ].map(({ team, before, after }) => (
            <div key={team} className="min-w-0 rounded-lg bg-card p-2.5">
              <p className="font-semibold text-foreground">{team}</p>
              <p className="mt-1 text-muted-foreground">{budgetLabel} {money(before.room)} <span aria-label="to">→</span> <b className="text-foreground">{money(after.room)}</b></p>
              <p className="text-muted-foreground">Payroll {money(before.payroll)} <span aria-label="to">→</span> {money(after.payroll)}</p>
              {!!after.deadMoney && <p className="text-muted-foreground">Trade dead money {money(after.deadMoney)}</p>}
              {after.apron && <p className="text-muted-foreground">{after.apron}</p>}
              {before.tax !== undefined && after.tax !== undefined && (
                <p className="text-muted-foreground">Projected tax {money(before.tax)} <span aria-label="to">→</span> {money(after.tax)}</p>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
        <p><b className="text-foreground">Draft capital</b>{' '}
          {offer.sweeten ? `${season}${offer.pickRound === undefined ? ' pick' : ` round ${offer.pickRound} pick`} to ${partnerLabel}` : 'Both clubs keep their picks'}
        </p>
        <p className="flex items-center gap-1.5">
          {salaryChange < 0 && <ArrowDown aria-hidden="true" className="size-3.5" />}
          {salaryChange === 0 ? 'Same annual salary' : `${money(Math.abs(salaryChange))} ${salaryChange > 0 ? 'more' : 'less'} per year`}
        </p>
      </div>
      {confirmAtEnd && <button type="button" onClick={onAccept}
        className="min-h-11 w-full rounded-lg bg-primary px-3 font-bold text-primary-foreground">
        Confirm trade
      </button>}
    </article>
  );
}
