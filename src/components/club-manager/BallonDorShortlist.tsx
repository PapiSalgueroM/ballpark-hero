import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import type { BallonDorCandidate } from '@/lib/clubManager';
import { ballonDorReason } from '@/lib/clubManagerBallonDor';

export function BallonDorShortlist({ rows }: { rows: BallonDorCandidate[] }) {
  const performanceVote = rows.some(row => row.evidence.some(item => item.kind === 'league-performance' || item.kind === 'cup-goals'));
  return (
    <details className="rounded-xl border border-border bg-card p-3 text-left" data-cm-ballon-dor-shortlist>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Ballon d'Or shortlist ({rows.length})</summary>
      <p className="mt-2 text-xs text-muted-foreground">
        {performanceVote
          ? 'This simulated vote ranks up to 10 players using league and cup performances recorded in this save. Goals, assists and personal clean sheets earn points. Other domestic leagues record club standings only.'
          : 'This saved ballot used game ratings, completed team results and league goals.'}
      </p>
      {performanceVote && (
        <details className="mt-1 text-xs">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">How the points add up</summary>
          <div className="space-y-2 text-muted-foreground">
            <p>In the league, a goal earns 1 point, an assist 1.25 and a clean sheet 1.5. The strongest category counts in full. The other two count half.</p>
            <p>Each goal earns 3 in the Champions League, 2.5 in the Europa League and 1 in the domestic cup. The best competition counts in full. All others together add half their value, up to 4 extra points.</p>
            <p>A recorded league title adds 1.5. A Champions League win adds 2, a runner-up finish 1 and a semi-final exit 0.5. Scores round to one decimal place. Ties go by player name, then club.</p>
          </div>
        </details>
      )}
      <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm">
        {rows.map((row, index) => (
          <li key={JSON.stringify([row.club, row.name])}>
            <div className="break-words">
              <span className="font-bold">{row.name}</span>{row.generated && <MadeUpTag className="ml-1" />} · {row.club}
            </div>
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{row.score} points</span>
              {performanceVote && (index === 0 ? ' · Winner' : rows[0].score === row.score
                ? ' · Level on points' : ` · ${Math.round((rows[0].score - row.score) * 10) / 10} behind`)}
              {row.rating !== undefined && ` · Game rating ${row.rating}`}
              <div>{row.evidence.map(ballonDorReason).join(' · ')}</div>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
