import type { SpanishPlayoffs } from '@/lib/clubManagerSpanishPlayoffs';
import type { SettleableTie } from '@/lib/worldCompetition';

function TieScore({ tie, seeds, mine }: { tie: SettleableTie; seeds: string[]; mine: string }) {
  const { home, away, leg1, leg2, winner } = tie;
  const rankDecides = winner && tie.homeGoals === tie.awayGoals;
  return (
    <div className="rounded-lg border border-border bg-background/60 px-2.5 py-2">
      <table className="w-full table-fixed text-left text-xs tabular-nums">
        <caption className="sr-only">{home} against {away}. {home} hosts first.</caption>
        <thead className="text-[11px] text-muted-foreground">
          <tr>
            <th scope="col" className="font-normal">League finish</th>
            <th scope="col" className="w-8 text-center font-normal" aria-label="First leg">1st</th>
            <th scope="col" className="w-8 text-center font-normal" aria-label="Second leg">2nd</th>
            <th scope="col" className="w-9 text-center font-normal" aria-label="Aggregate">Agg</th>
          </tr>
        </thead>
        <tbody>
          {[home, away].map((club, index) => {
            const key = index === 0 ? 'homeGoals' : 'awayGoals';
            const first = leg1?.[key], second = leg2?.[key];
            return (
              <tr key={club} className={winner === club ? 'text-primary' : 'text-foreground'}>
                <th scope="row" className="py-1.5 pr-1 font-semibold">
                  <span className="flex items-baseline gap-2">
                    <span className="text-muted-foreground">{seeds.indexOf(club) + 3}</span>
                    <span className="min-w-0 break-words">{club}{mine === club && <span className="sr-only"> (your club)</span>}</span>
                  </span>
                </th>
                <td className="text-center">{first ?? '–'}</td>
                <td className="text-center">{second ?? '–'}</td>
                <td className="text-center font-black">{first === undefined ? '–' : first + (second ?? 0)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-border pt-1.5 text-[11px] leading-4 text-muted-foreground break-words">
        {winner
          ? rankDecides ? <><strong>{winner}</strong> won on league position after extra time.</>
            : <><strong>{winner}</strong> won on aggregate{tie.aet ? ' after extra time' : ''}.</>
          : leg1 ? <>Return leg at <strong>{away}</strong></> : <>First leg at <strong>{home}</strong></>}
      </p>
    </div>
  );
}

export function SegundaPlayoffCard({ field, club }: { field?: SpanishPlayoffs; club: string }) {
  const winner = field?.final?.winner;
  return (
    <section aria-label="Segunda promotion" className="min-w-0 rounded-xl border border-border bg-card p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-display font-bold text-base">Road to La Liga</h3>
        <span className="text-xs font-semibold text-muted-foreground">Segunda División</span>
      </div>
      {winner ? (
        <p className="rounded-lg bg-primary/10 p-2.5 text-sm font-bold text-foreground break-words">
          {winner} won the final and earned promotion.
        </p>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">
          <strong className="text-foreground">First and second</strong> go up automatically.{' '}
          <strong className="text-foreground">Third to sixth</strong> play for the last place.
          {!field && ' Third faces sixth and fourth faces fifth.'}
        </p>
      )}
      {field && <>
        <h4 className="text-xs font-bold">Semi-finals</h4>
        {field.semis.map(tie => <TieScore key={tie.home} tie={tie} seeds={field.seeds} mine={club} />)}
        <h4 className="text-xs font-bold">Final</h4>
        {field.final
          ? <TieScore tie={field.final} seeds={field.seeds} mine={club} />
          : <p className="text-xs text-muted-foreground">The two semi-final winners meet here.</p>}
      </>}
      <p className="text-xs leading-5 text-muted-foreground">
        Each tie has two legs. The higher finisher hosts the return leg and advances if the aggregate stays level after extra time.
        Away goals count the same as home goals.
      </p>
    </section>
  );
}
