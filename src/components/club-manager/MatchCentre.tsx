import { MarkingPicker } from './MarkingPicker';
import type { MarkingPlan } from '@/lib/clubManagerMarking';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { ChevronLeft, Play, Zap } from 'lucide-react';
import type { BenchOrder, CareerState, MatchFacts, FormResult, TalkTone } from '@/lib/clubManager';
import { FaCupBench } from './FaCupBench';
import { toLeague, dugoutOf, defensiveCornerPlayers, withUpcomingMatchAvailability, faCupTeamSheet } from '@/lib/clubManager';
import { uclMatchSelection, uclNeedsCover } from '@/lib/clubManagerUclRegistration';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import { DUGOUT_MADE_UP_TITLE, DUGOUT_PARTIAL_TITLE } from '@/lib/realDugouts';
import { StarterFitnessCard } from '@/components/club-manager/StarterFitnessCard';
import { BenchOrderCard } from '@/components/club-manager/BenchOrderCard';
import { TeamTalkRow } from '@/components/club-manager/TeamTalkRow';
import { inFixtureOrder, myClubFirst } from '@/lib/cmMatchDisplay';
import { AI_STYLES, opponentStyle } from '@/lib/clubManagerTactics';
import { flankWarnings, kickoffFlankPlayers, type FlankPlan } from '@/lib/clubManagerFlank';
import { FlankRoutePicker } from './FlankRoutePicker';
import { PhaseShapePicker } from './PhaseShapePicker';
import { phasePositions, type PhaseOrder } from '@/lib/clubManagerPhaseShapes';
import { AnalystDesk } from './AnalystDesk';
import { ReturnToPlayMatchCard } from './ReturnToPlayCard';
import type { AnalystMode } from '@/lib/clubManagerAnalyst';
import type { DefensiveCornerOrder } from '@/lib/clubManagerDefensiveCorners';
import { DefensiveCornerPicker } from './DefensiveCornerPicker';
import { DismissalPlanPicker } from './DismissalPlanPicker';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';
import { FitnessBenchPicker } from './FitnessBenchPicker';
import type { FitnessBenchPlan } from '@/lib/clubManagerFitnessBench';
import { LateEqualizerPicker } from './LateEqualizerPanel';
import type { LateEqualizerPlan } from '@/lib/clubManagerLateEqualizer';

/**
 * Round 157: the pre-match facts screen, modelled on what a matchday app
 * shows before kick off and built only from what this save has really
 * simulated. Form is the last five results this world actually played,
 * the head-to-head is matches YOU played against them, and the win chances
 * are the engine's own odds from the exact formula the match will be drawn
 * with, labelled as engine odds because inventing a fan vote would be a lie.
 *
 * The team talk lives here now, out of the way of the Play button on the
 * hub, because the owner said the talk was being forced on him every match.
 * It is one optional row: say nothing and they go out as they came in.
 */

const FORM_CHIP: Record<FormResult, string> = {
  W: 'bg-emerald-500/20 text-emerald-400',
  D: 'bg-yellow-500/20 text-yellow-400',
  L: 'bg-red-500/20 text-red-400',
};

function FormRow({ form, align }: { form: FormResult[]; align: 'left' | 'right' }) {
  if (!form.length) {
    return <span className="text-[9px] text-muted-foreground">No matches yet</span>;
  }
  return (
    <span className={cn('inline-flex gap-1', align === 'right' && 'flex-row-reverse')}>
      {form.map((f, i) => (
        <span key={i} className={cn('w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center', FORM_CHIP[f])}>
          {f}
        </span>
      ))}
    </span>
  );
}

