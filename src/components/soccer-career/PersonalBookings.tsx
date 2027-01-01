import {
  emptyDiscipline, visibleDiscipline,
  type LeagueDiscipline, type PersonalCard, type PersonalDiscipline,
} from '@/lib/soccerCareerPersonalDiscipline';
import { settleSpanishCards } from '@/lib/soccerCareerSpanishDiscipline';
import { italianThresholds, settleItalianCards } from '@/lib/soccerCareerItalianDiscipline';

const reason = {
  accumulation: 'reaching the league’s yellow card limit',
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
  const { suspended, transferredFrom, back, yellowsBefore, italy } = record;
  const minute = when === 'preview' ? 0 : when === 'report' ? 90 : when;
  const visible = visibleDiscipline(record, minute);
  const { cards } = visible;
  const before = { ...emptyDiscipline(), cycle: yellowsBefore };
  const { after, ban } = italy ? settleItalianCards({ ...before, italy }, visible, lastGame)
    : settleSpanishCards(before, visible, lastGame);
  const dismissal = ban === 'red' || ban === 'second-yellow';
  const limit = italy?.threshold ?? 5;
  const warning = when !== 'report' && (!lastGame || !!italy) && !suspended && !ban && after.cycle === limit - 1;
  if (!cards.length && !suspended && !warning && !back) return null;
  function consequence() {
    if (dismissal && !lastGame) return 'You miss the next league game.';
    if (dismissal) return italy ? 'The ban carries into next season.' : null;
    if (italy) {
      if (warning) return limit === 1 ? 'Your next yellow means a league ban.'
        : `${after.cycle} of ${limit} yellows. One more means a league ban.`;
      if (!cards.length) return null;
      if (ban !== 'accumulation') return `${after.cycle} of ${limit} league yellows.`;
      const count = limit === 1 ? 'One yellow is enough for a ban.' : `${limit} of ${limit} league yellows.`;
      if (minute < 90) return count + ' If it stands, you miss your next league game.';
      return count + (lastGame ? ' The ban carries into next season.' : ' You miss the next league game.');
    }
    if (warning) return 'Four yellows. One more means a league ban.';
    if (!cards.length) return null;
    if (after.cycle) return after.cycle + ' of 5 league yellows.';
    if (lastGame) return 'Fifth yellow. It’s the last day, so there’s no ban.';
    return minute < 90 ? 'Fifth yellow. If it stands, you miss the next league game.'
      : 'Fifth yellow. You miss the next league game.';
  }
  const note = consequence();
  return <div role="group" aria-label="Your match discipline" className="my-1 space-y-1 rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed">
    {suspended ? <>
      <p className="font-semibold">
        {when === 'report' ? 'You missed this game' : 'You’re suspended'} for {reason[suspended]}{transferredFrom && ' in ' + transferredFrom}.
      </p>
      {transferredFrom && <p>Your ban followed you to your new league.</p>}
    </> : <>
      {back && <p className="font-semibold">Ban served.{when === 'preview' && ' The coach still picks the squad.'}</p>}
      {!!cards.length && <p className="font-semibold tabular-nums">
        {cards.map(c => c.minute + '′ ' + labels[c.kind]).join(' · ')}
        {dismissal && ' · Sent off'}
      </p>}
      {ban === 'second-yellow' && <p>{italy
        ? 'Both yellows count in your stats, but neither counts toward the league limit.'
        : 'Both yellows count in your stats, but neither counts toward five.'}</p>}
      {note && <p>{note}</p>}
    </>}
  </div>;
}

function italianLimits(era?: number) {
  let count = 0;
  const limits = italianThresholds(era).slice(0, -1).map(step => count += step);
  return limits.slice(0, -1).join(', ') + ' and ' + limits.at(-1);
}

export function PersonalCardSummary({ totals }: { totals: LeagueDiscipline }) {
  const { italy } = totals;
  return <details className="rounded-lg border border-border px-3 text-xs leading-relaxed">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold tabular-nums">
      Your {italy ? 'Serie A' : 'La Liga'} cards · {totals.yellowCards} yellow · {totals.redCards} red
      <span className="mt-1 block font-normal">{totals.suspensions} {totals.suspensions === 1 ? 'game' : 'games'} missed through suspension · {italy?.threshold === 1 ? 'Every yellow means a ban' : `${totals.cycle} of ${italy?.threshold ?? 5} yellows`}</span>
    </summary>
    {italy ? <div className="space-y-1 pb-3">
      <p>You miss a game at {italianLimits(italy.era)} league yellows. After that, each yellow means a ban.</p>
      <p>Two yellows in one game get you sent off. Both count in your stats along with a red. Neither counts toward the league limit.</p>
    </div> : <p className="pb-3">Five yellows reset the count and earn a league ban unless the fifth comes on the last day. Two yellows in one game get you sent off. Both count in your stats along with a red. Neither counts toward five.</p>}
  </details>;
}
