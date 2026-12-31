import { useMemo } from 'react';
import { historicGermanRace, worldYear, type CareerState } from '@/lib/clubManager';
import { historicGermanRules } from '@/lib/clubManagerGermanMovement';

export function GermanPromotionRace({ career }: { career: CareerState }) {
  const race = useMemo(() => historicGermanRace(career), [career]);
  const field = career.bundesligaPlayoff;
  const game = field?.season === career.season ? field.tie : undefined;
  const rules = historicGermanRules(worldYear(career));
  return (
    <section className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed"
      aria-label="German promotion race">
      <h3 className="font-semibold">Promotion and relegation</h3>
      {rules.playoff ? (
        <p>Two go straight up and two go down. The Bundesliga’s 16th plays the second division’s 3rd over two legs.
          {rules.awayGoals ? ' Away goals break a tie on aggregate.' : ' Away goals don’t count double.'}
        </p>
      ) : <p>Three go straight up and three go down. No playoff this season.</p>}
      {race && <>
        {race.deciders.map(d => (
          <p key={d.home}>Neutral decider · {d.home} {d.hg}-{d.ag} {d.away}
            {d.extraTime && ' after extra time'}{d.shootout && ' (' + d.shootout.join('-') + ' on pens)'}
          </p>
        ))}
        <p><b>Going up</b> · {race.up.join(', ')}</p>
        <p><b>Going down</b> · {race.down.join(', ')}</p>
      </>}
      {game && <div className="space-y-1 rounded-lg bg-background/70 p-2">
        <b>Bundesliga playoff</b>
        <p>First leg · {game.home} {game.leg1 ? game.leg1.homeGoals + '-' + game.leg1.awayGoals : 'vs'} {game.away}</p>
        <p>Second leg · {game.away} {game.leg2 ? game.leg2.awayGoals + '-' + game.leg2.homeGoals : 'vs'} {game.home}</p>
        {game.winner && <>
          <p>Aggregate · {game.home} {game.homeGoals}-{game.awayGoals} {game.away}</p>
          <p className="font-semibold">{game.winner} {game.winner === game.home ? 'stay up' : 'win promotion'}
            {game.pens ? ' on pens' : game.byAwayGoals ? ' on away goals' : game.aet ? ' in extra time' : ''}.</p>
        </>}
      </div>}
    </section>
  );
}
