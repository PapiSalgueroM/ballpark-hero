import { ChevronDown } from 'lucide-react';
import type { PlayedLeagueFixture } from '@/lib/soccerCareerPlayedLeague';
import { leagueForecast } from '@/lib/soccerCareerLeagueForecast';

const labels = ['Win', 'Draw', 'Loss'];
const colours = ['bg-emerald-500', 'bg-sky-400', 'bg-orange-400'];

export function LeagueForecast({ fixture, club }: { fixture: PlayedLeagueFixture; club: string }) {
  const { home, away, forecastRates, homeGoals, awayGoals } = fixture;
  if (!forecastRates || (home !== club && away !== club)) return null;
  const chances = leagueForecast(forecastRates, home === club, fixture.forecastClock);
  const margin = homeGoals === null || awayGoals === null ? null : (home === club ? 1 : -1) * (homeGoals - awayGoals);
  const result = margin === null ? null : margin > 0 ? 0 : margin === 0 ? 1 : 2;

  return <details key={fixture.id} data-match-forecast className="group rounded-lg border border-border bg-muted/30 px-3 text-left text-xs">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
      <span>{result === null ? 'Match forecast' : 'Before kickoff'}</span>
      <span className="flex items-center gap-1 tabular-nums">
        {result === null ? chances[0] + '% to win' : labels[result] + ' · ' + chances[result] + '%'}
        <ChevronDown aria-hidden size={14} className="group-open:rotate-180" />
      </span>
    </summary>
    <div className="space-y-2 pb-3">
      <p className="break-words font-semibold">{club} · {home === club ? 'Home' : 'Away'}</p>
      <div aria-hidden className="flex h-2 overflow-hidden rounded-full">
        {chances.map((value, i) => <span key={labels[i]} className={colours[i]} style={{ width: value + '%' }} />)}
      </div>
      <dl className="grid grid-cols-3 gap-1 text-center tabular-nums">
        {labels.map((label, i) => <div key={label} className={'rounded-md py-1 ' + (result === i ? 'bg-primary/15 ring-1 ring-primary' : '')}>
          <dt>{label}</dt>
          <dd className="font-bold">{chances[i]}%</dd>
        </div>)}
      </dl>
      {result !== null && <p className="font-semibold">{['You won', 'You drew', 'You lost'][result]} · {home === club ? homeGoals : awayGoals}-{home === club ? awayGoals : homeGoals}</p>}
      <p className="text-muted-foreground">{fixture.forecastClock
        ? 'Team strength and home advantage set the odds. Teams chasing a goal push harder after halftime.'
        : 'Based on team strength and home advantage.'} Your choices on the pitch can change the result.</p>
      {fixture.forecastPreparation && <p className="text-muted-foreground">Training and rest can change your minutes. The team odds stay the same.</p>}
    </div>
  </details>;
}
