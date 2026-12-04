import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Bookmark, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import RetireDoor from '@/components/club-manager/RetireDoor';
import NrlBoardChallengeNotice from '@/components/nrl-manager/NrlBoardChallengeNotice';
import NrlJudiciaryReview from '@/components/nrl-manager/NrlJudiciaryReview';
import { useNrlClubName } from '@/components/nrl-manager/NrlClubIdentity';
import { nrlSeasonPlan, NRL_LAST_YEAR } from '@/data/nrlManagerSeasons';
import {
  isNrlNamedPlayer,
  nrlAcademyAvailableRoles, nrlAcademyCarryOptions, nrlAcademyCrossTrainingQuote, nrlAcademyCrossTrainingSpend, nrlAcademyFacilityQuote, nrlAcademyFacilitySpend, nrlAcademyOffer, nrlAcademyParallelQuote, nrlAcademyParallelSpend, nrlAcademyReleaseAvailable, nrlAcademyReports,
  nrlAwayRecoverySpend, nrlBoardPathwaysIncome, nrlBoardPathwaysQuote, nrlBoardRecruitmentIncome, nrlBoardRecruitmentQuote,
  nrlCanLeaveClub, nrlCareerCap, nrlCareerFinance, nrlCareerMarket, nrlCareerRecord, nrlCareerSquad, nrlCaretakerOpenings, nrlCoachingRecord,
  nrlContractApproach, nrlContractApproachCandidates, nrlContractApproachLastRound, nrlContractApproachPreview, nrlContractCapImpact, nrlContractCounteroffer, nrlContractOffer,
  nrlContractDepartureCapGain, nrlContractSwapOptions, nrlContractSwapPlayers, nrlContractTermLimit,
  nrlCoachCourseQuote, nrlCoachCourseSpend, nrlCoachQuote, nrlCoachReassignmentQuote, nrlCoachReassignmentSpend, nrlCoachRetentionQuote, nrlCoachSpend, nrlCoachTactics,
  nrlConcessionsQuote, nrlConcessionsSpend,
  DEVELOPED_PLAYER_ALLOWANCE, nrlDevelopedAllowanceOptions, nrlDevelopedAllowanceQuote,
  nrlDevelopmentAffected, nrlDevelopmentAssistantProgress, nrlDevelopmentPriorityOptions, nrlFinanceForecast,
  nrlMedicalSpend, nrlMedicalUpgradeQuote, nrlOffseasonApplication, nrlOffseasonClubs, nrlOffseasonOpportunities, nrlPhysioSpend,
  nrlLeagueRecruitmentPreview, nrlOfferAssistantQuote,
  nrlOffseasonFreeAgentPreview, nrlOffseasonFreeAgentTargets, nrlOffseasonFreeAgentsAvailable,
  nrlOffseasonLineupPreview, nrlOffseasonLineupsAvailable,
  nrlPrimaryRoleOptions, nrlRecruitmentBrief, nrlRecruitmentPlan, nrlReserveCoachSpend, nrlRetentionPriority,
  nrlRenewalHoldOptions, nrlRenewalHoldQuote, nrlRenewalHoldSpend, NRL_RENEWAL_HOLD_FEE,
  nrlSeasonOut, nrlSelectionPromise, nrlSelectionPromiseCandidates, nrlSelectionPromiseTerms,
  nrlMutualReleaseQuote, nrlMutualReleaseSpend,
  nrlRivalTakeoverCandidates, nrlRivalTakeoverOpen, nrlRivalTakeoverQuote, nrlRivalTakeoverSpend,
  nrlSummerApplication, nrlSummerApplicationOpenings, nrlSummerLastRound,
  type NrlCareerAction, type NrlCareerState, type NrlOffseasonFreeAgentTarget, type NrlPrimaryRoleChange,
  nrlSponsorIncome, nrlSponsorRefusal, nrlTakeoverDiscovery, nrlTakeoverPlayers, nrlTicketPricingRefusal,
  nrlTicketReviewQuotes, nrlTicketReviewRound, nrlTicketTierAtRound,
  nrlSupporterAttendance,
  nrlYouthFocusProgress,
  NRL_ACADEMY_CROSS_TRAINING_COST, NRL_ACADEMY_PRIORITIES, NRL_DEVELOPMENT_ASSISTANT, NRL_RECRUITMENT_PLAN_LIMIT, NRL_SHORTLIST_LIMIT, NRL_SPONSOR_OFFERS, NRL_TICKET_GATE_CHANGES, NRL_YOUTH_FOCUS,
  type NrlAcademyPriority, type NrlAcademyReport, type NrlDevelopmentFocus, type NrlMedicalLevel, type NrlRecruitmentPick, type NrlSponsorOffer, type NrlStaffRole, type NrlTicketTier,
} from '@/lib/nrlCareer';
import { judiciaryNeedsResponse, nrlJudiciaryBans, nrlJudiciaryPenalty } from '@/lib/nrlJudiciary';
import { nrlArchivedFinals, nrlLadder, nrlUnavailable, NRL_COACHING_BONUS, NRL_FINALS_ROUND_TITLES, NRL_QUALIFIED_COACHING_BONUS, NRL_ROLES, type NrlRole } from '@/lib/nrlManager';
import {
  archiveNrlPlayerSeasons, archiveNrlScoring, nrlArchivedPlayerSeason, nrlArchivedScoringLeaders,
  nrlScorePoints, nrlTryLeaders, type NrlScoringLeader,
} from '@/lib/nrlPlayerScoring';
import { NRL_BOARD_PATHWAYS, nrlBoardBenchmark, nrlBoardChallengeStatus, nrlBoardTarget } from '@/lib/nrlBoardTarget';

const currency = new Intl.NumberFormat('en-AU', {
  style: 'currency', currency: 'AUD', maximumFractionDigits: 0,
});
const money = (amount: number) => currency.format(amount);
const moneyRange = (low: number, high: number) => low === high ? money(low) : `${money(low)} to ${money(high)}`;

type OfficeScreen = 'contracts' | 'recruitment' | 'academy' | 'finances' | 'history';
type MarketEntry = ReturnType<typeof nrlCareerMarket>[number];
type CareerPlayer = ReturnType<typeof nrlCareerSquad>[number];
type Dispatch = (action: NrlCareerAction) => boolean;

const control = 'min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const developmentLabels = { balanced: 'Balanced', youth: 'Youth development', veterans: 'Veteran conditioning' };
const medicalLabels = { 1: 'Standard care', 2: 'Treatment room', 3: 'Recovery centre' };
const coachLabels = { attack: 'Attack assistant', defense: 'Defence assistant', development: 'Development assistant' };
const ticketLabels = { value: 'Value', standard: 'Standard', premium: 'Premium' };
const ticketTiers = ['value', 'standard', 'premium'] as const;
function coachEffect(role: NrlStaffRole, bonus = NRL_COACHING_BONUS) {
  if (role === 'development') return `Up to ${NRL_DEVELOPMENT_ASSISTANT.players} young players signed to return can gain 1 OVR during the season, up to their potential. Each needs ${NRL_DEVELOPMENT_ASSISTANT.appearances} regular-season appearances from the hire onward. A player can gain one extra point in total from this and Youth development.`;
  return role === 'attack' ? `+${bonus} attack rating with the Attack tactic.` : `+${bonus} defence rating with the Defence tactic.`;
}

function developmentSummary(focus: Exclude<NrlDevelopmentFocus, 'balanced'>, affected: number) {
  if (!affected) return 'No rating effects recorded yet.';
  const players = `${affected} ${affected === 1 ? 'player' : 'players'}`;
  return focus === 'youth'
    ? `${players} gained 1 extra OVR.`
    : `${players} kept 1 OVR they would have lost.`;
}

