import { useId, useState } from 'react';
import type { readPokalBracket } from '@/lib/soccerCareerPokal';

const rounds = ['Round 1', 'Round 2', 'Last 16', 'Quarters', 'Semis', 'Final'];
const action = 'min-h-11 rounded-lg border px-1 text-xs font-bold';

export function PokalBracket({ games, club }: {
  games: NonNullable<ReturnType<typeof readPokalBracket>>;
  club: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return <section className="space-y-2 text-xs" aria-label="DFB-Pokal results">
    <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
      className={action + ' w-full border-primary/40 bg-primary/10 text-primary'}>
      {open ? 'Hide all clubs' : 'All 64 clubs'}
    </button>
    <div hidden={!open} id={id} className="space-y-2">
      {open && <>
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
          {rounds.map((label, round) => <button type="button" key={label} aria-pressed={round === index}
            className={action + (round === index ? ' border-primary bg-primary text-primary-foreground' : ' border-border')}
            onClick={() => setIndex(round)}>{label}</button>)}
        </div>
        <p role="status" className="text-muted-foreground">
          {index === 5 ? 'Final in Berlin · Neutral ground' : rounds[index] + ' · ' + games[index].length + ' games · Home team first'}
        </p>
        <ol className="space-y-1.5">
          {games[index].map(({ teams, goals, winner, penalties, regulation }) => <li key={teams[0]}
            className={'rounded-lg border p-2 tabular-nums ' + (teams.includes(club) ? 'border-primary/50 bg-primary/5' : 'border-border')}>
            {teams.map((team, i) => <div key={team}
              className={'flex items-baseline justify-between gap-2 ' + (team === winner ? 'font-bold text-foreground' : 'text-muted-foreground')}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{team}</span><span>{goals[i]}</span>
            </div>)}
            {regulation && <p className="mt-1 text-muted-foreground">
              {regulation.join('-')} after 90 minutes. {penalties ? penalties.join('-') + ' on penalties.' : 'Decided in extra time.'}
            </p>}
            <p className="mt-1 font-semibold text-primary [overflow-wrap:anywhere]">
              {index === 5 ? 'Cup winners' : 'Through'} · {winner}
            </p>
          </li>)}
        </ol>
      </>}
    </div>
  </section>;
}
