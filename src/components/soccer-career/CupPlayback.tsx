import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { bookmarkKey, changeCupBookmark, matchesReplay, readCupBookmarks, type CupBookmark, type CupReplayKey } from './cupBookmarks';
import { Bookmark, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { CupCoachNotes } from './CupCoachNotes';
import type { CupCoachNote } from '@/lib/soccerCareerCupCoach';
import { runningAggregate, type CupStep, type ReturnLeg } from '@/lib/soccerCareerCupPlayback';

const control = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-lg border border-border px-2 text-xs font-bold disabled:opacity-40';

export function CupPlayback({ club, opponent, steps, children, identity, initial, returnLeg, notes = [] }: {
  club: string; opponent: string | null; steps: CupStep[]; children: ReactNode;
  identity: CupReplayKey; initial?: CupBookmark; notes?: CupCoachNote[]; returnLeg?: ReturnLeg;
}) {
  const [stored, setStored] = useState(() => readCupBookmarks(identity.slot));
  const marks = stored.filter(mark => matchesReplay(mark, identity, steps.length));
  const [index, setIndex] = useState<number | null>(() =>
    marks.find(mark => mark.id === initial?.id)?.at ?? null);
  const [warning, setWarning] = useState('');
  const saved = marks.some(mark => mark.at === index);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (!event.key || event.key === bookmarkKey(identity.slot)) setStored(readCupBookmarks(identity.slot));
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [identity.slot]);
  const [playing, setPlaying] = useState(false);
  const [fast, setFast] = useState(false);
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const expanded = index !== null;
  const coach = useRef<HTMLButtonElement>(null);
  const [selected, select] = useState<number | null>(null);
  const reviewing = !expanded && selected !== null;
  const mode = expanded ? 'playing' : reviewing ? 'reviewing' : 'report';
  const wasOpen = useRef<string>('report');
  // Only align on open or close. Stepping through shots must not move the page.
  useLayoutEffect(() => {
    if (wasOpen.current === mode) return;
    const button = reviewing || (wasOpen.current === 'reviewing' && !expanded) ? coach.current : toggle.current;
    wasOpen.current = mode;
    button?.focus({ preventScroll: true });
    button?.scrollIntoView?.({ block: expanded || reviewing ? 'start' : 'nearest', behavior: 'instant' });
  }, [mode, expanded, reviewing]);
  const step = index === null ? null : steps[index];
  // Reserve the same space through the break, aggregate and kicks. The next
  // tap should stay on Next even when the commentary wraps on a phone.
  const hasStats = steps.some(moment => moment.attempts);
  const aggregate = runningAggregate(steps, returnLeg, index);
  const total = aggregate && aggregate.join('-') + ' on aggregate';
  const end = index === steps.length - 1;
  const qualifier = returnLeg && 'qualifier' in returnLeg ? returnLeg.qualifier : null;
  const legContext = qualifier && [
    qualifier.home === (index !== 0) ? 'Home' : 'Away', end && qualifier.decision,
  ].filter(Boolean).join(' · ');
  const detail = legContext ?? step?.statsCaption ?? step?.detail;
  // Older goal and penalty captions already include the combined score.
  const suffix = total && ' · ' + total;
  const caption = total && detail === total ? undefined
    : suffix && detail?.endsWith(suffix) ? detail.slice(0, -suffix.length) : detail;
  useEffect(() => {
    if (!playing || index === null || end) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === steps.length - 1) setPlaying(false);
    }, fast ? 1700 : 3400);
    return () => window.clearTimeout(timer);
  }, [playing, index, end, fast, steps.length]);
  if (steps.length < 2 || !opponent) return <>{children}</>;
  function toggleBookmark() {
    if (index === null) return;
    setPlaying(false);
    const result = changeCupBookmark(identity, index, !saved);
    if (typeof result === 'string') {
      setWarning(result === 'full' ? 'Remove a saved moment to make room.' : 'Can’t update bookmarks on this device.');
      return;
    }
    setStored(result);
    setWarning('');
  }
  function go(to: number | null) {
    setWarning('');
    setPlaying(false);
    setIndex(to);
  }
  // Use a gap so WebKit never keeps the old result card’s sibling margin on Close.
  return <div className="flex flex-col gap-2" data-active-cup-replay={expanded || reviewing ? '' : undefined}>
    {!step && !reviewing && children}
    <div className="flex gap-1.5">
      <button type="button" ref={toggle} aria-expanded={!!step} aria-controls={id}
        className={control + ' flex-1 bg-primary/10 text-foreground'} onClick={() => go(step ? null : 0)}>
        {step ? 'Close cup replay' : <><Play aria-hidden size={15} />Replay cup tie</>}
      </button>
      {!step && notes.length > 0 && <button type="button" ref={coach} aria-expanded={reviewing}
        className={control + ' flex-1 aria-expanded:border-primary'}
        onClick={() => select(reviewing ? null : 0)}>{reviewing ? 'Back to report' : 'Coach notes'}</button>}
      {step && <button type="button" className={control + ' w-24 aria-pressed:border-primary aria-pressed:text-primary'}
        onClick={toggleBookmark} aria-label="Bookmark this moment" aria-pressed={saved}>
        <Bookmark aria-hidden size={15} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Saved' : 'Save'}
      </button>}
    </div>
    {reviewing && <CupCoachNotes club={club} opponent={opponent} notes={notes} selected={selected} select={select} jump={go} />}
    {!step && !reviewing && marks.length > 0 && <div role="group" aria-label="Saved moments in this tie" className="grid gap-2">
      {marks.map(mark => <button type="button" key={mark.id} className={control + ' w-full break-words'}
        onClick={() => go(mark.at)}>Jump to {steps[mark.at].label} · Moment {mark.at + 1}</button>)}
    </div>}
    <section id={id} hidden={!step} aria-label="Cup replay"
      className="space-y-3 rounded-xl border border-border bg-muted/30 p-3 [@media(max-height:760px)]:space-y-2 [@media(max-height:760px)]:p-2">
      {step && index !== null && <>
        <div className="flex items-center gap-3 text-xs tabular-nums text-muted-foreground">
          <progress aria-label="Replay progress" className="h-1.5 min-w-0 flex-1 accent-primary" value={index + 1} max={steps.length} />
          {total && <span data-cup-aggregate="" aria-live="polite" className="font-bold text-primary">{total}</span>}
          <span>{index + 1} of {steps.length}</span>
        </div>
        <div role="status" aria-atomic="true" className={hasStats
          ? 'flex min-h-[13rem] flex-col gap-1.5 text-center [@media(max-height:600px)]:min-h-[11.75rem]'
          : 'flex min-h-[10.75rem] flex-col gap-1.5 text-center'}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-xs font-semibold [overflow-wrap:anywhere]">
            <span className="text-right">{club}</span>
            <strong className="text-2xl tabular-nums">{step.score.join('-')}</strong>
            <span className="text-left">{opponent}</span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-1.5">
            <h4 className="text-sm font-bold">{step.label}</h4>
            {step.shootout && <p className="text-xs font-bold text-primary">Penalties</p>}
            {caption && <p className="text-xs">{caption}</p>}
          </div>
          {step.attempts && <dl aria-label="Match stats" className="grid grid-cols-4 gap-1 rounded-lg bg-background/60 px-1 py-2 text-xs">
            {([['Shots', step.attempts.shots], ['On target', step.attempts.onTarget],
              ['Blocks', step.attempts.blocks], ['Saves', step.attempts.saves]] as const).map(([label, pair]) =>
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-bold tabular-nums">{pair.join('-')}</dd>
              </div>)}
          </dl>}
          {end && <p className="text-xs font-semibold">Replay complete</p>}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" className={control} disabled={index === 0} onClick={() => go(index - 1)} aria-label="Previous moment">
            <ChevronLeft aria-hidden size={16} />Back
          </button>
          <button type="button" className={control + ' bg-primary text-primary-foreground'}
            onClick={() => end ? go(0) : setPlaying(value => !value)}>
            {end ? <><RotateCcw aria-hidden size={14} />Restart</> : playing
              ? <><Pause aria-hidden size={14} />Pause</> : <><Play aria-hidden size={14} />Play</>}
          </button>
          <button type="button" className={control} disabled={end} onClick={() => go(index + 1)} aria-label="Next moment">
            Next<ChevronRight aria-hidden size={16} />
          </button>
        </div>
        <div className="flex gap-1.5">
          <button type="button" className={control + ' flex-1'} aria-pressed={fast} onClick={() => setFast(value => !value)}>2× speed</button>
          <button type="button" className={control + ' flex-1'} disabled={end} onClick={() => go(steps.length - 1)}>Skip to end</button>
        </div>
        {warning ? <p role="alert" className="text-xs font-semibold">{warning}</p>
          : saved ? <p aria-live="polite" className="text-xs">Saved in Season replays on this device. Tap Saved to remove it.</p>
            : <p className="text-xs text-muted-foreground">Only saved moments are shown. Replaying keeps your result and stats intact.</p>}
      </>}
    </section>
  </div>;
}
