import { money, type CareerState, type MatchFormSnapshot, type PlayerRatingLine } from '@/lib/clubManager';
import { cn } from '@/lib/utils';

function validSnapshot(s: MatchFormSnapshot) {
  return !!s && [s.base, s.matchOvr, s.valuePercent].every(Number.isFinite)
    && (s.sale === null || Number.isFinite(s.sale));
}

const grade = (n: number) => Number.isInteger(n) && n >= 45 && n <= 100;
const signed = (n: number) => n > 0 ? `+${n}` : String(n);

/** This is a receipt. No live squad or transfer lookup can change the figures. */
export function MatchFormReview({ player, career }: { player: PlayerRatingLine; career?: CareerState }) {
  const receipt = player.formReview;
  if (!receipt) return null;
  const { before, after, grades, expired } = receipt;
  if (!validSnapshot(before) || !validSnapshot(after) || !Array.isArray(grades)
    || !grades.length || grades.length > 5 || !grades.every(grade) || grades.at(-1) !== Math.round(player.rating * 10)
    || (expired !== undefined && (!grade(expired) || grades.length !== 5))) return null;
  const delta = after.matchOvr - before.matchOvr;
  const sale = before.sale !== null && after.sale !== null;
  return (
    <details className="min-w-0 rounded-md bg-muted/30 px-2 text-xs">
      <summary aria-label={`Form after this match for ${player.name}, match OVR ${before.matchOvr} to ${after.matchOvr}`}
        className="min-h-11 cursor-pointer content-center rounded py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        <span className="text-muted-foreground">Match OVR </span>
        <span className={cn('tabular-nums', delta > 0 ? 'text-emerald-500' : delta < 0 ? 'text-red-400' : 'text-foreground')}>
          {before.matchOvr} → {after.matchOvr}
        </span>
        {sale && <span className="ml-2 inline-block font-normal text-muted-foreground">Value from form {signed(after.valuePercent)}%</span>}
      </summary>
      <div className="space-y-2 pb-3">
        <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 tabular-nums">
          <dt>Base OVR</dt><dd>{before.base} → {after.base}</dd>
          <dt>Form adjustment</dt><dd>{signed(before.matchOvr - before.base)} → {signed(after.matchOvr - after.base)}</dd>
          {sale && <>
            <dt>Value from form</dt><dd>{signed(before.valuePercent)}% → {signed(after.valuePercent)}%</dd>
            <dt>Sale estimate</dt><dd>{money(before.sale!, career)} → {money(after.sale!, career)}</dd>
          </>}
        </dl>
        <div className="flex flex-wrap items-center gap-1">
          {grades.map((g, i) => <span key={i} className={cn('rounded bg-secondary px-1.5 py-1 tabular-nums',
            i === grades.length - 1 && 'font-bold text-primary ring-1 ring-primary')}>
            {(g / 10).toFixed(1)}
          </span>)}
        </div>
        <p className="text-muted-foreground">
          {expired !== undefined ? `The new rating replaces ${(expired / 10).toFixed(1)} in the last five.`
            : grades.length < 3 ? `${3 - grades.length} more rated ${grades.length === 2 ? 'appearance' : 'appearances'} until form affects OVR.`
            : `Form uses the last ${grades.length} rated appearances, newest on the right.`}
        </p>
      </div>
    </details>
  );
}
