import { ClubSelect } from './ClubSelect';
/**
 * Round 1522: tonight's tactics during a match: the four instructions, the formation and the duties, each change
 * taking hold from the next minute (the engine's changeLive). The dressing room and the live sheet both draw it.
 * Nothing here changes the standing plan on the Tactics tab.
 */
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { canOrderClock, clockOrderAt, CLOCK_PLANS } from '@/lib/clubManagerTouchline';
import { minuteLabel } from '@/lib/clubManagerClock';
import { cn } from '@/lib/utils';
import {
  FORMATIONS, emergencyKeeperId, emergencyKeeperOptions, dutyOptions, liveGoneIds, liveInstructions, defensiveCornerPlayers,
  type CareerState, type Duty, type LiveChange, type LiveMatch,
} from '@/lib/clubManager';
import { DUTY_INFO } from '@/lib/clubManagerUiInfo';
import { InstructionsPicker } from '@/components/club-manager/InstructionsPicker';
import { opponentStyle } from '@/lib/clubManagerTactics';
import { MarkingPicker } from './MarkingPicker';
import { FlankRoutePicker } from './FlankRoutePicker';
import { ReturnPressPicker } from './ReturnPressPicker';
import { DefensiveCornerPicker } from './DefensiveCornerPicker';
import { PhaseShapePicker } from './PhaseShapePicker';
import { phasePositions } from '@/lib/clubManagerPhaseShapes';
import { AnalystDesk } from './AnalystDesk';
import { ReturnToPlayMatchCard } from './ReturnToPlayCard';

