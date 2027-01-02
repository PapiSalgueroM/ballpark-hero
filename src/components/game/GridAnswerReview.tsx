import { useEffect } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { costsGuess, gridFeedback, type GridOutcome } from '@/lib/gridAnswer';
import { registerGameScreenReport } from '@/lib/reportContext';

type Props = {
  game: 'soccer-grid' | 'hockey-grid';
  mode: 'classic' | 'overtime' | 'daily' | 'unlimited';
  outcome: GridOutcome;
  cellIndex: number;
  row: string;
  column: string;
  // Only the canonical public roster value may be passed here. Keep free
  // text, raw validator replies and errors out of report data.
  rosterName?: string;
  timed?: boolean;
  onRetry?: () => void;
  onChoose?: () => void;
};

export function GridAnswerReview({ game, mode, outcome, cellIndex, row, column, rosterName, timed, onRetry, onChoose }: Props) {
  const spent = costsGuess(outcome) && mode !== 'overtime';
  const cell = cellIndex + 1;
  useEffect(() => registerGameScreenReport(game, () => ({
    mode, outcome, cell, row, column, ...(rosterName && { player: rosterName }),
  })), [game, mode, outcome, cell, row, column, rosterName]);

  return <section aria-label="Answer review" className="mx-auto mt-4 max-w-lg rounded-xl border border-border bg-card p-4 text-sm text-foreground [overflow-wrap:anywhere]">
    <div role="status" aria-atomic="true">
      <div className="flex flex-wrap items-center gap-2">
        <AlertCircle className="h-4 w-4 text-foreground" aria-hidden />
        <strong>{spent ? 'One guess used' : mode === 'overtime' ? 'Overtime · score unchanged' : 'No guess used'}</strong>
        {timed && onChoose && <span className="text-xs text-muted-foreground">Clock still running</span>}
      </div>
      <p className="mt-2 font-medium">{rosterName && <>{rosterName} · </>}{row} × {column}</p>
      <p className="mt-1 leading-relaxed text-muted-foreground">{gridFeedback[outcome]}</p>
    </div>
    {onChoose && <div className="mt-3 flex flex-wrap gap-2">
      {onRetry && <button type="button" onClick={onRetry}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground">
        <RotateCcw aria-hidden className="h-4 w-4" /> Retry answer
      </button>}
      <button type="button" onClick={onChoose} className="min-h-11 rounded-lg border border-border px-4 font-semibold hover:bg-secondary">
        Choose another player
      </button>
    </div>}
    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
      If you report this with game details on, we’ll include {rosterName ? 'these clues, player and ruling' : 'these clues and the ruling only, without your entry'}.
    </p>
  </section>;
}
