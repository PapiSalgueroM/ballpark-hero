import { ClubSelect } from './ClubSelect';
import { instructionsOf, liveInstructions, type CareerState, type LiveMatch } from '@/lib/clubManager';
import { isMarkingPlan, markingOptions, type MarkingPlan } from '@/lib/clubManagerMarking';
import { MadeUpTag } from './SquadScreen';

const taskLabel = { zone: 'Hold shape', track: 'Track runner', tight: 'Mark tightly' };
export function MarkingPicker({ career, live, minute, plus, plan, onChange }: {
  career: CareerState; live?: LiveMatch; minute?: number; plus?: number;
  plan?: MarkingPlan | null; onChange: (next: MarkingPlan | null) => void;
}) {
  const active = isMarkingPlan(plan) ? plan : null;
  const task = active?.task ?? 'zone';
  const lane = active?.lane ?? 'centre';
  const line = live ? liveInstructions(live).line : instructionsOf(career).line;
  const { preview, options } = markingOptions(career, live, minute ?? (live ? 999 : 0), plus);
  const pair = active && preview(active);
  const outlet = pair?.outlet?.p;
  const defender = pair?.marker.p;
  const manual = pair?.covering ? undefined : active?.slot;
  function choose(next: MarkingPlan['task'], side: MarkingPlan['lane'], slot: number | undefined, stay: boolean) {
    onChange(next === 'zone' && !stay ? null : {
      v: 1, task: next, lane: side, ...(next !== 'zone' && slot !== undefined && { slot }), ...(stay && { stayForward: true }),
    });
  }
  return <details className="rounded-lg border border-border bg-card px-2">
    <summary className="min-h-11 cursor-pointer py-3 text-xs font-bold">
      Defending breaks{active && <span className="ml-2 font-normal text-muted-foreground">{taskLabel[task]} · {lane}{active.stayForward && ' · Stay forward'}</span>}
    </summary>
    <div className="space-y-2 pb-3 text-xs">
      <p>For this match only. When they break, pick who covers the run and who waits upfield.</p>
      <label className="block font-semibold">Marking job
        <ClubSelect value={task} onChange={e => choose(e.target.value as MarkingPlan['task'], lane, manual, !!active?.stayForward)}>
          {Object.entries(taskLabel).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </ClubSelect>
      </label>
      {active && <>
        <label className="block font-semibold">Cover this lane
          <ClubSelect value={lane} onChange={e => choose(task, e.target.value as MarkingPlan['lane'], undefined, !!active.stayForward)}>
            <option value="left">Our left</option><option value="centre">Through the middle</option><option value="right">Our right</option>
          </ClubSelect>
        </label>
        {task !== 'zone' && <label className="block font-semibold">Marker
          <ClubSelect value={manual ?? ''} onChange={e => choose(task, lane, e.target.value === '' ? undefined : Number(e.target.value), !!active.stayForward)}>
            <option value="">Closest cover</option>
            {options.map(({slot,player}) => <option key={slot} value={slot}>{player.position} · {player.name}{player.generated ? ' (generated)' : ''}</option>)}
          </ClubSelect>
        </label>}
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary/50 p-2" aria-label="Marking assignment" role="group">
          <svg className="w-24 shrink-0 rounded-md bg-emerald-950" viewBox="0 0 108 94" aria-hidden="true">
            <path d="M4 5H104V90H4Z M29 90V70H79V90 M42 90V83H66V90" fill="none" stroke="#95c9b8" />
            <path d={'M4 '+(62-line*10)+'h100'} stroke="#95c9b8" strokeDasharray="3 3"/>
            <g transform={'translate('+(lane === 'centre' ? 54 : lane === 'left' ? 23 : 85)+' 0)'}>
              <path d="M-6 29v31l-4-6m4 6l4-6" stroke="#fda4af" strokeWidth="2" fill="none" />
              <circle cx="-6" cy="26" r="6" fill="#fda4af" />
              <circle cx="7" cy={62-line*10} r="6" fill="#e2fff1" />
              <path d={'M7 '+(62-line*10)+'L3 '+(task === 'tight' ? 30 : 72)} stroke="#e2fff1" strokeWidth="2" />
            </g>
            {outlet && <circle cx="54" cy="13" r="5" fill="#fde68a" />}
          </svg>
          <div className="min-w-0 flex-1 basis-28 break-words">
            <p className="font-bold">{line === 1 ? 'High line' : line === -1 ? 'Deep line' : 'Standard line'}</p>
            {defender && <p>{defender.name}{defender.generated && <MadeUpTag className="ml-1" />} · {defender.fitness}% fit</p>}
            <p>{task === 'track' ? 'Follow the run and stay goal-side. Fewer chances to pinch the ball.'
              : task === 'tight' ? 'Get close to win it early. Get turned and they’re through.' : 'Keep the back line together.'}</p>
          </div>
        </div>
        {pair?.covering ? <p role="status">Your marker is off. The closest teammate covers the run.</p>
          : manual !== undefined && <p>Subs take over the job in this spot. If it’s empty, the nearest teammate covers.</p>}
        {pair && pair.distance > 34 && <p className="text-amber-500">That’s a long run to cover. Try someone closer.</p>}
        {task === 'tight' && line === 1 && <p className="text-amber-500">A high line leaves extra space behind a tight marker.</p>}
      </>}
      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-2">
        <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={!!active?.stayForward}
          onChange={e => choose(task, lane, manual, e.target.checked)} />
        <span><strong>Stay forward on counters</strong><span className="block">{outlet ? <>{outlet.name}{outlet.generated && <MadeUpTag className="ml-1" />} waits upfield. One less player tracks back.</> :
          active?.stayForward ? 'No forward available. Change the marker or shape.' : 'Leave a forward up for a quick pass when you win it.'}</span></span>
      </label>
      {active && <button type="button" onClick={() => onChange(null)} className="min-h-11 w-full rounded-md border border-border font-semibold">Clear these instructions</button>}
    </div>
  </details>;
}
