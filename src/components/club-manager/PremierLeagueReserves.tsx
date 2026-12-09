import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { parseIsoDate, shortDate } from '@/lib/calDate';
import { callUpPremierLeagueReserve, premierLeagueReserveRows } from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import { cn } from '@/lib/utils';
import { gameWageText, OpeningContractEnd, OpeningContractOption } from './OpeningTerms';

export function PremierLeagueReserves({ career, onCommit }: {
  career: CareerState;
  onCommit: (action: (current: CareerState) => CareerState | null) => boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  if (!career.premierLeagueReserves) return null;

  const rows = premierLeagueReserveRows(career);
  if (rows.length === 0 && !notice) return null;

  return (
    <section data-cm-reserves className="rounded-xl border border-border bg-card px-3" aria-label="Reserves">
      {rows.length > 0 && <>
        <button type="button" data-cm-reserves-toggle aria-expanded={open} aria-controls={listId}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md text-left text-xs font-bold hover:text-primary">
          Reserves ({rows.length})
          <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0', open && 'rotate-180')} />
        </button>
        <div id={listId} hidden={!open}>
          {open && <>
            <p className="pb-1 text-xs text-muted-foreground">Bring a registered reserve into your first team. Each call-up uses one of your 30 squad places.</p>
            <ul className="divide-y divide-border/40 pb-1">
              {rows.map(({ player, availableFrom, kind, canCallUp, reason }) => {
                const date = parseIsoDate(availableFrom);
                return (
                  <li key={player.id} data-cm-reserve-row={player.id} className="flex items-start justify-between gap-2 py-2">
                    <div className="min-w-0 text-[11px] leading-snug text-muted-foreground break-words">
                      <p className="text-xs font-semibold text-foreground">{player.name}</p>
                      <p>{player.position} · Age {player.age} · {kind === 'u21' ? 'U21 registration' : 'Senior registration'}</p>
                      <p>Game rating {player.rating} · {gameWageText(player)}</p>
                      {player.openingContract?.status === 'verified' && <p>
                        <OpeningContractEnd player={player} />
                        <OpeningContractOption player={player} />
                      </p>}
                      <p>Call-ups from <time dateTime={availableFrom} data-cm-reserve-available-from={availableFrom}>{shortDate(date)} {date.y}</time></p>
                      {!canCallUp && <p data-cm-reserve-reason>{reason ?? 'Unavailable for call-up.'}</p>}
                    </div>
                    {canCallUp && <button type="button" data-cm-reserve-call-up={player.id} aria-label={`Call up ${player.name}`}
                      className="min-h-11 shrink-0 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground hover:opacity-90"
                      onClick={() => {
                        if (onCommit(current => callUpPremierLeagueReserve(current, player.id))) {
                          setNotice(`${player.name} joined the first-team squad.`);
                        }
                      }}>
                      Call up
                    </button>}
                  </li>
                );
              })}
            </ul>
          </>}
        </div>
      </>}
      <p role="status" data-cm-reserve-receipt className={notice ? 'pb-2 pt-1 text-xs text-primary' : 'sr-only'}>{notice}</p>
    </section>
  );
}
