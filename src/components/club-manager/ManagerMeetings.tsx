import { useMemo, useState } from 'react';
import type { CareerState, Competition, H2HEntry } from '@/lib/clubManager';

const labels: Record<Competition, string> = {
  league: 'League', cup: 'Domestic cup', promotion: 'Playoff', oneOff: 'One-off match',
  uclGroup: 'Champions League stage', uclKo: 'Champions League knockout', uel: 'Europa League',
};

type History = Pick<CareerState, 'startYear' | 'season' | 'h2h' | 'careerStats'>;

function usable(row: H2HEntry, season: number) {
  if (!row || typeof row.opp !== 'string' || !row.opp.trim()
    || !Number.isSafeInteger(row.season) || row.season < 1 || row.season > season
    || (row.home !== true && row.home !== false && row.home !== null)
    || !['W', 'D', 'L'].includes(row.res) || typeof row.score !== 'string'
    || !Object.prototype.hasOwnProperty.call(labels, row.comp)) return false;
  const match = /^(\d{1,3})-(\d{1,3})$/.exec(row.score);
  if (!match) return false;
  const margin = Number(match[1]) - Number(match[2]);
  // Single-leg shootouts give a W or L with level goals. Keep the saved
  // result. The book doesn't hold the kicks or even the team's old name.
  return margin === 0 ? row.res === 'D' || row.comp !== 'league' : row.res === (margin > 0 ? 'W' : 'L');
}

function MeetingList({ career }: { career: History }) {
  const matches = useMemo(() => Array.isArray(career.h2h)
    ? career.h2h.filter(row => usable(row, career.season)).reverse() : [], [career.h2h, career.season]);
  const [selected, choose] = useState('');
  const [competition, setCompetition] = useState('');
  const opponents = [...new Set(matches.map(row => row.opp))];
  const opponent = opponents.includes(selected) ? selected : opponents[0];
  const all = matches.filter(row => row.opp === opponent);
  const competitions = [...new Set(all.map(row => row.comp))];
  const filter = competitions.find(value => value === competition);
  const rows = filter ? all.filter(row => row.comp === filter) : all;
  const played = career.careerStats?.played;
  const partial = !Number.isSafeInteger(played) || matches.length !== played || matches.length !== career.h2h?.length;
  const style = 'mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm';
  const start = career.startYear;
  const dated = typeof start === 'number' && Number.isSafeInteger(start) && start >= 1900;
  if (!opponent) return <p className="pb-3">No saved meetings yet.</p>;
  return <div className="space-y-3 pb-3">
    <p className="text-muted-foreground">
      Your score comes first. Results follow you across clubs. Shootout kicks stay out of the score.
      {partial && ' Some games are missing from this save. Only saved matches count here.'}
    </p>
    <label className="block font-medium">Opponent
      <select aria-label="Manager opponent" value={opponent} className={style}
        onChange={e => { choose(e.target.value); setCompetition(''); }}>
        {opponents.sort((a, b) => a.localeCompare(b, 'en')).map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    {competitions.length > 1 && <label className="block font-medium">Competition
      <select aria-label="Filter meetings by competition" value={filter ?? ''} className={style}
        onChange={e => setCompetition(e.target.value)}>
        <option value="">All competitions</option>
        {competitions.map(value => <option key={value} value={value}>{labels[value]}</option>)}
      </select>
    </label>}
    <p aria-live="polite" data-manager-record className="rounded-lg bg-muted/40 p-3 font-bold tabular-nums">
      W {rows.filter(r => r.res === 'W').length} · D {rows.filter(r => r.res === 'D').length} · L {rows.filter(r => r.res === 'L').length}
    </p>
    <ol className="max-h-80 divide-y divide-border overflow-y-auto focus-visible:outline-primary" tabIndex={0} aria-label="Manager meetings">
      {rows.map((row, i) => <li key={i} className="flex items-center justify-between gap-3 py-2">
        <div>
          <p className="font-semibold">{labels[row.comp]}</p>
          <p className="text-muted-foreground">Season {row.season}{dated && ' · Started ' + (start + row.season - 1)}
            {' · '}{row.home === null ? 'Neutral' : row.home ? 'Home' : 'Away'}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <strong>{row.res} {row.score}</strong>
          {row.res !== 'D' && row.score.split('-')[0] === row.score.split('-')[1] && <p>{row.res === 'W' ? 'Win' : 'Loss'}</p>}
        </div>
      </li>)}
    </ol>
  </div>;
}

export function ManagerMeetings({ career }: { career: History }) {
  const [open, setOpen] = useState(false);
  if (!career.h2h?.length) return null;
  return <details data-manager-meetings className="my-2 rounded-xl border border-border px-3 text-foreground"
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Head to head</summary>
    {open && <MeetingList career={career} />}
  </details>;
}
