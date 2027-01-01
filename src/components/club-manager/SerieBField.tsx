import type { CareerState } from '@/lib/clubManager';
import type { italianChanges } from '@/lib/clubManagerItalianPyramid';

type Field = Pick<CareerState, 'italianLeagueSizes' | 'season' | 'italianReserveClubs' | 'italianSurvival' | 'italianLega2018'>;

export function SerieBField({ career, next }: {
  career: Field;
  next?: NonNullable<ReturnType<typeof italianChanges>>;
}) {
  const { season, italianLeagueSizes, italianReserveClubs: waiting } = career;
  if (!italianLeagueSizes) return next ? null : <>Serie B stays at 22 clubs. </>;
  const admission = next?.lega?.admission;
  if (next && admission) {
    const { status, reprieve } = admission;
    const entry = season === 8;
    if (season > 9 && !reprieve && !next.reserveReplacement && (status === 'inactive' || status === 'registered')) return null;
    return <section aria-label="Italian registrations" className="space-y-2 border-t border-border pt-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
      <h4 className="font-semibold">{entry ? 'Serie B drops to 19 clubs' : season === 9 ? 'Serie B grows to 20 clubs' : 'Next season’s places'}</h4>
      {entry && next.waiting && <p>Each club plays 36 games with two rounds off. {next.waiting.join(', ')} sit out.
        {' '}{next.waiting[0]} finished highest of the three and will join qualifying for Serie C in 2019/20.</p>}
      {admission.waiting && <p>The fifth promotion from Serie C opens up a 38-game season in Serie B.
        {' '}{admission.waiting} join qualifying for Serie C. {next.waiting?.join(' and ')} still sit out.</p>}
      {status === 'joined' && <p>Juventus are in Serie A, so Juventus U23 join Serie C. They have their own simulated youth squad and play in the Serie C cup.</p>}
      {status === 'parent' && <p>Juventus missed out on Serie A. Juventus U23 can’t register for next season.
        {' '}One more club qualifies from below.</p>}
      {status === 'relegated' && <p>Juventus U23 went down. Reserve teams can’t enter the lower qualifying group.</p>}
      {status === 'registered' && <p>Juventus U23 can play in Serie B while Juventus stay in Serie A. They can’t play in the main Coppa Italia.</p>}
      {reprieve && <p><strong>{reprieve} stay in Serie B.</strong> They take the spot left open by Juventus U23.</p>}
      {next.reserveReplacement && <p>Juventus U23 can’t enter Serie A. {next.reserveReplacement} take their place as the highest eligible team left.</p>}
    </section>;
  }
  if (next) {
    if (season === 8 && next.waiting) return <div className="space-y-1 border-t border-border pt-2">
      <p className="font-semibold">Serie B drops to 19 clubs</p>
      <p>Each club plays 36 games with two rounds off.</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {next.waiting.join(', ')} sit out in this save. {next.waiting[0]} finished highest of the three and will return in 2019/20.
      </p>
    </div>;
    if (season === 9 && next.returning) return <p className="border-t border-border pt-2">
      <strong>{next.returning} return to Serie B.</strong> That takes it to 20 clubs and 38 games each.
    </p>;
    return null;
  }
  if (career.italianLega2018) {
    if (season <= 8) return <>Serie B drops from 22 clubs to 19 in 2018/19. Three clubs sit out. A fifth promotion from Serie C takes it to 20 in 2019/20. </>;
    if (season === 9 && waiting) return <>Each club plays 36 games over 38 rounds. {waiting.join(', ')} sit out. {waiting[0]} join qualifying for Serie C next season. </>;
  }
  if (season <= 8 && career.italianSurvival) return <>Serie B drops from 22 clubs to 19 in 2018/19. Three more clubs sit out after relegation. One returns in 2019/20. </>;
  if (season <= 8) return <>Serie B drops from 22 clubs to 19 in 2018/19. In this save the three lowest finishers outside the top eight sit out.
    {' '}Your club, a job you’ve agreed to and offers after a sacking are safe. The best of the three returns in 2019/20. </>;
  if (season === 9 && waiting) return <>Each club plays 36 games over 38 rounds. {waiting.join(', ')} sit out. {waiting[0]} return next season. </>;
  return <>Serie B has 20 clubs and 38 games each. </>;
}
