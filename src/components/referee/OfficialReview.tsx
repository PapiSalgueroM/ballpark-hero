import { GAMES, PANEL, SKILL, TARGET, seasonAssessment, type OfficialCareer, type RefAction, type Track } from '@/lib/refereeCareer';

export function MatchLog({ career }: { career: OfficialCareer }) {
  const { finished } = seasonAssessment(career);
  if (!finished.length && !career.history.length) return null;
  return (
    <section className="space-y-2" aria-label="Referee notebook">
      <h2 className="font-bold">Referee notebook</h2>
      {[...finished].reverse().map(r => (
        <details key={r.number} className="rounded-xl border border-border bg-card px-3">
          <summary className="cursor-pointer py-3.5 text-sm font-bold">
            {r.teams[0]} {r.score.join('–')} {r.teams[1]} · {r.grade}/100
          </summary>
          <ol className="divide-y divide-border border-t border-border pb-2 text-sm">
            {r.rulings.map(row => <li key={row.call.minute} className="py-3">
              <p className={row.right ? 'font-bold text-primary' : 'font-bold text-amber-500'}>
                {row.call.minute}′ · {row.call.options[row.picked].label} · {row.right ? 'Correct' : 'Missed'} · {row.score.join('–')}
              </p>
              {row.passage && <p className="mt-1 text-xs text-muted-foreground">{row.passage}</p>}
              <p className="mt-1">{row.call.detail}</p>
              <p className="mt-1 font-medium">{row.change} Control {row.control}/100.</p>
              {!row.right && <p className="mt-1 font-bold">Expected · {row.call.options[row.call.correct].label}</p>}
              <p className="mt-1 text-muted-foreground">{row.call.law} · {row.call.explanation} {row.helped && 'Used support.'}</p>
            </li>)}
          </ol>
        </details>
      ))}
      {!!career.history.length && <details className="rounded-xl border border-border px-3 text-sm">
        <summary className="cursor-pointer py-3.5 font-bold">Previous seasons · Best {career.best}/100</summary>
        {career.history.map(r => <p key={r.season} className="border-t border-border py-2">
          S{r.season} · {PANEL[r.level]} · {r.grade}/100 · {r.next === r.level ? 'Stayed' : PANEL[r.next] + ' next'}
        </p>)}
      </details>}
    </section>
  );
}

export function SeasonDecision({ career, act }: { career: OfficialCareer; act: (action: RefAction) => void }) {
  const { review } = seasonAssessment(career);
  const { grade, level, next } = review;
  const max = career.skills.every(s => s === 2);
  return <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6" data-ref-season>
    <h2 className="text-xl font-black">{next > level ? 'Promoted to ' : next < level ? 'Reassigned to ' : 'Staying at '}{PANEL[next]}</h2>
    <p className="text-sm">The assessors gave you {grade}/100 across {GAMES} matches. The {PANEL[level]} target was {TARGET[level]}.
      {grade >= TARGET[level] && level === 3 && ' You earned another international appointment.'}</p>
    {max ? <button type="button" className="min-h-12 w-full rounded-lg bg-primary font-bold text-primary-foreground"
      onClick={() => act({ type: 'roll', training: null })}>Start season {career.season + 1}</button> : <>
      <p className="font-bold">Choose training to start season {career.season + 1}</p>
      {SKILL.map((name, i) => <button type="button" key={name} disabled={career.skills[i] >= 2}
        onClick={() => act({ type: 'roll', training: i as Track })}
        className="block w-full rounded-xl border border-border p-3 text-left hover:border-primary disabled:opacity-60">
        <span className="block font-bold">{name} · {career.skills[i]}/2</span>
        <span className="text-sm text-muted-foreground">{[
          'One more assistant consultation per match.', 'One more film check per match.', 'Start with five more control points and lose two fewer on a mistake.',
        ][i]}</span>
      </button>)}
    </>}
  </section>;
}
