import { ChevronDown } from 'lucide-react';
import { frenchCardTimeline, type FixtureCards } from '@/lib/soccerCareerFrenchDiscipline';
import type { PlayedLeagueFixture } from '@/lib/soccerCareerPlayedLeague';

function CardIcon({ colour }: { colour: 'yellow' | 'red' }) {
  return <span aria-hidden className={'inline-block h-3 w-2 shrink-0 rounded-[1px] ' +
    (colour === 'yellow' ? 'bg-yellow-400' : 'bg-red-500')} />;
}

export function CardLines({ home, away, cards }: { home: string; away: string; cards: FixtureCards }) {
  return <div data-league-bookings className="space-y-1 border-t border-current/10 px-5 py-2 text-xs tabular-nums">
    {(['yellow', 'red'] as const).map(colour => {
      const label = colour === 'yellow' ? 'Yellow cards' : 'Red cards';
      return <div key={colour} className="flex items-center justify-between">
        <strong><span className="sr-only">{home} </span>{cards.home[colour]}</strong>
        <span className="flex items-center gap-1.5"><CardIcon colour={colour} />{label}</span>
        <strong><span className="sr-only">{away} </span>{cards.away[colour]}</strong>
      </div>;
    })}
  </div>;
}

/** Team events are available even when the player stayed on the bench. */
export function TeamCardReport({ fixture }: { fixture: PlayedLeagueFixture }) {
  const { id, cards, home, away } = fixture;
  if (!cards || fixture.homeGoals === null || fixture.awayGoals === null) return null;
  const bookings = frenchCardTimeline(id, cards);
  return <details key={id} data-team-card-report className="group rounded-lg border border-border px-3 text-sm">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
      Team cards
      <span className="flex items-center gap-2 text-xs tabular-nums">
        <CardIcon colour="yellow" /><span><span className="sr-only">Yellows </span>{cards.home.yellow}–{cards.away.yellow}</span>
        <CardIcon colour="red" /><span><span className="sr-only">Reds </span>{cards.home.red}–{cards.away.red}</span>
        <ChevronDown aria-hidden size={14} className="group-open:rotate-180" />
      </span>
    </summary>
    <p className="break-words text-center text-xs">{home} vs {away}</p>
    <CardLines cards={cards} home={home} away={away} />
    {bookings.length ? <ol aria-label="Team cards by minute" className="space-y-1 py-1 text-xs">
      {bookings.map(({ side, minute, colour }, i) => (
        <li key={i} className="flex items-center gap-2 border-t border-border py-1.5">
          <span className="w-6 shrink-0 tabular-nums">{minute}′</span>
          <CardIcon colour={colour} />
          <span className="min-w-0 break-words">{fixture[side]} · {colour === 'yellow' ? 'Yellow card' : 'Red card'}</span>
        </li>
      ))}
    </ol> : <p className="pb-2 text-center text-xs">No cards this match.</p>}
    <p className="pb-3 text-xs text-muted-foreground">A second yellow counts as one red in the league table.</p>
  </details>;
}
