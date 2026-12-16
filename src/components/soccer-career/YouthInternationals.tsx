import { FlagImg } from '@/components/FlagImg';
import { Button } from '@/components/ui/button';
import { savedYouthInternationals, youthInternationalOffer } from '@/lib/soccerCareerYouth';
import type { CareerState } from '@/lib/soccerCareerEngine';

export function YouthInternationals({ career, onPlay }: { career: CareerState; onPlay?: () => void }) {
  if (career.academyStartAge !== 13) return null;
  const offer = youthInternationalOffer(career);
  const history = savedYouthInternationals(career);
  const developing = career.phase === 'youth' && career.age < 16;
  if (!offer && !history.length && !developing) return null;
  const selected = !!offer && offer.recentApps >= offer.requiredApps;
  return (
    <section data-soccer-youth-internationals className="space-y-2 rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-bold">Youth internationals</h3>
      {developing && <p className="text-xs text-muted-foreground">You can earn a U17 call-up at 16. Senior club appearances can earn a U20 call-up at 18 or 19.</p>}
      {offer && (
        <>
          <p className="text-xs text-muted-foreground">
            {career.nationality} {offer.level} · {selected ? `Selected after ${offer.recentApps}` : `${offer.recentApps} of ${offer.requiredApps} required`} {offer.level === 'U17' ? 'academy' : 'senior club'} appearances
          </p>
          {onPlay && selected && (
            <Button type="button" onClick={onPlay} className="min-h-11">Play {offer.level} friendly</Button>
          )}
        </>
      )}
      {history.map(match => (
        <div key={match.level} className="space-y-0.5 rounded-lg border border-border p-2 text-xs">
          <p className="font-semibold">{match.year} · {match.level} friendly · Age {match.age}</p>
          <p className="flex flex-wrap items-center gap-1">
            <FlagImg name={career.nationality} size={14} /> {career.nationality}
            <strong className="tabular-nums">{match.goalsFor}-{match.goalsAgainst}</strong>
            <FlagImg name={match.opponent} size={14} /> {match.opponent}
          </p>
          {match.goals > 0 && <p className="text-muted-foreground">You scored {match.goals} goal.</p>}
        </div>
      ))}
    </section>
  );
}
