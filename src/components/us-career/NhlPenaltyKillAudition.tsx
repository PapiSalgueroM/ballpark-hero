import { useLayoutEffect, useRef, useState } from 'react';
import { expectedKillLook, KILL_LABEL, killAuditionScore, killLook, killReadLabel, retainedKillRole, type KillBooking, type KillRead } from '@/lib/nhlPenaltyKill';
import type { UsCareerCore } from '@/lib/usCareerSport';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-bold hover:border-primary disabled:opacity-50';
const coverages: KillRead[] = ['point', 'seam'];

export default function NhlPenaltyKillAudition({ career, saved, disabled, onBook }: {
  career: UsCareerCore; saved?: KillBooking; disabled: boolean; onBook: (booking: KillBooking) => void;
}) {
  const [reads, setReads] = useState<KillRead[] | null>(null);
  const [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    if (started.current) (reads ? heading.current : trigger.current)?.focus({ preventScroll: true });
  }, [reads, review]);
  const first = retainedKillRole(career);
  const call = reads && killLook(career, review ? reads.slice(0, -1) : reads);
  const score = reads ? killAuditionScore(career, reads) : 0;
  const scout = expectedKillLook(career) === 'point' ? 'shots from the point' : 'passes through the seam';

  if (!reads) return <button ref={trigger} data-us-programme-choice="tactics:penalty-kill" className={button + ' w-full text-left aria-pressed:border-primary aria-pressed:bg-primary/10'} disabled={disabled} aria-pressed={!!saved} onClick={() => { started.current = true; setReads([]); setReview(false); }}>
    <span className="block">{KILL_LABEL}</span>
    <span className="block text-xs font-normal">{saved ? `${killReadLabel[saved.coverage]} selected. Reopen the audition.` : 'Read three practice shifts to earn a spot on the penalty kill.'}</span>
  </button>;

  return <section aria-label={KILL_LABEL} className="space-y-2 rounded-lg border border-primary/50 p-3 text-sm">
    <h4 ref={heading} tabIndex={-1} className="font-bold">{KILL_LABEL}</h4>
    <p>Read two of three practice shifts correctly to earn the {first ? 'first' : 'second'} unit. The point is the blue line. The seam is the passing lane across the middle.</p>
    <div aria-live="polite" className="space-y-2">
      {review ? <>
        <p><b>Shift {reads.length}.</b> {reads.at(-1) === call ? 'You clear the puck.' : 'The power play scores.'} {call === 'point' ? 'Pressure at the blue line cuts off the shot.' : 'Holding the middle takes away the cross-ice pass.'}</p>
        <button className={button} disabled={disabled} onClick={() => setReview(false)}>{reads.length === 3 ? 'See audition result' : 'Next practice shift'}</button>
      </> : reads.length < 3 ? <>
        <p><b>Shift {reads.length + 1} of 3.</b> {call === 'point' ? 'The puck goes high. The defender winds up behind a screen.' : 'The puck carrier draws you wide. A second attacker slips open across the slot.'}</p>
        <div className="grid grid-cols-2 gap-2">{coverages.map(read => <button className={button} disabled={disabled} key={read} onClick={() => { setReads([...reads, read]); setReview(true); }}>{killReadLabel[read]}</button>)}</div>
      </> : <>
        <p><b>{score}/3 practice clears.</b> {score >= 2 ? 'You made the unit.' : 'The coaches want another look. Practice again to earn a booking.'}</p>
        {score >= 2 && <>
          <p>Your scout expects more {scout}. Choose the coverage you will take into games. Teams that faced your unit last season will look for the lane you left open.</p>
          <p>One shift per {first ? 'two' : 'three'} games played replaces one of five attacking turns that game. Clear at least three quarters of 12 or more shifts to earn next season's first unit and 5% more on a same-club offer, rounded to the nearest $100K with a $100K minimum raise.</p>
          <div className="grid grid-cols-2 gap-2">{coverages.map(coverage => <button className={button} disabled={disabled} key={coverage} onClick={() => { onBook({ reads: [...reads], coverage }); setReads(null); }}>{killReadLabel[coverage]} in games</button>)}</div>
        </>}
      </>}
    </div>
    <button className={button} onClick={() => setReads(null)}>Back to tactics</button>
  </section>;
}
