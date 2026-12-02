import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { academyCohortPreview, academyCohortReunions, bookedAcademyCohort, readAcademyCohort, readAcademyCohortCancellation, withAcademyCohortChoice } from '@/lib/soccerCareerAcademyCohort';
import type { CareerState, ClubData } from '@/lib/soccerCareerEngine';

type Props = {
  career: CareerState;
  clubs: ClubData[];
  onCareer?: (update: (previous: CareerState) => CareerState) => void;
};

const fixtureYear = (year: number) => year + '/' + String(year + 1).slice(-2);
const choiceButton = 'min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary';

export function AcademyInvitations({ career, clubs, onCareer }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const record = readAcademyCohort(career);
  const preview = !record && career.phase === 'youth' && onCareer
    ? bookedAcademyCohort(career) ?? academyCohortPreview(career, clubs) : null;
  if (!record && !preview) {
    const cancelled = career.phase === 'contract_offer' && readAcademyCohortCancellation(career);
    return cancelled ? <p className="rounded-lg border border-border p-3 text-sm" role="status">
      {cancelled.trialClub} was unavailable at graduation, so the booking fell through. Your usual academy year and contract offers went ahead.
    </p> : null;
  }

  const selected = career.academyCohortChoice;
  const pick = (choice: 'trial' | 'showcase' | null) =>
    onCareer?.(previous => previous === career ? withAcademyCohortChoice(previous, clubs, choice) : previous);
  const title = record ? 'Academy teammates' : 'Academy invitations';
  const meetings = record && open ? academyCohortReunions(career) : [];

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button ref={trigger} type="button" data-academy-invitations-open className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-primary">
        <span className="font-bold">{title}</span>
        <span className="text-xs text-muted-foreground">{record ? 'View paths' : selected === 'trial' ? 'Trial booked' : selected === 'showcase' ? 'Showcase booked' : 'Choose a session'} ›</span>
      </button>
    </DialogTrigger>
    <DialogContent data-academy-invitations className="flex max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_1.5rem)] max-w-md flex-col gap-2 p-4 [&>button:last-child]:right-1 [&>button:last-child]:top-1 [&>button:last-child]:flex [&>button:last-child]:min-h-11 [&>button:last-child]:min-w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center"
      onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}>
      <DialogTitle ref={heading} tabIndex={-1} className="pr-10">{title}</DialogTitle>
      <DialogDescription>{record ? 'Your fictional academy group from ' + fixtureYear(record.year) : 'Two invitations land on the same day. Pick where to spend it.'}</DialogDescription>
      <div className="min-h-0 space-y-3 overflow-y-auto text-sm leading-relaxed">
        {preview && <>
          <p>Your fictional academy teammates are {preview.peers.map(p => p.name + ' (' + p.position + ')').join(' and ')}.</p>
          <p className="text-xs text-muted-foreground">For example, book the showcase, finish your academy year, then check Academy teammates to see who signed at {preview.trialClub}.</p>
          <div className="space-y-2 rounded-xl border border-blue-400/40 bg-blue-400/5 p-3">
            <h3 className="font-bold">Trial at {preview.trialClub}</h3>
            <p>Take the trial yourself and a one-year senior offer will be waiting at graduation. Those are the terms at this club even if it would have offered you a longer deal.</p>
            <button type="button" className={choiceButton} aria-pressed={selected === 'trial'} onClick={() => pick('trial')}>{selected === 'trial' ? 'Trial booked' : 'Take the trial'}</button>
          </div>
          <div className="space-y-2 rounded-xl border border-amber-400/45 bg-amber-400/5 p-3">
            <h3 className="font-bold">Team showcase</h3>
            <p>Play with your academy group and give a teammate the trial spot. Working on distribution can add one passing point within your development limit.</p>
            <button type="button" className={choiceButton} aria-pressed={selected === 'showcase'} onClick={() => pick('showcase')}>{selected === 'showcase' ? 'Showcase booked' : 'Play the showcase'}</button>
          </div>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">? Rules and example</summary>
            <p>You can change your choice until you advance the academy year. A trial guarantees the offer and leaves you free to sign elsewhere. You can also leave both invitations open and play your usual academy year.</p>
          </details>
          {selected && <button type="button" className={choiceButton} onClick={() => pick(null)}>Clear booking</button>}
        </>}
        {record && <>
          <p>{record.choice === 'trial' ? 'You took the trial at ' + record.trialClub + ' and earned a one-year offer.' :
            'You played the team showcase. ' + (record.trainingGain ? 'Your passing grew by ' + record.trainingGain + ' point.' : 'Your passing was already at its development limit.')}</p>
          <ul className="space-y-2">{record.peers.map(peer => <li key={peer.id} className="rounded-lg border border-border p-3">
            <strong>{peer.name}</strong> · {peer.position}
            <p className="text-xs text-muted-foreground">{peer.club ? peer.club + ' through ' + fixtureYear(peer.throughYear!) : 'Left the academy without a senior deal.'}</p>
          </li>)}</ul>
          {meetings.length > 0 && <ul className="space-y-1">{meetings.map(row => <li key={[row.peerId, row.kind, row.year, row.competition].join(':')}>
            {fixtureYear(row.year)} · {row.kind === 'teammate' ? 'You and ' + row.name + ' were both at ' + row.club + '.' :
              'Your club met ' + row.name + '’s ' + row.club + (row.competition ? ' in ' + row.competition : '') + '.'}
          </li>)}</ul>}
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
