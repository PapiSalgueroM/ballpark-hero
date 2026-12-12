import { QualificationMatchDate } from '@/components/club-manager/QualificationMatchDate';
import type { Intercontinental2027StageA } from '@/lib/clubIntercontinentalCup';

export function Intercontinental2027StageACard({ stage, uefa }: { stage: Intercontinental2027StageA; uefa?: string }) {
  const fixtures = [
    { name: 'African-Asian-Pacific play-off', ...stage.playoff },
    { name: 'African-Asian-Pacific Cup', ...stage.cup, away: stage.matches[0]?.winner ?? 'Winner of the play-off' },
  ];
  const challenger = stage.matches[1]?.winner ?? 'Winner of the African-Asian-Pacific Cup';
  return (
    <section data-cm-icc-stage-a className="space-y-3 rounded-xl border border-border bg-card p-3 text-left">
      <div>
        <h3 className="text-sm font-bold">2027 Intercontinental Cup bracket</h3>
        <p className="text-xs text-muted-foreground">Official 2027 match dates are pending.</p>
      </div>
      <ol aria-label="2027 Intercontinental Cup fixtures" className="space-y-1 text-xs">
        {fixtures.map((fixture, i) => {
          const match = stage.matches[i];
          return (
            <li key={fixture.name} className="rounded-md bg-secondary/40 px-2 py-1.5">
              <p className="font-semibold">{fixture.name}</p>
              <p className="text-muted-foreground">Simulation date · <QualificationMatchDate start={fixture.date} end={fixture.date} /></p>
              {match ? (
                <p data-cm-icc-stage-a-result>
                  {match.home} {match.homeGoals}-{match.awayGoals} {match.away}
                  {match.decidedBy === 'penalties' && <span className="block text-muted-foreground">{match.winner} won on penalties.</span>}
                  {match.decidedBy === 'extra time' && <span className="block text-muted-foreground">After extra time.</span>}
                </p>
              ) : <p>{fixture.home} vs {fixture.away}</p>}
            </li>
          );
        })}
        <li className="rounded-md bg-secondary/40 px-2 py-1.5">
          <p className="font-semibold">Derby of the Americas</p>
          <p>Concacaf qualifier vs CONMEBOL qualifier</p>
        </li>
        <li className="rounded-md bg-secondary/40 px-2 py-1.5">
          <p className="font-semibold">Challenger Cup</p>
          <p>Winner of the Derby of the Americas vs {challenger}</p>
        </li>
        <li className="rounded-md bg-secondary/40 px-2 py-1.5">
          <p className="font-semibold">Final</p>
          <p>{uefa ?? 'UEFA Champions League winner'} vs Winner of the Challenger Cup</p>
        </li>
      </ol>
    </section>
  );
}
