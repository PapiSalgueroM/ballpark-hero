import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import type { PlayedLeagueBookView } from '@/lib/soccerCareerPlayedLeagueBook';
import { playedLeagueCompletedMatches, type PlayedLeagueDefenseChoice, type PlayedLeagueGoalChoice, type PlayedLeaguePreparationChoice, type PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { formatSimulationTeamRecord, soccerPlayedLeagueTeamProfile } from '@/lib/simulationTeamProfile';
import { SIMULATION_MINUTES_PLAYED, SIMULATION_STARTS } from '@/lib/simulationStatistics';
import {
  playerPreparationRounds, PLAYED_LEAGUE_PREPARATION_V2, PLAYER_PREPARATION_ROUNDS, type PlayerPreparationChoice,
} from '@/lib/soccerCareerMatchPreparation';
import type { CareerPlayedLeagueView } from '@/lib/soccerCareerEngine';
import type { PlayedChampionshipChoice, PlayedChampionshipView } from '@/lib/soccerCareerChampionshipPromotion';
import { championshipPromotionExample } from '@/lib/soccerCareerChampionshipPromotionHelp';
import { DefendTheBreak, DefenseReport } from './DefendTheBreak';
import { BookDisclosure, LeagueBookDate, LeagueBookFixture, LeagueBookLeaders, LeagueBookRole } from './PlayedLeagueBook';
import { PreparationChapter, PreparationReceipt } from './PlayedLeaguePreparation';

const aims = ['left', 'centre', 'right'] as const;
type Aim = typeof aims[number];
type Screen = 'Matchday' | 'Fixtures' | 'Table';
type Fixture = PlayedLeagueView['rounds'][number]['matches'][number];
type Moment = NonNullable<PlayedLeagueView['pending']>;
const screens: Screen[] = ['Matchday', 'Fixtures', 'Table'];
const control = 'h-auto min-h-11 whitespace-normal px-3 py-2';

function LeagueHelp({ roundCount, championship = false, preparationRounds, showBook = false, showDepth = false, showPromotion = false, showClubEstimates = false }: {
  roundCount: number; championship?: boolean; preparationRounds?: number; showBook?: boolean; showDepth?: boolean; showPromotion?: boolean; showClubEstimates?: boolean;
}) {
  return (
    <details className="rounded-lg border border-border px-3 text-sm" data-played-league-help="">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">? How to play</summary>
      <div className="space-y-2 pb-3 text-muted-foreground">
        <p>Play {roundCount} simulated matchdays. Each matchday saves every club’s result. Fixtures and Table show what has happened so far. A win earns three points and a draw earns one.</p>
        {preparationRounds && <p data-played-league-preparation-help>
          {preparationRounds > playerPreparationRounds(PLAYED_LEAGUE_PREPARATION_V2)
            ? 'Train your role or recover before any matchday. After the first six matchdays, you can also play without extra preparation. In the first three matchdays, you get a role decision if you take the pitch.'
            : preparationRounds > PLAYER_PREPARATION_ROUNDS
            ? 'In the first six matchdays, train your role while fresh or recover after heavy minutes. The coach picks the squad. In the first three matchdays, you also get a role decision if you take the pitch.'
            : 'In the first three matchdays, train your role while fresh or recover after heavy minutes. The coach picks the squad, and you get a decision if you take the pitch.'}
          {' For example, as a fullback with a teammate covering the ball, track the overlapping runner. The report records your minutes and what the coach takes into the next selection.'}
        </p>}
        <p>When you get a late chance, aim and take the shot or let the game play on. For example, if the keeper shades left at 1-1 and you score to win 2-1, your club takes three points from that match.</p>
        <p>In goal or defense, read the carrier and the runner before committing. If your teammate follows the runner, stepping toward the carrier can shut down the shot. A stop keeps that goal off the scoreboard. Let it play takes the simulated result.</p>
        {showBook && <p>Check Opponent squad before kickoff and open any finished score in Fixtures for the goals and team sheets. For example, if the opposing striker is out until Saturday, they can be picked again for Saturday’s match. Scoring leaders is under Table.</p>}
        {showDepth && <p>Academy call-up means the coach picked a reserve for this match. If a young fullback covers an injury and stays on the bench, the match report lists them as unused. Your place shows who else the coach picked in your group after preparation.</p>}
        {showPromotion && <p>{championshipPromotionExample} After the season, open Table in its replay for the results.</p>}
        {championship && <p>For example, if you finish sixth, you host seventh in an eliminator. You can get forward to create chances or keep your shape to avoid opening space for the other team.</p>}
        {championship && <p>Fixtures use the published opponent order and venues with simulated dates. The match reports use simulated team selections and roles, with verified senior names from the September 8 register where available.</p>}
        {showClubEstimates && <p>Open Preseason club estimates on Matchday. For example, an attack estimate 12% above league average and 8% fewer goals allowed suggest a club that starts the season strong at both ends. These are game estimates for the start of the season.</p>}
      </div>
    </details>
  );
}

export function PlayedLeagueOffer({ league, roundCount, disabled = false, showBook = false, preparationRounds, showDepth = false,
  showPromotion = false, showClubEstimates = false, onStart, onStartPrepared }: {
  league: string;
  roundCount: number;
  disabled?: boolean;
  showBook?: boolean;
  preparationRounds?: number;
  showDepth?: boolean;
  showPromotion?: boolean;
  showClubEstimates?: boolean;
  onStart?: () => void;
  onStartPrepared?: () => void;
}) {
  const ordinary = onStart && <Button type="button" className={control} disabled={disabled} data-played-league-start="" onClick={onStart}>Play the league</Button>;
  return (
    <section data-played-league-offer="" data-no-prerender="" className="space-y-3 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-bold">Play the {league} season</h3>
        <p className="text-muted-foreground">Play one matchday at a time. Your results decide where the club finishes.</p>
      </div>
      <LeagueHelp roundCount={roundCount} championship={league === 'Championship'} preparationRounds={preparationRounds} showBook={showBook} showDepth={showDepth} showPromotion={showPromotion} showClubEstimates={showClubEstimates} />
      {onStartPrepared ? <div className="flex flex-wrap gap-2">
        {ordinary}
        <Button type="button" variant="outline" className={control} disabled={disabled} data-played-league-start-prepared="" onClick={onStartPrepared}>
          Play with preparation
        </Button>
      </div> : ordinary}
    </section>
  );
}

export function PlayedLeagueUnavailable() {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <section data-soccer-played-league="unavailable" data-no-prerender="" className="mx-auto max-w-3xl space-y-2 rounded-2xl border border-border bg-card p-4">
      <h2 tabIndex={-1} ref={heading} className="text-xl font-black outline-none">League season unavailable</h2>
      <p className="text-sm text-muted-foreground">This saved league season could not be opened. Use Career saves to switch slots or open a backup.</p>
    </section>
  );
}

