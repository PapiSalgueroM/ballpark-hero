import { useMemo } from 'react';
import { careerGrowthForecast, effectivePotential, SOCCER_PRIME_WINDOWS, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { enableGrowthCurve, recentInjuries } from '@/lib/soccerGrowthCurve';
import { preparationForSeason } from '@/lib/soccerCareerPreparation';
import { cn } from '@/lib/utils';

const profileNotes = {
  early: 'Regular starts can bring your biggest leap by 22. After 26, expect a shorter peak.',
  normal: 'Strong seasons from 24 to 28 give you the best chance to break through.',
  late: 'A slower start can give way to rapid gains from 27 to 31.',
  extended: 'A longer prime and regular games can slow your decline through 37.',
};

export function CareerGrowthForecast({ career, onCareer }: {
  career: CareerState; onCareer: (change: (prev: CareerState) => CareerState) => void;
}) {
  const rows = useMemo(() => careerGrowthForecast(career), [career]);
  const prime = SOCCER_PRIME_WINDOWS[career.primeType];
  const selected = preparationForSeason(career)?.id ?? 'balanced';
  if (!prime) return null;
  if (!rows) return career.growthCurveVersion === undefined ? (
    <details className="rounded-xl border border-border px-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Try the new development curves</summary>
      <p>This save uses its original growth rules. Switch on faster breakthroughs, injury setbacks, recovery in later years and a forecast for each workload. Your past seasons stay the same.</p>
      <button type="button" className="my-2 min-h-11 w-full rounded-lg bg-primary p-2 font-semibold text-primary-foreground"
        onClick={() => onCareer(prev => prev === career ? enableGrowthCurve(prev) : prev)}>Use new growth for the rest of this career</button>
    </details>
  ) : null;
  const risk = recentInjuries(career);
  return (
    <section className="space-y-2 rounded-xl border border-border bg-muted/20 p-3 text-xs" aria-label="Development forecast">
      <p className="font-bold">{prime.name} · Ages {prime.start} to {prime.end}</p>
      <p>{profileNotes[career.primeType]}</p>
      <p className="font-semibold">Now {career.overall} OVR · Potential {effectivePotential(career)} · Elite run {career.eliteStreak ?? 0}</p>
      <table className="w-full text-right tabular-nums">
        <caption className="mb-1 text-left font-semibold">Projected OVR at age {career.age + 1}</caption>
        <thead><tr className="text-muted-foreground">
          <th scope="col" className="text-left">Apps / form</th><th scope="col">Balanced</th><th scope="col">Push</th><th scope="col">Recovery</th>
        </tr></thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.apps} className="border-t border-border">
              <th scope="row" className="py-1 text-left font-normal">{row.apps} / {row.form.toFixed(1)}</th>
              {(['balanced', 'push', 'recovery'] as const).map(plan => (
                <td key={plan} className={cn(plan === selected && 'font-bold text-primary underline underline-offset-2')}>{row[plan].toFixed(1)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground">Each estimate averages 24 healthy seasons with those appearances and starting form. Includes queued boosts. The underlined column shows your current plan.</p>
      <p>Push speeds up growth before decline. Recovery trades some growth for protection and can slow losses after your prime through age 37.</p>
      <p className={risk ? 'font-semibold' : undefined}>{risk && 'Your recent injuries are limiting training. '}
        A serious injury or 16 weeks out in the last three years limits growth unless you choose recovery. Pushing with this history or missing six weeks this season on a push costs 1 pace and 1 physical.</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">How to reach 94 to 97</summary>
        <p>Choose a club where you can play regularly. Extra gains taper from 90 and stop at your potential or 97. To raise potential, finish within two points of it with two consecutive elite seasons.</p>
        <p className="my-2">Each needs 30 games, a 7.5 rating and a Champions League, World Cup or Ballon d'Or win. At tier 1 or 2, a league or continental club title, 30 goals or an 8.2 rating also qualifies. Earn 2 potential points when your ceiling is 95 or below, then 1 at a time up to 99.</p>
      </details>
    </section>
  );
}

export function DevelopmentReview({ season }: { season: SeasonRecord }) {
  const row = season.growthCurve;
  if (!row || !Object.prototype.hasOwnProperty.call(SOCCER_PRIME_WINDOWS, row.profile)
    || ![row.apps, row.form, row.injuryWeeks, row.adjustment].every(Number.isFinite)) return null;
  return (
    <div data-career-growth className="space-y-1 rounded-xl border border-border p-3 text-xs">
      <p className="font-semibold">{SOCCER_PRIME_WINDOWS[row.profile].name} · {row.adjustment > 0 ? '+' : ''}{row.adjustment} OVR adjustment</p>
      <p>Beyond base development, before the individual skill change. The simulation used {row.apps} appearances and {row.form.toFixed(1)} form before growth and extra cups.</p>
      {row.injuryWeeks > 0 && <p>Time out this year · {row.injuryWeeks} weeks</p>}
      {row.recentInjuries && <p>{season.preparation?.id === 'recovery' ? 'Recovery protected your training after recent injuries.' : 'Recent injuries limited your training.'}</p>}
      {row.apps > 0 && (row.recentInjuries || row.injuryWeeks >= 6) && season.preparation?.id === 'push'
        && <p>Pushing through injury cost 1 pace and 1 physical.</p>}
    </div>
  );
}
