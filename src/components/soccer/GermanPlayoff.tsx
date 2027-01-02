import { ShootoutLog } from './ShootoutLog';
import type { PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { survivalAwayGoals } from '@/lib/soccerSurvivalTie';
import { frenchPlayoffDates } from '@/lib/soccerLigue1Playoff';
import type { recordedGermanPlayoff } from '@/lib/soccerBundesligaPlayoff';

type Tie = NonNullable<ReturnType<typeof recordedGermanPlayoff>>;

export function GermanPlayoff({ tie, historical, played }: { tie: Tie; historical: boolean; played?: PlayedLeagueView['survival'] }) {
  return <SurvivalPlayoff tie={tie} historical={historical} played={played} />;
}

export function FrenchPlayIns({ games }: { games: NonNullable<PlayedLeagueView['frenchPlayIns']> }) {
  if (!games.length) return <p className="text-xs">Third place in Ligue 2 qualified directly this season.</p>;
  return <section aria-label="Ligue 2 playoffs" className="space-y-1 break-words text-xs">
    <h5 className="font-bold">Ligue 2 playoffs</h5>
    {games.map(g => <p key={g.date}>{g.date} · {g.home} {g.score.join('-')} {g.away}
      {g.extra && ' after extra time'}{g.pens && ' · ' + g.pens.join('-') + ' on penalties'}</p>)}
  </section>;
}

export function SurvivalPlayoff({ tie, historical, played, qualifiers, moved }: {
  moved?: boolean;
  tie: Tie; historical: boolean; played?: PlayedLeagueView['survival']; qualifiers?: PlayedLeagueView['frenchPlayIns'];
}) {
  const france = !!qualifiers;
  const dates = france && frenchPlayoffDates(tie.year, moved);
  const club = france ? tie.second : tie.first;
  const opponent = france ? tie.first : tie.second;
  return <section data-german-playoff={france ? undefined : historical ? 'record' : 'career'}
    data-french-playoff={france ? 'career' : undefined}
    className="my-3 space-y-1.5 break-words rounded-lg border border-border p-3 text-sm" aria-label={france ? 'Ligue 1 playoff' : 'Bundesliga playoff'}>
    <h4 className="font-bold">{historical ? 'Real relegation playoff' : 'Your season · Relegation playoff'}</h4>
    <p className="text-xs text-muted-foreground">
      {dates ? `${dates.place}th in Ligue 1 vs ${qualifiers.length ? 'the Ligue 2 playoff winner' : dates.third}.` : '16th in the Bundesliga vs 3rd in the second division.'} {survivalAwayGoals(tie.year, france ? 'Ligue 1' : 'Bundesliga') ? 'Away goals count.' : 'No away goals rule.'}
    </p>
    {qualifiers && <FrenchPlayIns games={qualifiers} />}
    <p>First leg{dates && ' · ' + dates.away} · {tie.first} {tie.leg1.join('-')} {tie.second}</p>
    <p>Second leg{dates && ' · ' + dates.home} · {tie.second} {tie.leg2.join('-')} {tie.first}{tie.extraTime && ' after extra time'}</p>
    <p>Aggregate · {tie.first} {tie.aggregate.join('-')} {tie.second}</p>
    {tie.shootout && <p>Penalties · {tie.second} {tie.shootout.join('-')} {tie.first}</p>}
    <p className="font-semibold text-primary">{tie.winner} {club === tie.winner ? 'stay up' : 'go up'}
      {tie.awayGoals ? ' on away goals' : tie.shootout ? ' on penalties' : ''}.</p>
    {played && <div className="space-y-1 border-t border-border pt-2 text-xs">
      <h5 className="font-bold">Your playoff stats</h5>
      {played.marks.map((m, i) => {
        const leg = played.legs[i];
        const events = [
          ...leg.goals.map(g => ({ minute: g.minute, label: 'Goal · ' + ((g.side === 'home') === (i === 0) ? tie.first : tie.second)
            + (g.credit === 'player' ? ' · You scored' : g.credit === 'assist' ? ' · Your assist' : '') })),
          ...leg.plays.map(p => ({ minute: p.minute, label: p.label + (p.review ? ' ' + p.review : '') })),
        ].sort((a, b) => a.minute - b.minute);
        return <details key={i}>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">
            {(i === 0) === france ? 'Away' : 'Home'} · {m.minutes} min · {m.value.toFixed(1)} rating · {m.scored} goals · {m.assists} assists{m.clean && ' · Clean sheet'}
          </summary>
          <ol className="space-y-2 pb-2">{events.map((e, n) => <li key={n}>{e.minute}′ · {e.label}</li>)}</ol>
        </details>;
      })}
      {played.shootout && <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Review the shootout</summary>
        <ShootoutLog result={played.shootout} keeper={played.keeper} club={club} opponent={opponent} />
        <p className="mt-1 text-muted-foreground">Shootout kicks don’t count as goals.</p>
      </details>}
    </div>}
    {!historical && <p className="text-xs text-muted-foreground">{played ? 'Both games count toward your season stats.' : 'Both legs are simulated.'} Next season starts with its own club list.</p>}
  </section>;
}
