import { useMemo, useState } from 'react';
import { clubKeyOf } from '@/data/clubRivalries';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';
import type { PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { leagueMeetings, meetingRecord } from '@/lib/soccerCareerLeagueMeetings';

interface MeetingProps {
  view: PlayedLeagueView;
  seasons: readonly SeasonRecord[];
}

// Keep all past season validation off the match clock. Compute the record only
// after the player asks for it and never advance or write a career from here.
export function LeagueMeetings(props: MeetingProps) {
  const [open, setOpen] = useState(false);
  return <details data-league-meetings className="rounded-xl border border-border px-3 text-sm"
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Head to head</summary>
    {open && <Results {...props} />}
  </details>;
}

const times = (minutes: number[]) => minutes.map(minute => minute + '′').join(', ');

function Results({ view, seasons }: MeetingProps) {
  const meetings = useMemo(() => leagueMeetings(view, seasons), [view, seasons]);
  const [chosen, choose] = useState('');
  const [onlyHere, setOnlyHere] = useState(false);
  const options = new Map<string, string>();
  for (const { opponent } of meetings) if (!options.has(clubKeyOf(opponent))) options.set(clubKeyOf(opponent), opponent);
  const upcoming = view.nextOwn && (view.nextOwn.home === view.club ? view.nextOwn.away : view.nextOwn.home);
  if (upcoming) options.set(clubKeyOf(upcoming), upcoming);
  const opponent = options.get(chosen) ?? upcoming ?? meetings[0]?.opponent;
  if (!opponent) return <p className="pb-3 text-muted-foreground">No saved league meetings yet.</p>;
  const otherClubs = meetings.some(row => clubKeyOf(row.club) !== clubKeyOf(view.club));
  const record = meetingRecord(meetings, opponent, onlyHere && otherClubs ? view.club : undefined);
  return <div className="min-w-0 space-y-3 pb-3">
    <label className="block font-semibold">Opponent
      <select aria-label="League opponent" value={clubKeyOf(opponent)} onChange={e => choose(e.target.value)}
        className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2">
        {[...options].sort((a, b) => a[1].localeCompare(b[1], 'en')).map(([key, name]) =>
          <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    {otherClubs && <label className="flex min-h-11 cursor-pointer items-center gap-2">
      <input type="checkbox" checked={onlyHere} onChange={e => setOnlyHere(e.target.checked)} />
      Only games with {view.club}
    </label>}
    <p className="text-xs text-muted-foreground">Saved league matches through this matchday. Team results include the games you sat out.</p>
    <div aria-live="polite" data-meeting-totals className="rounded-lg bg-muted/40 p-3 tabular-nums">
      {record.rows.length ? <>
        <p className="font-bold">W {record.wins} · D {record.draws} · L {record.losses}</p>
        <p className="mt-1 text-xs">Apps {record.appearances} · Goals {record.goals} · Assists {record.assists}</p>
      </> : <p>No saved meetings with {opponent} yet.</p>}
    </div>
    {record.rows.length > 0 && <ol aria-label="Past league results" tabIndex={0} className="max-h-80 divide-y divide-border overflow-y-auto focus-visible:outline-primary">
      {record.rows.map(row => <li key={row.year + ':' + row.matchday} className="space-y-1 py-3">
        <p className="text-xs text-muted-foreground">{row.year}/{String(row.year + 1).slice(-2)} · {row.league} · Matchday {row.matchday}</p>
        <p className="break-words font-semibold">{row.club} {row.scored}-{row.conceded} {row.opponent}</p>
        <p className="text-xs">{row.home ? 'Home' : 'Away'} · {row.minutes > 0 ? row.minutes + ' min' : 'Didn’t play'}
          {row.goals.length > 0 && ' · Scored ' + times(row.goals)}
          {row.assists.length > 0 && ' · Assisted ' + times(row.assists)}
        </p>
      </li>)}
    </ol>}
  </div>;
}
