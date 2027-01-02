import { useState } from 'react';
import { cn } from '@/lib/utils';
import { ArrowLeft, ArrowLeftRight, Gauge, LockKeyhole, Play } from 'lucide-react';
import { benchFor, tiringAtHalftime, matchRuleOf, subsLeftOf, pressOf, liveGoneIds, minuteLabel, playedBy, halftimePlanCall, halftimePlanLine } from '@/lib/clubManager';
import type { CareerState, CMPlayer, LiveChange, Mentality, TalkTone } from '@/lib/clubManager';
import { LiveTacticsPanel } from '@/components/club-manager/LiveTacticsPanel';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { TeamTalkRow } from '@/components/club-manager/TeamTalkRow';
import { HalftimeLineups } from '@/components/club-manager/HalftimeLineups';
import { inFixtureOrder, myClubFirst } from '@/lib/cmMatchDisplay';

interface HalftimeScreenProps {
  career: CareerState;
  onSub: (outId: string, inId: string) => void;
  onShape: (m: Mentality) => void;
  onTalk: (tone: TalkTone) => void;
  onSecondHalf: () => void;
  /** Round 1522: an instructions, formation or duty change for the second half. Without it the tile is not drawn. */
  onChange?: (change: LiveChange) => void;
}

const SHAPES: { id: Mentality; label: string; blurb: string }[] = [
  { id: 'defensive', label: 'Sit in', blurb: 'Protect what you have. Fewer chances either way.' },
  { id: 'balanced', label: 'As you were', blurb: 'No change. Play the half out the way you started it.' },
  { id: 'attacking', label: 'Go at them', blurb: 'Chase it. You will score more and concede more.' },
];

function fitnessTone(f: number): string {
  if (f >= 78) return 'text-emerald-400';
  if (f >= 62) return 'text-yellow-400';
  return 'text-destructive';
}

/**
 * Round 119: the dressing room.
 *
 * Every round since 105 built the club around the match. The match itself was
 * one call to a scoreline function, and the goal minutes in the report were
 * invented after the fact. This is the half-time whistle: the score as it
 * stands, who is running on empty, and two things you can actually do about
 * it before they go back out.
 */
