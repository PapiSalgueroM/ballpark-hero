import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { NBA_TEAM_MAP, NBA_TEAMS } from '@/data/conquestDataNba';
import { useNbaSharedSeason } from '@/hooks/useNbaSharedSeason';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { NBA_ROSTER_MAX, nbaCapUsed, type NbaPos } from '@/lib/nbaFrontOffice';
import { NBA_ROTATION_MINUTES, nbaRotationPreferences, nbaRotationSlots } from '@/lib/nbaRotation';
import {
  createNbaSharedSeason, nbaSharedCompletedMatches, nbaSharedStandings,
  previewNbaSharedDraft, resolveNbaSharedTrade, trainNbaSharedAthlete, NBA_SHARED_ROUNDS,
  NBA_SHARED_GAMES_PER_ROUND, NBA_SHARED_TRAINING_LIMIT,
  type NbaSharedGame, type NbaSharedSeason, type NbaSharedSeasonRecord, type NbaSharedTradeDecline, type NbaSharedTradeReceipt,
} from '@/lib/nbaSharedSeason';
import { advanceNbaSharedSeasonWithEvents, type NbaSharedTurnAction } from '@/lib/nbaSharedSeasonEvents';
import { GM_LEAGUE_YEARS } from '@/lib/gmCalendar';
import { createNbaSharedCalendar, nbaSharedLastTradeRound, nbaSharedPostseasonStageWindow, nbaSharedRoundWindows, type NbaSharedDateAdvanceV1, type NbaSharedRoundWindow } from '@/lib/nbaSharedCalendar';
import { NBA_SHARED_POSTSEASON_STAGES, nextNbaSharedPostseasonStage } from '@/lib/nbaSharedPostseason';
import { nbaSharedCapRoomOffers, nbaSharedMinimumAgents, signNbaSharedCapRoom, signNbaSharedMinimum, type NbaSharedSigningReceipt } from '@/lib/nbaSharedSigning';
import { availableNbaSharedRehab, rehabNbaSharedAthlete, type NbaSharedRehabReceipt } from '@/lib/nbaSharedRehab';
import { nbaSharedAthleteProfile } from '@/lib/simulationAthleteProfile';
import { formatSimulationTeamRecord, nbaSharedTeamProfile } from '@/lib/simulationTeamProfile';
import { countContestStarts, SIMULATION_MINUTES_PLAYED, SIMULATION_STARTS, sumContestMinutes } from '@/lib/simulationStatistics';
import type { MatchCompletedV1 } from '@/lib/simulationMatchArchive';
import { NBA_SHARED_DEFAULT_SLOT, nbaSharedSeasonHref, type NbaSharedSlot } from '@/lib/nbaSharedSeasonSlots';
import { NbaSharedWorldPicker } from './NbaSharedWorldPicker';
import { NbaSharedInjuryHistory } from './NbaSharedInjuryHistory';
import { NbaSharedRotationHistory, nbaSharedRotationSlotName } from './NbaSharedRotationHistory';
import { setNbaSharedRotationWithReceipt } from '@/lib/nbaSharedRotationHistory';
import { readNbaSharedStarterCover } from '@/lib/nbaSharedStarterCover';
import { rollNbaSharedSeasonWithReceipt, type NbaSharedRolloverChoice } from '@/lib/nbaSharedSeasonRollover';
import { NbaSharedOpeningPayroll, NbaSharedPayroll } from './NbaSharedPayroll';

type Role = 'career' | 'front-office';
type Panel = 'home' | 'schedule' | 'standings' | 'rotation' | 'trades' | 'free-agents' | 'archive' | 'draft' | 'payroll';

const CAREER_PATH = '/nba-my-career';
const OFFICE_PATH = '/nba-front-office';
const REGULAR_GAMES = NBA_SHARED_ROUNDS * NBA_SHARED_GAMES_PER_ROUND;
const cardClass = 'min-w-0 rounded-xl border border-border bg-card p-3 sm:p-4';
const buttonClass = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50';
const primaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-50';
const fieldClass = 'block w-full min-w-0 min-h-11 rounded-lg border border-border bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50';
const leagueClubs = [...NBA_TEAMS].sort((a, b) => `${a.city} ${a.name}`.localeCompare(`${b.city} ${b.name}`));

function teamName(id: string) {
  const team = NBA_TEAM_MAP.get(id);
  return team ? `${team.city} ${team.name}` : id;
}

function score({ away, awayScore, home, homeScore }: MatchCompletedV1) {
  return `${away} ${awayScore}, ${home} ${homeScore}`;
}

function playerLine(game: NbaSharedGame, playerId: string) {
  return [...game.box.home.men, ...game.box.away.men].find(player => player.id === playerId);
}

function GameDelay({ game }: { game: NbaSharedGame }) {
  const delay = game.availabilityDelay;
  if (!delay) return null;
  return (
    <section className="mt-2 space-y-1 text-xs text-muted-foreground" aria-label="Availability delay" data-shared-availability-delay>
      <p>The league delayed this game by {delay.recoveryRounds} recovery {delay.recoveryRounds === 1 ? 'round' : 'rounds'}.</p>
      <ul>
        {delay.clubs.map(({ team, available }) => (
          <li key={team}>{teamName(team)} had {available} of the {delay.required} eligible players required.</li>
        ))}
      </ul>
    </section>
  );
}

