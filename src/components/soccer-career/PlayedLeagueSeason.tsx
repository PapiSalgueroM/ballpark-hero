import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { scoreLayout } from './leagueScoreLayout';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import type { PlayedLeagueDefenseChoice, PlayedLeagueGoalChoice, PlayedLeaguePreparationChoice, PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import type { PlayerPreparationChoice } from '@/lib/soccerCareerMatchPreparation';
import { championshipPromotionExample } from '@/lib/soccerCareerChampionshipPromotionHelp';
import { DefendTheBreak, DefenseReport } from './DefendTheBreak';
import { BookDisclosure, LeagueBookDate, LeagueBookFixture, LeagueBookLeaders, LeagueBookRole } from './PlayedLeagueBook';
import { PreparationChapter, PreparationReceipt } from './PlayedLeaguePreparation';
import { FinalMatchMark, LiveLeagueMatch } from './LiveLeagueMatch';
import type { LiveMatchAction } from '@/lib/soccerCareerLiveMatch';

const aims = ['left', 'centre', 'right'] as const;
type Aim = typeof aims[number];
type Screen = 'Matchday' | 'Fixtures' | 'Table';
type Fixture = PlayedLeagueView['rounds'][number]['matches'][number];
type Moment = NonNullable<PlayedLeagueView['pending']>;
const screens: Screen[] = ['Matchday', 'Fixtures', 'Table'];
const control = 'h-auto min-h-11 whitespace-normal px-3 py-2';

function LeagueHelp({ roundCount, showPreparation = false, showBook = false, showDepth = false, showPromotion = false, showClubEstimates = false }: {
  roundCount: number; showPreparation?: boolean; showBook?: boolean; showDepth?: boolean; showPromotion?: boolean; showClubEstimates?: boolean;
}) {
  return (
    <details className="rounded-lg border border-border px-3 text-sm" data-played-league-help="">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">? How to play</summary>
      <div className="space-y-2 pb-3 text-muted-foreground">
        <p>Play {roundCount} simulated matchdays. Each matchday saves every club’s result. Fixtures and Table show what has happened so far. A win earns three points and a draw earns one.</p>
        {showPreparation && <p data-played-league-preparation-help>In the first three matchdays, train your role while fresh or recover after heavy minutes. The coach picks the squad, and you get a decision if you take the pitch. For example, as a fullback with a teammate covering the ball, track the overlapping runner. The report records your minutes and what the coach takes into the next selection.</p>}
        <p>When you get a late chance, aim and take the shot or let the game play on. For example, if the keeper shades left at 1-1 and you score to win 2-1, your club takes three points from that match.</p>
        <p>In goal or defense, read the carrier and the runner before committing. If your teammate follows the runner, stepping toward the carrier can shut down the shot. A stop keeps that goal off the scoreboard. Let it play takes the simulated result.</p>
        {showBook && <p>Check Opponent squad before kickoff and open any finished score in Fixtures for the goals and team sheets. For example, if the opposing striker is out until Saturday, they can be picked again for Saturday’s match. Scoring leaders is under Table.</p>}
        {showDepth && <p>Academy call-up means the coach picked a reserve for this match. If a young fullback covers an injury and stays on the bench, the match report lists them as unused. Your place shows who else the coach picked in your group after preparation.</p>}
        {showPromotion && <p>{championshipPromotionExample} After the season, open Table in its replay for the results.</p>}
        {showClubEstimates && <p>Open Preseason club estimates on Matchday. For example, an attack estimate 12% above league average and 8% fewer goals allowed suggest a club that starts the season strong at both ends. These are game estimates for the start of the season.</p>}
      </div>
    </details>
  );
}

export function PlayedLeagueOffer({ league, roundCount, disabled = false, showBook = false, showPreparation = false, showDepth = false, showPromotion = false, showClubEstimates = false, onStart }: {
  league: string;
  roundCount: number;
  disabled?: boolean;
  showBook?: boolean;
  showPreparation?: boolean;
  showDepth?: boolean;
  showPromotion?: boolean;
  showClubEstimates?: boolean;
  onStart: () => void;
}) {
  return (
    <section data-played-league-offer="" data-no-prerender="" className="space-y-3 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-bold">Play the {league} season</h3>
        <p className="text-muted-foreground">Play one matchday at a time. Your results decide where the club finishes.</p>
        {league === 'Championship' && <p>46 matchdays · Two automatic promotion places and a playoff for third through eighth.</p>}
      </div>
      <LeagueHelp roundCount={roundCount} showPreparation={showPreparation} showBook={showBook} showDepth={showDepth} showPromotion={showPromotion} showClubEstimates={showClubEstimates} />
      <Button type="button" className={control} disabled={disabled} data-played-league-start="" onClick={onStart}>Play the league</Button>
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
  const layout = scoreLayout(fixture.home, fixture.away);
  return (
    <div className="rounded-xl bg-zinc-950 p-3 text-white" data-played-league-score="">
      <p className="mb-2 text-center text-xs font-semibold text-zinc-300">{label}</p>
      <div className={'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center ' + layout.grid}>
        <span className="break-words text-sm font-semibold sm:text-base">{fixture.home}</span>
        <span className={'rounded-md bg-white/10 px-2 py-1 text-lg font-black tabular-nums ' + layout.goals}>
          {!scored ? 'v' : layout.grid ? <><span>{fixture.homeGoals}</span><span className={layout.separator}>-</span><span>{fixture.awayGoals}</span></>
            : `${fixture.homeGoals}-${fixture.awayGoals}`}
        </span>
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

function PersonalReport({ played, view, preparation, showGoals }: { played: Fixture; view: PlayedLeagueView; preparation?: PreparationReceiptData; showGoals: boolean }) {
  return <div className="space-y-2" data-played-league-personal-report="">
    <FinalMatchMark fixture={played} club={view.club} position={view.position} />
    {preparation
      ? <PreparationReceipt receipt={preparation} />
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
  const played = round.matches.find(match => match.home === view.club || match.away === view.club);
  const preparation = view.preparation?.receipts.find(receipt => receipt.round === round.round);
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
          const complete = match.homeGoals !== null && match.awayGoals !== null;
          const open = selected === match.id;
          const own = match.id === played?.id;
          const score = complete ? `${match.homeGoals}-${match.awayGoals}` : 'v';
          const compact = scoreLayout(match.home, match.away);
          const cells = <>
            <span className="break-words">{match.home}</span>
            <span className={'font-bold tabular-nums ' + compact.goals}>
              {complete && compact.grid ? <><span>{match.homeGoals}</span><span className={compact.separator}>-</span><span>{match.awayGoals}</span></> : score}
            </span>
            <span className="break-words">{match.away}</span>
          </>;
          const layout = `grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 py-2.5 text-center text-sm ${own ? 'bg-primary/10 font-bold' : ''} ${compact.grid}`;
          return <li key={match.id} data-played-league-fixture={match.id}>
            {complete && book ? <>
              <button type="button" className={`${layout} min-h-11 hover:bg-muted/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring`}
                aria-label={`${match.home} ${score} ${match.away} match report`} aria-expanded={open} aria-controls={open ? reportId : undefined}
                data-played-book-open={match.id} onClick={() => selectFixture(open ? null : match.id)}>{cells}</button>
              {open && <div id={reportId} className="space-y-2 px-3 py-3" data-played-book-fixture-report={match.id}>
                <LeagueBookFixture book={book} id={match.id} fallback={own && match.appearance !== undefined
                  ? <PersonalReport view={view} played={match} preparation={preparation} showGoals /> : undefined}>
                  {own && match.appearance !== undefined && <PersonalReport view={view} played={match} preparation={preparation} showGoals={false} />}
                </LeagueBookFixture>
              </div>}
            </> : <div className={layout}>{cells}</div>}
          </li>;
        })}
      </ul>
      {!book && played?.appearance !== undefined && <details className="rounded-lg border border-border px-3 text-sm" data-played-league-report="">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Your match report</summary>
        <div className="pb-3"><PersonalReport view={view} played={played} preparation={preparation} showGoals /></div>
      </details>}
    </div>
  );
}

function PromotionRace({ view }: { view: PlayedLeagueView }) {
  if (view.league !== 'Championship' || view.state !== 'playing' || !view.roundsPlayed) return null;
  const own = view.table.find(row => row.club === view.club);
  if (!own) return null;
  const remaining = view.totalRounds - view.roundsPlayed;
  const race = (places: number) => {
    // Rows can share a place on equal points, goal difference and goals.
    // Compare with the club across the line, never with the player's own row.
    const inside = view.table.indexOf(own) < places;
    const rival = view.table[inside ? places : places - 1];
    const gap = Math.abs(own.points - rival.points);
    if (gap > remaining * 3) return inside ? 'Place secured' : 'Out of reach';
    if (!gap) return 'Level on points with ' + rival.club;
    return gap + (gap === 1 ? ' point ' : ' points ') + (inside ? 'clear of ' : 'behind ') + rival.club;
  };
  return <section className="space-y-2 rounded-xl border border-border bg-muted/20 p-3 text-xs" aria-label="Promotion race">
    <h3 className="flex flex-wrap justify-between gap-2 font-bold"><span>Promotion race</span>
      <span className="text-muted-foreground">{remaining} {remaining === 1 ? 'match' : 'matches'} left</span></h3>
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt className="font-semibold text-primary">Automatic · Top 2</dt><dd>{race(2)}</dd></div>
      <div><dt className="font-semibold text-primary">At least playoffs · Top 8</dt><dd>{race(8)}</dd></div>
    </dl>
  </section>;
}

function Table({ view, promotionPanel }: { view: PlayedLeagueView; promotionPanel?: ReactNode }) {
  const hasResults = view.roundsPlayed > 0;
  const caption = hasResults ? `${view.league} standings after ${view.roundsPlayed} matchdays` : `${view.league} clubs before matchday 1`;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{caption}</p>
      <PromotionRace view={view} />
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
        <LeagueBookLeaders book={view.book} />
      </BookDisclosure>}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {view.qualifiedPlaces > 0 && <li>Top {view.qualifiedPlaces} league places qualify for the Champions League.</li>}
        {view.promotionPlaces > 0 && <li>Top {view.promotionPlaces} go up automatically.</li>}
        {view.league === 'Championship' && <li>3rd–8th enter the promotion playoffs. This career models two English divisions. No clubs drop below the Championship.</li>}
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

interface SeasonProps {
  view: PlayedLeagueView;
  onLive?: (action: LiveMatchAction) => void;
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
  onFinish?: () => void;
  onBack?: () => void;
}

export function PlayedLeagueSeason(props: SeasonProps) {
  const { view, disabled, onLive, readOnly } = props;
  if (view.live && onLive && !readOnly) {
    return <LiveLeagueMatch key={view.live.fixture} match={view.live} club={view.club} onAction={onLive} disabled={disabled}
      keyMoment={stop => stop.kind === 'shot'
        ? <GoalDecision club={view.club} moment={stop} disabled={disabled}
          onResolve={(id, choice) => onLive({ kind: 'match-call', id, choice })} />
        : <DefendTheBreak moment={stop} disabled={disabled} onResolve={(id, choice) => onLive({ kind: 'match-call', id, choice })}>
          <MomentScore club={view.club} moment={stop} />
        </DefendTheBreak>} />;
  }
  return <SeasonBoard {...props} />;
}

function SeasonBoard({ view, disabled, readOnly = false, onAdvance, onLive, onNextDecision, onResolve, onDefend, onPrepare, onPreparationDecision, onTiebreak, onFinish, onBack, promotionPanel }: SeasonProps) {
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
  const book = view.book;
  const estimates = view.clubEstimates;
  const opponent = view.nextOwn && (view.nextOwn.home === view.club ? view.nextOwn.away : view.nextOwn.home);
  const receipt = view.receipt;
  const preparation = view.preparation;
  const activePreparation = !readOnly && preparation?.phase !== 'complete' ? preparation : undefined;
  const canPlayToDecision = !readOnly && !activePreparation && view.state === 'playing' && Boolean(onNextDecision);
  const playControls = !readOnly && (!activePreparation || activePreparation.phase === 'ready') && (
    <div data-played-book-actions={book ? '' : undefined} className={`grid w-full gap-2 sm:w-auto ${canPlayToDecision ? 'grid-cols-2' : 'grid-cols-1'} ${book ? 'sticky bottom-[max(env(safe-area-inset-bottom),var(--dukb-consent-height,0px))] z-10 rounded-lg bg-card py-1 sm:static sm:py-0' : ''}`}>
      <Button type="button" className={`${control} min-w-0`} disabled={disabled || !onAdvance} data-played-league-advance="" onClick={onAdvance}>Play matchday</Button>
      {canPlayToDecision && <Button type="button" className={`${control} min-w-0`} variant="outline" disabled={disabled}
        data-played-league-next-decision="" aria-describedby={nextDecisionDescription} onClick={onNextDecision}>Play to next decision</Button>}
      {onLive && view.nextOwn && <Button type="button" className={`${control} col-span-full border-primary/50 text-primary`}
        variant="outline" disabled={disabled} data-live-kickoff onClick={() => onLive({ kind: 'kickoff', fixture: view.nextOwn!.id })}>
        Play 90 minutes
      </Button>}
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
        {screen === 'Fixtures' && <Fixtures view={view} choice={fixtureRound} chooseRound={setFixtureRound} selected={selectedFixture} selectFixture={setSelectedFixture} />}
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
                  <FinalMatchMark fixture={latest} club={view.club} position={view.position} />
                </div>}
                {latest?.defense && <div aria-live="polite"><DefenseReport receipt={latest.defense} /></div>}
                {preparation?.last?.round === view.roundsPlayed && <PreparationReceipt receipt={preparation.last} />}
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
                <PromotionRace view={view} />
                {view.nextOwn && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold">Matchday {view.nextOwn.round}</h3>
                      <p className="break-words text-muted-foreground">{view.nextOwn.home === view.club ? `${view.nextOwn.away} (home)` : `${view.nextOwn.home} (away)`}</p>
                      {view.nextOwn.date && <p className="text-xs text-muted-foreground"><LeagueBookDate date={view.nextOwn.date} /> · In-game date</p>}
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
                  {onLive && playControls && <p className="text-xs text-muted-foreground">Play 90 minutes to follow the clock and make decisions on the pitch. Watch from the sidelines if you miss selection.</p>}
                  {canPlayToDecision && <p id={nextDecisionDescription} className="text-xs text-muted-foreground">Simulates and saves each matchday. Stops for a late chance, a break to defend, a playoff that affects the final table, or the end of the season.</p>}
                </div>}
                {view.state === 'finished' && !readOnly && <div className="space-y-2">
                  <h3 ref={stopHeading} tabIndex={-1} className="text-sm font-bold outline-none">League season complete</h3>
                  {view.league === 'Championship' && view.ownPlace !== null && <p className="text-sm" data-championship-finish>
                    {view.ownPlace <= 2 ? 'Automatic promotion to the Premier League.'
                      : view.ownPlace <= 4 ? 'You enter the promotion playoffs in the semifinals.'
                        : view.ownPlace <= 6 ? 'You host your opening promotion playoff.'
                          : view.ownPlace <= 8 ? 'You travel for your opening promotion playoff.'
                            : 'Your club stays in the Championship.'}
                    {' '}Finish season to simulate the playoffs and confirm next season’s clubs.
                  </p>}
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
            <dl className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center text-xs sm:grid-cols-6 sm:text-sm">
              <div><dt>League place</dt><dd className="font-bold">{view.ownPlace ?? '·'}</dd></div>
              <div><dt>Points</dt><dd className="font-bold">{myStanding?.points ?? '·'}</dd></div>
              <div><dt>Appearances</dt><dd className="font-bold">{view.stats.apps}</dd></div>
              <div><dt>Goals</dt><dd className="font-bold">{view.stats.goals}</dd></div>
              <div><dt>Assists</dt><dd className="font-bold">{view.stats.assists}</dd></div>
              <div><dt>Clean sheets</dt><dd className="font-bold">{view.stats.cleanSheets}</dd></div>
            </dl>
          </>
        )}
      </section>
      <LeagueHelp roundCount={view.totalRounds} showPreparation={!!preparation} showBook={!!book} showDepth={!!book?.depth} showPromotion={view.league === 'Championship' || !!promotionPanel} showClubEstimates={!!estimates} />
    </section>
  );
}
