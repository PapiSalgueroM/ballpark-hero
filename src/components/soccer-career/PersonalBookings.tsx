import {
  emptyDiscipline, settleSpanishCards, visibleDiscipline,
  type LeagueDiscipline, type PersonalCard, type PersonalDiscipline,
} from '@/lib/soccerCareerSpanishDiscipline';

const reason = {
  'five-yellows': 'five league yellows',
  'second-yellow': 'two yellows in one game',
  red: 'a straight red',
};

const labels: Record<PersonalCard['kind'], string> = {
  yellow: 'Yellow card',
  'second-yellow': 'Second yellow',
  red: 'Straight red',
};

/** Keep a live player's status tied to the clock, even when the next card is already in the feed. */
export function PersonalBookings({ record, when, lastGame }: {
  record?: PersonalDiscipline;
  when: 'preview' | 'report' | number;
  lastGame: boolean;
}) {
  if (!record) return null;
  const { suspended, back, yellowsBefore } = record;
  const minute = when === 'preview' ? 0 : when === 'report' ? 90 : when;
  const visible = visibleDiscipline(record, minute);
  const { cards } = visible;
  const { after, ban } = settleSpanishCards({ ...emptyDiscipline(), cycle: yellowsBefore }, visible, lastGame);
  const dismissal = ban === 'red' || ban === 'second-yellow';
  const warning = when !== 'report' && !lastGame && !suspended && !dismissal && after.cycle === 4;
  if (!cards.length && !suspended && !warning && !back) return null;
  function consequence() {
    if (dismissal) return lastGame ? null : 'You miss the next league game.';
    if (warning) return 'Four yellows. One more means a league ban.';
    if (!cards.length) return null;
    if (after.cycle) return after.cycle + ' of 5 league yellows.';
    if (lastGame) return 'Fifth yellow. It’s the last day, so there’s no ban.';
    return minute < 90 ? 'Fifth yellow. If it stands, you miss the next league game.'
      : 'Fifth yellow. You miss the next league game.';
  }
  const note = consequence();
  return <div role="group" aria-label="Your match discipline" className="my-1 space-y-1 rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed">
    {suspended ? <p className="font-semibold">
      {when === 'report' ? 'You missed this game' : 'You’re suspended'} for {reason[suspended]}.
    </p> : <>
      {back && <p className="font-semibold">Ban served.{when === 'preview' && ' The coach still picks the squad.'}</p>}
      {!!cards.length && <p className="font-semibold tabular-nums">
        {cards.map(c => c.minute + '′ ' + labels[c.kind]).join(' · ')}
        {dismissal && ' · Sent off'}
      </p>}
      {ban === 'second-yellow' && <p>Both yellows count in your stats, but neither counts toward five.</p>}
      {note && <p>{note}</p>}
    </>}
  </div>;
}

export function PersonalCardSummary({ totals }: { totals: LeagueDiscipline }) {
  return <details className="rounded-lg border border-border px-3 text-xs leading-relaxed">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold tabular-nums">
      Your La Liga cards · {totals.yellowCards} yellow · {totals.redCards} red
      <span className="mt-1 block font-normal">{totals.suspensions} {totals.suspensions === 1 ? 'game' : 'games'} missed through suspension · {totals.cycle} of 5 yellows</span>
    </summary>
    <p className="pb-3">Five yellows reset the count and earn a league ban unless the fifth comes on the last day. Two yellows in one game get you sent off. Both count in your stats along with a red. Neither counts toward five.</p>
  </details>;
}
