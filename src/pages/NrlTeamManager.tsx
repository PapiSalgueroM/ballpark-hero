import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BedDouble, BriefcaseBusiness, ChevronDown, ClipboardList, Radio, Table2, Trophy, Zap } from 'lucide-react';
import { CookieConsent } from '@/components/CookieConsent';
import { GameNav } from '@/components/game/GameNav';
import { GameNavbar } from '@/components/game/GameNavbar';
import { RulesGate } from '@/components/game/RulesGate';
import NrlBoardChallengeNotice from '@/components/nrl-manager/NrlBoardChallengeNotice';
import NrlCareerOffice, { NrlCaretakerOffice } from '@/components/nrl-manager/NrlCareerOffice';
import NrlOriginOffice from '@/components/nrl-manager/NrlOriginOffice';
import NrlJudiciaryReview from '@/components/nrl-manager/NrlJudiciaryReview';
import NrlCareerSlots from '@/components/nrl-manager/NrlCareerSlots';
import NrlMatchTimeline from '@/components/nrl-manager/NrlMatchTimeline';
import { NrlClubIdentity, NrlCustomBadge, useNrlClubName } from '@/components/nrl-manager/NrlClubIdentity';
import NrlCustomClubForm from '@/components/nrl-manager/NrlCustomClubForm';
import GameSeoContent from '@/components/seo/GameSeoContent';
import PageSeo from '@/components/seo/PageSeo';
import { Button } from '@/components/ui/button';
import { resolveContinueSave, type ContinueSave } from '@/data/continueSaves';
import { NRL_SEASONS, type NrlYear } from '@/data/nrlManager2026';
import { nrlSeasonPlan } from '@/data/nrlManagerSeasons';
import { useArrivalTop } from '@/hooks/useArrivalTop';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useNrlSaveMutation } from '@/hooks/useNrlSaveMutation';
import { useRulesGateState } from '@/hooks/useRulesGateState';
import { useSaveFenceWatch } from '@/hooks/useSaveFenceWatch';
import { nrlBoardChallengeStatus } from '@/lib/nrlBoardTarget';
import {
  nrlBench, nrlBenchRotation, nrlCanOpenInterchange, nrlCanPairHalftimeInterchanges, nrlClubOriginAbsences, nrlClubOriginReturning, nrlFitLineup, nrlHalftimeInterchanges, nrlHoldableReserves, nrlIndividualRecoveryOptions, nrlIndividualRecoveryPreview, nrlInjuries,
  nrlActingCaptainPhases, nrlCaptainChallengePreview, nrlCounterPlan, nrlFinalsRace, nrlLadder, nrlLeagueForm, nrlMatchdaySelection, nrlMatchFitness, nrlMinute60FieldGoalAvailable, nrlMinute60Interchanges, nrlMinute60Returns, nrlNextRound, nrlOnFieldCaptain, nrlOpeningCoverOptions,
  nrlLivePhaseScoring,
  nrlQuickInterchangeOptions, nrlQuickInterchangeOutcome, nrlRegularReturnFixture, nrlRegularRounds, nrlReserveGradeRemaining, nrlRetrainingRoles, nrlSavedLineupPreview, nrlStarterOptions, nrlStarterSwaps, nrlUnavailable,
  NRL_BENCH_SIZE, NRL_CAPTAIN_DEFENCE, NRL_CONVERSION_DRILLS_BOOST, NRL_DOMESTIC_SCORING_MODEL, NRL_HALFTIME_TALKS, NRL_MAX_BENCH_USED, NRL_RESERVE_GRADE_ROUNDS, NRL_ROLES,
  type NrlAction, type NrlAttackPlan, type NrlCoachRole, type NrlFixture, type NrlGoldenPointApproach, type NrlHalftimeTalk, type NrlKickingPlan, type NrlLatePenaltyApproach, type NrlLiveHalf, type NrlManagerState, type NrlMatchResult, type NrlNextRound, type NrlQuickInterchange, type NrlRole, type NrlTactic,
} from '@/lib/nrlManager';
import {
  createNrlCareer, createNrlCustomCareer, isNrlNamedPlayer, loadNrlOpeningMatchdayCareer, loadNrlPerthSigningsCareer,
  nrlCanReviewTickets, nrlHomeGateReport, nrlSavedMatchPlanPreview, nrlScheduledRotationOptions, nrlTicketReviewRound,
  nrlAcademyOffer, nrlAcademyReports, nrlAttackPlanPreview, nrlCounterPlanPreview, nrlDevelopmentAssistantProgress, nrlLiveAttackPlans, nrlLivePlanPreview, nrlOppositionReport, nrlOriginRestOptions, nrlPositionTraining,
  nrlAwayRecoveryBonus, nrlAwayRecoveryQuote, nrlBoardPathwaysQuote, nrlCoachTactics, nrlContractApproach, nrlIndividualSkillWorkOptions, nrlIndividualSkillWorkProgress, nrlIntensiveBye, nrlIntensiveMatch, nrlPhysioQuote, nrlPositionTrainingCandidates, nrlReserveCoachQuote, nrlReserveGradeCandidates, nrlRivalSquad,
  nrlPastLadders, nrlSelectionPromise, nrlSelectionPromiseTerms, nrlSponsorRefusal, nrlTicketPricingRefusal, nrlWorldCupAppointmentAvailable,
  NRL_DEVELOPMENT_ASSISTANT, NRL_FAST_FORWARD_ROUNDS, NRL_POSITION_TRAINING_ROUNDS, NRL_SAVE_MAX_CHARS, NRL_SHORTLIST_LIMIT, NRL_SKILL_WORK_APPEARANCES, reduceNrlCareer, runNrlFastForward,
  type NrlCareerAction, type NrlCareerState, type NrlFastForwardRequest, type NrlFastForwardStop,
} from '@/lib/nrlCareer';
import { judiciaryNeedsResponse, nrlJudiciaryBans, nrlJudiciaryCase } from '@/lib/nrlJudiciary';
import { nrlLeagueFixtures, nrlLeagueLeaders, nrlLeagueMatch } from '@/lib/nrlLeagueBook';
import { nrlScorePoints, nrlScoringLeaders, nrlSquadSeasonStats, nrlTryLeaders, type NrlSquadStatsScope } from '@/lib/nrlPlayerScoring';
import {
  NRL_SAVE_ENTRY, captureNrlSeasonCheckpoint, keepNrlSeasonCheckpoint, nrlSeasonCanCredit, readNrlReplayCutoff, readNrlSaveSlot, writeNrlSaveSlot,
} from '@/lib/nrlSaveSlots';
import { saveFence, type FenceWrite } from '@/lib/saveFence';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { holdPendingSave } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
import { NRL_WORLD_CUP_STAGES } from '@/lib/nrlWorldCupSave';
import { nrlClubName, type NrlCustomClub } from '@/lib/nrlClubIdentity';

const SLUG = 'nrl-team-manager';
const loadWorldCup = () => import('@/components/nrl-manager/NrlWorldCup');
const YEARS = [2026, 2027] as const;
const goldenPointMethods = { tries: 'a try', penalties: 'a penalty goal', longFieldGoals: 'a two-point field goal', fieldGoals: 'a field goal' };
const goldenPointApproaches: { id: NrlGoldenPointApproach; label: string; description: string }[] = [
  { id: 'standard', label: 'Play standard', description: 'Use your usual extra-time approach.' },
  { id: 'chase', label: 'Chase the win', description: 'Open the game up. Either side is more likely to score.' },
  { id: 'protect', label: 'Protect the draw', description: 'Keep the game tight. Both sides are less likely to score.' },
];
const PANELS = [
  { id: 'match', label: 'Match centre', Icon: Radio },
  { id: 'squad', label: 'Squad', Icon: ClipboardList },
  { id: 'ladder', label: 'Ladder', Icon: Table2 },
  { id: 'office', label: 'Club office', Icon: BriefcaseBusiness },
] as const;
type Panel = typeof PANELS[number]['id'];
const OFFICE_SCREENS = [
  { id: 'contracts', label: 'Contracts' },
  { id: 'recruitment', label: 'Recruitment' },
  { id: 'academy', label: 'Academy' },
  { id: 'finances', label: 'Finances' },
  { id: 'history', label: 'Season review' },
] as const;
type OfficeScreen = typeof OFFICE_SCREENS[number]['id'];

const tactics: { id: NrlTactic; label: string; description: string }[] = [
  { id: 'balanced', label: 'Balanced', description: 'Keep your attack and defence even.' },
  { id: 'attack', label: 'Attack', description: 'Chase tries and risk leaving gaps.' },
  { id: 'defense', label: 'Defence', description: 'Protect your line and create fewer chances.' },
];
const kickingPlans = {
  mixed: { label: 'Mixed kicks', description: 'Use your usual mix of long and contestable kicks.' },
  territory: { label: 'Kick long', description: 'Pin the opposition deeper. Both sides have a slightly lower chance of scoring tries.' },
  contest: { label: 'Contest kicks', description: 'Put kicks up for your chasers to win. Both sides have a slightly higher chance of scoring tries.' },
} satisfies Record<NrlKickingPlan, { label: string; description: string }>;
const kickingPlanChoices = ['mixed', 'territory', 'contest'] as const;
const halftimeTalkLabels: Record<NrlHalftimeTalk, string> = {
  reinforceBasics: 'Reinforce the basics',
  liftTempo: 'Lift the tempo',
};
const halftimeTalkChoices = ['reinforceBasics', 'liftTempo'] as const;
const attackPlanChoices: readonly { id: NrlAttackPlan; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'middle', label: 'Through the middle' },
  { id: 'wide', label: 'Shift wide' },
  { id: 'wideLeft', label: 'Attack left' },
  { id: 'wideRight', label: 'Attack right' },
  { id: 'counter', label: 'Counter opponent' },
];
const attackPlanLabel = (plan: NrlAttackPlan) => attackPlanChoices.find(choice => choice.id === plan)?.label ?? 'Standard';
const opponentStyleLabel = { middle: 'Pressures the middle', edges: 'Plays to the edges' };
const counterPlanLabel = { middle: 'Shift wide to avoid middle pressure.', edges: 'Protect the edges and commit less to attack.' };
const counterPlanResult = { middle: 'Shifted wide against middle pressure.', edges: 'Protected the edges against wide play.' };
const coachTacticNote = (role: NrlCoachRole | undefined, bonus: number, tactic: NrlTactic) => role === tactic
  ? ` Your assistant adds +${bonus} ${role === 'attack' ? 'attack' : 'defence'} rating.` : '';