type ClubEstimate = NonNullable<PlayedLeagueView['clubEstimates']>['own'];

const estimateBasis = {
  'prior-results': 'Prior Premier League results through 2025/26, with simulated preseason form.',
  promoted: 'Pooled promoted-team baseline, with simulated preseason form.',
  'league-baseline': 'Pooled top-flight entry baseline, with simulated preseason form. No verified prior Premier League season.',
} satisfies Record<ClubEstimate['basis'], string>;

function ClubEstimateCard({ estimate }: { estimate: ClubEstimate }) {
  const { club, attack, allowed, basis } = estimate;
  return (
    <section aria-label={club} className="min-w-0 space-y-2 rounded-lg bg-muted/40 p-2" data-played-league-club-estimate={basis}>
      <h3 className="break-words font-bold">{club}</h3>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-muted-foreground">Attack</dt>
          <dd className="font-semibold">{attack === 0 ? 'League average' : `${Math.abs(attack)}% ${attack > 0 ? 'above' : 'below'} league average`}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Defence</dt>
          <dd className="font-semibold">{allowed === 0 ? 'League average' : `${Math.abs(allowed)}% ${allowed > 0 ? 'more' : 'fewer'} goals allowed than average`}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">{estimateBasis[basis]}</p>
    </section>
  );
}

function Scoreboard({ fixture, label }: { fixture: Pick<Fixture, 'home' | 'away' | 'homeGoals' | 'awayGoals'>; label: string }) {
  const scored = fixture.homeGoals !== null && fixture.awayGoals !== null;
  return (
    <div className="rounded-xl bg-zinc-950 p-3 text-white" data-played-league-score="">
      <p className="mb-2 text-center text-xs font-semibold text-zinc-300">{label}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center">
        <span className="break-words text-sm font-semibold sm:text-base">{fixture.home}</span>
        <span className="rounded-md bg-white/10 px-2 py-1 text-lg font-black tabular-nums">{scored ? `${fixture.homeGoals}-${fixture.awayGoals}` : 'v'}</span>
        <span className="break-words text-sm font-semibold sm:text-base">{fixture.away}</span>
      </div>
    </div>
  );
}

