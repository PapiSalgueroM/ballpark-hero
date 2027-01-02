import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';
import { openingCupShootout, type OpeningCupKick } from '@/lib/soccerCareerExtraCups';
import type { qualifyingShootout } from '@/lib/soccerCareerCupPlayback';

/** A read-only review. There is no second opportunity to take the kick. */
export function OpeningCupShootout({ row, competition }: {
  row: SeasonRecord; competition: 'shield' | 'german-supercup';
}) {
  const log = useMemo(() => openingCupShootout(row, competition), [row, competition]);
  return log ? <KickReplay label="Penalty shootout" log={log} /> : null;
}

type QualifyingLog = NonNullable<ReturnType<typeof qualifyingShootout>>;

export function QualifyingCupShootout({ log, club }: { log: QualifyingLog; club: string }) {
  const score: [number, number] = [0, 0];
  const kicks = Array.from(log.kicks, (value, i): OpeningCupKick => {
    const side = i % 2 === 0 ? 0 : 1;
    if (value === '1') score[side]++;
    return { side, scored: value === '1', round: Math.floor(i / 2) + 1, tally: [...score] };
  });
  return <KickReplay label="Qualifying shootout" log={{
    teams: [log.home, log.away], side: club === log.home ? 0 : 1, kicks, playerKick: undefined,
  }} />;
}

function KickReplay({ log, label }: { log: NonNullable<ReturnType<typeof openingCupShootout>>; label: string }) {
  const [shown, setShown] = useState<number | null>(null);
  const { teams, side, kicks, playerKick } = log;
  const other = side === 0 ? 1 : 0;
  const index = Math.min(shown ?? 0, kicks.length);
  const seen = kicks.slice(0, index);
  const current = seen.at(-1);
  const tally = current?.tally ?? [0, 0];
  const last = index === kicks.length;
  const own = current && current.side === playerKick?.side && current.round === playerKick.round;
  const rounds = Math.max(5, current?.round ?? 0);
  return <section aria-label={label} className="overflow-hidden rounded-xl border border-border bg-background">
    <button type="button" aria-expanded={shown !== null} onClick={() => setShown(shown === null ? 0 : null)}
      className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-bold">
      {shown === null ? 'Replay shootout' : 'Close shootout replay'}
      <ChevronRight aria-hidden className={shown === null ? 'h-4 w-4' : 'h-4 w-4 rotate-90'} />
    </button>
    {shown !== null && <div className="space-y-3 border-t border-border p-3">
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="text-muted-foreground">{current && current.round > 5 ? 'Sudden death' : 'Penalties'}</span>
        <span className="text-primary">{last ? 'Full time' : current ? `Round ${current.round}` : 'Before the first kick'}</span>
      </div>
      {[side, other].map(team => <div key={team} className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 font-bold">
          <span className="break-words text-sm">{teams[team]}</span>
          <span className="text-xl tabular-nums">{tally[team]}</span>
        </div>
        <ol className="flex flex-wrap gap-2" aria-label={teams[team] + ' penalties'}>
          {Array.from({ length: rounds }, (_, i) => {
            const kick = seen[i * 2 + team];
            const personal = kick && kick.round === playerKick?.round && kick.side === playerKick.side;
            return <li key={i} aria-current={kick && kick === current ? 'step' : undefined}
              className={`grid h-7 w-7 place-items-center rounded-full border text-xs font-bold tabular-nums aria-[current=step]:ring-2 aria-[current=step]:ring-primary aria-[current=step]:ring-offset-2 aria-[current=step]:ring-offset-background ${!kick
                ? 'border-border text-muted-foreground' : kick.scored ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500' : 'border-red-500/40 bg-red-500/15 text-red-500'}`}>
              <span className="sr-only">Kick {i + 1}{personal ? ', your kick' : ''} · {kick ? kick.scored ? 'Scored' : 'Missed' : last ? 'Not taken' : 'Pending'}</span>
              {!kick ? <span aria-hidden>{last ? '–' : i + 1}</span> : kick.scored
                ? <Check aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />}
            </li>;
          })}
        </ol>
      </div>)}
      <div role="status" aria-atomic="true" className="min-h-16 rounded-lg bg-muted/40 p-2 text-xs leading-relaxed">
        {current ? <>
          <p className="font-bold">Kick {index} · {own ? 'You' : teams[current.side]} {current.scored ? 'scored' : 'missed'} · {tally[side]}–{tally[other]}</p>
          {own && <p>You aimed {playerKick.direction}. The keeper went {playerKick.keeperRead}.</p>}
          {last && <p className="font-bold text-primary">{teams[tally[side] > tally[other] ? side : other]} won on penalties.</p>}
        </> : <p>{teams[0]} take the first kick. Step through the shootout or jump to the result.</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!index} onClick={() => setShown(index - 1)}
          className="flex min-h-11 items-center justify-center rounded-lg border border-border text-xs font-bold disabled:opacity-50">
          <ChevronLeft aria-hidden className="h-4 w-4" /> Previous kick
        </button>
        <button type="button" onClick={() => setShown(last ? 0 : index + 1)}
          className="flex min-h-11 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
          {last ? 'Replay again' : 'Next kick'} <ChevronRight aria-hidden className="h-4 w-4" />
        </button>
      </div>
      {!last && <button type="button" className="min-h-11 w-full text-xs font-bold underline" onClick={() => setShown(kicks.length)}>Show all kicks</button>}
      <p className="text-xs text-muted-foreground">Recreated from the saved match. Replaying keeps the result and your career totals unchanged.</p>
    </div>}
  </section>;
}