export function HalftimeScreen({ career, onSub, onShape, onTalk, onSecondHalf, onChange }: HalftimeScreenProps) {
  const live = career.live;
  const [picking, setPicking] = useState<string | null>(null);
  const [readingLineups, setReadingLineups] = useState(false);
  const [tactics, setTactics] = useState(false);
  const benchRef = useRevealScroll<HTMLDivElement>(`sub:${picking ?? ''}`, { skipFirst: true });

  if (!live) return null;
  if (readingLineups) return <HalftimeLineups career={career} onBack={() => setReadingLineups(false)} />;
  if (tactics && onChange) {
    return (
      <div className="space-y-3" data-cm-ht-tactics>
        <button type="button" onClick={() => setTactics(false)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to the dressing room
        </button>
        <LiveTacticsPanel career={career} live={live} onChange={onChange} idPrefix="ht" />
      </div>
    );
  }

  const onPitch: CMPlayer[] = live.onPitch
    .map(id => career.squad.find(p => p.id === id))
    .filter((p): p is CMPlayer => !!p);
  /* Round 505: the bench is ordered for the man coming off, same position
     first, then the family, then the rest, freshest first inside a tier. */
  const bench = benchFor(career, picking ?? undefined);
  const tired = new Set(tiringAtHalftime(career).map(p => p.id));
  /* Round 1331: the match's own rule; changes at the break use no stoppage, so only the changes count here. */
  const subsLeft = subsLeftOf(career);
  const started = new Set(live.startXi);
  const beforeBreak = playedBy(45, live.added?.h1);
  /* Round 504: a man sent off in the first half is still in the eleven the
     save holds, and the engine refuses a sub for him, so his row says so and
     does nothing. A man down injured and not yet replaced is the one change
     worth making, so his row stays live and says why. Same set the engine
     draws from (liveGoneIds), split by cause. */
  const gone = liveGoneIds(live, 45);
  const sentOff = new Set((live.h1Cards ?? []).filter(c => c.kind === 'red' && c.id && c.minute <= 45).map(c => c.id as string));
  const injured = new Set((live.h1Injuries ?? []).filter(inj => inj.id && inj.minute <= 45).map(inj => inj.id as string));

  const press = pressOf(career);
  const venue = live.home === true ? 'at home' : live.home === false ? 'away' : 'neutral';
  const leading = live.myGoals > live.oppGoals;
  const level = live.myGoals === live.oppGoals;
  const mineFirst = myClubFirst(live.home);
  const [nameFirst, nameSecond] = inFixtureOrder(live.home, career.clubName, live.opponent);
  const [goalsFirst, goalsSecond] = inFixtureOrder(live.home, live.myGoals, live.oppGoals);
  const planned = halftimePlanCall(career, live);

  return (
    <div className="space-y-3">
      {/* ---- the score ---- */}
      <div className="bg-card border border-border rounded-xl p-4 text-center">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
          Half time {'·'} {live.compLabel} {'·'} {venue}
        </div>
        {/* Round 1340: home side first, like every scoreboard, my club picked out in green wherever it sits. The
            score's colour is about me (leading, level, behind) and stays so. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <span className={cn('text-sm [overflow-wrap:anywhere] text-right', mineFirst ? 'text-primary' : 'text-muted-foreground')}>{nameFirst}</span>
          <span
            className={cn(
              'text-3xl font-black tabular-nums whitespace-nowrap',
              leading ? 'text-emerald-400' : level ? 'text-foreground' : 'text-destructive',
            )}
          >
            {goalsFirst}-{goalsSecond}
          </span>
          <span className={cn('text-sm [overflow-wrap:anywhere] text-left', mineFirst ? 'text-muted-foreground' : 'text-primary')}>{nameSecond}</span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 italic">{live.read}</p>
      </div>

      <button type="button" onClick={() => setReadingLineups(true)} className="w-full rounded-xl border border-border bg-card p-3 text-left text-sm font-bold text-foreground">Starting XIs</button>
      {/* Round 1522: tonight's instructions, formation and duties, on their own screen with a way back. */}
      {onChange && (
        <button type="button" data-cm-ht-tactics-open onClick={() => setTactics(true)} className="w-full rounded-xl border border-border bg-card p-3 text-left text-sm font-bold text-foreground">
          Tactics <span className="block text-[10px] font-normal text-muted-foreground">Instructions, formation and duties for the second half</span>
        </button>
      )}

      {/* ---- shape ---- */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <Gauge className="w-3 h-3" /> How do you want the second half
        </div>
        {planned && <p className="mb-2 text-xs text-primary">Your halftime plan is ready. {halftimePlanLine(planned)} Choose a mentality below to override it.</p>}
        <div className="grid grid-cols-3 gap-1.5">
          {SHAPES.map(s => (
            <button
              key={s.id}
              onClick={() => onShape(s.id)}
              aria-pressed={s.id === (planned?.mentality ?? live.mentality)}
              className={cn(
                'rounded-lg border px-2 py-2 text-left transition-colors',
                (planned?.mentality ?? live.mentality) === s.id
                  ? 'border-primary bg-primary/10'
                  : 'border-border hover:border-primary/40',
              )}
            >
              <span className="block text-xs font-bold text-foreground">{s.label}</span>
              <span className="block text-[9px] text-muted-foreground leading-tight mt-0.5">{s.blurb}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ---- substitutions ---- */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <ArrowLeftRight className="w-3 h-3" /> Changes {'·'} {subsLeft} left
        </div>

        {subsLeft === 0 && (
          <p className="text-[10px] text-yellow-400 mb-1.5">You have used all {matchRuleOf(career).subs === 5 ? 'five' : 'three'}. Nobody else is coming off.</p>
        )}

        <div className="space-y-0.5">
          {onPitch.map(p => {
            const isTired = tired.has(p.id);
            const cameOn = !started.has(p.id);
            // A change for the restart is already committed. A first-half
            // substitute is still available to take off, even in added time.
            const entry = cameOn ? live.subs?.find(s => s.onId === p.id) : undefined;
            const playedFirstHalf = entry && beforeBreak(entry);
            const isSentOff = gone.has(p.id) && sentOff.has(p.id);
            const isDown = !isSentOff && gone.has(p.id) && injured.has(p.id);
            const locked = subsLeft === 0 || (cameOn && !playedFirstHalf) || isSentOff;
            return (
              <button
                key={p.id}
                onClick={() => setPicking(picking === p.id ? null : p.id)}
                data-cm-interval-out={p.id}
                aria-expanded={picking === p.id}
                disabled={locked}
                className={cn(
                  'w-full min-h-11 flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors',
                  picking === p.id ? 'border-primary bg-primary/10' : 'border-transparent enabled:hover:border-border',
                  locked && 'cursor-not-allowed',
                )}
              >
                <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">
                  {p.position}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs text-foreground truncate">{p.name}</span>
                  {cameOn && <span className="block text-[11px] text-primary">
                    {playedFirstHalf ? `On at ${minuteLabel(entry)}` : entry ? 'On at the break' : 'Substitute'}
                  </span>}
                  {isSentOff && <span className="block text-[11px] text-destructive">🟥 sent off</span>}
                  {isDown && <span className="block text-[11px] text-yellow-400">🩹 down, needs replacing</span>}
                  <span className="block text-[9px] text-muted-foreground">
                    {p.rating} rated {'·'} <span className={fitnessTone(p.fitness)}>{Math.round(p.fitness)} fit</span>
                    {isTired && <span className="text-destructive"> {'·'} blowing hard</span>}
                  </span>
                </span>
                {locked && <LockKeyhole aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
              </button>
            );
          })}
        </div>

        {picking && (
          <div ref={benchRef} className="mt-2 pt-2 border-t border-border/50">
            <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1">Bring on</div>
            {bench.length === 0 && (
              <p className="text-[10px] text-muted-foreground">Nobody fit is left on the bench.</p>
            )}
            <div className="space-y-0.5 max-h-56 overflow-y-auto">
              {bench.map(b => (
                <button
                  key={b.id}
                  data-cm-interval-in={b.id}
                  onClick={() => { onSub(picking, b.id); setPicking(null); }}
                  className="w-full min-h-11 flex items-center gap-2 rounded-lg border border-border hover:border-primary/50 px-2 py-1.5 text-left transition-colors"
                >
                  <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">
                    {b.position}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs text-foreground truncate">{b.name}</span>
                    <span className="block text-[9px] text-muted-foreground">
                      {b.rating} rated {'·'} <span className={fitnessTone(b.fitness)}>{Math.round(b.fitness)} fit</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ---- Round 135: the last thing you do before they go back out ----
           It sits HERE and not up next to the scoreline on purpose. The break
           runs in the order a real one does: read the score, pick a shape, make
           your changes, then say your piece and send them out. Putting the talk
           last also puts it directly above the button that ends the break, so
           the owner's no scroll rule holds: whatever you tap last, the way out
           is the next thing under your thumb. The read is repeated here because
           on a 390 wide phone the eleven names in the list above mean the line
           at the top of the screen is long gone by the time you get down here. */}
      <TeamTalkRow
        tone={live.talk ?? null}
        onTone={onTalk}
        read={live.read}
        when="at the interval"
        stale={press.lastTone === live.talk && press.toneRun >= 3}
      />

      <button
        onClick={onSecondHalf}
        className="w-full rounded-xl bg-primary text-primary-foreground font-bold py-3 hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
      >
        <Play className="w-4 h-4" /> Second half
      </button>
    </div>
  );
}