function MomentScore({ club, moment }: { club: string; moment: Pick<Moment, 'round' | 'minute' | 'score' | 'home' | 'opponent'> }) {
  const [ours, theirs] = moment.score;
  const fixture = moment.home
    ? { home: club, away: moment.opponent, homeGoals: ours, awayGoals: theirs }
    : { home: moment.opponent, away: club, homeGoals: theirs, awayGoals: ours };
  return <Scoreboard fixture={fixture} label={`Matchday ${moment.round} · ${moment.minute}′`} />;
}

function GoalDecision({ club, moment, disabled, onResolve }: {
  club: string;
  moment: Moment;
  disabled: boolean;
  onResolve?: (id: string, choice: PlayedLeagueGoalChoice) => void;
}) {
  const [aim, setAim] = useState<Aim | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <div data-played-league-decision={moment.id} className="space-y-3">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-black outline-none">Your chance to score</h3>
      <MomentScore club={club} moment={moment} />
      <div aria-hidden="true" className="grid h-20 grid-cols-3 overflow-hidden rounded-t-xl border-x-4 border-t-4 border-white bg-emerald-950 shadow-inner">
        {aims.map(lane => (
          <div className={`flex items-end justify-center border-r border-white/20 p-2 last:border-r-0 ${aim === lane ? 'bg-emerald-400/25' : ''}`} key={lane}>
            {moment.keeperLean === lane && <span className="h-6 w-6 rounded-full bg-amber-300 shadow-sm ring-2 ring-amber-200/60" />}
          </div>
        ))}
      </div>
      <p className="text-sm">The keeper is shading {moment.keeperLean}. They can still move.</p>
      <div role="group" aria-label="Choose where to aim" className="grid grid-cols-3 gap-2">
        {aims.map(lane => <Button type="button" key={lane} className="min-h-11 px-1 capitalize" variant={lane === aim ? 'default' : 'outline'}
          aria-label={`Aim ${lane}`} aria-pressed={lane === aim} data-played-league-aim={lane}
          disabled={disabled || !onResolve} onClick={() => setAim(lane)}>{lane}</Button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className={control} data-played-league-take="" disabled={disabled || !aim || !onResolve}
          onClick={() => { if (aim) onResolve?.(moment.id, aim); }}>Take the shot</Button>
        <Button type="button" className={control} variant="outline" data-played-league-simulate="" disabled={disabled || !onResolve}
          onClick={() => onResolve?.(moment.id, 'fast')}>Let it play</Button>
      </div>
    </div>
  );
}

type PreparationReceiptData = NonNullable<PlayedLeagueView['preparation']>['last'];

function PersonalReport({ played, preparation, preparationRounds, showGoals }: {
  played: Fixture; preparation?: PreparationReceiptData; preparationRounds?: number; showGoals: boolean;
}) {
  return <div className="space-y-2" data-played-league-personal-report="">
    {preparation
      ? <PreparationReceipt receipt={preparation} roundLimit={preparationRounds} />
      : <p>{played.appearance ? `${played.appearance.offAt - played.appearance.onAt} minutes played` : 'You did not make an appearance.'}</p>}
    {played.defense && <DefenseReport receipt={played.defense} />}
    {showGoals && (played.goals && played.goals.length > 0 ? <ol className="space-y-1" aria-label="Goals">
      {played.goals.map((goal, index) => <li key={index}>
        <span className="mr-2 tabular-nums text-muted-foreground">{goal.minute}′</span>
        {goal.credit === 'player' ? 'You score' : goal.credit === 'assist' ? `Goal for ${played[goal.side]}. Your assist.` : `Goal for ${played[goal.side]}`}
      </li>)}
    </ol> : <p>No goals.</p>)}
  </div>;
}

function Fixtures({ view, choice, chooseRound, selected, selectFixture }: {
  view: PlayedLeagueView; choice: number | null; chooseRound: (round: number) => void;
  selected: string | null; selectFixture: (id: string | null) => void;
}) {
  const reportId = useId();
  const book = view.book;
  const round = view.rounds.find(row => row.round === (choice ?? Math.max(view.roundsPlayed, 1)));
  if (!round) return null;
  const completed = playedLeagueCompletedMatches(view, round.matches);
  const played = round.matches.find(match => match.home === view.club || match.away === view.club);
  const preparation = view.preparation?.receipts.find(receipt => receipt.round === round.round);
  const preparationRounds = view.preparation?.roundLimit;
  return (
    <div className="space-y-3">
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        Matchday
        <select value={round.round} onChange={event => { chooseRound(Number(event.target.value)); selectFixture(null); }}
          className="min-h-11 rounded-md border border-input bg-background px-3 text-sm text-foreground" data-played-league-round="">
          {view.rounds.map(row => <option key={row.round} value={row.round}>{row.round}{row.round <= view.roundsPlayed ? '' : ' (scheduled)'}</option>)}
        </select>
      </label>
      {book && round.round <= view.roundsPlayed && <p className="text-xs text-muted-foreground">Select a score to open its match report.</p>}
      <ul className="divide-y divide-border rounded-lg border border-border" aria-label={`Matchday ${round.round} fixtures`}>
        {round.matches.map(match => {
          const result = completed.get(match.id);
          const open = selected === match.id;
          const own = match.id === played?.id;
          const score = result ? `${result.homeScore}-${result.awayScore}` : 'v';
          const cells = <>
            <span className="break-words">{match.home}</span>
            <span className="font-bold tabular-nums">{score}</span>
            <span className="break-words">{match.away}</span>
          </>;
          const layout = `grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 py-2.5 text-center text-sm ${own ? 'bg-primary/10 font-bold' : ''}`;
          return <li key={match.id} data-played-league-fixture={match.id}>
            {result && book ? <>
              <button type="button" className={`${layout} min-h-11 hover:bg-muted/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring`}
                aria-label={`${match.home} ${score} ${match.away} match report`} aria-expanded={open} aria-controls={open ? reportId : undefined}
                data-played-book-open={match.id} onClick={() => selectFixture(open ? null : match.id)}>{cells}</button>
              {open && <div id={reportId} className="space-y-2 px-3 py-3" data-played-book-fixture-report={match.id}>
                <LeagueBookFixture book={book} id={match.id} fallback={own && match.appearance !== undefined
                  ? <PersonalReport played={match} preparation={preparation} preparationRounds={preparationRounds} showGoals /> : undefined}>
                  {own && match.appearance !== undefined && <PersonalReport played={match} preparation={preparation} preparationRounds={preparationRounds} showGoals={false} />}
                </LeagueBookFixture>
              </div>}
            </> : <div className={layout}>{cells}</div>}
          </li>;
        })}
      </ul>
      {!book && played?.appearance !== undefined && <details className="rounded-lg border border-border px-3 text-sm" data-played-league-report="">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Your match report</summary>
        <div className="pb-3"><PersonalReport played={played} preparation={preparation} preparationRounds={preparationRounds} showGoals /></div>
      </details>}
    </div>
  );
}

function Table({ view, promotionPanel }: { view: PlayedLeagueView; promotionPanel?: ReactNode }) {
  const hasResults = view.roundsPlayed > 0;
  const caption = hasResults ? `${view.league} standings after ${view.roundsPlayed} matchdays` : `${view.league} clubs before matchday 1`;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{caption}</p>
      <div tabIndex={0} role="region" aria-label={caption} className="max-h-[55dvh] overflow-auto rounded-lg border border-border focus-visible:ring-2 focus-visible:ring-ring">
        <table className="w-full text-xs tabular-nums sm:text-sm" data-played-league-table="">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-secondary text-secondary-foreground">
            <tr className="[&>th]:px-1 [&>th]:py-2">
              <th scope="col"><span className="sr-only">Place</span><span aria-hidden="true">#</span></th>
              <th scope="col" className="text-left">Club</th>
              <th scope="col"><abbr title="Played">P</abbr></th>
              <th scope="col"><abbr title="Wins, draws, losses">W-D-L</abbr></th>
              <th scope="col" className="hidden sm:table-cell"><abbr title="Goals for and against">GF-GA</abbr></th>
              <th scope="col"><abbr title="Goal difference">GD</abbr></th>
              <th scope="col"><abbr title="Points">Pts</abbr></th>
            </tr>
          </thead>
          <tbody>
            {view.table.map(row => (
              <tr key={row.club} data-played-league-table-club={row.club} data-played-league-place={hasResults ? row.place : undefined}
                className={`border-t border-border [&>*]:px-1 [&>*]:py-1.5 ${row.club === view.club ? 'bg-primary/10 font-bold' : ''}`}>
                <td className="text-center">{hasResults ? row.place : '·'}</td>
                <th scope="row" className="break-words text-left leading-tight">{row.club}</th>
                <td className="text-center">{row.played}</td>
                <td className="whitespace-nowrap text-center">{row.wins}-{row.draws}-{row.losses}</td>
                <td className="hidden whitespace-nowrap text-center sm:table-cell">{row.goalsFor}-{row.goalsAgainst}</td>
                <td className="text-center">{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                <td className="text-center font-bold">{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.book && <BookDisclosure label="Scoring leaders" marker="leaders">
        <LeagueBookLeaders read={view.book.leaders} />
      </BookDisclosure>}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {view.qualifiedPlaces > 0 && <li>Top {view.qualifiedPlaces} league places qualify for the Champions League.</li>}
        {view.promotionPlaces > 0 && <li>Top {view.promotionPlaces} go up automatically.</li>}
        {view.league === 'Championship' && view.year === 2026 && <li>Third through eighth enter the promotion play-offs.</li>}
        {view.relegationPlaces > 0 && <li>Bottom {view.relegationPlaces} go down.</li>}
      </ul>
      {view.tiebreakResults.length > 0 && <div className="space-y-1 rounded-lg border border-border p-3 text-sm">
        <h3 className="font-bold">Neutral playoff results</h3>
        <ul className="space-y-1" aria-label="Neutral playoff results">
          {view.tiebreakResults.map(match => <li key={match.clubs.join(':')}>
            {match.clubs[0]} {match.score.join('-')} {match.clubs[1]}{match.penalties && `. ${match.winner} wins on penalties, ${match.penalties.join('-')}.`}
          </li>)}
        </ul>
      </div>}
      {promotionPanel}
    </div>
  );
}

function playoffStage(match: { stage: 'eliminator' | 'semi' | 'final'; leg?: 1 | 2 }) {
  return match.stage === 'eliminator' ? 'Eliminator' : match.stage === 'final' ? 'Final at Wembley'
    : match.leg === 1 ? 'Semi-final, first leg' : 'Semi-final, second leg';
}

function ChampionshipPlayoff({ playoff, book, club, heading, disabled, onPlay }: {
  playoff: PlayedChampionshipView;
  book?: PlayedLeagueBookView;
  club: string;
  heading?: Ref<HTMLHeadingElement>;
  disabled: boolean;
  onPlay?: (id: string, choice: PlayedChampionshipChoice) => void;
}) {
  const next = playoff.nextOwn;
  const opponent = next && (next.home === club ? next.away : next.home);
  return (
    <section className="space-y-3 rounded-lg border border-border p-3 text-sm" data-played-championship-playoff>
      <h3 ref={heading} tabIndex={-1} className="font-bold outline-none">Championship promotion play-offs</h3>
      {next && onPlay && <div className="space-y-2">
        <Scoreboard fixture={{ ...next, homeGoals: null, awayGoals: null }} label={playoffStage(next)} />
        <p>{next.minutes > 0
          ? 'Get forward to create more chances, at the risk of leaving space behind you. Keep your shape to play normally.'
          : 'You are out of the squad. Play continues without you.'}</p>
        {book && opponent && <BookDisclosure key={next.id} label="Opponent squad" marker="playoff-opponent">
          <LeagueBookFixture book={book} id={next.id} opponent={opponent} />
        </BookDisclosure>}
        <div className="grid gap-2 sm:grid-cols-2">
          {next.minutes > 0 && <Button type="button" className={control} disabled={disabled}
            data-played-championship-choice="positive" onClick={() => onPlay(next.id, 'positive')}>Play on the front foot</Button>}
          <Button type="button" className={control} variant={next.minutes > 0 ? 'outline' : 'default'} disabled={disabled}
            data-played-championship-choice="balanced" onClick={() => onPlay(next.id, 'balanced')}>{next.minutes > 0 ? 'Keep your shape' : 'Play match'}</Button>
        </div>
      </div>}
      {playoff.winner && <p aria-live="polite" className="font-semibold">{playoff.winner} win promotion.</p>}
      {playoff.playerParticipation && <dl data-played-championship-participation
        className="grid grid-cols-2 gap-2 rounded-lg border border-border p-2 text-xs">
        <div><dt>Play-off {SIMULATION_STARTS.label.toLowerCase()}</dt><dd className="font-bold">{playoff.playerParticipation.starts ?? 'Not recorded'}</dd></div>
        <div><dt>Play-off {SIMULATION_MINUTES_PLAYED.label.toLowerCase()}</dt><dd className="font-bold">{playoff.playerParticipation.minutes}</dd></div>
      </dl>}
      {playoff.fixtures.length > 0 && <ol aria-label="Promotion play-off results" className="divide-y divide-border rounded-lg border border-border">
        {playoff.fixtures.map(match => {
          const goals = match.regulation.map((score, side) => score + (match.extraTime?.[side] ?? 0));
          return <li key={match.id} className="space-y-1 p-2" data-played-championship-fixture>
            <p className="text-xs text-muted-foreground">{playoffStage(match)}</p>
            <p className="break-words font-semibold">{match.home} {goals.join('-')} {match.away}</p>
            {match.extraTime && <p className="text-xs">After extra time · 90 minutes {match.regulation.join('-')}</p>}
            {match.penalties && <p className="text-xs">Penalties {match.penalties.join('-')}</p>}
            {match.player && <p className="text-xs text-muted-foreground">
              {match.player.minutes} minutes · {match.player.goals} goals · {match.player.assists} assists{match.player.cleanSheet && ' · Clean sheet'}
            </p>}
            {book && <BookDisclosure label="Match report" marker="playoff-report">
              <LeagueBookFixture book={book} id={match.id} />
            </BookDisclosure>}
          </li>;
        })}
      </ol>}
      {book?.playoffLeaders && playoff.fixtures.length > 0 && <BookDisclosure label="Play-off scoring leaders" marker="playoff-leaders">
        <LeagueBookLeaders read={book.playoffLeaders} playoff />
      </BookDisclosure>}
    </section>
  );
}

export function PlayedLeagueSeason({ view, worldId, disabled, readOnly = false, onAdvance, onNextDecision, onResolve, onDefend, onPrepare, onPreparationDecision, onTiebreak, onChampionshipPlayoff, onFinish, onBack, promotionPanel }: {
  view: CareerPlayedLeagueView;
  worldId?: string;
  disabled: boolean;
  readOnly?: boolean;
  promotionPanel?: ReactNode;
  onAdvance?: () => void;
  onNextDecision?: () => void;
  onResolve?: (id: string, choice: PlayedLeagueGoalChoice) => void;
  onDefend?: (id: string, choice: PlayedLeagueDefenseChoice) => void;
  onPrepare?: (choice: PlayerPreparationChoice) => void;
  onPreparationDecision?: (id: string, choice: PlayedLeaguePreparationChoice) => void;
  onTiebreak?: (id: string) => void;
  onChampionshipPlayoff?: (id: string, choice: PlayedChampionshipChoice) => void;
  onFinish?: () => void;
  onBack?: () => void;
}) {
  const [screen, setScreen] = useState<Screen>(readOnly ? 'Table' : 'Matchday');
  const [fixtureRound, setFixtureRound] = useState<number | null>(null);
  const [selectedFixture, setSelectedFixture] = useState<string | null>(null);
  const panelId = useId();
  const nextDecisionDescription = useId();
  const panel = useRevealScroll<HTMLElement>(`${screen}:${view.state}:${view.roundsPlayed}`);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const stopHeading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<PlayedLeagueView['state'] | null>(null);
  const latest = view.rounds.find(round => round.round === view.roundsPlayed)?.matches.find(match => match.home === view.club || match.away === view.club);
  const myStanding = view.table.find(row => row.club === view.club);
  const goal = view.pending;
  const defense = view.defensePending;
  const tiebreak = view.tiebreak;
  const playoff = view.championshipPlayoff;
  const playoffFixtureId = playoff?.nextOwn?.id;
  const book = view.book;
  const estimates = view.clubEstimates;
  const opponent = view.nextOwn && (view.nextOwn.home === view.club ? view.nextOwn.away : view.nextOwn.home);
  const opponentProfile = opponent && soccerPlayedLeagueTeamProfile(view, opponent, worldId);
  const receipt = view.receipt;
  const preparation = view.preparation;
  const activePreparation = !readOnly && preparation?.phase !== 'complete' ? preparation : undefined;
  const canSkipPreparation = !activePreparation || activePreparation.canSkip;
  const canPlayToDecision = !readOnly && canSkipPreparation && view.state === 'playing' && Boolean(onNextDecision);
  const playControls = !readOnly && (canSkipPreparation || activePreparation?.phase === 'ready') && (
    <div data-played-book-actions={book ? '' : undefined} className={`grid w-full gap-2 sm:w-auto ${canPlayToDecision ? 'grid-cols-2' : 'grid-cols-1'} ${book ? 'sticky bottom-[max(env(safe-area-inset-bottom),var(--dukb-consent-height,0px))] z-10 rounded-lg bg-card py-1 sm:static sm:py-0' : ''}`}>
      <Button type="button" className={`${control} min-w-0`} disabled={disabled || !onAdvance} data-played-league-advance="" onClick={onAdvance}>Play matchday</Button>
      {canPlayToDecision && <Button type="button" className={`${control} min-w-0`} variant="outline" disabled={disabled}
        data-played-league-next-decision="" aria-describedby={nextDecisionDescription} onClick={onNextDecision}>Play to next decision</Button>}
    </div>
  );
  useLayoutEffect(() => {
    if (previous.current === null && view.state !== 'goal' && view.state !== 'defense') heading.current?.focus({ preventScroll: true });
    if (previous.current === 'playing' && (view.state === 'tiebreak' || view.state === 'finished')) {
      stopHeading.current?.focus({ preventScroll: true });
    } else if ((previous.current === 'goal' || previous.current === 'defense' || previous.current === 'tiebreak') && previous.current !== view.state) {
      result.current?.focus({ preventScroll: true });
    }
    previous.current = view.state;
  }, [view.state]);
  useLayoutEffect(() => {
    if (screen === 'Matchday' && playoffFixtureId) stopHeading.current?.focus({ preventScroll: true });
  }, [playoffFixtureId, screen]);
  return (
    <section data-soccer-played-league={readOnly ? 'archive' : view.state} data-no-prerender=""
      className="mx-auto max-w-3xl space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{view.league} · {view.year}/{String(view.year + 1).slice(-2)}</p>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-black outline-none">{view.club}</h2>
          <p aria-live="polite" className="text-sm text-muted-foreground">{view.roundsPlayed} of {view.totalRounds} matchdays played</p>
        </div>
        {onBack && <Button type="button" variant="outline" className={control} onClick={onBack}>Back to career</Button>}
      </header>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="League season views">
        {screens.map(option => <Button key={option} type="button" className="min-h-11 px-1" variant={screen === option ? 'default' : 'outline'}
          aria-controls={panelId} aria-pressed={screen === option} onClick={() => {
            if (!book && screen === 'Fixtures' && option !== screen) setFixtureRound(null);
            setScreen(option);
          }}>{option}</Button>)}
      </div>
      <section ref={panel} id={panelId} className="space-y-3" aria-label={screen}>
        {screen === 'Fixtures' && <>
          <Fixtures view={view} choice={fixtureRound} chooseRound={setFixtureRound} selected={selectedFixture} selectFixture={setSelectedFixture} />
          {readOnly && playoff && <ChampionshipPlayoff playoff={playoff} book={book} club={view.club} disabled />}
        </>}
        {screen === 'Table' && <Table view={view} promotionPanel={promotionPanel} />}
        {screen === 'Matchday' && (
          <>
            {defense && !readOnly ? (
              <DefendTheBreak key={defense.id} moment={defense} disabled={disabled} onResolve={onDefend}>
                <MomentScore club={view.club} moment={defense} />
              </DefendTheBreak>
            ) : goal && !readOnly ? (
              <GoalDecision key={goal.id} club={view.club} moment={goal} disabled={disabled} onResolve={onResolve} />
            ) : (
              <>
                {latest && <div ref={result} tabIndex={-1} role="group" aria-label={`${latest.home} ${latest.homeGoals}-${latest.awayGoals} ${latest.away} at full time`} className="outline-none" data-played-league-result="">
                  <Scoreboard fixture={latest} label={`Full time · Matchday ${latest.round}`} />
                </div>}
                {latest?.defense && <div aria-live="polite"><DefenseReport receipt={latest.defense} /></div>}
                {preparation?.last?.round === view.roundsPlayed && <PreparationReceipt receipt={preparation.last} roundLimit={preparation.roundLimit} />}
                {receipt && <p aria-live="polite" className="text-sm" data-played-league-receipt="">
                  {receipt.outcome === 'goal' ? `You scored on matchday ${receipt.round}.` : receipt.outcome === 'saved' ? `The keeper saved your shot on matchday ${receipt.round}.` : `You let the chance play out on matchday ${receipt.round}.`}
                </p>}
                {book && latest && <BookDisclosure key={latest.id} label="Last match report" marker="latest">
                  <LeagueBookFixture book={book} id={latest.id} />
                </BookDisclosure>}
                {tiebreak && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                  <h3 ref={stopHeading} tabIndex={-1} className="font-bold outline-none">Neutral playoff</h3>
                  <p>{tiebreak.clubs.join(', ')} need a playoff to decide places {tiebreak.firstPlace} to {tiebreak.lastPlace}.</p>
                  {!readOnly && <Button type="button" className={control} disabled={disabled || !onTiebreak}
                    data-played-league-tiebreak="" onClick={() => onTiebreak?.(tiebreak.id)}>Simulate the playoff</Button>}
                </div>}
                {view.nextOwn && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold">Matchday {view.nextOwn.round}</h3>
                      <p className="break-words text-muted-foreground">{view.nextOwn.home === view.club ? `${view.nextOwn.away} (home)` : `${view.nextOwn.home} (away)`}</p>
                      {view.nextOwn.date && <p className="text-xs text-muted-foreground"><LeagueBookDate date={view.nextOwn.date} /> · {view.league === 'Championship' ? 'Simulated date' : 'In-game date'}</p>}
                      {opponentProfile && <p className="text-xs text-muted-foreground" data-simulation-opponent-record>
                        League record · {formatSimulationTeamRecord(opponentProfile.record)}
                      </p>}
                    </div>
                    {!book && !activePreparation && playControls}
                  </div>
                  {book && opponent && <BookDisclosure key={view.nextOwn.id} label="Opponent squad" marker="opponent">
                    <LeagueBookFixture book={book} id={view.nextOwn.id} opponent={opponent} />
                  </BookDisclosure>}
                  {activePreparation && <>
                    <PreparationChapter preparation={activePreparation} disabled={disabled} onPrepare={onPrepare} onDecision={onPreparationDecision} />
                    {activePreparation.phase === 'ready' && book?.depth && book.avatarPosition && <BookDisclosure key={`${view.nextOwn.id}-role`} label="Your place" marker="role">
                      <LeagueBookRole book={book} id={view.nextOwn.id} club={view.club} position={book.avatarPosition} />
                    </BookDisclosure>}
                    {!book && playControls}
                  </>}
                  {book && playControls}
                  {canPlayToDecision && <p id={nextDecisionDescription} className="text-xs text-muted-foreground">
                    {activePreparation?.canSkip && 'Skips extra preparation on upcoming matchdays. '}
                    Simulates and saves each matchday. Stops for a late chance, a break to defend, a playoff that affects the final table, or the end of the season.
                  </p>}
                </div>}
                {playoff && !readOnly && <ChampionshipPlayoff playoff={playoff} book={book} club={view.club} heading={playoffFixtureId ? stopHeading : undefined}
                  disabled={disabled} onPlay={onChampionshipPlayoff} />}
                {view.state === 'finished' && !readOnly && !playoffFixtureId && <div className="space-y-2">
                  <h3 ref={stopHeading} tabIndex={-1} className="text-sm font-bold outline-none">League season complete</h3>
                  <Button type="button" className={control} disabled={disabled || !onFinish} data-played-league-finish="" onClick={onFinish}>Finish season</Button>
                </div>}
                {estimates && !tiebreak && <BookDisclosure label="Preseason club estimates" marker="club-estimates">
                  <div className={`grid gap-2 ${estimates.opponent ? 'sm:grid-cols-2' : ''}`}>
                    <ClubEstimateCard estimate={estimates.own} />
                    {estimates.opponent && <ClubEstimateCard estimate={estimates.opponent} />}
                  </div>
                </BookDisclosure>}
              </>
            )}
            <dl className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center text-xs sm:grid-cols-4 sm:text-sm lg:grid-cols-8">
              <div><dt>League place</dt><dd className="font-bold">{view.ownPlace ?? '·'}</dd></div>
              <div><dt>Points</dt><dd className="font-bold">{myStanding?.points ?? '·'}</dd></div>
              <div><dt>Appearances</dt><dd className="font-bold">{view.stats.apps}</dd></div>
              <div><dt>{SIMULATION_STARTS.label}</dt><dd className="font-bold">{view.stats.starts}</dd></div>
              <div><dt>{SIMULATION_MINUTES_PLAYED.label}</dt><dd className="font-bold">{view.minutesPlayed}</dd></div>
              <div><dt>Goals</dt><dd className="font-bold">{view.stats.goals}</dd></div>
              <div><dt>Assists</dt><dd className="font-bold">{view.stats.assists}</dd></div>
              <div><dt>Clean sheets</dt><dd className="font-bold">{view.stats.cleanSheets}</dd></div>
            </dl>
          </>
        )}
      </section>
      <LeagueHelp roundCount={view.totalRounds} championship={view.league === 'Championship'} preparationRounds={preparation?.roundLimit} showBook={!!book} showDepth={!!book?.depth} showPromotion={view.league === 'Championship' || !!promotionPanel} showClubEstimates={!!estimates} />
    </section>
  );
}