function ClubChooser({ year, onYear, onStart, disabled, loading, loadFailed }: {
  year: NrlYear; onYear: (year: NrlYear) => void;
  onStart: (clubId: string, boardChallenge: boolean, openingNames: boolean, judiciary: boolean, custom?: NrlCustomClub) => void;
  disabled: boolean; loading: boolean; loadFailed: boolean;
}) {
  const [boardChallenge, setBoardChallenge] = useState(false);
  const [openingNames, setOpeningNames] = useState(false);
  const [judiciary, setJudiciary] = useState(false);
  const [reloadUnavailable, setReloadUnavailable] = useState(false);
  const competition = NRL_SEASONS[year];
  const rosterLabel = year === 2026 ? '2026 matchday names' : 'Perth Bears signings';
  return (
    <section aria-labelledby="nrl-choose-club" className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-bold">Choose a season</h2>
        <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Starting season">
          {YEARS.map(option => (
            <Button key={option} type="button" size="lg" variant={year === option ? 'default' : 'outline'}
              aria-pressed={year === option} disabled={disabled}
              onClick={() => { if (year !== option) setOpeningNames(false); onYear(option); }} className="h-auto min-h-12 flex-col gap-0 whitespace-normal px-2 py-2">
              <span className="text-base font-bold">{option}</span>
              <span className="text-xs">{option === 2027 ? 'Perth Bears debut' : '17 clubs'}</span>
            </Button>
          ))}
        </div>
        <label className="mt-3 flex min-h-11 items-start gap-2 rounded-lg border border-border bg-background p-2 text-sm">
          <input type="checkbox" checked={openingNames} disabled={disabled} onChange={event => {
            setOpeningNames(event.target.checked);
            if (event.target.checked) setJudiciary(false);
          }}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
          <span>
            <span className="block font-semibold">{year === 2026 ? '2026 opening matchday names' : 'Perth Bears confirmed signings'}</span>
            <span className="block text-muted-foreground">{year === 2026
              ? 'Start each club with 19 verified names and opening ages, plus 11 generated players. Ratings, wages and contracts are simulated. Halves who won their position at the 2024 or 2025 Dally M Awards start at least as high as the top quarter of club strength ratings.'
              : 'Start as Perth with 27 confirmed signings and three generated players. Ages, ratings, contracts and the draw are simulated. Other clubs use generated squads.'}</span>
          </span>
        </label>
        <label className="mt-3 flex min-h-11 items-start gap-2 rounded-lg border border-border bg-background p-2 text-sm">
          <input type="checkbox" checked={judiciary} disabled={disabled || openingNames} onChange={event => setJudiciary(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
          <span>
            <span className="block font-semibold">Judiciary challenge</span>
            <span className="block text-muted-foreground">Generated squads only. Choose an early plea or hearing if a fictional club player is charged after a match.</span>
          </span>
        </label>
        <label className="mt-3 flex min-h-11 items-start gap-2 rounded-lg border border-border bg-background p-2 text-sm">
          <input type="checkbox" checked={boardChallenge} disabled={disabled} onChange={event => setBoardChallenge(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
          <span>
            <span className="block font-semibold">Board challenge</span>
            <span className="block text-muted-foreground">Miss two targets in a row at one club and you must move after finals. A premiership clears the warning.</span>
          </span>
        </label>
      </div>
      <NrlCustomClubForm year={year} disabled={disabled}
        onStart={club => onStart(club.slotId, boardChallenge, false, judiciary, club)} />
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h2 id="nrl-choose-club" className="text-xl font-display font-bold">Choose your club</h2>
        <p className="text-sm text-muted-foreground">{competition.clubs.length} clubs · {competition.draw.length} rounds</p>
      </div>
      {loading && <p role="status" className="text-sm">Loading the {rosterLabel}...</p>}
      {loadFailed && openingNames && (
        <div role="alert" className="rounded-xl border border-border bg-card p-3 text-sm">
          Could not load the {rosterLabel}. Clear the option to start with a generated squad.
          <button type="button" className="ml-2 min-h-11 font-bold underline" disabled={disabled}
            onClick={() => { if (!reloadToRetryChunk()) setReloadUnavailable(true); }}>Reload to try names again</button>
          {reloadUnavailable && <p>Reconnect or finish saving in this tab, then try reloading again.</p>}
        </div>
      )}
      <div data-nrl-club-grid="" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {competition.clubs.map(club => (
          <button key={club.id} type="button" disabled={disabled} data-nrl-club={club.id}
            aria-label={`Manage ${club.name}`} onClick={() => onStart(club.id, boardChallenge, openingNames && (year === 2026 || club.id === 'bears'), judiciary)}
            className="group flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
            <span className="text-sm font-bold leading-snug sm:text-base">{club.name}</span>
            <span className="mt-2 flex w-full items-center justify-between gap-1 text-xs text-muted-foreground">
              Rating {club.strength}<ArrowRight size={15} aria-hidden="true" className="shrink-0 text-primary" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

type FixtureScore = Pick<NrlMatchResult, 'round' | 'homeId' | 'awayId' | 'homeScore' | 'awayScore'>;

function scoreLine(result: FixtureScore, year: number, shortName: ReturnType<typeof useNrlClubName>) {
  return `${shortName(year, result.homeId)} ${result.homeScore}–${result.awayScore} ${shortName(year, result.awayId)}`;
}

function LiveAttackPlanPicker({ id, label, plans, value, onChange, disabled, preview }: {
  id: string; label: string; plans: readonly NrlAttackPlan[]; value: NrlAttackPlan;
  onChange: (plan: NrlAttackPlan) => void; disabled: boolean; preview: ReturnType<typeof nrlLivePlanPreview>;
}) {
  if (plans.length === 0) return null;
  return (
    <div className="mt-3 max-w-xs space-y-1 text-sm">
      <label htmlFor={id} className="block font-semibold">{label}</label>
      <select id={id} value={value} aria-describedby={`${id}-help`}
        onChange={event => onChange(event.target.value as NrlAttackPlan)} disabled={disabled}
        className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {attackPlanChoices.filter(choice => plans.includes(choice.id)).map(choice => (
          <option key={choice.id} value={choice.id}>{choice.label}</option>
        ))}
      </select>
      <div id={`${id}-help`} role="status" aria-label={`${label} preview`} className="text-muted-foreground">
        {preview ? (
          <>
            <p className="flex flex-wrap gap-x-3 font-semibold tabular-nums">
              <span>Attack {edgeNumber.format(preview.attackEdge)} ({edgeNumber.format(preview.attackChange)})</span>
              <span>Defence {edgeNumber.format(preview.defenseEdge)} ({edgeNumber.format(preview.defenseChange)})</span>
            </p>
            <p className="text-xs">Regulation ratings. Changes in brackets compare with keeping your current setup.</p>
          </>
        ) : <p className="text-xs">The ratings preview needs opponent ratings for all starting positions.</p>}
      </div>
    </div>
  );
}

function LiveMatchTimeline({ live, season }: { live: NrlLiveHalf; season: NrlManagerState }) {
  const shortName = useNrlClubName();
  const { fixture, minute60, goldenPoint } = live;
  const { year, squad, lineup } = season;
  const name = (id: string) => squad.find(player => player.id === id)?.name;
  const finish = goldenPoint?.finish;
  const half = minute60 ?? (finish?.type === 'finishLive' ? finish : undefined);
  const pairs = [half?.interchange, half?.secondInterchange].filter(pair => pair !== undefined);
  const options = pairs.length ? nrlHalftimeInterchanges(season) : [];
  const changes = pairs.flatMap(({ starterId, reserveId }) => {
    const choice = options.find(option => option.starterId === starterId && option.reserveId === reserveId);
    const starter = name(starterId), reserve = name(reserveId);
    return choice && reserve && starter
      ? [`${reserve} ${choice.enteredAtHalf ? 'came on' : 'stayed on'} for ${starter} at half time.`] : [];
  });
  if (finish?.type === 'finishMinute60') {
    const returning = pairs.find(pair => pair.starterId === finish.returnStarterId);
    if (returning) {
      const starter = name(returning.starterId), reserve = name(returning.reserveId);
      if (starter && reserve) changes.push(`${starter} returned for ${reserve} at 60 minutes.`);
    } else if (finish.reserveId) {
      const reserve = squad.find(player => player.id === finish.reserveId);
      const starter = reserve && name(lineup[finish.reserveRole ?? reserve.role]);
      if (reserve && starter) changes.push(`${reserve.name} came on for ${starter} at 60 minutes.`);
    }
  }
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2">
      <NrlMatchTimeline home={shortName(year, fixture.homeId)} away={shortName(year, fixture.awayId)}
        phases={nrlLivePhaseScoring(live)} changes={changes} />
    </div>
  );
}

function LiveHalftime({ live, career, title, onAction, disabled, coachRole, coachBonus }: {
  live: NrlLiveHalf; career: NrlCareerState; title: string;
  onAction: (action: NrlAction) => void; disabled: boolean; coachRole?: NrlCoachRole; coachBonus: number;
}) {
  const { season } = career;
  const shortName = useNrlClubName();
  const { year, tactic: openingTactic, squad } = season;
  const [tactic, setTactic] = useState(openingTactic);
  const currentPlan = season.attackPlan ?? 'standard';
  const [attackPlan, setAttackPlan] = useState<NrlAttackPlan>(currentPlan);
  const plans = nrlLiveAttackPlans(career);
  const injured = live.halftimeInjury && squad.find(player => player.id === live.halftimeInjury?.playerId);
  const options = nrlHalftimeInterchanges(season);
  const replacements = injured ? options.filter(option => option.starterId === injured.id) : options;
  const [reserveId, setReserveId] = useState(injured ? replacements[0]?.reserveId ?? '' : '');
  const [secondReserveId, setSecondReserveId] = useState('');
  const [talk, setTalk] = useState<NrlHalftimeTalk>();
  const talkEffect = talk && NRL_HALFTIME_TALKS[talk];
  const { fixture, homeScoring, awayScoring } = live;
  const sides = [[fixture.homeId, homeScoring], [fixture.awayId, awayScoring]] as const;
  const chosen = replacements.find(option => option.reserveId === reserveId);
  const { kickerId, backupKickerId } = season;
  const secondOptions = chosen ? options.filter(option => nrlCanPairHalftimeInterchanges(season, chosen, option)) : [];
  const second = secondOptions.find(option => option.reserveId === secondReserveId);
  const heldName = live.heldReserveId && squad.find(player => player.id === live.heldReserveId)?.name;
  const flexible = season.openInterchange && !heldName && options.some(option => option.enteredAtHalf);
  const name = (id: string) => squad.find(player => player.id === id)?.name;
  const halfChoices = {
    year, round: fixture.round, tactic, talk,
    ...(plans.includes(attackPlan) && attackPlan !== currentPlan && { attackPlan }),
    interchange: chosen && { starterId: chosen.starterId, reserveId: chosen.reserveId },
    secondInterchange: second && { starterId: second.starterId, reserveId: second.reserveId },
  };
  const preview = nrlLivePlanPreview(career, { type: 'finishLive', ...halfChoices });
  const kickerHandoff = backupKickerId && [chosen, second].some(option => option?.starterId === kickerId);
  return (
    <section className="space-y-4" aria-labelledby="nrl-halftime">
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950 p-4 text-emerald-50 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-200">{title}</p>
        <h2 id="nrl-halftime" className="mt-2 font-display text-2xl font-black">Half time</h2>
        {season.kickingPlan && <p className="mt-1 text-sm text-emerald-100">Last-tackle kicks: {kickingPlans[season.kickingPlan].label}.</p>}
        <ul className="mt-3 grid grid-cols-2 gap-3" aria-label="First-half score" data-nrl-halftime>
          {sides.map(([id, scoring]) => (
            <li key={id} className="min-w-0 rounded-xl bg-black/20 p-3">
              <p className="break-words text-sm font-semibold">{shortName(year, id)}</p>
              <strong className="block font-display text-3xl tabular-nums">{nrlScorePoints(scoring)}</strong>
            </li>
          ))}
        </ul>
      </div>
      <LiveMatchTimeline live={live} season={season} />
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-bold">Second-half tactic</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Second-half tactic">
          {tactics.map(option => (
            <Button key={option.id} type="button" size="lg" className="px-3"
              variant={tactic === option.id ? 'default' : 'outline'} disabled={disabled}
              aria-pressed={tactic === option.id} onClick={() => setTactic(option.id)}>
              {option.id === openingTactic ? `Keep ${option.label.toLowerCase()}` : option.label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{tactics.find(option => option.id === tactic)?.description}{coachTacticNote(coachRole, coachBonus, tactic)}</p>
        <LiveAttackPlanPicker id="nrl-halftime-attack-plan" label="Second-half attack plan" plans={plans}
          value={attackPlan} onChange={setAttackPlan} disabled={disabled} preview={preview} />
        {season.preparation === 'defensiveDrills' && <p className="mt-2 text-sm">Defensive drills apply through the second half.</p>}
        {season.preparation === 'goalKickingDrills' && <p className="mt-2 text-sm">Goal-kicking drills apply through the second half.</p>}
      </div>
      {replacements.length > 0 ? (
        <details className="group rounded-xl border border-border bg-card px-4" open={injured ? true : undefined}>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span>{injured ? 'Halftime injury cover' : chosen ? `${name(chosen.reserveId)} ${chosen.enteredAtHalf ? 'comes on' : 'stays on'}` : heldName || flexible ? 'Halftime interchange' : 'Keep a reserve on'}</span>
            <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="pb-4">
            {injured && <p className="text-sm">{injured.name} came off with a knock.</p>}
            <label htmlFor="nrl-half-reserve" className="sr-only">{injured ? 'Injury replacement' : 'Reserve to finish the match'}</label>
            <select id="nrl-half-reserve" className="mt-2 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={reserveId} disabled={disabled} onChange={event => {
                const id = event.target.value;
                setReserveId(id);
                const next = replacements.find(option => option.reserveId === id);
                if (!next || (second && !nrlCanPairHalftimeInterchanges(season, next, second))) setSecondReserveId('');
              }}>
              {!injured && <option value="">{heldName ? 'Keep held reserve on the bench' : flexible ? 'Leave the open place unused' : 'Automatic rotation'}</option>}
              {replacements.map(option => <option key={option.reserveId} value={option.reserveId}>{option.enteredAtHalf && 'Bring on '}{name(option.reserveId)} · {option.role}</option>)}
            </select>
            {!injured && <p className="mt-2 text-sm text-muted-foreground">{heldName
              ? `${heldName} sat out the first half. Bring them on now or keep them for the 60-minute pause. You can also keep a rotating reserve on at another position.`
              : flexible ? 'Bring on one unused reserve now or save the place for 60 minutes. You can also keep a rotating reserve on.'
                : 'Choose up to two reserves already in the rotation to finish.'}{' '}
              Play to 60 minutes to reconsider a halftime change.
            </p>}
            {secondOptions.length > 0 && (
              <label className="mt-3 block text-sm font-semibold" htmlFor="nrl-half-second-reserve">
                Second reserve to finish the match
                <select id="nrl-half-second-reserve" className="mt-1 block min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={secondReserveId} disabled={disabled} onChange={event => setSecondReserveId(event.target.value)}>
                  <option value="">No second change</option>
                  {secondOptions.map(option => <option key={option.reserveId} value={option.reserveId}>{option.enteredAtHalf && 'Bring on '}{name(option.reserveId)} · {option.role}</option>)}
                </select>
              </label>
            )}
            {[chosen, second].map(change => change && <p key={change.reserveId} className="mt-1 text-sm" data-nrl-halftime-choice>
              {name(change.reserveId)} {change.enteredAtHalf ? 'comes on for the second half.' : 'finishes the match.'} {name(change.starterId)} stays off.
            </p>)}
            {kickerHandoff && <p className="mt-1 text-sm font-semibold">{name(backupKickerId)} takes over the goal kicking.</p>}
          </div>
        </details>
      ) : (
        <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
          The only rotating reserve covers the goal kicker’s position. Automatic rotation keeps the kicker available for the finish.
        </p>
      )}
      <fieldset className="min-w-0 rounded-xl border border-border bg-card px-4 pb-4" aria-describedby="nrl-halftime-talk-effect">
        <legend className="px-1 font-bold">Half-time team talk</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="lg" variant={talk === undefined ? 'default' : 'outline'} disabled={disabled}
            aria-pressed={talk === undefined} onClick={() => setTalk(undefined)}>No team talk</Button>
          {halftimeTalkChoices.map(choice => (
            <Button key={choice} type="button" size="lg" variant={talk === choice ? 'default' : 'outline'} disabled={disabled}
              aria-pressed={talk === choice} onClick={() => setTalk(choice)}>{halftimeTalkLabels[choice]}</Button>
          ))}
        </div>
        <p id="nrl-halftime-talk-effect" className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {talkEffect ? `Second-half regulation: ${talkEffect.attack > 0 ? '+' : ''}${talkEffect.attack} attack, ${talkEffect.defense > 0 ? '+' : ''}${talkEffect.defense} defence.`
            : 'Keep your current ratings or choose a small second-half trade-off.'}
        </p>
      </fieldset>
      {!fixture.finalsRound && <p className="text-sm text-muted-foreground">If scores are level at 80 minutes, you can choose your golden-point approach.</p>}
      <Button type="button" size="lg" className="w-full" disabled={disabled}
        onClick={() => onAction({ type: 'finishLive', ...halfChoices, pauseForGoldenPoint: true })}>
        Play second half <ArrowRight aria-hidden="true" />
      </Button>
      <Button type="button" size="lg" variant="outline" className="w-full" disabled={disabled}
        onClick={() => onAction({ type: 'reachMinute60', ...halfChoices })}>
        Play to 60 minutes
      </Button>
    </section>
  );
}

function LiveMinute60({ live, career, onAction, disabled }: {
  live: NrlLiveHalf; career: NrlCareerState; onAction: (action: NrlAction) => void; disabled: boolean;
}) {
  const { season } = career;
  const shortName = useNrlClubName();
  const stage = live.minute60!;
  const [tactic, setTactic] = useState(stage.tactic);
  const [lateChoice, setLateChoice] = useState('');
  const [fieldGoal, setFieldGoal] = useState(false);
  const openingPenalty = season.penaltyTap ? 'tap' : 'goal';
  const [latePenaltyApproach, setLatePenaltyApproach] = useState<NrlLatePenaltyApproach>(openingPenalty);
  const currentPlan = stage.attackPlan ?? season.attackPlan ?? 'standard';
  const [attackPlan, setAttackPlan] = useState<NrlAttackPlan>(currentPlan);
  const plans = nrlLiveAttackPlans(career);
  const { year, squad } = season;
  const canSetUpKick = nrlMinute60FieldGoalAvailable(season);
  const lateOptions = nrlMinute60Interchanges(season);
  const returns = nrlMinute60Returns(season);
  const held = returns.length === 0 && lateOptions.length === 1 && lateOptions[0].reserveId === live.heldReserveId ? lateOptions[0] : undefined;
  const names = new Map(squad.map(player => [player.id, player.name]));
  const primaryRoles = new Map(squad.map(player => [player.id, player.role]));
  const optionValue = ({ reserveId, role }: typeof lateOptions[number]) => primaryRoles.get(reserveId) === role ? reserveId : reserveId + ':' + role;
  const returnValue = ({ starterId }: typeof returns[number]) => 'return:' + starterId;
  const selected = lateOptions.find(option => optionValue(option) === lateChoice);
  const returning = returns.find(option => returnValue(option) === lateChoice);
  const backupKicker = selected?.starterId === season.kickerId && season.backupKickerId && names.get(season.backupKickerId);
  const remainsKicker = returning?.starterId === season.kickerId && season.backupKickerId && names.get(season.backupKickerId);
  const { fixture } = live;
  const sides = [[fixture.homeId, stage.homeScoring], [fixture.awayId, stage.awayScoring]] as const;
  const closeChoice = {
    type: 'finishMinute60', year, round: fixture.round, tactic, reserveId: selected?.reserveId,
    ...(selected && primaryRoles.get(selected.reserveId) !== selected.role && { reserveRole: selected.role }),
    ...(returning && { returnStarterId: returning.starterId }),
    ...(plans.includes(attackPlan) && attackPlan !== currentPlan && { attackPlan }),
    ...(canSetUpKick && fieldGoal && { fieldGoalPlan: true as const }),
    ...(!fixture.finalsRound && latePenaltyApproach !== openingPenalty && { latePenaltyApproach }),
  } as const;
  const preview = nrlLivePlanPreview(career, closeChoice);
  return (
    <section className="space-y-4" aria-labelledby="nrl-minute60">
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950 p-4 text-emerald-50 sm:p-6">
        <h2 id="nrl-minute60" className="font-display text-2xl font-black">60 minutes</h2>
        {season.kickingPlan && <p className="mt-1 text-sm text-emerald-100">Last-tackle kicks: {kickingPlans[season.kickingPlan].label}.</p>}
        <ul className="mt-3 grid grid-cols-2 gap-3" aria-label="Score after 60 minutes">
          {sides.map(([clubId, scoring]) => (
            <li key={clubId} className="min-w-0 rounded-xl bg-black/20 p-3">
              <p className="break-words text-sm font-semibold">{shortName(year, clubId)}</p>
              <strong className="block font-display text-3xl tabular-nums">{nrlScorePoints(scoring)}</strong>
            </li>
          ))}
        </ul>
      </div>
      <LiveMatchTimeline live={live} season={season} />
      <fieldset className="min-w-0 rounded-xl border border-border bg-card px-4 pb-4">
        <legend className="px-1 font-bold">Closing tactic</legend>
        <p className="mt-2 text-sm text-muted-foreground">{fixture.finalsRound
          ? 'Keep your plan or change it for the final 20 minutes and any extra time.'
          : 'Keep or change your plan for the final 20 minutes. If scores are level, choose a golden-point approach at 80 minutes.'}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {tactics.map(option => (
            <Button key={option.id} type="button" size="lg" className="px-3" disabled={disabled}
              variant={tactic === option.id ? 'default' : 'outline'} aria-pressed={tactic === option.id}
              onClick={() => setTactic(option.id)}>{option.label}</Button>
          ))}
        </div>
        <LiveAttackPlanPicker id="nrl-closing-attack-plan" label="Closing attack plan" plans={plans}
          value={attackPlan} onChange={setAttackPlan} disabled={disabled} preview={preview} />
        {!fixture.finalsRound && (
          <div className="mt-3 space-y-1 text-sm" data-nrl-late-penalty>
            <label htmlFor="nrl-late-penalty" className="block font-semibold">Final-20 penalty approach</label>
            <select id="nrl-late-penalty" value={latePenaltyApproach} disabled={disabled}
              className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onChange={event => setLatePenaltyApproach(event.target.value as NrlLatePenaltyApproach)}>
              <option value="goal">Take two points</option>
              <option value="tap">Tap for a try</option>
            </select>
            <p className="text-muted-foreground">Bank two or take a chance at four or six if a kickable penalty comes up in the final 20 minutes.</p>
          </div>
        )}
        {season.preparation === 'goalKickingDrills' && <p className="mt-2 text-sm">Goal-kicking drills still apply.</p>}
      </fieldset>
      {(lateOptions.length > 0 || returns.length > 0) && (
        <fieldset className="min-w-0 rounded-xl border border-border bg-card px-4 pb-3">
          <legend className="px-1 font-bold">Late interchange</legend>
          {held ? (
            <>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={lateChoice === optionValue(held)} disabled={disabled}
                  onChange={event => setLateChoice(event.target.checked ? optionValue(held) : '')} />
                Bring on {names.get(held.reserveId)}
              </label>
              <p className="text-sm text-muted-foreground">{names.get(held.reserveId)} can replace {names.get(held.starterId)} at {held.role} for the rest of the match.</p>
            </>
          ) : (
            <div className="mt-2 space-y-1 text-sm">
              <label htmlFor="nrl-late-reserve" className="block font-semibold">{returns.length ? 'Late interchange choice' : 'Reserve to bring on'}</label>
              <select id="nrl-late-reserve" value={lateChoice} disabled={disabled} onChange={event => setLateChoice(event.target.value)}
                className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">Keep the current side</option>
                {lateOptions.map(option => {
                  const { starterId, reserveId: id, role } = option;
                  const value = optionValue(option);
                  return <option key={value} value={value}>
                    {names.get(id)} for {names.get(starterId)} ({role}){value !== id && ' · Trained cover'}
                  </option>;
                })}
                {returns.map(option => <option key={returnValue(option)} value={returnValue(option)}>
                  Return {names.get(option.starterId)} for {names.get(option.reserveId)} ({option.role})
                </option>)}
              </select>
            </div>
          )}
          {backupKicker && <p className="mt-2 text-sm" role="status">{backupKicker} takes over the goal kicking for the rest of the match.</p>}
          {remainsKicker && <p className="mt-2 text-sm" role="status">{remainsKicker} keeps the goal-kicking duties.</p>}
        </fieldset>
      )}
      {canSetUpKick && (
        <fieldset className="min-w-0 rounded-xl border border-border bg-card px-4 pb-3" data-nrl-late-field-goal>
          <legend className="px-1 font-bold">Late scoring plan</legend>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={fieldGoal} disabled={disabled} onChange={event => setFieldGoal(event.target.checked)} />
            Set up a field goal
          </label>
          <p className="text-sm text-muted-foreground">Trade a little late try threat for a better chance at a field goal if the score stays close in regulation.</p>
        </fieldset>
      )}
      <Button type="button" size="lg" className="w-full" disabled={disabled}
        onClick={() => onAction({ ...closeChoice, pauseForGoldenPoint: true })}>
        Play final 20 minutes <ArrowRight aria-hidden="true" />
      </Button>
    </section>
  );
}

const edgeNumber = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const matchupRating = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 });
const aud = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
const formLabels = { W: 'Win', D: 'Draw', L: 'Loss' };

function AttackPlan({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => void; disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { season, legacySeason } = career;
  const { year, clubId, round, attackPlan } = season;
  const preview = expanded ? nrlAttackPlanPreview(career) : null;
  const counter = expanded ? nrlCounterPlanPreview(career) : null;
  return (
    <details className="group mt-3 border-t border-border" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>Attack plan{attackPlan && `: ${attackPlanLabel(attackPlan)}`}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {expanded && (preview || counter ? (
        <>
          {preview && <p className="text-xs text-muted-foreground">The middle uses props, hooker and lock. Shift wide uses both edges. Attack left and right match your wing and centre against the rival’s opposite edge. These plans cost 2 defence.</p>}
          {counter && <p className="mt-2 text-xs text-muted-foreground">Simulated opponent style: {opponentStyleLabel[counter.style]}. {counterPlanLabel[counter.style]}</p>}
          <div className="mt-2 grid gap-2 sm:grid-cols-2" role="group" aria-label="Match attack plan">
            {attackPlanChoices.map(({ id, label }) => {
              const adjustment = id === 'standard' ? null : id === 'counter' ? counter : preview?.[id];
              if (id !== 'standard' && !adjustment) return null;
              return (
                <Button key={id} type="button" size="lg" variant={(attackPlan ?? 'standard') === id ? 'default' : 'outline'}
                  className="h-auto min-h-11 flex-wrap justify-start gap-x-2 gap-y-0.5 whitespace-normal px-3 py-2 text-left"
                  aria-pressed={(attackPlan ?? 'standard') === id} disabled={disabled}
                  onClick={() => onAction({ type: 'setAttackPlan', attackPlan: id, year, clubId, round })}>
                  <span>{label}</span>
                  {adjustment && <span className="flex flex-wrap gap-x-2 text-xs tabular-nums">
                    <span>Attack {edgeNumber.format(adjustment.attack)}</span>
                    <span>Defence {edgeNumber.format(adjustment.defense)}</span>
                  </span>}
                </Button>
              );
            })}
          </div>
        </>
      ) : <p className="text-xs text-muted-foreground">{legacySeason
        ? 'Attack plans unlock after the imported season.'
        : 'Attack plans need saved opponent ratings for all starting positions.'}</p>)}
    </details>
  );
}

const captainChallengeClues = {
  'ball-first': 'thought the ball was loose before the contact.',
  'contact-first': 'saw a hand on the ball in the tackle.',
  obscured: 'had a blocked view of how the ball came loose.',
};
const captainChallengeResults = {
  overturned: 'Challenge successful. The Bunker ruled a rival knock-on. Your scrum replaces the opposition penalty.',
  upheld: 'Challenge unsuccessful. The penalty stands and your side loses its challenge.',
  inconclusive: 'The replay was inconclusive. The penalty stands and your side retains its challenge.',
};

function LiveCaptainChallenge({ live, season, onAction, disabled }: {
  live: NrlLiveHalf; season: NrlManagerState; onAction: (action: NrlAction) => void; disabled: boolean;
}) {
  const { year, clubId, round } = season;
  const { captainId, clue } = nrlCaptainChallengePreview(season)!;
  const captain = season.squad.find(player => player.id === captainId)?.name ?? 'Your captain';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <section className="space-y-4" aria-labelledby="nrl-captain-challenge" data-nrl-captain-challenge>
      <div className="space-y-2 rounded-2xl border border-emerald-500/35 bg-emerald-950 p-4 text-emerald-50 sm:p-6">
        <h2 ref={heading} id="nrl-captain-challenge" tabIndex={-1} className="font-display text-2xl font-black">Captain’s challenge</h2>
        <p className="text-sm">The referee has penalised your side for a strip. The opposition are lining up a penalty goal.</p>
        <p className="text-sm">{captain} {captainChallengeClues[clue]}</p>
        <p className="text-sm text-emerald-100">Decide before the restart. If the Bunker confirms the ruling, your side loses its challenge.</p>
      </div>
      <LiveMatchTimeline live={live} season={season} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="button" size="lg" disabled={disabled}
          onClick={() => onAction({ type: 'resolveCaptainChallenge', year, clubId, round, decision: 'challenge' })}>Challenge ruling</Button>
        <Button type="button" size="lg" variant="outline" disabled={disabled}
          onClick={() => onAction({ type: 'resolveCaptainChallenge', year, clubId, round, decision: 'accept' })}>Accept penalty</Button>
      </div>
    </section>
  );
}

function LiveGoldenPoint({ live, season, onAction, disabled }: {
  live: NrlLiveHalf; season: NrlManagerState;
  onAction: (action: NrlAction) => void; disabled: boolean;
}) {
  const { year, clubId, round } = season;
  const { fixture } = live;
  const { score, captainChallenge } = live.goldenPoint!;
  const shortName = useNrlClubName();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <section className="space-y-4" aria-labelledby="nrl-golden-point" data-nrl-golden-point>
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950 p-4 text-emerald-50 sm:p-6">
        <h2 ref={heading} id="nrl-golden-point" tabIndex={-1} className="font-display text-2xl font-black">Golden point</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3" aria-label="Score after 80 minutes">
          {[fixture.homeId, fixture.awayId].map(id => (
            <li key={id} className="min-w-0 rounded-xl bg-black/20 p-3">
              <p className="break-words text-sm font-semibold">{shortName(year, id)}</p>
              <strong className="block font-display text-3xl tabular-nums">{score}</strong>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-emerald-100">The first score wins. If both five-minute periods finish scoreless, the match ends in a draw.</p>
      </div>
      <LiveMatchTimeline live={live} season={season} />
      {captainChallenge && <p className="text-sm" data-nrl-captain-challenge-result>{captainChallengeResults[captainChallenge.outcome]}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {goldenPointApproaches.map(({ id, label, description }) => (
          <div key={id} className="min-w-0 space-y-2">
            <Button type="button" size="lg" variant={id === 'standard' ? 'default' : 'outline'} disabled={disabled}
              className="w-full whitespace-normal px-3" aria-describedby={`nrl-golden-point-${id}`}
              onClick={() => onAction({ type: 'settleGoldenPoint', year, clubId, round, approach: id })}>{label}</Button>
            <p id={`nrl-golden-point-${id}`} className="text-sm text-muted-foreground">{description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function OppositionReport({ career }: { career: NrlCareerState }) {
  const shortName = useNrlClubName();
  const [expanded, setExpanded] = useState(false);
  const report = expanded ? nrlOppositionReport(career) : null;
  const matchups = report?.matchups;
  const { year, attackPlan } = career.season;
  return (
    <details className="group rounded-xl border border-border bg-card px-4" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Opposition report <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
      </summary>
      {report && (
        <div className="pb-4">
          <p className="text-sm font-semibold">
            {shortName(year, report.opponentId)}{report.ladderRank === null ? '' : ` · Ladder place ${report.ladderRank}`}
          </p>
          {report.style && <p className="mt-1 text-xs text-muted-foreground">Simulated opponent style: {opponentStyleLabel[report.style]}.</p>}
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border p-2">
              <dt className="text-xs text-muted-foreground">Your attack edge</dt>
              <dd className="mt-1 font-bold tabular-nums" data-nrl-attack-edge>{edgeNumber.format(report.attackEdge)}</dd>
            </div>
            <div className="rounded-lg border border-border p-2">
              <dt className="text-xs text-muted-foreground">Your defence edge</dt>
              <dd className="mt-1 font-bold tabular-nums" data-nrl-defense-edge>{edgeNumber.format(report.defenseEdge)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">Positive edges favour your club. The model uses your lineup, preparation, tactic and venue.</p>
          {report.attackPlans && (
            <>
              <table className="mt-3 w-full text-left text-xs sm:text-sm" data-nrl-opposition-attack-plans>
                <caption className="pb-1 text-left font-semibold">Attack plan comparison</caption>
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1 pr-2 font-medium">Plan</th>
                    <th scope="col" className="px-1 text-right font-medium">Attack</th>
                    <th scope="col" className="px-1 text-right font-medium">Defence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.attackPlans.map(({ plan, attackEdge, defenseEdge }) => (
                    <tr key={plan}>
                      <th scope="row" className="py-1 pr-2 font-medium">
                        {attackPlanLabel(plan)}
                        {(attackPlan ?? 'standard') === plan && <span className="block text-xs text-muted-foreground">Current</span>}
                      </th>
                      <td className="px-1 text-right tabular-nums">{edgeNumber.format(attackEdge)}</td>
                      <td className="px-1 text-right tabular-nums">{edgeNumber.format(defenseEdge)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-muted-foreground">Uses automatic rotation. Choose your plan in Attack plan.</p>
            </>
          )}
          {matchups && (
            <details className="mt-3 border-t border-border" data-nrl-positional-matchups>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Positional matchups</summary>
              <p className="text-xs text-muted-foreground">Your rating includes fitness, position fit and automatic rotation. The rival rating is the highest signed OVR at that position.</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {([['middle', 'Middle'], ['wide', 'Edges'], ['wideLeft', 'Left edge'], ['wideRight', 'Right edge']] as const).map(([plan, label]) => {
                  const { positions, gap } = matchups[plan];
                  return <table key={plan} className="w-full text-left text-xs sm:text-sm">
                    <caption className="pb-1 text-left font-semibold">{label}</caption>
                    <thead className="text-muted-foreground">
                      <tr>
                        <th scope="col" className="py-1 pr-2 font-medium">Position</th>
                        <th scope="col" className="px-1 text-right font-medium">Your rating</th>
                        <th scope="col" className="px-1 text-right font-medium">Rival OVR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {positions.map(({ role, own, rival, rivalRole }) => <tr key={role}>
                        <th scope="row" className="py-1 pr-2 font-medium">{role}{rivalRole && <span className="block text-muted-foreground">v {rivalRole}</span>}</th>
                        <td className="px-1 text-right tabular-nums">{matchupRating.format(own)}</td>
                        <td className="px-1 text-right tabular-nums">{matchupRating.format(rival)}</td>
                      </tr>)}
                    </tbody>
                    <tfoot className="border-t border-border">
                      <tr><td colSpan={3} className="py-1 font-semibold">Average gap {edgeNumber.format(gap)}</td></tr>
                    </tfoot>
                  </table>;
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">The game compares each group’s average gap with the full team’s gap to calculate the attack boost or drop.</p>
            </details>
          )}
          {report.meetings.length > 0 && (
            <div className="mt-4" data-nrl-opposition-meetings>
              <h3 className="text-sm font-semibold">Head-to-head this season</h3>
              <ol aria-label="Results against this opponent" className="mt-1 divide-y divide-border text-sm">
                {report.meetings.map(match => (
                  <li key={match.round} className="flex flex-wrap justify-between gap-x-2 py-2">
                    <span className="text-muted-foreground">{roundLabel(match.round, nrlRegularRounds(year))}</span>
                    <strong className="tabular-nums">{shortName(year, career.season.clubId)} {match.scored} to {match.conceded} {shortName(year, report.opponentId)}</strong>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <h3 className="mt-4 text-sm font-semibold">Recent form</h3>
          {report.recent.length ? (
            <ol className="mt-1 divide-y divide-border text-sm" data-nrl-opposition-form>
              {report.recent.map(result => (
                <li key={result.round} className="grid grid-cols-[3rem_auto_1fr] items-center gap-2 py-2">
                  <span>{formLabels[result.outcome]}</span>
                  <strong className="tabular-nums">{result.scored}–{result.conceded}</strong>
                  <span className="min-w-0 break-words text-right text-muted-foreground">{shortName(year, result.rivalId)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mt-1 text-sm text-muted-foreground">No matches played this season yet.</p>}
        </div>
      )}
    </details>
  );
}

function NrlMatchdayTeamSheet({ match, squad }: { match: NrlMatchResult; squad: NrlManagerState['squad'] }) {
  const [expanded, setExpanded] = useState(false);
  const scoring = match.playerScoring;
  if (!scoring) return null;
  const players = new Map(squad.map(player => [player.id, player.name]));
  const points = new Map(scoring.lines.map(line => [line.playerId, nrlScorePoints(line)]));
  const groups = [
    { label: 'Starting 13', rows: scoring.starters.map((id, index) => ({ id, role: NRL_ROLES[index] })) },
    { label: 'Reserves used', rows: (match.benchUsed ?? []).map(id => ({ id, role: undefined })) },
  ];
  return (
    <details className="group mt-3 rounded-lg border border-border bg-background px-3" data-nrl-matchday-team-sheet
      onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Matchday team sheet <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {expanded && <div className="grid gap-3 border-t border-border py-2 text-sm sm:grid-cols-2">
        {groups.map(({ label, rows }) => (
          <div key={label} className="min-w-0">
            <p className="font-semibold">{label}</p>
            {rows.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">No reserves played.</p> : (
              <ol role="list" aria-label={label} className="mt-1 divide-y divide-border">
                {rows.map(({ id, role }) => (
                  <li key={id} data-nrl-team-sheet-player={id} className="flex items-start justify-between gap-2 py-1.5">
                    <div className="min-w-0 break-words">
                      <span className="block font-medium">{players.get(id)}</span>
                      {role && <span className="block text-xs text-muted-foreground">
                        {role}{id === scoring.kickerId && <> · <span>Goal kicker</span></>}
                      </span>}
                    </div>
                    <span className="shrink-0 tabular-nums">{points.get(id) ?? 0} pts</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>}
    </details>
  );
}

function NrlMatchDetails({ match, career }: { match: NrlMatchResult; career: NrlCareerState }) {
  const shortName = useNrlClubName();
  const { season } = career;
  const { year } = season;
  const gate = nrlHomeGateReport(career, match);
  const priceLabel = gate && gate.tier.charAt(0).toUpperCase() + gate.tier.slice(1);
  const goldenPoint = match.goldenPoint;
  const captainChallenge = match.captainChallenge;
  const periods = match.scorePeriods;
  const usedReserves = match.benchUsed?.map(id => season.squad.find(player => player.id === id)?.name).filter(Boolean) ?? [];
  const scorers = match.playerScoring?.lines ?? [];
  const kickerId = match.playerScoring?.kickerId;
  const kickerName = kickerId && season.squad.find(player => player.id === kickerId)?.name;
  const lateKicker = match.playerScoring?.kickerHandoff?.playerId;
  const lateKickerName = lateKicker && season.squad.find(player => player.id === lateKicker)?.name;
  const injury = match.injury;
  const injuredName = injury && season.squad.find(player => player.id === injury.playerId)?.name;
  const recoveredName = match.individualRecoveryId && season.squad.find(player => player.id === match.individualRecoveryId)?.name;
  const originRestName = match.originRestId && season.squad.find(player => player.id === match.originRestId)?.name;
  const skillsName = match.individualSkillWorkId && season.squad.find(player => player.id === match.individualSkillWorkId)?.name;
  const trainedName = match.intensivePositionTrainingId && season.squad.find(player => player.id === match.intensivePositionTrainingId)?.name;
  const captainName = match.captainId && season.squad.find(player => player.id === match.captainId)?.name;
  const openingCover = match.openingCover;
  const openingReserve = openingCover && season.squad.find(player => player.id === openingCover.reserveId);
  const openingStarter = openingCover && season.squad.find(player => player.id === openingCover.starterId)?.name;
  const interchanges = [match.halftimeInterchange, match.secondHalftimeInterchange];
  const returning = match.minute60Return;
  const returningStarter = returning && season.squad.find(player => player.id === returning.starterId)?.name;
  const departingReserve = returning && season.squad.find(player => player.id === returning.reserveId)?.name;
  const late = match.minute60Interchange;
  const lateReserve = late && season.squad.find(player => player.id === late.reserveId);
  const lateStarter = late && season.squad.find(player => player.id === late.starterId);
  const lateRole = late && match.playerScoring ? NRL_ROLES[match.playerScoring.starters.indexOf(late.starterId)] : undefined;
  const quick = match.quickInterchange;
  const quickOutcome = nrlQuickInterchangeOutcome(match, season.clubId);
  const quickReserve = quick && season.squad.find(player => player.id === quick.reserveId)?.name;
  return (
    <>
      {gate && <div className="mt-2 text-sm" data-nrl-home-gate>
        <p className="font-semibold">{`Gate receipts ${aud.format(gate.amount)} · ${priceLabel} ticket prices`}</p>
        {gate.priceChange !== undefined && <p className="text-muted-foreground">
          {`${gate.priceChange > 0 ? '+' : ''}${aud.format(gate.priceChange)} compared with opening prices.`}
        </p>}
      </div>}
      {match.phaseScoring ? (
        <div className="mt-3">
          <NrlMatchTimeline home={shortName(year, match.homeId)} away={shortName(year, match.awayId)}
            phases={match.phaseScoring} extra={match.extraTime ? {
              label: match.finalsRound ? 'Extra time' : 'Golden point', final: [match.homeScoring, match.awayScoring],
            } : undefined} />
        </div>
      ) : periods && (
        <table className="mt-3 w-full text-left text-sm" data-nrl-score-periods>
          <caption className="pb-1 text-left font-semibold">Score by period</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Period</th>
              <th scope="col" className="px-1 text-center font-medium">{shortName(year, match.homeId)}</th>
              <th scope="col" className="px-1 text-center font-medium">{shortName(year, match.awayId)}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(periods.at60 ? [
              { label: 'First half', start: [0, 0], end: periods.halfTime },
              { label: '40 to 60 min', start: periods.halfTime, end: periods.at60 },
              { label: '60 to 80 min', start: periods.at60, end: periods.regulation },
            ] : [
              { label: 'First half', start: [0, 0], end: periods.halfTime },
              { label: 'Second half', start: periods.halfTime, end: periods.regulation },
            ]).concat(match.extraTime ? [{
              label: 'Extra time', start: periods.regulation, end: [match.homeScore, match.awayScore],
            }] : []).map(({ label, start, end }) => (
              <tr key={label}>
                <th scope="row" className="py-1 pr-2 font-medium">{label}</th>
                <td className="px-1 text-center tabular-nums">{end[0] - start[0]}</td>
                <td className="px-1 text-center tabular-nums">{end[1] - start[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {match.halftimeTalk && <p className="mt-2 text-sm text-muted-foreground" data-nrl-halftime-talk>
        Half-time talk: {halftimeTalkLabels[match.halftimeTalk]}.
      </p>}
      {match.openingAttackPlan && <p className="mt-2 text-sm text-muted-foreground" data-nrl-opening-attack-plan>
        Opening attack plan: {attackPlanLabel(match.openingAttackPlan)}.
      </p>}
      {match.halftimeAttackPlan && <p className="mt-2 text-sm text-muted-foreground" data-nrl-halftime-attack-plan>
        Half-time attack plan change: {attackPlanLabel(match.halftimeAttackPlan)}.
        {match.halftimeAttackPlan === 'counter' && ' ' + counterPlanResult[nrlCounterPlan(season, match).style]}
      </p>}
      {match.minute60AttackPlan && <p className="mt-2 text-sm text-muted-foreground" data-nrl-minute60-attack-plan>
        60-minute attack plan change: {attackPlanLabel(match.minute60AttackPlan)}.
        {match.minute60AttackPlan === 'counter' && ' ' + counterPlanResult[nrlCounterPlan(season, match).style]}
      </p>}
      {match.minute60Tactic && <p className="mt-2 text-sm text-muted-foreground" data-nrl-minute60-tactic>
        60-minute tactic change: {tactics.find(option => option.id === match.minute60Tactic)?.label}.
      </p>}
      {match.minute60FieldGoal !== undefined && <p className="mt-2 text-sm text-muted-foreground" data-nrl-minute60-field-goal>
        {match.minute60FieldGoal === 0 ? 'No field goal in regulation after the setup.'
          : `Field-goal setup produced a ${match.minute60FieldGoal === 1 ? 'one-point' : 'two-point'} kick in regulation.`}
      </p>}
      {captainChallenge && <p className="mt-2 text-sm text-muted-foreground" data-nrl-captain-challenge-result>
        {captainChallengeResults[captainChallenge.outcome]}
      </p>}
      {match.counterStyle && <p className="mt-2 text-sm text-muted-foreground" data-nrl-counter-plan>
        {match.halftimeAttackPlan || match.minute60AttackPlan ? 'Opening counter plan' : 'Counter plan'}: {counterPlanResult[match.counterStyle]}
      </p>}
      {kickerName && <p className="mt-2 text-sm text-muted-foreground" data-nrl-match-kicker>{lateKickerName ? 'Opening goal kicker' : 'Match goal kicker'}: {kickerName}.</p>}
      {lateKickerName && <p className="mt-1 text-sm text-muted-foreground" data-nrl-kicker-handoff>
        {late?.starterId === kickerId ? 'Goal kicker after 60 minutes' : 'Goal kicker after half time'}: {lateKickerName}.
      </p>}
      {match.goalKickingDrills && <p className="mt-2 text-sm text-muted-foreground">Goal-kicking drills were used for this match.</p>}
      {match.kickingPlan && <p className="mt-2 text-sm text-muted-foreground" data-nrl-kicking-plan-result>
        Last-tackle kicks: {kickingPlans[match.kickingPlan].label}.
      </p>}
      {match.penaltyTap !== undefined && <p className="mt-2 text-sm text-muted-foreground" data-nrl-penalty-tap-result>
        {match.penaltyTap === 'none' ? 'You chose to tap for a try. No kickable penalty came up.'
          : match.penaltyTap === 0 ? 'Your penalty tap ended without points.'
            : match.penaltyTap === 4 ? 'Your penalty tap led to a try for four points.'
              : 'Your penalty tap led to a converted try for six points.'}
      </p>}
      {match.latePenalty && <p className="mt-2 text-sm text-muted-foreground" data-nrl-late-penalty-result>
        {match.latePenalty.points === 'none'
          ? `You switched to ${match.latePenalty.approach === 'goal' ? 'taking the two points' : 'tapping for a try'}. The final 20 passed without a kickable penalty.`
          : match.latePenalty.points === 2 ? 'Your late penalty goal banked two points.'
            : match.latePenalty.points === 0 ? 'Your late penalty tap ended without points.'
              : match.latePenalty.points === 4 ? 'Your late penalty tap led to a try for four points.'
                : 'Your late penalty tap led to a converted try for six points.'}
      </p>}
      {match.openInterchange && <p className="mt-2 text-sm text-muted-foreground">You left the fourth automatic interchange open.</p>}
      {quick && quickReserve && <p className="mt-2 text-sm text-muted-foreground" data-nrl-quick-interchange-result>
        {quickOutcome === 'used' ? `${quickReserve} came on because you were ${quick.trigger} at 60 minutes.`
          : quickOutcome === 'unavailable' ? `You were ${quick.trigger} at 60 minutes. ${quickReserve} was unavailable for the fourth interchange.`
            : `The fourth interchange for ${quickReserve} needed you to be ${quick.trigger} at 60 minutes. The trigger was missed.`}
      </p>}
      {originRestName && <p className="mt-2 text-sm text-muted-foreground">Rested after State of Origin: {originRestName}</p>}
      {recoveredName && <p className="mt-2 text-sm text-muted-foreground" data-nrl-individual-recovery-result>
        {recoveredName} took individual recovery before this match.
      </p>}
      {skillsName && <p className="mt-2 text-sm text-muted-foreground" data-nrl-skill-work-result>
        {match.individualSkillGain ? `${skillsName} earned +1 OVR from extra skill work.` : `${skillsName} played after extra skill work. One appearance credited.`}
      </p>}
      {trainedName && <p className="mt-2 text-sm text-muted-foreground" data-nrl-intensive-position-result>
        {trainedName} completed an intensive position training session before kickoff.
      </p>}
      {match.actingCaptain ? (
        <div className="mt-2 text-sm text-muted-foreground" data-nrl-match-captain>
          <p className="font-semibold text-foreground">On-field captain</p>
          <ul aria-label="Captain by match period">
            {nrlActingCaptainPhases(match).map(({ period, playerId }) => <li key={period}>
              {period} · {season.squad.find(player => player.id === playerId)?.name ?? 'No appointed captain'}
              {playerId === match.actingCaptain?.viceCaptainId && ' (vice-captain)'}
            </li>)}
          </ul>
        </div>
      ) : captainName && <p className="mt-2 text-sm text-muted-foreground" data-nrl-match-captain>Club captain: {captainName}.</p>}
      {match.goldenPointApproach && <p className="mt-2 text-sm text-muted-foreground" data-nrl-golden-point-approach>
        Golden-point approach: {goldenPointApproaches.find(approach => approach.id === match.goldenPointApproach)?.label}.
      </p>}
      {goldenPoint && (
        <p className="mt-2 text-sm text-muted-foreground" data-nrl-golden-point>
          {goldenPoint === 'draw' ? 'Golden point ended scoreless after two five-minute periods.'
            : `${shortName(year, match.homeScore > match.awayScore ? match.homeId : match.awayId)} won with ${goldenPointMethods[goldenPoint.score]} in the ${goldenPoint.period === 1 ? 'first' : 'second'} five-minute period of golden point.`}
        </p>
      )}
      {usedReserves.length > 0 && <div className="mt-3 text-sm" data-nrl-interchange>
        <h4 className="font-semibold">Interchange used</h4>
        <p className="text-muted-foreground">{usedReserves.join(", ")}</p>
        {openingReserve?.secondaryRole && openingStarter && <p className="mt-1 text-muted-foreground" data-nrl-opening-cover-result>
          {openingReserve.name} covered {openingStarter} at {openingReserve.secondaryRole} in the opening rotation.
        </p>}
        {interchanges.map(change => {
          if (!change) return null;
          const reserve = season.squad.find(player => player.id === change.reserveId)?.name;
          const starter = season.squad.find(player => player.id === change.starterId)?.name;
          return reserve && starter && <p key={change.reserveId} className="mt-1 text-muted-foreground" data-nrl-halftime-interchange>
            {returning?.starterId === change.starterId
              ? `${reserve} ${change.enteredAtHalf ? 'came on' : 'stayed on'} for ${starter} at half time.`
              : change.enteredAtHalf
              ? `${reserve} came on for ${starter} at half time. Each played about 40 minutes in regulation.`
              : `${reserve} finished the match. In regulation, they played about 53 minutes. ${starter} stayed off after half time and played about 27 minutes.`}
          </p>;
        })}
        {returningStarter && departingReserve && <p className="mt-1 text-muted-foreground" data-nrl-minute60-return>
          {returningStarter} returned for {departingReserve} at 60 minutes.
        </p>}
        {lateReserve && lateStarter && <p className="mt-1 text-muted-foreground" data-nrl-minute60-interchange>
          {lateReserve.name} came on for {lateStarter.name}{lateRole && lateRole !== lateReserve.role && ` at ${lateRole}`} after 60 minutes.
        </p>}
      </div>}
      {scorers.length > 0 && (
        <div className="mt-3 text-sm" data-nrl-scorers>
          <h4 className="font-semibold">Your scorers</h4>
          <ul className="mt-1 space-y-1 text-muted-foreground">
            {scorers.map(line => {
              const goals = line.conversions + line.penalties;
              const fieldGoals = line.fieldGoals + line.longFieldGoals;
              const detail = [
                `${nrlScorePoints(line)} pts`,
                line.tries > 0 && `${line.tries} ${line.tries === 1 ? 'try' : 'tries'}`,
                goals > 0 && `${goals} ${goals === 1 ? 'goal' : 'goals'}`,
                fieldGoals > 0 && `${fieldGoals} ${fieldGoals === 1 ? 'field goal' : 'field goals'}`,
              ].filter(Boolean).join(' · ');
              return (
                <li key={line.playerId} className="flex flex-wrap justify-between gap-x-3">
                  <span>{season.squad.find(player => player.id === line.playerId)?.name}</span>
                  <span>{detail}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <NrlMatchdayTeamSheet key={`${year}:${match.round}`} match={match} squad={season.squad} />
      {injury && injuredName && (
        <p className="mt-3 text-sm text-muted-foreground" data-nrl-match-injury>
          {injuredName} {match.halftimeInjury ? 'went off at half time with a knock' : 'picked up a knock'} and will miss {injury.rounds} {injury.rounds === 1 ? 'round' : 'rounds'}.
        </p>
      )}
    </>
  );
}

function matchRatingReview({ ratingReview }: NrlCareerState, match: NrlMatchResult) {
  return match.ratingChanges ?? (ratingReview?.round === match.round ? ratingReview.changes : undefined);
}

function MatchRatingChanges({ career, match }: { career: NrlCareerState; match: NrlMatchResult }) {
  if (career.legacySeason || match.finalsRound || !match.playerScoring) return null;
  const changes = matchRatingReview(career, match);
  if (!changes) return <p className="mt-2 text-sm text-muted-foreground">Rating changes weren’t recorded for this match.</p>;
  if (!changes.length) return <p className="mt-2 text-sm text-muted-foreground">No OVR changes in this match review.</p>;
  const increases = changes.filter(([, delta]) => delta > 0).length;
  return (
    <details className="group mt-2 rounded-lg border border-border px-3 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-semibold">Match rating changes</span>
          <span className="text-xs text-muted-foreground">{increases} up · {changes.length - increases} down</span>
        </span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <ul aria-label="Player rating changes" className="divide-y divide-border pb-2">
        {changes.map(([id, delta]) => (
          <li key={id} className="flex flex-wrap justify-between gap-x-3 py-1">
            <span>{career.season.squad.find(player => player.id === id)?.name}</span>
            <span className="font-semibold tabular-nums">{delta > 0 ? '+' : ''}{delta} OVR</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function SavedMatchReport({ label, match, career }: { label: string; match: NrlMatchResult; career: NrlCareerState }) {
  const shortName = useNrlClubName();
  const [expanded, setExpanded] = useState(false);
  return (
    <details className="mt-1 rounded-lg border border-border bg-background px-3"
      onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {label} match report
      </summary>
      {expanded && <div className="border-t border-border pb-3 pt-2">
        <p className="text-sm font-semibold">{scoreLine(match, career.season.year, shortName)}{match.extraTime ? ' after extra time' : ''}</p>
        <NrlMatchDetails match={match} career={career} />
        <MatchRatingChanges career={career} match={match} />
      </div>}
    </details>
  );
}

function roundLabel(round: number, regularRounds: number) {
  return round <= regularRounds ? 'Round ' + round
    : round === regularRounds + 4 ? 'Grand final' : 'Finals week ' + (round - regularRounds);
}

const leagueScoring = [
  ['tries', 'Tries'], ['conversions', 'Conversions'], ['penalties', 'Penalty goals'],
  ['fieldGoals', 'Field goals'], ['longFieldGoals', '2-point field goals'],
] as const;
const fixtureKey = ({ round, homeId, awayId }: FixtureScore) => `${round}:${homeId}:${awayId}`;

function LeagueMatchSide({ club, side }: { club: string; side: NonNullable<ReturnType<typeof nrlLeagueMatch>>['home'] }) {
  return (
    <section aria-label={club + ' player scores'} className="min-w-0 space-y-2 rounded-lg border border-border p-3">
      <h3 className="break-words font-semibold">{club} · {nrlScorePoints(side.scoring)}</h3>
      <ul aria-label="Scoring totals" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {leagueScoring.map(([key, label]) => <li key={key}>{label} <strong className="tabular-nums text-foreground">{side.scoring[key]}</strong></li>)}
      </ul>
      {side.scorers.length > 0 && <ul aria-label="Scorers" className="divide-y divide-border">
        {side.scorers.map(player => <li key={player.playerId} className="py-1">
          <div className="flex flex-wrap justify-between gap-x-2">
            <strong className="min-w-0 break-words">{player.name}</strong>
            <span className="tabular-nums">{nrlScorePoints(player)} pts</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {leagueScoring.filter(([key]) => player[key] > 0).map(([key, label]) => `${label} ${player[key]}`).join(' · ')}
          </p>
        </li>)}
      </ul>}
      <details className="border-t border-border">
        <summary className="flex min-h-11 cursor-pointer items-center rounded-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Starting 13
        </summary>
        <ol aria-label="Starters" className="list-inside list-decimal break-words text-muted-foreground">
          {side.starters.map(player => <li key={player.id}>{player.name}</li>)}
        </ol>
        {side.bench.length > 0 && <>
          <h4 className="mt-2 font-semibold">Bench used</h4>
          <ul aria-label="Bench used" className="break-words text-muted-foreground">
            {side.bench.map(player => <li key={player.id}>{player.name}</li>)}
          </ul>
        </>}
      </details>
    </section>
  );
}

function LeagueFixtureBook({ book, fixtures, rounds }: {
  book: NonNullable<NrlCareerState['leagueBook']>; fixtures: FixtureScore[]; rounds: number;
}) {
  const shortName = useNrlClubName();
  const fullName = useNrlClubName('full');
  const [selection, setSelection] = useState('');
  if (fixtures.length === 0) return null;
  const fixture = fixtures.find(row => fixtureKey(row) === selection);
  const match = fixture && nrlLeagueMatch(book, fixture.round, fixture.homeId, fixture.awayId);
  return (
    <section className="mb-2 space-y-2 border-b border-border pb-3 text-sm">
      <label className="block max-w-sm space-y-1 font-semibold">
        <span>Fixture player scores</span>
        <select value={selection} onChange={event => setSelection(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">Choose a completed match</option>
          {fixtures.map(row => <option key={fixtureKey(row)} value={fixtureKey(row)}>
            {roundLabel(row.round, rounds)} · {scoreLine(row, book.year, shortName)}
          </option>)}
        </select>
      </label>
      {match && <>
        <p className="text-xs text-muted-foreground">Simulated scoring and team sheets</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <LeagueMatchSide club={fullName(book.year, match.homeId)} side={match.home} />
          <LeagueMatchSide club={fullName(book.year, match.awayId)} side={match.away} />
        </div>
      </>}
    </section>
  );
}

function SeasonFixtures({ career, next, initialClub }: { career: NrlCareerState; next: NrlNextRound; initialClub?: string }) {
  const shortName = useNrlClubName();
  const fullName = useNrlClubName('full');
  const { season, latestLeagueBook } = career;
  const [fixtureYear, setFixtureYear] = useState(season.year);
  const archived = latestLeagueBook?.year === fixtureYear ? latestLeagueBook : undefined;
  const year = archived?.year ?? season.year;
  const archivedClub = archived && career.history.find(row => row.year === year || (row.year === year - 1 && row.seasonOut))?.clubId;
  const clubId = archivedClub || season.clubId;
  const { draw, clubs } = nrlSeasonPlan(year);
  const results = archived ? nrlLeagueFixtures(archived) : season.results;
  const book = archived ?? career.leagueBook;
  const selector = useRef<HTMLSelectElement>(null);
  const [view, setView] = useState(initialClub ? 'club:' + initialClub : '');
  useEffect(() => {
    const dropdown = selector.current;
    const drawer = dropdown?.closest('details');
    if (initialClub && drawer) {
      drawer.open = true;
      dropdown.focus();
    }
  }, [initialClub]);
  const rival = clubs.find(club => club.id !== clubId && view === 'club:' + club.id);
  const selectedClub = rival?.id ?? clubId;
  const round = Number(view);
  const regular = draw[round - 1];
  const settled = results.filter(match => match.round === round);
  const managedResult = archived ? undefined : season.results.find(match =>
    match.round === round && (match.homeId === clubId || match.awayId === clubId));
  const upcoming = regular?.map(([homeId, awayId]) => ({ homeId, awayId }))
    ?? (!archived && next.finalsRound !== null && next.round === round ? next.fixtures : []);
  const matches = settled.length
    ? settled.map(match => ({ homeId: match.homeId, label: scoreLine(match, year, shortName) }))
    : upcoming.map(match => ({ homeId: match.homeId, label: `${shortName(year, match.homeId)} vs ${shortName(year, match.awayId)}` }));
  const byes = regular ? clubs.filter(club => !regular.some(pair => pair.includes(club.id))) : [];
  const finals = new Set(results.filter(match => match.finalsRound !== undefined).map(match => match.round));
  if (!archived && next.finalsRound !== null && next.fixtures.length) finals.add(next.round);
  const rivalFinals = rival ? [
    ...results.filter(match => match.finalsRound !== undefined && (match.homeId === rival.id || match.awayId === rival.id))
      .map(match => ({ round: match.round, label: scoreLine(match, year, shortName) })),
    ...(archived || next.finalsRound === null ? [] : next.fixtures)
      .filter(match => match.homeId === rival.id || match.awayId === rival.id)
      .map(match => ({ round: match.round, label: shortName(year, match.homeId) + ' vs ' + shortName(year, match.awayId) })),
  ] : [];

  return (
    <details className="rounded-xl border border-border bg-card px-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-bold">Season fixtures</summary>
      {latestLeagueBook && <label className="mb-2 block max-w-xs space-y-1 text-sm font-semibold">
        <span>Fixture season</span>
        <select value={year} onChange={event => { setFixtureYear(Number(event.target.value)); setView(''); }}
          className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value={season.year}>{season.year} current season</option>
          <option value={latestLeagueBook.year}>{latestLeagueBook.year} archived season</option>
        </select>
      </label>}
      <label className="mb-2 block max-w-xs space-y-1 text-sm font-semibold">
        <span>Fixtures to show</span>
        <select ref={selector} value={view} onChange={event => setView(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">{archived ? fullName(year, clubId) : 'My club'}</option>
          <optgroup label="Follow a club">
            {clubs.filter(club => club.id !== clubId).map(club => (
              <option key={club.id} value={'club:' + club.id}>{fullName(year, club.id)}</option>
            ))}
          </optgroup>
          <optgroup label="League rounds">
            {draw.map((_, index) => <option key={index + 1} value={index + 1}>Round {index + 1}</option>)}
          </optgroup>
          {finals.size > 0 && (
            <optgroup label="Finals">
              {[...finals].map(number => <option key={number} value={number}>
                {roundLabel(number, draw.length)}
              </option>)}
            </optgroup>
          )}
        </select>
      </label>
      {book && <LeagueFixtureBook key={year + ':' + view} book={book} rounds={draw.length}
        fixtures={view && !rival ? settled : results.filter(result => result.homeId === selectedClub || result.awayId === selectedClub)} />}
      {view && !rival ? (
        <div className="pb-2 text-sm">
          <p className="text-xs text-muted-foreground">{settled.length ? 'Results from this career' : 'Upcoming in this career'}</p>
          <ol aria-label="League round matches" className="divide-y divide-border">
            {matches.map(match => <li key={match.homeId} className="break-words py-2">
              {match.label}
            </li>)}
          </ol>
          {managedResult && <SavedMatchReport key={round} label={roundLabel(round, draw.length)} match={managedResult} career={career} />}
          {byes.length > 0 && <p className="border-t border-border pt-2 text-muted-foreground">
            {byes.length === 1 ? 'Bye' : 'Byes'} · {byes.map(club => shortName(year, club.id)).join(', ')}
          </p>}
        </div>
      ) : (
        <ol aria-label={rival ? fullName(year, rival.id) + ' season fixtures' : 'Club season fixtures'} className="divide-y divide-border pb-2 text-sm">
          {draw.map((round, index) => {
            const fixture = round.find(([home, away]) => home === selectedClub || away === selectedClub);
            const report = !archived && !rival ? season.results.find(row => row.round === index + 1
              && (row.homeId === selectedClub || row.awayId === selectedClub)) : undefined;
            const result = report ?? results.find(row => row.round === index + 1 && (row.homeId === selectedClub || row.awayId === selectedClub));
            return (
              <li key={index} className="py-2">
                <div className="flex flex-wrap justify-between gap-x-2">
                  <span className="text-muted-foreground">Round {index + 1}</span>
                  <span>{result ? scoreLine(result, year, shortName) : fixture ? `${shortName(year, fixture[0])} vs ${shortName(year, fixture[1])}` : 'Bye'}</span>
                </div>
                {report && <SavedMatchReport label={roundLabel(index + 1, draw.length)} match={report} career={career} />}
              </li>
            );
          })}
        </ol>
      )}
      {rivalFinals.length > 0 && (
        <ol aria-label="Known finals fixtures" className="divide-y divide-border border-t border-border pb-2 text-sm">
          {rivalFinals.map(match => (
            <li key={match.round} className="flex flex-wrap justify-between gap-x-2 py-2">
              <span className="text-muted-foreground">{roundLabel(match.round, draw.length)}</span>
              <span>{match.label}</span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

const fastForwardStops: Record<NrlFastForwardStop, string> = {
  injury: 'A player picked up a new injury. Check your squad.',
  lineup: 'Check your matchday lineup before playing.',
  academy: 'An academy report is ready in the Club office.',
  development: 'A training or development plan finished.',
  applications: 'Check summer job applications in Season review before advancing.',
  finals: 'The regular season is complete. Play the finals one round at a time.',
  judiciary: 'A Judiciary review needs a response in Match centre.',
  'origin-stand-down': 'State of Origin call-ups changed the teams. Check the matchday lineup.',
  'origin-recovery': 'State of Origin players have returned. Review who backs up for the club match.',
  'contract-approach': 'A rival contract offer is ready in Contracts.',
  'contract-deadline': 'This is the last round to reply to the rival offer. Review it in Contracts or simulate this round on its own to let it expire.',
};
type FastForwardResult = { rounds: number; stop: NrlFastForwardStop | null };
type FastForwardRun = (request: NrlFastForwardRequest, finish: (result: FastForwardResult) => void) => void;

function FastForward({ career, onRun, disabled, onOpenOffice }: {
  career: NrlCareerState; onRun: FastForwardRun; disabled: boolean;
  onOpenOffice: (screen: OfficeScreen) => void;
}) {
  const shortName = useNrlClubName();
  const { year, round, clubId, phase } = career.season;
  const [expanded, setExpanded] = useState(false);
  const [target, setTarget] = useState<{ round: number; through: number }>();
  const [receipt, setReceipt] = useState<(FastForwardResult & { round: number }) | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const fixtures = phase === 'regular' ? nrlSeasonPlan(year).draw.slice(round - 1, round - 1 + NRL_FAST_FORWARD_ROUNDS) : [];
  const through = target?.round === round ? target.through : round + 1;
  const latest = receipt?.round === round ? receipt : null;
  useEffect(() => { if (latest) status.current?.focus(); }, [latest]);
  if (fixtures.length < 2 && !latest) return null;
  const closingChoices = expanded ? [
    ...(!nrlSponsorRefusal(career) ? ['season sponsor'] : []),
    ...(nrlBoardPathwaysQuote(career).options.length ? ['board pathways objective'] : []),
    ...(!nrlTicketPricingRefusal(career) && fixtures.slice(0, through - round + 1).some(roundFixtures =>
      roundFixtures.some(([home]) => home === clubId)) ? ['ticket prices'] : []),
  ] : [];
  const reviewRound = nrlTicketReviewRound(year);
  const skipsTicketReview = !career.legacySeason && !career.finance.ticketReview && reviewRound >= round && reviewRound <= through;
  return (
    <details className="rounded-xl border border-border bg-card px-4" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center font-bold">Fast-forward rounds</summary>
      <div className="space-y-2 pb-3 text-sm">
        {latest && <p ref={status} tabIndex={-1} role="status" className="rounded-lg border border-border p-2">
          {latest.rounds ? `Simulated ${latest.rounds} ${latest.rounds === 1 ? 'round' : 'rounds'}. ` : 'No rounds simulated. '}
          {latest.stop && fastForwardStops[latest.stop]}
        </p>}
        {latest?.stop === 'academy' && <Button type="button" size="lg" variant="outline" onClick={() => onOpenOffice('academy')}>Review academy report</Button>}
        {(latest?.stop === 'contract-approach' || latest?.stop === 'contract-deadline') && (
          <Button type="button" size="lg" variant="outline" onClick={() => onOpenOffice('contracts')}>Open Contracts</Button>
        )}
        {fixtures.length >= 2 && <>
          <p className="text-muted-foreground">Simulate up to four regular rounds with your current tactic. The run can stop early for a club decision.</p>
          <ol className="space-y-1" aria-label="Upcoming club fixtures">
            {fixtures.map((fixturesInRound, offset) => {
              const match = fixturesInRound.find(pair => pair.includes(clubId));
              return <li key={round + offset}>Round {round + offset} · {match ? `${shortName(year, match[0])} vs ${shortName(year, match[1])}` : 'Bye'}</li>;
            })}
          </ol>
          <label className="block space-y-1 font-semibold">
            <span>Simulate through</span>
            <select value={through} disabled={disabled} onChange={event => setTarget({ round, through: Number(event.target.value) })}
              className="min-h-11 w-full rounded-lg border border-input bg-background px-3 sm:max-w-xs">
              {fixtures.slice(1).map((_, offset) => <option key={round + offset + 1} value={round + offset + 1}>Round {round + offset + 1}</option>)}
            </select>
          </label>
          {closingChoices.length > 0 && <p className="text-muted-foreground">Set these in the Club office first if you want to use them this season: {closingChoices.join(', ')}.</p>}
          {skipsTicketReview && <p className="text-muted-foreground">Simulating through Round {reviewRound} closes this season’s ticket review.</p>}
          <Button type="button" size="lg" disabled={disabled} className="w-full sm:w-auto" onClick={() => {
            onRun({ year, clubId, round, through }, result => setReceipt({ ...result, round: round + result.rounds }));
          }}>Simulate through Round {through}</Button>
        </>}
      </div>
    </details>
  );
}

function ReserveRotationList({ label, season, heldReserveId }: {
  label: string; season: NrlManagerState; heldReserveId?: string;
}) {
  const rotation = nrlBenchRotation(season, heldReserveId);
  const roles = new Map(NRL_ROLES.map(role => [season.lineup[role], role]));
  return (
    <div className="min-w-0">
      <p className="mb-1 font-semibold">{label}</p>
      {rotation.size > 0 ? (
        <ul aria-label={label} className="divide-y divide-border">
          {[...rotation].map(([starterId, reserve]) => (
            <li key={reserve.id} data-nrl-rotation-reserve={reserve.id} className="break-words py-1">
              <span className="font-medium">{reserve.name}</span>
              <span className="block text-xs text-muted-foreground">
                {roles.get(starterId)} · covers {season.squad.find(player => player.id === starterId)?.name}
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">No automatic changes.</p>}
    </div>
  );
}

function DevelopmentAppearances({ career, heldReserveId }: { career: NrlCareerState; heldReserveId?: string }) {
  const { season, developmentFocus, ratingReview } = career;
  const { appearances: target, players: limit } = NRL_DEVELOPMENT_ASSISTANT;
  if (season.phase !== 'regular' || career.finance.coachHire?.role !== 'development'
    || developmentFocus === 'youth' || (ratingReview?.assistant?.length ?? 0) >= limit) return null;
  const candidates = nrlDevelopmentAssistantProgress(career).filter(player => player.apps === target - 1
    && !ratingReview?.focus?.includes(player.id));
  if (candidates.length === 0) return null;
  const starters = new Set(Object.values(season.lineup));
  const reserves = new Set([...nrlBenchRotation(season).values()].map(player => player.id));
  const liveReserves = heldReserveId ? new Set([...nrlBenchRotation(season, heldReserveId).values()].map(player => player.id)) : reserves;
  const selection = (id: string, rotation: ReadonlySet<string>) =>
    starters.has(id) ? 'Starting' : rotation.has(id) ? 'In rotation' : 'Not in rotation';
  return (
    <section className="mt-3 border-t border-border pt-3 text-sm" aria-labelledby="nrl-development-appearances" data-nrl-development-appearances>
      <h3 id="nrl-development-appearances" className="font-semibold">Development appearances</h3>
      <ul className="mt-1 divide-y divide-border">
        {candidates.map(player => (
          <li key={player.id} className="break-words py-1" data-nrl-development-player={player.id}>
            <p className="font-medium">{player.name}</p>
            <p className="text-xs text-muted-foreground">{player.apps} of {target} appearances{career.developmentPriorityId === player.id && ' · Priority'}</p>
            <p className="text-xs text-muted-foreground">Quick Sim: {selection(player.id, reserves)}{heldReserveId && (
              <> · Live: {player.id === heldReserveId ? 'Held for later' : selection(player.id, liveReserves)}</>
            )}</p>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-muted-foreground">Starts and used reserves count. The opening Live plan can change during the match.</p>
    </section>
  );
}

function KickoffSelectionPromise({ career, heldReserveId }: { career: NrlCareerState; heldReserveId?: string }) {
  if (!career.selectionPromise) return null;
  const progress = nrlSelectionPromise(career);
  const { appearances: target, matches } = nrlSelectionPromiseTerms(progress?.mode);
  if (!progress || progress.status !== 'pending' || (progress.appearances < target - 1 && progress.eligible < matches - 2)) return null;
  const { season } = career;
  const player = career.players.find(row => row.id === progress.playerId);
  if (!player || player.futureContract) return null;
  const unavailable = nrlUnavailable(season).has(player.id);
  const starting = Object.values(season.lineup).includes(player.id);
  const placement = (held?: string) => {
    if (starting) return 'Starting';
    if (player.id === held) return 'Held for later';
    return [...nrlBenchRotation(season, held).values()].some(reserve => reserve.id === player.id)
      ? 'In rotation' : 'Outside rotation';
  };
  return (
    <section className="mt-3 border-t border-border pt-3 text-sm" aria-labelledby="nrl-kickoff-selection-promise" data-nrl-kickoff-selection-promise>
      <h3 id="nrl-kickoff-selection-promise" className="font-semibold">Selection promise</h3>
      <p className="mt-1 break-words font-medium">{player.name}</p>
      <p className="text-xs text-muted-foreground">{progress.appearances} of {target} {progress.mode === 'starts' ? 'starts' : 'appearances'} in {progress.eligible} of {matches} eligible matches</p>
      {unavailable ? (
        <p className="text-xs text-muted-foreground">Unavailable for this match. It will not count toward the promise window.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            <span>Quick Sim: {placement()}</span>
            {heldReserveId && <>{' · '}<span>Live: {placement(heldReserveId)}</span></>}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{progress.mode === 'starts'
            ? 'A kickoff start is required. A reserve appearance still uses an eligible match.'
            : 'An eligible match still counts toward the promise window if the player stays off.'}</p>
        </>
      )}
    </section>
  );
}

function AwayRecovery({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => void; disabled: boolean;
}) {
  const quote = nrlAwayRecoveryQuote(career);
  if (!quote) return null;
  const { year, clubId, round } = career.season;
  const cost = aud.format(quote.cost);
  return (
    <section className="mt-3 border-t border-border pt-3 text-sm" aria-labelledby="nrl-away-recovery">
      <h4 id="nrl-away-recovery" className="font-semibold">Away recovery session</h4>
      {quote.booked ? <p className="mt-1 text-muted-foreground">Booked for this match · {cost} paid from club cash. Average starter fitness at kickoff {quote.bookedFitness}%.</p>
        : quote.reason ? <p className="mt-1 text-muted-foreground">{quote.reason}</p> : (
          <>
            <p className="mt-1 text-muted-foreground">Average starter fitness at kickoff {quote.normalFitness}% → {quote.bookedFitness}%</p>
            <p className="mt-1 text-xs text-muted-foreground">Keeps your chosen preparation. One session per season.</p>
            <Button type="button" size="lg" variant="outline" className="mt-2 px-3" disabled={disabled}
              onClick={() => onAction({ type: 'bookAwayRecovery', year, clubId, round })}>Book for {cost}</Button>
          </>
        )}
    </section>
  );
}

function QuickInterchange({ season, onAction, disabled }: {
  season: NrlManagerState; onAction: (action: NrlAction) => void; disabled: boolean;
}) {
  const { year, clubId, round, quickInterchange } = season;
  const options = nrlQuickInterchangeOptions(season);
  if (!options.length && !quickInterchange) return null;
  const triggers = ['ahead', 'behind'] as const;
  const keyOf = ({ reserveId, role, trigger }: NrlQuickInterchange) => [trigger, reserveId, role].join('|');
  const selected = quickInterchange ? keyOf(quickInterchange) : '';
  const stale = quickInterchange && !options.some(option => option.reserveId === quickInterchange.reserveId && option.role === quickInterchange.role);
  return (
    <div className="mt-3" data-nrl-quick-interchange>
      <label htmlFor="nrl-quick-interchange" className="text-sm font-semibold">Fourth interchange in Quick Sim</label>
      <select id="nrl-quick-interchange" value={selected} disabled={disabled} aria-describedby="nrl-quick-interchange-help"
        className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onChange={event => {
          const value = event.target.value;
          const plan = triggers.flatMap(trigger => options.map(({ reserveId, role }) => ({ reserveId, role, trigger })))
            .find(option => keyOf(option) === value);
          if (!value || plan) onAction({ type: 'setQuickInterchange', year, clubId, round, plan: plan ?? null });
        }}>
        <option value="">Keep the fourth spot open</option>
        {stale && <option value={selected}>Selected reserve is unavailable</option>}
        {triggers.map(trigger => (
          <optgroup key={trigger} label={trigger === 'ahead' ? 'When ahead at 60 minutes' : 'When behind at 60 minutes'}>
            {options.map(({ reserveId, role }) => {
              const key = keyOf({ reserveId, role, trigger });
              return <option key={key} value={key}>{season.squad.find(player => player.id === reserveId)?.name} · {role}</option>;
            })}
          </optgroup>
        ))}
      </select>
      <p id="nrl-quick-interchange-help" className="mt-1 text-xs text-muted-foreground">
        Keep three opening reserves and use the fourth only if the score matches your choice at 60 minutes. Fast-forward follows this plan for the fixture. In Live, make the call yourself.
      </p>
    </div>
  );
}

function OriginCallUps({ career, fixture }: { career: NrlCareerState; fixture?: NrlFixture }) {
  const fullName = useNrlClubName('full');
  const { year, clubId, round, originStandDown } = career.season;
  const camp = originStandDown?.find(row => row.round === round);
  if (!camp) return null;
  const clubs = fixture ? [fixture.homeId, fixture.awayId] : [clubId];
  if (!clubs.some(id => camp.clubs[id]?.length)) return null;
  const names = new Map(career.players.map(({ id, name }) => [id, name]));
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="nrl-origin-call-ups">
      <h3 className="font-bold" id="nrl-origin-call-ups">State of Origin call-ups</h3>
      <p className="mt-1 text-sm text-muted-foreground">{fixture
        ? 'These players are in Origin camp for this club round.'
        : 'Your club has a bye during this Origin camp.'}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {clubs.map(id => (
          <div key={id}>
            <h4 className="text-sm font-semibold">{fullName(year, id)}</h4>
            {camp.clubs[id]?.length ? (
              <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                {camp.clubs[id].map(playerId => <li key={playerId}>{names.get(playerId)}</li>)}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No call-ups</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function OriginRecovery({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const { season } = career;
  const returning = nrlClubOriginReturning(season);
  if (!career.originClubRecovery || !returning.length) return null;
  const options = nrlOriginRestOptions(career);
  const rested = season.squad.find(player => player.id === season.originRestId);
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="nrl-origin-recovery">
      <h3 id="nrl-origin-recovery" className="font-bold">State of Origin recovery</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        This is your first club match after Origin. Pick returning players in Squad, or rest one for this fixture.
      </p>
      {(options.length > 0 || rested) && (<>
        <label htmlFor="nrl-origin-rest" className="mt-3 block text-sm font-semibold">Rest a returning Origin player</label>
        <select id="nrl-origin-rest" value={season.originRestId ?? ''} disabled={disabled}
          className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm sm:max-w-xs"
          onChange={event => onAction({ type: 'restOriginPlayer', year: season.year, clubId: season.clubId, round: season.round,
            playerId: event.target.value || null })}>
          <option value="">Use Squad selection</option>
          {rested && !options.some(player => player.id === rested.id) && (
            <option value={rested.id}>{rested.name} · resting</option>
          )}
          {options.map(player => <option key={player.id} value={player.id}>{player.name} · {player.fitness}% fit</option>)}
        </select>
      </>)}
    </section>
  );
}

function MatchCentre({ career, onAction, onRun, onOpenOffice, disabled, showLiveResult, initialFixtureClub }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; onRun: FastForwardRun;
  onOpenOffice: (screen: OfficeScreen) => void; disabled: boolean; showLiveResult: boolean; initialFixtureClub?: string;
}) {
  const shortName = useNrlClubName();
  const { season } = career;
  const next = nrlNextRound(season);
  const { clubId, year, phase, championId } = season;
  const { coachRole, coachBonus } = nrlCoachTactics(career.finance);
  const [hold, setHold] = useState<{ year: number; round: number; reserveId: string }>();
  if (season.live) {
    if (season.live.captainChallenge) return (
      <LiveCaptainChallenge live={season.live} season={season} onAction={onAction} disabled={disabled} />
    );
    if (season.live.goldenPoint) return (
      <LiveGoldenPoint live={season.live} season={season} onAction={onAction} disabled={disabled} />
    );
    return season.live.minute60
      ? <LiveMinute60 live={season.live} career={career} onAction={onAction} disabled={disabled} />
      : <LiveHalftime live={season.live} career={career} title={next.title} onAction={onAction} disabled={disabled} coachRole={coachRole} coachBonus={coachBonus} />;
  }
  const club = shortName(year, clubId);
  const match = next.clubMatch;
  const intensiveBye = next.clubStatus === 'bye' && nrlIntensiveBye(career);
  const intensiveMatch = match && nrlIntensiveMatch(career);
  const needsJudiciary = judiciaryNeedsResponse(season);
  const approach = nrlContractApproach(career);
  const canReviewTickets = nrlCanReviewTickets(career);
  const readyAcademy = career.retired ? [] : nrlAcademyReports(career)
    .flatMap(({ status, player }) => status === 'ready' && player && nrlAcademyOffer(career, player.id).ok ? [player] : []);
  const canPlayLive = Boolean(match && season.kickerId && season.bench);
  const kickingPlan = season.kickingPlan ?? 'mixed';
  const goalKicker = match && season.backupKickerId && season.squad.find(player => player.id === season.kickerId)?.name;
  const actingCaptain = match && season.viceCaptainId && nrlOnFieldCaptain(season) === season.viceCaptainId
    ? season.squad.find(player => player.id === season.viceCaptainId)?.name : undefined;
  const holdable = canPlayLive ? nrlHoldableReserves(season) : [];
  const namedReserves = canPlayLive ? nrlBench(season) : [];
  const openingCovers = canPlayLive ? nrlOpeningCoverOptions(season) : [];
  const heldReserve = hold?.year === year && hold.round === season.round ? holdable.find(player => player.id === hold.reserveId) : undefined;
  const selectedHold = heldReserve ? hold : undefined;
  const opponent = match ? shortName(year, match.homeId === clubId ? match.awayId : match.homeId) : null;
  const latestRound = season.results.at(-1)?.round;
  const latest = latestRound === undefined ? [] : season.results.filter(result => result.round === latestRound);
  const lastMatch = latest.find(result => result.homeId === clubId || result.awayId === clubId);
  const starterIds = new Set(Object.values(season.lineup));
  const fitness = Math.round(season.squad.reduce((sum, player) => sum + (starterIds.has(player.id) ? player.fitness : 0), 0) / NRL_ROLES.length);
  const title = phase === 'complete'
    ? championId === clubId ? 'You won the premiership!' : `${championId ? shortName(year, championId) : 'Season'} champions`
    : opponent ? `${club} vs ${opponent}` : next.clubStatus === 'eliminated' ? `${club} are out` : `${club} have a bye`;

  const ReportHeading = showLiveResult ? 'h2' : 'h3';
  const report = latest.length > 0 && (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="nrl-results">
      <ReportHeading id="nrl-results" className="font-bold">{showLiveResult ? 'Full time' : latest[0].tieId === 'GF' ? 'Grand Final result' : latest[0].finalsRound ? 'Latest finals results' : `Round ${latestRound} results`}</ReportHeading>
      <p className="mt-1 text-sm text-muted-foreground" role="status" data-nrl-result>
        {lastMatch ? `${scoreLine(lastMatch, year, shortName)}${lastMatch.extraTime ? ' after extra time' : ''}` : 'Your club did not play this round.'}
      </p>
      {lastMatch && <MatchRatingChanges career={career} match={lastMatch} />}
      {lastMatch && <NrlMatchDetails match={lastMatch} career={career} />}
      <ul className="mt-2 divide-y divide-border text-sm">
        {latest.map(result => (
          <li key={`${result.homeId}-${result.awayId}`} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2">
            <span className="min-w-0 break-words">{shortName(year, result.homeId)}</span>
            <strong className="tabular-nums">{result.homeScore}–{result.awayScore}</strong>
            <span className="min-w-0 break-words text-right">{shortName(year, result.awayId)}</span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <section className="space-y-4" aria-label="Match centre">
      {!career.retired && <NrlBoardChallengeNotice season={season} status={nrlBoardChallengeStatus(career)} />}
      {showLiveResult && report}
      <NrlJudiciaryReview season={season} onAction={onAction} disabled={disabled} />
      {(approach?.status === 'offered' || readyAcademy.length > 0 || canReviewTickets) && (
        <section className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm" aria-labelledby="nrl-club-decisions">
          <h3 id="nrl-club-decisions" className="font-bold">Club decisions</h3>
          {canReviewTickets && <div>
            <p>You can change home ticket prices for the rest of the season before this round is played.</p>
            <Button type="button" size="lg" variant="outline" className="mt-2" onClick={() => onOpenOffice('finances')}>Review ticket prices</Button>
          </div>}
          {approach?.status === 'offered' && <div>
            <p>A rival wants to take over {approach.player?.name}’s contract. Reply by the end of Round {approach.deadline}.</p>
            {season.round === approach.deadline && <p className="mt-1 text-xs text-muted-foreground">Simulating this round without replying lets the offer expire.</p>}
            <Button type="button" size="lg" variant="outline" className="mt-2" onClick={() => onOpenOffice('contracts')}>Review rival offer</Button>
          </div>}
          {readyAcademy.length > 0 && <div>
            <p>{readyAcademy.length === 1 ? `${readyAcademy[0].name} can sign from the academy.` : `${readyAcademy.length} academy prospects can sign.`}</p>
            <Button type="button" size="lg" variant="outline" className="mt-2" onClick={() => onOpenOffice('academy')}>Open Academy</Button>
          </div>}
        </section>
      )}
      <div className="overflow-hidden rounded-2xl border border-emerald-500/35 bg-emerald-950 p-4 text-emerald-50 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-200">{next.title}</p>
        <h2 className="mt-2 break-words font-display text-2xl font-black leading-tight sm:text-3xl">{title}</h2>
        {phase !== 'complete' && (
          <p className="mt-2 text-sm text-emerald-100">
            {match ? match.tieId === 'GF' ? 'Neutral ground'
              : career.customClub?.slotId === match.homeId ? `${match.homeId === clubId ? 'Home' : 'Away'} match · ${career.customClub.ground}`
              : match.homeId === clubId ? 'Home match' : 'Away match'
              : next.clubStatus === 'eliminated' ? 'You can finish the finals and see who wins.' : phase === 'regular' ? 'Your club gets two ladder points this round.' : 'Your club has advanced and rests this week.'}
          </p>
        )}
        {goalKicker && (
          <p className="mt-2 break-words text-sm text-emerald-100" data-nrl-goal-kicker>
            Goal kicker: {goalKicker}{season.kickerId === season.backupKickerId && ' · Backup on duty'}
          </p>
        )}
        {actingCaptain && <p className="mt-2 break-words text-sm text-emerald-100" data-nrl-acting-captain>Acting captain · {actingCaptain}</p>}
        {career.scheduledRotation?.returnLineup && <p className="mt-2 text-sm text-emerald-100" data-nrl-active-rotation>
          Saved rotation is active for this match. Changes in Squad apply today. Your usual lineup returns afterward.
        </p>}
        {phase === 'complete' && (
          <Button type="button" size="lg" className="mt-3 px-4" onClick={() => onOpenOffice('history')}><Trophy aria-hidden="true" /> Review this season</Button>
        )}
      </div>

      <OriginCallUps career={career} fixture={match} />
      <OriginRecovery career={career} onAction={onAction} disabled={disabled} />
      {match && <OppositionReport key={`${year}:${match.round}`} career={career} />}

      {match && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-bold">Match tactic</h3>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Match tactic">
              {tactics.map(tactic => (
                <Button key={tactic.id} type="button" size="lg" className="px-3"
                  variant={season.tactic === tactic.id ? 'default' : 'outline'} disabled={disabled}
                  aria-pressed={season.tactic === tactic.id} onClick={() => onAction({ type: 'setTactic', tactic: tactic.id })}>{tactic.label}</Button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{tactics.find(tactic => tactic.id === season.tactic)?.description}{coachTacticNote(coachRole, coachBonus, season.tactic)}</p>
            <AttackPlan key={`${year}:${next.round}`} career={career} onAction={onAction} disabled={disabled} />
            {!career.legacySeason && canPlayLive && (
              <details key={`kicks:${year}:${next.round}`} className="mt-3 rounded-lg border border-border px-3" data-nrl-kicking-plan>
                <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">
                  Last-tackle kicks{season.kickingPlan && ` · ${kickingPlans[kickingPlan].label}`}
                </summary>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Last-tackle kicks">
                  {kickingPlanChoices.map(plan => <Button key={plan} type="button" size="lg" className="px-3"
                    variant={plan === kickingPlan ? 'default' : 'outline'} aria-pressed={plan === kickingPlan} disabled={disabled}
                    onClick={() => onAction({ type: 'setKickingPlan', year, clubId, round: season.round, plan })}>
                    {kickingPlans[plan].label}
                  </Button>)}
                </div>
                <p className="pb-3 pt-2 text-sm text-muted-foreground" aria-live="polite">{kickingPlans[kickingPlan].description}</p>
              </details>
            )}
            {!career.legacySeason && season.kickerId && season.bench && (
              <details className="mt-3 rounded-lg border border-border px-3" data-nrl-penalty-approach>
                <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">
                  Penalty approach{season.penaltyTap && ' · Tap for a try'}
                </summary>
                <p className="pb-2 text-sm text-muted-foreground">For this match, bank two points from a kickable penalty or take a tap for a chance at four or six. A tap can leave you with no points.</p>
                <div className="flex flex-wrap gap-2 pb-3" role="group" aria-label="Penalty approach">
                  {[false, true].map(enabled => <Button key={String(enabled)} type="button" size="lg" className="px-3"
                    variant={enabled === Boolean(season.penaltyTap) ? 'default' : 'outline'} aria-pressed={enabled === Boolean(season.penaltyTap)}
                    disabled={disabled} onClick={() => onAction({ type: 'setPenaltyTap', year, clubId, round: season.round, enabled })}>
                    {enabled ? 'Tap for a try' : 'Take two points'}
                  </Button>)}
                </div>
              </details>
            )}
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-bold">Preparation <span className="ml-1 font-normal text-muted-foreground">· {fitness}% starter fitness</span></h3>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Round preparation">
              <Button type="button" size="lg" className="px-3" variant={season.preparation === 'train' ? 'default' : 'outline'}
                aria-pressed={season.preparation === 'train'} disabled={disabled} onClick={() => onAction({ type: 'prepare', choice: 'train' })}>
                <Zap aria-hidden="true" /> Train
              </Button>
              <Button type="button" size="lg" className="px-3" variant={season.preparation === 'recover' ? 'default' : 'outline'}
                aria-pressed={season.preparation === 'recover'} disabled={disabled} onClick={() => onAction({ type: 'prepare', choice: 'recover' })}>
                <BedDouble aria-hidden="true" /> Recover
              </Button>
              {!career.legacySeason && season.kickerId && (
                <Button type="button" size="lg" className="px-3" variant={season.preparation === 'defensiveDrills' ? 'default' : 'outline'}
                  aria-pressed={season.preparation === 'defensiveDrills'} disabled={disabled}
                  onClick={() => onAction({ type: 'prepare', choice: 'defensiveDrills', year, clubId, round: season.round })}>
                  Defensive drills
                </Button>
              )}
              {!career.legacySeason && season.kickerId && season.bench && (
                <Button type="button" size="lg" className="px-3" variant={season.preparation === 'goalKickingDrills' ? 'default' : 'outline'}
                  aria-pressed={season.preparation === 'goalKickingDrills'} disabled={disabled}
                  onClick={() => onAction({ type: 'prepare', choice: 'goalKickingDrills', year, clubId, round: season.round })}>
                  Goal-kicking drills
                </Button>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {season.preparation === 'train' ? 'Boost attack this round and spend some fitness.'
                : season.preparation === 'recover' ? 'Rest your starters and restore more fitness.'
                  : season.preparation === 'defensiveDrills' ? 'Boost defence this round with the same fitness cost and injury risk as Train.'
                    : season.preparation === 'goalKickingDrills' ? `Add ${NRL_CONVERSION_DRILLS_BOOST} percentage points to your conversion chance. Same fitness cost and injury risk as Train.`
                      : career.legacySeason || !season.kickerId ? 'Train for extra attack or recover to protect fitness.'
                        : season.bench ? 'Train your attack, defence or goal kicking, or recover to protect fitness.'
                          : 'Train for extra attack, drill your defence or recover to protect fitness.'}
            </p>
            {!career.legacySeason && season.kickerId && season.preparation !== null && (
              <Button type="button" size="lg" variant="ghost" className="mt-2 px-3" disabled={disabled}
                onClick={() => onAction({ type: 'prepare', choice: null, year, clubId, round: season.round })}>
                Clear preparation
              </Button>
            )}
            {!career.legacySeason && season.kickerId && <IndividualPreparation career={career} awayRecovery={nrlAwayRecoveryBonus(career)} onAction={onAction} disabled={disabled} />}
            <AwayRecovery career={career} onAction={onAction} disabled={disabled} />
          </div>
        </div>
      )}

      {canPlayLive && (
        <details className="group rounded-xl border border-border bg-card px-4" data-nrl-rotation-preview>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span>{holdable.length > 0 ? 'Hold one reserve for later' : 'Reserve rotation'}</span><ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="pb-4">
            {holdable.length > 0 && (
              <>
                <label htmlFor="nrl-hold-reserve" className="text-sm font-semibold">Opening rotation</label>
                <select id="nrl-hold-reserve" value={selectedHold?.reserveId ?? ''} disabled={disabled}
                  className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={event => setHold(event.target.value ? { year, round: season.round, reserveId: event.target.value } : undefined)}>
                  <option value="">Automatic rotation</option>
                  {holdable.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role}</option>)}
                </select>
              </>
            )}
            {namedReserves.length > 1 && (
              <>
                <label htmlFor="nrl-first-reserve" className="mt-3 block text-sm font-semibold">First reserve</label>
                <select id="nrl-first-reserve" value={namedReserves[0]} aria-describedby="nrl-first-reserve-help" disabled={disabled}
                  className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={event => onAction({ type: 'selectBench', slot: 0, playerId: event.target.value })}>
                  {namedReserves.map(id => {
                    const player = season.squad.find(reserve => reserve.id === id)!;
                    return <option key={id} value={id}>{player.name} · {player.role}</option>;
                  })}
                </select>
                <p id="nrl-first-reserve-help" className="mt-1 text-xs text-muted-foreground">This swaps the selected reserve with the first one on your bench.</p>
              </>
            )}
            {openingCovers.length > 0 && (
              <>
                <label htmlFor="nrl-opening-cover" className="mt-3 block text-sm font-semibold">Trained opening cover</label>
                <select id="nrl-opening-cover" value={season.openingCoverId ?? ''} aria-describedby="nrl-opening-cover-help" disabled={disabled}
                  className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={event => onAction({ type: 'setOpeningCover', year, clubId, round: season.round, reserveId: event.target.value || null })}>
                  <option value="">Use primary positions</option>
                  {openingCovers.map(({ reserve, role }) =>
                    <option key={reserve.id} value={reserve.id}>{reserve.name} · {role}</option>)}
                </select>
                <p id="nrl-opening-cover-help" className="mt-1 text-xs text-muted-foreground">
                  Give one trained reserve the first spell at their second position. It uses a regular interchange spot in Quick Sim and Live.
                </p>
              </>
            )}
            {(season.openInterchange || nrlCanOpenInterchange(season)) && (
              <>
                <label className="mt-2 flex min-h-11 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={Boolean(season.openInterchange)} disabled={disabled}
                    aria-describedby="nrl-open-interchange-help"
                    onChange={event => onAction({ type: 'setOpenInterchange', enabled: event.target.checked, year, clubId, round: season.round })} />
                  Leave the fourth interchange open
                </label>
                <p id="nrl-open-interchange-help" className="text-xs text-muted-foreground">
                  {nrlCanOpenInterchange(season)
                    ? 'With the fourth spot open, three reserves rotate early. The unused reserve stays fresher and their starter gets less rest.'
                    : 'This bench would already use three or fewer automatic reserves.'}
                  {' In Live, bring on one eligible unused reserve at half time or keep the place for 60 minutes.'}
                </p>
                {season.openInterchange && !career.legacySeason && <QuickInterchange season={season} onAction={onAction} disabled={disabled} />}
              </>
            )}
            <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
              {heldReserve
                ? <><span className="font-semibold">Held for later: {heldReserve.name}</span>. Bring them on at half time or after 60 minutes in Live.</>
                : 'Quick Sim and Play Live use the same opening rotation.'}
            </p>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <ReserveRotationList label="Quick Sim rotation" season={season} />
              {heldReserve && <ReserveRotationList label="Live opening rotation" season={season} heldReserveId={heldReserve.id} />}
            </div>
            <DevelopmentAppearances career={career} heldReserveId={heldReserve?.id} />
            <KickoffSelectionPromise career={career} heldReserveId={heldReserve?.id} />
          </div>
        </details>
      )}
      {intensiveMatch && (
        <details className="rounded-xl border border-border bg-card px-4" data-nrl-intensive-match>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Intensive position training</summary>
          <div className="space-y-2 pb-3 text-sm">
            <p>{intensiveMatch.player.name} can finish learning {intensiveMatch.role} one round sooner.</p>
            <p className="text-muted-foreground">The session reduces their kickoff fitness from {intensiveMatch.normal}% to {intensiveMatch.intensive}%.</p>
            <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => onAction({
              type: 'setIntensivePositionTraining', enabled: !intensiveMatch.queued, year, clubId, round: season.round,
              playerId: intensiveMatch.playerId, startedRound: intensiveMatch.startedRound,
            })}>{intensiveMatch.queued ? 'Cancel intensive session' : 'Queue intensive session'}</Button>
          </div>
        </details>
      )}
      {phase !== 'complete' && (
        <div className={canPlayLive ? 'grid grid-cols-2 gap-2' : undefined}>
          {canPlayLive && <Button type="button" size="lg" disabled={disabled || needsJudiciary}
            onClick={() => onAction({ type: 'startLive', hold: selectedHold, captainChallengeRules: true })}>
            Play Live <ArrowRight aria-hidden="true" />
          </Button>}
          <Button type="button" size="lg" className="w-full" variant={canPlayLive ? 'outline' : 'default'}
            disabled={disabled || (needsJudiciary && Boolean(match))} onClick={() => onAction({ type: 'advance' })} data-nrl-advance>
            {match ? 'Quick Sim' : phase === 'regular' ? 'Simulate bye round' : `Simulate ${next.title.toLowerCase()}`}
            {!canPlayLive && <ArrowRight aria-hidden="true" />}
          </Button>
        </div>
      )}
      {intensiveBye && (
        <details className="rounded-xl border border-border bg-card px-4" data-nrl-intensive-bye>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Intensive position training</summary>
          <div className="space-y-2 pb-3 text-sm">
            <p>{intensiveBye.player.name} can finish learning {intensiveBye.role} one round sooner.</p>
            <p className="text-muted-foreground">After the bye they will be {intensiveBye.intensive}% fit instead of {intensiveBye.normal}%. The rest of the squad keeps its usual recovery.</p>
            <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => onAction({
              type: 'runIntensiveBye', year, clubId, round: season.round, playerId: intensiveBye.playerId, startedRound: intensiveBye.startedRound,
            })}>Run intensive bye</Button>
          </div>
        </details>
      )}

      <FastForward key={`fast-forward-${year}`} career={career} onRun={onRun} disabled={disabled} onOpenOffice={onOpenOffice} />

      {phase !== 'regular' && (
        <details className="rounded-xl border border-border bg-card px-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold">Finals bracket</summary>
          <ol className="divide-y divide-border pb-2 text-sm">
            {season.results.filter(result => result.finalsRound).map(result => (
              <li key={result.tieId} className="flex flex-wrap justify-between gap-x-2 py-2">
                <span className="text-muted-foreground">{result.tieId === 'GF' ? 'Grand Final' : `Week ${result.finalsRound}`}</span>
                <strong>{scoreLine(result, year, shortName)}</strong>
              </li>
            ))}
            {next.fixtures.map(fixture => (
              <li key={fixture.tieId} className="flex flex-wrap justify-between gap-x-2 py-2">
                <span className="text-muted-foreground">Up next</span>
                <span>{shortName(year, fixture.homeId)} vs {shortName(year, fixture.awayId)}</span>
              </li>
            ))}
          </ol>
        </details>
      )}

      <SeasonFixtures key={year} career={career} next={next} initialClub={initialFixtureClub} />

      {!showLiveResult && report}
    </section>
  );
}

function IndividualPreparation({ career, awayRecovery, onAction, disabled }: {
  career: NrlCareerState; awayRecovery: number; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const { season } = career;
  const { year, clubId, round, preparation, individualRecoveryId, individualSkillWorkId } = season;
  const players = nrlIndividualRecoveryOptions(season);
  const selected = players.find(player => player.id === individualRecoveryId);
  const preview = selected && nrlIndividualRecoveryPreview(selected, preparation, awayRecovery);
  const trainees = nrlIndividualSkillWorkOptions(career);
  const trainee = trainees.find(player => player.id === individualSkillWorkId);
  const worked = trainee && nrlIndividualSkillWorkProgress(season, trainee.id).appearances;
  const usualPreparation = preparation === 'train' ? 'team training' : preparation === 'defensiveDrills' ? 'defensive drills'
    : preparation === 'goalKickingDrills' ? 'goal-kicking drills' : 'normal preparation';
  return (
    <details className="group mt-2 border-t border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 truncate">Individual recovery{trainees.length > 0 && ' and skill work'}
          {(selected || trainee) && ` · ${(selected ?? trainee)?.name}`}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {preparation === 'recover' ? <p className="text-sm text-muted-foreground">The whole squad is already recovering.</p> : (
        <div className="space-y-2 pb-1">
          <p className="text-sm text-muted-foreground">Give one available player lighter training before this match. The rest of the squad keeps its plan.</p>
          <label htmlFor="nrl-recovery-player" className="block text-sm font-semibold">Player on lighter training</label>
          <select id="nrl-recovery-player" value={individualRecoveryId ?? ''} disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onChange={event => onAction({ type: 'setIndividualRecovery', year, clubId, round, playerId: event.target.value || null })}>
            <option value="">Follow team preparation</option>
            {players.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role} · {player.fitness}% fit</option>)}
          </select>
          {preview && <p className="text-sm text-muted-foreground" role="status">
            Kickoff fitness is {preview.normal}% with {usualPreparation}, {preview.recovery}% with individual recovery.
          </p>}
          {trainees.length > 0 && <div className="space-y-2 border-t border-border pt-2">
            <label htmlFor="nrl-skill-work-player" className="block text-sm font-semibold">Player for extra skill work</label>
            <p className="text-sm text-muted-foreground">Trade four kickoff fitness points for training credit if the player takes the field. After {NRL_SKILL_WORK_APPEARANCES} worked appearances, they can earn one extra OVR this season, up to their potential.</p>
            <select id="nrl-skill-work-player" value={individualSkillWorkId ?? ''} disabled={disabled}
              className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onChange={event => onAction({ type: 'setIndividualSkillWork', year, clubId, round, playerId: event.target.value || null })}>
              <option value="">No extra skill work</option>
              {trainees.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role} · {player.rating} OVR</option>)}
            </select>
            {trainee && worked !== undefined && <p className="text-sm text-muted-foreground" role="status">
              Kickoff fitness is {nrlIndividualRecoveryPreview(trainee, preparation, awayRecovery).normal}% with {usualPreparation}, {nrlMatchFitness(season, trainee, awayRecovery)}% with extra skill work.
              {' '}{Math.min(worked, NRL_SKILL_WORK_APPEARANCES)} of {NRL_SKILL_WORK_APPEARANCES} worked appearances.
              {worked >= NRL_SKILL_WORK_APPEARANCES && ' The extra point can settle on a worked appearance when their rating would otherwise stay steady.'}
            </p>}
          </div>}
        </div>
      )}
    </details>
  );
}

function SquadSeasonStats({ career }: { career: NrlCareerState }) {
  const { season } = career;
  const shortName = useNrlClubName();
  const [scope, setScope] = useState<NrlSquadStatsScope>('all');
  const [playerId, setPlayerId] = useState('');
  const hasFinals = season.results.some(match => match.finalsRound && match.playerScoring);
  const { rows, tracked, played, matchLog } = nrlSquadSeasonStats(season, hasFinals ? scope : 'all');
  const regularRounds = nrlRegularRounds(season.year);
  return (
    <details className="group mt-5 rounded-lg border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Season player stats<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pb-3">
        {hasFinals && (
          <label className="mb-2 block text-sm font-semibold">
            Match scope
            <select value={scope} onChange={event => setScope(event.target.value as NrlSquadStatsScope)}
              className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-xs">
              <option value="all">All matches</option>
              <option value="regular">Regular season</option>
              <option value="finals">Finals</option>
            </select>
          </label>
        )}
        {tracked === 0 ? (
          <p className="text-sm text-muted-foreground">{season.kickerId
            ? 'Player stats appear after your first match.'
            : 'Player match records are unavailable for this saved season. Tracking starts next season.'}</p>
        ) : (
          <>
            <p className="mb-2 text-xs text-muted-foreground">
              Player records cover {tracked} of {played} matches. Apps include starts and games played off the bench.
            </p>
            <details className="group/log mb-3 rounded-lg border border-border px-3">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Player match log<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open/log:rotate-180" />
              </summary>
              <label className="mb-2 block text-sm font-semibold">
                Player
                <select value={playerId} onChange={event => setPlayerId(event.target.value)}
                  className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-xs">
                  <option value="">Choose a player</option>
                  {[...season.squad].sort((a, b) => a.name.localeCompare(b.name)).map(player => (
                    <option key={player.id} value={player.id}>{player.name}</option>
                  ))}
                </select>
              </label>
              {playerId && <ol aria-label="Player match log" tabIndex={0}
                className="max-h-60 divide-y divide-border overflow-y-auto rounded-md pr-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {[...matchLog].reverse().map(({ match, report }) => {
                  const home = match.homeId === season.clubId;
                  const opponent = shortName(season.year, home ? match.awayId : match.homeId);
                  const role = NRL_ROLES[report.starters.indexOf(playerId)];
                  const playedOffBench = match.benchUsed?.includes(playerId);
                  const appearance = role ? `Started at ${role}` : playedOffBench ? 'Interchange' : 'Did not play';
                  const scoring = report.lines.find(line => line.playerId === playerId);
                  const changes = matchRatingReview(career, match);
                  const change = changes?.find(([id]) => id === playerId)?.[1];
                  const review = change ? `${change > 0 ? '+' : ''}${change} OVR`
                    : changes ? 'No OVR change' : 'OVR review unavailable';
                  return <li key={match.round} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-1.5">
                    <span className="font-semibold">{roundLabel(match.round, regularRounds)} {home ? 'vs' : 'at'} {opponent}</span>
                    <span className="text-muted-foreground">
                      {appearance}
                      {(role || playedOffBench) && ` · ${scoring ? nrlScorePoints(scoring) : 0} pts`}
                      {!match.finalsRound && ` · ${review}`}
                    </span>
                  </li>;
                })}
              </ol>}
            </details>
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{season.year} squad stats</caption>
              <thead>
                <tr>
                  <th scope="col" className="py-1">Player</th>
                  <th scope="col" aria-label="Appearances" className="px-1 text-right">Apps</th>
                  <th scope="col" className="px-1 text-right">Starts</th>
                  <th scope="col" aria-label="Bench appearances" className="px-1 text-right">Bench</th>
                  <th scope="col" className="px-1 text-right">Tries</th>
                  <th scope="col" aria-label="Points" className="text-right">Pts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(player => (
                  <tr key={player.id} className="border-t border-border tabular-nums">
                    <th scope="row" className="break-words py-1.5 pr-1 font-medium">{player.name}</th>
                    <td className="px-1 text-right">{player.apps}</td>
                    <td className="px-1 text-right">{player.starts}</td>
                    <td className="px-1 text-right">{player.bench}</td>
                    <td className="px-1 text-right">{player.tries}</td>
                    <td className="text-right">{player.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </details>
  );
}

function SavedLineup({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const shortName = useNrlClubName();
  const summary = useRef<HTMLElement>(null);
  const [active, setActive] = useState<'first' | 'rotation'>('first');
  const [fixtureRound, setFixtureRound] = useState<number>();
  const { season } = career;
  const { year, clubId, round } = season;
  const savedLineup = active === 'first' ? career.savedLineup : career.savedRotationLineup;
  const slot = active === 'rotation' ? 'rotation' : undefined;
  if (disabled || career.legacySeason) return null;
  const selection = nrlMatchdaySelection(season);
  const fixtures = nrlScheduledRotationOptions(career);
  const booking = career.scheduledRotation;
  if (!selection && !booking && !fixtures.length) return null;
  const preview = savedLineup ? nrlSavedLineupPreview(season, savedLineup) : null;
  const matchPlan = nrlSavedMatchPlanPreview(career, active);
  const attack = season.attackPlan ?? 'standard';
  const kicks = season.kickingPlan ?? 'mixed';
  const sameLineup = JSON.stringify(selection) === JSON.stringify(savedLineup);
  const sameSettings = matchPlan?.settings.attackPlan === attack && matchPlan.settings.kickingPlan === kicks;
  const nameOf = (id: string) => season.squad.find(player => player.id === id)?.name;
  const chosen = fixtures.find(fixture => fixture.round === fixtureRound);
  const fixtureLabel = (fixture: NrlFixture) => {
    const home = fixture.homeId === clubId;
    return `Round ${fixture.round} · ${shortName(year, home ? fixture.awayId : fixture.homeId)} (${home ? 'home' : 'away'})`;
  };
  const save = () => {
    if (onAction({ type: 'saveLineup', year, clubId, slot })) summary.current?.focus();
  };
  return (
    <details className="group mt-3 rounded-lg border border-border bg-background px-3">
      <summary ref={summary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Saved lineup<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-3 text-sm">
        {selection && <><p className="text-muted-foreground">Save a first-choice team and a rotation team for this season. Each keeps its starting 13, bench order and goal kicker.</p>
        <div role="group" aria-label="Saved lineup slot" className="grid grid-cols-2 gap-2">
          <Button type="button" size="lg" variant={active === 'first' ? 'secondary' : 'outline'} className="px-2" aria-pressed={active === 'first'} onClick={() => setActive('first')}>First choice</Button>
          <Button type="button" size="lg" variant={active === 'rotation' ? 'secondary' : 'outline'} className="px-2" aria-pressed={active === 'rotation'} onClick={() => setActive('rotation')}>Rotation</Button>
        </div></>}
        {preview && (
          <div className="space-y-2 text-muted-foreground" role="status">
            {preview.replacements > 0 && <p>Saved picks adjusted for this round: {preview.replacements}.</p>}
            {preview.changes.length > 0 && (
              <ul className="divide-y divide-border">
                {preview.changes.map(({ role, toId }) => <li key={role} className="py-1">
                  <span className="font-semibold text-foreground">{role}</span> · {nameOf(toId)}
                </li>)}
              </ul>
            )}
            {preview.benchChanged && <p>Bench order changes to {preview.next.bench!.map(nameOf).join(', ')}.</p>}
            {preview.kickerChanged && <p>Goal kicker changes to {nameOf(preview.next.kickerId!)}.</p>}
            {!preview.changed && <p>Your current lineup matches the preview.</p>}
          </div>
        )}
        {selection && <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" variant="outline" className="px-3"
            disabled={sameLineup} onClick={save}>
            {savedLineup ? 'Replace saved lineup' : 'Save this lineup'}
          </Button>
          {preview && <Button type="button" size="lg" className="px-3" disabled={!preview.changed} onClick={() => {
            if (onAction({ type: 'applySavedLineup', previewKey: preview.key, slot })) summary.current?.focus();
          }}>Apply saved lineup</Button>}
        </div>}
        {selection && <section className="space-y-2 border-t border-border pt-2" aria-labelledby="nrl-saved-match-plan">
          <h3 id="nrl-saved-match-plan" className="font-semibold">Match plan</h3>
          <p className="text-muted-foreground">Save your current team, attack plan and last-tackle kicks to this slot. Replacing only the lineup keeps its saved tactics.</p>
          {matchPlan && <div className="space-y-1 text-muted-foreground" role="status">
            <p>Attack plan · {attack !== matchPlan.settings.attackPlan && attackPlanLabel(attack) + ' → '}{attackPlanLabel(matchPlan.settings.attackPlan)}</p>
            <p>Last-tackle kicks · {kicks !== matchPlan.settings.kickingPlan && kickingPlans[kicks].label + ' → '}{kickingPlans[matchPlan.settings.kickingPlan].label}</p>
            {!matchPlan.available && <p>The saved attack plan is unavailable for this fixture.</p>}
            {matchPlan.available && !matchPlan.changed && <p>This match already uses the saved plan.</p>}
          </div>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" variant="outline" className="px-3" disabled={sameLineup && sameSettings} onClick={() => {
              if (onAction({ type: 'saveMatchPlan', year, clubId, round, slot: active })) summary.current?.focus();
            }}>Save current match plan</Button>
            {matchPlan && <Button type="button" size="lg" className="px-3" disabled={!matchPlan.available || !matchPlan.changed} onClick={() => {
              if (onAction({ type: 'applySavedMatchPlan', year, clubId, round, slot: active, previewKey: matchPlan.key })) summary.current?.focus();
            }}>Apply saved match plan</Button>}
          </div>
        </section>}
        {booking ? <div className="space-y-2 border-t border-border pt-2" data-nrl-scheduled-rotation>
          <p className="font-semibold" role="status">{fixtureLabel(booking.fixture)}. {booking.returnLineup ? 'Rotation active.' : 'Rotation scheduled.'}</p>
          <Button type="button" size="lg" variant="outline" onClick={() => {
            if (onAction({ type: 'cancelRotation', year, clubId, round })) summary.current?.focus();
          }}>Cancel scheduled rotation</Button>
        </div> : (active === 'rotation' || !selection) && fixtures.length > 0 && (
          <div className="space-y-2 border-t border-border pt-2">
            <label htmlFor="nrl-rotation-fixture" className="block font-semibold">Fixture for saved rotation</label>
            <select id="nrl-rotation-fixture" value={chosen?.round ?? ''} aria-describedby="nrl-rotation-fixture-help"
              className="min-h-11 w-full rounded-lg border border-input bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onChange={event => setFixtureRound(Number(event.target.value))}>
              <option value="">Choose a fixture</option>
              {fixtures.map(fixture => <option key={fixture.round} value={fixture.round}>{fixtureLabel(fixture)}</option>)}
            </select>
            <p id="nrl-rotation-fixture-help" className="text-muted-foreground">
              This saves a copy of your rotation lineup for one match. Unavailable players are replaced before kickoff. Your usual selection returns afterward.
            </p>
            <Button type="button" size="lg" variant="outline" disabled={!chosen} onClick={() => {
              if (chosen && onAction({ type: 'scheduleRotation', year, clubId, round, fixtureRound: chosen.round })) {
                setFixtureRound(undefined);
                summary.current?.focus();
              }
            }}>Schedule saved rotation</Button>
          </div>
        )}
      </div>
    </details>
  );
}

function PositionTraining({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const summary = useRef<HTMLElement>(null);
  const [playerId, setPlayerId] = useState('');
  const [role, setRole] = useState<NrlRole | ''>('');
  const { season, legacySeason } = career;
  if (legacySeason) return null;
  const course = nrlPositionTraining(career);
  const intensiveRound = course?.intensiveBye ?? course?.intensiveMatch;
  const candidates = nrlPositionTrainingCandidates(career);
  const player = candidates.find(candidate => candidate.id === playerId);
  const roles = player ? nrlRetrainingRoles(player.role) : [];
  const trained = season.squad.filter(player => player.secondaryRole);
  return (
    <details className="group mt-3 rounded-lg border border-border bg-background px-3">
      <summary ref={summary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Position training<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-3 text-sm">
        <p className="text-muted-foreground">Train one player at a time. A course normally takes {NRL_POSITION_TRAINING_ROUNDS} rounds, including byes, and adds one position you can select in the starting 13.</p>
        {course ? (
          <div className="space-y-2">
            <p role="status" className="font-semibold">{course.player.name} is learning {course.role}. {course.remaining} {course.remaining === 1 ? 'round' : 'rounds'} left.</p>
            {intensiveRound && <p className="text-muted-foreground">Intensive training completed in Round {intensiveRound}.</p>}
            <Button type="button" size="lg" variant="outline" className="px-3"
              disabled={disabled || Boolean(season.live && season.intensivePositionTrainingId)} onClick={() => {
              if (onAction({ type: 'cancelPositionTraining', year: season.year, clubId: season.clubId, playerId: course.playerId, role: course.role, startedRound: course.startedRound })) summary.current?.focus();
            }}>Cancel training</Button>
          </div>
        ) : candidates.length ? (
          <div className="space-y-2">
            <label className="block font-semibold">
              Player to train
              <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2" disabled={disabled}
                value={player?.id ?? ''} onChange={event => { setPlayerId(event.target.value); setRole(''); }}>
                <option value="">Choose a player</option>
                {candidates.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.role}</option>)}
              </select>
            </label>
            {player && <label className="block font-semibold">
              Position to learn
              <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2" disabled={disabled}
                value={role} onChange={event => setRole(event.target.value as NrlRole | '')}>
                <option value="">Choose a position</option>
                {roles.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>}
            <Button type="button" size="lg" className="px-3" disabled={disabled || !player || !role} onClick={() => {
              if (role && onAction({ type: 'startPositionTraining', year: season.year, clubId: season.clubId, round: season.round, playerId, role })) {
                setPlayerId('');
                setRole('');
                summary.current?.focus();
              }
            }}>Start position training</Button>
          </div>
        ) : <p className="text-muted-foreground">{career.retired ? 'Your learned positions are available to review.'
          : season.live ? 'Finish the live match before starting training.'
          : season.phase !== 'regular' || season.round + NRL_POSITION_TRAINING_ROUNDS - 1 > nrlRegularRounds(season.year)
            ? 'New courses need four regular-season rounds remaining.' : 'No fit player is eligible for a new course.'}</p>}
        {trained.length > 0 && (
          <>
            <h3 className="font-semibold">Additional positions</h3>
            <ul className="space-y-1 text-muted-foreground">
              {trained.map(player => <li key={player.id}>{player.name} · {player.secondaryRole}</li>)}
            </ul>
          </>
        )}
      </div>
    </details>
  );
}

function ReserveGradeDevelopment({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const summary = useRef<HTMLElement>(null);
  const [playerId, setPlayerId] = useState('');
  const [training, setTraining] = useState('');
  const { season } = career;
  const { year, clubId, round, reserveGrade } = season;
  if (career.legacySeason || career.retired || season.phase !== 'regular') return null;
  const candidates = nrlReserveGradeCandidates(career);
  const selected = candidates.find(player => player.id === playerId);
  const roles = selected && !selected.secondaryRole ? nrlRetrainingRoles(selected.role) : [];
  const role = roles.find(option => option === training);
  const learnedRole = reserveGrade?.role;
  const assigned = reserveGrade && season.squad.find(player => player.id === reserveGrade.playerId);
  const remaining = nrlReserveGradeRemaining(season);
  const coach = nrlReserveCoachQuote(career);
  if (!assigned && !candidates.length) return null;
  return (
    <details className="group mt-3 rounded-lg border border-border bg-background px-3">
      <summary ref={summary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Reserve-grade development<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-3 text-sm">
        <p className="text-muted-foreground">Send one eligible young player each season for {NRL_RESERVE_GRADE_ROUNDS} regular rounds, including byes. They stay contracted and count against your cap. Choose a rating point or an available second position.</p>
        {assigned ? <>
          <p role="status" className="font-semibold">{remaining
            ? `${assigned.name} is in reserve grade${learnedRole ? ` to learn ${learnedRole}` : ''}. ${remaining} ${remaining === 1 ? 'round' : 'rounds'} left.`
            : reserveGrade?.recalledRound !== undefined ? `${assigned.name} was recalled early. ${learnedRole ? 'Course unfinished.' : 'No rating gain.'}`
              : learnedRole ? `${assigned.name} completed the spell and learned ${learnedRole}.`
                : `${assigned.name} completed the spell and gained one rating point.`}</p>
          {coach && <div className="space-y-2">
            <p className="text-muted-foreground">Book extra coaching to move selection and {learnedRole ? 'the qualification' : 'the rating award'} from Round {coach.currentReturn} to Round {coach.fasterReturn}.</p>
            {coach.reason ? <p className="text-muted-foreground">{coach.reason}</p>
              : <Button type="button" size="lg" className="px-3" disabled={disabled} onClick={() => {
                if (onAction({ type: 'bookReserveCoach', year, clubId, round, playerId: assigned.id })) summary.current?.focus();
              }}>Book reserve coach for {aud.format(coach.cost)}</Button>}
          </div>}
          {reserveGrade?.acceleratedRound !== undefined && <p className="text-muted-foreground">Reserve coaching booked in Round {reserveGrade.acceleratedRound}. Early recall still gives up {learnedRole ? 'the qualification' : 'the rating point'}.</p>}
          {remaining > 0 && <Button type="button" size="lg" variant="outline" className="px-3" disabled={disabled} onClick={() => {
            if (onAction({ type: 'recallReserveGrade', year, clubId, round, playerId: assigned.id })) summary.current?.focus();
          }}>Recall player</Button>}
        </> : <>
          <label className="block font-semibold">
            Player for reserve grade
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2" disabled={disabled}
              value={selected?.id ?? ''} onChange={event => { setPlayerId(event.target.value); setTraining(''); }}>
              <option value="">Choose a player</option>
              {candidates.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role}</option>)}
            </select>
          </label>
          {roles.length > 0 && <label className="block font-semibold">
            Reserve-grade plan
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2" disabled={disabled}
              value={role ?? ''} onChange={event => setTraining(event.target.value)}>
              <option value="">Gain 1 OVR</option>
              {roles.map(option => <option key={option} value={option}>Learn {option}</option>)}
            </select>
          </label>}
          {selected && <p className="text-muted-foreground">Unavailable for first grade during the spell. An early recall gives up {role ? 'the new position' : 'the rating point'}.</p>}
          <Button type="button" size="lg" className="px-3" disabled={disabled || !selected} onClick={() => {
            if (selected && onAction({ type: 'startReserveGrade', year, clubId, round, playerId: selected.id, role })) {
              setPlayerId('');
              setTraining('');
              summary.current?.focus();
            }
          }}>Start reserve-grade spell</Button>
        </>}
      </div>
    </details>
  );
}

function Squad({ career, onAction, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; disabled: boolean;
}) {
  const shortName = useNrlClubName();
  const swapSummary = useRef<HTMLElement>(null);
  const { season } = career;
  const bench = nrlBench(season);
  const starters = new Set(Object.values(season.lineup));
  const availability = nrlUnavailable(season);
  const originAbsences = nrlClubOriginAbsences(season);
  const injuries = nrlInjuries(season);
  const bans = season.judiciary && nrlJudiciaryBans(season);
  const pendingCase = judiciaryNeedsResponse(season) ? nrlJudiciaryCase(season)?.playerId : undefined;
  const reserveGradeId = nrlReserveGradeRemaining(season) ? season.reserveGrade?.playerId : undefined;
  const leaders = nrlScoringLeaders(season);
  const tryLeaders = nrlTryLeaders(leaders);
  const unavailable = season.squad.filter(player => availability.has(player.id));
  const reserves = season.squad.filter(player => !starters.has(player.id) && !availability.has(player.id));
  const proposal = disabled ? null : nrlFitLineup(season, nrlAwayRecoveryBonus(career));
  const starterSwaps = disabled ? [] : nrlStarterSwaps(season);
  const nameOf = (id: string) => season.squad.find(player => player.id === id)?.name;
  const captainOutsideStartingSide = season.captainId && !starters.has(season.captainId);
  const viceOutsideStartingSide = season.viceCaptainId && !starters.has(season.viceCaptainId);
  const backupOutsideStartingSide = season.backupKickerId && !starters.has(season.backupKickerId);
  const squadName = (id: string, name: string) =>
    career.openingRoster && !isNrlNamedPlayer(id) ? name + ' (generated)' : name;
  const seasonRatingChanges = new Map<string, number>();
  const skillWorkIds = new Set<string>();
  let clubMatches = 0;
  let reviewedMatches = 0;
  for (const match of season.results) {
    if (match.finalsRound !== undefined || (match.homeId !== season.clubId && match.awayId !== season.clubId)) continue;
    clubMatches++;
    if (match.individualSkillWorkId) skillWorkIds.add(match.individualSkillWorkId);
    if (!match.ratingChanges) continue;
    reviewedMatches++;
    for (const [id, delta] of match.ratingChanges) seasonRatingChanges.set(id, (seasonRatingChanges.get(id) ?? 0) + delta);
  }
  const changedPlayers = season.squad.filter(player => seasonRatingChanges.has(player.id));
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="nrl-squad">
      <h2 id="nrl-squad" className="font-display text-lg font-bold">Starting 13</h2>
      <p className="mt-1 text-sm text-muted-foreground">{career.openingRoster
        ? 'Side assignments and prop slots are editable game assignments. Choose a fit starter for each position.'
        : 'Players and ratings are fictional. Choose a fit starter for each position.'}</p>
      {!career.legacySeason && <details className="group mt-3 rounded-lg border border-border bg-background px-3">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Rating changes<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
        </summary>
        <div className="pb-3 text-sm">
          <p className="text-muted-foreground">Player ratings can rise or fall by 1 OVR at a time during the regular season. New seasons begin with the ratings players finished on.</p>
          {career.ratingReview && <p className="mt-2 font-semibold">Round {career.ratingReview.round} review</p>}
          {career.ratingReview?.changes.length ? (
            <ul aria-label="Recent rating changes" className="mt-1 divide-y divide-border">
              {career.ratingReview.changes.map(([id, delta]) => <li key={id} className="flex flex-wrap justify-between gap-x-3 py-1">
                <span>{nameOf(id)}</span><span className="font-semibold tabular-nums">{delta > 0 ? '+' : ''}{delta} OVR</span>
              </li>)}
            </ul>
          ) : <p className="mt-1 text-muted-foreground">No rating changes to show for your club.</p>}
          <section className="mt-3 border-t border-border pt-3" aria-labelledby="nrl-season-rating-progress">
            <h3 id="nrl-season-rating-progress" className="font-semibold">Season rating progress</h3>
            {clubMatches ? (
              <p className="mt-1 text-muted-foreground">Reviews recorded for {reviewedMatches} of {clubMatches} regular-season club matches.</p>
            ) : <p className="mt-1 text-muted-foreground">Play a regular-season club match to start this review.</p>}
            {changedPlayers.length > 0 ? (
              <>
                <p className="mt-1 text-muted-foreground">The totals add up match reviews. Current OVR also reflects reserve-grade development.</p>
                <ul className="mt-1 divide-y divide-border">
                  {changedPlayers.map(({ id, name, rating }) => {
                    const delta = seasonRatingChanges.get(id) ?? 0;
                    return <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1">
                      <span className="min-w-0 break-words">{squadName(id, name)}</span>
                      <span className="font-semibold tabular-nums">{rating} OVR · {delta > 0 ? '+' : ''}{delta} from reviews</span>
                    </li>;
                  })}
                </ul>
              </>
            ) : clubMatches > 0 && (
              <p className="mt-1 text-muted-foreground">{reviewedMatches ? 'All recorded ratings held steady.' : 'Season rating history is unavailable for these matches.'}</p>
            )}
          </section>
          {skillWorkIds.size > 0 && <section className="mt-3 border-t border-border pt-3" aria-labelledby="nrl-skill-work-progress">
            <h3 id="nrl-skill-work-progress" className="font-semibold">Individual skill work</h3>
            <ul className="mt-1 divide-y divide-border">
              {[...skillWorkIds].map(id => {
                const { appearances, earned } = nrlIndividualSkillWorkProgress(season, id);
                return <li key={id} className="flex flex-wrap justify-between gap-x-3 py-1">
                  <span>{nameOf(id)}</span>
                  <span className="font-semibold tabular-nums">{appearances} worked {appearances === 1 ? 'appearance' : 'appearances'}
                    {earned ? ' · +1 OVR earned' : ` · ${Math.min(appearances, NRL_SKILL_WORK_APPEARANCES)} of ${NRL_SKILL_WORK_APPEARANCES} toward +1 OVR`}</span>
                </li>;
              })}
            </ul>
          </section>}
        </div>
      </details>}
      {proposal && (
        <details className="group mt-3 rounded-lg border border-border bg-background px-3" data-nrl-fit-lineup>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Suggest a fit lineup<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="pb-3 text-sm">
            {proposal.changes.length > 0 ? (
              <>
                <p className="text-muted-foreground">Picks use each player’s position, rating and match fitness.</p>
                <ul className="mt-2 divide-y divide-border">
                  {proposal.changes.map(({ role, fromId, toId }) => (
                    <li key={role} className="py-1">
                      <p className="font-semibold">{role}</p>
                      <p className="text-muted-foreground">{nameOf(fromId)} → {nameOf(toId)}</p>
                    </li>
                  ))}
                </ul>
                {proposal.next.kickerId && proposal.next.kickerId !== season.kickerId && (
                  <p className="mt-2 text-muted-foreground">Goal kicker changes to {nameOf(proposal.next.kickerId)}.</p>
                )}
                <Button type="button" size="lg" variant="outline" className="mt-2 w-full px-3"
                  onClick={() => onAction({ type: 'applyFitLineup', previewKey: proposal.key })}>
                  Apply fit lineup
                </Button>
              </>
            ) : <p className="text-muted-foreground">Your current starters already match the suggestion.</p>}
          </div>
        </details>
      )}
      <SavedLineup career={career} onAction={onAction} disabled={disabled} />
      <PositionTraining career={career} onAction={onAction} disabled={disabled} />
      <ReserveGradeDevelopment career={career} onAction={onAction} disabled={disabled} />
      {season.injuryTracking ? (
        <section className="mt-4 rounded-lg border border-border bg-background p-3" aria-labelledby="nrl-availability" data-nrl-availability>
          <h3 id="nrl-availability" className="text-sm font-semibold">Availability</h3>
          {unavailable.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Everyone is available.</p> : (
            <>
              <ul className="mt-1 divide-y divide-border text-sm">
                {unavailable.map(player => {
                  const remaining = availability.get(player.id)!;
                  const ban = bans?.get(player.id);
                  const injuryRounds = injuries.get(player.id);
                  let forecast: string | undefined;
                  const { year, clubId, round } = season;
                  const canForecast = season.phase === 'regular' && player.id !== pendingCase && player.id !== reserveGradeId;
                  if ((injuryRounds || ban) && canForecast) {
                    const first = nrlRegularReturnFixture(season, injuryRounds ?? 0, ban ?? 0);
                    forecast = first
                      ? `Can return: Round ${first.round} vs ${shortName(year, first.opponent)}`
                      : ban ? 'No regular-season fixture left after the suspension and any recovery.'
                        : 'No regular-season fixture left after recovery.';
                  }
                  const physio = injuryRounds && injuryRounds >= 2 && !season.physio && season.phase === 'regular'
                    && !career.legacySeason && nrlPhysioQuote(career, player.id);
                  const treated = physio && physio.ok && canForecast ? nrlRegularReturnFixture(season, physio.after, ban ?? 0) : undefined;
                  return <li key={player.id} className="py-1">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span>{player.name} · {player.role}</span>
                      <span className="text-muted-foreground">{originAbsences.includes(player.id) ? 'On State of Origin duty'
                        : player.id === season.originRestId ? 'Rested after State of Origin'
                        : player.id === reserveGradeId ? 'On reserve-grade development'
                        : ban ? `Suspended for ${ban} club ${ban === 1 ? 'match' : 'matches'}`
                        : `Out for ${remaining} ${remaining === 1 ? 'round' : 'rounds'}`}</span>
                    </div>
                    {ban && injuryRounds && <p className="text-xs text-muted-foreground">Out for {injuryRounds} {injuryRounds === 1 ? 'round' : 'rounds'}</p>}
                    {forecast && <p className="mt-0.5 text-xs text-muted-foreground" data-nrl-injury-return={player.id}>{forecast}</p>}
                    {physio && <details className="mt-1 rounded-md border border-border px-2" data-nrl-physio-choice>
                      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Physio session for {player.name}</summary>
                      <div className="space-y-2 border-t border-border pb-2 pt-2 text-sm">
                        {physio.ok === false ? <p className="text-muted-foreground">{physio.reason}</p> : <>
                          <p className="text-muted-foreground">Recovery would take {physio.after} {physio.after === 1 ? 'round' : 'rounds'} instead of {physio.before}.</p>
                          {treated && <p>Can return after physio: Round {treated.round} vs {shortName(year, treated.opponent)}</p>}
                          <p className="text-xs text-muted-foreground">One session per season. The player still sits out this round.</p>
                          <Button type="button" size="lg" variant="outline" className="max-w-full whitespace-normal px-2"
                            disabled={disabled} onClick={() => onAction({ type: 'bookPhysio', year, clubId, round, playerId: player.id })}>
                            Book physio for {aud.format(physio.cost)}
                          </Button>
                        </>}
                      </div>
                    </details>}
                  </li>;
                })}
              </ul>
              <p className="mt-1 text-xs text-muted-foreground">Byes count toward recovery. Utility cover plays below their usual rating.</p>
            </>
          )}
          {season.physio && <p className="mt-2 text-xs text-muted-foreground" data-nrl-physio-receipt>
            Physio booked for {nameOf(season.physio.playerId)} in Round {season.physio.round}.
          </p>}
        </section>
      ) : <p className="mt-2 text-sm text-muted-foreground">Availability tracking starts next season for this save.</p>}
      <SquadSeasonStats career={career} />
      <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {NRL_ROLES.map((role, index) => (
          <div key={role} className="min-w-0">
            <label htmlFor={`nrl-starter-${index}`} className="mb-1 block text-sm font-semibold">{role}</label>
            <select id={`nrl-starter-${index}`} value={season.lineup[role]} disabled={disabled || season.phase === 'complete'}
              className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              onChange={event => onAction({ type: 'selectStarter', role, playerId: event.target.value })}>
              {nrlStarterOptions(season, role).map(player => (
                <option key={player.id} value={player.id}>{squadName(player.id, player.name)} · {player.rating} OVR · {player.fitness}% fit{player.secondaryRole === role ? ' · Trained cover' : player.role !== role ? ' · Utility cover' : ''}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {starterSwaps.length > 0 && (
        <details className="group mt-4 rounded-lg border border-border px-3">
          <summary ref={swapSummary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Swap starters <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            {starterSwaps.map(swap => (
              <Button key={swap.fromRole + ':' + swap.toRole} type="button" variant="outline" className="h-auto min-h-11 justify-start whitespace-normal py-2 text-left"
                onClick={event => {
                  if (!onAction(swap)) return;
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  swapSummary.current?.focus();
                }}>
                Swap {nameOf(swap.fromPlayerId)} ({swap.fromRole}) and {nameOf(swap.toPlayerId)} ({swap.toRole})
              </Button>
            ))}
          </div>
        </details>
      )}
      {season.kickerId ? (
        <div className="mt-5 border-t border-border pt-4">
          <label htmlFor="nrl-goal-kicker" className="block text-sm font-semibold">Goal kicker</label>
          <select id="nrl-goal-kicker" value={season.kickerId} disabled={disabled || season.phase === 'complete'}
            className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:max-w-xs"
            onChange={event => onAction({ type: 'setKicker', playerId: event.target.value })}>
            {season.squad.filter(player => starters.has(player.id)).map(player => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">Your kicker gets credit for conversions and penalty goals.</p>
          <label htmlFor="nrl-backup-goal-kicker" className="mt-3 block text-sm font-semibold">Backup goal kicker</label>
          <select id="nrl-backup-goal-kicker" value={season.backupKickerId ?? ''} aria-describedby="nrl-backup-goal-kicker-help"
            disabled={disabled || season.phase === 'complete'}
            className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:max-w-xs"
            onChange={event => onAction({ type: 'setBackupKicker', playerId: event.target.value || null, year: season.year, clubId: season.clubId, round: season.round })}>
            <option value="">No backup selected</option>
            {backupOutsideStartingSide && <option value={season.backupKickerId}>{nameOf(season.backupKickerId!)} · Outside starting 13</option>}
            {season.squad.filter(player => starters.has(player.id) && (player.id !== season.kickerId || player.id === season.backupKickerId)).map(player => (
              <option key={player.id} value={player.id}>{player.name}{player.id === season.kickerId && ' · On duty'}</option>
            ))}
          </select>
          <p id="nrl-backup-goal-kicker-help" className="mt-1 text-xs text-muted-foreground">If your kicker leaves the starting 13, your backup takes over if they still start. Otherwise the halfback takes over.</p>
        </div>
      ) : <p className="mt-3 text-sm text-muted-foreground">Player scoring starts next season for this save.</p>}
      {season.kickerId && (
        <div className="mt-5 border-t border-border pt-4">
          <label htmlFor="nrl-club-captain" className="block text-sm font-semibold">Club captain</label>
          <select id="nrl-club-captain" value={season.captainId ?? ''} aria-describedby="nrl-club-captain-help"
            disabled={disabled || season.phase === 'complete'}
            className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:max-w-xs"
            onChange={event => onAction({ type: 'setCaptain', playerId: event.target.value || null, year: season.year, clubId: season.clubId, round: season.round })}>
            <option value="">No captain selected</option>
            {captainOutsideStartingSide && <option value={season.captainId}>{nameOf(season.captainId!)} · Outside starting 13</option>}
            {season.squad.filter(player => starters.has(player.id)).map(player => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </select>
          <p id="nrl-club-captain-help" className="mt-1 text-xs text-muted-foreground">
            Choose a starter. Your captain adds {NRL_CAPTAIN_DEFENCE} defence when they lead the starting 13 at kickoff or after half time.
          </p>
          {season.captainId && <>
            <label htmlFor="nrl-vice-captain" className="mt-3 block text-sm font-semibold">Vice-captain</label>
            <select id="nrl-vice-captain" value={season.viceCaptainId ?? ''} aria-describedby="nrl-vice-captain-help"
              disabled={disabled || season.phase === 'complete'}
              className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:max-w-xs"
              onChange={event => onAction({ type: 'setViceCaptain', playerId: event.target.value || null, year: season.year, clubId: season.clubId, round: season.round })}>
              <option value="">No vice-captain selected</option>
              {viceOutsideStartingSide && <option value={season.viceCaptainId}>{nameOf(season.viceCaptainId!)} · Outside starting 13</option>}
              {season.squad.filter(player => starters.has(player.id) && player.id !== season.captainId).map(player => (
                <option key={player.id} value={player.id}>{player.name}</option>
              ))}
            </select>
            <p id="nrl-vice-captain-help" className="mt-1 text-xs text-muted-foreground">The vice-captain gives the same {NRL_CAPTAIN_DEFENCE} defence when they are on and the club captain is off.</p>
          </>}
        </div>
      )}
      <div className="mt-5 border-t border-border pt-4">
        <h3 className="font-display text-lg font-bold">Interchange bench</h3>
        <p className="mt-1 text-sm text-muted-foreground">Name six reserves. Quick sim uses up to {NRL_MAX_BENCH_USED} in order to cover different positions. Players who come on use fitness.</p>
        <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {Array.from({ length: NRL_BENCH_SIZE }, (_, slot) => (
            <div key={slot} className="min-w-0">
              <label htmlFor={`nrl-reserve-${slot}`} className="mb-1 block text-sm font-semibold">Reserve {slot + 14}</label>
              <select id={`nrl-reserve-${slot}`} value={bench[slot] ?? ""} disabled={disabled || season.phase === "complete"}
                className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                onChange={event => onAction({ type: "selectBench", slot, playerId: event.target.value })}>
                {reserves.map(player => <option key={player.id} value={player.id}>{squadName(player.id, player.name)} · {player.role} · {player.fitness}% fit</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>
      {season.kickerId && leaders.length > 0 && (
        <section className="mt-5 border-t border-border pt-4" aria-labelledby="nrl-scoring-leaders" data-nrl-scoring-leaders>
          <h3 id="nrl-scoring-leaders" className="font-display text-lg font-bold">Scoring leaders</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <h4 className="text-sm font-semibold">Tries</h4>
              <ol className="mt-1 space-y-1 text-sm text-muted-foreground">
                {tryLeaders.slice(0, 3).map(player => <li key={player.playerId}>{player.name} · {player.tries}</li>)}
                {tryLeaders.length === 0 && <li>No tries yet.</li>}
              </ol>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Points</h4>
              <ol className="mt-1 space-y-1 text-sm text-muted-foreground">
                {leaders.slice(0, 3).map(player => <li key={player.playerId}>{player.name} · {player.points}</li>)}
              </ol>
            </div>
          </div>
        </section>
      )}
    </section>
  );
}

const finalsRaceLabels = { secured: 'Secured', open: 'Still open', out: 'Out of reach' } as const;

function LeaguePlayerLeaders({ book }: { book: NonNullable<NrlCareerState['leagueBook']> }) {
  const shortName = useNrlClubName();
  const [open, setOpen] = useState(false);
  const leaders = open ? nrlLeagueLeaders(book).filter(row => row.tries > 0).slice(0, 10) : [];
  return (
    <details className="mt-3 rounded-lg border border-border bg-background px-3" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        League player leaders
      </summary>
      {open && (leaders.length > 0 ? <table aria-label={book.year + ' try leaders'} className="mb-3 w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr><th scope="col">Player</th><th scope="col" className="px-2 text-right">Starts</th><th scope="col" className="text-right">Tries</th></tr>
        </thead>
        <tbody>
          {leaders.map(player => <tr key={player.clubId + ':' + player.playerId} className="border-t border-border">
            <th scope="row" className="break-words py-1 font-medium">
              {player.name} <span className="block text-xs text-muted-foreground sm:inline">{shortName(book.year, player.clubId)}</span>
            </th>
            <td className="px-2 text-right tabular-nums">{player.starts}</td>
            <td className="text-right font-semibold tabular-nums">{player.tries}</td>
          </tr>)}
        </tbody>
      </table> : <p className="pb-3 text-sm text-muted-foreground">No tries recorded yet.</p>)}
    </details>
  );
}

function Ladder({ career, onAction, onOpenShortlist, onFollowClub, disabled }: {
  career: NrlCareerState; onAction: (action: NrlCareerAction) => boolean; onOpenShortlist: () => void;
  onFollowClub: (clubId: string) => void; disabled: boolean;
}) {
  const shortName = useNrlClubName();
  const fullName = useNrlClubName('full');
  const { season } = career;
  const [showForm, setShowForm] = useState(false);
  const [scoutOpen, setScoutOpen] = useState(false);
  const [scoutClubId, setScoutClubId] = useState('');
  const [ladderYear, setLadderYear] = useState(season.year);
  const pastLadders = nrlPastLadders(career);
  const past = pastLadders.find(row => row.year === ladderYear);
  const liveRows = past ? [] : nrlLadder(season);
  const rows = past && 'rows' in past ? past.rows : liveRows;
  const race = past ? null : nrlFinalsRace(season, liveRows);
  const form = !past && showForm ? nrlLeagueForm(season) : null;
  const clubs = nrlSeasonPlan(season.year).clubs;
  const rivals = clubs.filter(club => club.id !== season.clubId);
  const rival = !past && scoutOpen ? rivals.find(club => club.id === scoutClubId) : undefined;
  const rivalName = rival && fullName(season.year, rival.id);
  const rank = rows.findIndex(row => row.clubId === rival?.id && row.played > 0) + 1;
  const rivalSquad = rival ? nrlRivalSquad(career, rival.id) : [];
  const book = past ? (career.latestLeagueBook?.year === past.year ? career.latestLeagueBook : undefined) : career.leagueBook;
  const rivalStats = rival && book?.fixtures.length
    ? new Map(nrlLeagueLeaders(book, rival.id).map(row => [row.playerId, row]))
    : null;
  const shortlist = career.shortlist ?? [];
  const yearPicker = pastLadders.length > 0 && (
    <div className="mt-2">
      <label htmlFor="nrl-ladder-year" className="mr-3 text-sm font-semibold">Ladder season</label>
      <select id="nrl-ladder-year" value={past?.year ?? season.year} onChange={event => setLadderYear(Number(event.target.value))}
        className="min-h-11 max-w-full rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <option value={season.year}>{season.year} current season</option>
        {pastLadders.map(({ year }) => <option key={year} value={year}>{year}</option>)}
      </select>
    </div>
  );
  return (
    <section className="rounded-xl border border-border bg-card p-3 sm:p-4" aria-labelledby="nrl-ladder">
      <h2 id="nrl-ladder" className="font-display text-lg font-bold">{past?.year ?? season.year} ladder</h2>
      {yearPicker}
      {past && 'ranked' in past ? (
        <>
          <p className="mt-2 text-sm text-muted-foreground">This save only recorded these finishing places.</p>
          <ol aria-label={`${past.year} saved ladder places`} className="mt-2 divide-y divide-border">
            {past.ranked.map(({ clubId, rank }) => <li key={clubId} className="flex gap-3 py-2 text-sm">
              <span className="w-7 shrink-0 tabular-nums">{rank}</span>
              <span>{fullName(past.year, clubId)}{clubId === past.managedClubId && ' · Managed club'}</span>
            </li>)}
          </ol>
        </>
      ) : (
      <>
      {!past && race && (
        <details className="mt-2 rounded-lg border border-border bg-background px-3" data-nrl-finals-race>
          <summary className="flex min-h-11 cursor-pointer items-center rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Finals race
          </summary>
          <div className="space-y-2 pb-3 text-sm">
            <dl className="grid grid-cols-2 gap-2">
              <div>
                <dt className="text-muted-foreground">Top eight</dt>
                <dd className="font-semibold">{finalsRaceLabels[race.topEight]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Top four</dt>
                <dd className="font-semibold">{finalsRaceLabels[race.topFour]}</dd>
              </div>
            </dl>
            <p>Final ladder points: <strong className="tabular-nums">{race.minimum === race.maximum
              ? race.minimum : `${race.minimum} to ${race.maximum}`}</strong></p>
            <p className="text-xs text-muted-foreground">The range includes two points per remaining bye. Ties on points can leave the race open.</p>
            <ul aria-label="Remaining club rounds" className="divide-y divide-border">
              {race.remaining.map(({ round, opponentId, home, nearCut }) => (
                <li key={round} className="flex flex-wrap justify-between gap-x-2 py-1" data-nrl-finals-race-round={round}>
                  <span className="text-muted-foreground">Round {round}</span>
                  <strong className="break-words">{opponentId
                    ? `${home ? 'Home vs' : 'Away at'} ${shortName(season.year, opponentId)}` : 'Bye · 2 points'}
                    {nearCut && <span className="block text-xs font-normal text-muted-foreground sm:inline"> · Near the top-eight cut</span>}
                  </strong>
                  {opponentId && !season.live && <Button type="button" variant="link" size="lg" className="ml-auto h-11 px-1"
                    aria-label={'View ' + fullName(season.year, opponentId) + ' fixtures'} onClick={() => onFollowClub(opponentId)}>
                    View fixtures
                  </Button>}
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
      {!past && <button type="button" aria-pressed={showForm} onClick={() => setShowForm(value => !value)}
        className="mt-2 min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10">
        Form and venue records
      </button>}
      <p id="nrl-ladder-guide" className="mt-2 text-sm text-muted-foreground">
        {!past && showForm ? 'Regular season only. Last five matches, oldest first. W is a win, D a draw, L a loss.'
          : 'The top eight make the finals. Diff is points scored minus points conceded.'}
      </p>
      <table aria-label={past ? `${past.year} regular-season ladder` : undefined} aria-describedby="nrl-ladder-guide"
        className="mt-3 w-full table-fixed text-left text-xs sm:text-sm">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="w-7 py-2"><span className="sr-only">Rank</span>#</th>
            <th scope="col">Club</th>
            {!past && showForm ? <>
              <th scope="col" className="w-24 text-right">Last 5</th>
              <th scope="col" className="w-14 text-right sm:w-20">Home</th>
              <th scope="col" className="w-14 text-right sm:w-20">Away</th>
            </> : <>
              <th scope="col" className="w-7 text-right"><abbr title="Played">P</abbr></th>
              <th scope="col" className="hidden w-9 text-right sm:table-cell"><abbr title="Wins">W</abbr></th>
              <th scope="col" className="hidden w-9 text-right sm:table-cell"><abbr title="Draws">D</abbr></th>
              <th scope="col" className="hidden w-9 text-right sm:table-cell"><abbr title="Losses">L</abbr></th>
              <th scope="col" className="w-9 text-right"><abbr title="Ladder points">Pts</abbr></th>
              <th scope="col" className="w-10 text-right"><abbr title="Points differential">Diff</abbr></th>
            </>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const record = past ? null : form?.get(row.clubId);
            const managedClubId = past ? past.managedClubId : season.clubId;
            return (
              <tr key={row.clubId} data-nrl-ladder={row.clubId}
                className={`border-t border-border tabular-nums ${row.clubId === managedClubId ? 'bg-primary/10 font-bold' : ''} ${index === 8 ? 'border-t-2 border-t-primary/60' : ''}`}>
                <td className="py-2">{index + 1}</td>
                <th scope="row" className="break-words pr-1 font-medium">
                  {shortName(past?.year ?? season.year, row.clubId)}
                  {past && <span className="block text-xs text-muted-foreground sm:hidden">{row.wins}W {row.draws}D {row.losses}L</span>}
                </th>
                {record ? <>
                  <td className="text-right">{record.recent.join(' ') || 'None'}</td>
                  {[record.home, record.away].map(({ W, D, L }, venue) => (
                    <td key={venue} className="whitespace-nowrap text-right">
                      <span aria-hidden="true">{W}-{D}-{L}</span>
                      <span className="sr-only">{W} wins, {D} draws, {L} losses</span>
                    </td>
                  ))}
                </> : <>
                  <td className="text-right">{row.played}</td>
                  <td className="hidden text-right sm:table-cell">{row.wins}</td>
                  <td className="hidden text-right sm:table-cell">{row.draws}</td>
                  <td className="hidden text-right sm:table-cell">{row.losses}</td>
                  <td className="text-right font-bold">{row.points}</td>
                  <td className="text-right">{row.differential > 0 ? '+' : ''}{row.differential}</td>
                </>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {book && book.fixtures.length > 0 && <LeaguePlayerLeaders key={book.year} book={book} />}
      {!past && <details className="mt-3 rounded-lg border border-border bg-background px-3"
        onToggle={event => setScoutOpen(event.currentTarget.open)}>
        <summary className="flex min-h-11 cursor-pointer items-center rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Scout a club
        </summary>
        <div className="space-y-3 pb-3">
          <label className="block max-w-xs space-y-1 text-sm font-semibold">
            <span>Club to scout</span>
            <select value={scoutClubId} onChange={event => setScoutClubId(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">Choose a rival club</option>
              {rivals.map(club => <option key={club.id} value={club.id}>{fullName(season.year, club.id)}</option>)}
            </select>
          </label>
          {rival && (
            <div>
              <h3 className="break-words text-sm font-bold">{rivalName} squad{rank > 0 && ` · Ladder ${rank}`}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{career.openingRoster
                && rivalSquad.some(({ player }) => isNrlNamedPlayer(player.id))
                ? `Includes players from the ${career.openingRoster === 'matchday-2026' ? '2026 opening' : '2027 Perth signings'} snapshot. Squad development is simulated.`
                : 'Generated squad for this career.'}</p>
              {career.legacySeason && <p className="mt-1 text-xs text-muted-foreground">This imported season uses its original opponent ratings for matches.</p>}
              {(rivalSquad.some(row => row.marketYear !== null) || shortlist.length > 0) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <Button type="button" size="lg" variant="outline" onClick={onOpenShortlist}>Open recruitment shortlist</Button>
                  <span aria-live="polite" className="text-muted-foreground">{shortlist.length}/{NRL_SHORTLIST_LIMIT} saved</span>
                </div>
              )}
              <div tabIndex={0} role="region" aria-label={`${rivalName} squad`}
                className="mt-2 max-h-80 overflow-y-auto rounded-md border border-border px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <ul className="divide-y divide-border text-sm">
                  {rivalSquad.map(({ player, contractEnd, marketYear }) => {
                    const future = player.futureContract;
                    const stats = rivalStats?.get(player.id);
                    const saved = shortlist.includes(player.id);
                    const destination = future && clubs.find(club => club.id === future.clubId);
                    return (
                      <li key={player.id} className="break-words py-2">
                        <p className="font-semibold">{player.name}{career.openingRoster && !isNrlNamedPlayer(player.id) && ' (generated)'}</p>
                        <p className="text-muted-foreground">{player.role} · Age {player.age} · {player.rating} OVR</p>
                        {rivalStats && <p className="text-xs text-muted-foreground">Starts {stats?.starts ?? 0} · Tries {stats?.tries ?? 0}</p>}
                        <p className="text-xs text-muted-foreground">
                          Signed through {contractEnd}
                          {future && (future.clubId === rival.id ? ` · Extended through ${future.endYear}`
                            : ` · Joins ${destination ? shortName(season.year, destination.id) : 'another club'} in ${future.startYear}`)}
                          {marketYear !== null && ` · On the ${marketYear} market`}
                        </p>
                        {marketYear !== null && (
                          <Button type="button" size="lg" className="mt-1 px-3" variant="outline" aria-label={`Shortlist ${player.name}`}
                            aria-pressed={saved} disabled={disabled || (!saved && shortlist.length >= NRL_SHORTLIST_LIMIT)}
                            onClick={() => onAction({ type: 'setShortlist', year: season.year, playerId: player.id, saved: !saved })}>
                            {saved ? 'Shortlisted' : 'Shortlist'}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>
      </details>}
      </>
      )}
    </section>
  );
}

export default function NrlTeamManager() {
  const { search } = useLocation();
  const entry = resolveContinueSave(NRL_SAVE_ENTRY, search);
  if (!entry) return <Navigate to={NRL_SAVE_ENTRY.path} replace />;
  return <NrlManagerRoute entry={entry} search={search} />;
}

function NrlManagerRoute({ entry, search }: { entry: ContinueSave; search: string }) {
  const rules = useRulesGateState({ immediate: true });
  const showSlots = new URLSearchParams(search).get('view') === 'saves';
  return <>
    <CookieConsent inline waitForRulesHost={rules.open} />
    <NrlManagerScreen key={showSlots ? 'slots' : entry.saveKey} entry={entry} showSlots={showSlots} rules={rules} />
  </>;
}

function NrlManagerScreen({ entry, showSlots, rules }: {
  entry: ContinueSave; showSlots: boolean; rules: ReturnType<typeof useRulesGateState>;
}) {
  const navigate = useNavigate();
  const { pending: saving, isPending, write } = useNrlSaveMutation();
  const [initial] = useState(() => {
    if (showSlots) return null;
    saveFence.adopt(entry.saveKey);
    return readNrlSaveSlot(entry.saveKey);
  });
  const [career, setCareer] = useState(initial?.career ?? null);
  const season = career?.season ?? null;
  const custom = career?.customClub;
  const customManaged = custom && custom.slotId === season?.clubId ? custom : undefined;
  const retired = career?.retired === true;
  const outOfWork = career?.outOfWork === true;
  const current = useRef(career);
  const committed = useRef(initial?.raw ?? null);
  const committedSeason = useRef(initial?.career?.season ?? null);
  const [year, setYear] = useState<NrlYear>(initial?.career?.openingYear ?? 2026);
  const invalid = initial?.raw != null && initial.career === null;
  const arrival = useArrivalTop<HTMLHeadingElement>(showSlots ? 'slots' : !season ? 'choose' : outOfWork ? 'job-market' : `club-${season.year}`);
  const [panel, setPanel] = useState<Panel>(retired ? 'office' : 'match');
  const [office, setOffice] = useState<OfficeScreen>(retired ? 'history' : 'contracts');
  const [openShortlist, setOpenShortlist] = useState(false);
  const [fixtureClub, setFixtureClub] = useState<{ year: number; clubId: string }>();
  const [WorldCup, setWorldCup] = useState<Awaited<ReturnType<typeof loadWorldCup>>['default'] | null>(null);
  const [cupMode, setCupMode] = useState<'standalone' | 'appointment' | null>(null);
  const cupOpen = cupMode !== null;
  const [cupLoading, setCupLoading] = useState(false);
  const [cupLoadFailed, setCupLoadFailed] = useState(false);
  const cupLaunch = useRef<HTMLButtonElement>(null);
  const appointmentLaunch = useRef<HTMLButtonElement>(null);
  const returnFromCup = useRef<'standalone' | 'appointment' | null>(null);
  useEffect(() => {
    if (cupOpen || !returnFromCup.current) return;
    (returnFromCup.current === 'appointment' ? appointmentLaunch : cupLaunch).current?.focus();
    returnFromCup.current = null;
  }, [cupOpen]);
  const [showLiveResult, setShowLiveResult] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const releaseFailedSave = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => { releaseFailedSave.current?.(); releaseFailedSave.current = null; }, []);
  const [saveTooLarge, setSaveTooLarge] = useState(false);
  const [changed, setChanged] = useState(false);
  const [loadingNames, setLoadingNames] = useState(false);
  const [namesFailed, setNamesFailed] = useState(false);
  const startRequest = useRef<symbol | null>(null);
  useEffect(() => () => { startRequest.current = null; }, []);
  const { moved: fenceMoved } = useSaveFenceWatch(entry.saveKey);
  const moved = changed || fenceMoved;
  const complete = season?.phase === 'complete';
  const live = Boolean(season?.live);
  const rosterLocked = saving || moved || live || retired;
  const [replayed] = useState(() => showSlots ? null : readNrlReplayCutoff(entry.saveKey));
  useGameCompletion(SLUG, Boolean(complete && career && nrlSeasonCanCredit(career, replayed)), undefined);

  const persist = useCallback(function persist(
    next: NrlCareerState, finish?: (outcome: FenceWrite | 'too-large') => void,
  ): FenceWrite | 'too-large' | 'queued' {
    const raw = JSON.stringify(next);
    return write(entry.saveKey, () => {
      const prior = committedSeason.current;
      const before = committed.current;
      const checkpoint = before !== null && prior?.phase === 'complete' && prior.year < next.season.year
        ? captureNrlSeasonCheckpoint(entry.saveKey, before, next) : null;
      const outcome = writeNrlSaveSlot(entry.saveKey, before, raw);
      if (outcome === 'written') {
        committed.current = raw;
        committedSeason.current = next.season;
        if (checkpoint) keepNrlSeasonCheckpoint(checkpoint, raw);
      }
      return outcome === 'failed' && raw.length > NRL_SAVE_MAX_CHARS ? 'too-large' : outcome;
    }, outcome => {
      if (outcome === 'moved') {
        setChanged(true);
      } else if (outcome === 'too-large') {
        setSaveTooLarge(true);
      } else {
        setSaveTooLarge(false);
        setSaveFailed(outcome === 'failed');
        current.current = next;
        setCareer(next);
        if (outcome === 'failed') {
          releaseFailedSave.current ??= holdPendingSave(() => current.current !== null && persist(current.current) === 'written');
        } else {
          releaseFailedSave.current?.();
          releaseFailedSave.current = null;
        }
      }
      finish?.(outcome);
    }, 'failed');
  }, [entry.saveKey, write]);

  function openSlots() {
    if (isPending()) return;
    const open = () => {
      startRequest.current = null;
      navigate(entry.path + (entry.path.includes('?') ? '&' : '?') + 'view=saves', { replace: true });
    };
    if (saveFailed && current.current) {
      persist(current.current, outcome => { if (outcome === 'written') open(); });
    } else open();
  }

  async function openWorldCup(mode: 'standalone' | 'appointment') {
    if (isPending()) return;
    if (WorldCup) {
      setCupMode(mode);
      return;
    }
    setCupLoading(true);
    setCupLoadFailed(false);
    try {
      const { default: loaded } = await loadWorldCup();
      setWorldCup(() => loaded);
      setCupMode(mode);
    } catch {
      setCupLoadFailed(true);
    } finally {
      setCupLoading(false);
    }
  }

  function closeWorldCup() {
    if (isPending()) return;
    const close = () => {
      returnFromCup.current = cupMode;
      setCupMode(null);
    };
    if (cupMode === 'appointment' && saveFailed && !moved && current.current) {
      persist(current.current, outcome => { if (outcome === 'written') close(); });
    } else close();
  }

  async function start(clubId: string, boardChallenge: boolean, openingNames: boolean, judiciary: boolean, customClub?: NrlCustomClub) {
    if (moved || isPending() || startRequest.current || current.current || committed.current !== null) return;
    const seed = Math.floor(Math.random() * 0x1_0000_0000);
    const persistNewCareer = (next: NrlCareerState) => persist({
      ...next, worldId: newSimulationWorldId(),
      season: { ...next.season, domesticScoringModel: NRL_DOMESTIC_SCORING_MODEL, halftimeInjuryCover: true },
      ...(next.season.year === 2026 && { originClubCalendar: true as const, originClubRecovery: true as const }),
    });
    if (openingNames) {
      const request = Symbol();
      startRequest.current = request;
      setLoadingNames(true);
      setNamesFailed(false);
      try {
        const next = year === 2026 ? await loadNrlOpeningMatchdayCareer(clubId, seed, boardChallenge)
          : await loadNrlPerthSigningsCareer(seed, boardChallenge);
        if (startRequest.current !== request || current.current || committed.current !== null) return;
        if (persistNewCareer(next) === 'moved') return;
      } catch {
        if (startRequest.current === request) setNamesFailed(true);
        return;
      } finally {
        if (startRequest.current === request) {
          startRequest.current = null;
          setLoadingNames(false);
        }
      }
    } else {
      const next = customClub ? createNrlCustomCareer(clubId, seed, year, customClub, boardChallenge, judiciary)
        : createNrlCareer(clubId, seed, year, boardChallenge, judiciary);
      if (!next || persistNewCareer(next) === 'moved') return;
    }
    setPanel('match');
    setShowLiveResult(false);
  }

  function dispatch(action: NrlCareerAction) {
    const before = current.current;
    if (!before || moved || isPending()) return false;
    const next = reduceNrlCareer(before, action);
    if (next === before) return false;
    const result = persist(next, outcome => {
      if (outcome === 'moved' || outcome === 'too-large') return;
      if (!next.season.live && (action.type === 'finishLive' || action.type === 'finishMinute60'
        || action.type === 'resolveCaptainChallenge' || action.type === 'settleGoldenPoint')) {
        setShowLiveResult(true);
      }
      const newSeason = next.season.year !== before.season.year;
      const newClub = next.season.clubId !== before.season.clubId;
      if (action.type === 'advance' || newSeason || newClub) setShowLiveResult(false);
      if (newSeason || newClub) {
        setFixtureClub(undefined);
        setPanel('match');
      }
    });
    return result !== 'moved' && result !== 'too-large';
  }

  const fastForward: FastForwardRun = (request, finish) => {
    const before = current.current;
    if (!before || moved || isPending()) return;
    const { state, stop } = runNrlFastForward(before, request);
    if (state !== before) {
      persist(state, outcome => {
        if (outcome === 'moved' || outcome === 'too-large') return;
        setShowLiveResult(false);
        finish({ stop, rounds: state.season.round - before.season.round });
      });
    } else if (stop) finish({ stop, rounds: 0 });
  };

  return (
    <NrlClubIdentity.Provider value={custom}>
      <PageSeo title="NRL Team Manager: Rugby League Sim | DoUKnowBall"
        description="Free rugby league manager. Start in 2026 or 2027, pick your starting 13 and manage contracts and club finances. Manage Perth from its 2027 debut."
        path="/nrl-team-manager" />
      <GameNavbar />
      <main id="dukb-main" className="container mx-auto max-w-5xl space-y-5 px-3 pb-20 pt-5 sm:px-6">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={arrival} className="font-display text-2xl font-black sm:text-3xl">NRL Team Manager</h1>
            {outOfWork && season ? (
              <p className="mt-1 text-sm text-muted-foreground">{retired ? 'Retired' : 'Between clubs'} · {season.year + Number(career?.satOutSeason === true)} season complete</p>
            ) : customManaged && season ? (
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <NrlCustomBadge {...customManaged} />
                <p className="min-w-0 break-words">{customManaged.name} · {season.year} season{retired ? ' · Retired' : ''}
                  <span className="block text-xs">Fictional club · {customManaged.ground}</span>
                </p>
              </div>
            ) : <p className="mt-1 text-sm text-muted-foreground">{season ? `${nrlClubName(season.year, season.clubId)} · ${season.year} season${retired ? ' · Retired' : ''}` : 'Take charge of a rugby league club across seasons.'}</p>}
            {career?.openingRoster === 'matchday-2026' && <p className="mt-1 text-xs text-muted-foreground">2026 opening matchday snapshot. Ratings, contracts, wages and later squads are simulated.</p>}
            {career?.openingRoster === 'perth-signings-2027' && <p className="mt-1 text-xs text-muted-foreground">2027 Perth Bears signings snapshot. The lineup, ages, ratings, contracts and later squads are simulated.</p>}
            {!showSlots && !cupOpen && <div className="mt-1 flex flex-wrap gap-x-2">
              <Button type="button" size="lg" variant="ghost" className="px-2" disabled={saving} onClick={openSlots}>Career saves</Button>
              <Button ref={cupLaunch} type="button" size="lg" variant="ghost" className="max-w-full whitespace-normal px-2" onClick={() => openWorldCup('standalone')}
                disabled={saving || cupLoading || loadingNames}>{cupLoading ? 'Loading World Cup…' : 'Rugby League World Cup'}</Button>
            </div>}
          </div>
          <RulesGate title="How to play NRL Team Manager" floatingTrigger={false} className="min-h-11 min-w-11" state={rules}>
            <ul className="list-disc space-y-2 pl-5">
              <li>Choose 2026 or 2027, then pick a club. You can use opening matchday names in 2026 or confirmed Perth Bears signings when starting with Perth in 2027. Ratings, contracts, fixtures and results are simulated.</li>
              <li>Name 13 starters and six reserves in Squad. Quick sim can use up to four of the reserves. Before a game, choose a tactic and train or recover.</li>
              <li>Goal-kicking drills add eight percentage points to your conversion chance for one match. They carry the same fitness cost and injury risk as Train.</li>
              <li>In Squad, use Swap starters when two available starters can cover each other’s position. The same players keep the kicking and captaincy duties.</li>
              <li>In Season review, a returning player with eight league starts in a trained position can make it their primary position when you stay.</li>
              <li>In Season review, pick one free agent from the full unsigned pool in place of an academy player when you stay. Choose one season or check the cap and squad room for two seasons before signing.</li>
              <li>A match knock can put a player out for up to four rounds. Availability in Squad shows the first regular-season match an injured player can return for. The recovery countdown includes byes, and an available player fills the vacant spot.</li>
              <li>In Squad, you can pay once per season for physio to shorten an injury by one round. The player still sits out the current round.</li>
              <li>During a regular-season bye, intensive position training can finish an active course one round sooner. The player ends the bye four fitness points below their usual recovery.</li>
              <li>Buy medical upgrades with club cash in Finances. Upgrades shorten recovery from new knocks.</li>
              <li>Sign one fictional assistant in Finances. Tactical assistants help when you use their tactic. A development assistant can give an eligible young player 1 OVR after eight regular-season appearances from the hire onward.</li>
              <li>When you accept an earned club offer, you can bring your qualified tactical assistant if the new club can cover the season’s wages.</li>
              <li>If a projected vacancy disappears, you can switch your pending summer application once before the window closes.</li>
              <li>Choose a goal kicker and a backup in Squad. The backup takes over if your kicker leaves the starting 13. The halfback covers when neither is available. In Match centre, open Season fixtures to see your club’s match reports from this season.</li>
              <li>Before kick-off, open Hold one reserve for later to see the Quick Sim rotation and compare it with the Live rotation when you hold someone.</li>
              <li>Before a regular-season away match, book one recovery session per season from Preparation. It costs $120,000 from club cash and adds up to eight fitness points at kickoff.</li>
              <li>Use First reserve in the rotation preview to change who gets first priority. It swaps two places on your named bench.</li>
              <li>Before a regular-season match, use Trained opening cover to give one named reserve an opening spell at their second position. It uses a regular interchange spot.</li>
              <li>Leave the fourth interchange open to rotate three reserves early. In Quick Sim, choose a reserve to come on at 60 minutes when ahead or behind. The report shows whether they came on.</li>
              <li>At 60 minutes in Live, an unused reserve can cover their trained position if the slot is open.</li>
              <li>Open Opposition report to compare the attack and defence edges of each available attack plan with automatic rotation. Positional matchups shows the ratings behind the middle and wide plans.</li>
              <li>Choose Attack left or Attack right to use your wing and centre against the rival’s opposite side. Check both ratings in Positional matchups and look for the confirmed choices in the match report.</li>
              <li>With a development assistant hired, check Development appearances in the rotation preview for players one match away from eight appearances.</li>
              <li>In Finances, use Development priority to reserve one assistant rating award for an eligible player. They still need eight appearances.</li>
              <li>A Starting role promise is available to expiring generated players with two or fewer starts in their last six eligible matches. Start them at kickoff in four of their next six eligible matches to earn up to 7% off their renewal asking salary.</li>
              <li>Check a late Selection promise in the rotation preview before kick-off. An eligible match counts toward the promise window if the player stays off.</li>
              <li>Play Live shows the first half. At half time, change tactics, bring on a held reserve, or keep a rotating reserve on. If you still have an open bench place at 60 minutes, choose the held player or another eligible unused reserve. Quick Sim settles the round in one action.</li>
              <li>At half time, choose a Second-half attack plan. If you pause at 60 minutes, Closing attack plan can change it again for the rest of the match.</li>
              <li>Use the live ratings to compare your pending choices with keeping the current setup. The preview includes changes to your tactic and players for the next period of regulation.</li>
              <li>If you are level or two points down at 60 minutes, you can set up a field goal. This trades some late try threat for a better field-goal chance in regulation.</li>
              <li>In eligible Live regular-season matches, your on-field captain or vice-captain can challenge a late strip ruling before the opposition takes the penalty.</li>
              <li>If a Live regular-season match is level at 80 minutes, choose your golden-point approach. Chase the win opens the game up for both sides. Protect the draw makes it more likely that extra time ends scoreless.</li>
              <li>The Live match timeline shows the scores and scoring types for each completed period. A Golden Point score appears after you choose how to play extra time.</li>
              <li>Open Matchday team sheet in a report with a player record to see the starting 13, the reserves who played and how many points each player scored.</li>
              <li>Advance a round to simulate every fixture. A win or bye earns two ladder points, a draw earns one and a loss earns zero.</li>
              <li>In Ladder, choose a past season to see the final standings saved in your career.</li>
              <li>The top eight make finals. The top four get a second chance if they lose their qualifying final. The last club standing wins the premiership.</li>
              <li>In Season fixtures, choose a rival under Follow a club to view their draw, scores and known finals fixtures.</li>
              <li>Choose a completed match under Fixture player scores to see simulated starters and scoring for both clubs. New careers record from their first match, and existing careers begin recording next season. Use Fixture season to reopen the latest completed season with player scores.</li>
              <li>Open Finals race in Ladder during the last four regular rounds to check your remaining opponents, possible ladder points and whether your club has secured a place.</li>
              <li>Scout a position in the Academy. The report arrives after you advance a round, and a promotion reserves a place next season.</li>
              <li>Once per season, use club cash to assign a second academy scout while a report is pending. Both reports arrive next round.</li>
              <li>In Academy, spend $75,000 to teach one scouted, unsigned prospect a second position. Their promotion offer reopens after two rounds, including byes. Graduates keep the new position next season.</li>
              <li>Choose Ready sooner for higher starting OVR or Higher ceiling for more potential when assigning an academy scout. Balanced uses the standard profile.</li>
              <li>Regular-season club matches can raise or lower ratings by 1 OVR at a time. Check the latest match result or open Rating changes in Squad. Existing ratings carry into the next season.</li>
              <li>In Squad, open Season player stats and choose a player in Player match log to check starts, interchange appearances, scoring and saved rating changes.</li>
              <li>Open a regular-season match report in Season fixtures to see the rating changes saved for that match.</li>
              <li>At 60 minutes in a regular-season Live match, you can change the penalty approach for the final 20. Take the two points or tap for a try if a kickable penalty comes up.</li>
              <li>At 60 minutes in Live, an available starter can return for the same reserve who replaced them at half time. The return uses one interchange.</li>
              <li>Before kick-off, open Penalty approach to bank two points from a kickable penalty or tap for a chance at four or six. The match report shows how the tap finished.</li>
              <li>Choose Last-tackle kicks before kick-off. Against a dangerous attack, Kick long lowers the try threat for both teams. Contest kicks opens the game up and gives both teams more chances. Your plan lasts through regulation and resets to Mixed kicks next match.</li>
              <li>In Squad, a young player can learn a second position in reserve grade while another player trains with the first team. The reserve course replaces the one-point rating gain.</li>
              <li>While a reserve-grade spell has at least two rounds left, book reserve coaching from Squad for $90,000. The prospect returns one round sooner with their rating gain or new position.</li>
              <li>Set a development focus in Season review for players signed to return. With a new Youth development choice, a young player needs four actual appearances by your 21st club match to earn 1 OVR.</li>
              <li>Check your regular-season board target in Season review.</li>
              <li>Before Round 1, open Season sponsor in Finances to choose a one-season offer or take $160,000 now and $295,000 next year. The two-season deal stays with the club and fills its sponsor slot for both years.</li>
              <li>At midseason, open Review ticket prices from Match centre. Compare the remaining home gate forecasts and confirm one price change in Finances. Paid home match reports show the gate your club earned.</li>
              <li>Before Round 1, choose an eligible position in the Board recruitment brief. Use Recruitment during the season to sign an external player for that position next year and earn a club cash bonus.</li>
              <li>In Ladder, open Scout a club to shortlist eligible rivals and take them straight to Recruitment.</li>
              <li>Open League player leaders in Ladder to compare tries and starts. Scout a club shows those totals alongside individual contracts.</li>
              <li>Check Club decisions in Match centre for rival offers and academy prospects ready to sign. Fast-forward stops before the last round to reply to a rival offer.</li>
              <li>Before arranging an offseason move, keep another player signed at the same position for next season.</li>
              <li>In Contracts, spend $25,000 from club cash to hold one expiring player’s one-year asking salary. Sign before the next season starts if a squad place and cap room are still available. The fee stays spent if the hold expires.</li>
              <li>You can end a pending selection promise in Contracts. This gives up its renewal discount and uses your one promise for that season.</li>
              <li>Choose a vice-captain in Squad to keep the one-point defence bonus when the club captain is off the field and the vice-captain is on.</li>
              <li>When you start a new State of Origin series, Past Origin series keeps the previous winner and all three scores.</li>
              <li>With Open interchange on, bring on one eligible unused reserve at half time or save the place for 60 minutes.</li>
              <li>At half time or 60 minutes in Live, an eligible reserve can replace your goal kicker if the named backup stays on to take the remaining place kicks.</li>
              <li>After the Grand Final, release one unsigned academy prospect into next season’s free-agent market or promote him to your own Top 30.</li>
              <li>Choose a Board pathways objective before Round 1. Three young players need four appearances each for $200,000, or two need six each for $225,000. Pathways run-in shows who can reach your target.</li>
              <li>When you stay at the club, a returning starter can keep a position they learned in training.</li>
              <li>In new careers, check Caretaker vacancies in Club Office from Round 14. You can take one eligible job per season and start at the new club’s current ladder position. Played results and signed contracts stay in the league, and Season review shows your record at each club.</li>
              <li>Change clubs between seasons from Season review.</li>
              <li>When staying at your club, select Keep saved lineups in Season review to carry your presets forward. Apply a saved lineup in Squad.</li>
              <li>In Saved lineup, save a match plan to keep the team's attack and last-tackle kicks with its selection. Preview the slot and apply the plan for your next match.</li>
              <li>In Squad, open Saved lineup and choose Rotation to schedule that team for one upcoming regular-season match. You can edit the team for that fixture, and your usual lineup returns afterward.</li>
              <li>When staying at your club, check Fill open squad places in Season review to preview affordable one-season free-agent deals. Your preference saves until you make a decision about next season.</li>
              <li>Open State of Origin in the Club office to coach New South Wales or Queensland through three games alongside your club career.</li>
              <li>When starting State of Origin, choose the full eligible player pool to find any eligible player for the state you coach.</li>
              <li>Turn on Origin workload to use club fitness when your players start for your state. Plan recovery before their next club match.</li>
              <li>Availability shows the first regular club match after a confirmed suspension and any injury. Byes advance injury recovery, while suspensions count club matches.</li>
              <li>Choose Rugby League World Cup beside Career saves to coach a national team. In Set matchday lineup, you can swap any of the six reserves with a starter. Out-of-position starts carry a rating penalty.</li>
              <li>After finishing a 2026 club season, take a national appointment from the Club office before starting 2027. It saves inside your career.</li>
              <li>Review each season, manage contracts and recruit for the next year. An offer or counteroffer shows the change in cap room and open squad places for each year of the deal.</li>
              <li>After the Grand Final, open Trade Finder in Contracts. Filter by the position you need or by swaps that preserve your cap room. Both players finish the season at their own clubs and take their existing wages and terms with them.</li>
              <li>Before next season’s squads fill, each rival can renew one expiring player for a year if he rates higher than their signed cover at his position and fits the cap.</li>
              <li>In the offseason, use Approach a contracted rival in Contracts to take over one deal. The club pays half the annual wage as a fee, then takes on the remaining wages and term next season if the cap fits.</li>
              <li>Before inviting a rival approach in Contracts, check next season’s position cover and the current clubs that can take over the deal.</li>
              <li>In Season review, choose one expiring player as your Retention priority. They sign for one year at their asking salary when you start next season at the same club, subject to the cap.</li>
              <li>Career saves lets you keep up to three careers in this browser.</li>
            </ul>
          </RulesGate>
        </header>

        {cupLoadFailed && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm">
          The World Cup could not load. <button type="button" className="min-h-11 font-bold underline" onClick={() => reloadToRetryChunk()}>Refresh to try again</button>
        </p>}
        {cupOpen && WorldCup && <WorldCup onBack={closeWorldCup} appointment={cupMode === 'appointment' && career ? {
          run: career.worldCup ?? null, stale: moved, locked: live || retired, saving, saveFailed, saveTooLarge,
          onStart: nation => dispatch({ type: 'startWorldCupAppointment', nation }),
          onPlay: (previous, next) => dispatch({ type: 'playWorldCupAppointment', previous, next }),
          onRetry: () => { if (current.current) persist(current.current); },
        } : undefined} />}
        {!showSlots && !cupOpen && saving && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm">Saving career...</p>}
        <div hidden={cupOpen} className="space-y-5">
        {!showSlots && moved && <div className="rounded-xl border border-amber-500/50 bg-card p-3 text-sm" role="status">
          This season changed in another tab. <button type="button" className="min-h-11 font-bold underline" disabled={saving} onClick={() => window.location.reload()}>Reload your season</button>
        </div>}
        {!moved && saveTooLarge && <p className="rounded-xl border border-amber-500/50 bg-card p-3 text-sm" role="status">
          This career reached the save size limit. Your last saved progress is still in this slot.
        </p>}
        {!moved && !saving && saveFailed && <div className="rounded-xl border border-amber-500/50 bg-card p-3 text-sm" role="status">
          This browser could not save your progress. {retired ? 'Retry to save your retirement.' : career?.satOutSeason ? 'Retry to save your season out.' : outOfWork ? 'Retry to save your departure.' : 'You can keep playing in this tab.'}{' '}
          <button type="button" className="min-h-11 font-bold underline" onClick={() => current.current && persist(current.current)}>Retry save</button>
        </div>}
        {showSlots ? (
          <NrlCareerSlots onOpen={path => navigate(path, { replace: true })} onBack={() => navigate(entry.path, { replace: true })} />
        ) : invalid ? (
          <p role="status" className="rounded-xl border border-border p-3 text-sm">This career could not be opened. Use Career saves to choose another slot or delete this save.</p>
        ) : !career || !season ? (
          <ClubChooser year={year} disabled={saving || moved || loadingNames} loading={loadingNames} loadFailed={namesFailed}
            onYear={setYear} onStart={start} />
        ) : outOfWork ? (
          <NrlCareerOffice career={career} screen="history" disabled={saving || moved || saveFailed} onAction={dispatch} />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Manager screens">
              {PANELS.map(({ id, label, Icon }) => (
                <Button key={id} type="button" variant={panel === id ? 'default' : 'outline'} size="lg"
                  className="min-w-0 gap-1 whitespace-normal px-1 text-xs sm:gap-2 sm:text-sm"
                  aria-pressed={panel === id} onClick={() => { setFixtureClub(undefined); setPanel(id); }}>
                  <Icon aria-hidden="true" className="hidden sm:block" />{label}
                </Button>
              ))}
            </div>
            {panel === 'match' && <MatchCentre career={career} onAction={dispatch} onRun={fastForward} disabled={saving || moved || retired} showLiveResult={showLiveResult}
              initialFixtureClub={fixtureClub?.year === season.year ? fixtureClub.clubId : undefined}
              onOpenOffice={screen => { setOpenShortlist(false); setOffice(screen); setPanel('office'); }} />}
            {live && (panel === 'squad' || panel === 'office') && (
              <p className="rounded-xl border border-border bg-card p-3 text-sm">Finish the live match in Match centre to make changes.</p>
            )}
            {panel === 'squad' && <Squad career={career} onAction={dispatch} disabled={rosterLocked} />}
            {panel === 'ladder' && <Ladder career={career} onAction={dispatch} disabled={rosterLocked}
              onFollowClub={clubId => { setFixtureClub({ year: season.year, clubId }); setPanel('match'); }}
              onOpenShortlist={() => { setOpenShortlist(true); setOffice('recruitment'); setPanel('office'); }} />}
            {panel === 'office' && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Club office screens">
                  {OFFICE_SCREENS.map(({ id, label }) => (
                    <Button key={id} type="button" size="lg" className="px-2 text-sm last:col-span-2 sm:last:col-span-1" variant={office === id ? 'default' : 'outline'}
                      aria-pressed={office === id} onClick={() => { setOpenShortlist(false); setOffice(id); }}>{label}</Button>
                  ))}
                </div>
                <NrlCaretakerOffice key={season.clubId} career={career} disabled={rosterLocked} onAction={dispatch} />
                <NrlOriginOffice career={career} disabled={rosterLocked} onAction={dispatch} />
                {(career.worldCup || nrlWorldCupAppointmentAvailable(career)) && <div className="space-y-2 rounded-xl border border-border bg-card p-3">
                  <h2 className="font-display text-lg font-bold">National appointment</h2>
                  <p className="text-sm text-muted-foreground">{career.worldCup
                    ? `${career.worldCup.tactics.length} of ${NRL_WORLD_CUP_STAGES} World Cup stages played.`
                    : 'Coach a nation in the 2026 World Cup. Accept before starting 2027 or retiring.'}</p>
                  <Button ref={appointmentLaunch} type="button" size="lg" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2"
                    disabled={saving || moved || cupLoading} onClick={() => openWorldCup('appointment')}>
                    {career.worldCup?.tactics.length === NRL_WORLD_CUP_STAGES ? 'View 2026 World Cup results'
                      : career.worldCup ? 'Resume 2026 World Cup appointment' : 'Take 2026 World Cup appointment'}
                  </Button>
                </div>}
                <NrlCareerOffice key={office} career={career} screen={office} disabled={rosterLocked} onAction={dispatch} openShortlist={openShortlist} />
              </>
            )}
          </>
        )}
        </div>

        <GameSeoContent pageHasOwnH1 title="Build an NRL club across seasons"
          description="Choose a club, coach every round, and build your next squad with contracts and recruitment under the salary cap."
          reportGameContext={season ? { year: season.year, club: season.clubId, round: season.round } : { year }} />
        <GameNav />
      </main>
    </NrlClubIdentity.Provider>
  );
}
