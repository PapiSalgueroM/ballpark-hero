import { LoanPermit } from './WorkPermit';
import { ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { mainzFee } from '@/data/clubManagerMainz2010';
import { canChangeMainzDeal, setMainzDeal, canChangeBariExchange, setBariExchange, canChangeKeeperExchange05, setKeeperExchange05 } from '@/lib/clubManager';
import { money, moneyIn, wageBill, wageCapFrom, wageCapOf, renewalTerms, renewalTermsWithClause, renewContract, renewContractWithClause, expiringPlayers, sellValue, severanceFor, severanceBill, releaseBlock, releasePlayer, signFreeAgent } from '@/lib/clubManager';
import type { CareerState, CMPlayer, ReleaseBlock } from '@/lib/clubManager';
import { ratingTint, isRealPlayer } from '@/components/club-manager/SquadScreen';
import { CelebrationStyles } from '@/components/club-manager/Celebration';
import { FreeAgentPool } from '@/components/club-manager/FreeAgentPool';
import { DeskCueLine, useDeskCue } from '@/components/club-manager/deskCue';
import type { DeskCueRead } from '@/components/club-manager/deskCue';
import { expiringDeals } from '@/lib/clubManager';
import { renewalBlock, renewalLengthOptions, renewContractWithRelegationTerms } from '@/lib/clubManager';
import { RelegationRenewalOffer, RelegationTermsList } from '@/components/club-manager/RelegationRenewal';
import { ContractCalendar } from './ContractCalendar';
import { loanLabel } from './openingLoanLabel';
import { gameWageText, OpeningContractEnd, OpeningContractOption, OpeningLoanTerms } from '@/components/club-manager/OpeningTerms';
import { RetirementRegister, VeteranTalks } from './VeteranTalks';
import { CommitmentEstimate, ContractLengthPicker } from '@/components/club-manager/ContractLengthPicker';

/* Round 619 review: what the button says when the engine would refuse, so a
   disabled button always says why. Keyed on the engine's own reason codes, so
   the screen cannot invent a rule the engine does not have. */
const RELEASE_BLOCK_COPY: Record<ReleaseBlock, { face: string; title: string }> = {
  midMatch: { face: 'Match on', title: 'Finish the match first. Nobody gets released at half time.' },
  onLoan: { face: 'On loan', title: 'He is here on loan, so he is not yours to release.' },
  lastKeeper: { face: 'Only keeper', title: 'He is your only keeper. Sign another one first.' },
  squadSize: { face: 'Squad too small', title: 'The squad is down to 14 or fewer, and nobody else can leave until you add players.' },
  squadRules: { face: 'In a deal', title: 'He is part of a deal on the table right now.' },
  seniorFloor: { face: 'Need 12 seniors', title: 'You need at least 12 senior players, so nobody can go until you sign someone.' },
};

/* Round 1325: how many rows of a long list show before "Show the other N". */
const SHOWN = 3;

/** Round 1325: the press that puts the rest of a list in place under it, and goes. */
function ShowTheOther({ n, what, onShow }: { n: number; what: string; onShow: () => void }) {
  return (
    <button
      type="button"
      data-cm-show-more
      onClick={onShow}
      className="w-full min-h-11 rounded-lg border border-border bg-secondary/40 px-2 text-xs font-bold text-foreground hover:border-primary transition-colors motion-reduce:transition-none"
    >
      Show the other {n}{what}
    </button>
  );
}

interface ContractsCardProps {
  career: CareerState;
  onRenew: (playerId: string, years?: number) => void;
  onRenewWithClause: (playerId: string, years?: number) => void;
  onCommit?: (make: (current: CareerState) => CareerState | null) => boolean;
  /** Round 619: end a deal early. The cost is shown before it is agreed. */
  onRelease?: (playerId: string) => void;
  /** Round 619: sign a man with no club. Works with the window shut. */
  onSignFreeAgent?: (name: string, years?: number) => void;
}

/* Round 1597 fix: where a man's deal is, in the squad or out on loan from me (the renewals write it there). */
const dealOf = (s: CareerState, id: string): CMPlayer | undefined =>
  s.squad.find(x => x.id === id) ?? (s.loanedOut ?? []).find(l => l.player.id === id)?.player;

/**
 * Round 105: the wage bill and everyone whose deal is running out.
 *
 * Keeping a 92 rated superstar used to cost exactly what keeping a 68 rated
 * squad player cost, which is nothing, so there was no reason to ever let
 * anyone go. Now every player is on a wage and a deal, the board has a
 * ceiling, and a player you never sit down with walks out for free in the
 * summer with his sale value already collapsed.
 *
 * Round 193: this card was built in 105 and NEVER MOUNTED, so renewals have
 * been unreachable since the wage engine shipped: deals ticked down and
 * players walked with no way to sit them down. It lives on the Squad tab
 * now. And every renewal is a real negotiation with two shapes: the plain
 * deal at his full ask, or 88 percent of the wage in exchange for a release
 * clause at 1.5x his sell value TODAY, an exit door any club can pay. His
 * value grows, the clause does not, and a plain renewal later is the only
 * way to delete it. The clause section below the expiring list keeps every
 * door you have signed in plain sight.
 */
export function ContractsCard({ career, onRenew, onRenewWithClause, onCommit, onRelease, onSignFreeAgent }: ContractsCardProps) {
  /* Round 619 review: the man whose release is waiting on a second tap. */
  const [confirmId, setConfirmId] = useState<string | null>(null);
  /* Round 1325: whether the rest of each long list has been asked for. One
     way, held only while the desk is open, never saved. */
  const [allExpiring, setAllExpiring] = useState(false);
  const [allClaused, setAllClaused] = useState(false);
  const [unpublishedPage, setUnpublishedPage] = useState<number | null>(null);
  const [earlyId, setEarlyId] = useState('');
  const [reviewId, setReviewId] = useState('');
  useLayoutEffect(() => {
    if (!reviewId) return;
    const terms = document.getElementById('cm-deal-' + reviewId);
    terms?.focus({ preventScroll: true });
    terms?.scrollIntoView?.({ block: 'center' });
    setReviewId('');
  }, [reviewId]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [exchangeFailed, setExchangeFailed] = useState(false);
  const [selectedLengths, setSelectedLengths] = useState<Record<string, number>>({});
  /* Round 982: the line that says what a press just did. */
  const { cue, press } = useDeskCue<string, CareerState>(career);
  const signedRider = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (signedRider.current) {
      document.getElementById(`cm-relegation-terms-${signedRider.current}`)?.focus({ preventScroll: true });
      signedRider.current = null;
    }
  }, [career]);
  /* Round 514: the money symbol follows the start option. Shadowing the
     import here is one line instead of a career argument on every call. */
  const money = moneyIn(career);
  /* Round 982: what the signing on fee really cost, read off the two saves. */
  const paid = (after: CareerState) => money(Math.round((career.budget - after.budget) * 10) / 10);

  /* Round 982: each press is checked against what the engine would write, and
     the line is read off the save the screen is handed afterwards. Anything
     that does not match (a refusal, a save that moved some other way) gives
     null, and null says nothing. */
  const renewRead = (id: string, next: CareerState | null): DeskCueRead<CareerState> | null => {
    const before = dealOf(career, id);
    const want = next && dealOf(next, id);
    if (!next || !before || !want) return null;
    return after => {
      const got = dealOf(after, id);
      if (!got || got.contractYears !== want.contractYears || got.wage !== want.wage
        || (got.releaseClause ?? 0) !== (want.releaseClause ?? 0) || got.relegationTerms?.exitFee !== want.relegationTerms?.exitFee
        || got.relegationTerms?.relegatedWage !== want.relegationTerms?.relegatedWage || after.budget !== next.budget) return null;
      const clause = got.relegationTerms ? `relegation wage ${got.relegationTerms.relegatedWage}k, summer exit ${money(got.relegationTerms.exitFee)}`
        : (got.releaseClause ?? 0) > 0 ? `exit clause ${money(got.releaseClause as number)}`
        : (before.releaseClause ?? 0) > 0 ? 'clause deleted' : 'no release clause';
      return `Renewed: ${got.name}. ${got.contractYears} years at ${got.wage}k a week, ${clause}, ${paid(after)} to sign.`;
    };
  };
  /* The engine fills an old save's missing free agent pool in place, so it is
     handed a copy: asking what a press would do must never change the save. */
  const releaseRead = (id: string): DeskCueRead<CareerState> | null => {
    const next = releasePlayer({ ...career }, id);
    const rows = next?.severance ?? [];
    const want = rows[rows.length - 1];
    if (!next || !want) return null;
    return after => {
      const owed = after.severance ?? [];
      const got = owed[owed.length - 1];
      if (after.squad.some(x => x.id === id) || owed.length !== rows.length || !got
        || got.name !== want.name || got.weekly !== want.weekly || got.weeksLeft !== want.weeksLeft) return null;
      return `Released: ${got.name}. You pay him ${got.weekly}k a week for ${got.weeksLeft} more week${got.weeksLeft === 1 ? '' : 's'}.`;
    };
  };
  const signRead = (name: string, years?: number): DeskCueRead<CareerState> | null => {
    const next = signFreeAgent({ ...career }, name, years);
    const had = new Set(career.squad.map(x => x.id));
    const want = next?.squad.find(x => !had.has(x.id) && x.name === name);
    if (!next || !want) return null;
    return after => {
      const got = after.squad.find(x => !had.has(x.id) && x.name === name);
      if (!got || got.wage !== want.wage || got.contractYears !== want.contractYears || after.budget !== next.budget) return null;
      return `Signed: ${got.name}. ${got.contractYears} years at ${got.wage}k a week, ${paid(after)} to sign.`;
    };
  };
  const bill = wageBill(career);
  const cap = wageCapOf(career, bill);
  const pct = Math.round((bill / Math.max(1, cap)) * 100);
  const over = bill > cap;
  /* Round 1597 fix: a man out on loan from me in his last year is listed too (expiringDeals), so the man the hub
     line names "(on loan)" is here when its button opens the desk. With nobody out on loan this is expiringPlayers,
     in the same order. */
  const deals = expiringDeals(career);
  const expiring = deals.map(d => d.player);
  const owned = [...career.squad, ...(career.loanedOut ?? []).map(loan => loan.player)].filter(p => !p.onLoan);
  const unpublished = owned.filter(p => p.openingContract?.status === 'undisclosed');
  const lastUnpublishedPage = Math.max(0, Math.ceil(unpublished.length / SHOWN) - 1);
  const currentUnpublishedPage = Math.min(unpublishedPage ?? 0, lastUnpublishedPage);
  const unpublishedStart = currentUnpublishedPage * SHOWN;
  const loanClub = new Map((career.loanedOut ?? []).map(loan => [loan.player.id, loan.club]));
  const earlyPlayers = owned.filter(p => (p.contractYears ?? 0) > 1 && p.openingContract?.status !== 'undisclosed')
    .sort((a, b) => a.name.localeCompare(b.name));
  const earlyPlayer = earlyPlayers.find(p => p.id === earlyId);
  const openingLoans = [
    ...career.squad.filter(p => p.onLoan && p.openingLoan).map(player => ({ player, parent: player.loanFrom, borrower: career.clubName })),
    ...(career.loanedOut ?? []).filter(l => l.player.openingLoan).map(l => ({ player: l.player, parent: career.clubName, borrower: l.club })),
  ];
  /* Round 619: who the Let somebody go list offers. Round 1325: the desk's
     note shows when a list that prints a wage and years holds a real man. */
  const releasable = career.squad.filter(p => !p.onLoan && !p.isYouth && p.age >= 20);
  const deskHasReal = unpublished.length > 0 || expiring.some(isRealPlayer) || (earlyPlayer && isRealPlayer(earlyPlayer)) || (!!onRelease && releasable.some(isRealPlayer));
  const claused = career.squad
    .filter(p => !p.onLoan && (p.releaseClause ?? 0) > 0)
    .sort((a, b) => (sellValue(b) / (b.releaseClause as number)) - (sellValue(a) / (a.releaseClause as number)));

  const forecast = (p: CMPlayer, kind: 'plain' | 'clause' | 'remove', terms: ReturnType<typeof renewalTerms> & { clause?: number }, next: CareerState | null) => {
    const nextBill = next ? wageBill(next) : bill;
    const nextCap = next ? wageCapOf(next, nextBill) : wageCapFrom(nextBill);
    return (
      <div data-contract-preview={kind} data-contract-player-id={p.id} className="mt-1 rounded-lg border border-border/40 bg-secondary/30 p-2 text-[10px] leading-relaxed text-muted-foreground break-words">
        <p className="font-bold text-foreground">{terms.years} years at {terms.wage}k a week. {money(terms.fee)} to sign.</p>
        <CommitmentEstimate career={career} age={p.age} years={terms.years} wage={terms.wage} bonus={terms.fee} />
        <p>{terms.clause === undefined ? 'No release clause.' : `Exit clause ${money(terms.clause)}. Any club can pay it.`}</p>
        {p.relegationTerms && <p>This deal replaces his existing relegation terms.</p>}
        {next ? (
          <>
            <p>Leaves <span className="font-bold text-foreground">{money(next.budget)}</span> in the transfer kitty.</p>
            <p>Wage bill: {nextBill}k of {nextCap}k a week.</p>
            {nextBill > nextCap && <p className="text-amber-400">Over the wage budget by {nextBill - nextCap}k a week. The board notice every week.</p>}
          </>
        ) : <p className="text-amber-400">{terms.fee > career.budget
          ? `Need ${money(terms.fee - career.budget)} more for the signing fee.`
          : 'This deal is currently unavailable.'}</p>}
      </div>
    );
  };

  const row = (p: CMPlayer, early = false) => {
    const isUnpublished = p.openingContract?.status === 'undisclosed';
    const lengths = renewalLengthOptions(career, p);
    const standard = renewalTerms(p).years;
    const chosen = selectedLengths[p.id];
    const years = lengths.includes(chosen) ? chosen : lengths.includes(standard) ? standard : lengths[0];
    const term = early || years !== standard ? years : undefined;
    const terms = renewalTerms(p, term);
    const withClause = renewalTermsWithClause(p, term);
    const plain = lengths.length ? renewContract(career, p.id, term) : null;
    const clause = lengths.length ? renewContractWithClause(career, p.id, term) : null;
    const submitRenewal = (next: CareerState | null, action: (playerId: string, years?: number) => void) => {
      if (!next) return;
      press(p.id, renewRead(p.id, next), () => {
        if ((isUnpublished || term !== undefined) && onCommit) setSaveFailed(!onCommit(current => current === career ? next : null));
        else if (term === undefined) action(p.id);
        else action(p.id, term);
      });
    };
    return (
      <div key={p.id} id={'cm-deal-' + p.id} tabIndex={-1} aria-label={p.name + ' contract terms'}
        data-cm-final-year={isUnpublished || early ? undefined : p.id} data-cm-unpublished-deal={isUnpublished ? p.id : undefined}
        data-cm-early-renewal={early ? p.id : undefined}
        data-cm-deal-loan={loanClub.get(p.id)} className="py-1.5 border-b border-border/30 last:border-0">
        <div className="flex items-center gap-2">
          <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{p.position}</span>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-foreground truncate" title={p.name}>{p.name}</div>
            <div className="text-xs text-muted-foreground break-words">
              {p.age}y · {p.openingContract
                ? <><OpeningContractEnd player={p} /> · {gameWageText(p)}</>
                : <>{isRealPlayer(p) && <><span data-cm-deal-label>{career.openingContractTerms ? 'deal in this save' : "this game's deal"}</span>: </>}{p.wage ?? 0}k a week, {early ? `${p.contractYears} years left` : 'final year'}</>}
              {(p.releaseClause ?? 0) > 0 ? ` · clause ${money(p.releaseClause as number)}` : ''}{loanClub.has(p.id) ? ` · on loan at ${loanClub.get(p.id)}` : ''}
              <OpeningContractOption player={p} />
            </div>
          </div>
          <span className={cn('text-sm font-bold font-display', ratingTint(p.rating))}>{p.rating}</span>
        </div>
        {!lengths.length ? <p className="py-2 text-xs text-muted-foreground">
          {renewalBlock(career, p) ?? (p.age < 18 ? 'Under-18 deals are capped at three years.' : 'Already at the ten-year limit. Check again next season.')}
        </p> : <>
        <div className="mt-1">
          <ContractLengthPicker name={p.name} lengths={lengths} years={years} onChange={length => setSelectedLengths(current => ({ ...current, [p.id]: length }))} />
          {early && <p className="text-[11px] text-muted-foreground">
            {p.contractYears} years left. Signing for {years} years adds {years - p.contractYears!} {years - p.contractYears! === 1 ? 'year' : 'years'}.
          </p>}
        </div>
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          <div className="min-w-0">
            <button
              onClick={() => submitRenewal(plain, onRenew)}
              disabled={!plain}
              title={plain ? `${terms.years} years at ${terms.wage}k a week, ${money(terms.fee)} to sign. No clause; deletes any he carries.` : undefined}
              className={cn('w-full min-h-11 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all',
                plain ? 'bg-primary text-primary-foreground hover:opacity-90' : 'bg-secondary text-muted-foreground cursor-not-allowed')}
            >
              {early ? 'Extend' : 'Renew'} · {terms.wage}k/w · {money(terms.fee)}
            </button>
            {forecast(p, 'plain', terms, plain)}
          </div>
          <div className="min-w-0">
            <button
              onClick={() => submitRenewal(clause, onRenewWithClause)}
              disabled={!clause}
              title={clause
                ? `${withClause.years} years at only ${withClause.wage}k a week, ${money(withClause.fee)} to sign, but a ${money(withClause.clause)} release clause any club can pay. It cannot be rejected or blocked.`
                : undefined}
              className={cn('w-full min-h-11 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all border',
                clause ? 'border-gold/60 bg-gold/10 text-foreground hover:border-gold' : 'border-border bg-secondary text-muted-foreground cursor-not-allowed')}
            >
              +Clause · {withClause.wage}k/w · exit {money(withClause.clause)}
            </button>
            {forecast(p, 'clause', withClause, clause)}
          </div>
        </div>
        {onCommit && <RelegationRenewalOffer career={career} player={p} years={term} onSign={() => {
          const next = renewContractWithRelegationTerms(career, p.id, term);
          if (!next) return false;
          let saved = false;
          press(p.id, renewRead(p.id, next), () => { saved = onCommit(current => current === career ? next : null); });
          if (saved) signedRider.current = p.id;
          return saved;
        }} />}
        </>}
      </div>
    );
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-3 md:p-4 space-y-2" data-contracts-desk tabIndex={-1} role="region" aria-label="Contracts">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground uppercase tracking-wider">📝 Contracts</div>
        <div className={cn('text-[10px] font-bold', over ? 'text-red-400' : 'text-emerald-400')}>
          {bill}k of {cap}k a week
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all motion-reduce:transition-none', over ? 'bg-red-500' : pct > 88 ? 'bg-yellow-500' : 'bg-emerald-500')}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      {over && (
        <p className="text-[10px] text-red-400">
          You are {pct - 100} percent over the wage budget. The board notice every week you stay there.
        </p>
      )}
      {saveFailed && <p role="alert" className="text-xs text-destructive">The renewal could not be saved. Reopen the current club slot and try again.</p>}
      {deskHasReal && (
        <p data-cm-deal-note="desk" className="text-xs text-muted-foreground">
          {career.openingContractTerms
            ? 'Published opening terms are marked. The wages below are game estimates.'
            : "A real player's wage and years left here are this game's numbers, not his real contract."}
        </p>
      )}

      <LoanPermit career={career} />
      <ContractCalendar career={career} owned={owned} loanClub={loanClub} onReview={player => {
        setConfirmId(null);
        if (player.openingContract?.status === 'undisclosed') {
          setUnpublishedPage(Math.floor(unpublished.indexOf(player) / SHOWN));
        } else if ((player.contractYears ?? 0) > 1) setEarlyId(player.id);
        else setAllExpiring(true);
        setReviewId(player.id);
      }} />
      {onCommit && <VeteranTalks career={career} onCommit={onCommit} />}
      <RetirementRegister career={career} />
      {earlyPlayers.length > 0 && (
        <div className="border-t border-border/40 pt-2">
          <p className="mb-1 text-xs leading-relaxed text-muted-foreground">
            Renew in any week, including while your player is out on loan. Adults can sign for up to 10 years. Under-18s can sign for up to three.
          </p>
          <label className="flex flex-wrap items-center gap-2 text-xs font-bold">
            Extend a contract early
            <span className="relative inline-flex min-w-0 max-w-full items-center">
              <select value={earlyPlayer?.id ?? ''} onChange={event => setEarlyId(event.target.value)}
                className="min-h-11 min-w-0 max-w-full appearance-none rounded-md border border-border bg-card pl-2 pr-7 text-xs text-foreground">
                <option value="">Choose a player</option>
                {earlyPlayers.map(p => <option key={p.id} value={p.id}>{p.name} · {p.contractYears} years left{loanClub.has(p.id) ? ' · on loan' : ''}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4 text-foreground" />
            </span>
          </label>
          {earlyPlayer && row(earlyPlayer, true)}
        </div>
      )}

      {career.mainzDeal && ['Mainz', 'Getafe'].includes(career.clubName) && (
        <section aria-label="Eugen Polanski deal" className="space-y-2 rounded-xl border border-border p-3 text-xs">
          <h3 className="font-semibold">Eugen Polanski</h3>
          <p aria-live="polite" className="leading-relaxed">
            {career.mainzDeal === 'completed'
              ? `Mainz paid Getafe ${money(mainzFee)} on 5 November. Polanski signed through June 2014.`
              : career.mainzDeal === 'unfunded' ? 'Mainz couldn’t cover the fee. His loan runs until 30 June.'
              : career.mainzDeal === 'declined' ? 'The deal is off. His loan at Mainz runs until 30 June.'
              : `On 5 November, Mainz will pay Getafe ${money(mainzFee)} to keep Polanski through June 2014.`}
          </p>
          <p className="text-muted-foreground">The clubs kept the fee private. We used an estimate.</p>
          {career.mainzDeal === 'scheduled' && career.clubName === 'Mainz' && career.budget < mainzFee && (
            <p role="status" className="text-amber-400">You need {money(mainzFee)} in your budget by then or the loan runs to June.</p>
          )}
          {onCommit && canChangeMainzDeal(career) && (
            <button type="button" className="min-h-11 rounded-lg bg-secondary px-3 font-semibold text-secondary-foreground"
              onClick={() => setExchangeFailed(!onCommit(current => current === career
                ? setMainzDeal(current, career.mainzDeal === 'declined') : null))}>
              {career.mainzDeal === 'declined' ? 'Restore Polanski deal' : 'Call off Polanski deal'}
            </button>
          )}
          {exchangeFailed && <p role="alert" className="text-destructive">Couldn’t save that change. Reopen your club and try again.</p>}
        </section>
      )}

      {career.bariExchange && ['Bari', 'Chievo Verona'].includes(career.clubName) && (
        <section aria-label="January midfield loans" className="space-y-2 rounded-xl border border-border p-3 text-xs">
          <h3 className="font-semibold">January midfield loans</h3>
          <p aria-live="polite" className="leading-relaxed">
            {career.bariExchange === 'completed'
              ? 'Pulzetti is at Chievo and Bentivoglio is at Bari. Both loans end in June.'
              : career.bariExchange === 'cancelled' ? 'The swap fell through. Pulzetti stays at Bari.'
              : career.bariExchange === 'declined' ? 'You called off the swap. Pulzetti stays at Bari.'
              : 'On 25 January, Pulzetti will join Chievo if Bentivoglio can go on loan to Bari. Both loans run to June.'}
          </p>
          <p className="text-muted-foreground">Livorno still own Pulzetti. No option prices are on record.</p>
          {onCommit && canChangeBariExchange(career) && (
            <button type="button" className="min-h-11 rounded-lg bg-secondary px-3 font-semibold text-secondary-foreground"
              onClick={() => setExchangeFailed(!onCommit(current => current === career
                ? setBariExchange(current, career.bariExchange === 'declined') : null))}>
              {career.bariExchange === 'declined' ? 'Restore the swap' : 'Call off the swap'}
            </button>
          )}
          {exchangeFailed && <p role="alert" className="text-destructive">Couldn’t save that change. Reopen your club and try again.</p>}
        </section>
      )}

      {career.trevisoKeepers && ['Treviso', 'Lazio', 'Udinese'].includes(career.clubName) && (
        <section aria-label="January keeper loans" className="space-y-2 rounded-xl border border-border p-3 text-xs">
          <h3 className="font-semibold">January keeper loans</h3>
          <p aria-live="polite" className="leading-relaxed">
            {career.trevisoKeepers === 'completed'
              ? 'Handanović is at Lazio and Sereni is at Treviso. Both loans end in June.'
              : career.trevisoKeepers === 'cancelled' ? 'The deal fell through. Handanović stays at Treviso.'
              : career.trevisoKeepers === 'declined' ? 'You called off the deal. Handanović stays at Treviso.'
              : 'On 30 January, Handanović will move from Treviso to Lazio if Sereni can go the other way. Both loans run to June.'}
          </p>
          <p className="text-muted-foreground">Udinese still own Handanović. No transfer fees.</p>
          {onCommit && canChangeKeeperExchange05(career) && (
            <button type="button" className="min-h-11 rounded-lg bg-secondary px-3 font-semibold text-secondary-foreground"
              onClick={() => setExchangeFailed(!onCommit(current => current === career
                ? setKeeperExchange05(current, career.trevisoKeepers === 'declined') : null))}>
              {career.trevisoKeepers === 'declined' ? 'Restore the deal' : 'Call off the deal'}
            </button>
          )}
          {exchangeFailed && <p role="alert" className="text-destructive">Couldn’t save that change. Reopen your club and try again.</p>}
        </section>
      )}

      {openingLoans.map(({ player, parent, borrower }) => (
        <div key={player.id} data-cm-opening-loan={player.id} className="min-w-0 border-b border-border/40 py-1.5 text-xs break-words">
          <div className="font-medium">{player.name}</div>
          <div className="text-muted-foreground">
            <span className="block">{loanLabel(player, parent, borrower)}</span>
            <span className="block"><OpeningContractEnd player={player} parent={parent} /></span>
            <OpeningLoanTerms player={player} />
            <span className="block">{gameWageText(player)}</span>
          </div>
        </div>
      ))}

      {expiring.length === 0 ? (
        <p className="text-[10px] text-muted-foreground">
          {unpublished.length ? 'No confirmed deals end this summer. Check unpublished deals below.' :
            'Nobody is in the last year of his deal. Nothing needs signing today.'}
        </p>
      ) : (
        <>
          <div className="text-[10px] text-gold uppercase tracking-wider font-bold pt-1">
            ⏳ Final year ({expiring.length})
          </div>
          {/* Round 1325: no box scrolling inside the card, which cut the second
              row in half on a phone. Three rows sit whole in the page, and the
              rest come in under them on a press, where the button was. */}
          <div data-cm-final-year-list>
            {(allExpiring ? expiring : expiring.slice(0, SHOWN)).map(p => row(p))}
            {!allExpiring && expiring.length > SHOWN && (
              <ShowTheOther n={expiring.length - SHOWN} what=" in their final year" onShow={() => setAllExpiring(true)} />
            )}
          </div>
          <p className="text-[9px] text-muted-foreground">
            Let a deal run out and he leaves in the summer for nothing. The clause deal pays him 12 percent
            less, and the price is an exit door at 1.5x his value today that any club can walk through.
          </p>
        </>
      )}

      {unpublished.length > 0 && (
        <div className="border-t border-border/40 pt-1.5">
          <button type="button" data-cm-unpublished-toggle aria-expanded={unpublishedPage !== null} aria-controls="cm-unpublished-deals"
            className="min-h-11 w-full rounded-lg border border-border bg-secondary/40 px-3 text-left text-xs font-bold text-foreground hover:border-primary"
            onClick={() => setUnpublishedPage(unpublishedPage === null ? 0 : null)}>
            Unpublished deals ({unpublished.length})
          </button>
          {unpublishedPage !== null && (
            <div id="cm-unpublished-deals" className="pt-1.5">
              <p className="text-xs text-muted-foreground">These opening deals have no published end date. You can offer a new deal now or leave them as they are.</p>
              {unpublished.slice(unpublishedStart, unpublishedStart + SHOWN).map(p => row(p))}
              {lastUnpublishedPage > 0 && (
                <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                  <button type="button" aria-label="Previous unpublished deals" disabled={currentUnpublishedPage === 0}
                    className="min-h-11 px-2 font-bold text-foreground disabled:opacity-40"
                    onClick={() => setUnpublishedPage(currentUnpublishedPage - 1)}>Previous</button>
                  <span>{unpublishedStart + 1} to {Math.min(unpublishedStart + SHOWN, unpublished.length)} of {unpublished.length}</span>
                  <button type="button" aria-label="Next unpublished deals" disabled={currentUnpublishedPage === lastUnpublishedPage}
                    className="min-h-11 px-2 font-bold text-foreground disabled:opacity-40"
                    onClick={() => setUnpublishedPage(currentUnpublishedPage + 1)}>Next</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <RelegationTermsList career={career} />
      {claused.length > 0 && (
        <>
          <div className="text-[10px] uppercase tracking-wider font-bold pt-1 text-muted-foreground">
            🔓 Release clauses you have granted ({claused.length})
          </div>
          <div data-contract-clauses>
          {(allClaused ? claused : claused.slice(0, SHOWN)).map(p => {
            const ratio = sellValue(p) / (p.releaseClause as number);
            const terms = renewalTerms(p);
            const removal = renewContract(career, p.id);
            const affordable = !!removal;
            return (
              <div key={p.id} className="py-1 border-b border-border/30 last:border-0">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-foreground truncate" title={p.name}>{p.name}</div>
                    <div className={cn('text-[9px]', ratio >= 1 ? 'text-red-400 font-bold' : 'text-muted-foreground')}>
                      clause {money(p.releaseClause as number)} · worth {money(sellValue(p))}{ratio >= 1 ? ' · A BARGAIN, clubs will pay this' : ''}
                    </div>
                  </div>
                  <button
                    onClick={() => press(p.id, renewRead(p.id, removal), () => onRenew(p.id))}
                    disabled={!affordable}
                    title={affordable
                      ? `A plain renewal deletes the clause: ${terms.years} years at ${terms.wage}k a week, ${money(terms.fee)} to sign.`
                      : renewalBlock(career, p) ?? `Deleting the clause means a full renewal, and you cannot afford the ${money(terms.fee)} fee`}
                    className={cn('shrink-0 min-h-11 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all',
                      affordable ? 'bg-primary text-primary-foreground hover:opacity-90' : 'bg-secondary text-muted-foreground cursor-not-allowed')}
                  >
                    Remove · {money(terms.fee)}
                  </button>
                </div>
                {forecast(p, 'remove', terms, removal)}
              </div>
            );
          })}
          {!allClaused && claused.length > SHOWN && (
            <ShowTheOther n={claused.length - SHOWN} what="" onShow={() => setAllClaused(true)} />
          )}
          </div>
        </>
      )}

      {/* Round 619: what you still owe men you let go. It sits with the wage
          bill because it IS the wage bill: the cap, the weekly charge and the
          season projection all read the same number, and a manager who has
          released three players has to see why the wage line has not fallen. */}
      {severanceBill(career) > 0 && (
        <div className="mt-3 pt-2 border-t border-border/40">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
            Still paying {severanceBill(career)}k a week
          </div>
          {/* Keyed by position as well as name: a man released, signed back
              later and released again owes two settlements under one name. */}
          {(career.severance ?? []).map((r, i) => (
            <div key={`${r.name}-${i}`} className="flex justify-between text-[10px] text-muted-foreground py-0.5">
              <span className="truncate" title={r.name}>{r.name}</span>
              <span className="shrink-0 tabular-nums">{r.weekly}k for {r.weeksLeft} more week{r.weeksLeft === 1 ? '' : 's'}</span>
            </div>
          ))}
        </div>
      )}

      {/* Round 619: ending a deal early. The settlement is quoted before you
          agree to it, because the whole design rests on that cost being visible
          rather than discovered afterwards. */}
      {onRelease && (
        <div className="mt-3 pt-2 border-t border-border/40">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Let somebody go</div>
          <div className="text-[9px] text-muted-foreground mb-1.5">
            You keep paying half his wage until his deal would have run out, capped at two seasons, and it counts
            against the cap the whole time.
          </div>
          <div className="max-h-80 overflow-y-auto">
            {releasable.map(p => {
              const sev = severanceFor(career, p);
              /* Round 619 review: the engine's own refusal, so a button is
                 never live when pressing it would do nothing. */
              const block = releaseBlock(career, p);
              /* Two taps, and the second one is only offered once the whole
                 cost is on screen. A release cannot be undone and the save is
                 written the moment it happens. */
              const confirming = confirmId === p.id && !block;
              return (
                <div key={p.id} data-cm-release-row={p.id} className="py-1 border-b border-border/30 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-foreground truncate" title={p.name}>{p.name}</div>
                      <div className="text-xs text-muted-foreground break-words">
                        {p.rating} rated{p.openingContract
                          ? <> · <OpeningContractEnd player={p} /> · {gameWageText(p)}</>
                          : <>, {isRealPlayer(p) && <><span data-cm-deal-label>{career.openingContractTerms ? 'deal in this save' : "this game's deal"}</span>: </>}{p.wage ?? 0}k a week, {p.contractYears ?? 0} year{(p.contractYears ?? 0) === 1 ? '' : 's'} left</>}
                        <OpeningContractOption player={p} />
                      </div>
                    </div>
                    <button
                      data-release-id={p.id}
                      onClick={() => setConfirmId(confirming ? null : p.id)}
                      disabled={!!block}
                      title={block ? RELEASE_BLOCK_COPY[block].title : `Settle at ${sev.weekly}k a week for ${sev.weeksLeft} weeks`}
                      className={cn('shrink-0 max-w-[55%] min-h-11 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all',
                        block ? 'bg-secondary text-muted-foreground cursor-not-allowed'
                          : confirming ? 'bg-secondary text-foreground'
                            : 'bg-secondary text-muted-foreground hover:bg-destructive hover:text-destructive-foreground')}
                    >
                      {block ? RELEASE_BLOCK_COPY[block].face : confirming ? 'Cancel' : `Release, ${sev.weekly}k x ${sev.weeksLeft}`}
                    </button>
                  </div>
                  {confirming && (
                    <div className="mt-1.5 rounded-lg border border-destructive/50 bg-destructive/10 p-2 space-y-1.5" data-release-confirm>
                      <p className="text-[10px] text-foreground">
                        You pay him {sev.weekly}k a week for {sev.weeksLeft} more week{sev.weeksLeft === 1 ? '' : 's'}, {money((sev.weekly * sev.weeksLeft) / 1000)} in all,
                        and it counts against your wage cap until it is paid. The whole dressing room takes a morale hit,
                        and you can never sign him again.
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => { press(p.id, releaseRead(p.id), () => onRelease(p.id)); setConfirmId(null); }}
                          className="flex-1 min-h-11 px-2 py-1.5 rounded-lg text-xs font-bold bg-destructive text-destructive-foreground hover:opacity-90 transition-all"
                        >
                          Release him
                        </button>
                        <button
                          onClick={() => setConfirmId(null)}
                          className="flex-1 min-h-11 px-2 py-1.5 rounded-lg text-xs font-bold bg-secondary text-foreground hover:opacity-90 transition-all"
                        >
                          Keep him
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FreeAgentPool career={career} onCommit={onCommit} onSignFreeAgent={onSignFreeAgent ? (name, years) => press(name, signRead(name, years), () =>
        years === undefined ? onSignFreeAgent(name) : onSignFreeAgent(name, years)) : undefined} />

      {/* Round 982: last on purpose, so the line sticks to the foot of the
          screen while the card runs on below it, and the style tag adds no
          gap to the stack. */}
      <CelebrationStyles />
      <DeskCueLine cue={cue} testId="cm-contracts-cue" />
    </div>
  );
}

export default ContractsCard;
