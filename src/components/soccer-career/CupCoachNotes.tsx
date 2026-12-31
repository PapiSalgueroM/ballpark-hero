import { Play } from 'lucide-react';
import type { CupCoachNote } from '@/lib/soccerCareerCupCoach';

export function CupCoachNotes({ club, opponent, notes, selected, select, jump }: {
  club: string; opponent: string; notes: CupCoachNote[]; selected: number;
  select: (index: number) => void; jump: (moment: number) => void;
}) {
  const { score, player, extra, shots, onTarget, focus, leg, interruptedAt } = notes[selected];
  const end = extra ? 120 : 90;
  const chances = (side: number) => onTarget[side] + ' of ' + shots[side];
  return <section aria-label="Coach notes" className="space-y-2 rounded-xl border border-border bg-muted/30 p-3 [@media(max-height:600px)]:p-2 text-xs [overflow-wrap:anywhere]">
    {notes.length > 1 && <div role="group" aria-label="Choose a leg" className="flex gap-1.5">
      {notes.map((item, index) => <button type="button" key={item.leg} aria-pressed={index === selected}
        onClick={() => select(index)}
        className="min-h-11 flex-1 rounded-lg border border-border font-bold aria-pressed:border-primary aria-pressed:bg-primary/10">
        Leg {item.leg}
      </button>)}
    </div>}
    <div aria-live="polite" aria-atomic="true" className="space-y-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-center font-bold tabular-nums">
        <span>{club}</span><strong className="text-lg">{score.join('-')}</strong><span>{opponent}</span>
        <span>{chances(0)}</span><span className="font-normal text-muted-foreground">On target</span><span>{chances(1)}</span>
      </div>
      {(extra || interruptedAt || (leg && notes.length === 1)) && <p className="text-center text-muted-foreground">
        {[leg && notes.length === 1 && 'Leg ' + leg, extra && 'After extra time', interruptedAt && 'Stopped at ' + interruptedAt + '′ and resumed'].filter(Boolean).join(' · ')}
      </p>}
      <div className="border-t border-border pt-2">
        {player ? <>
          <p className="font-bold">{[player.position, player.role, player.minutes + ' min',
            player.onAt > 1 && 'On ' + player.onAt + '′', player.minutes > 0 && player.offAt <= end && 'Off ' + player.offAt + '′'].filter(Boolean).join(' · ')}</p>
          {player.minutes > 0 && <p className="tabular-nums">{[player.grade === undefined ? 'Unrated' : player.grade.toFixed(1) + '/10',
            player.goals + (player.goals === 1 ? ' goal' : ' goals'), player.assists + (player.assists === 1 ? ' assist' : ' assists'),
            player.clean && 'Clean sheet'].filter(Boolean).join(' · ')}</p>}
        </> : <p className="text-muted-foreground">Team review only. No player rating recorded.</p>}
      </div>
      {focus && <div className="border-l-2 border-primary pl-2">
        <p className="font-bold">{focus.minute}′ · {focus.title}</p>
        <p className="mt-1 leading-snug">{focus.tip}</p>
      </div>}
    </div>
    {focus && <button type="button" className="flex min-h-11 w-full items-center justify-center gap-1 rounded-lg bg-primary px-2 font-bold text-primary-foreground"
      onClick={() => jump(focus.at)}>
      <Play aria-hidden size={14} />Watch this moment
    </button>}
  </section>;
}
