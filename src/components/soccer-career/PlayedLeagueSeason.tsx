import { ChevronDown } from 'lucide-react';
import { frenchDisciplineYear } from '@/lib/soccerCareerFrenchDiscipline';
import { LeagueDutyCard, ReturnReport, type AvailabilityAction } from './LeagueDutyCard';
import { CoppaBoard } from './CoppaBoard';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { groupPlanLabels } from '@/lib/soccerCareerGroupPlan';
import { leaguePathView } from '@/lib/soccerEuropeanQualifying';
import { SpanishTiebreaks } from '@/components/soccer/SpanishTiebreaks';
import { groupWindowText } from '@/lib/soccerBundesligaCalendar';
import { pokalDateText } from '@/lib/soccerCareerPokalCalendar';
import { survivalAwayGoals } from '@/lib/soccerSurvivalTie';
import { GermanPlayoff, FrenchPlayIns, SurvivalPlayoff } from '@/components/soccer/GermanPlayoff';
import { CopaTrail } from './CopaCalendar';
import { EuropeanDraw, GroupTables } from './EuropeanDraw';
import { LeagueMeetings } from './LeagueMeetings';
import type { PlayedCareerAction, SeasonRecord } from '@/lib/soccerCareerEngine';
import { scoreLayout } from './leagueScoreLayout';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { frenchPlayoffDates, frenchPlayoffSeason } from '@/lib/soccerLigue1Playoff';
import type { PlayedLeagueDefenseChoice, PlayedLeagueGoalChoice, PlayedLeaguePreparationChoice, PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import type { PlayerPreparationChoice } from '@/lib/soccerCareerMatchPreparation';
import { championshipPromotionExample } from '@/lib/soccerCareerChampionshipPromotionHelp';
import { DefendTheBreak, DefenseReport } from './DefendTheBreak';
import { BookDisclosure, LeagueBookDate, LeagueBookFixture, LeagueBookLeaders, LeagueBookRole } from './PlayedLeagueBook';
import { PreparationChapter, PreparationReceipt } from './PlayedLeaguePreparation';
import { LeagueForecast } from './LeagueForecast';
import { TeamCardReport } from './LeagueCards';
import { PersonalBookings, PersonalCardSummary } from './PersonalBookings';
import { FinalMatchMark, LiveLeagueMatch } from './LiveLeagueMatch';
import type { LiveMatchAction } from '@/lib/soccerCareerLiveMatch';
import { formatForSeason, italianDirectPlaces, playedFormats, type PlayedLeagueName } from '@/lib/soccerCareerPlayedFormats';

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

function DivisionRules({ league }: { league: PlayedLeagueName }) {
  const rules = playedFormats[league];
  if (rules.ranking === 'english') return null;
  return <div className="space-y-1 text-xs text-muted-foreground">
    <p>{rules.clubs} clubs · Home and away · {rules.promotionPlaces
      ? `Top ${rules.promotionPlaces} go up. No drop below this division.`
      : `Top ${rules.qualifiedPlaces} qualify for the Champions League. Bottom ${rules.relegationPlaces} go down.`}</p>
    <p>Career rules use direct promotion and relegation.{league === 'Segunda Division' && ' The two reserve teams sit out this simulated season.'}</p>
  </div>;
}

function DivisionRace({ view }: { view: PlayedLeagueView }) {
  if (playedFormats[view.league].ranking === 'english' || !view.roundsPlayed || view.live) return null;
  const index = view.table.findIndex(row => row.club === view.club);
  if (index < 0) return null;
  const own = view.table[index];
  const done = view.state === 'finished';
  const historic = view.year < 2026;
  const shortened = view.league === 'Ligue 1' && view.year === 2019;
  const hasPlayoff = view.hasFrenchPlayoff || (historic && view.league === 'Bundesliga' && view.year >= 2008);
  const safety = view.table.length - view.relegationPlaces - (hasPlayoff ? 1 : 0);
  const top = view.promotionPlaces || view.qualifiedPlaces;
  const remaining = view.totalRounds - view.roundsPlayed;
  const margins = (boundary: number, label: string) => {
    const inside = index < boundary;
    const rival = view.table[inside ? boundary : boundary - 1];
    const gap = Math.abs(own.points - rival.points);
    return <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
      <dt className="font-semibold">{label}</dt>
      <dd className="break-words">{gap === 0 ? 'Level with' : `${gap} ${gap === 1 ? 'point' : 'points'} ${inside ? 'ahead of' : 'behind'}`} {rival.club}
        {gap > 3 * remaining && <span className="block text-xs font-bold">{inside ? 'Secured' : 'Out of reach'}</span>}
      </dd>
    </div>;
  };
  return <section aria-label="League race" className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-sm">
    <h3 className="font-bold tabular-nums">{view.state === 'tiebreak' ? 'Playoff pending' : done ? 'Final table' : `${remaining} ${remaining === 1 ? 'match' : 'matches'} left`} · {own.points} pts</h3>
    {done && historic ? <p>{own.place === 1 ? `${view.league} champions!` :
      view.hasFrenchPlayoff && index === safety ? view.survivalOffer ? `You finished ${safety + 1}th. Play for survival on the Matchday tab.`
        : !view.frenchPlayoff ? 'Your playoff is still in progress.'
        : view.frenchPlayoff.winner === view.club ? 'You stayed up in the playoff.' : 'You went down in the playoff.' :
      hasPlayoff && index === safety ? view.survivalOffer ? 'You finished 16th. Play for survival on the Matchday tab.'
        : 'You finished 16th. Check the Table for both playoff legs.' :
        index >= safety ? view.league === 'Ligue 1' ? 'You finished in the relegation zone.' : 'You finished in the bottom three.' : `Your final position is ${own.place}.`}</p>
      : done ? <p>{own.place === 1 && `${view.league} champions! `}{view.promotionPlaces
      ? index < top ? 'You’re going up.' : 'Your club stays in this division.'
      : index < top ? 'Your club earned a Champions League place.' : index >= safety ? 'Your club goes down.' : 'Your club stays up.'}</p>
      : shortened ? <p>{(own.points / own.played).toFixed(3)} points per game. The table switches to averages after the last game.</p>
      : <dl className="space-y-1">
        {margins(1, 'Title')}
        {margins(top, view.promotionPlaces ? 'Promotion' : 'Champions League')}
        {view.relegationPlaces > 0 && margins(safety, 'Safety')}
      </dl>}
  </section>;
}

function HistoricalSeasonNote({ year, league, dated }: { year: number; league: PlayedLeagueName; dated?: boolean }) {
  const { qualifiedPlaces: places, relegationPlaces } = formatForSeason(league, year);
  if (league === 'Ligue 1' && year === 2019) return <p data-historical-league className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
    Real 2019/20 fixtures, simulated scores. The season ends in March. PSG and Strasbourg play 27 games and everyone else plays 28.
    The final table uses points per game. The bottom two go down. Next season starts with the real 2020/21 clubs.
  </p>;
  return <p data-historical-league className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
    Real {year}/{String(year + 1).slice(-2)} clubs, {dated ? 'real fixtures and simulated scores' : 'simulated fixtures'}. Your results decide this table.
    {dated && (league === 'La Liga' || league === 'Serie A'
      ? ' Play in date order, even when rounds move. The last game settles the whole weekend.'
      : ' The table updates through your match date. Postponed games keep their round number.')}
    {league === 'La Liga' && dated && year === 2019 && ' The league stops in March and resumes in June. The last round is in July.'}
    {league === 'La Liga' && dated && year === 2011 && ' Round 1 was moved to January.'}
    {league === 'Ligue 1' && dated && year === 2017 && ' PSG play Angers early on 14 Mar. That’s round 31, just before round 30.'}
    {league === 'Ligue 1' && dated && year === 2018 && ' Five games from rounds 17 and 18 land on 16 Jan. PSG catch up in February, March and April.'}
    {league === 'Ligue 1' && dated && year === 2025 && ' PSG host Nantes on 22 Apr. Lens vs PSG and Brest vs Strasbourg move to 13 May, after round 33.'}
    {league === 'Ligue 1' && dated && year === 2024 && ' Monaco host PSG early on 18 Dec. Nantes host PSG on 22 Apr, after round 30.'}
    {league === 'Ligue 1' && dated && year === 2023 && ' This season has 18 teams and 34 games each. Montpellier lose one point on 25 Oct. Only the replay against Clermont counts.'}
    {league === 'Ligue 1' && dated && year === 2021 && ' Nice and Lyon each lose one point on the date of their league ruling. Only the replays against Marseille count.'}
    {league === 'Ligue 1' && (dated && year === 2022
      ? ' The league drops to 18 clubs next season. The bottom four go down. No playoff.'
      : ` The bottom ${relegationPlaces} finish in the automatic relegation spots.`)}
    {league === 'La Liga' && (year < 2008
      ? ' The top two reach the Champions League groups. Third and fourth each play a two-leg qualifier.'
      : year < 2017 ? ' The top three reach the Champions League groups. Fourth plays a two-leg qualifier.'
        : places === 5 ? ' The top five reach the Champions League. Spain earned an extra spot this season.'
          : ' The top four reach the Champions League.')}
    {league === 'Serie A' && <>
      {year === 2019 && ' Games resume in June after the break. The last round is in August.'}
      {year < 2017
        ? (italianDirectPlaces(year) === 2 ? ' The top two' : ' The top three') + ' reach the Champions League.' +
          (year < 2008 ? ' Third and fourth enter qualifying.' : places === 3 ? ' Third enters qualifying.' : ' Fourth enters qualifying.')
        : places === 5 ? ' The top five reach the Champions League. Italy earned an extra spot this season.'
          : ' The top four reach the Champions League.'}
      {' The bottom three finish in the relegation zone.'}
    </>}
    {league === 'La Liga' && ' The bottom three finish in the relegation zone.'}
    {league === 'Bundesliga' && (year < 2008
      ? ' The bottom three go down.'
      : ' The bottom two go down. The team in 16th plays a two-leg playoff against that year’s third-place team from the second division.')}
    {league === 'Bundesliga' && (year < 2017
      ? ` The top ${places - 1} reach the Champions League. Place ${places} enters qualifying.`
      : ` The top ${places} reach the Champions League.`)}
    {' '}{year < 2025 ? 'Next season starts with the real club list for that year.' : 'The career world takes over in 2026/27 with its own starting clubs.'}
  </p>;
}

export function PlayedLeagueOffer({ league, roundCount, historicalYear, dated, frenchPlayoff, disabled = false, showBook = false, showPreparation = false, showDepth = false, showPromotion = false, showClubEstimates = false, onStart }: {
  league: PlayedLeagueName;
  roundCount: number;
  disabled?: boolean;
  showBook?: boolean;
  showPreparation?: boolean;
  showDepth?: boolean;
  showPromotion?: boolean;
  historicalYear?: number;
  frenchPlayoff?: boolean;
  dated?: boolean;
  showClubEstimates?: boolean;
  onStart: () => void;
}) {
  const playoff = frenchPlayoff && frenchPlayoffSeason(historicalYear ?? 0);
  return (
    <section data-played-league-offer="" data-no-prerender="" className="space-y-3 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-bold">Play the {league} season</h3>
        {historicalYear ? <HistoricalSeasonNote year={historicalYear} league={league} dated={dated} /> :
          <p className="text-muted-foreground">Play one matchday at a time. Your results decide where the club finishes.</p>}
        {playoff && <p>Finish {playoff.place}th and you face {'opener' in playoff ? 'the Ligue 2 playoff winner' : playoff.third} over two legs. You play away first.</p>}
        {league === 'Championship' && <p>46 matchdays · Two automatic promotion places and a playoff for third through eighth.</p>}
        {!historicalYear && <DivisionRules league={league} />}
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

// Keep the venue next to its club when the two sides stack on a small screen.
function ScheduledSides({ home, away }: Pick<Fixture, 'home' | 'away'>) {
  const row = 'break-words max-[410px]:col-span-2 max-[410px]:grid max-[410px]:grid-cols-[minmax(0,1fr)_auto] max-[410px]:items-center max-[410px]:gap-2';
  const label = 'hidden text-xs font-medium max-[410px]:block';
  return <>
    <span className={row}><span>{home}</span><span className={label}>Home</span></span>
    <span className="font-bold max-[410px]:hidden">v</span>
    <span className={row}><span>{away}</span><span className={label}>Away</span></span>
  </>;
}

function Scoreboard({ fixture, label }: { fixture: Pick<Fixture, 'home' | 'away' | 'homeGoals' | 'awayGoals'>; label: string }) {
  const scored = fixture.homeGoals !== null && fixture.awayGoals !== null;
  const layout = scoreLayout(fixture.home, fixture.away);
  return (
    <div className="rounded-xl bg-zinc-950 p-3 text-white" data-played-league-score="">
      <p className="mb-2 text-center text-xs font-semibold text-zinc-300">{label}</p>
      <div className={'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center ' + layout.grid}>
        {!scored && layout.grid ? <ScheduledSides home={fixture.home} away={fixture.away} /> : <>
          <span className="break-words text-sm font-semibold sm:text-base">{fixture.home}</span>
          <span className={'rounded-md bg-white/10 px-2 py-1 text-lg font-black tabular-nums ' + layout.goals}>
            {!scored ? 'v' : layout.grid ? <><span>{fixture.homeGoals}</span><span className={layout.separator}>-</span><span>{fixture.awayGoals}</span></>
              : `${fixture.homeGoals}-${fixture.awayGoals}`}
          </span>
          <span className="break-words text-sm font-semibold sm:text-base">{fixture.away}</span>
        </>}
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
    <LeagueForecast fixture={played} club={view.club} />
    <TeamCardReport fixture={played} />
    <PersonalBookings record={played.personalDiscipline} when="report" lastGame={played.round === view.totalRounds} />
    {preparation
      ? <PreparationReceipt receipt={preparation} />
      : !played.personalDiscipline?.suspended && <p>{played.appearance ? `${played.appearance.offAt - played.appearance.onAt} minutes played` : 'You did not make an appearance.'}</p>}
    {played.recovery && <ReturnReport report={played.recovery} />}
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
  const gameLabel = view.league === 'Ligue 1' && view.year !== 2019 && played?.date ? 'Your game' : 'Matchday';
  return (
    <div className="space-y-3">
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {gameLabel}
        <span className="relative max-w-full">
          <select value={round.round} onChange={event => { chooseRound(Number(event.target.value)); selectFixture(null); }}
            className="w-full appearance-none min-h-11 rounded-md border border-input bg-background pl-3 pr-8 text-sm text-foreground" data-played-league-round="">
            {view.rounds.map(row => <option key={row.round} value={row.round}>{row.round}{row.round <= view.roundsPlayed ? '' : ' (scheduled)'}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
        </span>
      </label>
      {book && round.round <= view.roundsPlayed && <p className="text-xs text-muted-foreground">Select a score to open its match report.</p>}
      <ul className="divide-y divide-border rounded-lg border border-border" aria-label={`${gameLabel} ${round.round} fixtures`}>
        {round.matches.map(match => {
          const complete = match.homeGoals !== null && match.awayGoals !== null;
          const open = selected === match.id;
          const own = match.id === played?.id;
          const score = complete ? `${match.homeGoals}-${match.awayGoals}` : 'v';
          const compact = scoreLayout(match.home, match.away);
          const cells = !complete && compact.grid ? <ScheduledSides home={match.home} away={match.away} /> : <>
            <span className="break-words">{match.home}</span>
            <span className={'font-bold tabular-nums ' + compact.goals}>
              {complete && compact.grid ? <><span>{match.homeGoals}</span><span className={compact.separator}>-</span><span>{match.awayGoals}</span></> : score}
            </span>
            <span className="break-words">{match.away}</span>
          </>;
          const layout = `grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 py-2.5 text-center text-sm ${own ? 'bg-primary/10 font-bold' : ''} ${compact.grid}`;
          return <li key={match.id} data-played-league-fixture={match.id}>
            {match.sourceRound && match.date && <p className="pt-2 text-center text-xs text-muted-foreground">
              <LeagueBookDate date={match.date} /> · Round {match.sourceRound}{(match.date === '2020-01-15' || match.rescheduled) && ' · Rescheduled'}{match.movedForQualifying && ' · Moved for qualifying'}{match.movedForGroups && ' · Moved for the Champions League'}{match.movedForPokal && ' · Moved for the DFB-Pokal'}
            </p>}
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
            {match.cards && <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 pb-2 text-xs tabular-nums" data-french-match-cards="">
              <span aria-label={`Yellow cards, ${match.home} ${match.cards.home.yellow}, ${match.away} ${match.cards.away.yellow}`}>
                Yellows {match.cards.home.yellow}–{match.cards.away.yellow}
              </span>
              <span aria-label={`Red cards, ${match.home} ${match.cards.home.red}, ${match.away} ${match.cards.away.red}`}>
                Reds {match.cards.home.red}–{match.cards.away.red}
              </span>
            </div>}
          </li>;
        })}
      </ul>
      {played && played.id === view.nextOwn?.id && <PersonalBookings record={played.personalDiscipline} when="preview" lastGame={played.round === view.totalRounds} />}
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

function OtherScores({ view }: { view: PlayedLeagueView }) {
  const last = view.rounds[view.roundsPlayed - 1];
  if (!last) return null;
  const other = last.matches.filter(m => m.home !== view.club && m.away !== view.club && m.homeGoals !== null && m.awayGoals !== null);
  if (!other.length) return null;
  const through = view.league === 'Ligue 1' && view.year !== 2019 && last.matches.at(-1)?.date;
  return <details className="rounded-lg border border-border px-3 text-sm">
    <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
      Other results · {through ? <>Through <LeagueBookDate date={through} /></> : <>Matchday {last.round}</>}
    </summary>
    <ul className="divide-y divide-border pb-2 text-xs" aria-label="Other results">
      {other.map(m => <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 py-2 [overflow-wrap:anywhere]">
        <span className="text-right">{m.home}</span>
        <strong className="tabular-nums">{m.homeGoals}-{m.awayGoals}</strong>
        <span>{m.away}</span>
      </li>)}
    </ul>
  </details>;
}

function LeagueCards({ view }: { view: PlayedLeagueView }) {
  const groups = new Set(view.table.flatMap(row =>
    row.discipline?.tiedGroup === undefined ? [] : [row.discipline.tiedGroup]));
  const breakdown = (row: PlayedLeagueView['table'][number]) => {
    const record = row.discipline!;
    return <li key={row.club} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-1.5">
      <span className="font-semibold break-words">{row.club}</span>
      <span className="tabular-nums">{record.yellow}Y + {record.red}R × 3 = <strong>{record.points} pts</strong></span>
    </li>;
  };
  return <>
    {[...groups].map(group => {
      const rows = view.table.filter(row => row.discipline?.tiedGroup === group);
      const level = new Set(rows.map(row => row.discipline!.points)).size === 1;
      return <section key={group} data-french-tie="" className="space-y-1 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
        <h3 className="font-bold">Fair play · Places {rows[0].place} to {rows[0].place + rows.length - 1}</h3>
        <p>These teams were still level after head-to-head goal difference. {level
          ? 'Their card totals are level too.' : 'Fewer card points wins.'}</p>
        <ul className="divide-y divide-border">{rows.map(breakdown)}</ul>
      </section>;
    })}
    <details className="rounded-lg border border-border px-3 text-sm" data-french-cards="">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">League cards · {view.club} · {view.table.find(row => row.club === view.club)?.discipline?.points} pts</summary>
      <p>Every yellow counts for 1 point and every red counts for 3. A second yellow counts as a red only. These are team totals from finished league matches.</p>
      <ul className="divide-y divide-border py-2 text-xs" aria-label="League card points">{view.table.map(breakdown)}</ul>
    </details>
  </>;
}

function TieRules({ view }: { view: PlayedLeagueView }) {
  const { league, year } = view;
  const periodFrance = league === 'Ligue 1' && frenchDisciplineYear(year) && view.rounds[0]?.matches[0]?.date;
  const shortened = league === 'Ligue 1' && year === 2019;
  const rules = {
    german: 'Goal difference and goals scored come first. Then we compare head-to-head points, goal difference and away goals, followed by all away goals.',
    french: 'Goal difference comes first. Then we compare head-to-head points, goal difference, goals and away goals, followed by all goals and away goals.',
    spanish: 'We compare head-to-head points and goal difference before overall goal difference and goals scored.',
    italian: 'We compare head-to-head points and goal difference before overall goal difference and goals scored.',
    english: league === 'Premier League'
      ? 'Goal difference and goals scored come first. When a place matters, we then compare head-to-head points and away goals.'
      : 'Goal difference and goals scored come first. Then we check head-to-head points, goal difference and goals, followed by total wins and away goals.',
  };
  return <details className="rounded-lg border border-border px-3 text-sm">
    <summary className="flex min-h-11 cursor-pointer items-center font-semibold">How do ties work?</summary>
    <div className="space-y-2 pb-3 text-xs">
      <p>During the season, teams level on points are sorted by goal difference and goals scored.</p>
      <p>At full time on the last matchday, these career rules apply. {shortened
        ? 'We use exact points per game. If teams are level and played both legs, we check head-to-head points. Then we compare goal difference and goals scored.'
        : periodFrance
        ? 'We check goal difference, then goals scored, then goal difference in games between the tied clubs.'
        : league === 'Bundesliga' && year < 2026
        ? 'After goal difference and goals scored, we compare aggregate scores in meetings, away goals in those games and then all away goals.'
        : league === 'La Liga' && year < 2026
          ? 'Head-to-head points come first, then goal difference in those matches. If only some teams are still tied, we compare their meetings again before overall goal difference and goals scored.'
        : league === 'Premier League' && year < 2019 ? 'Teams still level after goals scored skip head-to-head records.' : rules[playedFormats[league].ranking]}</p>
      {view.table[0]?.discipline && <p>Still tied? Fewer league card points wins. A yellow counts for 1 and a red counts for 3.</p>}
      {league === 'Serie A' && year >= 2022 && <p>Level on points for the title or the last safe spot? A playoff decides it. If more than two clubs are level, the tiebreakers pick the two to play.</p>}
      {!shortened && <p>If teams still share a place that decides a title, promotion, relegation or qualification, a neutral playoff settles it.</p>}
    </div>
  </details>;
}

const tableColumns = {
  place: 'League position', club: 'Club name', wins: 'Most wins', goalsFor: 'Most goals scored',
  goalsAgainst: 'Fewest conceded', goalDifference: 'Best goal difference',
};

function SpanishFinish({ view }: { view: PlayedLeagueView }) {
  const pairs: Record<string, [number, number]> = {};
  for (const { matches } of view.rounds) for (const game of matches) {
    if (game.homeGoals !== null && game.awayGoals !== null) {
      pairs[game.home + '|' + game.away] = [game.homeGoals, game.awayGoals];
    }
  }
  const rows = view.table.map(row => ({ club: row.club, pts: row.points, gf: row.goalsFor, ga: row.goalsAgainst }));
  return <SpanishTiebreaks rows={rows} pairs={pairs} />;
}

function Table({ view, promotionPanel }: { view: PlayedLeagueView; promotionPanel?: ReactNode }) {
  const [sort, setSort] = useState<keyof typeof tableColumns>('place');
  const rows = sort === 'place' ? view.table : [...view.table].sort((a, b) => {
    if (sort === 'club') return a.club.localeCompare(b.club);
    return sort === 'goalsAgainst' ? a[sort] - b[sort] : b[sort] - a[sort];
  });
  const hasResults = view.roundsPlayed > 0;
  const averages = view.league === 'Ligue 1' && view.year === 2019;
  const caption = hasResults ? `${view.league} standings after ${view.roundsPlayed} matchdays` : `${view.league} clubs before matchday 1`;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{caption}</p>
      {view.table.map(({ club, juventusRuling: ruling }) => ruling && (
        <p key={club} className="text-xs font-medium text-foreground">
          {ruling.points === 0
            ? <>{club} got 15 points back on appeal on <LeagueBookDate date={ruling.date} />.</>
            : <>{club} lost {ruling.points} points on <LeagueBookDate date={ruling.date} />. That’s included in the table.</>}
        </p>
      ))}
      {view.table.map(row => row.pointDeductionDate && <p key={row.club} className="text-xs font-medium text-foreground">
        {row.openingDeduction
          ? `${row.club} started the season on -${row.openingDeduction} points. That’s already in the table.`
          : <>{row.club} lost 1 point on <LeagueBookDate date={row.pointDeductionDate} />. That’s included in the table.</>}
      </p>)}
      {hasResults && <label className="flex flex-wrap items-center gap-2 text-sm">
        Sort standings
        <span className="relative min-w-[9rem] flex-1">
          <select className="w-full appearance-none min-h-11 rounded-lg border border-border bg-card pl-2 pr-8 text-sm text-foreground"
            value={sort} onChange={e => setSort(e.target.value as keyof typeof tableColumns)}>
            {Object.entries(tableColumns).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
        </span>
      </label>}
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
              <th scope="col"><abbr title="Points">Pts</abbr>{averages && <abbr className="block" title="Points per game">PPG</abbr>}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.club} data-played-league-table-club={row.club} data-played-league-place={hasResults ? row.place : undefined}
                className={`border-t border-border [&>*]:px-1 [&>*]:py-1.5 ${row.club === view.club ? 'bg-primary/10 font-bold' : ''}`}>
                <td className="text-center">{hasResults ? row.place : '·'}</td>
              <th scope="row" className="break-words text-left leading-tight">{row.club}
                {view.league === 'Ligue 1' && (view.year === 2022 || view.year === 2023 || (view.year === 2018 || view.year === 2024 || view.year === 2025) && !!view.hasFrenchPlayoff) && hasResults && row.place > view.table.length - view.relegationPlaces
                  && <small className="mt-0.5 block w-fit rounded bg-rose-100 px-1 text-xs font-semibold text-rose-950" data-french-drop="">Drop zone</small>}
                {view.hasFrenchPlayoff && hasResults && row.place === frenchPlayoffSeason(view.year)?.place && <small className="block">Playoff</small>}
                {(sort === 'goalsFor' || sort === 'goalsAgainst') && <small className="block sm:hidden">{row[sort]} {sort === 'goalsFor' ? 'scored' : 'conceded'}</small>}
              </th>
                <td className="text-center">{row.played}</td>
                <td className="whitespace-nowrap text-center">{row.wins}-{row.draws}-{row.losses}</td>
                <td className="hidden whitespace-nowrap text-center sm:table-cell">{row.goalsFor}-{row.goalsAgainst}</td>
                <td className="text-center">{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                <td className="text-center font-bold">{row.points}
                  {averages && <small className="block font-normal">{row.played ? (row.points / row.played).toFixed(3) : '·'}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.book && <BookDisclosure label="Scoring leaders" marker="leaders">
        <LeagueBookLeaders book={view.book} />
      </BookDisclosure>}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {view.year === 2005 && view.table[0]?.discipline && <li>The season starts in July. Saint-Étienne and Toulouse replay round 22 in February after a frozen pitch stopped the first game.</li>}
        {view.year === 2006 && view.table[0]?.discipline && <li>PSG and Toulouse play round 16 in January. Lyon and Bordeaux catch up in April.</li>}
        {view.year === 2007 && view.table[0]?.discipline && <li>Lens play round 19 in March. Follow the dates for catch-up games.</li>}
        {view.year === 2008 && view.table[0]?.discipline && <li>Three games from round 20 are in February. Follow the dates to see who plays next.</li>}
        {view.year === 2009 && view.table[0]?.discipline && <li>Round 11 is in December. Games are listed in the order you play them.</li>}
        {view.relegationPlaces === 3 && view.table[0]?.discipline && <li>The bottom three go down.</li>}
        {view.hasFrenchPlayoff && <li>{view.table.length - 3}th stays up. {view.table.length - 2}th enters the playoff. The bottom two go down.</li>}
        {view.year < 2026 && <li>These are your results. European entry is checked separately for next season.</li>}
        {view.year >= 2026 && view.qualifiedPlaces > 0 && <li>Top {view.qualifiedPlaces} league places qualify for the Champions League.</li>}
        {view.promotionPlaces > 0 && <li>Top {view.promotionPlaces} go up automatically.</li>}
        {view.league === 'Championship' && <li>3rd–8th enter the promotion playoffs. This career models two English divisions. No clubs drop below the Championship.</li>}
        {view.year >= 2026 && view.relegationPlaces > 0 && <li>Bottom {view.relegationPlaces} go down.</li>}
      </ul>
      {view.survivalOffer && <p className="text-sm">Relegation playoff vs {view.survivalOffer.opponent} · Open Matchday to play.</p>}
      {view.frenchPlayoff && view.frenchPlayIns && <SurvivalPlayoff tie={view.frenchPlayoff} historical={false} played={view.survival} qualifiers={view.frenchPlayIns} moved={view.frenchPlayoffMoved} />}
      {view.germanPlayoff && <GermanPlayoff tie={view.germanPlayoff} historical={false} played={view.survival} />}
      {hasResults && view.table[0]?.discipline && <LeagueCards view={view} />}
      <TieRules view={view} />
      {view.league === 'La Liga' && view.year < 2026 && view.roundsPlayed === view.totalRounds
        && <SpanishFinish view={view} />}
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
  seasons?: readonly SeasonRecord[];
  onLive?: (action: LiveMatchAction) => void;
  disabled: boolean;
  readOnly?: boolean;
  qualifyingFixtures?: ReactNode;
  returnToFixtures?: boolean;
  savedFixtureRound?: number;
  onFixtureRound?: (round: number) => void;
  promotionPanel?: ReactNode;
  openingMatch?: ReactNode;
  onAvailability?: (action: AvailabilityAction) => void;
  cupOffer?: ReactNode;
  onGroupPlan?: (action: Extract<PlayedCareerAction, { kind: 'group-plan' | 'tie-plan' | 'august-restart' }>) => void;
  onSurvival?: (fixture: string) => void;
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
      lastLeagueGame={view.live.round === view.totalRounds}
      keyMoment={stop => stop.kind === 'shot'
        ? <GoalDecision club={view.club} moment={stop} disabled={disabled}
          onResolve={(id, choice) => onLive({ kind: 'match-call', id, choice })} />
        : <DefendTheBreak moment={stop} disabled={disabled} onResolve={(id, choice) => onLive({ kind: 'match-call', id, choice })}>
          <MomentScore club={view.club} moment={stop} />
        </DefendTheBreak>} />;
  }
  return <SeasonBoard {...props} />;
}

export function MatchdayQualifier({ game, disabled, onAction }: {
  game: NonNullable<PlayedLeagueView['qualifier']>;
  disabled: boolean;
  onAction: (action: PlayedCareerAction) => void;
}) {
  const { path, fixture, review } = game;
  const panel = useRevealScroll<HTMLDivElement>(fixture + (review ? ':result' : ''), { skipFirst: false, revealWholeIfFits: true });
  useLayoutEffect(() => { panel.current?.focus({ preventScroll: true }); }, [fixture, review, panel]);
  return <div ref={panel} tabIndex={-1} data-matchday-qualifier={game.leg} data-game-entry-panel=""
    className="mx-auto max-w-xl space-y-3 outline-none">
    <LeaguePathCard key={fixture} path={path} scheduled={review ? 'review' : 'play'} disabled={disabled}
      onPlay={call => onAction({ kind: 'qualifier', fixture, call })} />
    {review && <Button type="button" className="min-h-11 w-full" disabled={disabled}
      onClick={() => onAction({ kind: 'qualifier-continue', fixture })}>Continue</Button>}
  </div>;
}

function LeaguePhaseRace({ view }: { view: PlayedLeagueView }) {
  const progress = view.europeanProgress;
  const table = progress?.group.table;
  if (!progress || !table || table.length !== 36 || !progress.group.through || progress.group.through >= 8) return null;
  const place = table.findIndex(row => row.club === view.club) + 1;
  if (!place) return null;
  const remaining = 8 - progress.group.through;
  return <div data-phase-race="" className="space-y-2 rounded-md border border-border bg-card p-2 tabular-nums">
    <p className="font-bold">Place {place} of 36 · {remaining} {remaining === 1 ? 'game' : 'games'} left</p>
    {[8, 24].map(limit => {
      // Compare against the nearest club across the line, even at 8th or 24th.
      const inside = place <= limit;
      const spot = inside ? limit + 1 : limit;
      const rival = table[spot - 1];
      const gap = Math.abs(progress.points - rival.pts);
      return <p key={limit} data-phase-line={limit} className="break-words">
        <span className="block font-semibold">{limit === 8 ? 'Top 8 · Straight through' : 'Top 24 · Stay in Europe'}</span>
        {gap === 0 ? 'Level on points with' : gap + (gap === 1 ? ' point' : ' points') + (inside ? ' ahead of' : ' behind')}{' '}
        {rival.club} ({spot}th)
      </p>;
    })}
  </div>;
}

function ReturnLeg({ first }: { first: [number, number] }) {
  const [us, them] = first;
  const gap = Math.abs(us - them);
  const goals = gap + (gap === 1 ? ' goal' : ' goals');
  return <div className="space-y-1 rounded-md border border-border bg-card p-2" data-first-leg="">
    <p className="font-bold">First leg · {us}-{them}</p>
    <p>{us === them ? 'Win the return to go through. A draw means extra time.'
      : us > them ? 'A win or draw sends you through. Lose by ' + goals + ' and it goes to extra time.'
      : 'Win by ' + goals + ' for extra time or by more to go through.'}</p>
    <p className="text-muted-foreground">Away goals don’t break a tie.</p>
  </div>;
}

function GroupPlanCard({ view, disabled, onGroupPlan }: Pick<SeasonProps, 'view' | 'disabled' | 'onGroupPlan'>) {
  const tie = view.nextTiePlan;
  const group = view.nextGroupPlan;
  const next = tie ?? group;
  const match = view.europeanProgress?.games[tie?.index ?? ((group?.game ?? 0) - 1)];
  if (!match || !next || !onGroupPlan) return null;
  const phase = view.groupWindows?.length === 8;
  const where = (match.home ? 'Home to ' : 'Away at ') + match.opponent;
  return <details key={next.fixture} data-group-plan={group?.game} data-tie-plan={tie?.leg} className="min-w-0 rounded-lg border border-primary/35 bg-primary/5 px-3 text-xs">
    <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">
      {next.call ? 'Your plan · ' + groupPlanLabels[next.call] : 'Suggest a Champions League plan'}
      <span className="mt-1 block font-medium">{where} · {match.date}</span>
    </summary>
    <div className="space-y-2 pb-3">
      <p>{tie ? match.round : (phase ? 'League phase ' : 'Group game ') + group?.game + (phase ? ' of 8' : ' of 6')} · After matchday {match.after}</p>
      {tie?.first && <ReturnLeg first={tie.first} />}
      {tie?.leg === 1 && <p>The two scores add up. You can change your plan for the return.</p>}
      {!tie && phase && <LeaguePhaseRace view={view} />}
      <div role="status">{next.call && 'Plan set for ' + match.opponent + '. Keep playing to reach the game.'}</div>
      {!next.call && <>
        <p>Suggest a team plan once per game. Skip to stay balanced. The coach still picks the lineup.</p>
        {(['attack', 'balance', 'contain'] as const).map(call => <Button key={call} type="button" disabled={disabled}
          className="h-auto min-h-11 w-full flex-col whitespace-normal px-2 py-2 text-center" variant="outline"
          onClick={() => onGroupPlan({ kind: tie ? 'tie-plan' : 'group-plan', fixture: next.fixture, call })}>
          <span className="font-semibold">{groupPlanLabels[call]}</span>
          <span className="text-xs font-normal text-muted-foreground">{call === 'attack' ? 'Send more players forward and risk a counter.'
            : call === 'contain' ? 'Protect the goal and give up chances to break.' : 'Stick to the usual shape.'}</span>
        </Button>)}
      </>}
    </div>
  </details>;
}

function GroupSchedule({ view }: { view: PlayedLeagueView }) {
  const games = view.groupWindows;
  if (!games?.length) return null;
  const progress = view.europeanProgress;
  if (progress) {
    const latest = progress.games.filter(g => g.score).at(-1);
    const upcoming = progress.games.find(g => !g.score);
    const phase = games.length === 8;
    const place = phase && progress.group.through
      ? (progress.group.table?.findIndex(row => row.club === view.club) ?? -1) + 1 : progress.place;
    const group = (place ? (phase ? 'League phase · ' + place + ' of 36 · ' : 'Group place ' + place + ' of 4 · ') : '')
      + progress.points + (progress.points === 1 ? ' point' : ' points');
    const route = !phase || !progress.place ? null : progress.place <= 8 ? 'Straight to the round of 16'
      : progress.place <= 24 ? 'Knockout play-off' : 'Out after the league phase';
    return <details className="min-w-0 rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 text-xs" data-european-run="">
      <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">
        Champions League{progress.out ? ' · Out' : ''}
        {latest && <span className="mt-1 block font-medium">{view.club} {latest.score} {latest.opponent}</span>}
        {upcoming && <span className="mt-1 block text-muted-foreground">Next up · {upcoming.opponent} · {upcoming.date}</span>}
      </summary>
      <p className="pb-2 font-bold" data-group-points="">{group}</p>
      {route && <p className="pb-2 text-muted-foreground" data-phase-route="">{route}</p>}
      {phase && <p className="pb-2 text-muted-foreground">Top 8 go straight through. Places 9 to 24 play off. The rest go out.</p>}
      {progress.groupHistory && <GroupTables key={view.year + view.club} history={progress.groupHistory} club={view.club} />}
      {progress.bracket && <EuropeanDraw key={view.year + view.club} rounds={progress.bracket} club={view.club} />}
      {progress.group.table && <div className="mb-3">
        <div className={phase ? 'max-h-72 overflow-y-auto rounded-md border border-border px-2' : undefined}
          tabIndex={phase ? 0 : undefined} role={phase ? 'region' : undefined}
          aria-label={phase ? 'Champions League standings' : undefined}>
        <table data-european-table="" className="w-full table-fixed text-left tabular-nums">
          <caption className="pb-1 text-left font-semibold">{phase
            ? progress.group.through === 8 ? 'Final league table' : 'League phase · ' + progress.group.through + ' of 8 played'
            : progress.group.through === 6 ? 'Final group table' : 'Group table · ' + progress.group.through + ' of 6 played'}</caption>
          <thead className={phase ? 'sticky top-0 bg-secondary text-secondary-foreground' : 'text-muted-foreground'}>
            <tr>
              <th scope="col" className="w-5" aria-label="Place">#</th>
              <th scope="col">Club</th>
              <th scope="col" className="w-8 text-right" aria-label="Goal difference">GD</th>
              <th scope="col" className="w-8 text-right" aria-label="Points">Pts</th>
            </tr>
          </thead>
          <tbody>
            {progress.group.table.map((row, index) => {
              const gd = row.gf - row.ga;
              const mine = row.club === view.club;
              return <tr key={row.club} aria-current={mine ? 'true' : undefined}
                className={[mine && 'bg-primary/10 font-bold text-primary', (phase ? index === 8 || index === 24 : index === 2) && 'border-t border-dashed border-muted-foreground/60'].filter(Boolean).join(' ')}>
                <td className="py-1">{index + 1}</td>
                <th scope="row" className="py-1 font-medium [overflow-wrap:anywhere]">{row.club}</th>
                <td className="text-right">{gd > 0 ? '+' : ''}{gd}</td>
                <td className="text-right font-semibold">{row.pts}</td>
              </tr>;
            })}
          </tbody>
        </table>
        </div>
        {phase ? <p className="mt-1 text-muted-foreground">Ties start with goal difference, then goals scored. If the football stats still tie, we use club names.</p>
          : <p className="mt-1 text-muted-foreground">Top two go through.</p>}
      </div>}
      <ol className="space-y-2">
        {progress.games.map((g, index) => <li key={g.round} data-european-game={index}
          className="space-y-1 break-words border-t border-border pt-2">
          <p className="text-muted-foreground">{g.round} · {g.date}</p>
          <p className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span>{g.opponent}{g.home === undefined ? '' : g.home ? ' (home)' : ' (away)'}</span>
            {g.score && <strong className="tabular-nums" data-european-score="">{g.score}</strong>}
          </p>
          {phase && index < progress.group.through && <details className="text-muted-foreground">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-sky-600 dark:text-sky-300">
              Other scores · Game {index + 1}
            </summary>
            {progress.group.results.slice(index * 17, (index + 1) * 17).map(result => (
              <p key={result.home} data-european-other="" className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 py-1 [overflow-wrap:anywhere]">
                <span className="text-right">{result.home}</span>
                <strong className="tabular-nums text-foreground">{result.homeGoals}-{result.awayGoals}</strong>
                <span>{result.away}</span>
              </p>
            ))}
          </details>}
          {!phase && progress.group.results[index] && <p data-european-other="" className="break-words text-muted-foreground">
            Also played · {progress.group.results[index].home} {progress.group.results[index].homeGoals}-{progress.group.results[index].awayGoals} {progress.group.results[index].away}
          </p>}
          <p className="text-muted-foreground">After matchday {g.after}</p>
          {g.decision && <p className="font-semibold">{g.decision}</p>}
        </li>)}
      </ol>
      <p className="py-3 text-muted-foreground">Your team's score comes first. These games are simulated.
        {view.year === 2019 && upcoming?.after === 34
          ? ' The Champions League resumes in August. Finish the season to see how you did.'
          : upcoming?.round === 'Final' && ' Finish the season to see the final.'}</p>
    </details>;
  }
  const next = games.find(g => g.afterLeague > view.roundsPlayed);
  return <details className="min-w-0 rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 text-xs" data-group-dates="">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">
      {next ? 'Champions League · ' + groupWindowText(next) : games.length === 8 ? 'Champions League · League phase' : 'Champions League · Group dates'}
    </summary>
    <ol className="space-y-2">
      {games.map(g => <li key={g.game} className="flex flex-wrap justify-between gap-x-2 border-t border-border pt-2">
        <span>Game {g.game} · <time dateTime={g.day}>{groupWindowText(g)}</time></span>
        <span className="text-muted-foreground">After matchday {g.afterLeague}</span>
      </li>)}
    </ol>
    <p className="py-3 text-muted-foreground">You’ll see the simulated results when you finish the season.</p>
  </details>;
}

function QualifyingPreview({ game }: { game: PlayedLeagueView['qualifier'] }) {
  if (!game || game.due) return null;
  const next = leaguePathView(game.path).next;
  if (!next) return null;
  return <p className="break-words text-xs text-muted-foreground">
    <LeagueBookDate date={game.day} /> · Champions League qualifying · Leg {game.leg} · {next.home === game.path.club
      ? 'Home to ' + next.away : 'Away at ' + next.home}
  </p>;
}

function SeasonBoard({ view, seasons, disabled, readOnly = false, qualifyingFixtures, returnToFixtures, savedFixtureRound, onFixtureRound, onAdvance, onLive, onNextDecision, onResolve, onDefend, onPrepare, onPreparationDecision, onTiebreak, onFinish, onBack, promotionPanel, cupOffer, openingMatch, onSurvival, onGroupPlan, onAvailability }: SeasonProps) {
  const [screen, setScreen] = useState<Screen>(readOnly ? (returnToFixtures ? 'Fixtures' : 'Table') : 'Matchday');
  const [fixtureRound, setFixtureRound] = useState<number | null>(savedFixtureRound ?? null);
  const [selectedFixture, setSelectedFixture] = useState<string | null>(null);
  const panelId = useId();
  const nextDecisionDescription = useId();
  // Keep the result and the next action together. Revealing the lower
  // league report here would leave Play matchday above the phone screen.
  const cupPanel = screen === 'Matchday' && view.upcomingPokal && view.nextOwn && view.state === 'playing' && !readOnly;
  const panel = useRevealScroll<HTMLElement>(`${screen}:${view.state}:${view.roundsPlayed}`, {
    revealWholeIfFits: !!cupPanel, block: cupPanel ? 'start' : undefined,
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const stopHeading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<PlayedLeagueView['state'] | null>(null);
  const latest = view.rounds.find(round => round.round === view.roundsPlayed)?.matches.find(match => match.home === view.club || match.away === view.club);
  const myStanding = view.table.find(row => row.club === view.club);
  const cardTotals = view.league === 'La Liga' || view.league === 'Serie A' ? view.discipline : undefined;
  const goal = view.pending;
  const defense = view.defensePending;
  const tiebreak = view.tiebreak;
  const book = view.book;
  const estimates = view.clubEstimates;
  const opponent = view.nextOwn && (view.nextOwn.home === view.club ? view.nextOwn.away : view.nextOwn.home);
  const receipt = view.receipt;
  const preparation = view.preparation;
  const activePreparation = !readOnly && preparation?.phase !== 'complete' ? preparation : undefined;
  const openCall = view.duty?.windows.some(w => w.invitation?.fixture);
  const dutyCard = view.duty && !readOnly && <LeagueDutyCard duty={view.duty} disabled={disabled} onAction={onAvailability} />;
  const fullTime = latest && <div ref={result} tabIndex={-1} role="group" aria-label={`${latest.home} ${latest.homeGoals}-${latest.awayGoals} ${latest.away} at full time`} className="outline-none" data-played-league-result="">
    <Scoreboard fixture={latest} label={view.league === 'Ligue 1' && view.year !== 2019 && latest.sourceRound
      ? `Full time · Round ${latest.sourceRound}` : `Full time · Matchday ${latest.round}`} />
    <FinalMatchMark fixture={latest} club={view.club} position={view.position} />
    <LeagueForecast fixture={latest} club={view.club} />
    <TeamCardReport fixture={latest} />
    <PersonalBookings record={latest.personalDiscipline} when="report" lastGame={latest.round === view.totalRounds} />
    {latest.recovery && latest.recovery.minutes < latest.recovery.planned &&
      <p className="mt-1 text-xs font-semibold">Limited to {latest.recovery.minutes} minutes after {latest.recovery.nation} duty</p>}
  </div>;
  const groupPlan = !readOnly && (view.nextGroupPlan || view.nextTiePlan) &&
    <GroupPlanCard view={view} disabled={disabled} onGroupPlan={onGroupPlan} />;
  const phaseJump = (view.nextGroupPlan || view.nextTiePlan) && view.groupWindows?.length === 8;
  const canPlayToDecision = !readOnly && !activePreparation && view.state === 'playing' && Boolean(onNextDecision);
  const playControls = !readOnly && (!activePreparation || activePreparation.phase === 'ready') && (
    <div data-played-book-actions={book ? '' : undefined} className={`grid w-full gap-2 sm:w-auto ${canPlayToDecision ? 'grid-cols-2' : 'grid-cols-1'} ${book ? 'sticky bottom-[max(env(safe-area-inset-bottom),var(--dukb-consent-height,0px))] z-10 rounded-lg bg-card py-1 sm:static sm:py-0' : ''}`}>
      <Button type="button" className={`${control} min-w-0`} disabled={disabled || !onAdvance} data-game-entry={view.upcomingPokal ? '' : undefined} data-played-league-advance="" onClick={onAdvance}>
        {view.nextOwn?.personalDiscipline?.suspended ? 'Sim matchday' : 'Play matchday'}
      </Button>
      {canPlayToDecision && <Button type="button" className={`${control} min-w-0`} variant="outline" disabled={disabled}
        data-played-league-next-decision="" aria-describedby={nextDecisionDescription} onClick={onNextDecision}>Play to next decision</Button>}
      {onLive && view.nextOwn && <Button type="button" className={`${control} col-span-full border-primary/50 text-primary`}
        variant="outline" disabled={disabled} data-live-kickoff onClick={() => onLive({ kind: 'kickoff', fixture: view.nextOwn!.id })}>
        {view.nextOwn.personalDiscipline?.suspended ? 'Watch 90 minutes' : 'Play 90 minutes'}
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
      {screen === 'Matchday' && !readOnly && !view.roundsPlayed && !view.live && openingMatch}
      {cupPanel && <section ref={panel} aria-label="Next matchday" data-game-entry-panel="" className="space-y-2 rounded-xl border border-border p-3 text-sm">
        {fullTime}
        <div>
          <p className="font-bold">Matchday {view.nextOwn.round} · Bundesliga</p>
          <p className="break-words">{view.nextOwn.home} vs {view.nextOwn.away}</p>
          {view.nextOwn.date && <p className="text-xs text-muted-foreground"><LeagueBookDate date={view.nextOwn.date} /> · Round {view.nextOwn.sourceRound}{view.nextOwn.rescheduled && ' · Rescheduled'}{view.nextOwn.movedForPokal && ' · Moved for the DFB-Pokal'}{view.nextOwn.movedForGroups && ' · Moved for the Champions League'}</p>}
        </div>
        {view.qualifier && (!('date' in view.upcomingPokal) || view.qualifier.day < view.upcomingPokal.date) && <QualifyingPreview game={view.qualifier} />}
        <div data-pokal-next="" className="rounded-lg border border-amber-400/25 bg-amber-400/5 px-3 py-2">
          <p className="font-bold">{view.nextOwn.round === view.upcomingPokal.afterLeague
            ? 'Up next · DFB-Pokal' : 'DFB-Pokal after matchday ' + view.upcomingPokal.afterLeague}</p>
          <p className="break-words">vs {view.upcomingPokal.opponent}</p>
          {'date' in view.upcomingPokal
            ? <time className="text-xs text-muted-foreground" dateTime={view.upcomingPokal.date}>{pokalDateText(view.upcomingPokal)}</time>
            : <p className="text-xs text-muted-foreground">{view.upcomingPokal.round}{view.upcomingPokal.window && ' · ' + view.upcomingPokal.window}</p>}
        </div>
        {view.qualifier && 'date' in view.upcomingPokal && view.qualifier.day > view.upcomingPokal.date && <QualifyingPreview game={view.qualifier} />}
        {playControls}
        {!view.live && <LeagueForecast fixture={view.nextOwn} club={view.club} />}
        {groupPlan}
        <GroupSchedule view={view} />
        <p id={nextDecisionDescription} className="text-xs text-muted-foreground">{phaseJump
          ? 'Play to next decision stops for a key moment, your cup tie or the next Champions League result.'
          : 'Play to next decision stops for a key moment or your cup tie.'}</p>
      </section>}
      {view.year < 2026 && <HistoricalSeasonNote year={view.year} league={view.league} dated={(view.league === 'Bundesliga' || view.league === 'La Liga' || view.league === 'Serie A' || view.league === 'Ligue 1') && !!view.rounds[0]?.matches[0]?.date} />}
      {screen === 'Matchday' && view.coppa && <CoppaBoard view={view} />}
      {screen === 'Matchday' && <DivisionRace view={view} />}
      {screen === 'Matchday' && view.year >= 2026 && !view.roundsPlayed && !view.live && <DivisionRules league={view.league} />}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="League season views">
        {screens.map(option => <Button key={option} type="button" className="min-h-11 px-1" variant={screen === option ? 'default' : 'outline'}
          aria-controls={panelId} aria-pressed={screen === option} onClick={() => {
            if (!book && screen === 'Fixtures' && option !== screen) setFixtureRound(null);
            setScreen(option);
          }}>{option}</Button>)}
      </div>
      <section ref={cupPanel ? undefined : panel} id={panelId} className="space-y-3" aria-label={screen}>
        {screen === 'Fixtures' && dutyCard}
        {screen === 'Fixtures' && readOnly && qualifyingFixtures}
        {screen === 'Fixtures' && <Fixtures view={view} choice={fixtureRound} chooseRound={round => { setFixtureRound(round); onFixtureRound?.(round); }} selected={selectedFixture} selectFixture={setSelectedFixture} />}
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
                {!cupPanel && fullTime}
                {latest && <OtherScores view={view} />}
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
                {view.nextOwn && (!view.upcomingPokal || readOnly || view.state !== 'playing') && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                  {openCall && dutyCard}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold">{(view.league === 'La Liga' || view.league === 'Serie A' || view.league === 'Ligue 1') && view.nextOwn.date ? 'Your game' : 'Matchday'} {view.nextOwn.round}</h3>
                      <p className="break-words text-muted-foreground">{view.nextOwn.home === view.club ? `${view.nextOwn.away} (home)` : `${view.nextOwn.home} (away)`}</p>
                      {view.league === 'Ligue 1' && view.year === 2022 && view.nextOwn.sourceRound === 16 &&
                        <p className="my-1 text-sm font-semibold" data-french-break="">World Cup break. Ligue 1 returns on 28 Dec.</p>}
                      {view.nextOwn.date && <p className="text-xs text-muted-foreground"><LeagueBookDate date={view.nextOwn.date} /> · {view.nextOwn.sourceRound ? `Round ${view.nextOwn.sourceRound}` : 'In-game date'}{view.nextOwn.rescheduled && ' · Rescheduled'}{view.nextOwn.movedForQualifying && ' · Moved for qualifying'}{view.nextOwn.movedForGroups && ' · Moved for the Champions League'}{view.nextOwn.movedForPokal && ' · Moved for the DFB-Pokal'}</p>}
                      <QualifyingPreview game={view.qualifier} />
                      <PersonalBookings record={view.nextOwn.personalDiscipline} when="preview" lastGame={view.nextOwn.round === view.totalRounds} />
                    </div>
                    {!book && !activePreparation && playControls}
                  </div>
                  {view.state === 'playing' && !view.live && <LeagueForecast fixture={view.nextOwn} club={view.club} />}
                  {groupPlan}
                  <GroupSchedule view={view} />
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
                  {!openCall && dutyCard}
                  {onLive && playControls && <p className="text-xs text-muted-foreground">{view.nextOwn.personalDiscipline?.suspended
                    ? 'Watch from the stands or sim the game. Both count toward your ban.'
                    : 'Play 90 minutes to follow the clock and make decisions on the pitch. Watch from the sidelines if you miss selection.'}</p>}
                  {canPlayToDecision && <p id={nextDecisionDescription} className="text-xs text-muted-foreground">{view.duty?.nextDecision
                    ? 'Stops for your next international decision, a key moment or the end of the season.'
                    : phaseJump
                    ? 'Play to next decision stops for a key moment or your next Champions League result.'
                    : view.coppaMatch || view.coppaWaiting ? view.league === 'Ligue 1'
                      ? 'Stops for your next Coupe de France match or an earlier league decision.'
                      : 'Stops for your next Coppa Italia game or an earlier league decision.'
                    : view.copa?.next ? 'Stops for your next Copa del Rey game or an earlier league decision.'
                    : 'Simulates and saves each matchday. Stops for a late chance, a break to defend, a playoff that affects the final table, or the end of the season.'}
                    {cardTotals && ' Also stops when you pick up a ban or serve it.'}</p>}
                </div>}
                {view.copa && <CopaTrail copa={view.copa} />}
                {view.state === 'finished' && !readOnly && view.europeanProgress && <GroupSchedule view={view} />}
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
                  {view.survivalOffer && <section aria-label="Relegation playoff" className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
                    <h3 className="font-bold">Two games to stay up</h3>
                    {view.frenchPlayIns ? <>
                      {view.frenchPlayoffMoved && <p>Your playoff moved so you get two full days off on each side of the cup final.</p>}
                      <p>Travel to {view.survivalOffer.opponent} on {frenchPlayoffDates(view.year, view.frenchPlayoffMoved)?.away}, then host them on {frenchPlayoffDates(view.year, view.frenchPlayoffMoved)?.home}. {survivalAwayGoals(view.year, 'Ligue 1') ? 'Away goals count.' : 'No away goals rule.'}</p>
                      {view.survivalOffer.cupDate && <p className="font-semibold">Your Coupe de France final is on {view.survivalOffer.cupDate}, between the two legs.</p>}
                      <FrenchPlayIns games={view.frenchPlayIns} />
                    </> : <p>You start at home against {view.survivalOffer.opponent}, then travel for the return leg. {view.year < 2021 ? 'Away goals count.' : 'No away goals rule.'}</p>}
                    {view.europeanFinal && <p className="font-semibold">Pick one to play. If you play the playoff, we’ll sim the Champions League final. If you play the final, we’ll sim both playoff legs.</p>}
                    <Button type="button" className={control} disabled={disabled || !onSurvival} data-play-survival
                      onClick={() => onSurvival?.(view.survivalOffer!.fixture)}>Play the first leg</Button>
                    <p className="text-xs text-muted-foreground">Both appearances count toward your season stats. {view.survivalOffer.cupDate ? 'You can also sim both legs and still play the cup final.' : 'Finish season simulates the tie instead.'} Next season has its own club list.</p>
                  </section>}
                  {view.augustRestart && <section aria-label="Champions League restart" data-august-restart={view.augustRestart.stage}
                    className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
                    <h3 className="font-bold">Champions League · August 2020</h3>
                    <p>{view.augustRestart.stage === 1
                      ? 'The remaining second legs are on 7 and 8 August. Away goals still count.'
                      : 'One game in Lisbon. Extra time and penalties if it’s level.'}</p>
                    {view.survivalOffer && <p>Jumping to August will sim both playoff legs.</p>}
                    <Button type="button" className={control} disabled={disabled || !onGroupPlan}
                      onClick={() => onGroupPlan?.({ kind: 'august-restart', fixture: view.augustRestart!.fixture })}>
                      {['Sim the remaining second legs', 'Sim the quarter-final', 'Sim the semi-final'][view.augustRestart.stage - 1]}
                    </Button>
                    <p className="text-xs text-muted-foreground">Reach the final to get a chance to play it. Finish season sims the rest.</p>
                  </section>}
                  {cupOffer}
                  <Button type="button" className={control} disabled={disabled || !onFinish} data-played-league-finish="" onClick={onFinish}>
                    {view.survivalOffer?.cupDate ? 'Sim both legs and go to the final' : 'Finish season'}
                  </Button>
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
        {cardTotals && screen !== 'Fixtures' && <PersonalCardSummary totals={cardTotals} />}
      </section>
      {seasons && <LeagueMeetings view={view} seasons={seasons} />}
      <LeagueHelp roundCount={view.totalRounds} showPreparation={!!preparation} showBook={!!book} showDepth={!!book?.depth} showPromotion={view.league === 'Championship' || !!promotionPanel} showClubEstimates={!!estimates} />
    </section>
  );
}
