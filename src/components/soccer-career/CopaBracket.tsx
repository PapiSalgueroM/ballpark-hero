import { archivedCopaField, copaOpensInDecember, copaRouteNote, copaDivision, copaResult, quarterRule, type CopaDraw } from '@/lib/soccerCareerCopaField';
import { copaCalendar, copaDayText } from '@/lib/soccerCareerCopaCalendar';
import type { CupRun } from '@/lib/soccerCareerCup';

export function CopaBracket({ run, draw, club }: { run: CupRun; draw: CopaDraw; club: string }) {
  const { year, games } = draw;
  const field = archivedCopaField(year, club)!;
  const final = run.final;
  const opponent = run.stages.at(-1)?.opp;
  const dates = draw.calendar && copaCalendar(draw, club, opponent);
  const when = (match: number) => dates && dates.filter(m => m.index === match).map(m =>
    <p key={m.date} className="text-xs text-muted-foreground"><time dateTime={m.date}>{copaDayText(m.date)}</time>
      {m.returnLeg && ' · Return leg'}{m.movedFrom && ' · Rescheduled'}
      {m.interruption && <> · Stopped at {m.interruption.minute}′ · Finished in {m.interruption.venue} on {copaDayText(m.interruption.resumes)}</>}</p>);
  const team = (name: string) => {
    const level = copaDivision(year, name);
    return <span className={name === club ? 'font-bold text-primary' : ''}>{name}
      {level > 1 && <span className="text-muted-foreground"> · Tier {level}</span>}</span>;
  };
  return <section className="space-y-2 text-xs" data-copa-bracket="">
    <p>{copaRouteNote(year, club, field.replaced) ?? 'You started with the real last 16.'} {games.some(g => g.single?.player || (year < 2019 && g.sheets?.some(s => s.player))) ? 'Your results decide who goes through.'
        : games.some(g => g.sheets?.some(s => s.player)) ? 'Your semi-final scores count in the draw.' : 'Scores and later draws are simulated.'}</p>
    <details className="rounded-xl border border-border px-3">
      <summary className="min-h-11 cursor-pointer py-3.5 font-bold">All 16 clubs</summary>
      <p className="mb-2 text-muted-foreground">Home team first in each opening leg. The final is on neutral ground.
        {' '}Each score follows the order of the teams shown.</p>
      {['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'].map((round, index) =>
        <section key={round} className="space-y-1.5 pb-3">
          <h4 className="font-bold">{round}</h4>
          {index === 1 && <p className="text-muted-foreground">{year < 2019
            ? 'Open draw. A lower-tier club hosts the first leg.'
            : quarterRule(year) === 'byDivision'
            ? 'Lower tiers host the highest tier left in the draw when possible.'
            : quarterRule(year) === 'lowerHosts' ? 'Open draw. The lower tier hosts.'
            : 'Open draw. First team out of the hat hosts.'}</p>}
          {(index === 2 || (index < 2 && year < 2019)) && <p className="text-muted-foreground">{year <= 2020
            ? 'Away goals count if the total is level.' : 'No away goals rule this season.'}</p>}
          {games.slice([0, 8, 12, 14][index], [8, 12, 14, 15][index]).map((game, i) => {
            const result = copaResult(year, game)!;
            const fixture = index === 0 && field.fixtures[i];
            const alternate = fixture && field.replaced && (club === game.a || club === game.b);
            const detail = result.pens ? result.pens.join('-') + ' on penalties'
              : result.awayGoals ? 'Away goals' : game.extra ? 'After extra time' : '';
            return <div key={game.a} className="rounded-lg bg-muted/40 p-2 tabular-nums" data-copa-game="">
              {when([0, 8, 12, 14][index] + i)}
              {!dates && fixture && <p className="text-muted-foreground">{alternate ? 'Your draw' :
                'Original finish · ' + fixture[0] + (copaOpensInDecember(year) ? ' Dec ' + year : ' Jan ' + (year + 1))}</p>}
              <p>{team(game.a)} vs {team(game.b)}</p>
              <p className="font-semibold">{result.goals.join('-')}{game.second && ' on aggregate'} · {result.winner}</p>
              {game.second && <p>Legs · {game.first.join('-')} and {game.second.join('-')} after 90 minutes</p>}
              {game.extra && <p>Extra time · {game.extra.join('-')}</p>}
              {detail && <p>{detail}</p>}
            </div>;
          })}
          {index === 3 && final && opponent && <div className="rounded-lg bg-muted/40 p-2 tabular-nums" data-copa-game="">
            {when(14)}
            <p>{team(club)} vs {team(opponent)}</p>
            <p className="font-semibold">{final.for}-{final.against} · {run.stages.at(-1)!.won ? club : opponent}</p>
            {final.decidedBy && <p>{final.pensFor}-{final.pensAgainst} on penalties</p>}
          </div>}
        </section>)}
    </details>
  </section>;
}