function BoxScore({ game, edition }: { game: NbaSharedGame; edition: NbaSharedSeasonRecord }) {
  const cover = readNbaSharedStarterCover(game, edition);
  return (
    <details className="mt-2 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-primary">Full box score</summary>
      {cover && <ul aria-label="Starter cover" className="mb-2 space-y-1 text-xs text-muted-foreground">
        {cover.map(({ slot, preferred, replacement }) => <li key={slot}>
          {nbaSharedRotationSlotName(slot)} · {replacement} covered for {preferred}.
        </li>)}
      </ul>}
      <div className="grid gap-3 sm:grid-cols-2">
        {[game.box.away, game.box.home].map(side => (
          <table key={side.team} className="w-full table-fixed text-left text-xs tabular-nums">
            <caption className="py-2 text-left font-semibold">{teamName(side.team)}</caption>
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th scope="col" className="w-[36%]">Player</th>
                <th scope="col" className="text-right">MIN</th>
                <th scope="col" className="text-right">PTS</th>
                <th scope="col" className="text-right">REB</th>
                <th scope="col" className="text-right">AST</th>
                <th scope="col" className="text-right">STL</th>
                <th scope="col" className="text-right">BLK</th>
              </tr>
            </thead>
            <tbody>
              {side.men.map(player => (
                <tr key={player.id} className={player.id === edition.athleteId ? 'bg-primary/10 font-bold' : 'border-b border-border/60'}>
                  <th scope="row" className="break-words py-1 pr-1 font-medium">{player.name}</th>
                  <td className="text-right">{game.minutes[player.id] ?? 0}</td>
                  <td className="text-right">{player.pts}</td>
                  <td className="text-right">{player.reb}</td>
                  <td className="text-right">{player.ast}</td>
                  <td className="text-right">{player.stl}</td>
                  <td className="text-right">{player.blk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </details>
  );
}

const matchActions = new Map([
  ['play-round', 'Round played'],
  ['sim-regular-season', 'Regular season simulated'],
  ['play-postseason', 'Postseason played'],
  ['play-postseason-stage', 'Postseason round played'],
]);

function MatchSource({ gameId, events }: { gameId: string; events: NbaSharedSeasonRecord['matchEvents'] }) {
  const event = events?.find(record => record.subject.id === gameId);
  const action = event && matchActions.get(event.source.action);
  if (!event || !action) return null;
  const role = event.actor.kind === 'athlete' ? 'Player career' : 'Front office';
  return <p className="text-xs text-muted-foreground" data-shared-match-source>{action} from {role}</p>;
}

function LatestGame({ game, result, edition }: { game: NbaSharedGame; result: MatchCompletedV1; edition: NbaSharedSeasonRecord }) {
  const { athleteId } = edition;
  const athlete = playerLine(game, athleteId);
  return (
    <section aria-label="Latest game" className={cardClass} data-shared-latest-result>
      <div aria-live="polite" aria-atomic="true">
        <h2 className="text-sm font-semibold">Latest game</h2>
        <p className="mt-1 font-display text-xl font-bold tabular-nums" data-shared-score>{score(result)}</p>
        <p className="text-xs text-muted-foreground">{game.label ?? `Round ${game.round}`}</p>
        <MatchSource gameId={game.id} events={edition.matchEvents} />
        <p className="mt-1 break-words text-sm" data-shared-athlete-line>
          {athlete
            ? `${athlete.name} ${game.minutes[athleteId] ?? 0} min, ${athlete.pts} pts, ${athlete.reb} reb, ${athlete.ast} ast`
            : 'Your player did not play.'}
        </p>
      </div>
      <GameDelay game={game} />
      <BoxScore game={game} edition={edition} />
    </section>
  );
}

function SeasonLine({ world }: { world: NbaSharedSeasonRecord }) {
  const appearances = world.games.flatMap(game => {
    if (game.stage !== 'regular') return [];
    const player = playerLine(game, world.athleteId);
    return player ? [{ game, player }] : [];
  });
  const starts = countContestStarts(appearances.map(({ game, player }) => ({ fixtureId: game.id, started: player.starter })));
  const recordedMinutes = appearances.flatMap(({ game }) => {
    const minutes = game.minutes[world.athleteId];
    return minutes === undefined ? [] : [{ fixtureId: game.id, minutes }];
  });
  const totalMinutes = recordedMinutes.length === appearances.length ? sumContestMinutes(recordedMinutes) : null;
  const totals = appearances.reduce((line, { player }) => {
    line.points += player.pts;
    line.rebounds += player.reb;
    line.assists += player.ast;
    return line;
  }, { points: 0, rebounds: 0, assists: 0 });
  const perGame = (value: number) => appearances.length ? (value / appearances.length).toFixed(1) : '0.0';

  return (
    <section aria-label="Player season line" className={cardClass} data-shared-season-line>
      <h2 className="text-sm font-semibold">Player regular season line</h2>
      <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-2 text-xs sm:grid-cols-4">
        {[
          ['Games', appearances.length],
          [SIMULATION_STARTS.label, starts ?? 'Not recorded'],
          [SIMULATION_MINUTES_PLAYED.label, totalMinutes ?? 'Not recorded'],
          ['Minutes per game', totalMinutes === null ? 'Not recorded' : perGame(totalMinutes)],
          ['Points per game', perGame(totals.points)],
          ['Rebounds per game', perGame(totals.rebounds)],
          ['Assists per game', perGame(totals.assists)],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-sm font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SeasonRecap({ world }: { world: NbaSharedSeasonRecord }) {
  const awards = world.league.awards?.find(entry => entry.season === world.league.season);
  const team = world.league.teams[world.team];
  const tax = team.taxHistory?.find(entry => entry.season === world.league.season);
  return (
    <section aria-label="Season recap" className={cardClass}>
      <h2 className="text-sm font-semibold">Season recap</h2>
      {world.champion && <p className="mt-1 font-display text-lg font-bold">Champions · {teamName(world.champion)}</p>}
      <PostseasonWindow calendar={world.calendar} />
      {awards && (
        <dl className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          {([
            ['MVP', awards.mvp],
            ['Rookie of the Year', awards.roy],
            ['Defensive Player of the Year', awards.dpoy],
            ['Sixth Man of the Year', awards.sixth],
          ] as const).map(([title, pick]) => (
            <div key={title}>
              <dt className="text-xs text-muted-foreground">{title}</dt>
              <dd className="break-words">{pick ? `${pick.name} (${pick.team})` : 'No qualified player'}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-sm">Payroll ${nbaCapUsed(team).toFixed(1)}M · Cap ${world.league.cap.toFixed(1)}M{tax ? ` · Tax bill $${tax.bill.toFixed(1)}M` : ''}</p>
    </section>
  );
}

interface CalendarControls {
  pending: boolean;
  targetRound: number | null;
  savedAdvance?: NbaSharedDateAdvanceV1;
  advance: (date: string) => void;
  pause: () => void;
  cancel: (id: string) => void;
}

function RoundDates({ window }: { window: Pick<NbaSharedRoundWindow, 'start' | 'end'> }) {
  return <><time dateTime={window.start}>{window.start}</time> to <time dateTime={window.end}>{window.end}</time></>;
}

function PostseasonWindow({ calendar }: { calendar: NbaSharedSeasonRecord['calendar'] }) {
  if (calendar?.version !== 2) return null;
  return <p className="mt-1 text-xs text-muted-foreground" data-shared-postseason-window>
    Simulated postseason window <RoundDates window={calendar.postseason} />
  </p>;
}

function CalendarAdvance({ windows, world, controls }: {
  windows: NbaSharedRoundWindow[];
  world: NbaSharedSeasonRecord;
  controls: CalendarControls;
}) {
  const [selectedEnd, setSelectedEnd] = useState('');
  const first = world.league.round;
  const remaining = windows.slice(first - 1);
  const { savedAdvance } = controls;
  const pinnedRound = controls.targetRound ?? savedAdvance?.throughRound;
  const target = pinnedRound === undefined ? remaining.find(window => window.end === selectedEnd) ?? remaining[0]
    : windows[pinnedRound - 1];
  if (!target || target.round < first) return null;

  const games = world.league.schedule?.slice(first - 1, target.round).reduce((count, fixtures) =>
    count + fixtures.filter(fixture => fixture.split('-').includes(world.team)).length, 0) ?? 0;
  const roundLabel = target.round === first ? `round ${first}` : `rounds ${first} to ${target.round}`;
  const lastTradeRound = nbaSharedLastTradeRound(world.calendar, windows.length);
  return (
    <section aria-label="Calendar advance" className="space-y-2 rounded-lg border border-border p-3">
      <label className="block text-sm font-semibold">
        Simulated date to play through
        <select className={`mt-1 ${fieldClass}`} value={target.end} disabled={controls.pending || !!savedAdvance}
          onChange={event => setSelectedEnd(event.target.value)}>
          {remaining.map(({ round, end }) => <option key={round} value={end}>{end} · Round {round}</option>)}
        </select>
      </label>
      <p className="text-sm text-muted-foreground" data-shared-calendar-preview>
        Play {roundLabel} through <time dateTime={target.end}>{target.end}</time>. This covers {games} games for {teamName(world.team)}.
      </p>
      {lastTradeRound !== undefined && first <= lastTradeRound && target.round >= lastTradeRound
        && <p className="text-sm font-semibold">Playing through round {lastTradeRound} will close trades for this season.</p>}
      {controls.targetRound !== null ? (
        <>
          <p role="status" className="text-sm">Saved through round {first - 1}.</p>
          <button type="button" className={buttonClass} onClick={controls.pause}>Pause after this batch</button>
        </>
      ) : savedAdvance ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButtonClass} disabled={controls.pending} onClick={() => controls.advance(target.end)}>
            Resume to date
          </button>
          <button type="button" className={buttonClass} disabled={controls.pending} onClick={() => controls.cancel(savedAdvance.id)}>
            Cancel date advance
          </button>
        </div>
      ) : (
        <button type="button" className={primaryButtonClass} disabled={controls.pending} onClick={() => controls.advance(target.end)}>
          Sim to date
        </button>
      )}
    </section>
  );
}

function Schedule({ world, completed, controls }: {
  world: NbaSharedSeasonRecord;
  completed: ReadonlyMap<string, MatchCompletedV1>;
  controls?: CalendarControls;
}) {
  const [selectedId, setSelectedId] = useState('');
  const latest = world.games[world.games.length - 1];
  const selected = world.games.find(game => game.id === selectedId) ?? latest;
  const windows = nbaSharedRoundWindows(world);
  const selectedWindow = selected?.stage === 'regular' ? windows[selected.round - 1] : undefined;
  const upcoming = (world.league.schedule ?? []).flatMap((fixtures, index) => (
    index < world.league.round - 1 ? [] : fixtures.flatMap((fixture, slot) => {
      const [home, away] = fixture.split('-');
      if (home !== world.team && away !== world.team) return [];
      return [{ slot, round: index + 1, opponent: home === world.team ? away : home, home: home === world.team }];
    })
  ));

  return (
    <div className="space-y-3">
      {controls && <CalendarAdvance windows={windows} world={world} controls={controls} />}
      {selected && (
        <label className="block text-sm font-semibold">
          Completed games
          <select className={`mt-1 ${fieldClass}`} value={selected.id} onChange={event => setSelectedId(event.target.value)}>
            {[...world.games].reverse().map(game => (
              <option key={game.id} value={game.id}>{game.label ?? `Round ${game.round}`} · {score(completed.get(game.id)!)}</option>
            ))}
          </select>
        </label>
      )}
      {selected && (
        <div className="rounded-lg border border-border bg-background px-3 pt-3">
          <p className="font-bold tabular-nums">{score(completed.get(selected.id)!)}</p>
          {selectedWindow && <p className="text-xs text-muted-foreground">Simulated round dates <RoundDates window={selectedWindow} /></p>}
          <MatchSource gameId={selected.id} events={world.matchEvents} />
          <GameDelay game={selected} />
          <BoxScore game={selected} edition={world} />
        </div>
      )}
      {upcoming.length > 0 && (
        <section aria-label="Upcoming games">
          <h3 className="mb-1 text-sm font-semibold">Upcoming games</h3>
          {windows.length > 0 && <p className="mb-2 text-xs text-muted-foreground">Dates show simulated round windows.</p>}
          <ul tabIndex={0} aria-label="Remaining fixtures" className="max-h-52 overflow-y-auto rounded-lg border border-border divide-y divide-border">
            {upcoming.map(({ slot, round, opponent, home }) => (
              <li key={`${round}-${slot}`} className="flex flex-wrap justify-between gap-x-3 px-3 py-2 text-sm">
                <span>{home ? 'vs' : 'at'} {teamName(opponent)}</span>
                <span className="text-xs text-muted-foreground">
                  Round {round}{windows[round - 1] && <> · <RoundDates window={windows[round - 1]} /></>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {world.postseason.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 text-sm font-semibold text-primary">All playoff series</summary>
          <ol className="max-h-60 overflow-y-auto rounded-lg border border-border divide-y divide-border">
            {world.postseason.map(series => (
              <li key={`${series.name}-${series.home}-${series.away}`} className="px-3 py-2 text-sm">
                <p className="text-xs text-muted-foreground">{series.name}</p>
                <p>{series.home} {series.homeWins}, {series.away} {series.awayWins}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function Standings({ world }: { world: NbaSharedSeasonRecord }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <p className="text-xs text-muted-foreground sm:col-span-2">Tied records use point differential, then team abbreviation.</p>
      {(['East', 'West'] as const).map(conference => (
        <table key={conference} className="w-full table-fixed text-left text-sm tabular-nums">
          <caption className="pb-2 text-left font-semibold">{conference}</caption>
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="w-[68%]">Team</th>
              <th scope="col" className="text-right" aria-label="Wins">W</th>
              <th scope="col" className="text-right" aria-label="Losses">L</th>
            </tr>
          </thead>
          <tbody>
            {nbaSharedStandings(world, conference).map((team, rank) => (
              <tr key={team.abbr} className={team.abbr === world.team ? 'bg-primary/10 font-bold' : 'border-b border-border/60'}>
                <th scope="row" className="break-words py-1 pr-1 text-xs font-medium">{rank + 1}. {teamName(team.abbr)}</th>
                <td className="text-right">{team.wins}</td>
                <td className="text-right">{team.losses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

function ArchivedLeagueScores({ results }: { results: ReadonlyMap<string, MatchCompletedV1> }) {
  const [round, setRound] = useState(1);
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">League scores</summary>
      <label className="block text-sm font-semibold">
        League round
        <select className={`mt-1 ${fieldClass}`} value={round} onChange={event => setRound(Number(event.target.value))}>
          {Array.from({ length: NBA_SHARED_ROUNDS }, (_, index) => (
            <option key={index + 1} value={index + 1}>Round {index + 1}</option>
          ))}
          <option value={NBA_SHARED_ROUNDS + 1}>Postseason</option>
        </select>
      </label>
      <ul tabIndex={0} aria-label="League results" className="mt-2 max-h-52 divide-y divide-border overflow-y-auto rounded-lg border border-border">
        {[...results.values()].filter(result => result.round === round).map(result => (
          <li key={result.id} className="px-3 py-2 text-sm tabular-nums">{score(result)}</li>
        ))}
      </ul>
    </details>
  );
}

function TrainingHistory({ world }: { world: NbaSharedSeasonRecord }) {
  if (!world.trainingEvents?.length) return null;
  const windows = nbaSharedRoundWindows(world);
  return <details className="rounded-xl border border-border px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Training history</summary>
    <ul className="list-inside list-disc space-y-1 pb-3 text-sm">
      {world.trainingEvents.map(event => {
        const window = windows[event.timestamp.round - 1];
        return <li key={event.id}>
          Round {event.timestamp.round} · Overall {event.payload.overallBefore} to {event.payload.overallAfter}
          {window && <span className="block text-xs text-muted-foreground" data-shared-training-window>
            Simulated round dates <RoundDates window={window} />
          </span>}
        </li>;
      })}
    </ul>
  </details>;
}

const rolloverLabels: Record<NbaSharedRolloverChoice['choice'], string> = {
  ordinary: 'Ordinary rollover', 'staff-draft': 'Staff draft', 'manager-draft': 'Manager draft',
};

function SeasonOpening({ date, choice }: { date: string; choice?: NbaSharedRolloverChoice['choice'] }) {
  return <p className="text-xs text-muted-foreground">
    {choice ? 'Simulated opening' : 'Next simulated opening'} <time dateTime={date}>{date}</time>{choice && ` · ${rolloverLabels[choice]}`}
  </p>;
}

function SeasonArchive({ world }: { world: NbaSharedSeason }) {
  const [year, setYear] = useState<number>();
  const archived = world.seasonArchive?.find(season => season.league.season === year) ?? world.seasonArchive?.at(-1);
  const completed = useMemo(() => archived && nbaSharedCompletedMatches({ ...archived, id: world.id }), [archived, world.id]);
  if (!archived || !completed) return null;
  return (
    <div className="space-y-3" data-shared-season-archive>
      <label className="block text-sm font-semibold">
        Archived season
        <select className={`mt-1 ${fieldClass}`} value={archived.league.season} onChange={event => setYear(Number(event.target.value))}>
          {[...(world.seasonArchive ?? [])].reverse().map(season => (
            <option key={season.league.season} value={season.league.season}>{season.league.season} season</option>
          ))}
        </select>
      </label>
      <SeasonRecap world={archived} />
      {archived.seasonAdvance && <SeasonOpening date={archived.seasonAdvance.payload.nextOpening} choice={archived.seasonAdvance.payload.choice} />}
      <NbaSharedOpeningPayroll closed={archived} />
      <SeasonLine world={archived} />
      {archived.openingSigning && <SigningReceipt signing={archived.openingSigning} />}
      <TradeHistory receipts={archived.trades} />
      {archived.rehabSessions && (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Rehab history</summary>
          <ul className="list-inside list-disc text-sm">
            {archived.rehabSessions.map(session => <li key={session.round}>{rehabSummary(session)}</li>)}
          </ul>
        </details>
      )}
      <TrainingHistory world={archived} />
      <NbaSharedInjuryHistory events={archived.injuryEvents} />
      <NbaSharedRotationHistory events={archived.rotationEvents} />
      <Schedule key={`schedule-${archived.league.season}`} world={archived} completed={completed} />
      <ArchivedLeagueScores key={`scores-${archived.league.season}`} results={completed} />
      {archived.draft && (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Draft results</summary>
          <p className="mb-2 text-sm font-semibold">{archived.draft.year} draft</p>
          <ol tabIndex={0} aria-label="Draft picks" className="max-h-52 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {archived.draft.picks.map(pick => (
              <li key={pick.playerId} className="px-3 py-2 text-sm">
                <p className="font-semibold">Pick {pick.overall} · {teamName(pick.team)}</p>
                <p>{pick.name} · {pick.position}{pick.selectedBy === 'manager' ? ' · Your pick'
                  : archived.draft?.source === 'staff' && pick.selectedBy === 'staff' ? ' · Staff pick' : ''}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Final standings</summary>
        <Standings world={archived} />
      </details>
    </div>
  );
}

function SigningReceipt({ signing }: { signing: NbaSharedSigningReceipt }) {
  return <p className="text-sm" data-shared-opening-signing={signing.playerId}>
    Signed {signing.name} · {signing.position} · {signing.years} {signing.years === 1 ? 'year' : 'years'} · ${signing.salary.toFixed(1)}M{signing.terms === 'cap-room' && ' per year'}
  </p>;
}

function rehabSummary({ round, from, to }: NbaSharedRehabReceipt): string {
  return `Round ${round} rehab cut recovery from ${from} rounds to ${to}.`;
}

function FreeAgents({ world, pending, onSign, onSignCapRoom }: {
  world: NbaSharedSeason;
  pending: boolean;
  onSign: (playerId: string) => void;
  onSignCapRoom: (playerId: string) => void;
}) {
  const [choice, setChoice] = useState('');
  if (world.openingSigning) return <SigningReceipt signing={world.openingSigning} />;
  const minimums = nbaSharedMinimumAgents(world);
  const offers = nbaSharedCapRoomOffers(world);
  const agents = [...new Map([...minimums, ...offers.map(offer => offer.player)].map(player => [player.id, player])).values()];
  if (!agents.length) return <p className="text-sm">{world.league.teams[world.team].players.length >= NBA_ROSTER_MAX
    ? 'Your roster is full.' : 'No available free agent fits your cap room or the one-year minimum.'}</p>;
  const selected = agents.find(player => player.id === choice);
  const minimum = minimums.some(player => player.id === choice);
  const capRoomOffer = offers.find(offer => offer.player.id === choice);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected && minimum && !pending) onSign(selected.id);
  };
  return (
    <form className="space-y-3" onSubmit={submit}>
      <p className="text-sm">Fill the last roster spot before the first round with a minimum or cap-room deal.</p>
      <label className="block min-w-0 text-sm font-semibold">
        Free agent
        <select className={`mt-1 ${fieldClass}`} value={selected?.id ?? ''} onChange={event => setChoice(event.target.value)} disabled={pending}>
          <option value="">Choose a player</option>
          {agents.map(player => <option key={player.id} value={player.id}>{player.name} · {player.pos} · {player.ovr} OVR · ${player.salary.toFixed(1)}M</option>)}
        </select>
      </label>
      {capRoomOffer && <p className="text-sm">{capRoomOffer.years} years at ${capRoomOffer.player.salary.toFixed(1)}M per year · Cap room after signing ${(capRoomOffer.capRoomBefore - capRoomOffer.player.salary).toFixed(1)}M</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primaryButtonClass} disabled={pending || !minimum}>Sign for one year</button>
        {capRoomOffer && <button type="button" className={primaryButtonClass} disabled={pending}
          onClick={() => onSignCapRoom(capRoomOffer.player.id)}>Sign for {capRoomOffer.years} years</button>}
      </div>
    </form>
  );
}

function DraftRoom({ preview, nextOpening, pending, select }: {
  preview: ReturnType<typeof previewNbaSharedDraft>; nextOpening: string | undefined; pending: boolean; select: (id: string) => void;
}) {
  const [prospect, setProspect] = useState('');
  if (!preview) return <p className="text-sm">This season has no complete record of the playoff field and draft rights. You can still start the next season.</p>;
  return (
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (prospect && !pending) select(prospect); }}>
      <p className="text-sm">{preview.year} draft · Pick {preview.overall}. Choose your first-round pick. Your staff will make your second pick.</p>
      {nextOpening && <SeasonOpening date={nextOpening} />}
      <label className="block text-sm font-semibold">
        Draft prospect
        <select className={`mt-1 ${fieldClass}`} value={prospect} disabled={pending} onChange={event => setProspect(event.target.value)}>
          <option value="">Choose a prospect</option>
          {preview.prospects.map(player => (
            <option key={player.id} value={player.id}>{player.name} ({player.position}, age {player.age}, scout grade {player.grade})</option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={pending || !prospect} className={primaryButtonClass}>Draft and start next season</button>
    </form>
  );
}

function Rotation({ world, pending, onPick }: {
  world: NbaSharedSeason;
  pending: boolean;
  onPick: (slot: number, id: string) => void;
}) {
  const id = useId();
  const team = world.league.teams[world.team];
  const preferred = nbaRotationPreferences(team);
  const active = nbaRotationSlots(team);
  const roster = [...team.players].sort((a, b) => b.ovr - a.ovr);

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">Picking someone already in the rotation swaps their slots. A healthy teammate covers an injured player when available.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {preferred.map((player, slot) => (
          <div key={slot} className="min-w-0">
            <label htmlFor={`${id}-${slot}`} className="mb-1 block text-sm font-semibold">
              {nbaSharedRotationSlotName(slot)}
              <span className="font-normal text-muted-foreground"> · {NBA_ROTATION_MINUTES[slot]} min</span>
            </label>
            <select id={`${id}-${slot}`} className={fieldClass} value={player.id} disabled={pending || world.phase === 'complete'} onChange={event => onPick(slot, event.target.value)}>
              {roster.map(candidate => (
                <option key={candidate.id} value={candidate.id} disabled={candidate.out > 0}>
                  {candidate.name} ({candidate.pos}, {candidate.ovr}{candidate.out > 0 ? ', injured' : ''})
                </option>
              ))}
            </select>
            {player.out > 0 && <p className="mt-1 text-xs text-muted-foreground">{active[slot] ? `Cover: ${active[slot]?.name}` : 'No healthy cover'}</p>}
          </div>
        ))}
      </div>
      <NbaSharedRotationHistory events={world.rotationEvents} />
    </>
  );
}

function TradeReceipt({ receipt }: { receipt: NbaSharedTradeReceipt }) {
  return <p className="text-sm" data-shared-trade-receipt={receipt.sequence}>
    Trade complete. Acquired {receipt.incoming.name} for {receipt.outgoing.name}. {teamName(receipt.partner)} · Round {receipt.round}
  </p>;
}

function TradeHistory({ receipts }: { receipts?: NbaSharedTradeReceipt[] }) {
  if (!receipts?.length) return null;
  const latest = receipts[receipts.length - 1];
  return <section className="space-y-2" aria-label="Trade receipts">
    <TradeReceipt receipt={latest} />
    {receipts.length > 1 && <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Earlier trades</summary>
      <ul className="space-y-2">
        {receipts.slice(0, -1).reverse().map(receipt => <li key={receipt.sequence}><TradeReceipt receipt={receipt} /></li>)}
      </ul>
    </details>}
  </section>;
}

function Trades({ world, pending, error, onOffer }: {
  world: NbaSharedSeason;
  pending: boolean;
  error: string | null;
  onOffer: (partner: string, outgoing: string, incoming: string) => Promise<NbaSharedTradeDecline | null>;
}) {
  const [partner, setPartner] = useState('');
  const [outgoing, setOutgoing] = useState('');
  const [incoming, setIncoming] = useState('');
  const [decline, setDecline] = useState<NbaSharedTradeDecline | null>(null);
  const from = world.league.teams[world.team];
  const to = world.league.teams[partner];
  const tradeable = from.players.filter(player => player.id !== world.athleteId);
  const yourPick = tradeable.find(player => player.id === outgoing);
  const theirPick = to?.players.find(player => player.id === incoming);
  const deadline = world.calendar?.tradeDeadline;
  const lastTradeRound = nbaSharedLastTradeRound(world.calendar, world.league.schedule?.length ?? 0);
  const deadlinePassed = lastTradeRound !== undefined && world.league.round > lastTradeRound;
  const closed = world.phase !== 'regular' || deadlinePassed;
  const deadlineLabel = world.league.season === GM_LEAGUE_YEARS.nba.season ? 'Trade deadline' : 'Simulated trade deadline';

  const offer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!yourPick || !theirPick || pending || closed) return;
    setDecline(null);
    setDecline(await onOffer(partner, outgoing, incoming));
  };

  return (
    <form className="space-y-3" onSubmit={offer}>
      <p className="text-sm text-muted-foreground">Offer one teammate for one opposing player. The other team weighs value, and the trade must fit the salary rules. Your created player stays with your team this season.</p>
      {deadline && lastTradeRound !== undefined && (
        <p className="text-sm font-semibold">
          {deadlinePassed ? `The ${deadlineLabel.toLowerCase()} passed on ` : `${deadlineLabel} `}<time dateTime={deadline}>{deadline}</time>.
          {!closed && ` Complete trades before playing round ${lastTradeRound}.`}
          {closed && ' Trades are closed for this season.'}
        </p>
      )}
      {!deadline && closed && <p className="text-sm font-semibold">Trades are closed for this season.</p>}
      <fieldset className="min-w-0 space-y-3" disabled={pending || closed}>
        <label className="block text-sm font-semibold">
          Trade partner
          <select className={`mt-1 ${fieldClass}`} value={partner} onChange={event => { setPartner(event.target.value); setIncoming(''); setDecline(null); }}>
            <option value="">Pick a team</option>
            {leagueClubs.filter(club => club.id !== world.team).map(club => <option key={club.id} value={club.id}>{teamName(club.id)}</option>)}
          </select>
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block min-w-0 text-sm font-semibold">
            Offer player
            <select className={`mt-1 ${fieldClass}`} value={yourPick?.id ?? ''} onChange={event => { setOutgoing(event.target.value); setDecline(null); }}>
              <option value="">Pick a teammate</option>
              {tradeable.map(player => <option key={player.id} value={player.id}>{player.name} · {player.ovr} · ${player.salary.toFixed(1)}M</option>)}
            </select>
          </label>
          <label className="block min-w-0 text-sm font-semibold">
            Request player
            <select className={`mt-1 ${fieldClass}`} value={theirPick?.id ?? ''} disabled={!to} onChange={event => { setIncoming(event.target.value); setDecline(null); }}>
              <option value="">Pick a player</option>
              {to?.players.map(player => <option key={player.id} value={player.id}>{player.name} · {player.ovr} · ${player.salary.toFixed(1)}M</option>)}
            </select>
          </label>
        </div>
        <button type="submit" className={primaryButtonClass} disabled={!yourPick || !theirPick}>Offer trade</button>
      </fieldset>
      {!pending && !error && decline && <p role="status" className="text-sm">
        {decline === 'closed' ? 'Trades are closed for this season.'
          : decline === 'rejected' ? 'The other team declined this offer.' : 'This offer does not fit the current rosters or salary rules.'}
      </p>}
      <TradeHistory receipts={world.trades} />
    </form>
  );
}

export default function NbaSharedSeasonBoard({ role, slot = NBA_SHARED_DEFAULT_SLOT }: { role: Role; slot?: NbaSharedSlot }) {
  const { world, error, pending, commit, simulateRegularSeason, pauseRegularSeason, cancelDateAdvance,
    simulationTargetRound, simulatingRegularSeason } = useNbaSharedSeason(slot);
  const [name, setName] = useState('');
  const [position, setPosition] = useState<NbaPos>('G');
  const [selectedTeam, setSelectedTeam] = useState('BOS');
  const [panel, setPanel] = useState<Panel>('home');
  const panelLabelId = useId();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const phaseLabel = useRef<HTMLParagraphElement>(null);
  const previousPanel = useRef<Panel>('home');
  const panelButtons = useRef<Partial<Record<Panel, HTMLButtonElement | null>>>({});
  const panelRef = useRevealScroll<HTMLDivElement>(panel);
  const career = role === 'career';
  const homePath = career ? CAREER_PATH : OFFICE_PATH;

  useEffect(() => {
    if (panel !== 'home') panelHeading.current?.focus({ preventScroll: true });
    else if (previousPanel.current !== 'home') (panelButtons.current[previousPanel.current] ?? phaseLabel.current)?.focus({ preventScroll: true });
    previousPanel.current = panel;
  }, [panel]);

  const start = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const playerName = name.trim();
    if (!playerName || pending || world || error) return;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    void commit(current => current ?? createNbaSharedSeason({ name: playerName, position, team: selectedTeam, seed, slot, stagedPostseason: true }));
  };

  const team = world?.league.teams[world.team];
  const athlete = team?.players.find(player => player.id === world?.athleteId);
  const profile = world && athlete && nbaSharedAthleteProfile(world.id, athlete);
  const completed = useMemo(() => world && nbaSharedCompletedMatches(world), [world]);
  const currentWindow = world?.phase === 'regular' ? nbaSharedRoundWindows(world)[world.league.round - 1] : undefined;
  const postseasonStage = world?.phase === 'postseason' && world.stagedPostseason
    ? nextNbaSharedPostseasonStage(world.stagedPostseason) : undefined;
  const postseasonStageWindow = postseasonStage ? nbaSharedPostseasonStageWindow(world?.calendar, postseasonStage) : undefined;
  const nextOpening = world?.phase === 'complete' ? createNbaSharedCalendar(world.league.season + 1).regularStart : undefined;
  const latestOpening = world?.league.round === 1 ? world.seasonArchive?.at(-1)?.seasonAdvance?.payload : undefined;
  const draftPreview = useMemo(() => world?.phase === 'complete' ? previewNbaSharedDraft(world) : null, [world]);
  const latest = world?.games[world.games.length - 1];
  const latestResult = latest && completed?.get(latest.id);
  const played = team ? team.wins + team.losses : 0;
  const panels = [
    { id: 'schedule', label: 'Schedule and results', note: `${played} of ${REGULAR_GAMES} regular-season games played` },
    { id: 'standings', label: 'Standings', note: 'East and West' },
    { id: 'payroll', label: 'Payroll', note: 'Salaries, cap room and tax' },
    ...(world?.seasonArchive?.length ? [{ id: 'archive', label: 'Season archive', note: 'Past results and standings' }] as const : []),
    ...(!career ? [
      { id: 'rotation', label: 'Rotation', note: 'Five starters, three bench slots' },
      { id: 'trades', label: 'Trades', note: 'One-for-one offers' },
    ] as const : []),
    ...(!career && world?.phase === 'regular' && world.league.round === 1
      ? [{ id: 'free-agents', label: 'Free agents', note: 'Opening contract offers' }] as const : []),
    ...(!career && world?.phase === 'complete' ? [{ id: 'draft', label: 'Draft a player', note: 'Choose a first-round prospect' }] as const : []),
  ] as const;
  const activePanel = panels.find(item => item.id === panel);
  const canTrain = world?.phase === 'regular' && world.trainedRound !== world.league.round
    && world.trainingSessions < NBA_SHARED_TRAINING_LIMIT && athlete && athlete.out === 0 && athlete.ovr < athlete.pot;
  const canRehab = career && world && availableNbaSharedRehab(world) !== null;
  const latestRehab = world?.rehabSessions?.at(-1);
  const nextFixture = world?.phase === 'regular'
    ? world.league.schedule?.[world.league.round - 1]?.find(game => game.split('-').includes(world.team))
    : undefined;
  const [home, away] = nextFixture?.split('-') ?? [];
  const opponent = world && home && away ? (home === world.team ? away : home) : undefined;
  const opponentProfile = world && opponent && nbaSharedTeamProfile(world, opponent, teamName);
  const nextOpponent = world && opponent
    ? `${home === world.team ? 'vs' : 'at'} ${opponentProfile ? opponentProfile.name : teamName(opponent)}`
    : '';
  const perform = (change: (current: NbaSharedSeason) => NbaSharedSeason) =>
    commit(current => current ? change(current) : current);
  const offerTrade = async (partner: string, outgoing: string, incoming: string): Promise<NbaSharedTradeDecline | null> => {
    let decline: NbaSharedTradeDecline | null = null;
    await perform(current => {
      const result = resolveNbaSharedTrade(current, partner, outgoing, incoming);
      if (result.outcome !== 'accepted') decline = result.outcome;
      return result.world;
    });
    return decline;
  };
  const play = (action: NbaSharedTurnAction) => {
    if (!world) return;
    const command = { worldId: world.id, season: world.league.season, round: world.league.round, action, role,
      ...(action === 'play-postseason-stage' ? { postseasonStage } : {}) };
    void perform(current => advanceNbaSharedSeasonWithEvents(current, command));
  };
  const rollOver = (selection: NbaSharedRolloverChoice) => {
    if (!world) return Promise.resolve(false);
    const command = { ...selection, worldId: world.id, season: world.league.season, round: world.league.round, role, includeOpeningPayroll: true };
    return perform(current => rollNbaSharedSeasonWithReceipt(current, command));
  };
  const help = (
    <details className="rounded-xl border border-border px-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">How to play</summary>
      <div className="space-y-2 pb-3 text-sm text-muted-foreground">
        <p>Play two games per round through an {REGULAR_GAMES}-game season, then settle the play-in and playoffs. Train in Player career and set rotations or trade in Front office.</p>
        <p>For example, move your player to the bench in Front office. Switch to Player career and play a round. Both views show the same score and the minutes your player played.</p>
      </div>
    </details>
  );

  return (
    <div className="space-y-3" data-nba-shared-season>
      <header className="space-y-2">
        <Link to={homePath} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Back to {career ? 'NBA My Career' : 'NBA Front Office'}</Link>
        <h1 className="font-display text-2xl font-bold">Shared NBA Season</h1>
        <NbaSharedWorldPicker path={homePath} selected={slot} />
        <nav aria-label="Season role" className="grid grid-cols-2 gap-2">
          <Link to={nbaSharedSeasonHref(CAREER_PATH, slot)} aria-current={career ? 'page' : undefined} className={career ? primaryButtonClass : buttonClass}>Player career</Link>
          <Link to={nbaSharedSeasonHref(OFFICE_PATH, slot)} aria-current={career ? undefined : 'page'} className={career ? buttonClass : primaryButtonClass}>Front office</Link>
        </nav>
      </header>

      {error && <p role="alert" className={`text-sm ${cardClass}`}>{error}</p>}
      <p role="status" className={pending ? 'text-sm text-muted-foreground' : 'sr-only'}>
        {pending ? world ? 'Saving season…' : 'Opening shared season…' : ''}
      </p>

      {!world && help}

      {!world && !pending && !error && (
        <form className={`space-y-3 ${cardClass}`} onSubmit={start}>
          <h2 className="font-display text-lg font-bold">Create your player</h2>
          <p className="text-sm text-muted-foreground">This starts world {slot} in this browser. Both roles share its fictional rosters, season and results.</p>
          <label className="block text-sm font-semibold">
            Player name
            <input className={`mt-1 ${fieldClass}`} value={name} onChange={event => setName(event.target.value)} required maxLength={48} />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block min-w-0 text-sm font-semibold">
              Position
              <select className={`mt-1 ${fieldClass}`} value={position} onChange={event => setPosition(event.target.value as NbaPos)}>
                <option value="G">Guard</option>
                <option value="F">Forward</option>
                <option value="C">Center</option>
              </select>
            </label>
            <label className="block min-w-0 text-sm font-semibold">
              Team
              <select className={`mt-1 ${fieldClass}`} value={selectedTeam} onChange={event => setSelectedTeam(event.target.value)}>
                {leagueClubs.map(club => <option key={club.id} value={club.id}>{teamName(club.id)}</option>)}
              </select>
            </label>
          </div>
          <button type="submit" className={primaryButtonClass} disabled={!name.trim()}>Start shared season</button>
        </form>
      )}

      {world && team && activePanel && (
        <div ref={panelRef} className={cardClass}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 ref={panelHeading} tabIndex={-1} className="font-display text-lg font-bold outline-none">{activePanel.label}</h2>
            <button type="button" className={buttonClass} onClick={() => setPanel('home')}>Back to season</button>
          </div>
          {activePanel.id === 'schedule' && completed && (
            <Schedule world={world} completed={completed} controls={{
              pending, targetRound: simulationTargetRound, pause: pauseRegularSeason, savedAdvance: world.dateAdvance,
              advance: date => { void simulateRegularSeason(role, date); },
              cancel: id => { void cancelDateAdvance(id); },
            }} />
          )}
          {activePanel.id === 'standings' && <Standings world={world} />}
          {activePanel.id === 'payroll' && <NbaSharedPayroll world={world} />}
          {activePanel.id === 'archive' && <SeasonArchive world={world} />}
          {activePanel.id === 'draft' && <DraftRoom preview={draftPreview} nextOpening={nextOpening} pending={pending} select={async id => {
            if (await rollOver({ choice: 'manager-draft', prospectId: id })) setPanel('home');
          }} />}
          {activePanel.id === 'rotation' && <Rotation world={world} pending={pending} onPick={(slot, playerId) => {
            const command = { worldId: world.id, season: world.league.season, round: world.league.round, role, slot, playerId };
            void perform(current => setNbaSharedRotationWithReceipt(current, command));
          }} />}
          {activePanel.id === 'trades' && (
            <Trades world={world} pending={pending} error={error} onOffer={offerTrade} />
          )}
          {activePanel.id === 'free-agents' && <FreeAgents world={world} pending={pending}
            onSign={id => { void perform(current => signNbaSharedMinimum(current, id)); }}
            onSignCapRoom={playerId => {
              const command = { worldId: world.id, season: world.league.season, round: world.league.round, role, playerId };
              void perform(current => signNbaSharedCapRoom(current, command));
            }} />}

        </div>
      )}

      {world && team && !activePanel && (
        <div ref={panelRef} className="space-y-3">
          <section aria-label="Team record" className={`border-t-2 border-t-primary ${cardClass}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h2 className="min-w-0 break-words font-display text-lg font-bold">{teamName(world.team)}</h2>
              <p className="font-display text-lg font-bold tabular-nums" data-shared-team-record>
                <span className="sr-only">Wins and losses </span>{team.wins}-{team.losses}
              </p>
            </div>
            <p className="mt-1 text-sm font-semibold" data-shared-season-year>{world.league.season} season</p>
            {profile && athlete && <p className="mt-1 break-words text-sm text-muted-foreground">
              {profile.name} · {profile.position} · {profile.overall} OVR · Age {profile.age}{athlete.out > 0 ? ' · Injured' : ''}
            </p>}
            {athlete && athlete.out > 0 && <p className="mt-1 text-sm text-muted-foreground">
              {athlete.out} injury {athlete.out === 1 ? 'round' : 'rounds'} remaining
            </p>}
            {latestRehab && <p className="mt-1 text-sm" data-shared-rehab-receipt>{rehabSummary(latestRehab)}</p>}
            {world.openingSigning && <SigningReceipt signing={world.openingSigning} />}
            <TradeHistory receipts={world.trades} />
            <p ref={phaseLabel} tabIndex={-1} className="mt-1 text-sm" data-shared-season-phase role={simulatingRegularSeason ? 'status' : undefined}>
              {simulatingRegularSeason ? `Saved ${world.league.round - 1} of ${simulationTargetRound} rounds`
                : world.phase === 'regular' ? `Round ${world.league.round} of ${NBA_SHARED_ROUNDS}${nextOpponent ? ` · Next ${nextOpponent}` : ''}`
                  : postseasonStage ? `Postseason · ${NBA_SHARED_POSTSEASON_STAGES[postseasonStage - 1]} next`
                    : world.phase === 'postseason' ? 'Regular season finished · Postseason ready' : 'Season complete'}
            </p>
            {currentWindow && <p className="mt-1 text-xs text-muted-foreground" data-shared-calendar-cursor>
              Simulated round dates <RoundDates window={currentWindow} />
            </p>}
            {world.phase === 'postseason' && (postseasonStageWindow
              ? <p className="mt-1 text-xs text-muted-foreground" data-shared-postseason-stage-window>
                Simulated postseason round <RoundDates window={postseasonStageWindow} />
              </p>
              : <PostseasonWindow calendar={world.calendar} />)}
            {nextOpening && <SeasonOpening date={nextOpening} />}
            {latestOpening && <SeasonOpening date={latestOpening.nextOpening} choice={latestOpening.choice} />}
            {world.dateAdvance && !simulatingRegularSeason && <p className="mt-1 text-sm" data-shared-date-advance>
              Date advance paused after round {world.league.round - 1}. Open Schedule and results to resume to{' '}
              <time dateTime={world.dateAdvance.throughDate}>{world.dateAdvance.throughDate}</time>.
            </p>}
            {opponentProfile && !simulatingRegularSeason && <p className="mt-1 text-xs text-muted-foreground" data-simulation-opponent-record>
              Opponent record · {formatSimulationTeamRecord(opponentProfile.record)}
            </p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {world.phase === 'regular' && <>
                <button type="button" className={primaryButtonClass} disabled={pending} onClick={() => play('play-round')}>Play next round</button>
                {simulatingRegularSeason
                  ? <button type="button" className={buttonClass} onClick={pauseRegularSeason}>Pause after this batch</button>
                  : <button type="button" className={buttonClass} disabled={pending} onClick={() => { void simulateRegularSeason(role); }}>Sim regular season</button>}
              </>}
              {world.phase === 'postseason' && <button type="button" className={primaryButtonClass} disabled={pending}
                onClick={() => play(postseasonStage ? 'play-postseason-stage' : 'play-postseason')}>
                {postseasonStage ? 'Play next postseason round' : 'Play postseason'}
              </button>}
              {world.phase === 'complete' && <>
                <button type="button" className={primaryButtonClass} disabled={pending}
                  onClick={() => { void rollOver({ choice: 'ordinary' }); }}>Start next season</button>
                {draftPreview && <button type="button" className={buttonClass} disabled={pending}
                  onClick={() => { void rollOver({ choice: 'staff-draft' }); }}>Staff draft and start next season</button>}
              </>}
              {career && world.phase === 'regular' && (
                <button type="button" className={buttonClass} disabled={pending || !canTrain}
                  onClick={() => { void perform(trainNbaSharedAthlete); }}>Train player</button>
              )}
              {canRehab && <button type="button" className={buttonClass} disabled={pending} onClick={() => {
                const command = { worldId: world.id, season: world.league.season, round: world.league.round, role };
                void perform(current => rehabNbaSharedAthlete(current, command));
              }}>Rehab session</button>}
            </div>
            {career && world.phase === 'regular' && <p className="mt-2 text-xs text-muted-foreground">
              {world.trainingSessions} of {NBA_SHARED_TRAINING_LIMIT} preparation sessions used. Training gives +1 OVR once per round when healthy and below your ceiling.
              {canRehab ? ' Rehab uses one session to cut recovery by one round.' : ''}
            </p>}
          </section>

          {latest && latestResult && (
            <LatestGame game={latest} result={latestResult} edition={world} />
          )}
          {world.phase === 'complete' && <SeasonRecap world={world} />}
          <TrainingHistory world={world} />
          <NbaSharedInjuryHistory events={world.injuryEvents} />
          <NbaSharedRotationHistory events={world.rotationEvents} />
          <div className="grid grid-cols-2 gap-2">
            {panels.map(item => (
              <button key={item.id} ref={element => { panelButtons.current[item.id] = element; }}
                type="button" aria-label={item.label} aria-describedby={`${panelLabelId}-${item.id}`} onClick={() => setPanel(item.id)}
                className={`${cardClass} text-left text-sm font-semibold hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}>
                <span className="block">{item.label}</span>
                <span id={`${panelLabelId}-${item.id}`} className="mt-1 block text-xs font-normal text-muted-foreground">{item.note}</span>
              </button>
            ))}
          </div>
          <SeasonLine world={world} />
          {help}
        </div>
      )}
    </div>
  );
}