interface MatchCentreProps {
  career: CareerState;
  facts: MatchFacts;
  clubColor: string;
  tone: TalkTone | null;
  onTone: (tone: TalkTone) => void;
  talkRead: string | null;
  talkStale: boolean;
  onChangeLineup?: () => void;
  onOpenCups?: () => void;
  onQuickSim: (order?: BenchOrder, flankPlan?: FlankPlan, phaseOrder?: PhaseOrder, analystMode?: AnalystMode,
    defensiveCorner?: DefensiveCornerOrder, dismissalPlan?: DismissalPlan, fitnessBenchPlan?: FitnessBenchPlan,
    lateEqualizerPlan?: LateEqualizerPlan, markingPlan?: MarkingPlan, faCupBench?: string[]) => void;
  /** Round 158's animated viewer, which Round 472 made the one live way in. */
  onLive: (flankPlan?: FlankPlan, phaseOrder?: PhaseOrder, analystMode?: AnalystMode, defensiveCorner?: DefensiveCornerOrder,
    dismissalPlan?: DismissalPlan, fitnessBenchPlan?: FitnessBenchPlan, lateEqualizerPlan?: LateEqualizerPlan, markingPlan?: MarkingPlan, faCupBench?: string[]) => void;
  onBack: () => void;
}

export function MatchCentre({
  career, facts, clubColor, tone, onTone, talkRead, talkStale, onQuickSim, onLive, onBack, onChangeLineup, onOpenCups,
}: MatchCentreProps) {
  const f = facts;
  const [markingPlan, setMarkingPlan] = useState<MarkingPlan | null>(null);
  const [flankPlan, setFlankPlan] = useState<FlankPlan | null>(null);
  const [phaseOrder, setPhaseOrder] = useState<PhaseOrder | null>(null);
  const [analystMode, setAnalystMode] = useState<AnalystMode | null>(null);
  const [cornerOrder, setCornerOrder] = useState<DefensiveCornerOrder | null>(null);
  const [dismissalPlan, setDismissalPlan] = useState<DismissalPlan | null>(null);
  const [fitnessBenchPlan, setFitnessBenchPlan] = useState<FitnessBenchPlan | null>(null);
  const [lateEqualizerPlan, setLateEqualizerPlan] = useState<LateEqualizerPlan | null>(null);
  const selection = uclMatchSelection(withUpcomingMatchAvailability(career), f.uclSquad);
  const cup = career?.faCup2026 === 1 ? faCupTeamSheet(career) : null;
  const [manual, setManual] = useState<{ fixture: string; ids: string[] } | null>(null);
  const fixture = cup ? JSON.stringify([career.season, career.week, f.opponent, cup.starters, cup.available.map(p => p.id)]) : '';
  const named = cup && (manual?.fixture === fixture ? manual.ids : cup.suggested);
  const reserved = [...new Set([fitnessBenchPlan?.inId, dismissalPlan?.mode === 'rebuild' ? dismissalPlan.defenderId : undefined]
    .filter((id): id is string => !!id))];
  const matchSquad = cup && named ? { ...selection, squad: selection.squad.filter(p =>
    cup.starters.includes(p.id) || named.includes(p.id)) } : selection;
  const cornerPlayers = defensiveCornerPlayers(selection);
  const omitted = f.uclSquad ? career.squad.filter(p => career.xiIds.includes(p.id) && !f.uclSquad!.includes(p.id)) : [];
  const pair = flankPlan && kickoffFlankPlayers(selection, flankPlan.side, flankPlan.support);
  const selected: [FlankPlan?, PhaseOrder?, AnalystMode?, DefensiveCornerOrder?, DismissalPlan?, FitnessBenchPlan?, LateEqualizerPlan?, MarkingPlan?, string[]?] = [flankPlan ?? undefined];
  if (phaseOrder) selected[1] = phaseOrder;
  if (analystMode) selected[2] = analystMode;
  if (cornerOrder && cornerPlayers.some(p => p.id === cornerOrder.playerId)) selected[3] = cornerOrder;
  if (dismissalPlan) selected[4] = dismissalPlan;
  if (fitnessBenchPlan) selected[5] = fitnessBenchPlan;
  if (lateEqualizerPlan) selected[6] = lateEqualizerPlan;
  if (markingPlan) selected[7] = markingPlan;
  if (named) selected[8] = named;
  const startQuick = (order?: BenchOrder) => onQuickSim(order, ...selected);
  const startLive = () => onLive(...selected);
  /* Round 1522: the style they play (keyed, no draw), the one the engine reads. */
  const style = career?.clubStrengths ? opponentStyle(career, f.opponent) : null;
  const venue = f.home === true ? 'Home' : f.home === false ? 'Away' : 'Neutral venue';
  const myPosLabel = f.myPos ? `#${f.myPos}` : null;
  const oppPosLabel = f.oppPos
    ? `#${f.oppPos}${f.oppLeagueName ? ` in ${toLeague(f.oppLeagueName)}` : ''}`
    : f.oppLeagueName ? `Plays in ${toLeague(f.oppLeagueName)}` : null;
  /* Round 1340: the tie, the form and the ones to watch read home side first, like a scoreboard, each side marked
     data-cm-mc-side. Your club keeps its green name and its colour dot wherever it sits; the first side is aligned
     toward VS from the left and the second from the right. The odds and the meetings stay yours. */
  const mineFirst = myClubFirst(f.home);
  const myBlock = (
    <div className={cn('flex-1 min-w-0', mineFirst ? 'text-right' : 'text-left')} data-cm-mc-side="me">
      <div className="text-sm font-bold text-primary [overflow-wrap:anywhere]">{career.clubName}</div>
      {myPosLabel && <div className="text-[9px] text-muted-foreground">{myPosLabel} in league</div>}
    </div>
  );
  /* Round 1606: who is in their dugout, the display slot's fact: a real opening day manager by name only, a made
     up one marked so. A real manager's display name is separate from the simulated club style. */
  const oppDugout = dugoutOf(career, f.opponent);
  const oppBlock = (
    <div className={cn('flex-1 min-w-0', mineFirst ? 'text-left' : 'text-right')} data-cm-mc-side="opp">
      <div className="text-sm font-bold text-foreground [overflow-wrap:anywhere]">{f.opponent}</div>
      {oppPosLabel && <div className="text-[9px] text-muted-foreground [overflow-wrap:anywhere]">{oppPosLabel}</div>}
      {oppDugout && (
        <div className={cn('text-[9px] text-muted-foreground flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0', mineFirst ? 'justify-start' : 'justify-end')} data-cm-mc-dugout={oppDugout.real ? 'real' : 'made-up'}>
          <span className="min-w-0 max-w-full break-words">Manager: {oppDugout.name}</span>
          {!oppDugout.real && <MadeUpTag title={oppDugout.partial ? DUGOUT_PARTIAL_TITLE : DUGOUT_MADE_UP_TITLE} />}
        </div>
      )}
    </div>
  );
  const myDot = <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: clubColor }} />;
  const [formFirst, formSecond] = inFixtureOrder(f.home, { side: 'me', form: f.myForm }, { side: 'opp', form: f.oppForm });
  const myWatch = (
    <div className={mineFirst ? undefined : 'text-right'} data-cm-mc-side="me">
      {f.myDanger.map(n => (
        <p key={n} className="text-[11px] text-foreground [overflow-wrap:anywhere]">⚽ {n}</p>
      ))}
      {f.myDanger.length === 0 && <p className="text-[10px] text-muted-foreground">-</p>}
    </div>
  );
  const oppWatch = (
    <div className={mineFirst ? 'text-right' : undefined} data-cm-mc-side="opp">
      {f.oppDanger.map(n => (
        <p key={n} className="text-[11px] text-muted-foreground [overflow-wrap:anywhere]">⚠️ {n}</p>
      ))}
      {f.oppDanger.length === 0 && <p className="text-[10px] text-muted-foreground">-</p>}
    </div>
  );

  return (
    <div className="max-w-md mx-auto space-y-3">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> Club home
      </button>

      {/* The tie */}
      <div className="bg-card border border-border rounded-2xl p-4 text-center">
        <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2">{f.compLabel}</div>
        <div className="flex items-center justify-center gap-3">
          {mineFirst ? <>{myBlock}{myDot}</> : oppBlock}
          <div className="px-2.5 py-1 rounded-lg bg-secondary text-xs font-bold text-muted-foreground shrink-0">VS</div>
          {mineFirst ? oppBlock : <>{myDot}{myBlock}</>}
        </div>
        <div className="text-[10px] text-muted-foreground mt-1.5">
          {venue} · their strength ~{f.oppStrength} · your XI ~{f.myStrength}
        </div>
        {/* Round 1522: how they play, and what tends to work against it. Set your instructions on the Tactics tab. */}
        {style && AI_STYLES[style] && (
          <div className="text-[10px] text-foreground mt-1 leading-snug" data-cm-mc-style={style}>
            <span className="font-bold">{AI_STYLES[style].emoji} In this sim they play {AI_STYLES[style].label}.</span>{' '}
            <span className="text-muted-foreground">{AI_STYLES[style].blurb} {AI_STYLES[style].read}</span>
          </div>
        )}
        {/* Round 781: the first leg before a second leg, so you know what tonight has to do. */}
        {f.firstLeg && (
          <div className="text-[10px] text-foreground mt-1 tabular-nums" data-cm-first-leg={`${f.firstLeg.mine}-${f.firstLeg.theirs}`}>
            First leg {f.firstLeg.mine}-{f.firstLeg.theirs} {f.firstLeg.home ? 'at home' : 'away'}.{' '}
            {f.firstLeg.mine > f.firstLeg.theirs ? 'You lead on aggregate going in.' : f.firstLeg.mine < f.firstLeg.theirs ? 'You trail on aggregate going in.' : 'Level on aggregate going in.'}
          </div>
        )}

        {/* Form, both dugouts */}
        <div className="flex items-center justify-between mt-3 px-1">
          <span className="inline-flex" data-cm-mc-side={formFirst.side}><FormRow form={formFirst.form} align="left" /></span>
          <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Form</span>
          <span className="inline-flex" data-cm-mc-side={formSecond.side}><FormRow form={formSecond.form} align="right" /></span>
        </div>

        {/* Engine odds. Ours, honestly labelled, never a fake fan vote. */}
        <div className="mt-3">
          <div className="flex h-2 rounded-full overflow-hidden bg-secondary">
            <div className="bg-emerald-500/80" style={{ width: `${f.odds.win}%` }} />
            <div className="bg-yellow-500/70" style={{ width: `${f.odds.draw}%` }} />
            <div className="bg-red-500/70" style={{ width: `${f.odds.loss}%` }} />
          </div>
          <div className="flex items-center justify-between text-[9px] text-muted-foreground mt-1">
            <span className="text-emerald-400 font-bold">Win {f.odds.win}%</span>
            <span>Draw {f.odds.draw}%</span>
            <span className="text-red-400 font-bold">They win {f.odds.loss}%</span>
          </div>
          <div className="text-[8px] text-muted-foreground/70 mt-0.5">Engine odds for normal buildup, before the team talk and matchday changes.</div>
        </div>
      </div>

      {f.uclListAvailable && <section className="rounded-xl border border-border bg-card p-3 text-xs" aria-label="European match eligibility">
        <strong>European squad · {f.uclSquad ? `${selection.squad.length} registered at the club` : 'Automatic selection'}</strong>
        {f.uclSquad ? <p className="mt-1">{omitted.length ? `Outside the list from your usual XI: ${omitted.map(p => p.name).join(', ')}.` : 'Your selected starters are on the list.'} Only registered players can start or come off the bench.</p> : <p className="mt-1">Play with your full squad, or submit a list in Cups, Champions League.</p>}
        {uclNeedsCover(career, f.uclSquad) && <p className="mt-1 font-semibold">Your list needs available cover before kickoff.</p>}
        {onOpenCups && <button type="button" className="min-h-11 font-semibold text-primary" onClick={onOpenCups}>Open Cups</button>}
      </section>}
      <StarterFitnessCard career={selection} onChangeLineup={onChangeLineup} />
      {cup && named && <FaCupBench available={cup.available} suggested={cup.suggested}
        named={named} reserved={reserved} onChange={ids => setManual({ fixture, ids })} />}

      {/* Ones to watch */}
      {(f.myDanger.length > 0 || f.oppDanger.length > 0) && (
        <div className="bg-card border border-border rounded-xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">🔥 Ones to watch</div>
          <div className="grid grid-cols-2 gap-3">
            {mineFirst ? <>{myWatch}{oppWatch}</> : <>{oppWatch}{myWatch}</>}
          </div>
        </div>
      )}

      {/* Head to head: matches you actually played against them in this save */}
      {f.h2h.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">📖 Your meetings</div>
          <div className="space-y-0.5">
            {f.h2h.map((h, i) => (
              <div key={i} className="flex items-center gap-2 text-[11px]">
                <span className={cn('w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center shrink-0', FORM_CHIP[h.res])}>
                  {h.res}
                </span>
                <span className="font-bold text-foreground">{h.score}</span>
                <span className="text-muted-foreground truncate">{h.home === false ? 'away' : h.home === true ? 'home' : 'neutral'}</span>
                <span className="text-[9px] text-muted-foreground/70 ml-auto shrink-0">S{h.season}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* The talk, if you want one. Optional by design. */}
      <TeamTalkRow tone={tone} onTone={onTone} read={talkRead} when="before kick off" stale={talkStale} />

      <FlankRoutePicker title="Kickoff buildup" plan={flankPlan} onChange={setFlankPlan}>
        <p className="pb-2 text-xs">Choose how to start against {f.opponent}. Play Live and Quick Sim both use this call for this match.</p>
        {flankPlan && !pair && <p className="pb-2 text-xs">This lineup has no available pair for that route.</p>}
        {pair && <p className="pb-1 text-xs font-semibold">Projected from your current lineup</p>}
        {pair && <dl className="grid grid-cols-2 gap-2 pb-2 text-xs" aria-label="Starting flank pair">
          {(pair.runner ? [['Winger', pair.winger], [flankPlan?.support === 'short' ? 'Checking short' : 'Far post', pair.runner]] as const
            : [['Fullback', pair.fullback], ['Winger', pair.winger]] as const).map(([role, player]) =>
            <div key={role} className="min-w-0 rounded-md bg-secondary/50 p-2">
              <dt className="text-muted-foreground">{role}</dt>
              <dd className="break-words font-bold">{player.name}{player.generated && <MadeUpTag className="ml-1" />}</dd>
              <dd>{player.fitness}% fit</dd>
            </div>)}
        </dl>}
        {flankPlan && pair && <div role="status">
          {flankWarnings(flankPlan, pair).map(warning => <p key={warning} className="mb-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs">{warning}</p>)}
        </div>}
      </FlankRoutePicker>
      <MarkingPicker career={selection} plan={markingPlan} onChange={setMarkingPlan} />
      <PhaseShapePicker order={phaseOrder} positionsFor={order => phasePositions(selection, undefined, undefined, order)} onChange={setPhaseOrder} />
      <DefensiveCornerPicker players={cornerPlayers} order={cornerOrder} onChange={setCornerOrder} />
      <AnalystDesk career={selection} opponent={f.opponent} mode={analystMode ?? undefined} onMode={setAnalystMode} />
      <ReturnToPlayMatchCard career={matchSquad} />
      <DismissalPlanPicker career={matchSquad} plan={dismissalPlan} onChange={setDismissalPlan} />
      <FitnessBenchPicker career={matchSquad} plan={fitnessBenchPlan} onChange={setFitnessBenchPlan} />
      <LateEqualizerPicker plan={lateEqualizerPlan} onChange={setLateEqualizerPlan} />
      <BenchOrderCard key={career.season + ':' + career.week} career={matchSquad} onSim={startQuick} fitnessPlanSet={fitnessBenchPlan !== null} />

      {/* Actions. Round 472: one match, two ways through it. There used to be
          three buttons here and two of them were the same fixture with the
          theatre turned off, so Play Match and Watch Live are one thing now:
          play it live. Same seed, same result either way, so choosing the
          quick one costs you nothing but the ninety minutes. */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={startLive}
          data-cm-way="live"
          className="inline-flex items-center justify-center gap-1 px-2 py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:opacity-90 transition-opacity"
        >
          <Play className="w-4 h-4" /> Play Live
        </button>
        <button
          onClick={() => startQuick()}
          data-cm-way="quick"
          className="inline-flex items-center justify-center gap-1 px-2 py-3 bg-secondary text-foreground rounded-xl font-bold text-sm hover:bg-secondary/70 transition-colors"
        >
          <Zap className="w-4 h-4" /> Quick Sim
        </button>
      </div>
      <p className="text-[9px] text-muted-foreground text-center">
        Play Live puts it on the pitch at your speed, with the dressing room at the break and subs and shape in your hands. Quick Sim goes straight to the report and the coach makes your subs. Same engine either way, so there is no penalty for skipping.
      </p>
    </div>
  );
}

export default MatchCentre;
