import { useState, type ReactNode } from 'react';
import type { FoRoundHistory, FoRoundRecord } from '@/lib/foRoundHistory';
import type { FoRegularCalendar } from '@/lib/foRegularCalendar';
import type { FrontOfficeCompetitionEdition } from '@/lib/simulationCompetitionRules';
import { readCompletedMatchOutcomes, type MatchCompletedV1 } from '@/lib/simulationMatchArchive';
import { FoRoundWindow } from './FoRoundWindow';

export function FoRoundResults({
  completed, history, lastRound, gameClubs, archived, calendar, scoredMatches,
}: {
  completed: number;
  history: FoRoundHistory | null;
  lastRound: FoRoundRecord | null;
  gameClubs?: { edition: FrontOfficeCompetitionEdition; team: string; label: (id: string) => string };
  archived?: { season: number; entries: FoRoundHistory[]; playoffSeries?: (season: number) => ReactNode };
  calendar?: FoRegularCalendar;
  scoredMatches?: (season: number, club: string, record: FoRoundRecord) => readonly MatchCompletedV1[] | undefined;
}) {
  const [edition, setEdition] = useState<{ current: number; completed: number; year: number } | null>(null);
  const [selected, setSelected] = useState<{ season: number | undefined; latest: number; round: number } | null>(null);
  const pick = edition?.current === archived?.season && edition?.completed === completed ? edition.year : undefined;
  const past = archived?.entries.find(entry => entry.season === pick) ?? (completed === 0 ? archived?.entries.at(-1) : undefined);
  const season = past?.season ?? archived?.season;
  const rounds = past ? past.rounds.map(row => row.round).sort((a, b) => b - a) : Array.from({ length: completed }, (_, i) => completed - i);
  const latest = rounds[0];
  const playoffSeries = past && archived?.playoffSeries?.(past.season);
  if (!latest && !playoffSeries) return null;
  const round = latest && selected?.latest === latest && selected.season === season ? selected.round : latest;
  const record = (past ?? history)?.rounds.find(row => row.round === round);
  const result = record ?? (!past && lastRound?.round === round ? lastRound : null);
  const club = past?.team ?? gameClubs?.team;
  const outcomes = gameClubs && season !== undefined && result?.gameOutcomes
    ? readCompletedMatchOutcomes({ ...gameClubs.edition, startYear: season }, result.gameOutcomes.map(({ fixtureIndex, ...game }) => ({
      ...game, round: result.round,
      id: [gameClubs.edition.competition, gameClubs.edition.worldId, season, result.round, fixtureIndex].join(':'),
    })))
    : undefined;
  const scores = result && club && season !== undefined ? scoredMatches?.(season, club, result) : undefined;

  return (
    <section aria-label="Round results" className="space-y-2 rounded-2xl border border-border bg-card p-3 text-left text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{past ? `${past.season} · ` : ''}{round ? `Round ${round} results` : 'Season results'}</h3>
        {archived && archived.entries.length + (completed ? 1 : 0) > 1 && (
          <label className="flex items-center gap-2 text-muted-foreground">
            Season
            <select className="min-h-[44px] rounded-lg border border-border bg-background px-2 text-xs text-foreground" value={season}
              onChange={event => {
                setEdition({ current: archived.season, completed, year: Number(event.target.value) });
                setSelected(null);
              }}>
              {completed > 0 && <option value={archived.season}>{archived.season}</option>}
              {[...archived.entries].reverse().map(entry => <option key={entry.season} value={entry.season}>{entry.season}</option>)}
            </select>
          </label>
        )}
        {rounds.length > 1 && (
          <label className="flex items-center gap-2 text-muted-foreground">
            Played round
            <select className="min-h-[44px] rounded-lg border border-border bg-background px-2 text-xs text-foreground"
              value={round} onChange={event => setSelected({ season, latest, round: Number(event.target.value) })}>
              {rounds.map(n => <option key={n} value={n}>Round {n}</option>)}
            </select>
          </label>
        )}
      </div>
      {result ? (
        <>
          <FoRoundWindow calendar={past ? past.calendar : calendar} round={result.round} label="Modeled round window" />
          {past && gameClubs && <p className="text-muted-foreground">{gameClubs.label(past.team)}</p>}
          <p className="font-medium">Won {result.wins} · Lost {result.losses}{result.otLosses !== undefined && ` · OT losses ${result.otLosses}`}</p>
          {result.reports?.map((line, i) => <p key={i} className="text-muted-foreground">{line}</p>)}
          {gameClubs && outcomes?.length ? (
            <ul aria-label="Game outcomes" className="space-y-1 text-muted-foreground">
              {outcomes.map((game, index) => {
                const home = game.home === club;
                const won = game.winner === club;
                const outcome = game.overtime ? (won ? 'OT win' : 'OT loss') : (won ? 'Win' : 'Loss');
                const opponent = gameClubs.label(home ? game.away : game.home);
                const score = scores?.[index];
                const runs = score && (home ? [score.homeScore, score.awayScore] : [score.awayScore, score.homeScore]);
                return <li key={game.id} className="flex justify-between gap-2">
                  <span>{home ? 'Home vs' : 'Away at'} {opponent}</span>
                  <span className="shrink-0 font-semibold text-foreground">{outcome}{runs && " · " + runs.join("-")}</span>
                </li>;
              })}
            </ul>
          ) : null}
          {scoredMatches && outcomes?.length && !scores && <p className="text-muted-foreground">
            {gameClubs?.edition.sport === 'ice-hockey' ? 'Goal totals' : 'Run scores'} are unavailable for this round.
          </p>}
          {result.injuryReport && (
            <ul aria-label="Recorded injuries" className="space-y-1 text-muted-foreground">
              {result.injuryReport.entries.map(([id, name, rounds]) => (
                <li key={id}>{name} · {rounds} {rounds === 1 ? 'round' : 'rounds'} out</li>
              ))}
            </ul>
          )}
          {!past && <div className="rounded-lg border border-border/60 px-2 py-1.5">
            <h4 className="font-semibold">Rating changes</h4>
            {record?.changes?.length ? (
              <ul aria-label="Rating changes" className="mt-1 flex max-h-24 flex-wrap gap-x-3 gap-y-1 overflow-y-auto text-muted-foreground">
                {record.changes.map(([name, delta, overall], i) => (
                  <li key={i}>{name} <span className="font-semibold text-foreground">{delta > 0 ? '+' : ''}{delta} OVR to {overall}</span></li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">{record?.changes ? 'No rating changes this round.' : 'Rating changes are unavailable for this round.'}</p>
            )}
          </div>}
        </>
      ) : round ? (
        <p className="text-muted-foreground">Results and rating changes are unavailable for this round.</p>
      ) : null}
      {playoffSeries}
    </section>
  );
}
