import { historicEnglishRace, worldYear, type CareerState } from '@/lib/clubManager';
import { eflPlaces, eflRace } from '@/lib/clubManagerEfl';
import { middlesbroughDecision, promotionQualifier, type PromotionTie } from '@/lib/clubManagerChampionshipPlayoffs';

function Leg({ tie, reinstated }: { tie: PromotionTie; reinstated: boolean }) {
  const label = tie.stage === 'final' ? 'Final' : tie.stage === 'semi' ? 'Semi-final' : 'Eliminator';
  const score = tie.homeGoals === null ? 'v' : tie.homeGoals + ' - ' + tie.awayGoals;
  return (
    <li className="space-y-1 py-2">
      <p className="text-muted-foreground">{label}{tie.leg2 ? ' · Aggregate' : ''}</p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-semibold [overflow-wrap:anywhere]">
        <span>{tie.home}</span><span className="tabular-nums">{score}</span>
        <span className="text-right">{tie.away}</span>
      </div>
      {tie.leg1 && <p>First leg at {tie.home} · {tie.leg1.homeGoals}-{tie.leg1.awayGoals}</p>}
      {tie.leg2 && <p>Return at {tie.away} · {tie.leg2.awayGoals}-{tie.leg2.homeGoals}</p>}
      {reinstated ? <p className="font-semibold">{middlesbroughDecision}</p> : tie.winner && <p className="font-semibold text-primary">{tie.winner} {tie.stage === 'final' ? 'go up' : 'go through'}
        {tie.pens ? ' on penalties' : tie.aet ? ' after extra time' : ''}</p>}
    </li>
  );
}

export function EnglishPromotionRace({ career, lower, leagueId, excluded }: { career: CareerState; lower: boolean; leagueId?: string; excluded?: string }) {
  const places = career.historicalEfl && leagueId ? eflPlaces(leagueId, career.season) : undefined;
  const tier = places?.tier;
  const field = tier === 3 ? career.eflPlayoffs?.one : tier === 4 ? career.eflPlayoffs?.two
    : tier === 5 ? career.eflPlayoffs?.conference : career.championshipPlayoffs;
  const modern = worldYear(career) >= 2026;
  const bye = excluded && field?.seeds.length === 5 ? field.seeds[2] : undefined;
  const deciders = !field ? undefined : tier === 3 ? eflRace(career)?.one.deciders
    : tier === 4 ? eflRace(career)?.two.deciders
    : tier === 5 ? eflRace(career)?.fifth?.deciders : historicEnglishRace(career)?.deciders;
  const destination = tier === 3 ? 'the Championship' : tier === 4 ? 'League One' : tier === 5 ? 'League Two' : 'the Premier League';
  return (
    <section aria-label="English promotion race" className="rounded-xl border border-border bg-card p-3 text-xs leading-relaxed">
      <h4 className="font-bold">{lower || places ? 'Road to ' + destination : 'Staying up'}</h4>
      <p>{places ? (tier === 5 ? (excluded ? 'The highest eligible club goes up.' : 'The champions go up.') : tier === 4 ? 'The top three go up.' : 'The top two go up.')
        + ' The bottom ' + places.drop + ' go down.'
        : lower ? 'The top two go up. There’s no drop to League One in this save.'
        : 'Finish 17th or higher to stay up. The bottom three go down to the Championship.'}</p>
      {bye ? <p>{excluded} can’t go up because of their stadium lease. {bye} join {field!.seeds[0]} and {field!.seeds[1]} in the semi-finals.</p>
        : excluded ? <p>{excluded} can’t go up because of their stadium lease. The top two playoff seeds skip the first round. If {excluded} finish in the top seven, the third seed gets a bye too.</p>
        : places ? <p>{tier === 5 ? 'Places 2 to 7 play one-off ties. Top two seeds get a bye.'
        : tier === 2 && modern ? 'Fifth to eighth play eliminators. Third and fourth join the semi-finals. No away goals.'
        : (tier === 4 ? 'Fourth to seventh' : 'Third to sixth') + ' play two legs, then a one-game final. No away goals.'}</p>
        : <p>{modern ? 'Fifth to eighth play eliminators. The winners face the top two playoff seeds.'
        : 'Third plays sixth and fourth plays fifth. The higher seed hosts the return.'}
        {' '}No away goals. One game decides the final.</p>}
      {tier === 5 && career.season >= 7 && <p>Four clubs come up from two simulated qualifying groups. Each group sends its winner and one playoff team.</p>}
      {tier === 5 && career.season === 2 && <p>Dover start 12 points down this season.</p>}
      {lower && career.startYear === 2020 && career.season === 1 && (
        <p className="mt-1">Sheffield Wednesday start six points down. Their results still count in full.</p>
      )}
      {(lower || places) && <p className="mt-1 text-muted-foreground">
        {places ? 'Players marked (EFL) or (Simulated) are generated for this save.' : 'Players marked (EFL) are generated for this save.'}
      </p>}
      {deciders?.map(t => <p key={t.home + t.away} className="mt-2 font-medium">
        Tiebreak · {t.home} {t.hg}-{t.ag} {t.away}{t.shootout && ' · Pens ' + t.shootout.join('-')}. {t.winner} finish higher.
      </p>)}
      {field && field.season === career.season && <ol className="mt-2 divide-y divide-border">
        {field.ties.map(tie => <Leg key={tie.stage + tie.home} tie={tie} reinstated={promotionQualifier(field, tie) !== tie.winner} />)}
      </ol>}
    </section>
  );
}
