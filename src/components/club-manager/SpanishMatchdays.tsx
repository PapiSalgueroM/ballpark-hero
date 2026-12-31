import { useMemo, useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { shortDate, type CalendarDay, type SeasonDays } from '@/lib/clubManagerCalendar';
import { openingFields } from '@/lib/clubManagerOpeningCalendar';
import { openingLeagues } from '@/lib/clubManagerLinkedCups';
import { cn } from '@/lib/utils';

type Filter = 'All' | 'Home' | 'Away';

export function HistoricalMatchdays({ career, days, onPick }: {
  career: CareerState;
  days: SeasonDays;
  onPick: (day: CalendarDay) => void;
}) {
  const [filter, setFilter] = useState<Filter>('All');
  const nation = career.historicalItalianCalendar === 1 ? 'italy' : 'spain';
  const { label, prefix } = openingFields[nation];
  const games = useMemo(() => {
    const archive = openingLeagues[nation].games(career);
    if (!archive) return [];
    const byWeek = new Map([...days.entryDays.values()].map(day => [day.weekIdx, day]));
    return career.calendar.flatMap((entry, week) => {
      if (entry.type !== 'league') return [];
      const game = archive[entry.round];
      if (!game) return [];
      const home = game.home === career.clubName;
      const opponent = home ? game.away : game.home;
      const day = byWeek.get(week);
      const target = day?.opponent === opponent && day.home === home ? day : null;
      const result = week < career.week
        ? career.pairResults?.[prefix + career.startYear]?.[game.home + '|' + game.away] : null;
      const score = result && (home ? result : [result[1], result[0]]);
      return [{
        week, round: entry.round + 1, venue: home ? 'Home' : 'Away', opponent,
        actual: game.date, date: shortDate(days.entryDates[week]), target, score,
      }];
    });
  }, [career, days, nation, prefix]);
  if (!games.length) return null;
  const next = games.find(game => game.week >= career.week);
  // Keep the draw in round order, even if a rearranged game is played
  // later. The next marker comes from the chronological calendar above.
  const visible = games.filter(game => filter === 'All' || game.venue === filter);
  if (career.editionDates) visible.sort((a, b) => a.round - b.round);
  return (
    <details className="rounded-xl border border-border bg-card px-3"
      data-cm-spanish-rounds={nation === 'spain' || undefined} data-cm-italian-rounds={nation === 'italy' || undefined}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">{label} schedule · {games.length} rounds</summary>
      <p className="text-xs text-muted-foreground">Pick a match to see it on your calendar. Scores show your goals first.</p>
      <div role="group" aria-label="Match location" className="flex gap-1 py-2">
        {(['All', 'Home', 'Away'] as const).map(option => (
          <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}
            className={cn('min-h-11 flex-1 rounded-lg text-xs font-bold', filter === option
              ? 'bg-primary text-primary-foreground' : 'border border-border bg-background hover:border-primary')}>
            {option}
          </button>
        ))}
      </div>
      <ul className="max-h-72 overflow-y-auto overscroll-contain divide-y divide-border" aria-label={label + ' matchdays'}>
        {visible.map(game => (
          <li key={game.round}>
            <button type="button" data-round={game.round} disabled={!game.target}
              onClick={event => {
                if (!game.target) return;
                event.currentTarget.closest('details')?.removeAttribute('open');
                onPick(game.target);
              }}
              className="w-full min-h-11 py-3 text-left text-xs scroll-mt-14 enabled:hover:bg-muted/40">
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold break-words">{game.round}. {game.opponent} · {game.venue}</span>
                {game.score ? <span className="shrink-0 font-bold tabular-nums">{game.score[0]}-{game.score[1]}</span>
                  : game === next && <span className="shrink-0 font-bold text-primary">Up next</span>}
              </span>
              <span className="mt-1 block text-muted-foreground">Your game · {game.date}</span>
              <span className="block text-muted-foreground">Original date · {game.actual}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
