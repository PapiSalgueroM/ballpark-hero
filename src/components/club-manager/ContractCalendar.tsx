import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { wageFor, worldYear, type CareerState, type CMPlayer } from '@/lib/clubManager';
import { clubPlayerSearch } from '@/lib/clubPlayerSearch';

interface Props {
  career: CareerState;
  owned: CMPlayer[];
  loanClub: Map<string, string>;
  onReview: (player: CMPlayer) => void;
}

function endYear(start: number, player: CMPlayer) {
  const opening = player.openingContract;
  if (opening?.status === 'undisclosed') return null;
  if (opening?.status === 'verified') return opening.endSummerYear;
  const years = player.contractYears;
  return years != null && Number.isInteger(years) && years > 0 ? start + years : null;
}

export function ContractCalendar({ career, owned, loanClub, onReview }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const start = worldYear(career);
  const rows = owned.map(player => ({
    player, year: endYear(start, player), away: loanClub.get(player.id),
  })).sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || b.player.rating - a.player.rating
    || a.player.name.localeCompare(b.player.name));
  const counts = new Map<number | null, number>();
  for (const { year } of rows) counts.set(year, (counts.get(year) ?? 0) + 1);
  const undated = counts.get(null) ?? 0;
  const search = clubPlayerSearch(query);
  const visible = rows.filter(({ player, year, away }) =>
    (filter === 'all' || String(year) === filter) && search.matches(player.name, [player.position, away].join(' ')));
  const wages = visible.reduce((total, { player, away }) => total + (away ? 0 : player.wage ?? wageFor(player)), 0);
  const awayCount = visible.filter(row => row.away).length;
  return (
    <div className="min-w-0 rounded-xl border border-border bg-secondary/20 text-xs" data-cm-contract-calendar>
      <button type="button" aria-expanded={expanded} aria-controls="cm-deal-dates"
        className="flex min-h-11 w-full items-center justify-between gap-2 p-3 text-left"
        onClick={() => setExpanded(value => !value)}>
        <span>
          <span className="block font-semibold">Contract calendar</span>
          <span className="text-muted-foreground">
            {undated < rows.length && <>{counts.get(start + 1) ?? 0} ending this summer · {counts.get(start + 2) ?? 0} next summer</>}
            {undated > 0 && <span className="block">{undated} without an end date</span>}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className={expanded ? 'size-4 shrink-0 rotate-180' : 'size-4 shrink-0'} />
      </button>
      {expanded && (
        <div id="cm-deal-dates" className="space-y-2 px-3 pb-3">
          <div className="flex flex-wrap gap-2">
            <select aria-label="Contract end" value={filter} onChange={event => setFilter(event.target.value)}
              className="min-h-11 min-w-0 max-w-full flex-auto rounded-md border border-border bg-card px-2">
              <option value="all">All deals ({rows.length})</option>
              {[...counts].map(([year, count]) => (
                <option key={String(year)} value={String(year)}>{year ? 'Summer ' + year : 'No date'} ({count})</option>
              ))}
              {filter !== 'all' && !rows.some(row => String(row.year) === filter)
                && <option value={filter}>{filter === 'null' ? 'No date' : 'Summer ' + filter} (0)</option>}
            </select>
            <input type="search" aria-label="Find a contract" placeholder="Name, position or loan club"
              value={query} onChange={event => setQuery(event.target.value)}
              className="min-h-11 min-w-0 max-w-full flex-auto rounded-md border border-border bg-card px-2 text-base sm:text-xs" />
          </div>
          <p aria-live="polite" className="leading-relaxed text-muted-foreground">
            {visible.length ? <>{visible.length} of {rows.length} deals · {wages}k a week on your wage bill
              {awayCount > 0 && <> · {awayCount} out on loan, wages excluded</>}</> : 'No deals match those filters.'}
          </p>
          <ul className="max-h-72 divide-y divide-border/50 overflow-y-auto">
            {visible.map(({ player, away, year }) => {
              const published = player.openingContract?.status === 'verified';
              const canReview = player.contractYears != null || player.openingContract?.status === 'undisclosed';
              return (
                <li key={player.id} className="flex items-center gap-2 py-2" data-cm-deal-end={year ?? 'unknown'}>
                  <div className="min-w-0 flex-1 break-words">
                    <p className="font-semibold">{player.name}</p>
                    <p className="text-muted-foreground">{player.position} · {year ? (published ? 'Published' : 'Game') + ' end ' + year : 'No end date'}</p>
                    {away && <p>On loan at {away}</p>}
                  </div>
                  {canReview && <button type="button" aria-label={'Review ' + player.name}
                    className="min-h-11 shrink-0 rounded-lg border border-border bg-card px-3 font-bold hover:border-primary"
                    onClick={() => onReview(player)}>Review</button>}
                </li>
              );
            })}
          </ul>
          {(filter !== 'all' || query) && <button type="button" className="min-h-11 font-bold text-primary"
            onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</button>}
          <p className="text-muted-foreground">Wages are game estimates. Players here on loan have deals with their parent clubs.</p>
        </div>
      )}
    </div>
  );
}
