import { spanishHeadToHead, spanishLevels, type SpanishResults, type SpanishStep } from '@/lib/laLigaTiebreak';

type Line = { club: string; pts: number; gf: number; ga: number };
const sign = (n: number) => n > 0 ? '+' + n : String(n);

function Breakdown({ level, pairs }: { level: Line[]; pairs: SpanishResults }) {
  const result = (a: Line, b: Line) => pairs[a.club + '|' + b.club];
  const steps: SpanishStep<Line>[] = [];
  const ranked = spanishHeadToHead(level, result, steps);
  const unresolved = ranked.some(group => group.length > 1);
  return <div className="space-y-2 border-t border-border py-2">
    <h4 className="font-bold">{level.length} clubs on {level[0].pts} points</h4>
    {steps.map(({ lines, decidedBy }, index) => (
      <section key={index} className="rounded-lg bg-muted/50 p-2">
        {index > 0 && <p className="mb-1 font-semibold">Still level? Only these clubs’ games count now.</p>}
        <p>{decidedBy === 'points' ? 'Points against each other'
          : decidedBy === 'difference' ? 'Goal difference against each other'
            : decidedBy === 'pending' ? 'Still waiting for results. Overall goal difference and goals scored count for now.'
              : 'Still tied on results against each other. Check overall goal difference, then goals scored.'}</p>
        <ul className="mt-1 divide-y divide-border">
          {lines.map(({ team, points, difference }) => <li key={team.club} className="flex items-baseline justify-between gap-2 py-1">
            <span className="min-w-0 break-words font-semibold">{team.club}</span>
            <span className="shrink-0 tabular-nums">{decidedBy === 'pending' || decidedBy === 'overall'
              ? sign(team.gf - team.ga) + ' GD · ' + team.gf + ' scored' : points + (points === 1 ? ' pt' : ' pts') + ' · ' + sign(difference) + ' GD'}</span>
          </li>)}
        </ul>
      </section>
    ))}
    {unresolved && <p>The league results alone couldn’t split every club here.</p>}
    <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Matches between these clubs</summary>
      <ul className="space-y-1 tabular-nums">
        {level.flatMap(a => level.flatMap(b => {
          const score = result(a, b);
          return a === b || !score ? [] : [<li className="break-words" key={a.club + '|' + b.club}>
            {a.club} <strong>{score[0]}-{score[1]}</strong> {b.club}
          </li>];
        }))}
      </ul>
    </details>
  </div>;
}

export function SpanishTiebreaks({ rows, pairs }: { rows: Line[]; pairs: SpanishResults }) {
  const groups = spanishLevels(rows).filter(level => level.length > 1);
  if (!groups.length) return null;
  return <details className="rounded-xl border border-border bg-card px-3 text-sm" data-spanish-ties>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">How the table breaks ties</summary>
    {groups.map(level => <Breakdown key={level[0].pts} level={level} pairs={pairs} />)}
  </details>;
}
