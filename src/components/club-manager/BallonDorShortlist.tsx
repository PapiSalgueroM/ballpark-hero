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
          ? 'The vote uses the league and cup performances recorded in this save. Goals, assists and personal clean sheets earn points. Cup goals carry more weight in shorter European campaigns. Team finishes can swing a close vote. Other domestic leagues record club standings only.'
          : 'This saved ballot used game ratings, completed team results and league goals.'}
      </p>
      <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm">
        {rows.map(row => (
          <li key={JSON.stringify([row.club, row.name])}>
            <div className="break-words">
              <span className="font-bold">{row.name}</span>{row.generated && <MadeUpTag className="ml-1" />} · {row.club}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.score} points{row.rating !== undefined && ` · Game rating ${row.rating}`} · {row.evidence.map(ballonDorReason).join(' · ')}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