export function LiveTacticsPanel({ career, live, onChange, idPrefix = 'live', minute, plus }: {
  career: CareerState;
  live: LiveMatch;
  onChange: (change: LiveChange) => void;
  idPrefix?: string;
  /** The clock in play (and how far into a board), so a man sent off or helped off by now is shown as gone. At a
   *  break it is left out: everything drawn so far has happened. */
  minute?: number;
  plus?: number;
}) {
  const [duties, setDuties] = useState(false);
  const at = { minute: minute ?? 45, plus };
  const order = clockOrderAt(live, at);
  const emergency = emergencyKeeperOptions(career, minute ?? 46, plus ?? 0);
  const coverId = emergencyKeeperId(live);
  const cover = coverId && career.squad.find(p => p.id === coverId);
  const formationIndex = live.formationIndex ?? career.formationIndex;
  const formation = FORMATIONS[formationIndex] ?? FORMATIONS[0];
  const gone = liveGoneIds(live, minute ?? 999, minute === undefined ? undefined : plus);
  const nameOf = (id: string) => (career.squad.find(p => p.id === id)?.name ?? '').replace(' (Youth)', '').split(' ').slice(-1)[0];
  return (
    <div className="space-y-2" data-cm-live-tactics={idPrefix}>
      {emergency ? (
        <section aria-label="Emergency keeper" data-cm-emergency-keeper className="space-y-2 rounded-lg border border-primary/50 bg-card p-3">
          <h3 className="text-sm font-bold">{emergency.red ? 'Keeper sent off' : 'Keeper injured'}</h3>
          <p className="text-xs">Put someone already on the pitch in goal. Their spot stays empty. This costs no sub.</p>
          {emergency.choices.length ? (
            <div className="grid gap-1">
              {emergency.choices.map(({ player, from, penalty, rating }) => (
                <button type="button" key={player.id} data-cm-cover={player.id}
                  aria-label={`Put ${player.name} in goal, ${from}, ${rating} in goal`}
                  onClick={() => onChange({ kind: 'keeperCover', keeperId: emergency.keeperId, playerId: player.id })}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border px-2 text-left text-xs hover:border-primary">
                  <span className="min-w-0 break-words"><b>{from}</b> {player.name}</span>
                  <span className="shrink-0 text-right">{rating} in goal{penalty > 0 && <span className="block text-muted-foreground">−{penalty} off role</span>}</span>
                </button>
              ))}
            </div>
          ) : <p className="text-xs">No one on the pitch can take over.</p>}
        </section>
      ) : cover && !gone.has(cover.id) ? (
        <p role="status" data-cm-cover-active className="rounded-lg bg-secondary p-2 text-xs">{cover.name} is in goal. No sub used.</p>
      ) : null}
      <p className="text-[10px] text-muted-foreground leading-snug">
        For this match only, from the next minute. Your standing plan stays on the Tactics tab.
      </p>
      {(order || canOrderClock(live, at)) && (
        <section data-cm-manage-clock="" aria-label="Manage the clock" className="rounded-lg border border-border bg-card p-3 space-y-2">
          <h3 className="font-bold text-sm">Manage the clock</h3>
          <p className="text-xs text-muted-foreground">One call until {live.et ? 'extra time ends' : "90' plus added time"}. No sub needed.</p>
          {order ? (
            <p role="status" className="rounded-md bg-secondary p-2 text-xs">
              <b>{minuteLabel(order)} {CLOCK_PLANS[order.plan].label}</b> · {CLOCK_PLANS[order.plan].hint}
            </p>
          ) : (['protect', 'hurry'] as const).map(plan => (
            <button type="button" key={plan} data-cm-clock-plan={plan}
              className="min-h-[44px] block w-full border border-border hover:border-primary/60 rounded-md text-left text-xs p-2"
              onClick={() => onChange({ kind: 'manageClock', plan })}>
              <b>{CLOCK_PLANS[plan].label}</b>
              <span className="block text-muted-foreground">{CLOCK_PLANS[plan].hint}</span>
            </button>
          ))}
        </section>
      )}
      <FlankRoutePicker title="Flank buildup" plan={live.flankPlan} onChange={plan => onChange({ kind: 'flank', plan })} />
      <MarkingPicker career={career} live={live} minute={minute} plus={plus} plan={live.markingPlan}
        onChange={plan => onChange({ kind: 'marking', plan })} />
      <ReturnPressPicker career={career} live={live} minute={minute ?? 46} plus={plus}
        onSelect={target => onChange({ kind: 'returnPress', target })} />
      <DefensiveCornerPicker players={defensiveCornerPlayers(career, minute, plus)} order={live.defensiveCorner}
        onChange={order => onChange({ kind: 'defensiveCorner', order })} />
      <PhaseShapePicker order={live.phaseOrder}
        positionsFor={order => phasePositions(career, live, minute === undefined ? undefined : { minute, plus }, order)}
        onChange={order => onChange({ kind: 'phaseOrder', order })} />
      <AnalystDesk career={career} opponent={live.opponent} live={live}
        clock={{ minute: minute ?? 45, plus: minute === undefined ? live.added?.h1 : plus }}
        onMode={mode => onChange({ kind: 'analystWatch', mode })}
        onPress={target => onChange({ kind: 'returnPress', target })} />
      <ReturnToPlayMatchCard career={career} duringMatch />
      <InstructionsPicker
        value={liveInstructions(live)}
        onChange={instructions => onChange({ kind: 'instructions', instructions })}
        theirStyle={opponentStyle(career, live.opponent)}
        idPrefix={idPrefix}
      />
      <label className="flex items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground w-[4.5rem] shrink-0">Formation</span>
        <ClubSelect inline
          data-cm-live-formation={idPrefix}
          value={formationIndex}
          onChange={e => onChange({ kind: 'formation', formationIndex: Number(e.target.value) })}
        >
          {FORMATIONS.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}
        </ClubSelect>
      </label>
      <div className="rounded-lg border border-border bg-card">
        <button
          type="button"
          data-cm-live-duties-toggle={idPrefix}
          onClick={() => setDuties(d => !d)}
          className="w-full flex items-center justify-between px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
        >
          Duties
          <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', duties && 'rotate-180')} />
        </button>
        {duties && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 px-2 pb-2">
            {formation.slots.map((slot, i) => {
              const options = dutyOptions(slot);
              const current = live.duties?.[i] ?? null;
              const id = live.onPitch[i];
              return (
                <label key={i} className="flex items-center gap-1.5 min-w-0">
                  <span className="w-9 shrink-0 text-[9px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{slot.label}</span>
                  <span className={cn('w-16 shrink-0 truncate text-[10px]', id && gone.has(id) ? 'line-through text-muted-foreground' : 'text-foreground')} title={id && gone.has(id) ? 'Off the pitch' : undefined}>{id ? nameOf(id) : ''}</span>
                  <ClubSelect inline
                    data-cm-live-duty={`${idPrefix}:${i}`}
                    value={current ?? ''}
                    onChange={e => onChange({ kind: 'duty', slot: i, duty: (e.target.value || null) as Duty | null })}
                  >
                    <option value="">No duty</option>
                    {options.map(d => <option key={d} value={d}>{DUTY_INFO[d].label}</option>)}
                  </ClubSelect>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