function OfferForm({ career, entry, onAction, onClose, disabled }: {
  career: NrlCareerState; entry: MarketEntry; onAction: Dispatch; onClose: () => void; disabled: boolean;
}) {
  const [salary, setSalary] = useState(String(entry.askingSalary));
  const [years, setYears] = useState(2);
  const [requested, setRequested] = useState(false);
  const annualSalary = Number(salary);
  const preview = nrlContractOffer(career, entry.player.id, annualSalary, years);
  const canRequest = !career.legacySeason && !entry.promiseDiscount && Number.isSafeInteger(annualSalary)
    && annualSalary >= nrlSeasonPlan(entry.startYear).minimumSalary && annualSalary < entry.askingSalary;
  const counter = requested ? nrlContractCounteroffer(career, entry.player.id, annualSalary) : null;
  const quotedTerms = counter ?? preview;
  const capImpact = quotedTerms.ok ? nrlContractCapImpact(career, entry.player.id, quotedTerms.contract) : [];
  return (
    <form className="mt-3 rounded-xl border border-border bg-background p-3" onSubmit={event => {
      event.preventDefault();
      if (preview.ok && !disabled) onAction({ type: 'offerContract', playerId: entry.player.id, salary: annualSalary, years });
    }}>
      <h3 className="font-bold">Offer {entry.player.name} a contract</h3>
      <p className="mt-1 text-sm text-muted-foreground">Asking {money(entry.askingSalary)} per season · Starts {entry.startYear}</p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
        <label className="min-w-0 space-y-1 text-sm font-semibold">
          <span>Annual salary (AUD)</span>
          <input className={control} type="number" inputMode="numeric" min={0} step={1} required value={salary}
            onChange={event => { setSalary(event.target.value); setRequested(false); }} disabled={disabled} />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          <span>Term</span>
          <select className={control} value={years} disabled={disabled} onChange={event => { setYears(Number(event.target.value)); setRequested(false); }}>
            <option value={1}>1 season</option>
            <option value={2}>2 seasons</option>
            <option value={3}>3 seasons</option>
            <option value={4}>4 seasons</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-sm text-muted-foreground" role="status">
        {counter?.ok === true ? <>
          <span className="block font-semibold text-foreground">{money(counter.contract.salary)} per season from {counter.contract.startYear} through {counter.contract.endYear}.</span>
          <span>Lower annual salary in exchange for three seasons. These are simulated contract terms.</span>
        </> : counter?.ok === false ? counter.reason
          : canRequest ? 'Request a simulated three-season deal or raise your offer to the asking salary.'
          : preview.ok === true ? `${money(preview.contract.salary)} per season through ${preview.contract.endYear}.` : preview.reason}
      </p>
      {capImpact.length > 0 && (
        <table className="mt-3 w-full table-fixed text-left text-xs sm:text-sm" data-nrl-contract-cap-impact>
          <caption className="pb-1 text-left font-semibold">Cap room and squad places</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="w-12 py-1 pr-1 font-medium sm:w-20">Season</th>
              <th scope="col" className="py-1 pr-1 font-medium">Cap room</th>
              <th scope="col" className="w-16 py-1 text-right font-medium sm:w-28">Open places</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {capImpact.map(({ before, after }) => (
              <tr key={before.year}>
                <th scope="row" className="py-1 pr-1 font-semibold tabular-nums">{before.year}</th>
                <td className="py-1 pr-1 tabular-nums">
                  <span className="text-muted-foreground">{money(before.available)} → </span>
                  <strong className="inline-block">{money(after.available)}</strong>
                </td>
                <td className="whitespace-nowrap py-1 text-right tabular-nums">
                  <span className="text-muted-foreground">{before.openSlots} → </span>
                  <strong>{after.openSlots}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="lg" variant="outline" className="px-4" onClick={onClose}>Cancel</Button>
        {canRequest && <Button type="button" size="lg" variant="outline" className="px-4" disabled={disabled}
          onClick={() => setRequested(!requested)}>{requested ? 'Decline counteroffer' : 'Request counteroffer'}</Button>}
        {counter?.ok === true && <Button type="button" size="lg" className="px-4" disabled={disabled} onClick={() => onAction({
          type: 'acceptCounteroffer', playerId: entry.player.id, year: career.season.year, offeredSalary: annualSalary, contract: counter.contract,
        })}>Accept counteroffer</Button>}
        <Button type="submit" size="lg" className="px-4" disabled={!preview.ok || disabled}>Agree contract</Button>
      </div>
    </form>
  );
}

function PlayerRow({ player, entry, career, onAction, disabled, onShortlist, expiryStatus }: {
  player: CareerPlayer; entry?: MarketEntry; career: NrlCareerState; onAction: Dispatch; disabled: boolean;
  onShortlist?: (saved: boolean) => void;
  expiryStatus?: string;
}) {
  const labelForClub = useNrlClubName();
  const [editing, setEditing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const { contract, futureContract } = player;
  const leaving = contract?.clubId === career.season.clubId && futureContract && futureContract.clubId !== contract.clubId;
  const action = entry?.kind === 'renewal' ? 'Extend' : 'Make offer';
  const shortlisted = career.shortlist?.includes(player.id) ?? false;
  const shortlistFull = (career.shortlist?.length ?? 0) >= NRL_SHORTLIST_LIMIT;
  const offer = entry && !editing && <Button type="button" size="lg" variant="outline" className="px-3" disabled={disabled}
    onClick={() => { setAgreed(false); setEditing(true); }} aria-label={`${action} for ${player.name}`}>{action}</Button>;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold">{player.name}{career.openingRoster && !isNrlNamedPlayer(player.id) && ' (generated)'}</p>
          {expiryStatus && <p className="text-sm font-semibold">{expiryStatus}</p>}
          <p className="text-sm text-muted-foreground">{player.role} · Age {player.age} · {player.rating} OVR · {player.potential} potential</p>
          {contract && (
            <p className="text-sm text-muted-foreground">
              {entry?.kind === 'rival' ? `${labelForClub(career.season.year, contract.clubId)} · ` : ''}
              {money(contract.salary)} per season through {contract.endYear}
            </p>
          )}
          {entry && entry.kind !== 'renewal' && <p className="text-sm text-muted-foreground">Asks {money(entry.askingSalary)} · Available {entry.startYear}</p>}
          {career.finance.mutualRelease?.playerId === player.id && (
            <p className="text-sm text-muted-foreground">Mutual release agreed for {career.season.year + 1}</p>
          )}
          {futureContract && <p className="text-sm text-primary">{leaving ? <>
            <span>Moving to {labelForClub(futureContract.startYear, futureContract.clubId)} in {futureContract.startYear}</span>
            <span className="block text-muted-foreground">{money(futureContract.salary)} per season through {futureContract.endYear}</span>
          </> : `Agreed through ${futureContract.endYear} at ${money(futureContract.salary)} per season`}</p>}
          {agreed && <p role="status" className="text-sm font-semibold text-primary">Contract agreed</p>}
        </div>
        {onShortlist ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="lg" variant="outline" className="w-11 px-0"
              aria-label={`Shortlist ${player.name}`} aria-pressed={shortlisted} disabled={disabled || (shortlistFull && !shortlisted)}
              onClick={() => onShortlist(!shortlisted)}>
              <Bookmark size={16} fill={shortlisted ? 'currentColor' : 'none'} aria-hidden="true" />
            </Button>
            {offer}
          </div>
        ) : offer}
      </div>
      {editing && entry && (
        <OfferForm career={career} entry={entry} onClose={() => setEditing(false)} disabled={disabled}
          onAction={action => {
            if (!onAction(action)) return false;
            setEditing(false);
            setAgreed(true);
            return true;
          }} />
      )}
    </li>
  );
}

function ContractTakeover({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const labelForClub = useNrlClubName();
  const [playerId, setPlayerId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const summary = useRef<HTMLElement>(null);
  const { year, clubId } = career.season;
  if (career.legacySeason || career.retired || year === NRL_LAST_YEAR) return null;
  const candidates = nrlTakeoverPlayers(career);
  const player = candidates.find(candidate => candidate.id === playerId);
  const move = player ? nrlTakeoverDiscovery(career, playerId) : null;
  const quote = move?.offers.find(offer => offer.clubId === destinationId);
  const capGain = player && quote ? nrlContractDepartureCapGain(career, player.id, quote.startYear) : 0;
  const reset = () => {
    setPlayerId('');
    setDestinationId('');
    summary.current?.focus();
  };
  return (
    <details className="group mt-3 rounded-lg border border-border">
      <summary ref={summary} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        Arrange an offseason move<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3 text-sm">
        <p className="text-muted-foreground">Simulated offers depend on each club’s position needs and salary cap.</p>
        {career.season.live ? <p className="text-muted-foreground">Finish the live match before arranging a move.</p>
          : candidates.length === 0 ? <p className="text-muted-foreground">No player has a remaining deal available to move.</p> : (
          <label className="block space-y-1 font-semibold">
            <span>Player to move</span>
            <select className={control} value={playerId} disabled={disabled} onChange={event => {
              setPlayerId(event.target.value);
              setDestinationId('');
            }}>
              <option value="">Choose a player</option>
              {candidates.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.role}</option>)}
            </select>
          </label>
        )}
        {move && (move.offers.length ? (
          <label className="block space-y-1 font-semibold">
            <span>Receiving club</span>
            <select className={control} value={destinationId} disabled={disabled} onChange={event => setDestinationId(event.target.value)}>
              <option value="">Choose an interested club</option>
              {move.offers.map(offer => <option key={offer.clubId} value={offer.clubId}>{labelForClub(offer.startYear, offer.clubId)}</option>)}
            </select>
          </label>
        ) : <p className="text-muted-foreground">{move.reason ?? 'No club can take over this deal.'}</p>)}
        {player && quote && (
          <>
            <div className="space-y-1 text-muted-foreground" role="status">
              <p>{player.name} stays with {labelForClub(year, clubId)} for {year}.</p>
              <p>{labelForClub(quote.startYear, quote.clubId)} will pay {money(quote.salary)} per season from {quote.startYear} through {quote.endYear}.</p>
              <p>{capGain < 0 ? 'Uses' : 'Adds'} {money(Math.abs(capGain))} of {quote.startYear} cap space after reserving a roster place.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" variant="outline" className="px-4" onClick={reset}>Cancel move</Button>
              <Button type="button" size="lg" className="px-4" disabled={disabled} onClick={() => {
                if (onAction({ type: 'arrangeTakeover', year, clubId, playerId, destinationId })) reset();
              }}>Confirm offseason move</Button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}

function ContractSwap({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const clubName = useNrlClubName('full');
  const [outgoingId, setOutgoingId] = useState('');
  const [incomingId, setIncomingId] = useState('');
  const [position, setPosition] = useState('');
  const [keepCapRoom, setKeepCapRoom] = useState(false);
  const [agreed, setAgreed] = useState('');
  const { year, clubId } = career.season;
  const outgoing = nrlContractSwapPlayers(career);
  const offers = useMemo(() => outgoingId ? nrlContractSwapOptions(career, outgoingId) : [], [career, outgoingId]);
  const positions = Array.from(new Set(offers.map(offer => offer.incoming.role))).sort();
  const currentCapRoom = keepCapRoom && offers.length ? nrlCareerCap(career, year + 1).available : 0;
  const pairs = offers.filter(offer => (!position || offer.incoming.role === position) && (!keepCapRoom || offer.capRoom >= currentCapRoom));
  const pair = pairs.find(row => row.incoming.id === incomingId);
  if (!outgoing.length && !agreed) return null;
  return (
    <details className="group mt-3 rounded-lg border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        Trade Finder<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3 text-sm">
        <p className="text-muted-foreground">Both players move in {year + 1} on their current wages and terms. Rivals accept a higher-rated player, or an equal rating at the same or lower wage. Both clubs need cap room and position cover.</p>
        {agreed && <p role="status" className="font-semibold">{agreed}</p>}
        {outgoing.length > 0 && <label className="block space-y-1 font-semibold">
          <span>Your player to swap</span>
          <select className={control} value={outgoingId} disabled={disabled} onChange={event => {
            setOutgoingId(event.target.value);
            setIncomingId('');
            setPosition('');
            setAgreed('');
          }}>
            <option value="">Choose a player</option>
            {outgoing.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role} · {player.rating} OVR</option>)}
          </select>
        </label>}
        {offers.length > 0 && <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-36 space-y-1 font-semibold">
            <span>Incoming position</span>
            <select className={control} value={position} disabled={disabled} onChange={event => {
              setPosition(event.target.value);
              setIncomingId('');
            }}>
              <option value="">Any position</option>
              {positions.map(role => <option key={role} value={role}>{role}</option>)}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" checked={keepCapRoom} disabled={disabled} onChange={event => {
              setKeepCapRoom(event.target.checked);
              setIncomingId('');
            }} />
            Keep cap room
          </label>
        </div>}
        {outgoingId && (pairs.length ? <label className="block space-y-1 font-semibold">
          <span>Rival player to receive</span>
          <select className={control} value={incomingId} disabled={disabled} onChange={event => setIncomingId(event.target.value)}>
            <option value="">Choose a player</option>
            {nrlSeasonPlan(year).clubs.map(club => {
              const choices = pairs.filter(option => option.toRivalClub.clubId === club.id);
              return choices.length > 0 && <optgroup key={club.id} label={clubName(year, club.id)}>
                {choices.map(({ incoming }) => <option key={incoming.id} value={incoming.id}>{incoming.name} · {incoming.role} · {incoming.rating} OVR</option>)}
              </optgroup>;
            })}
          </select>
        </label> : <p className="text-muted-foreground">{offers.length ? 'No swaps match your filters.' : 'There are no swaps that fit for this player.'}</p>)}
        {pair && <>
          <div className="space-y-1 text-muted-foreground" role="status">
            <p>{pair.incoming.name} joins on {money(pair.toOwnClub.salary)} per season through {pair.toOwnClub.endYear}.</p>
            <p>{pair.outgoing.name} moves to {clubName(year, pair.toRivalClub.clubId)} on {money(pair.toRivalClub.salary)} per season through {pair.toRivalClub.endYear}.</p>
            <p>{money(pair.capRoom)} left under your {year + 1} cap after reserving open places.</p>
          </div>
          <Button type="button" size="lg" className="min-h-11 max-w-full whitespace-normal px-3" disabled={disabled}
            onClick={() => {
              if (onAction({ type: 'swapContracts', year, clubId, outgoingId, incomingId })) {
                setAgreed(`Swap agreed. ${pair.incoming.name} joins in ${year + 1}.`);
                setOutgoingId('');
                setIncomingId('');
              }
            }}>Confirm contract swap</Button>
        </>}
      </div>
    </details>
  );
}

function RivalTakeover({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const clubName = useNrlClubName('full');
  const [sellerId, setSellerId] = useState('');
  const [playerId, setPlayerId] = useState('');
  if (!nrlRivalTakeoverOpen(career)) return null;
  const { year, clubId } = career.season;
  const agreed = career.finance.rivalTakeover;
  const candidates = sellerId ? nrlRivalTakeoverCandidates(career, sellerId) : [];
  const selected = candidates.find(player => player.id === playerId);
  const quote = selected && nrlRivalTakeoverQuote(career, selected.id);
  return (
    <details className="group mt-3 rounded-lg border border-border" data-nrl-rival-takeover>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        Approach a contracted rival<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3 text-sm">
        {agreed ? <p role="status" data-nrl-rival-takeover-receipt>
          {agreed.playerName} joins in {year + 1} from {clubName(year, agreed.sellerId)}. {money(nrlRivalTakeoverSpend(career.finance))} paid from club cash.
        </p> : <>
          <p className="text-muted-foreground">Take over one rival contract this offseason. The player keeps their wage and remaining term, and the selling club keeps a player rated at least as high at that position.</p>
          <label className="block space-y-1 font-semibold">
            <span>Selling club</span>
            <select className={control} value={sellerId} disabled={disabled} onChange={event => {
              setSellerId(event.target.value);
              setPlayerId('');
            }}>
              <option value="">Choose a club</option>
              {nrlSeasonPlan(year).clubs.filter(club => club.id !== clubId).map(club => (
                <option key={club.id} value={club.id}>{clubName(year, club.id)}</option>
              ))}
            </select>
          </label>
          {sellerId && (candidates.length ? <label className="block space-y-1 font-semibold">
            <span>Contracted player</span>
            <select className={control} value={playerId} disabled={disabled} onChange={event => setPlayerId(event.target.value)}>
              <option value="">Choose a player</option>
              {candidates.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role} · {player.rating} OVR</option>)}
            </select>
          </label> : <p className="text-muted-foreground">This club has no covered contracts available.</p>)}
          {quote?.ok ? <>
            <div className="space-y-1 text-muted-foreground" role="status">
              <p>{money(quote.fee)} acquisition fee. {selected?.name} joins for {money(quote.contract.salary)} per season through {quote.contract.endYear}.</p>
              {quote.capAfter.map(cap => <p key={cap.year}>{cap.year} cap room after the deal: {money(cap.available)}.</p>)}
            </div>
            <Button type="button" size="lg" disabled={disabled}
              onClick={() => onAction({ type: 'takeOverRivalContract', year, clubId, playerId, fee: quote.fee })}>Confirm takeover</Button>
          </> : quote && 'reason' in quote && <p role="status" className="text-muted-foreground">{quote.reason}</p>}
        </>}
      </div>
    </details>
  );
}

function MutualRelease({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [playerId, setPlayerId] = useState('');
  const summary = useRef<HTMLElement>(null);
  const { year, clubId, phase } = career.season;
  if (phase !== 'complete' || career.legacySeason || !career.season.kickerId || career.retired || year === NRL_LAST_YEAR) return null;
  const agreed = career.finance.mutualRelease;
  const players = agreed ? [] : nrlCareerSquad(career).filter(player => player.contract?.endYear === year + 1 && !player.futureContract);
  const player = players.find(candidate => candidate.id === playerId);
  const quote = player ? nrlMutualReleaseQuote(career, player.id) : null;
  const reset = () => {
    setPlayerId('');
    summary.current?.focus();
  };
  return (
    <details className="group mt-3 rounded-lg border border-border">
      <summary ref={summary} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        Negotiate an offseason release<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3 text-sm">
        {agreed ? <p role="status">Release agreed with {agreed.playerName}. {money(nrlMutualReleaseSpend(career.finance))} paid from club cash.</p>
          : players.length ? <>
            <p className="text-muted-foreground">Your club can agree one simulated mutual release this offseason. Keep another player signed at that position for next year.</p>
            <label className="block space-y-1 font-semibold">
              <span>Player to release</span>
              <select className={control} value={playerId} disabled={disabled} onChange={event => setPlayerId(event.target.value)}>
                <option value="">Choose a player</option>
                {players.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.role}</option>)}
              </select>
            </label>
            {player && quote && (quote.ok === true ? <>
              <div className="space-y-1 text-muted-foreground" role="status">
                <p>{player.name} leaves when {year + 1} starts.</p>
                <p>One-time settlement of {money(quote.settlement)} from club cash, half his remaining salary in this game.</p>
                <p>{money(quote.capGain)} more room under the {year + 1} cap after reserving a squad place.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="lg" variant="outline" onClick={reset}>Cancel release</Button>
                <Button type="button" size="lg" disabled={disabled} onClick={() => {
                  if (onAction({ type: 'agreeMutualRelease', year, clubId, playerId: player.id })) reset();
                }}>Confirm mutual release</Button>
              </div>
            </> : <p className="text-muted-foreground" role="status">{quote.reason}</p>)}
          </> : <p className="text-muted-foreground">No player has one season left on a deal available for release.</p>}
      </div>
    </details>
  );
}

function ContractApproaches({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const labelForClub = useNrlClubName();
  const { year, clubId, round, phase } = career.season;
  const [playerId, setPlayerId] = useState('');
  const [permission, setPermission] = useState(false);
  const summary = useRef<HTMLElement>(null);
  const reply = nrlContractApproach(career);
  if (career.legacySeason || career.retired || year === NRL_LAST_YEAR) return null;
  const lastRound = nrlContractApproachLastRound(year);
  const candidates = nrlContractApproachCandidates(career);
  const preview = playerId ? nrlContractApproachPreview(career, playerId) : null;
  const answer = (decision: 'accept' | 'decline') => {
    if (reply?.destinationId && onAction({ type: 'answerContractApproach', year, clubId, playerId: reply.playerId,
      listedRound: reply.listedRound, destinationId: reply.destinationId, decision })) summary.current?.focus();
  };
  const buyer = reply?.destinationId && labelForClub(year + 1, reply.destinationId);
  const terms = reply?.contract;
  const capGain = terms && reply?.player ? nrlContractDepartureCapGain(career, reply.player.id, terms.startYear) : 0;
  return (
    <details className="group mt-3 rounded-lg border border-border" open={reply ? true : undefined}>
      <summary ref={summary} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        Invite rival approaches<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-3 text-sm">
        {reply ? reply.status === 'offered' ? (
          <section aria-label="Rival contract offer" className="space-y-2">
            <p className="font-semibold">{buyer} offered to take over {reply.player?.name}’s contract.</p>
            <p className="text-muted-foreground">Reply by the end of Round {reply.deadline}.</p>
            {terms ? <div className="space-y-1 text-muted-foreground">
              <p>{reply.player?.name} stays with your club this season at the same salary.</p>
              <p>{buyer} would pay {money(terms.salary)} a season from {terms.startYear} through {terms.endYear}.</p>
              <p>Your {terms.startYear} cap room would {capGain < 0 ? 'decrease' : 'increase'} by {money(Math.abs(capGain))} after reserving a roster place.</p>
            </div> : <p className="text-muted-foreground">{reply.reason}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" disabled={disabled || !terms} onClick={() => answer('accept')}>Accept offseason move</Button>
              <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => answer('decline')}>Decline offer</Button>
            </div>
          </section>
        ) : <p role="status" className="text-muted-foreground">{reply.player?.name} · {reply.status === 'waiting' ? 'A reply is due after this round.'
          : reply.status === 'accepted' ? `Rival offer accepted. The player joins ${buyer} next season.`
            : reply.status === 'declined' ? 'Rival offer declined.' : reply.status === 'expired' ? 'The rival offer expired.'
              : 'No rival could take over this deal.'}</p>
        : <>
          <p className="text-muted-foreground">Invite approaches for one player per season. A rival can respond after the next settled round. The player stays through this season.</p>
          {candidates.length > 0 ? <>
            <label className="block space-y-1 font-semibold">
              <span>Player to invite approaches for</span>
              <select className={control} value={playerId} disabled={disabled} onChange={event => { setPlayerId(event.target.value); setPermission(false); }}>
                <option value="">Choose a player</option>
                {candidates.map(player => <option key={player.id} value={player.id}>{player.name} · {player.role}</option>)}
              </select>
            </label>
            {preview && <>
              <div className="space-y-1 text-muted-foreground" aria-live="polite" data-nrl-approach-preview>
                {preview.reason ? <p>{preview.reason}</p> : <>
                  <p>{preview.potentialClubs === 0 ? 'No rival club fits this deal right now.'
                    : `${preview.potentialClubs} rival ${preview.potentialClubs === 1 ? 'club' : 'clubs'} could take over the deal right now.`}</p>
                  <p>A move would leave {money(Math.abs(preview.capGain))} {preview.capGain < 0 ? 'less' : 'more'} cap room in {preview.nextYear} after reserving a squad place.</p>
                </>}
              </div>
              <label className="flex min-h-11 items-start gap-2">
                <input type="checkbox" className="mt-1 accent-primary" checked={permission} disabled={disabled || Boolean(preview.reason)}
                  onChange={event => setPermission(event.target.checked)} />
                <span>The player and club agree to simulated written permission to speak to rival clubs.</span>
              </label>
              <Button type="button" size="lg" disabled={disabled || !permission || Boolean(preview.reason)} onClick={() => {
                if (onAction({ type: 'inviteContractApproach', year, clubId, round, playerId, permission })) summary.current?.focus();
              }}>Confirm permission</Button>
            </>}
          </> : <p className="text-muted-foreground">{career.season.live ? 'Finish the live match before inviting approaches.'
            : phase !== 'regular' || round > lastRound ? `This season’s invitation window closed after Round ${lastRound}.`
              : 'No player has a remaining deal available for approaches.'}</p>}
        </>}
      </div>
    </details>
  );
}

function DevelopedPlayerAllowance({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [draft, setDraft] = useState<string>();
  const plan = nrlDevelopedAllowanceOptions(career);
  if (!plan?.options.length) return null;
  const { allowanceYear, nominated, options } = plan;
  const savedId = nominated?.player.id ?? '';
  const playerId = draft ?? savedId;
  const current = nrlCareerCap(career, allowanceYear);
  const quote = playerId !== savedId ? nrlDevelopedAllowanceQuote(career, playerId || null) : null;

  return (
    <details className="group mt-3 rounded-lg border border-border" data-nrl-developed-allowance>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Developed player allowance<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-border p-3 text-sm">
        <p className="text-muted-foreground">Apply up to {money(DEVELOPED_PLAYER_ALLOWANCE)} of a signed graduate’s wages in {allowanceYear} cap relief. The club pays their full wage and keeps their Top 30 place.</p>
        {nominated && <p className="font-semibold">{nominated.player.name} nominated for {allowanceYear}.</p>}
        <label className="block space-y-1 font-semibold">
          <span>Nominate a signed graduate</span>
          <select className={control} value={playerId} disabled={disabled} onChange={event => setDraft(event.target.value)}>
            <option value="">No nomination</option>
            {options.map(({ player, allowance }) => (
              <option key={player.id} value={player.id}>{player.name} · {money(allowance)} cap relief</option>
            ))}
          </select>
        </label>
        {quote && (quote.ok === true ? (
          <div className="text-muted-foreground" role="status">
            <p>{money(quote.cap.developedAllowance ?? 0)} in {allowanceYear} cap relief.</p>
            <p>Cap room {money(current.available)} → {money(quote.cap.available)}</p>
          </div>
        ) : <p className="text-muted-foreground" role="status">{quote.reason}</p>)}
        <Button type="button" size="lg" disabled={disabled || !quote?.ok} onClick={() => {
          const { year, clubId } = career.season;
          if (onAction({ type: 'setDevelopedAllowance', year, clubId, allowanceYear, playerId: playerId || null })) setDraft(undefined);
        }}>{playerId || !savedId ? 'Apply nomination' : 'Remove nomination'}</Button>
      </div>
    </details>
  );
}

function Contracts({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const squad = nrlCareerSquad(career);
  const offers = new Map(nrlCareerMarket(career).filter(entry => entry.kind === 'renewal').map(entry => [entry.player.id, entry]));
  const year = career.season.year;
  const expiring = squad.filter(player => player.contract?.endYear === year && !player.futureContract && player.id !== career.finance.mutualRelease?.playerId).length;
  return (
    <>
      <h2 className="font-display text-xl font-bold">Squad contracts</h2>
      <p className="mt-1 text-sm text-muted-foreground">{squad.length} players · {expiring} deals expire this season</p>
      <DevelopedPlayerAllowance career={career} onAction={onAction} disabled={disabled} />
      <SelectionPromise career={career} onAction={onAction} disabled={disabled} />
      <RenewalHold career={career} onAction={onAction} disabled={disabled} />
      <ContractApproaches career={career} onAction={onAction} disabled={disabled} />
      <ContractTakeover career={career} onAction={onAction} disabled={disabled} />
      <ContractSwap career={career} onAction={onAction} disabled={disabled} />
      <RivalTakeover career={career} onAction={onAction} disabled={disabled} />
      <MutualRelease career={career} onAction={onAction} disabled={disabled} />
      <ul className="mt-3 divide-y divide-border">
        {squad.map(player => <PlayerRow key={player.id} player={player} entry={offers.get(player.id)} career={career} onAction={onAction} disabled={disabled} />)}
      </ul>
    </>
  );
}

function SelectionPromise({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [picked, setPicked] = useState('');
  const [choice, setChoice] = useState<'starts'>();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const { year, clubId, round } = career.season;
  const progress = nrlSelectionPromise(career);
  const eligible = nrlSelectionPromiseCandidates(career);
  const fringe = eligible.length ? nrlSelectionPromiseCandidates(career, 'starts') : [];
  const mode = progress ? progress.mode : choice;
  const candidates = mode === 'starts' ? fringe : eligible;
  const { appearances, matches, discount } = nrlSelectionPromiseTerms(mode);
  const unit = mode === 'starts' ? 'starts' : 'appearances';
  if (!progress && eligible.length === 0) return null;
  const player = progress && career.players.find(row => row.id === progress.playerId);
  const signed = Boolean(player && player.futureContract?.clubId === clubId);
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>Selection promise</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">Promise one generated player with an expiring deal at least {appearances} {unit} in their next {matches} available regular-season matches. Keeping it can lower their renewal asking salary by up to {discount}%.</p>
        {progress ? (
          <p role="status">
            {player?.name} · {progress.appearances} of {appearances} {unit} in {progress.eligible} of {matches} eligible matches.
            {progress.status === 'kept' && (signed ? ' Promise kept. Renewal already signed.'
              : ` Promise kept. Their renewal asking salary is up to ${discount}% lower.`)}
            {progress.status === 'missed' && ' Promise missed. The normal asking salary applies.'}
            {progress.status === 'ended' && ` Promise ended in Round ${progress.endedRound}. The normal asking salary applies.`}
          </p>
        ) : (
          <>
            <label className="block space-y-1 font-semibold">
              <span>Selection promise type</span>
              <select className={control} value={choice ?? ''} disabled={disabled}
                onChange={event => { setChoice(event.target.value === 'starts' ? 'starts' : undefined); setPicked(''); }}>
                <option value="">Appearances · up to {nrlSelectionPromiseTerms().discount}% off</option>
                <option value="starts" disabled={!fringe.length}>Starting role · up to {nrlSelectionPromiseTerms('starts').discount}% off</option>
              </select>
            </label>
            <p className="text-xs text-muted-foreground">A starting role promise needs a player with two or fewer starts in their last six eligible matches.</p>
            <label htmlFor="nrl-promise-player" className="block font-semibold">Player to make a promise to</label>
            <select id="nrl-promise-player" className={control} value={picked} onChange={event => setPicked(event.target.value)} disabled={disabled}>
              <option value="">Choose a player</option>
              {candidates.map(row => <option key={row.id} value={row.id}>{row.name} · {row.role}</option>)}
            </select>
            <Button type="button" size="lg" className="h-auto min-h-11 whitespace-normal px-3 py-2 text-left"
              disabled={disabled || !candidates.some(row => row.id === picked)}
              onClick={() => onAction({ type: 'makeSelectionPromise', year, clubId, round, playerId: picked, ...(mode && { mode }) })}>Confirm selection promise</Button>
          </>
        )}
        {progress?.status === 'pending' && (confirmEnd ? (
          <div className="space-y-2 rounded-lg border border-border p-2" aria-label="Confirm ending the promise">
            <p>Ending this promise gives up its renewal discount and uses your one promise for this season.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" variant="outline" onClick={() => setConfirmEnd(false)}>Keep promise</Button>
              <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => {
                if (onAction({ type: 'endSelectionPromise', year, clubId, round, playerId: progress.playerId, startedRound: progress.startedRound })) {
                  setConfirmEnd(false);
                }
              }}>Confirm end</Button>
            </div>
          </div>
        ) : <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => setConfirmEnd(true)}>End selection promise</Button>)}
        <p className="text-xs text-muted-foreground">{mode === 'starts' ? 'Only kickoff starts count toward a starting role.' : 'Starts and used reserves count.'}
          {' The window skips byes, injuries, suspensions and reserve-grade assignments. The promise ends by the regular-season finish.'}</p>
      </div>
    </details>
  );
}

function RenewalHold({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [picked, setPicked] = useState('');
  const { year, clubId, round } = career.season;
  const hold = career.finance.renewalHold;
  const options = hold ? [] : nrlRenewalHoldOptions(career);
  const choice = options.find(entry => entry.player.id === picked);
  const quote = hold && hold.exercisedRound === undefined ? nrlRenewalHoldQuote(career) : null;
  if (!hold && options.length === 0) return null;
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3" data-nrl-renewal-hold>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Renewal hold
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">Spend {money(NRL_RENEWAL_HOLD_FEE)} from club cash to hold one player’s one-year asking salary until next season starts. They stay on their current deal. The fee stays spent if you let the hold expire.</p>
        {hold ? (
          <>
            <p role="status" className="break-words">
              {hold.playerName} · {money(hold.annualSalary)} for {year + 1} · {hold.exercisedRound === undefined ? 'Price held' : 'Renewal signed'}
            </p>
            {quote?.ok && <Button type="button" size="lg" className="min-h-11 whitespace-normal px-3" disabled={disabled}
              onClick={() => onAction({ type: 'exerciseRenewalHold', year, clubId, round, playerId: hold.playerId })}>
              Sign one-year renewal
            </Button>}
            {quote?.ok === false && <p className="text-muted-foreground">{quote.reason}</p>}
          </>
        ) : (
          <>
            <label htmlFor="nrl-renewal-hold-player" className="block font-semibold">Player to hold a price for</label>
            <select id="nrl-renewal-hold-player" className={control} value={picked} onChange={event => setPicked(event.target.value)} disabled={disabled}>
              <option value="">Choose a player</option>
              {options.map(entry => <option key={entry.player.id} value={entry.player.id}>{entry.player.name} · {entry.player.role}</option>)}
            </select>
            {choice && <p>{money(choice.askingSalary)} for {choice.startYear}. Signing later requires an open squad place and room under the cap.</p>}
            <Button type="button" size="lg" className="min-h-11 whitespace-normal px-3" disabled={disabled || !choice}
              onClick={() => choice && onAction({ type: 'bookRenewalHold', year, clubId, round, playerId: choice.player.id, annualSalary: choice.askingSalary })}>
              Pay {money(NRL_RENEWAL_HOLD_FEE)} to hold price
            </Button>
          </>
        )}
      </div>
    </details>
  );
}

function ExpiringDeals({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { year, clubId } = career.season;
  const expiring = nrlCareerSquad(career).filter(player => player.contract?.endYear === year && player.id !== career.finance.mutualRelease?.playerId);
  if (expiring.length === 0) return null;
  const unsigned = expiring.filter(player => !player.futureContract).length;
  const offers = new Map(nrlCareerMarket(career).filter(entry => entry.kind === 'renewal' && entry.startYear === year + 1)
    .map(entry => [entry.player.id, entry]));
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>Deals ending this season <span className="font-normal text-muted-foreground">· {unsigned} unsigned</span></span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <p className="text-sm text-muted-foreground">Unsigned deals end when the next season starts. The game fills any open squad places.</p>
      <ul className="mt-1 divide-y divide-border">
        {expiring.map(player => (
          <PlayerRow key={player.id} player={player} entry={offers.get(player.id)} career={career} onAction={onAction} disabled={disabled}
            expiryStatus={player.futureContract ? player.futureContract.clubId === clubId ? 'Renewed' : 'Agreed elsewhere' : 'Unsigned'} />
        ))}
      </ul>
    </details>
  );
}

function BoardRecruitment({ career, onAction, disabled, onFilter }: {
  career: NrlCareerState; onAction: Dispatch; disabled: boolean; onFilter: (role: NrlRole) => void;
}) {
  const { year, clubId } = career.season;
  const [selectedRole, setSelectedRole] = useState<NrlRole>();
  const quote = useMemo(() => nrlBoardRecruitmentQuote(career), [career]);
  const { options, objective, closed, reason, bonus } = quote;
  const option = options.find(candidate => candidate.role === selectedRole) ?? options[0];
  const role = option?.role ?? quote.role;
  const targets = option?.targets ?? quote.targets;
  if (!objective && career.season.round !== 1) return null;
  return (
    <section className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3 text-sm" aria-labelledby="nrl-board-recruitment">
      <h3 id="nrl-board-recruitment" className="font-bold">Board recruitment brief</h3>
      {options.length > 1 && <label className="block text-sm font-semibold">
        Recruitment objective position
        <select className={`${control} mt-1 sm:max-w-xs`} disabled={disabled} value={role}
          onChange={event => setSelectedRole(event.target.value as NrlRole)}>
          {options.map(candidate => <option key={candidate.role} value={candidate.role}>
            {candidate.role} · {candidate.count} signed for {year + 1}
          </option>)}
        </select>
      </label>}
      {role ? <p>Sign an external {role} for {year + 1} by the end of the regular season. Reward {money(bonus)} in club cash.</p>
        : <p className="text-muted-foreground">{reason}</p>}
      {objective && (
        <p role="status" className="text-muted-foreground">{objective.paid ? `Target met. ${money(bonus)} paid to the club.`
          : closed ? 'Target missed.'
            : objective.signed ? `${objective.signed.name} signed. The bonus pays at the end of the regular season.`
              : 'Objective accepted. Sign a player from another club or the free-agent pool.'}</p>
      )}
      {role && !closed && !objective?.signed && (
        <>
          <p className="text-muted-foreground">
            {targets.length ? `${targets.length} ${targets.length === 1 ? 'player fits' : 'players fit'} your cap and squad today.`
              : 'No affordable external players at this position right now.'}
          </p>
          {targets.length > 0 && <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold">See eligible recruits</summary>
            <ul className="max-h-48 space-y-1 overflow-y-auto pl-2 text-muted-foreground" aria-label="Eligible recruits">
              {targets.map(({ player, askingSalary }) => <li key={player.id}>{player.name} · {money(askingSalary)} per year</li>)}
            </ul>
          </details>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" variant="outline" className="max-w-full px-3" onClick={() => onFilter(role)}>View {role} market</Button>
            {!objective && !reason && <Button type="button" size="lg" className="max-w-full px-3" disabled={disabled}
              onClick={() => onAction({ type: 'acceptBoardRecruitment', year, clubId, role })}>Accept recruitment objective</Button>}
          </div>
        </>
      )}
    </section>
  );
}

function RecruitmentComparison({ career, targets, onBack }: {
  career: NrlCareerState; targets: MarketEntry[]; onBack: () => void;
}) {
  const [firstId, setFirstId] = useState(targets[0]?.player.id);
  const [secondId, setSecondId] = useState(targets[1]?.player.id);
  const root = useRevealScroll<HTMLElement>('shortlist-comparison', { skipFirst: false });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const first = targets.find(entry => entry.player.id === firstId) ?? targets[0];
  const remaining = targets.filter(entry => entry.player.id !== first?.player.id);
  const second = remaining.find(entry => entry.player.id === secondId) ?? remaining[0];
  const summary = (entry: MarketEntry) => {
    const { player, startYear, askingSalary } = entry;
    const quote = nrlContractOffer(career, player.id, askingSalary, 1);
    const peer = nrlCareerSquad(career, startYear).filter(p => p.role === player.role)
      .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))[0];
    return [
      player.role, player.age, player.rating, player.potential, money(askingSalary), startYear,
      quote.ok === true ? 'Fits the ' + startYear + ' cap and squad' : quote.reason,
      peer ? peer.name + ' (' + peer.rating + ' OVR)' : 'No player signed at this position',
    ];
  };
  const secondSummary = second ? summary(second) : [];
  const labels = ['Primary position', 'Current age', 'Current rating', 'Potential', 'Annual asking salary',
    'Available from', 'One-season offer', 'Highest-rated player signed'];
  return (
    <section ref={root} aria-labelledby="nrl-recruitment-comparison" className="min-w-0 space-y-3">
      <Button type="button" size="lg" variant="outline" className="max-w-full px-3" onClick={onBack}>Back to recruitment</Button>
      <h2 id="nrl-recruitment-comparison" ref={heading} tabIndex={-1} className="font-display text-xl font-bold">Compare shortlisted players</h2>
      {first && second ? <>
        <p className="text-sm text-muted-foreground">Ratings and potential are simulated. The cap check and signed player use the season each target can join.</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 space-y-1 text-sm font-semibold">
            <span>First target</span>
            <select className={control} value={first.player.id} onChange={event => setFirstId(event.target.value)}>
              {targets.filter(entry => entry.player.id !== second.player.id).map(({ player }) => (
                <option key={player.id} value={player.id}>{player.name}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">
            <span>Second target</span>
            <select className={control} value={second.player.id} onChange={event => setSecondId(event.target.value)}>
              {remaining.map(({ player }) => <option key={player.id} value={player.id}>{player.name}</option>)}
            </select>
          </label>
        </div>
        <table aria-label="Recruitment comparison" className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-border">
            <tr>
              <th scope="col" className="w-[31%] px-1 py-2 text-muted-foreground">Measure</th>
              {[first, second].map(({ player }) => (
                <th key={player.id} scope="col" className="break-words px-1 py-2">{player.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {summary(first).map((value, index) => (
              <tr key={labels[index]}>
                <th scope="row" className="break-words px-1 py-2 align-top font-medium text-muted-foreground">{labels[index]}</th>
                <td className="break-words px-1 py-2 align-top">{value}</td>
                <td className="break-words px-1 py-2 align-top">{secondSummary[index]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </> : <p className="text-sm text-muted-foreground">Shortlist at least two available players to compare them.</p>}
    </section>
  );
}

function RecruitmentPlan({ career, targets, renewals }: { career: NrlCareerState; targets: MarketEntry[]; renewals: MarketEntry[] }) {
  const [expanded, setExpanded] = useState(false);
  const [picks, setPicks] = useState<NrlRecruitmentPick[]>([]);
  const candidates = [...targets, ...renewals];
  const byId = new Map(candidates.map(entry => [entry.player.id, entry]));
  const plan = expanded ? nrlRecruitmentPlan(career, picks.filter(pick => pick.playerId)) : null;
  const rowCount = Math.min(picks.length + 1, NRL_RECRUITMENT_PLAN_LIMIT);
  const updatePick = (index: number, pick: NrlRecruitmentPick) => setPicks(previous => {
    const next = [...previous];
    next[index] = pick;
    while (next.length && !next.at(-1)?.playerId) next.pop();
    return next;
  });
  return (
    <details className="group mt-3 rounded-lg border border-border bg-background px-3" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Plan future salary cap<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {plan && <div className="space-y-3 pb-3 text-sm">
        <p className="text-muted-foreground">Try up to three shortlisted players or renewals at their asking salaries. Each fitting deal takes cap space before the next is checked. This preview makes no offers and saves nothing.</p>
        {!candidates.length && <p className="text-muted-foreground">Shortlist a player in Recruitment to add them here.</p>}
        {candidates.length > 0 && ['First', 'Second', 'Third'].slice(0, rowCount).map((order, index) => {
          const pick = picks[index] ?? { playerId: '', years: 1 };
          const entry = byId.get(pick.playerId);
          const offer = plan.offers.find(({ playerId }) => playerId === pick.playerId);
          const limit = entry ? nrlContractTermLimit(entry.startYear) : 0;
          const groupOptions = (entries: MarketEntry[]) => entries
            .filter(candidate => !picks.some((earlier, position) => position !== index && earlier.playerId === candidate.player.id))
            .map(({ player }) => <option key={player.id} value={player.id}>{player.name} ({player.role})</option>);
          return (
            <div key={order} className="space-y-2 rounded-lg border border-border p-2.5">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <label className="min-w-0 space-y-1 font-semibold">
                  <span>{order} planned player</span>
                  <select className={control} value={entry?.player.id ?? ''}
                    onChange={event => updatePick(index, { playerId: event.target.value, years: 1 })}>
                    <option value="">Choose a player</option>
                    {targets.length > 0 && <optgroup label="Shortlisted players">{groupOptions(targets)}</optgroup>}
                    {renewals.length > 0 && <optgroup label="Club renewals">{groupOptions(renewals)}</optgroup>}
                  </select>
                </label>
                {entry && <label className="space-y-1 font-semibold">
                  <span>{order} deal length</span>
                  <select className={control} value={pick.years} onChange={event => updatePick(index, { ...pick, years: Number(event.target.value) })}>
                    {Array.from({ length: limit }, (_, term) => <option key={term + 1} value={term + 1}>{term + 1} {term ? 'seasons' : 'season'}</option>)}
                  </select>
                </label>}
              </div>
              {entry && offer && <p role="status" className="break-words text-muted-foreground">
                {offer.quote.ok === true ? <>
                  <span className="font-semibold text-foreground">Fits the cap and squad.</span>{' '}
                  {money(offer.quote.contract.salary)} a season, {offer.quote.contract.startYear} to {offer.quote.contract.endYear}.
                </> : offer.quote.reason}
              </p>}
            </div>
          );
        })}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Cap room includes minimum salaries reserved for open Top 30 places. Player counts include existing contracts and fitting deals.</p>
          <table aria-label="Projected salary cap" className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-border">
              <tr><th scope="col" className="px-1 py-1.5">Season</th><th scope="col" className="px-1 py-1.5">Room now</th>
                <th scope="col" className="px-1 py-1.5">Room with plan</th></tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {plan.seasons.map(({ before, after }) => <tr key={after.year}>
                <th scope="row" className="px-1 py-1.5 font-semibold">{after.year}</th>
                <td className="px-1 py-1.5"><span className="whitespace-nowrap">{money(before.available)}</span></td>
                <td className="px-1 py-1.5">
                  <span className="whitespace-nowrap font-semibold">{money(after.available)}</span>
                  <span className="block whitespace-nowrap text-muted-foreground">{after.slots}/30 players</span>
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>}
    </details>
  );
}

function Recruitment({ career, onAction, disabled, openShortlist }: {
  career: NrlCareerState; onAction: Dispatch; disabled: boolean; openShortlist: boolean;
}) {
  const labelForClub = useNrlClubName();
  const [role, setRole] = useState<NrlRole | ''>('');
  const [shortlistedOnly, setShortlistedOnly] = useState(openShortlist);
  const [comparing, setComparing] = useState(false);
  const [visible, setVisible] = useState(12);
  const shortlistFilter = useRef<HTMLButtonElement>(null);
  const shortlistControls = useRevealScroll<HTMLDivElement>(comparing, { enabled: !comparing });
  const compareOpener = useRef<HTMLButtonElement>(null);
  const returnFromComparison = useRef(false);
  useEffect(() => {
    if (openShortlist) shortlistFilter.current?.focus({ preventScroll: true });
  }, [openShortlist]);
  useEffect(() => {
    if (comparing || !returnFromComparison.current) return;
    returnFromComparison.current = false;
    (compareOpener.current ?? shortlistFilter.current)?.focus({ preventScroll: true });
  }, [comparing]);
  const selectRole = (position: NrlRole | '') => { setRole(position); setVisible(12); };
  const nextYear = career.season.year + 1;
  const signed = nextYear <= NRL_LAST_YEAR ? nrlCareerSquad(career, nextYear) : [];
  const depth = NRL_ROLES.map(position => ({
    position, count: signed.filter(player => player.role === position).length,
    cover: signed.filter(player => player.secondaryRole === position).length,
  })).sort((a, b) => a.count - b.count);
  const { market, renewals } = useMemo(() => {
    const entries = nrlCareerMarket(career);
    return { market: entries.filter(entry => entry.kind !== 'renewal'), renewals: entries.filter(entry => entry.kind === 'renewal') };
  }, [career]);
  const shortlist = career.shortlist ?? [];
  const targets = shortlist.flatMap(id => {
    const entry = market.find(item => item.player.id === id);
    return entry ? [entry] : [];
  });
  const brief = useMemo(() => role && nrlRecruitmentBrief(career, role), [career, role]);
  const filtered = market.filter(({ player }) => (!role || player.role === role) && (!shortlistedOnly || shortlist.includes(player.id)));
  const act: Dispatch = action => {
    if (!onAction(action)) return false;
    if (shortlistedOnly && (action.type === 'offerContract' || action.type === 'acceptCounteroffer'
      || (action.type === 'setShortlist' && !action.saved))) {
      shortlistFilter.current?.focus();
    }
    return true;
  };
  if (comparing) return <RecruitmentComparison career={career} targets={targets}
    onBack={() => { returnFromComparison.current = true; setComparing(false); }} />;

  const arrivals = career.players.filter(player => player.futureContract?.clubId === career.season.clubId
    && player.contract?.clubId !== career.season.clubId);
  return (
    <>
      <h2 className="font-display text-xl font-bold">Recruitment</h2>
      <p className="mt-1 text-sm text-muted-foreground">Agree future deals with eligible players. Check next season’s cap before filling the squad.</p>
      {nextYear <= NRL_LAST_YEAR && <RecruitmentPlan career={career} targets={targets} renewals={renewals} />}
      <BoardRecruitment key={`${career.season.year}:${career.season.clubId}`} career={career} onAction={onAction} disabled={disabled} onFilter={position => {
        selectRole(position);
        setShortlistedOnly(false);
      }} />
      {arrivals.length > 0 && (
        <div className="mt-3 rounded-lg border border-border bg-background px-3 py-2">
          <h3 className="font-bold">Agreed arrivals</h3>
          <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
            {arrivals.map(player => <li key={player.id}>{player.name} · {player.role} · joins {player.futureContract?.startYear}</li>)}
          </ul>
        </div>
      )}
      {nextYear <= NRL_LAST_YEAR && (
        <details className="group mt-3 rounded-lg border border-border bg-background px-3">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Next season’s position depth<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="pb-3 text-sm">
            <p className="text-muted-foreground">{signed.length} players signed for {nextYear}. The game fills open places at rollover.</p>
            <p className="mt-1 text-muted-foreground">Choose a position to filter the market.</p>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {depth.map(({ position, count, cover }) => (
                <li key={position} className="min-w-0">
                  <Button type="button" size="lg" variant={role === position ? 'default' : 'outline'} aria-pressed={role === position}
                    className="h-auto min-h-11 w-full flex-col items-start gap-0 whitespace-normal px-2 py-1 text-left text-xs"
                    onClick={() => selectRole(position)}>
                    <span>{position}</span><span>{count} signed{cover > 0 && ` · ${cover} trained cover`}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
      <label className="mt-3 block max-w-xs space-y-1 text-sm font-semibold">
        <span>Position</span>
        <select className={control} value={role} onChange={event => selectRole(event.target.value as NrlRole | '')}>
          <option value="">All positions</option>
          {NRL_ROLES.map(position => <option key={position}>{position}</option>)}
        </select>
      </label>
      {brief && !shortlistedOnly && (
        <section className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3 text-sm" aria-labelledby="nrl-recruitment-brief">
          <h3 id="nrl-recruitment-brief" className="font-bold">{role} recruitment brief</h3>
          <p className="text-muted-foreground">{brief.signed.length ? `${brief.signed.length} signed for ${brief.year}. ${brief.signed.map(player => player.name).join(', ')}.`
            : `No player is signed at this position for ${brief.year}.`}</p>
          {brief.cover.length > 0 && <p className="break-words text-muted-foreground">
            <span className="font-semibold text-foreground">Trained cover</span>{' '}
            {brief.cover.map(player => `${player.name} (${player.role})`).join(', ')}
          </p>}
          {brief.academy && (
            <p className="text-muted-foreground"><span className="font-semibold text-foreground">Academy option</span>{' '}
              {brief.academy.player.name} · {brief.academy.player.rating} OVR · {brief.academy.player.potential} potential.{' '}
              {brief.academy.quote.ok === true ? `One season at ${money(brief.academy.quote.contract.salary)}.` : brief.academy.quote.reason}
            </p>
          )}
          {brief.targets.length ? <>
            <p className="text-muted-foreground">Simulated ratings. Each cap check uses a one-season offer at the asking salary.</p>
            <ul aria-label="External targets" className="divide-y divide-border">
              {brief.targets.map(({ entry, quote }) => {
                const { player, askingSalary, kind } = entry;
                const saved = shortlist.includes(player.id);
                const club = player.contract && kind === 'rival' ? labelForClub(career.season.year, player.contract.clubId) : 'Free agent';
                return <li key={player.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{player.name} <span className="font-normal text-muted-foreground">· {club}</span></p>
                    <p className="text-muted-foreground">{player.rating} OVR · {player.potential} potential · {money(askingSalary)}</p>
                    <p>{quote.ok === true ? `Fits the ${brief.year} cap and squad` : quote.reason}</p>
                  </div>
                  <Button type="button" size="lg" variant="outline" className="px-2" aria-label={`Shortlist ${player.name} from the brief`}
                    aria-pressed={saved} disabled={disabled || (!saved && shortlist.length >= NRL_SHORTLIST_LIMIT)}
                    onClick={() => act({ type: 'setShortlist', playerId: player.id, year: career.season.year, saved: !saved })}>
                    {saved ? 'Shortlisted' : 'Shortlist'}
                  </Button>
                </li>;
              })}
            </ul>
          </> : <p className="text-muted-foreground">No eligible external players for {brief.year}.</p>}
        </section>
      )}
      {(market.length > 0 || shortlistedOnly) && (
        <div ref={shortlistControls} className="mt-3 flex flex-wrap items-center gap-2">
          <Button ref={shortlistFilter} type="button" size="lg" variant="outline" className="px-3" aria-pressed={shortlistedOnly}
            onClick={() => { setShortlistedOnly(value => !value); setVisible(12); }}>Shortlisted only</Button>
          {targets.length >= 2 && <Button ref={compareOpener} type="button" size="lg" variant="outline"
            className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2" onClick={() => setComparing(true)}>Compare shortlisted players</Button>}
          <p className="text-sm text-muted-foreground">{shortlist.length}/{NRL_SHORTLIST_LIMIT} saved</p>
        </div>
      )}
      {filtered.length ? (
        <ul className="mt-3 divide-y divide-border">
          {filtered.slice(0, visible).map(entry => <PlayerRow key={entry.player.id} player={entry.player} entry={entry} career={career}
            onAction={act} disabled={disabled} onShortlist={saved => act({ type: 'setShortlist', playerId: entry.player.id, saved, year: career.season.year })} />)}
        </ul>
      ) : <p className="mt-3 text-sm text-muted-foreground">{shortlistedOnly
        ? (role ? 'No shortlisted players at this position.' : 'Your shortlist is empty.')
        : 'No eligible players at this position right now.'}</p>}
      {filtered.length > visible && <Button type="button" variant="outline" size="lg" className="mt-3" onClick={() => setVisible(count => count + 12)}>Show more players</Button>}
    </>
  );
}

function AcademyCrossTraining({ career, reports, onAction, disabled }: {
  career: NrlCareerState; reports: NrlAcademyReport[]; onAction: Dispatch; disabled: boolean;
}) {
  const [playerId, setPlayerId] = useState('');
  const [role, setRole] = useState<NrlRole | ''>('');
  const { year, clubId, round } = career.season;
  const course = career.finance.academyCrossTraining;
  const progress = course && reports.find(report => report.player?.id === course.playerId)?.crossTraining;
  const candidates = course ? [] : reports.flatMap(report => {
    if (!report.player || report.status !== 'ready') return [];
    const quote = nrlAcademyCrossTrainingQuote(career, report.player.id);
    return quote ? [{ player: report.player, quote }] : [];
  });
  const picked = candidates.find(candidate => candidate.player.id === playerId);
  if (!course && !candidates.length) return null;
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3" data-nrl-academy-cross-training>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Academy cross-training
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">Spend {money(NRL_ACADEMY_CROSS_TRAINING_COST)} to teach one unsigned prospect a second position. It takes two rounds, including byes. You can promote them when training finishes.</p>
        {course && progress ? (
          <p role="status" className="break-words">{course.playerName} · {course.role} · {progress.remaining
            ? progress.remaining === 1 ? '1 round left' : '2 rounds left' : 'Cross-training complete'}</p>
        ) : (
          <>
            <label className="block space-y-1 font-semibold">
              <span>Prospect to train</span>
              <select className={control} value={playerId} disabled={disabled} onChange={event => { setPlayerId(event.target.value); setRole(''); }}>
                <option value="">Choose a prospect</option>
                {candidates.map(({ player }) => <option key={player.id} value={player.id}>{player.name} · {player.role}</option>)}
              </select>
            </label>
            {picked && <label className="block space-y-1 font-semibold">
              <span>Second position</span>
              <select className={control} value={role} disabled={disabled} onChange={event => setRole(event.target.value as NrlRole | '')}>
                <option value="">Choose a position</option>
                {picked.quote.roles.map(option => <option key={option}>{option}</option>)}
              </select>
            </label>}
            {picked?.quote.reason && <p className="text-muted-foreground">{picked.quote.reason}</p>}
            <Button type="button" size="lg" className="min-h-11 whitespace-normal px-3"
              disabled={disabled || !role || !picked || Boolean(picked.quote.reason)}
              onClick={() => role && onAction({ type: 'startAcademyCrossTraining', year, clubId, round, playerId, role })}>
              Start cross-training for {money(NRL_ACADEMY_CROSS_TRAINING_COST)}
            </Button>
          </>
        )}
      </div>
    </details>
  );
}

function Academy({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [position, setPosition] = useState<NrlRole>('Fullback');
  const [priorityChoice, setPriorityChoice] = useState<NrlAcademyPriority | ''>('');
  const priority = career.legacySeason ? '' : priorityChoice;
  const reports = nrlAcademyReports(career);
  const scouting = reports.filter(report => report.status === 'scouting');
  const parallel = nrlAcademyParallelQuote(career);
  const available = scouting.length ? parallel.roles : nrlAcademyAvailableRoles(career);
  const role = available.includes(position) ? position : available[0];
  const { year, clubId, round } = career.season;
  const facilities = nrlAcademyFacilityQuote(career);
  const canRelease = nrlAcademyReleaseAvailable(career);
  return (
    <>
      <h2 className="font-display text-xl font-bold">Academy</h2>
      <p className="mt-1 text-sm text-muted-foreground">Scout a position and choose who earns a place in next season’s Top 30.</p>
      {scouting.map(report => (
        <p key={report.role} className="mt-3 rounded-lg border border-border bg-background px-3 py-2 text-sm" role="status" data-nrl-scouting>
          Scouting {report.role}{report.priority && ` with ${NRL_ACADEMY_PRIORITIES[report.priority].label.toLowerCase()} priority`}. Advance a round for the report. Byes count.
        </p>
      ))}
      {role ? (
        <div className="mt-3 space-y-2">
          {scouting.length > 0 && <p className="text-sm text-muted-foreground">
            Hire a second scout once per season using club cash. Both reports will arrive next round.
          </p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="min-w-0 space-y-1 text-sm font-semibold">
              <span>Position to scout</span>
              <select className={control} value={role} disabled={disabled} onChange={event => setPosition(event.target.value as NrlRole)}>
                {available.map(option => <option key={option}>{option}</option>)}
              </select>
            </label>
            {!career.legacySeason && <label className="min-w-0 space-y-1 text-sm font-semibold">
              <span>Scouting priority</span>
              <select className={control} value={priority} aria-describedby="nrl-academy-priority-help" disabled={disabled}
                onChange={event => setPriorityChoice(event.target.value as NrlAcademyPriority | '')}>
                <option value="">Balanced</option>
                <option value="ready">{NRL_ACADEMY_PRIORITIES.ready.label}</option>
                <option value="ceiling">{NRL_ACADEMY_PRIORITIES.ceiling.label}</option>
              </select>
            </label>}
          </div>
          {!career.legacySeason && <p id="nrl-academy-priority-help" className="text-xs text-muted-foreground">
            {priority === 'ready' ? 'Gain 2 starting OVR and give up 2 potential compared with a balanced report.'
              : priority === 'ceiling' ? 'Give up 2 starting OVR for up to 2 extra potential compared with a balanced report.'
              : 'Use the standard scouting profile.'}
          </p>}
          <Button type="button" size="lg" disabled={disabled || parallel.reason !== null}
            onClick={() => onAction(scouting.length
              ? { type: 'scoutAcademyParallel', year, clubId, round, role, ...(priority && { priority }) }
              : { type: 'scoutAcademy', role, ...(priority && { priority }) })}>
            {scouting.length ? `Assign second scout for ${money(parallel.cost)}` : 'Assign scout'}
          </Button>
          {parallel.reason && <p className="text-sm text-muted-foreground">{parallel.reason}</p>}
        </div>
      ) : scouting.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Scouting is closed for this season.</p>}
      <AcademyCrossTraining career={career} reports={reports} onAction={onAction} disabled={disabled} />
      {reports.some(report => report.player) && (
        <ul className="mt-4 divide-y divide-border" aria-label="Academy reports">
          {reports.flatMap(report => {
            const { player } = report;
            if (!player) return [];
            const offer = report.status === 'ready' ? nrlAcademyOffer(career, player.id) : null;
            return [(
              <li key={player.id} className="py-3" data-nrl-academy-report={player.id}>
                <h3 className="break-words font-semibold">{player.name}</h3>
                <p className="text-sm text-muted-foreground">{player.role} · age {player.age} · {player.rating} OVR · {player.potential} potential</p>
                {report.retained && <p className="mt-1 text-sm font-semibold">Retained in the academy through {year}</p>}
                {player.secondaryRole && <p className="mt-1 text-sm text-muted-foreground">Also plays {player.secondaryRole}</p>}
                {report.priority && <p className="mt-1 text-xs text-muted-foreground">Scouting priority {NRL_ACADEMY_PRIORITIES[report.priority].label}</p>}
                {report.status === 'released' ? <p className="mt-1 text-sm font-semibold">Entering free agency in {year + 1}</p>
                  : offer === null ? <p className="mt-1 text-sm font-semibold">Signed for {year + 1}</p>
                  : offer.ok === false ? <p className="mt-1 text-sm text-muted-foreground">{offer.reason}</p>
                  : (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" size="lg" disabled={disabled} aria-label={`Promote ${player.name}`}
                        onClick={() => onAction({ type: 'promoteAcademy', playerId: player.id })}>Promote for {year + 1}</Button>
                      <span className="text-sm text-muted-foreground">1 year · {money(offer.contract.salary)}</span>
                    </div>
                  )}
                {canRelease && report.status === 'ready' && !report.retained && (
                  <details className="mt-2 border-t border-border">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Release to free agency</summary>
                    <p className="text-sm text-muted-foreground">{player.name} enters the open market next season. Releasing him ends your academy promotion offer.</p>
                    <Button type="button" variant="outline" size="lg" className="mt-2" disabled={disabled}
                      aria-label={`Confirm release of ${player.name}`} onClick={() => onAction({ type: 'releaseAcademyProspect', year, clubId, playerId: player.id })}>
                      Confirm release
                    </Button>
                  </details>
                )}
              </li>
            )];
          })}
        </ul>
      )}
      <section className="mt-5 rounded-xl border border-border bg-background p-3" aria-labelledby="nrl-academy-facilities">
        <h3 id="nrl-academy-facilities" className="font-bold">Academy facilities</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          New fictional prospects can gain up to {facilities.potentialBonus} potential, capped at 90. The upgrade stays with the club.
        </p>
        {facilities.installed ? (
          <p className="mt-2 text-sm font-semibold" role="status">
            {facilities.active ? 'Active for new reports.' : 'Purchased. Applies to reports assigned after this round.'}
          </p>
        ) : (
          <>
            <Button type="button" size="lg" className="mt-2 w-full px-3 sm:w-auto" disabled={disabled || facilities.reason !== null}
              onClick={() => onAction({ type: 'upgradeAcademy', year, clubId, round })}>
              Upgrade academy for {money(facilities.cost)}
            </Button>
            <p className="mt-1 text-sm text-muted-foreground">{facilities.reason ?? 'One-time charge from club cash. The upgrade starts next round.'}</p>
          </>
        )}
      </section>
    </>
  );
}

function MoneyRows({ entries }: { entries: readonly (readonly [string, number | string])[] }) {
  return (
    <dl className="mt-2 divide-y divide-border text-sm">
      {entries.map(([name, amount]) => (
        <div key={name} className="flex flex-wrap justify-between gap-x-3 py-2">
          <dt className="text-muted-foreground">{name}</dt><dd className="font-semibold tabular-nums">{typeof amount === 'number' ? money(amount) : amount}</dd>
        </div>
      ))}
    </dl>
  );
}

function MedicalFacilities({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { level, nextLevel, cost, reason } = nrlMedicalUpgradeQuote(career);
  const effect = (step: NrlMedicalLevel) => step === 1 ? 'New knocks use the standard recovery time.'
    : `New knocks are ${step - 1} ${step === 2 ? 'round' : 'rounds'} shorter, with at least one round out.`;
  return (
    <section className="mt-5 rounded-xl border border-border bg-background p-3" aria-labelledby="nrl-medical-facilities">
      <h3 id="nrl-medical-facilities" className="font-bold">Medical facilities</h3>
      <p className="mt-2 text-sm font-semibold" data-nrl-medical-level>Level {level} of 3 · {medicalLabels[level]}</p>
      <p className="mt-1 text-sm text-muted-foreground">{effect(level)}</p>
      {nextLevel !== null && cost !== null && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-sm font-semibold">{medicalLabels[nextLevel]}</p>
          <p className="mt-1 text-sm text-muted-foreground">{effect(nextLevel)}</p>
          <Button type="button" size="lg" className="mt-2 w-full px-3 sm:w-auto" disabled={disabled || reason !== null}
            onClick={() => onAction({ type: 'upgradeMedical', level: nextLevel,
              year: career.season.year, clubId: career.season.clubId, round: career.season.round })}>
            Upgrade for {money(cost)}
          </Button>
          <p className="mt-1 text-sm text-muted-foreground">One-time charge from club cash.</p>
        </div>
      )}
      {reason && <p className="mt-2 text-sm text-muted-foreground" data-nrl-medical-reason>{reason}</p>}
    </section>
  );
}

function AssistantExtension({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [preview, setPreview] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { year, clubId, phase } = career.season;
  if (phase !== 'complete' || career.retired || !career.finance.coachHire || year >= NRL_LAST_YEAR) return null;
  const { reason, reservedWages } = nrlCoachRetentionQuote(career);
  const coach = nrlCoachQuote(career).current!;
  const toggle = (enabled: boolean) => {
    if (onAction({ type: 'setCoachRetention', year, clubId, enabled })) {
      setPreview(false);
      title.current?.focus();
    }
  };
  return (
    <section className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3 text-sm">
      <h3 ref={title} tabIndex={-1} className="font-bold outline-none">Assistant extension</h3>
      <p>{coach.name} · {coachLabels[coach.role]}</p>
      {career.coachRetention ? <>
        <p role="status" className="text-muted-foreground">{money(reservedWages)} wages reserved for {year + 1}. The agreement applies if you stay at this club.</p>
        <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => toggle(false)}>Cancel assistant extension</Button>
      </> : reason ? <p className="text-muted-foreground">{reason}</p> : preview ? <>
        <p className="text-muted-foreground">Keep {coach.name} for one more season. No new signing fee. Reserve {money(reservedWages)} from club cash for {year + 1} wages. Moving clubs or retiring cancels the agreement.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" variant="outline" onClick={() => { setPreview(false); title.current?.focus(); }}>Cancel preview</Button>
          <Button type="button" size="lg" disabled={disabled} onClick={() => toggle(true)}>Confirm assistant extension</Button>
        </div>
      </> : <Button type="button" size="lg" variant="outline" disabled={disabled}
        onClick={() => { setPreview(true); title.current?.focus(); }}>Review assistant extension</Button>}
    </section>
  );
}

function AssistantCourse({ career, role, onAction, disabled }: {
  career: NrlCareerState; role: Exclude<NrlStaffRole, 'development'>; onAction: Dispatch; disabled: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  if (career.retired) return null;
  const { year, clubId, round } = career.season;
  const { fee, remaining, reason } = nrlCoachCourseQuote(career);
  const enrolled = career.finance.coachCourseRound !== undefined;
  const showPreview = (value: boolean) => {
    setPreview(value);
    title.current?.focus();
  };
  return (
    <section className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3 text-sm">
      <h3 ref={title} tabIndex={-1} className="font-bold outline-none">Assistant coaching course</h3>
      {enrolled ? <p role="status" className="text-muted-foreground">{remaining
        ? `Course in progress. ${remaining} regular ${remaining === 1 ? 'round' : 'rounds'} left.`
        : 'Qualification earned. The bonus applies next season if you retain the assistant and stay at this club.'}</p>
      : reason ? <p className="text-muted-foreground">{reason}</p> : preview ? <>
        <p className="text-muted-foreground">Pay {money(fee)} from club cash today for four regular rounds of training, including byes. The current season’s tactics stay the same.</p>
        <p className="text-muted-foreground">The qualification takes effect next season if the assistant re-signs or joins you on an earned club offer. {coachEffect(role, NRL_QUALIFIED_COACHING_BONUS)} The usual bonus is +{NRL_COACHING_BONUS}.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" variant="outline" onClick={() => showPreview(false)}>Cancel course preview</Button>
          <Button type="button" size="lg" disabled={disabled} onClick={() => {
            if (onAction({ type: 'startCoachCourse', year, clubId, round })) showPreview(false);
          }}>Confirm coaching course</Button>
        </div>
      </> : <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => showPreview(true)}>Review coaching course</Button>}
    </section>
  );
}

function AssistantReassignment({ career, name, onAction, disabled }: {
  career: NrlCareerState; name: string; onAction: Dispatch; disabled: boolean;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const quote = nrlCoachReassignmentQuote(career);
  if (!quote) return null;
  const { year, clubId, round } = career.season;
  const changed = career.finance.coachReassignmentRound;
  const focus = quote.role === 'attack' ? 'Attack' : 'Defence';
  return (
    <section className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3 text-sm">
      <h3 ref={title} tabIndex={-1} className="font-bold outline-none">Assistant reassignment</h3>
      {changed !== undefined ? <p role="status" className="text-muted-foreground" data-nrl-coach-reassigned>
        {name} moved to {focus} in Round {changed}. Fee paid {money(quote.fee)}.
      </p> : quote.reason ? <p className="text-muted-foreground">{quote.reason}</p> : <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Review assistant reassignment</summary>
        <div className="space-y-2 pb-2">
          <p>Move {name} to {focus} for the rest of this season. {coachEffect(quote.role)}</p>
          <p className="text-muted-foreground">Pay {money(quote.fee)} from club cash. Their existing wages remain due.{!career.finance.coachHire?.retained && year < NRL_LAST_YEAR && ' If you retain them next season, they resume their original role.'}</p>
          {career.finance.coachHire?.qualified && <p className="text-muted-foreground">The qualification belongs to their original role. Their new focus gives the standard +{NRL_COACHING_BONUS} bonus.</p>}
          <Button type="button" size="lg" disabled={disabled} onClick={() => {
            if (onAction({ type: 'reassignCoach', year, clubId, round })) title.current?.focus();
          }}>Confirm assistant reassignment</Button>
        </div>
      </details>}
    </section>
  );
}

function CoachingStaff({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { year, clubId, round } = career.season;
  const clubName = useNrlClubName('full');
  const source = career.history.find(row => row.year === year - 1 && row.coachRetained && row.appointment?.clubId === clubId);
  const { candidates, current, fee, wagePerRound, remainingWages, reason, developmentReason } = nrlCoachQuote(career);
  const { coachRole, coachBonus } = nrlCoachTactics(career.finance);
  const progress = nrlDevelopmentAssistantProgress(career);
  const priorityOptions = nrlDevelopmentPriorityOptions(career, progress);
  return (
    <details className="group mt-5 rounded-xl border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Coaching staff <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pb-3 text-sm">
        {current ? (
          <>
            <p className="font-semibold" data-nrl-coach-current>{current.name} · {coachLabels[coachRole ?? current.role]}</p>
            <p className="mt-1 text-muted-foreground">{coachEffect(coachRole ?? current.role, coachBonus)}</p>
            <p className="mt-2 text-muted-foreground">Signed through this season. Remaining wages {money(remainingWages)}.</p>
            {career.finance.coachHire?.retained && <p className="mt-1 text-muted-foreground">
              {source ? `Joined with you from ${clubName(source.year, source.clubId)}.` : `Retained from ${year - 1}.`} No new signing fee.
            </p>}
            {current.role === 'development' && (
              <>
                <h3 className="mt-3 font-semibold">Development appearances</h3>
                <p className="mt-1 text-muted-foreground">Returning players with room to grow, ordered by appearances since the hire. Starts and reserves who take the field count.</p>
                {priorityOptions.length > 0 && <div className="mt-2">
                  <label htmlFor="nrl-development-priority" className="block font-semibold">Development priority</label>
                  <select id="nrl-development-priority" aria-describedby="nrl-development-priority-help" className={`${control} mt-1 sm:max-w-xs`}
                    value={career.developmentPriorityId ?? ''} disabled={disabled}
                    onChange={event => onAction({ type: 'setDevelopmentPriority', year, clubId, round, playerId: event.target.value || null })}>
                    <option value="">No priority player</option>
                    {priorityOptions.map(player => <option key={player.id} value={player.id}>
                      {player.name} · {Math.min(player.apps, NRL_DEVELOPMENT_ASSISTANT.appearances)}/{NRL_DEVELOPMENT_ASSISTANT.appearances}
                    </option>)}
                  </select>
                  <p id="nrl-development-priority-help" className="mt-1 text-xs text-muted-foreground">Reserve one of the assistant’s three rating awards. The player still needs eight appearances. Pick No priority player to free the place.</p>
                </div>}
                {progress.length ? (
                  <ul aria-label="Development appearances" className="mt-1 divide-y divide-border">
                    {progress.map(player => (
                      <li key={player.id} className="flex flex-wrap justify-between gap-x-3 py-1.5">
                        <span>{player.name}</span>
                        <span>{player.apps} {player.apps === 1 ? 'appearance' : 'appearances'}
                          {career.ratingReview?.assistant?.includes(player.id) ? ' · +1 OVR earned'
                            : career.developmentPriorityId === player.id ? ' · Priority' : ''}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-1 text-muted-foreground">No eligible players are signed to return yet.</p>}
              </>
            )}
            {current.role !== 'development' && <>
              <AssistantReassignment career={career} name={current.name} onAction={onAction} disabled={disabled} />
              <AssistantCourse career={career} role={current.role} onAction={onAction} disabled={disabled} />
            </>}
            <AssistantExtension career={career} onAction={onAction} disabled={disabled} />
          </>
        ) : (
          <>
            <p className="text-muted-foreground">Sign one fictional assistant through the end of this season.</p>
            <p className="mt-1 text-muted-foreground">{money(fee)} signing fee · {money(wagePerRound)} per settled round, including byes and finals.</p>
            {remainingWages > 0 && <p className="mt-1 font-semibold" data-nrl-coach-commitment>{money(fee + remainingWages)} total commitment</p>}
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {candidates.map(candidate => (
                <li key={candidate.role} className="min-w-0 rounded-lg border border-border p-2">
                  <p className="break-words font-semibold">{candidate.name}</p>
                  <p className="text-muted-foreground">{coachLabels[candidate.role]}</p>
                  <p className="mt-1 text-muted-foreground">{coachEffect(candidate.role)}</p>
                  <Button type="button" size="lg" variant="outline" className="mt-2 w-full px-3"
                    disabled={disabled || reason !== null || (candidate.role === 'development' && developmentReason !== null)}
                    onClick={() => onAction({ type: 'hireCoach', role: candidate.role, year, clubId, round })}>
                    Hire {coachLabels[candidate.role].toLowerCase()}
                  </Button>
                  {!reason && candidate.role === 'development' && developmentReason && <p className="mt-1 text-muted-foreground">{developmentReason}</p>}
                </li>
              ))}
            </ul>
            {reason && <p className="mt-2 text-muted-foreground">{reason}</p>}
          </>
        )}
      </div>
    </details>
  );
}

function TicketPricing({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { year, clubId, round } = career.season;
  const [draft, setDraft] = useState<{ year: number; clubId: string; tier: string }>();
  const tier = nrlTicketTierAtRound(career.finance, round);
  const review = career.finance.ticketReview;
  const reviewRound = nrlTicketReviewRound(year);
  const alternatives = nrlTicketReviewQuotes(career);
  const selected = draft?.year === year && draft.clubId === clubId ? alternatives.find(quote => quote.tier === draft.tier) : undefined;
  const forecast = alternatives.length ? selected ?? nrlFinanceForecast(career) : null;
  const reason = nrlTicketPricingRefusal(career);
  const gateTypes = [
    ['Regular home loss or draw', 'regularNonWin'], ['Regular home win', 'regularWin'], ['Home final', 'homeFinal'],
  ] as const;
  return (
    <section className="mt-4 rounded-xl border border-border bg-background p-3">
      <label htmlFor="nrl-ticket-pricing" className="block text-sm font-bold">Home ticket pricing</label>
      <p className="mt-1 text-sm text-muted-foreground" id="nrl-ticket-pricing-status">
        {review ? 'Your revised prices apply to your remaining home games.' : reason ?? 'Set before your first home game.'}
        {!career.legacySeason && round < reviewRound && ` A ticket review opens in Round ${reviewRound}.`}
      </p>
      <select id="nrl-ticket-pricing" aria-describedby="nrl-ticket-pricing-status" className={control + ' mt-2 sm:max-w-xs'}
        value={tier} disabled={disabled || reason !== null}
        onChange={event => onAction({ type: 'setTicketTier', tier: event.target.value as NrlTicketTier, year, round })}>
        {ticketTiers.map(choice => <option key={choice} value={choice}>{ticketLabels[choice]}</option>)}
      </select>
      <table className="mt-3 w-full text-left text-xs">
        <caption className="text-left text-muted-foreground">Changes to simulated gate receipts</caption>
        <thead>
          <tr>
            <th scope="col" className="py-1.5">Home match</th>
            {ticketTiers.map(choice => <th key={choice} scope="col" className="py-1.5 text-right">{ticketLabels[choice]}</th>)}
          </tr>
        </thead>
        <tbody>
          {gateTypes.map(([label, gate]) => <tr key={gate} className="border-t border-border">
            <th scope="row" className="py-1.5 pr-1 font-normal">{label}</th>
            {ticketTiers.map(choice => {
              const change = NRL_TICKET_GATE_CHANGES[choice][gate];
              return <td key={choice} className="whitespace-nowrap py-1.5 text-right">{(change > 0 ? '+' : '') + money(change)}</td>;
            })}
          </tr>)}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-muted-foreground">Away games, byes and the neutral Grand Final earn no home gate.</p>
      {forecast && (
        <fieldset className="mt-3 space-y-2 border-t border-border pt-2 text-sm">
          <label htmlFor="nrl-ticket-review" className="block font-bold">Midseason ticket review</label>
          <p id="nrl-ticket-review-help" className="text-muted-foreground">
            You can change your prices once before Round {round} is played. Earlier gates stay at their opening prices.
          </p>
          <select id="nrl-ticket-review" aria-describedby="nrl-ticket-review-help" className={control + ' sm:max-w-xs'}
            value={selected?.tier ?? ''} disabled={disabled}
            onChange={event => setDraft({ year, clubId, tier: event.target.value })}>
            <option value="">Keep {ticketLabels[tier].toLowerCase()} prices</option>
            {alternatives.map(quote => <option key={quote.tier} value={quote.tier}>{ticketLabels[quote.tier]}</option>)}
          </select>
          <p aria-live="polite" data-nrl-ticket-review-forecast>
            {forecast.homeMatches} remaining regular-season home games · {money(forecast.gateLow)} to {money(forecast.gateHigh)} in projected gate receipts.
          </p>
          <Button type="button" size="lg" disabled={disabled || !selected}
            onClick={() => selected && onAction({ type: 'reviewTicketTier', year, clubId, round, tier: selected.tier })}>
            Confirm ticket prices
          </Button>
        </fieldset>
      )}
      {review && <p role="status" className="mt-3 text-sm font-semibold" data-nrl-ticket-review-receipt>
        {ticketLabels[career.finance.ticketTier ?? 'standard']} to {ticketLabels[review.tier]} from Round {review.round}.
      </p>}
    </section>
  );
}

function SupporterAttendance({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { year, clubId } = career.season;
  const { adjustment, enabled, available, locked, form, nextHome, perResult, priceAdjustment } = nrlSupporterAttendance(career);
  if (!available && !enabled) return null;
  const signed = (amount: number) => (amount > 0 ? '+' : '') + money(amount);
  const labels = { W: 'Win', D: 'Draw', L: 'Loss' };
  return (
    <details className="group mt-4 rounded-xl border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>Supporter attendance</span><ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">An optional simulated gate adjustment. Each win in your last four club matches adds {money(perResult)}, each loss takes away {money(perResult)}, and a draw has no effect.</p>
        <p className="text-muted-foreground">{form.length ? `Recent form, oldest first: ${form.map(result => labels[result]).join(', ')}.` : 'No club matches played yet.'} Ticket price adjustment: {signed(priceAdjustment)}.</p>
        {nextHome && <p>Round {nextHome.round} home gate would change by {signed(adjustment)} at today’s form. Playing another match before then may change it.</p>}
        <p className="text-muted-foreground" role="status">{enabled ? 'Supporter attendance is on.' : 'Supporter attendance is off.'} {locked ? 'Locked for this season.' : 'Choose before Round 1 starts.'}</p>
        <Button type="button" size="lg" variant="outline" className="h-auto min-h-11 whitespace-normal px-3 py-2 text-left"
          disabled={disabled || locked} aria-pressed={enabled}
          onClick={() => onAction({ type: 'setSupporterAttendance', year, clubId, enabled: !enabled })}>
          {enabled ? 'Disable supporter attendance' : 'Enable supporter attendance'}
        </Button>
      </div>
    </details>
  );
}

const sponsorLabels: Record<NrlSponsorOffer, string> = { fixed: 'Fixed offer', finals: 'Finals offer', twoSeason: 'Two-season offer' };

function SeasonSponsor({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { season, finance } = career;
  const sponsor = finance.sponsor;
  const reason = nrlSponsorRefusal(career);
  const offers: NrlSponsorOffer[] = ['fixed', 'finals'];
  if (season.kickerId && season.year < NRL_LAST_YEAR) offers.push('twoSeason');
  const summary = useRef<HTMLElement>(null);
  return (
    <details className="group mt-4 rounded-lg border border-border bg-background px-3">
      <summary ref={summary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Season sponsor<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">Simulated sponsor offers in AUD. Choose before Round 1 starts.</p>
        {sponsor ? (
          <div role="status">
            <p className="font-semibold">{sponsorLabels[sponsor.offer]} · {season.year}</p>
            <p>{money(nrlSponsorIncome(finance))} received</p>
            {sponsor.offer === 'finals' && (
              <p className="text-muted-foreground">
                {sponsor.bonusPaid ? 'Top-eight bonus paid.'
                  : season.phase === 'regular' ? money(NRL_SPONSOR_OFFERS.finals.bonus) + ' more for finishing in the top eight.'
                    : 'Top-eight bonus missed.'}
              </p>
            )}
            {sponsor.offer === 'twoSeason' && <p className="text-muted-foreground">
              {sponsor.continued ? 'Year 2 of 2. The deal finishes this season.'
                : `Year 1 of 2. This club receives ${money(NRL_SPONSOR_OFFERS.twoSeason.secondYear)} next season.`}
            </p>}
          </div>
        ) : reason ? <p className="text-muted-foreground">{reason}</p> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map(offer => {
              const { upfront, bonus } = NRL_SPONSOR_OFFERS[offer];
              return (
                <div key={offer} className="flex flex-col items-start gap-2 rounded-md border border-border p-2">
                  {offer === 'twoSeason' ? <>
                    <p>{money(upfront)} now. {money(NRL_SPONSOR_OFFERS.twoSeason.secondYear)} next season.</p>
                    <p className="text-muted-foreground">Commits this club’s sponsor slot for both seasons.</p>
                  </> : <p>{money(upfront)} now{bonus > 0 && <> · {money(bonus)} for finishing in the top eight</>}</p>}
                  <Button type="button" variant="outline" size="lg" className="mt-auto px-3" disabled={disabled}
                    onClick={() => {
                      if (onAction({ type: 'signSponsor', offer, year: season.year, clubId: season.clubId })) summary.current?.focus();
                    }}>
                    Sign {sponsorLabels[offer].toLowerCase()}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}

function Concessions({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [preview, setPreview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { year, clubId, round } = career.season;
  const quote = nrlConcessionsQuote(career);
  const changePreview = (open: boolean) => {
    setPreview(open);
    heading.current?.focus();
  };
  return (
    <section className="mt-4 space-y-2 rounded-xl border border-border bg-background p-3 text-sm" aria-labelledby="nrl-concessions">
      <h3 id="nrl-concessions" ref={heading} tabIndex={-1} className="font-bold outline-none">Home-ground concessions</h3>
      <p className="text-muted-foreground">
        Earn {money(quote.perHomeMatch)} net at each paid home match from the next round. Neutral Grand Finals are excluded. The upgrade stays with this club.
      </p>
      {quote.installed ? (
        <p role="status" className="font-semibold">
          {quote.active ? `Upgrade operating · ${money(quote.income)} earned since purchase` : 'Paid. Opens next round.'}
        </p>
      ) : <p className="font-semibold">{money(quote.cost)} from club cash · {quote.matchesToPayBack} home matches to break even</p>}
      {(quote.installed || !quote.reason) && (
        <p className="text-muted-foreground">
          {quote.remainingHomeMatches} eligible home {quote.remainingHomeMatches === 1 ? 'match' : 'matches'} on the known schedule
          {' · '}{money(quote.projectedIncome)} projected.
          {quote.matchesToPayBack === 0 ? ' Break-even reached.'
            : quote.paybackRound ? ` Scheduled payback by round ${quote.paybackRound}.`
              : ` ${quote.matchesToPayBack} home matches needed for payback, beyond the known schedule.`}
        </p>
      )}
      {!quote.installed && (quote.reason ? <p className="text-muted-foreground">{quote.reason}</p> : preview ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" variant="outline" onClick={() => changePreview(false)}>Cancel</Button>
          <Button type="button" size="lg" disabled={disabled}
            onClick={() => { if (onAction({ type: 'upgradeConcessions', year, clubId, round })) changePreview(false); }}>
            Confirm {money(quote.cost)} upgrade
          </Button>
        </div>
      ) : (
        <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => changePreview(true)}>
          Review concessions upgrade
        </Button>
      ))}
    </section>
  );
}

function CashForecast({ career, hasAccounts }: { career: NrlCareerState; hasAccounts: boolean }) {
  const forecast = nrlFinanceForecast(career);
  return (
    <details className="group mt-4 rounded-xl border border-border bg-background px-3">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Season cash forecast<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pb-3 text-sm">
        {forecast ? (
          <>
            <p className="text-muted-foreground">
              Uses simulated amounts at your current ticket tier. Later finals, new hires and facility purchases can change the final balance.
            </p>
            {career.season.phase === 'regular' && career.finance.sponsor?.offer === 'finals' && (
              <p className="mt-1 text-muted-foreground">This estimate excludes the possible {money(NRL_SPONSOR_OFFERS.finals.bonus)} sponsor bonus.</p>
            )}
            {career.season.phase === 'regular' && career.finance.boardRecruitment && (
              <p className="mt-1 text-muted-foreground">The estimate includes the recruitment bonus once it is paid.</p>
            )}
            {career.finance.fromRound > 1 && (
              <p className="mt-1 text-muted-foreground">Accounts began in round {career.finance.fromRound}. The estimate uses the cash recorded since then.</p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Accounting rounds left {forecast.roundsLeft} · Scheduled home gates {forecast.homeMatches} · Scheduled trips {forecast.trips}
            </p>
            <MoneyRows entries={[
              ['Cash now', forecast.cashNow], ['Central funding left', forecast.funding], ['Player wages left', forecast.playerWages],
              ['Assistant wages left', forecast.assistantWages], ['Operations and travel left', forecast.operatingCosts],
              ['Estimated gate income', moneyRange(forecast.gateLow, forecast.gateHigh)],
              ...(forecast.projectedConcessions ? [['Estimated concessions income', forecast.projectedConcessions] as const] : []),
              ['Estimated closing cash', moneyRange(forecast.closingLow, forecast.closingHigh)],
            ]} />
          </>
        ) : (
          <p className="text-muted-foreground">{hasAccounts ? 'This season’s accounts are final.' : 'Forecast starts next season for this imported save.'}</p>
        )}
      </div>
    </details>
  );
}

function Finances({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const [nextYear, setNextYear] = useState(false);
  const year = career.season.year;
  const capYear = nextYear && year < NRL_LAST_YEAR ? year + 1 : year;
  const cap = nrlCareerCap(career, capYear);
  const cash = nrlCareerFinance(career);
  const medicalSpend = nrlMedicalSpend(cash);
  const academySpend = nrlAcademyFacilitySpend(cash);
  const academyScoutSpend = nrlAcademyParallelSpend(cash);
  const concessionsSpend = nrlConcessionsSpend(cash);
  const pathwaysIncome = nrlBoardPathwaysIncome(cash);
  const coachSpend = nrlCoachSpend(cash);
  const courseSpend = nrlCoachCourseSpend(cash);
  const hasAccounts = cash.fromRound <= nrlSeasonPlan(year).draw.length + 4;
  return (
    <>
      <h2 className="font-display text-xl font-bold">Club finances</h2>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <h3 className="font-bold">Salary cap</h3>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Cap year">
            <Button type="button" size="lg" variant={nextYear ? 'outline' : 'default'} className="px-3" aria-pressed={!nextYear} onClick={() => setNextYear(false)}>{year}</Button>
            {year < NRL_LAST_YEAR && <Button type="button" size="lg" variant={nextYear ? 'default' : 'outline'} className="px-3" aria-pressed={nextYear} onClick={() => setNextYear(true)}>{year + 1}</Button>}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{cap.slots} signed · {cap.openSlots} open slots</p>
          {nrlSeasonPlan(capYear).projected && <p className="mt-1 text-xs text-muted-foreground">Projected season rules</p>}
          <MoneyRows entries={[['Cap limit', cap.cap], ['Contracted wages', cap.committed], ['Reserved for open slots', cap.holds],
            ...(cap.developedAllowance ? [['Developed player allowance', cap.developedAllowance] as const] : []),
            ['Available to spend', cap.available]]} />
        </div>
        <div>
          <h3 className="font-bold">{year} club accounts</h3>
          {hasAccounts ? (
            <>
              {cash.fromRound > 1 && <p className="mt-2 text-sm text-muted-foreground">
                {career.season.caretaker ? <>Your accounts for this club start in Round {cash.fromRound}.</>
                  : <>This save began tracking finances in round {cash.fromRound}.</>}
              </p>}
              <MoneyRows entries={[
                ['Opening cash', cash.openingCash], ['Central funding', cash.centralFunding],
                ['Gate receipts', cash.gateReceipts],
                ...(cash.concessionReceipts ? [['Concessions income', cash.concessionReceipts] as const] : []),
                ...(cash.sponsor ? [['Sponsor income', nrlSponsorIncome(cash)] as const] : []),
                ...(pathwaysIncome ? [['Board pathways bonus', pathwaysIncome] as const] : []),
                ...(cash.boardRecruitment?.paid ? [['Board recruitment bonus', nrlBoardRecruitmentIncome(cash)] as const] : []),
                ['Wages paid', cash.wagesPaid],
                ['Operating costs', cash.operatingCosts],
                ...(medicalSpend ? [['Medical upgrades', medicalSpend] as [string, number]] : []),
                ...(cash.physio ? [['Physio session', nrlPhysioSpend(cash)] as const] : []),
                ...(cash.awayRecoveryRound ? [['Away recovery session', nrlAwayRecoverySpend(cash)] as const] : []),
                ...(cash.reserveCoachRound ? [['Reserve coaching', nrlReserveCoachSpend(cash)] as const] : []),
                ...(academySpend ? [['Academy facilities', academySpend] as const] : []),
                ...(academyScoutSpend ? [['Second academy scout', academyScoutSpend] as const] : []),
                ...(cash.academyCrossTraining ? [['Academy cross-training', nrlAcademyCrossTrainingSpend(cash)] as const] : []),
                ...(concessionsSpend ? [['Concessions upgrade', concessionsSpend] as const] : []),
                ...(cash.mutualRelease ? [['Contract settlement', nrlMutualReleaseSpend(cash)] as const] : []),
                ...(cash.rivalTakeover ? [['Rival contract acquisition', nrlRivalTakeoverSpend(cash)] as const] : []),
                ...(cash.renewalHold ? [['Renewal hold fee', nrlRenewalHoldSpend(cash)] as const] : []),
                ...(cash.coachHire ? [['Coach signing fee', coachSpend.signingFee], ['Coach wages paid', coachSpend.wages]] as [string, number][] : []),
                ...(courseSpend ? [['Assistant coaching course', courseSpend] as const] : []),
                ...(cash.coachReassignmentRound !== undefined ? [['Assistant reassignment', nrlCoachReassignmentSpend(cash)] as const] : []),
                ['Profit or loss', cash.profit], ['Cash balance', cash.cash],
              ]} />
            </>
          ) : <p className="mt-2 text-sm text-muted-foreground">This completed save predates club accounts. Tracking starts next season.</p>}
        </div>
      </div>
      <CashForecast career={career} hasAccounts={hasAccounts} />
      <SeasonSponsor career={career} onAction={onAction} disabled={disabled} />
      <TicketPricing career={career} onAction={onAction} disabled={disabled} />
      <SupporterAttendance career={career} onAction={onAction} disabled={disabled} />
      <Concessions key={`${year}/${career.season.clubId}/${career.season.round}`} career={career} onAction={onAction} disabled={disabled} />
      <MedicalFacilities career={career} onAction={onAction} disabled={disabled} />
      <CoachingStaff career={career} onAction={onAction} disabled={disabled} />
    </>
  );
}

function DevelopmentFocus({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const focus = career.developmentFocus ?? 'balanced';
  const adjusted = nrlDevelopmentAffected(career);
  const youthProgress = nrlYouthFocusProgress(career);
  const locked = adjusted > 0 || career.season.phase !== 'regular';
  const effect = focus === 'balanced' ? 'Players develop at their usual age-based rate.'
    : focus === 'youth' ? youthProgress
      ? `At your 21st club match, players aged 24 or younger next year can gain 1 extra OVR up to their potential after ${NRL_YOUTH_FOCUS.appearances} regular-season appearances, including the review match.`
      : 'At your 21st club match, players aged 24 or younger next year can gain 1 extra OVR up to their potential.'
      : 'Players aged 30 or older next year can avoid one scheduled 1 OVR drop during the season.';
  return (
    <div className="mt-4 rounded-xl border border-border bg-background p-3">
      <label htmlFor="nrl-development-focus" className="block text-sm font-bold">Development focus</label>
      <select id="nrl-development-focus" className={`${control} mt-2 sm:max-w-xs`} value={focus} disabled={disabled || locked}
        onChange={event => onAction({ type: 'setDevelopmentFocus', focus: event.target.value as NrlDevelopmentFocus })}>
        <option value="balanced">{developmentLabels.balanced}</option>
        <option value="youth">{developmentLabels.youth}</option>
        <option value="veterans">{developmentLabels.veterans}</option>
      </select>
      <p className="mt-2 text-sm text-muted-foreground">Applies during the regular season to current players signed to return. The choice locks once it affects a player.</p>
      <p className="mt-1 text-sm text-muted-foreground">{effect}</p>
      {focus !== 'balanced' && (
        <p className="mt-1 text-sm font-medium" role="status" data-nrl-development-preview>
          {developmentSummary(focus, adjusted)}
        </p>
      )}
      {youthProgress && (youthProgress.remaining ? (
        <section className="mt-3 border-t border-border pt-3 text-sm" aria-label="Youth development progress">
          <p className="font-semibold">{youthProgress.remaining} club {youthProgress.remaining === 1 ? 'match' : 'matches'} to the review</p>
          {youthProgress.played > 0 && <p className="mt-1 text-muted-foreground">{youthProgress.tracked} of {youthProgress.played} club matches have appearance records.</p>}
          {youthProgress.rows.length ? (
            <ul className="mt-1 divide-y divide-border">
              {youthProgress.rows.map(({ id, name, apps }) => (
                <li key={id} className="flex flex-wrap justify-between gap-x-3 py-1">
                  <span>{name}</span><span className="tabular-nums">{apps >= NRL_YOUTH_FOCUS.appearances
                    ? `${apps} appearances · Target met` : `${apps} / ${NRL_YOUTH_FOCUS.appearances} appearances`}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1 text-muted-foreground">No returning youth are eligible for a rating gain yet.</p>}
        </section>
      ) : <p className="mt-1 text-sm text-muted-foreground">The Youth development review is complete for this season.</p>)}
    </div>
  );
}

function CareerRecord({ history }: { history: NrlCareerState['history'] }) {
  const labelForClub = useNrlClubName();
  const record = nrlCareerRecord(history);
  if (!record) return null;
  const { bestFinish } = record;
  const stats = [
    ['Completed seasons', record.seasons],
    ['Regular-season record', `${record.wins}W ${record.draws}D ${record.losses}L`],
    ['Regular-season win rate', `${record.winRate}%`],
    ['Finals trips', record.finalsTrips],
    ['Minor premierships', record.minorPremierships],
    ['Premierships', record.premierships],
  ];
  return (
    <details className="group mt-4 rounded-xl border border-border bg-background px-3" data-nrl-career-record>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Career record<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pb-3 text-sm">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Best ladder finish</dt>
            <dd className="font-semibold">#{bestFinish.rank} · {labelForClub(bestFinish.year, bestFinish.clubId)} {bestFinish.year}</dd>
          </div>
        </dl>
        {record.clubs.length > 1 && (
          <ul className="mt-3 divide-y divide-border border-t border-border" aria-label="Record by club">
            {record.clubs.map(club => (
              <li key={club.clubId} className="pt-2 pb-1">
                <p className="font-semibold">{labelForClub(club.firstYear, club.clubId)}</p>
                <p className="text-xs text-muted-foreground">
                  {club.seasons} {club.seasons === 1 ? 'season' : 'seasons'} · {club.wins}W {club.draws}D {club.losses}L · {club.premierships} {club.premierships === 1 ? 'premiership' : 'premierships'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

const scoringColumns = [
  ['tries', 'T', 'Tries'],
  ['conversions', 'C', 'Conversions'],
  ['penalties', 'PG', 'Penalty goals'],
  ['fieldGoals', 'FG', 'One-point field goals'],
  ['longFieldGoals', '2FG', 'Two-point field goals'],
  ['points', 'Pts', 'Points'],
] as const;

function ScoringHistory({ year, leaders }: { year: number; leaders: NrlScoringLeader[] }) {
  if (!leaders.length) return <p className="text-sm text-muted-foreground">Player scoring is unavailable for this saved season.</p>;
  return (
    <details className="group mt-2 rounded-lg border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {year} player scoring<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="border-t border-border p-3">
        <p className="mb-2 text-xs text-muted-foreground">Totals from recorded matches for this club.</p>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{year} recorded club scoring</caption>
          <thead>
            <tr>
              <th scope="col" className="py-1">Player</th>
              {scoringColumns.map(([field, short, label]) => (
                <th key={field} scope="col" aria-label={label} className="px-1 text-right">{short}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leaders.map(player => (
              <tr key={player.playerId} className="border-t border-border tabular-nums">
                <th scope="row" className="break-words py-1.5 pr-1 font-medium">{player.name}</th>
                {scoringColumns.map(([field]) => <td key={field} className="px-1 text-right">{player[field]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">T tries · C conversions · PG penalty goals · FG one-point field goals · 2FG two-point field goals.</p>
      </div>
    </details>
  );
}

function PlayerHistory({ career }: { career: NrlCareerState }) {
  const labelForClub = useNrlClubName();
  const [open, setOpen] = useState(false);
  const [playerId, setPlayerId] = useState('');
  const years = useMemo(() => {
    if (!open) return [];
    const { season, history } = career;
    return [
      ...history.filter(row => row.year !== season.year),
      {
        year: season.year, clubId: season.clubId, playerSeasons: archiveNrlPlayerSeasons(season),
        scoring: season.kickerId ? archiveNrlScoring(season) : undefined,
      },
    ];
  }, [career, open]);
  const choices = useMemo(() => {
    const players = new Map<string, { name: string; year: number; clubId: string }>();
    for (const { scoring, playerSeasons, year, clubId } of years) {
      for (const [id, name] of scoring ?? []) players.set(id, { name, year, clubId });
      for (const [id, name] of playerSeasons ?? []) players.set(id, { name, year, clubId });
    }
    const names = new Map<string, number>();
    for (const { name } of players.values()) names.set(name, (names.get(name) ?? 0) + 1);
    const labels = new Map<string, number>();
    const rows = [...players].map(([id, { name, year, clubId }]) => {
      const qualifier = names.get(name) === 1 ? '' : labelForClub(year, clubId) + ', ' + year;
      const label = qualifier ? name + ' (' + qualifier + ')' : name;
      labels.set(label, (labels.get(label) ?? 0) + 1);
      return { id, name, qualifier, label };
    });
    return rows.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).map(({ id, name, qualifier, label }) => ({
      id, label: qualifier && (labels.get(label) ?? 0) > 1 ? name + ' (' + qualifier + ', ' + id + ')' : label,
    }));
  }, [years, labelForClub]);
  const selected = choices.some(choice => choice.id === playerId) ? playerId : choices[0]?.id;
  let previous: { year: number; rating: number } | undefined;
  const rows = years.flatMap(year => {
    const row = year.playerSeasons?.find(entry => entry[0] === selected);
    const total = year.scoring?.find(entry => entry[0] === selected);
    if (!row && !total) return [];
    const stats = row ? nrlArchivedPlayerSeason(row, total) : undefined;
    const change = stats && previous?.year === year.year - 1 ? stats.rating - previous.rating : undefined;
    if (stats) previous = { year: year.year, rating: stats.rating };
    return [{ year: year.year, clubId: year.clubId, stats, total, change }];
  }).reverse();
  return (
    <details className="group mt-3 rounded-lg border border-border" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Player history<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {open && <div className="space-y-3 border-t border-border p-3">
        <p className="text-xs text-muted-foreground">Records cover matches at clubs you managed. A season appears here when a player has a saved appearance or scoring record.</p>
        {years.some(year => !year.playerSeasons && year.year < career.season.year) && (
          <p className="text-xs text-muted-foreground">Some older seasons have only scoring totals or no player records.</p>
        )}
        {!career.season.kickerId && <p className="text-xs text-muted-foreground">Player match records are unavailable for this saved season. Tracking starts next season.</p>}
        {choices.length > 0 ? (
          <div>
            <label htmlFor="nrl-history-player" className="block text-sm font-semibold">Player</label>
            <select id="nrl-history-player" className={control + ' mt-1 sm:max-w-xs'} value={selected} onChange={event => setPlayerId(event.target.value)}>
              {choices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
        ) : <p className="text-sm text-muted-foreground">No player records have been saved yet.</p>}
        {rows.map(({ year, clubId, stats, total, change }) => {
          const label = year + ' ' + labelForClub(year, clubId);
          return (
            <div key={year} className="space-y-1 border-t border-border pt-2">
              <h4 className="text-sm font-bold">{label}</h4>
              {stats ? <>
                <p className="text-xs text-muted-foreground">
                  {year === career.season.year && career.season.phase !== 'complete' ? 'Current rating' : 'Rating'} {stats.rating} OVR
                  {change !== undefined && ' (' + (change > 0 ? '+' : '') + change + ' from prior recorded season)'}
                </p>
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">{label} player history</caption>
                  <thead><tr>
                    <th scope="col">Match scope</th>
                    <th scope="col" aria-label="Appearances" className="px-1 text-right">Apps</th>
                    <th scope="col" className="px-1 text-right">Starts</th>
                    <th scope="col" aria-label="Bench appearances" className="px-1 text-right">Bench</th>
                    <th scope="col" className="px-1 text-right">Tries</th>
                    <th scope="col" aria-label="Points" className="text-right">Pts</th>
                  </tr></thead>
                  <tbody>{([['Regular season', stats.regular], ['Finals', stats.finals]] as const).map(([scope, line]) => (
                    <tr key={scope} className="border-t border-border tabular-nums">
                      <th scope="row" className="py-1 pr-1 font-medium">{scope}</th>
                      <td className="px-1 text-right">{line.apps}</td>
                      <td className="px-1 text-right">{line.starts}</td>
                      <td className="px-1 text-right">{line.bench}</td>
                      <td className="px-1 text-right">{line.tries}</td>
                      <td className="text-right">{line.points}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </> : total && (
                <p className="text-xs text-muted-foreground">
                  {total[2]} tries · {nrlScorePoints({ tries: total[2], conversions: total[3], penalties: total[4], fieldGoals: total[5], longFieldGoals: total[6] })} points.
                  Appearances, match split and rating are unavailable.
                </p>
              )}
            </div>
          );
        })}
      </div>}
    </details>
  );
}

function FinalsHistory({ record, season }: { record: NrlCareerState['history'][number]; season: NrlCareerState['season'] }) {
  const labelForClub = useNrlClubName();
  const { year, finals } = record;
  const matches = year === season.year ? season.results.filter(match => match.finalsRound !== undefined)
    : nrlArchivedFinals(finals, year)?.matches;
  if (!matches?.length) return <p className="text-sm text-muted-foreground">Finals scores aren’t saved for this season.</p>;
  return (
    <details className="group mt-2 rounded-lg border border-border">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
        {year} finals results<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="grid gap-3 border-t border-border p-3 text-sm sm:grid-cols-2">
        {NRL_FINALS_ROUND_TITLES.map((title, index) => (
          <div key={title}>
            <h4 className="font-semibold">{title}</h4>
            <ul aria-label={title} className="mt-1 space-y-1 text-muted-foreground">
              {matches.filter(match => match.finalsRound === index + 1).map(match => (
                <li key={match.tieId} className="break-words">
                  {`${labelForClub(year, match.homeId)} ${match.homeScore} - ${match.awayScore} ${labelForClub(year, match.awayId)}`}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

function BoardPathways({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const { season } = career;
  const { year, clubId, round, phase } = season;
  const { accepted, progress, reason, brief, terms, options, bonus } = nrlBoardPathwaysQuote(career);
  if (!accepted && (phase !== 'regular' || career.season.round !== 1 || career.legacySeason)) return null;
  const { maxAge } = NRL_BOARD_PATHWAYS;
  const { players, appearances } = terms;
  const qualified = progress.filter(player => player.apps >= appearances).length;
  const paid = nrlBoardPathwaysIncome(career.finance);
  const remaining = accepted && phase === 'regular'
    ? nrlSeasonPlan(year).draw.slice(round - 1).filter(fixtures => fixtures.some(pair => pair.includes(clubId))).length
    : null;
  const runIn = remaining !== null && remaining <= appearances;
  const candidates = runIn ? progress.filter(player => player.apps < appearances && player.apps + remaining >= appearances) : [];
  const unavailable = candidates.length ? nrlUnavailable(season) : null;
  const targetStatus = qualified >= players ? 'Target secured'
    : qualified + candidates.length < players ? 'Target out of reach' : 'Target still open';
  return (
    <section className="mt-4 rounded-xl border border-border bg-background p-3" aria-labelledby="nrl-board-pathways">
      <h3 id="nrl-board-pathways" className="text-sm font-bold">Board pathways</h3>
      <p className="mt-1 text-sm text-muted-foreground">Starts and reserves who take the field count. The board pays the bonus after the regular season.</p>
      {accepted ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            {brief === 'rotation' ? 'Regular rotation' : 'Broader pathway'} · {players} players aged {maxAge} or under · {appearances} appearances each · {money(bonus)}
          </p>
          <p className="mt-2 text-sm font-semibold" role="status">
            {phase === 'regular' ? `${Math.min(qualified, players)} of ${players} players reached the target.`
              : paid ? `Target met. ${money(paid)} paid into club cash.` : 'Target missed. No bonus was paid.'}
          </p>
          {runIn && (
            <section className="mt-2 rounded-lg border border-border p-2 text-sm" aria-labelledby="nrl-pathways-run-in" data-nrl-pathways-run-in>
              <h4 id="nrl-pathways-run-in" className="font-semibold">Pathways run-in</h4>
              <p className="text-muted-foreground">{remaining} regular-season club {remaining === 1 ? 'match' : 'matches'} left.</p>
              <p className="mt-1 font-semibold">{targetStatus}</p>
              {qualified < players && candidates.length > 0 && (
                <>
                  <ul aria-label={`Players who can reach ${appearances === 4 ? 'four' : 'six'} appearances`} className="mt-1 divide-y divide-border">
                    {candidates.map(player => (
                      <li key={player.id} className="break-words py-1">
                        <p className="font-medium">{player.name}{unavailable?.has(player.id) && (
                          <span className="font-normal text-muted-foreground"> · Currently unavailable</span>
                        )}</p>
                        <p className="text-xs text-muted-foreground">{player.apps} of {appearances} appearances · Needs {appearances - player.apps} more</p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-muted-foreground">This counts every remaining club match as an opportunity. Injuries, suspensions and reserve-grade spells can reduce those chances.</p>
                </>
              )}
            </section>
          )}
          {phase === 'regular' && (
            <details className="mt-2 rounded-lg border border-border px-2">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Eligible players
              </summary>
              <ul aria-label="Board pathways appearances" className="divide-y divide-border pb-2 text-sm">
                {progress.map(player => (
                  <li key={player.id} className="flex flex-wrap justify-between gap-x-3 py-1.5">
                    <span>{player.name} · age {player.age}</span>
                    <span>{player.apps} {player.apps === 1 ? 'appearance' : 'appearances'}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      ) : (
        <>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {options.map(option => <div key={option.brief} className="space-y-1 rounded-lg border border-border p-2 text-sm">
              <p className="font-semibold">{option.brief === 'rotation' ? 'Regular rotation' : 'Broader pathway'}</p>
              <p className="text-muted-foreground">{option.players} players aged {maxAge} or under · {option.appearances} appearances each · {money(option.bonus)}</p>
              <Button type="button" size="lg" className="w-full whitespace-normal px-2" disabled={disabled}
                onClick={() => onAction({ type: 'acceptBoardPathways', year, clubId, brief: option.brief })}>
                {option.brief === 'rotation' ? 'Accept rotation objective' : 'Accept pathways objective'}
              </Button>
            </div>)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{options.length ? 'Optional. Choose one before playing Round 1.' : reason}</p>
        </>
      )}
    </section>
  );
}

function SummerApplications({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const clubName = useNrlClubName('full');
  const { year, clubId, round } = career.season;
  const summary = useRef<HTMLElement>(null);
  const application = nrlSummerApplication(career);
  const pending = application?.response === 'pending' ? application : null;
  const openings = nrlSummerApplicationOpenings(career);
  if (!pending && !openings.length) return null;
  const clubs = nrlSeasonPlan(year + 1).clubs;
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3">
      <summary ref={summary} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Summer job applications<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        {pending && <p role="status" className="text-muted-foreground">
          Application sent to {clubName(year + 1, pending.clubId)} in Round {pending.round}. You’ll get an answer after the Grand Final.
          {pending.replaced && ` This replaced your application to ${clubName(year + 1, pending.replaced.clubId)}.`}
        </p>}
        {openings.length > 0 && <>
          <p className="text-muted-foreground">{pending
            ? `${clubName(year + 1, pending.clubId)} has dropped off the projected openings. You can switch once by Round ${nrlSummerLastRound(year)}.`
            : `Apply for a simulated opening for ${year + 1} by Round ${nrlSummerLastRound(year)}. An opening can disappear before the season ends. Keep coaching your club while you wait for an answer after the Grand Final.`}</p>
          <ul className="divide-y divide-border">
            {openings.map(opening => {
              const destinationId = opening.clubId;
              const club = clubs.find(candidate => candidate.id === destinationId)!;
              return <li key={destinationId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-semibold">{clubName(year + 1, club.id)}</p>
                  <p className="text-muted-foreground">{opening.reason === 'expansion' ? `Joins the league in ${year + 1}` : `Projected opening · Current ladder place ${opening.rank}`}</p>
                </div>
                <Button type="button" size="lg" variant="outline" className="px-3" disabled={disabled}
                  aria-label={pending ? `Switch application to ${clubName(year + 1, club.id)}` : `Apply to ${clubName(year + 1, club.id)} for ${year + 1}`}
                  onClick={() => {
                    if (onAction({ type: 'applyForSummerJob', year, clubId, round, destinationId })) summary.current?.focus();
                  }}>{pending ? 'Switch application' : 'Apply'}</Button>
              </li>;
            })}
          </ul>
        </>}
      </div>
    </details>
  );
}

function LeagueRecruitment({ career, onAction, disabled, nextClubId, preferFreeAgents, primaryRole }: {
  career: NrlCareerState; onAction: Dispatch; disabled: boolean; nextClubId?: string; preferFreeAgents: boolean; primaryRole?: NrlPrimaryRoleChange;
}) {
  const labelForClub = useNrlClubName();
  const [open, setOpen] = useState(false);
  const { year, clubId, phase, kickerId } = career.season;
  const deals = useMemo(() => open ? nrlLeagueRecruitmentPreview(career, nextClubId, preferFreeAgents, primaryRole) : null,
    [career, nextClubId, open, preferFreeAgents, primaryRole]);
  if (phase !== 'complete' || career.legacySeason || career.retired || !kickerId || year + 2 > NRL_LAST_YEAR) return null;
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        League recruitment<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-3 text-sm">
        <p className="text-muted-foreground">Let each rival give one planned free-agent signing a second season when their cap and squad have room. These simulated deals do not change next season’s squads or wages. Your current club and any club you join are excluded.</p>
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" disabled={disabled || (!deals?.length && !career.leagueRecruitment)}
            checked={Boolean(career.leagueRecruitment)}
            onChange={event => onAction({ type: 'setLeagueRecruitment', year, clubId, enabled: event.target.checked })} />
          Allow two-year deals at rival clubs
        </label>
        {deals && (deals.length ? <>
          <p className="text-muted-foreground">{nextClubId
            ? `Projected deals if you join ${labelForClub(year + 1, nextClubId)}.`
            : preferFreeAgents ? 'Projected deals if you stay and fill places with free agents.'
              : 'Projected deals if you stay. Taking another job excludes that club.'}</p>
          <ul aria-label="Projected rival deals" className="divide-y divide-border">
            {deals.map(deal => <li key={deal.clubId} className="break-words py-1.5">
              <span className="font-semibold">{labelForClub(year + 1, deal.clubId)} · {deal.playerName}</span>
              <span className="block text-muted-foreground">{year + 1}–{year + 2} · {money(deal.annualSalary)} per season</span>
            </li>)}
          </ul>
        </> : <p className="text-muted-foreground">No rival has room for a second year.</p>)}
      </div>
    </details>
  );
}

function OffseasonFreeAgents({ career, checked, onChange, disabled, primaryRole, open, onToggle, targets, playerId, years, onTarget, onYears }: {
  career: NrlCareerState; checked: boolean; onChange: (checked: boolean) => void; disabled: boolean; primaryRole?: NrlPrimaryRoleChange;
  open: boolean; onToggle: (open: boolean) => void; targets: ReturnType<typeof nrlOffseasonFreeAgentTargets>;
  playerId: string; years: 1 | 2; onTarget: (playerId: string) => void; onYears: (years: 1 | 2) => void;
}) {
  const target = targets.find(row => row.player.id === playerId);
  const preview = useMemo(() => open ? nrlOffseasonFreeAgentPreview(career, primaryRole, checked && target ? playerId : undefined, years) : null,
    [career, open, primaryRole, checked, playerId, target, years]);
  const year = career.season.year + 1;
  return (
    <details className="group mt-3 rounded-xl border border-border bg-background px-3" data-nrl-offseason-free-agents
      onToggle={event => onToggle(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Fill open squad places<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      {open && <div className="space-y-2 border-t border-border pb-3 pt-2 text-sm">
        <p className="text-muted-foreground">Your open Top 30 places usually go to academy players. If you stay at this club, automatic free-agent signings use one-season deals before turning to the academy. Clubs draw from the same free-agent pool.</p>
        {(checked || Boolean(preview?.signings.length)) && (
          <label className="flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={checked} disabled={disabled}
              onChange={event => onChange(event.target.checked)} />
            Prefer free agents when starting {year}
          </label>
        )}
        <p className="text-muted-foreground">Pick one affordable free agent from the full unsigned pool after rival clubs and any automatic signings are settled. The signing takes one planned academy place when you start {year}.</p>
        {(targets.length > 0 || playerId) ? (
          <label className="block space-y-1 font-semibold">
            <span>Free agent to sign</span>
            <select className={control} disabled={disabled} value={playerId} onChange={event => onTarget(event.target.value)}>
              <option value="">Keep the planned academy place</option>
              {playerId && !target && <option value={playerId}>Previous target is unavailable</option>}
              {NRL_ROLES.map(role => {
                const options = targets.filter(row => row.player.role === role);
                return options.length > 0 && <optgroup key={role} label={role}>
                  {options.map(({ player, contract }) => <option key={player.id} value={player.id}>{player.name} · {player.rating} OVR · {money(contract.salary)}</option>)}
                </optgroup>;
              })}
            </select>
          </label>
        ) : (preview || !career.retentionPriorityId) && <p className="text-muted-foreground">No unsigned player fits the remaining academy places and cap room.</p>}
        {target && (
          <>
            <label className="block space-y-1 font-semibold">
              <span>Offseason contract term</span>
              <select className={control} disabled={disabled} value={years} onChange={event => onYears(event.target.value === '2' ? 2 : 1)}>
                <option value={1}>One season</option>
                <option value={2}>Two seasons</option>
              </select>
            </label>
            {years === 1 ? <p role="status">{target.player.name} will sign for {money(target.contract.salary)} for {year}.</p>
              : target.twoYear.ok === false ? <p role="status">Two-season deal unavailable. {target.twoYear.reason}</p>
              : <>
                <p role="status">{target.player.name} will sign for {money(target.twoYear.contract.salary)} per season through {target.twoYear.contract.endYear}.</p>
                <ul aria-label="Two-season cap preview" className="text-muted-foreground">
                  {target.twoYearCap?.map(cap => (
                    <li key={cap.year}>{cap.year} · {money(cap.available)} cap room · {cap.openSlots} open squad places</li>
                  ))}
                </ul>
              </>}
          </>
        )}
        {playerId && !target && <p role="status">Choose another free agent or clear the target before you start.</p>}
        {preview && preview.signings.length > 0 ? (
          <>
            {!checked && <p className="text-muted-foreground">If you turn on automatic signings:</p>}
            <ul aria-label="Projected free-agent signings" className="divide-y divide-border">
              {preview.signings.map(signing => (
                <li key={signing.playerId} className="break-words py-1" data-nrl-fill-player={signing.playerId}>
                  <strong>{signing.playerName}</strong><span className="text-muted-foreground"> · {signing.role} · {money(signing.annualSalary)}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{preview.academy} from the academy · {money(preview.available)} cap room after filling the squad.</p>
          </>
        ) : (!target || checked) && <p className="text-muted-foreground">{preview && preview.academy > 0 ? 'The rest of the places in this preview go to academy players.'
          : !preview && career.retentionPriorityId ? 'Resolve the pending retention choice to see the remaining squad places.' : 'All Top 30 places will be filled next season.'}</p>}
      </div>}
    </details>
  );
}

const recordLine = ({ wins, draws, losses }: ReturnType<typeof nrlCoachingRecord>) => `${wins} wins · ${draws} draws · ${losses} losses`;

export function NrlCaretakerOffice({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const clubName = useNrlClubName('full');
  const [review, setReview] = useState<Extract<NrlCareerAction, { type: 'acceptCaretakerJob' }> | null>(null);
  const { season, caretakerDeparture: former } = career;
  const { year, clubId, round, caretaker } = season;
  if (caretaker && former) return (
    <section aria-label="Caretaker appointment" className="space-y-1 rounded-xl border border-border bg-card p-3 text-sm">
      <h2 className="font-display text-lg font-bold">Caretaker appointment</h2>
      <p>{clubName(year, clubId)} · Round {caretaker.round} onward · {recordLine(nrlCoachingRecord(season))}</p>
      <p className="text-muted-foreground">
        {clubName(year, former.clubId)} · Rounds 1–{caretaker.round - 1} · {recordLine(former)} · Closing cash {money(former.finance.cash)}
      </p>
    </section>
  );
  const openings = nrlCaretakerOpenings(career);
  if (!openings.length) return null;
  const selected = review?.year === year && review.clubId === clubId && review.round === round
    ? openings.find(job => job.clubId === review.destinationId) : undefined;
  const ladder = nrlLadder(season);
  return (
    <section aria-label="Caretaker vacancies" className="space-y-2 rounded-xl border border-border bg-card p-3">
      <h2 className="font-display text-lg font-bold">Caretaker vacancies</h2>
      {selected && review ? <div className="space-y-2 text-sm">
        <p className="font-semibold">Leave {clubName(year, clubId)} for {clubName(year, selected.clubId)}?</p>
        <p>The appointment starts in Round {round}. Every played match and signed contract stays in this league.</p>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" variant="outline" onClick={() => setReview(null)}>Back to vacancies</Button>
          <Button className="min-h-11" disabled={disabled} onClick={() => { if (onAction(review)) setReview(null); }}>Accept caretaker job</Button>
        </div>
      </div> : <ul className="divide-y divide-border">
        {openings.map(job => {
          const row = ladder.find(team => team.clubId === job.clubId)!;
          return <li key={job.clubId} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="text-sm">
              <p className="font-semibold">{clubName(year, job.clubId)}</p>
              <p className="text-muted-foreground">Ladder place {ladder.indexOf(row) + 1} · {recordLine(row)}</p>
            </div>
            <Button className="min-h-11 h-auto whitespace-normal" variant="outline" disabled={disabled}
              onClick={() => setReview({ type: 'acceptCaretakerJob', year, round, clubId, destinationId: job.clubId })}>
              Review {clubName(year, job.clubId)} job
            </Button>
          </li>;
        })}
      </ul>}
    </section>
  );
}

function History({ career, onAction, disabled }: { career: NrlCareerState; onAction: Dispatch; disabled: boolean }) {
  const labelForClub = useNrlClubName();
  const clubName = useNrlClubName('full');
  const { year, phase, clubId } = career.season;
  const finished = phase === 'complete';
  const retired = career.retired === true;
  const outOfWork = career.outOfWork === true;
  const employed = !retired && !outOfWork;
  const needsJudiciary = judiciaryNeedsResponse(career.season);
  const outstandingJudiciary = finished && career.season.judiciary && nrlJudiciaryBans(career.season).size > 0;
  const target = nrlBoardTarget(career);
  const challengeStatus = nrlBoardChallengeStatus(career);
  const mustMove = challengeStatus === 'must-move';
  const pastPlaces = new Map(career.history.map(record => [`${record.clubId}:${record.year}`, record.rank]));
  const [nextClubId, setNextClubId] = useState('');
  const [keepLineups, setKeepLineups] = useState<string>();
  const [academyChoice, setAcademyChoice] = useState('');
  const academyOptions = useMemo(() => nrlAcademyCarryOptions(career), [career]);
  const academyCarry = academyOptions.find(player => player.id === academyChoice);
  const [primarySelection, setPrimarySelection] = useState('');
  const roleOptions = useMemo(() => nrlPrimaryRoleOptions(career), [career]);
  const roleSelection = roleOptions.find(({ choice }) => `${choice.fromYear}:${choice.clubId}:${choice.playerId}` === primarySelection);
  const primaryRole = roleSelection?.choice;
  const lineupChoice = `${year}:${clubId}`;
  const showLineupChoice = nrlOffseasonLineupsAvailable(career);
  const carryLineups = showLineupChoice && keepLineups === lineupChoice;
  const canChooseFreeAgents = nrlOffseasonFreeAgentsAvailable(career);
  const [recruitmentOpen, setRecruitmentOpen] = useState(false);
  const [freeAgentSelection, setFreeAgentSelection] = useState<NrlOffseasonFreeAgentTarget>();
  const freeAgentTarget = canChooseFreeAgents && freeAgentSelection?.fromYear === year && freeAgentSelection.clubId === clubId
    ? freeAgentSelection : undefined;
  const targets = useMemo(() => recruitmentOpen || freeAgentTarget ? nrlOffseasonFreeAgentTargets(career, primaryRole) : [],
    [career, recruitmentOpen, freeAgentTarget, primaryRole]);
  const selectedTarget = targets.find(row => row.player.id === freeAgentTarget?.playerId);
  const unavailableTarget = Boolean(freeAgentTarget && (!selectedTarget || (freeAgentTarget.years === 2 && !selectedTarget.twoYear.ok)));
  const lineupPreview = useMemo(() => carryLineups && !unavailableTarget ? nrlOffseasonLineupPreview(career, primaryRole, freeAgentTarget) : [],
    [career, carryLineups, primaryRole, freeAgentTarget, unavailableTarget]);
  const preferFreeAgents = career.preferFreeAgents === true;
  const retention = useMemo(() => nrlRetentionPriority(career), [career]);
  const retentionChoice = retention?.selected;
  const retentionBlocked = Boolean(career.retentionPriorityId && !retentionChoice?.quote.ok);
  const retentionImpact = retentionChoice?.quote.ok
    ? nrlContractCapImpact(career, retentionChoice.player.id, retentionChoice.quote.contract)[0] : undefined;
  const clubSelect = useRef<HTMLSelectElement>(null);
  const clubs = nrlOffseasonClubs(career);
  const nextClub = clubs.find(club => club.id === nextClubId);
  const seasonOut = useMemo(() => nrlSeasonOut(career), [career]);
  const openings = seasonOut?.vacancies ?? nrlOffseasonOpportunities(career);
  const jobYear = year + (seasonOut ? 2 : 1);
  const summer = nrlSummerApplication(career);
  const application = nrlOffseasonApplication(career) ?? (summer?.response !== 'pending' ? summer : null);
  const assistant = application?.response === 'offered' ? nrlOfferAssistantQuote(career, application.clubId) : null;
  const departure = employed && !disabled && nrlCanLeaveClub(career, openings) && (
    <RetireDoor className="mt-3" door={mustMove ? 'Open job market' : 'Leave club'}
      title={mustMove ? `Open the ${jobYear} job market?` : `Leave ${clubName(year, clubId)} after ${year}?`}
      lines={[`You’ll be out of work. To return for ${year + 1}, choose one of the ${openings.length} simulated vacancies. This saves your completed season.`,
        ...(application ? ['Your existing application or offer closes.'] : []),
        ...(career.coachRetention ? ['Leaving cancels the assistant extension.'] : []),
        ...(retentionChoice ? ['Leaving clears the pending player retention choice.'] : []),
        ...(career.worldCup ? ['You can resume your World Cup appointment after taking a new club job.'] : [])]}
      keep={mustMove ? 'Back to season review' : 'Stay at club'} confirm={mustMove ? 'Yes, open job market' : 'Yes, leave club'}
      onRetire={() => onAction({ type: 'leaveClub', year, clubId })} />
  );
  const applicationCard = application && (
    <div className="rounded-lg border border-border p-2">
      <p className="text-sm font-semibold" role="status">
        {labelForClub(year + 1, application.clubId)} {application.response === 'offered' ? 'offered you the job.'
          : application.response === 'vacancy-closed' ? 'no longer has an opening.' : 'declined your application.'}
      </p>
      {application.response === 'offered' && (
        <>
          {career.coachRetention && <p className="text-sm text-muted-foreground">Moving clears the assistant extension at your current club.</p>}
          {retentionChoice && <p className="text-sm text-muted-foreground">Taking this job clears the pending player retention choice.</p>}
          <Button type="button" size="lg" className="mt-2 w-full px-2 sm:w-auto" disabled={disabled || needsJudiciary}
            onClick={() => onAction({ type: 'acceptOffseasonJob', year, clubId, destinationId: application.clubId })}>
            Accept offer and start {year + 1}
          </Button>
          {assistant && <div className="mt-3 space-y-2 border-t border-border pt-2 text-sm">
            <p><strong>{assistant.name}</strong> can join you as a qualified {coachLabels[assistant.role].toLowerCase()}.</p>
            <p className="text-muted-foreground">{coachEffect(assistant.role, NRL_QUALIFIED_COACHING_BONUS)} {money(assistant.reservedWages)} in season wages. No new signing fee.</p>
            {assistant.reason && <p className="text-muted-foreground">{assistant.reason}</p>}
            <Button type="button" size="lg" variant="outline" className="min-h-11 w-full whitespace-normal sm:w-auto"
              disabled={disabled || needsJudiciary || assistant.reason !== null}
              onClick={() => onAction({ type: 'acceptOffseasonJob', year, clubId, destinationId: application.clubId, bringAssistant: true })}>
              Accept with assistant
            </Button>
          </div>}
        </>
      )}
    </div>
  );
  return (
    <>
      <h2 className="font-display text-xl font-bold">{outOfWork && !retired ? 'Out of work' : 'Season review'}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {retired ? `Retired after the ${seasonOut?.year ?? year} season.`
          : outOfWork ? `Your last club was ${clubName(year, clubId)}. Take a vacancy to start ${jobYear} in the same league.`
          : finished ? 'Review the year and settle your squad before the new season.' : 'Completed seasons stay here as your career moves on.'}
      </p>
      {seasonOut && <div className="mt-3 rounded-xl border border-border bg-background p-3 text-sm">
        <p>{seasonOut.year} was simulated while you were out of work. {clubName(seasonOut.year, seasonOut.championId)} won the premiership.</p>
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{seasonOut.year} ladder</summary>
          <ol className="list-decimal space-y-1 pb-2 pl-6 text-muted-foreground">
            {seasonOut.ladder.map(id => <li key={id}>{clubName(seasonOut.year, id)}</li>)}
          </ol>
        </details>
      </div>}
      {outOfWork && !retired && <section aria-labelledby="nrl-job-market" className="mt-3 rounded-xl border border-border bg-background p-3">
        <h3 id="nrl-job-market" className="font-bold">{jobYear} job market</h3>
        <p className="text-sm text-muted-foreground">These vacancies are simulated. Take over the club’s settled squad, contracts and finances.</p>
        {openings.length === 0 && <p className="mt-1 text-sm text-muted-foreground">No clubs have an opening this summer. You can retire and keep your career record.</p>}
        <ul className="mt-1 divide-y divide-border">
          {openings.map(job => (
            <li key={job.clubId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{clubName(jobYear, job.clubId)}</p>
                <p className="text-sm text-muted-foreground">{job.reason === 'expansion' ? 'New club in this league' : `Finished ${job.rank} and missed its target`}</p>
                <p className="text-sm text-muted-foreground">Next board target · {job.nextTarget}</p>
              </div>
              <Button type="button" size="lg" className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2"
                disabled={disabled} aria-label={`Take job at ${clubName(jobYear, job.clubId)}`}
                onClick={() => onAction({ type: 'acceptVacancy', year, clubId, destinationId: job.clubId, joinYear: seasonOut ? jobYear : undefined })}>
                Take job
              </Button>
            </li>
          ))}
        </ul>
        {!seasonOut && !disabled && year + 2 <= NRL_LAST_YEAR && (
          <RetireDoor className="mt-3" door={`Sit out ${year + 1}`} title={`Simulate ${year + 1} without a club?`}
            lines={['The league will play the full season under computer control. Your manager record stays as it is.',
              `The current vacancies close. You can take a club job for ${year + 2} if one opens, or retire.`]}
            keep="Keep current vacancies" confirm={`Yes, simulate ${year + 1}`}
            onRetire={() => onAction({ type: 'simulateSeasonOut', year, clubId })} />
        )}
      </section>}
      {finished && !outOfWork && career.season.judiciary?.case && <div className="mt-3">
        <NrlJudiciaryReview season={career.season} onAction={onAction} disabled={disabled} />
      </div>}
      {outstandingJudiciary && employed && year < NRL_LAST_YEAR && <p className="mt-2 text-sm text-muted-foreground">
        A remaining suspension carries into the next season if you stay and the player is still signed to this club.
      </p>}
      {target && !outOfWork && !mustMove && (
        <section className="mt-4 rounded-xl border border-border bg-background p-3" aria-labelledby="nrl-board-target">
          <h3 id="nrl-board-target" className="text-sm font-bold">Board target</h3>
          <p className="mt-1 text-sm font-semibold">{target.label}</p>
          <p className="mt-1 text-sm text-muted-foreground" data-nrl-board-status>
            {target.place === null ? 'Your ladder place appears after your first match.'
              : target.result === null ? `Current ladder place ${target.place}`
                : `Target ${target.result} · Final ladder place ${target.place}`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on the club’s modeled rating{pastPlaces.has(`${clubId}:${year - 1}`) ? ' and last season’s finish.' : '.'}
          </p>
        </section>
      )}
      {employed && challengeStatus && (mustMove ? (
        <section aria-label="Board decision" className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
          <NrlBoardChallengeNotice season={career.season} status={challengeStatus} />
          <ul aria-label="Missed board targets" className="space-y-1 text-sm">
            {career.history.filter(row => row.clubId === clubId && (row.year === year - 1 || row.year === year)).map(row => {
              const benchmark = nrlBoardBenchmark(row.year, clubId, pastPlaces.get(`${clubId}:${row.year - 1}`));
              return benchmark && <li key={row.year}><strong>{row.year}</strong> · Ladder place {row.rank} · {benchmark.label}</li>;
            })}
          </ul>
          {applicationCard}
          {openings.length ? (
            <>
              <p className="text-sm font-semibold">Simulated vacancies for {jobYear}</p>
              <ul aria-label="Simulated vacancies" className="space-y-1 text-sm text-muted-foreground">
                {openings.map(job => <li key={job.clubId}>{clubName(jobYear, job.clubId)} · {job.reason === 'expansion' ? 'New club' : `Finished ${job.rank}`}</li>)}
              </ul>
              {departure}
            </>
          ) : <p className="text-sm text-muted-foreground">No simulated vacancies. You can choose a club directly below.</p>}
        </section>
      ) : <div className="mt-3"><NrlBoardChallengeNotice season={career.season} status={challengeStatus} /></div>)}
      {!finished && employed && <SummerApplications career={career} onAction={onAction} disabled={disabled} />}
      {summer && finished && employed && !mustMove && <div className="mt-3">{applicationCard}</div>}
      {employed && <BoardPathways career={career} onAction={onAction} disabled={disabled} />}
      {employed && !career.legacySeason && year < NRL_LAST_YEAR && <DevelopmentFocus career={career} onAction={onAction} disabled={disabled} />}
      {finished && employed && year < NRL_LAST_YEAR && <ExpiringDeals career={career} onAction={onAction} disabled={disabled} />}
      {!outOfWork && <AssistantExtension career={career} onAction={onAction} disabled={disabled} />}
      {!outOfWork && <LeagueRecruitment career={career} onAction={onAction} disabled={disabled}
        preferFreeAgents={preferFreeAgents} primaryRole={primaryRole} nextClubId={nextClub?.id ?? (application?.response === 'offered' ? application.clubId : undefined)} />}
      {!!retention?.options.length && <section className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3 text-sm" aria-labelledby="nrl-retention">
        <h3 id="nrl-retention" className="font-bold">Retention priority</h3>
        <label className="block space-y-1 font-semibold">
          <span>Player to retain</span>
          <select className="min-h-11 w-full rounded-lg border border-input bg-background px-2" disabled={disabled}
            value={career.retentionPriorityId ?? ''} onChange={event => onAction({ type: 'setRetentionPriority', year, clubId, playerId: event.target.value || null })}>
            <option value="">Keep the place open</option>
            {retention.options.map(({ player, salary, quote }) => (
              <option key={player.id} value={player.id} disabled={!quote.ok && player.id !== career.retentionPriorityId}>
                {player.name} · {player.role} · {money(salary)}{!quote.ok && ' · Unavailable'}
              </option>
            ))}
          </select>
        </label>
        <p className="text-muted-foreground">If you stay, the selected player signs for one year at their asking salary before the remaining places are filled.</p>
        {retentionImpact && <p role="status" className="text-muted-foreground">{year + 1} cap room {money(retentionImpact.before.available)} → {money(retentionImpact.after.available)} · {retentionImpact.after.openSlots} open places.</p>}
        {retentionChoice?.quote.ok === false && <p role="status" className="text-muted-foreground">{retentionChoice.quote.reason} Choose a different player or keep the place open.</p>}
      </section>}
      {roleOptions.length > 0 && <section className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3 text-sm" aria-labelledby="nrl-primary-role">
        <h3 id="nrl-primary-role" className="font-bold">Primary position next season</h3>
        <label className="block space-y-1 font-semibold">
          <span>Player to change</span>
          <select className={control} value={roleSelection ? primarySelection : ''} onChange={event => setPrimarySelection(event.target.value)} disabled={disabled}>
            <option value="">Keep current positions</option>
            {roleOptions.map(({ player, choice }) => (
              <option key={player.id} value={`${choice.fromYear}:${choice.clubId}:${player.id}`}>{player.name} · {choice.toRole}</option>
            ))}
          </select>
        </label>
        {roleSelection && <p className="text-muted-foreground" role="status">
          {roleSelection.player.name} started {roleSelection.starts} regular-season games at {roleSelection.choice.toRole}.
          Their old position, {roleSelection.choice.fromRole}, becomes their secondary if you stay. Recruitment counts the new primary position.
        </p>}
      </section>}
      {(canChooseFreeAgents || preferFreeAgents) && <OffseasonFreeAgents career={career} checked={preferFreeAgents} disabled={disabled} primaryRole={primaryRole}
        open={recruitmentOpen} onToggle={setRecruitmentOpen} targets={targets}
        playerId={freeAgentTarget?.playerId ?? ''} years={freeAgentTarget?.years ?? 1}
        onTarget={playerId => setFreeAgentSelection(playerId ? { playerId, fromYear: year, clubId } : undefined)}
        onYears={years => setFreeAgentSelection(selection => selection && { ...selection, years })}
        onChange={enabled => onAction({ type: 'setOffseasonFreeAgents', year, clubId, enabled })} />}
      {academyOptions.length > 0 && <div className="mt-3 space-y-1 rounded-xl border border-border bg-background p-3 text-sm">
        <label className="block font-semibold" htmlFor="nrl-academy-carry">Keep one academy prospect for {year + 1}</label>
        <select id="nrl-academy-carry" className={control} value={academyCarry?.id ?? ''} disabled={disabled}
          aria-describedby="nrl-academy-carry-help" onChange={event => setAcademyChoice(event.target.value)}>
          <option value="">Leave the place open</option>
          {academyOptions.map(player => <option value={player.id} key={player.id}>
            {player.name} · {player.role} · {player.rating} OVR · {player.potential} potential
          </option>)}
        </select>
        <p id="nrl-academy-carry-help" className="text-muted-foreground">
          If you stay at this club, keep them in the academy for one more season. A future Top 30 promotion uses the usual salary cap and squad limits.
        </p>
      </div>}
      {showLineupChoice && <div className="mt-3 rounded-xl border border-border bg-background px-3 pb-3 text-sm">
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="checkbox" checked={carryLineups} disabled={disabled}
            onChange={event => setKeepLineups(event.target.checked ? lineupChoice : undefined)} />
          Keep saved lineups for {year + 1}
        </label>
        <p className="text-muted-foreground">Carry your presets if you stay here. Apply them in Squad when you’re ready.</p>
        {lineupPreview.length > 0 && <ul className="mt-2 space-y-1" aria-label={`Saved lineup changes for ${year + 1}`}>
          {lineupPreview.map(({ slot, starters, reserves, kickerChanged }) => (
            <li key={slot}>
              <strong>{slot === 'savedLineup' ? 'First choice' : 'Rotation'}:</strong>{' '}
              {starters || reserves || kickerChanged
                ? `${starters} starter ${starters === 1 ? 'change' : 'changes'}, ${reserves} bench ${reserves === 1 ? 'change' : 'changes'}${kickerChanged ? ', new goal kicker' : ''}`
                : 'All picks carry over'}
            </li>
          ))}
        </ul>}
      </div>}
      {finished && employed && year < NRL_LAST_YEAR && !mustMove && (
        <Button type="button" size="lg" className="mt-3 w-full" disabled={disabled || needsJudiciary || retentionBlocked || unavailableTarget}
          onClick={() => onAction({ type: 'startNextSeason', primaryRole, freeAgentTarget,
            ...(academyCarry && { academyCarry: { fromYear: year, clubId, playerId: academyCarry.id } }),
            ...(carryLineups && { carryLineups: { fromYear: year, clubId } }),
          })}>
          Start {year + 1}<ArrowRight aria-hidden="true" />
        </Button>
      )}
      {!outOfWork && clubs.length > 0 && (
        <details className="group mt-3 rounded-xl border border-border bg-background px-3" open={mustMove || undefined}>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {mustMove ? 'Choose a new club for' : 'Change clubs for'} {year + 1}<ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="space-y-2 pb-3 text-sm">
            <p className="text-muted-foreground">Take over the new club’s squad and contracts. If you return to a club, you resume its last balance and medical facilities.</p>
            {career.finance.sponsor?.offer === 'twoSeason' && !career.finance.sponsor.continued
              && <p className="text-muted-foreground">Next season’s sponsor payment stays with this club.</p>}
            {career.coachRetention && <p className="text-muted-foreground">Moving clubs cancels the assistant extension.</p>}
            {retentionChoice && <p className="text-muted-foreground">Moving clubs clears the pending player retention choice.</p>}
            {openings.length > 0 && <section className="rounded-lg border border-border p-2" aria-labelledby="nrl-openings-title">
              <h3 id="nrl-openings-title" className="font-bold">Suggested openings</h3>
              <p className="text-muted-foreground">
                Simulated suggestions based on expansion and this career’s results. The club picker below is available for a direct move.
              </p>
              {!career.legacySeason && !summer && (
                <p className="mt-1 text-muted-foreground">
                  Apply once this offseason. Expansion clubs make an offer. Existing clubs offer if you met your board target or won the premiership.
                </p>
              )}
              <ul className="divide-y divide-border">
                {openings.map(opening => {
                  const club = clubs.find(candidate => candidate.id === opening.clubId)!;
                  return <li key={club.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <p className="font-semibold">{clubName(year + 1, club.id)}</p>
                      <p className="text-muted-foreground">{opening.reason === 'expansion' ? `Enters the league in ${year + 1}`
                        : `Ladder place ${opening.rank}. Missed its modeled target by ${opening.missedBy} ${opening.missedBy === 1 ? 'place' : 'places'}.`}</p>
                      <p className="text-muted-foreground">{year + 1} board target · {opening.nextTarget}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="lg" variant="outline" className="px-3" disabled={disabled} aria-label={`Consider ${clubName(year + 1, club.id)}`} onClick={() => {
                        setNextClubId(club.id);
                        clubSelect.current?.focus();
                      }}>Consider</Button>
                      {!career.legacySeason && !application && (
                        <Button type="button" size="lg" variant="outline" className="px-3" disabled={disabled}
                          aria-label={`Apply to ${clubName(year + 1, club.id)}`}
                          onClick={() => onAction({ type: 'applyForOffseasonJob', year, clubId, destinationId: club.id })}>Apply</Button>
                      )}
                    </div>
                  </li>;
                })}
              </ul>
            </section>}
            {!summer && !mustMove && applicationCard}
            <label className="block font-semibold" htmlFor="nrl-next-club">Club to manage</label>
            <select ref={clubSelect} id="nrl-next-club" className={control} value={nextClubId} disabled={disabled} onChange={event => setNextClubId(event.target.value)}>
              <option value="">Choose a club</option>
              {clubs.map(club => <option key={club.id} value={club.id}>{clubName(year + 1, club.id)}</option>)}
            </select>
            {nextClub && <Button type="button" size="lg" variant="outline" className="w-full px-2" disabled={disabled || needsJudiciary}
              onClick={() => onAction({ type: 'startNextSeason', move: { fromYear: year, clubId: nextClub.id } })}>
              Start {year + 1} with {nextClub.shortName}
            </Button>}
          </div>
        </details>
      )}
      {!mustMove && departure}
      {finished && !retired && !disabled && !needsJudiciary && (
        <RetireDoor className="mt-3" door="Retire from management" title={`Retire after the ${seasonOut?.year ?? year} season?`}
          lines={['Your career record stays in this save slot.', ...(career.coachRetention ? ['Retiring cancels the assistant extension.'] : []),
            ...(retentionChoice ? ['Retiring clears the pending player retention choice.'] : [])]}
          keep="Keep managing" confirm="Yes, retire"
          onRetire={() => onAction({ type: 'retireCareer', year, clubId })} />
      )}
      <CareerRecord history={career.history} />
      <PlayerHistory career={career} />
      {career.history.length > 0 ? (
        <ul className="mt-3 divide-y divide-border">
          {[...career.history].reverse().map(record => {
            const leaders = nrlArchivedScoringLeaders(record.scoring);
            const tries = nrlTryLeaders(leaders)[0];
            const points = leaders[0];
            const coach = record.finance?.coachHire;
            const staffSpend = record.finance ? nrlCoachSpend(record.finance) : null;
            const judgement = record.judiciary?.case;
            const sanction = judgement && nrlJudiciaryPenalty({ ...career.season, year: record.year, clubId: record.clubId }, judgement);
            const benchmark = record.year === year ? null
              : nrlBoardBenchmark(record.year, record.clubId, pastPlaces.get(`${record.clubId}:${record.year - 1}`));
            const rejoinedYear = record.year + (record.seasonOut ? 2 : 1);
            return (
              <li key={record.year} className="space-y-1 py-3">
                <p className="font-bold">{record.year} {labelForClub(record.year, record.clubId)}</p>
                <p className="text-sm text-muted-foreground">Ladder place {record.rank} · {record.wins} wins · {record.draws} draws · {record.losses} losses</p>
                {record.caretaker && <div className="rounded-lg border border-border p-2 text-sm">
                  <p className="font-semibold">Coaching stints</p>
                  <p>{clubName(record.year, record.caretaker.former.clubId)} · Rounds 1–{record.caretaker.round - 1}
                    {' '}· {recordLine(record.caretaker.former)} · Closing cash {money(record.caretaker.former.finance.cash)}</p>
                  <p>{clubName(record.year, record.clubId)} · Round {record.caretaker.round} onward
                    {' '}· {recordLine(record.caretaker.incoming)}{record.finance && <> · Closing cash {money(record.finance.cash)}</>}</p>
                </div>}
                {record.appointment && (
                  <p className="text-sm text-muted-foreground">Accepted the {labelForClub(record.year + 1, record.appointment.clubId)} job for {record.year + 1}</p>
                )}
                {record.rejoinedClubId && (
                  <p className="text-sm text-muted-foreground">Left the club and joined {clubName(rejoinedYear, record.rejoinedClubId)} through the job market for {rejoinedYear}.</p>
                )}
                {record.seasonOut && <p className="text-sm text-muted-foreground">{record.year + 1} season out of work · Premiers {
                  labelForClub(record.year + 1, nrlArchivedFinals(record.seasonOut.finals, record.year + 1)!.championId)
                }</p>}
                {record.summerApplication?.replaced && <p className="text-sm text-muted-foreground">
                  Switched from {clubName(record.year + 1, record.summerApplication.replaced.clubId)} in Round {record.summerApplication.replaced.round}
                  {' '}to {clubName(record.year + 1, record.summerApplication.clubId)} in Round {record.summerApplication.round}.
                </p>}
                {record.summerApplication && !record.appointment && (record.year !== year || retired || outOfWork) && (
                  <p className="text-sm text-muted-foreground">
                    Applied to {labelForClub(record.year + 1, record.summerApplication.clubId)} in Round {record.summerApplication.round} · {
                      record.summerApplication.response === 'offered' ? 'Offer passed over'
                        : record.summerApplication.response === 'vacancy-closed' ? 'Opening closed' : 'Application declined'}
                  </p>
                )}
                {record.leagueRecruitment && (
                  <details>
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Rival recruitment · {record.leagueRecruitment.length} two-year deals</summary>
                    <ul aria-label="Recorded rival deals" className="pb-2 text-sm text-muted-foreground">
                      {record.leagueRecruitment.map(deal => <li key={deal.clubId} className="break-words py-1">
                        {labelForClub(record.year + 1, deal.clubId)} · {deal.playerName} · {money(deal.annualSalary)} per season through {record.year + 2}
                      </li>)}
                    </ul>
                  </details>
                )}
                {record.freeAgentFill && (
                  <details data-nrl-recorded-free-agent-fill>
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
                      Free agents signed for {record.year + 1} · {record.freeAgentFill.length}
                    </summary>
                    <ul aria-label="Recorded free-agent signings" className="divide-y divide-border pb-2 text-sm text-muted-foreground">
                      {record.freeAgentFill.map(signing => (
                        <li key={signing.playerId} className="break-words py-1" data-nrl-fill-player={signing.playerId}>
                          {signing.playerName} · {signing.role} · {money(signing.annualSalary)}{signing.endYear && ` per season through ${signing.endYear}`}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {record.retainedPlayer && <p className="text-sm text-muted-foreground">Retained {record.retainedPlayer.playerName} for {record.year + 1} · {money(record.retainedPlayer.annualSalary)}.</p>}
                <p className="text-sm text-muted-foreground">Premiers {labelForClub(record.year, record.championId)}{record.finance ? ` · Profit or loss ${money(record.finance.profit)}` : ''}</p>
                {record.finance?.physio && <p className="text-sm text-muted-foreground">
                  Physio session in Round {record.finance.physio.round} · {money(nrlPhysioSpend(record.finance))}
                </p>}
                {record.finance?.rivalTakeover && <p className="text-sm text-muted-foreground">
                  {record.finance.rivalTakeover.playerName} signed through {record.finance.rivalTakeover.endYear} · {money(nrlRivalTakeoverSpend(record.finance))} acquisition fee.
                </p>}
                {record.finance?.ticketReview ? <p className="text-sm text-muted-foreground" data-nrl-archived-ticket-review>
                  Home ticket pricing {ticketLabels[record.finance.ticketTier ?? 'standard']} to {ticketLabels[record.finance.ticketReview.tier]} from Round {record.finance.ticketReview.round}.
                </p> : record.finance?.ticketTier && <p className="text-sm text-muted-foreground">Home ticket pricing {ticketLabels[record.finance.ticketTier]}</p>}
                {record.finance?.sponsor && <p className="text-sm text-muted-foreground">Sponsor income {money(nrlSponsorIncome(record.finance))}</p>}
                {(record.year !== year || retired) && record.finance?.pathways && (
                  <p className="text-sm text-muted-foreground">
                    Board pathways{record.finance.pathways.brief === 'rotation' && ' · Regular rotation'} · {record.finance.pathways.earnedBy ? `Target met · ${money(nrlBoardPathwaysIncome(record.finance))} bonus` : 'Target missed'}
                  </p>
                )}
                {record.finance?.boardRecruitment && (
                  <p className="text-sm text-muted-foreground">
                    Board recruitment · {record.finance.boardRecruitment.role} · {record.finance.boardRecruitment.paid
                      ? `${record.finance.boardRecruitment.signed?.name} signed · ${money(nrlBoardRecruitmentIncome(record.finance))} bonus`
                      : 'Target missed'}
                  </p>
                )}
                {record.finance?.academyUpgradeRound && <p className="text-sm text-muted-foreground">Academy facilities {money(nrlAcademyFacilitySpend(record.finance))}</p>}
                {record.finance?.academyParallelRound && <p className="text-sm text-muted-foreground">Second academy scout {money(nrlAcademyParallelSpend(record.finance))}</p>}
                {record.finance?.academyCrossTraining && <p className="break-words text-sm text-muted-foreground" data-nrl-archived-academy-cross-training>
                  Academy cross-training · {record.finance.academyCrossTraining.playerName} learned {record.finance.academyCrossTraining.role}
                </p>}
                {record.finance?.awayRecoveryRound && <p className="text-sm text-muted-foreground">Away recovery session · Round {record.finance.awayRecoveryRound} · {money(nrlAwayRecoverySpend(record.finance))}</p>}
                {record.finance?.reserveCoachRound && <p className="text-sm text-muted-foreground">Reserve coaching · Round {record.finance.reserveCoachRound} · {money(nrlReserveCoachSpend(record.finance))}</p>}
                {record.finance?.renewalHold && (
                  <p className="break-words text-sm text-muted-foreground" data-nrl-recorded-renewal-hold>
                    Renewal hold · {record.finance.renewalHold.playerName} · {money(record.finance.renewalHold.annualSalary)} for {record.year + 1} · {
                      record.finance.renewalHold.exercisedRound !== undefined ? 'Signed'
                        : record.year === year && !retired && !outOfWork ? 'Price held' : 'Expired unused'
                    }
                  </p>
                )}
                {record.finance?.mutualRelease && (
                  <p className="text-sm text-muted-foreground">
                    Mutual release · {record.finance.mutualRelease.playerName} · {money(nrlMutualReleaseSpend(record.finance))} settlement
                  </p>
                )}
                {benchmark && <p className="text-sm text-muted-foreground" data-nrl-board-benchmark>
                  Board benchmark · {benchmark.label} · {record.rank <= benchmark.targetRank ? 'Met' : 'Missed'}
                </p>}
                {points && <p className="text-sm text-muted-foreground" data-nrl-archived-scoring>
                  {tries ? `Try leader ${tries.name} (${tries.tries}) · ` : ''}Points leader {points.name} ({points.points})
                </p>}
                <ScoringHistory year={record.year} leaders={leaders} />
                {record.development && <p className="text-sm text-muted-foreground" data-nrl-development-receipt>
                  {developmentLabels[record.development.focus]} · {developmentSummary(record.development.focus, record.development.affected)}
                </p>}
                {record.reserveGrade && <p className="text-sm text-muted-foreground">
                  Reserve-grade development · {record.reserveGrade.playerName} · {record.reserveGrade.role
                    ? `Learned ${record.reserveGrade.role} in ${record.reserveGrade.rounds} rounds`
                    : record.reserveGrade.ratingGain ? `${record.reserveGrade.rounds} rounds and one rating point`
                      : `Recalled after ${record.reserveGrade.rounds} ${record.reserveGrade.rounds === 1 ? 'round' : 'rounds'}`}
                </p>}
                {coach && staffSpend && <p className="text-sm text-muted-foreground" data-nrl-coach-receipt>
                  {coachLabels[coach.role]} · {money(staffSpend.signingFee + staffSpend.wages)} total staff cost
                </p>}
                {record.coachRetained && <p className="text-sm text-muted-foreground">{record.appointment
                  ? `Qualified assistant joined ${clubName(record.year + 1, record.appointment.clubId)} for ${record.year + 1}.`
                  : `Assistant retained for ${record.year + 1}.`}</p>}
                {judgement && <p className="text-sm text-muted-foreground">
                  Judiciary · {judgement.decision === 'plea' ? 'Early plea' : sanction ? 'Hearing suspension' : 'Cleared at hearing'}
                  {sanction ? ` · ${sanction} ${sanction === 1 ? 'match' : 'matches'}` : ''}
                </p>}
                {record.finance?.coachCourseRound !== undefined && <p className="text-sm text-muted-foreground">
                  Assistant coaching course completed · {money(nrlCoachCourseSpend(record.finance))}
                </p>}
                {record.finance?.coachReassignmentRound !== undefined && <p className="text-sm text-muted-foreground">
                  Assistant reassignment · Round {record.finance.coachReassignmentRound} · {money(nrlCoachReassignmentSpend(record.finance))}
                </p>}
                {record.coachDevelopment && (
                  <p className="text-sm text-muted-foreground">
                    {record.coachDevelopment.length === 0 ? 'Development assistant · No additional ratings gained'
                      : `Development assistant · ${record.coachDevelopment.length} ${record.coachDevelopment.length === 1 ? 'player gained' : 'players gained'} 1 OVR`}
                  </p>
                )}
                <FinalsHistory record={record} season={career.season} />
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-sm text-muted-foreground">Your first season is in progress.</p>}
    </>
  );
}

export default function NrlCareerOffice({ career, screen, onAction, disabled, openShortlist = false }: {
  career: NrlCareerState; screen: OfficeScreen; onAction: Dispatch; disabled: boolean; openShortlist?: boolean;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5" aria-label={career.outOfWork ? 'Career review' : 'Club office'}>
      {screen === 'contracts' && <Contracts career={career} onAction={onAction} disabled={disabled} />}
      {screen === 'recruitment' && <Recruitment career={career} onAction={onAction} disabled={disabled} openShortlist={openShortlist} />}
      {screen === 'academy' && <Academy career={career} onAction={onAction} disabled={disabled} />}
      {screen === 'finances' && <Finances career={career} onAction={onAction} disabled={disabled} />}
      {screen === 'history' && <History career={career} onAction={onAction} disabled={disabled} />}
    </section>
  );
}
