import { useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { CoachPromiseRepairView } from '@/lib/soccerCareerProgramme';

const headings: Record<CoachPromiseRepairView['status'], string> = {
  available: 'Playing-time promise broken',
  agreed: 'One more season agreed',
  repaired: 'Playing-time promise repaired',
  missed: 'Revised playing-time target missed',
  excused: 'Playing-time review closed',
};

const reasons: Record<NonNullable<CoachPromiseRepairView['reason']>, string> = {
  injury: 'An injury reduced your availability, so the shortfall was excused.',
  suspension: 'A suspension reduced your availability, so the shortfall was excused.',
  'missing-evidence': 'There was too little league information to judge the target.',
  interrupted: 'The season ended before the review could be completed.',
  'club-changed': 'You left the club that made the promise.',
  retired: 'You retired before the review could be completed.',
};

export function CoachPromiseRepair({ view, onAgree }: { view: CoachPromiseRepairView; onAgree?: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(view.status);
  useLayoutEffect(() => {
    if (previous.current === 'available' && view.status === 'agreed') heading.current?.focus({ preventScroll: true });
    previous.current = view.status;
  }, [view.status]);

  return (
    <section data-coach-promise-repair={view.status} className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
      <h3 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">{headings[view.status]}</h3>
      <p>{view.club} promised {view.originalTarget} league appearances in {view.previousYear}. You played {view.originalAppearances}.</p>
      {view.status === 'available' ? <>
        <p>Keep the guaranteed transfer response this window, or agree a new target of {view.revisedTarget} league appearances in {view.reviewYear}.</p>
        <p className="text-muted-foreground">One more season gives you the starting-role selection boost. Any transfer request this window goes back to its usual chance of a response.</p>
        {onAgree && <Button type="button" data-accept-coach-repair onClick={onAgree} className="min-h-11 h-auto w-full whitespace-normal px-3 py-2 text-xs">Give the coach one season</Button>}
      </> : view.status === 'agreed' ? <>
        <p>Your {view.reviewYear} target is {view.revisedTarget} league appearances at {view.club}. The season review counts your actual league games.</p>
        {view.waivesTransferGuarantee && <p className="text-muted-foreground">Transfer requests use their usual chance of a response this window.</p>}
      </> : <>
        <p>{view.reviewAppearances === null
          ? `No league appearance total was recorded for the ${view.reviewYear} review.`
          : `You played ${view.reviewAppearances} of the ${view.revisedTarget} league appearances agreed for ${view.reviewYear}.`}</p>
        {view.reason && <p className="text-muted-foreground">{reasons[view.reason]}</p>}
      </>}
    </section>
  );
}
