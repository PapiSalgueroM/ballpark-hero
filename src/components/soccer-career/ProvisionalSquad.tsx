import { ChevronDown } from 'lucide-react';
import type { IntlTournament } from '@/lib/soccerInternational';
import { readProvisional } from '@/lib/soccerProvisionalSquad';

type Board = NonNullable<ReturnType<typeof readProvisional>>;

export function ProvisionalSquad({ board, nation, tournament }: { board: Board; nation: string; tournament: string }) {
  const { call, group, places, starting } = board;
  const message = starting ? 'In the starting XI' : call.called ? 'In the squad' : 'Outside the squad';
  return <details className="group rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 text-left text-xs [overflow-wrap:anywhere]">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md focus-visible:outline-ring">
      <span>
        <span className="block font-semibold text-foreground">{nation} · Provisional squad</span>
        <span className="mt-1 block font-bold">{message} · #{call.myRank} of {call.poolSize} {group}</span>
      </span>
      <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
    </summary>
    <p className="mt-2 leading-relaxed">This was the call for friendlies and qualifiers. There are {places} spots for {group} at the {tournament}. The final squad comes later.</p>
    <p className="my-2 font-semibold tabular-nums">Your score {call.myScore} · Cutoff {call.cutScore} <span className="font-normal text-muted-foreground">(rounded)</span></p>
    <div className="flex items-center justify-between border-b border-border py-1 font-semibold"><span>Provisional XI</span><span>4-3-3</span></div>
    <ol aria-label="Provisional XI">
      {board.players.map((man, index) => <li key={index} className={'flex items-baseline gap-2 py-1 tabular-nums ' +
        (man.me ? 'font-bold text-emerald-700 dark:text-emerald-300' : '')}>
        <span className="w-8 shrink-0 font-semibold">{man.slot}</span>
        <span className="min-w-0 flex-1">{man.me ? 'You' : man.name}</span>
        <span aria-label={man.ovr + ' overall'}>{man.ovr}</span>
      </li>)}
    </ol>
    <p className="mt-1 text-muted-foreground">This lineup is based on your career. Missing players are generated.</p>
  </details>;
}

export function SquadChange({ tournament }: { tournament: IntlTournament }) {
  const board = readProvisional(tournament);
  const final = tournament.squad;
  if (!board || !final) return null;
  const early = board.call;
  const verdict = final.called
    ? early.called ? 'You kept your spot.' : 'You made the cut after missing the provisional squad.'
    : early.called ? 'You missed the final cut.' : 'You stayed outside the squad.';
  return <div className="rounded-lg border border-border p-3 text-xs">
    <p className="font-bold">{verdict}</p>
    <p className="mt-1 tabular-nums">Rank among {board.group} · #{early.myRank} to #{final.myRank} · {board.places} spots</p>
    <p className="mt-1 text-muted-foreground">Final score {final.myScore} · Cutoff {final.cutScore} (rounded)</p>
  </div>;
}
