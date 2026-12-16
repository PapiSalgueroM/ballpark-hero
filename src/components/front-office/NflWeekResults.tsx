import { useMemo, useState } from 'react';
import { FoRoundWindow } from '@/components/front-office-shared/FoRoundWindow';
import { readFoRegularCalendar, type FoRegularCalendar } from '@/lib/foRegularCalendar';
import { readNflGameInjuries, readNflGameRatings, readNflSettledWeek, type GmGame, type LeagueState } from '@/lib/frontOffice';
import {
  nflArchivedWeek, readNflArchivedInjuries, readNflArchivedPersonnel, readNflArchivedPlayoffRounds,
  readNflRegularSeasonArchive, readNflWeekMatches,
} from '@/lib/nflRegularSeasonArchive';
import { cn } from '@/lib/utils';

function projectWeek(league: LeagueState, season: number, week: number, games: GmGame[], worldId?: string) {
  const matches = readNflWeekMatches(league, season, week, games, worldId);
  return matches.length ? [{ week, games, matches }] : [];
}

export function NflWeekResults({ league, team, calendar, worldId, compact = false }: {
  league: LeagueState; team: string; calendar?: FoRegularCalendar; worldId?: string; compact?: boolean;
}) {
  const current = useMemo(() => league.schedule.flatMap((_, index) =>
    projectWeek(league, league.season, index + 1, readNflSettledWeek(league, index + 1), worldId)).reverse(), [league, worldId]);
  const history = useMemo(() => readNflRegularSeasonArchive(league).reverse(), [league]);
  const [seasonPick, setSeasonPick] = useState<{ current: number; period: number; year: number } | null>(null);
  const pickedYear = seasonPick?.current === league.season && seasonPick.period === league.week ? seasonPick.year : null;
  const archive = history.find(row => row.season === pickedYear) ?? (current.length ? null : history[0]);
  const playoffs = archive ? readNflArchivedPlayoffRounds(league, archive, worldId) : [];
  const season = archive?.season ?? league.season;
  const resultCalendar = archive?.v === 2 ? undefined : readFoRegularCalendar(archive ? archive.calendar : calendar, 'nfl', season);
  const weeks = useMemo(() => archive ? archive.weeks.flatMap((scores, index) =>
    projectWeek(league, archive.season, index + 1, nflArchivedWeek(scores, index + 1), worldId)).reverse() : current,
  [archive, current, league, worldId]);
  const latest = weeks[0];
  const [selection, setSelection] = useState<{ season: number; latest: number; week: number } | null>(null);
  if (!latest && !playoffs.length) return null;
  const choice = latest && selection?.season === season && selection.latest === latest.week
    ? weeks.find(row => row.week === selection.week) ?? latest
    : latest;
  const week = choice?.week;
  const mine = choice?.games.find(game => game.home === team || game.away === team);
  const mineScore = choice?.matches.find(game => game.home === team || game.away === team);
  const changes = mine ? readNflGameRatings(mine, team) : null;
  const currentPersonnel = mine?.personnel?.team === team ? mine.personnel : null;
  const personnel = archive && week !== undefined ? readNflArchivedPersonnel(archive, week) : currentPersonnel;
  const personnelClub = personnel?.team === team ? 'Your club' : personnel?.team;
  const injuries = archive && week !== undefined ? readNflArchivedInjuries(archive, week) : mine && readNflGameInjuries(mine, team, season);
  const compactScores = compact && !archive;
  const title = week === undefined ? `${season} · Season results`
    : `${archive ? `${season} · ` : ''}Week ${week} ${compactScores ? 'regular-season result' : 'league scores'}`;

  return (
    <section aria-label={title} className="space-y-1 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold">{title}</h3>
        {history.length + (current.length ? 1 : 0) > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Season
            <select
              className="min-h-[44px] rounded-lg border border-border bg-background px-2 text-xs text-foreground"
              value={season}
              onChange={event => {
                setSeasonPick({ current: league.season, period: league.week, year: Number(event.target.value) });
                setSelection(null);
              }}
            >
              {current.length > 0 && <option value={league.season}>{league.season}</option>}
              {history.map(row => <option key={row.season} value={row.season}>{row.season}</option>)}
            </select>
          </label>
        )}
        {latest && weeks.length > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Played week
            <select
              className="min-h-[44px] rounded-lg border border-border bg-background px-2 text-xs text-foreground"
              value={week}
              onChange={event => setSelection({ season, latest: latest.week, week: Number(event.target.value) })}
            >
              {weeks.map(row => <option key={row.week} value={row.week}>Week {row.week}</option>)}
            </select>
          </label>
        )}
      </div>
      {archive?.v === 2 && <p className="text-xs text-muted-foreground">
        {latest ? 'Some regular-season scores were not recorded.' : 'No regular-season scores were recorded.'}
      </p>}
      {resultCalendar && week !== undefined && <div className="text-xs"><FoRoundWindow calendar={resultCalendar} round={week} label="Modeled week window" /></div>}
      {compactScores && mineScore && (
        <p className="text-xs text-muted-foreground">{mineScore.home} {mineScore.homeScore} · {mineScore.awayScore} {mineScore.away}</p>
      )}
      {mine && !archive && (
        <div className="rounded-lg border border-border/60 px-2 py-1.5 text-xs" data-nfl-week-ratings>
          <h4 className="font-semibold">{team} rating changes</h4>
          {changes?.length ? (
            <ul className="mt-1 flex max-h-24 flex-wrap gap-x-3 gap-y-1 overflow-y-auto text-muted-foreground">
              {changes.map(([name, delta], index) => (
                <li key={index}>{name} <span className="font-semibold text-foreground">{delta > 0 ? '+1' : '-1'} OVR</span></li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{changes ? 'No rating changes this week.' : 'Rating changes are unavailable for this week.'}</p>
          )}
        </div>
      )}
      {personnel?.result && <p className="text-xs text-muted-foreground" data-two-te-result>
        {personnelClub} {personnel.result === 'used' ? 'played with two tight ends.' : 'used the usual lineup because the two-tight-end group was short at kickoff.'}
      </p>}
      {injuries && (
        <div className="text-xs text-muted-foreground">
          {injuries.team !== team && <p>{injuries.team} injuries</p>}
          <ul aria-label="Recorded injuries" className="space-y-1">
            {injuries.entries.map(([id, name, weeks]) => <li key={id}>{name} · {weeks} {weeks === 1 ? 'week' : 'weeks'} out</li>)}
          </ul>
        </div>
      )}
      {!compactScores && choice && <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
        {choice.matches.map(game => (
          <div key={game.id} className={cn('flex items-center justify-between rounded-lg border px-2 py-1 text-[11px]', game === mineScore ? 'border-gold/60 bg-gold/5' : 'border-border/60 bg-background')}>
            <span className={cn('truncate', game.homeScore > game.awayScore ? 'font-bold text-foreground' : 'text-muted-foreground')}>{game.home} {game.homeScore}</span>
            <span className="px-1 text-muted-foreground/60">·</span>
            <span className={cn('truncate', game.awayScore > game.homeScore ? 'font-bold text-foreground' : 'text-muted-foreground')}>{game.awayScore} {game.away}</span>
          </div>
        ))}
      </div>}
      {playoffs.length > 0 && (
        <details key={season} className="rounded-lg border border-border px-2 text-xs">
          <summary className="cursor-pointer py-2.5 font-semibold">Playoff results</summary>
          <div className="grid max-h-64 gap-2 overflow-y-auto pb-2 sm:grid-cols-2">
            {playoffs.map(round => (
              <section key={round.name} aria-label={round.name} className="space-y-1">
                <h4 className="font-semibold">{round.name}</h4>
                <ul className="space-y-1">
                  {round.games.map(game => (
                    <li key={game.id} className="flex items-center justify-between gap-2 text-muted-foreground">
                      <span className={game.homeScore > game.awayScore ? 'font-bold text-foreground' : undefined}>{game.home} {game.homeScore}</span>
                      <span aria-hidden="true">·</span>
                      <span className={game.awayScore > game.homeScore ? 'font-bold text-foreground' : undefined}>{game.awayScore} {game.away}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
