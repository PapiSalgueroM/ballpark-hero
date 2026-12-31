import { loanLabel } from './openingLoanLabel';
import { registrationNation, type CareerState, type foreignRosterSlots } from '@/lib/clubManager';

type Slots = NonNullable<ReturnType<typeof foreignRosterSlots>>;

export function ForeignPlaces({ career, slots }: { career: CareerState; slots: Slots }) {
  const { home, used, limit } = slots;
  const players = [
    ...career.squad.map(p => ({ p, role: p.onLoan ? loanLabel(p) : 'In squad' })),
    ...(career.loanedOut ?? []).map(({ player: p, club }) => ({ p, role: 'On loan at ' + club })),
  ].map(entry => ({ ...entry, nation: registrationNation(career.eraId, entry.p) })).filter(row => row.nation !== home);
  const left = limit - used;
  return <details className="rounded-xl border border-border bg-card px-3 text-xs">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">
      Foreign player slots {used}/{limit} · Club Manager rule
    </summary>
    <div className="space-y-2 pb-3 leading-relaxed">
      <p className="font-semibold">{left > 0 ? left === 1 ? '1 place left' : left + ' places left'
        : left === 0 ? 'No places left' : 'Over the limit by ' + -left}</p>
      <p>Players listed for {home} don’t use a place. Loans count both ways, so sending someone out on loan won’t free up a place.</p>
      {players.some(row => !row.nation) && <p>A player with no recorded country still counts toward this game limit.</p>}
      {players.length > 0 && <ul className="divide-y divide-border" aria-label="Players using foreign slots">
        {players.map(({ p, role, nation }) => <li className="py-2 [overflow-wrap:anywhere]" key={p.id}>
          <strong>{p.name}</strong> · {p.position}
          <span className="block text-muted-foreground">{nation || 'Country unknown'} · {role}</span>
        </li>)}
      </ul>}
      {left <= 0 && <p>Look for players from {home} or sell a player who uses a place before bringing in another foreign player.</p>}
    </div>
  </details>;
}
