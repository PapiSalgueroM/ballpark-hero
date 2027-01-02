import { worldYear, type CareerState } from '@/lib/clubManager';
import type { SettleableTie } from '@/lib/worldCompetition';

function Tie({ title, tie, legs }: { title: string; tie: SettleableTie; legs?: boolean }) {
  return (
    <div className="space-y-1 rounded-lg bg-background/70 p-2">
      <h4 className="font-semibold">{title}</h4>
      {legs ? <>
        <p>First leg · {tie.home} {tie.leg1 ? tie.leg1.homeGoals + '-' + tie.leg1.awayGoals : 'vs'} {tie.away}</p>
        <p>Second leg · {tie.away} {tie.leg2 ? tie.leg2.awayGoals + '-' + tie.leg2.homeGoals : 'vs'} {tie.home}</p>
        {tie.winner && <p>Aggregate · {tie.home} {tie.homeGoals}-{tie.awayGoals} {tie.away}</p>}
      </> : <p>{tie.home} {tie.winner ? tie.homeGoals + '-' + tie.awayGoals : 'vs'} {tie.away}</p>}
      {tie.winner && <p className="font-semibold">{tie.winner} {!legs ? 'go through' : tie.winner === tie.home ? 'go up' : 'stay up'}
        {tie.pens ? ' on pens' : tie.aet ? ' after extra time' : ''}.</p>}
    </div>
  );
}

export function FrenchPromotionRace({ career, division }: { career: CareerState; division: number }) {
  const field = career.frenchPlayoffs;
  const linked = worldYear(career) >= 2024;
  return (
    <section data-french-division={division} className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-left text-xs leading-relaxed">
      <h3 className="font-semibold">Promotion and relegation</h3>
      {division !== 3 && <>
        <p>Two go straight up to Ligue 1 and the bottom two go down. In Ligue 2, 4th host 5th. The winner visits 3rd. A draw goes straight to pens.</p>
        <p>The playoff winner hosts 16th in Ligue 1, then travels for the second leg.</p>
        {field && <Tie title="Ligue 2 playoff · first round" tie={field.first} />}
        {field?.second && <Tie title="Ligue 2 playoff · second round" tie={field.second} />}
        {field?.barrage && <Tie title="Ligue 1 playoff" tie={field.barrage} legs />}
      </>}
      {division !== 1 && (linked ? <>
        <p>Two go straight up to Ligue 2 and the bottom two go down. Third in National hosts 16th in Ligue 2, then plays away.</p>
        {division === 3 && <p>National has 17 clubs. You play 32 league games with two weeks off. There’s no drop from this division in this save.</p>}
        {field?.national && <Tie title="Ligue 2 playoff · National" tie={field.national} legs />}
      </> : <p>Ligue 2 drops to 18 clubs next season. The bottom four go down to National. Martigues and Red Star FC join Ligue 2.</p>)}
      <p>Level after two legs? Extra time, then pens. Away goals count once.</p>
      <p className="text-muted-foreground">Your results decide who moves. Clubs added to the original field have simulated squads.</p>
    </section>
  );
}
