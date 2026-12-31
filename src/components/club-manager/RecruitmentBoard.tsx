import { marketTerms, releasedTarget, termLabel, timingCheck, type MarketTerm } from '@/lib/clubManagerContractWatch';
import { contactClub, reviewExpiry, reviewedTerm, summerContact } from '@/lib/clubManagerSummerContact';
import { TransferWindowPlan } from './TransferWindowPlan';
import { useEffect, useMemo, useRef, useState } from 'react';
import { moneyIn, transferApproach, worldYear, freeAgentBlock, freeAgentRefusal, freeAgentTerms, type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import {
  addRecruitment, BRIEF_JOBS, removeRecruitment, recruitmentOf, recruitmentKey, resolveRecruitmentTarget, reportTerms, validBrief, RECRUITMENT_LIMIT,
  type RecruitmentCommit, type RecruitmentPick, type RecruitmentTarget,
} from '@/lib/clubManagerRecruitment';
import { RecruitmentBriefDesk } from './RecruitmentBriefDesk';
import { SuccessionDesk } from './SuccessionDesk';

interface Props {
  career: CareerState;
  market: MarketPlayer[];
  initial?: RecruitmentPick;
  onCommit: RecruitmentCommit;
  onBack: () => void;
  onFind: (player: MarketPlayer) => void;
  onFree?: (name: string) => void;
}
const button = 'min-h-11 min-w-11 rounded-lg border border-border px-3 py-2 text-sm font-bold break-words';
function ContractWatch({ career, term, player, target, commit, market }: {
  market: MarketPlayer[];
  career: CareerState; term: MarketTerm; player: MarketPlayer; target: RecruitmentTarget; commit: RecruitmentCommit;
}) {
  const [failed, setFailed] = useState(false);
  const checked = reviewedTerm(career, target, player, term);
  const contact = summerContact(career, target, player, term, market);
  const read = () => setFailed(!commit(c => c === career ? reviewExpiry(c, target) : null));
  const write = (step: 'ask' | 'notify') => {
    setFailed(!commit(c => c === career ? contactClub(c, target, step) : null));
  };
  const action = 'min-h-11 rounded-lg border border-primary/60 px-3 py-2 text-primary font-semibold';
  const timing = timingCheck(career, checked);
  const offer = transferApproach(career, player);
  const bid = career.transferWindow !== null && !offer.refusal;
  const quote = offer.refusal ? null : reportTerms(player, career);
  const cash = moneyIn(career);
  const left = term.endYear - worldYear(career);
  return <section aria-label="Contract watch" className="space-y-2 rounded-lg border border-border p-3 text-xs leading-relaxed">
    <p className="font-bold text-primary">{termLabel(checked)}{!term.option && ' · ' + (left === 1 ? 'Final year' : left + ' years left')}</p>
    {quote && <p>Buy at today’s ask and you’d spend {cash(quote.upfront)} up front, including the signing bonus.
      {quote.upfront > career.budget && ' That’s above your current budget.'}</p>}
    {term.source !== 'option' && <p>{left === 1 ? 'Wait for summer and he could renew or retire. If he becomes a free agent, check back here for his terms.'
      : 'His club can renew or sell him before this deal ends.'}</p>}
    {timing && (!contact || contact.step === 'ask') && <p>{timing}</p>}
    {term.reportEnd && !checked.exactEnd && !target.contact && <button className={action} onClick={read}>Check contract report</button>}
    {target.contact && !contact && <p>Your earlier talks are on hold. Check his current deal before trying again.</p>}
    {contact && <div className="space-y-2 border-t border-border pt-2">
      <p className="font-semibold">Summer talks</p>
      {contact.step === 'ask' && <>
        <p>Ask {player.club} if you can talk about July. They can say no if he’s a key player or they lack cover.</p>
        <button className={action} onClick={() => write('ask')}>Ask for written permission</button>
      </>}
      {contact.step === 'refused' && <p>Permission refused on {contact.asked}. {player.club} want to keep him.</p>}
      {contact.step === 'withdrawn' && <p role="status">{player.club} withdrew permission after losing cover at {player.position}.
        {contact.date && ' Your earlier notice no longer covers these talks.'}</p>}
      {(contact.step === 'notify' || contact.step === 'notified') && contact.remaining === 1 &&
        <p>Only one other {player.position} fits the role. If he leaves, {player.club} will call off talks.</p>}
      {contact.step === 'notify' && <>
        <p>Permission granted on {contact.asked}. Give {player.club} written notice before you talk to his agent.</p>
        {!offer.refusal && <button className={action} onClick={() => write('notify')}>Send written notice</button>}
      </>}
      {contact.step === 'notified' && <>
        <p>Permission granted on {contact.asked}. Notice sent on {contact.date}.</p>
        {quote && <p>For July, his agent wants around {cash(quote.wage / 1000)} a week for {quote.years} years plus {cash(quote.bonus)} to sign. He can still renew. No deal has been signed.</p>}
      </>}
    </div>}
    {bid && (term.source === 'option' || contact?.step === 'withdrawn' || contact?.step === 'refused') &&
      <p>You can still make an ordinary transfer bid.</p>}
    {failed && <p role="alert">Couldn’t save that step. Check the deal and try again.</p>}
    <p className="text-muted-foreground">{target.contact
      ? `He’s still with ${player.club}. No money set aside.`
      : 'Saving him tracks the deal. It won’t contact him or set aside money.'}</p>
  </section>;
}

export function RecruitmentBoard({ career, market, initial, onCommit, onBack, onFind, onFree }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [successionOpen, setSuccessionOpen] = useState(false);
  const successionButton = useRef<HTMLButtonElement>(null);
  const briefButton = useRef<HTMLButtonElement>(null);
  const root = useRevealScroll<HTMLElement>(help ? 'recruitment-help' : selected ?? 'recruitment', { skipFirst: false });
  const heading = useRef<HTMLHeadingElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const tileButtons = useRef(new Map<string, HTMLButtonElement>());
  const attempted = useRef<RecruitmentPick>();
  const helpButton = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const saved = recruitmentOf(career), targets = saved?.targets ?? [];
  const selectedTarget = targets.find(target => recruitmentKey(target) === selected);
  const terms = useMemo(() => targets.length ? marketTerms(career, market) : new Map<MarketPlayer, MarketTerm>(),
    [career, market, targets.length]);
  const overview = targets.length > 1 && !selectedTarget;
  const showing = targets.length === 1 ? targets : selectedTarget ? [selectedTarget] : [];
  const cash = moneyIn(career), closed = career.transferWindow === null;
  useEffect(() => { if (selectedTarget) detailHeading.current?.focus({ preventScroll: true }); }, [selectedTarget]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!initial || attempted.current === initial) return;
    attempted.current = initial;
    /* Release BS fix: a full list refuses the save, and the board says so rather than blaming the save */
    const full = (recruitmentOf(initial.career)?.targets.length ?? 0) >= RECRUITMENT_LIMIT;
    const ok = onCommit(current => current === initial.career ? addRecruitment(current, initial.player) : null);
    setMessage(ok ? 'Target saved.' : full ? `Your shortlist is full: ${RECRUITMENT_LIMIT} of ${RECRUITMENT_LIMIT}. Remove a target to save another.` : 'Could not save this target. Check the save notice and try again.');
  }, [initial, onCommit]);
  const remove = (target: RecruitmentTarget) => {
    const ok = onCommit(current => current === career ? removeRecruitment(current, target) : null);
    setMessage(ok ? 'Target removed.' : 'Could not remove this target. Check the save notice and try again.');
    if (ok) { setSelected(null); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); }
  };
  if (successionOpen) return <SuccessionDesk career={career} market={market} onCommit={onCommit} onBack={() => {
    setSuccessionOpen(false);
    requestAnimationFrame(() => successionButton.current?.focus({ preventScroll: true }));
  }} />;
  if (briefOpen) return <RecruitmentBriefDesk career={career} market={market} onCommit={onCommit} onBack={() => {
    setBriefOpen(false);
    setMessage('');
    requestAnimationFrame(() => briefButton.current?.focus({ preventScroll: true }));
  }} />;
  return (
    <section ref={root} aria-labelledby="cm-recruitment-title" className="min-w-0 space-y-3">
      <div className="flex items-start justify-between gap-2">
        {/* Release BS fix: the header buttons keep their own width, so Back never breaks inside the word */}
        <button className={button + " shrink-0"} onClick={() => {
          if (help) { setHelp(false); requestAnimationFrame(() => helpButton.current?.focus({ preventScroll: true })); }
          else if (selectedTarget && targets.length > 1) {
            const key = recruitmentKey(selectedTarget);
            setSelected(null);
            requestAnimationFrame(() => tileButtons.current.get(key)?.focus({ preventScroll: true }));
          } else onBack();
        }}>Back</button>
        <div className="min-w-0 text-center">
          <h3 ref={heading} tabIndex={-1} id="cm-recruitment-title" className="text-lg font-black break-words">Recruitment shortlist</h3>
          <p className="text-xs text-muted-foreground">{targets.length}/{RECRUITMENT_LIMIT} saved for this club</p>
        </div>
        <button ref={helpButton} className={button + " shrink-0"} aria-label="Recruitment shortlist help" aria-expanded={help} onClick={() => setHelp(v => !v)}>?</button>
      </div>
      <p className="text-sm text-muted-foreground">Current asking prices and game ratings. Saving a target spends nothing and makes no approach.</p>
      {help ? (
        <div className="rounded-xl border border-border p-3 space-y-2 text-sm">
          <h4 className="font-bold">Keep a few options</h4>
          <p>Save up to 12 players from Buy. Open this list between windows to compare their current asking price, age, rating and primary position with your current squad.</p>
          <p>For example, save two centre-backs, compare their current numbers, then use Find in Buy when the window opens. Any talks and payment happen on the ordinary Buy desk.</p>
          <p>Open Recruitment brief to ask for a first-team challenger, affordable cover or an under-21 successor. Choose a position and a spending limit, then compare the scouts' picks.</p>
          <p>Older records can become unavailable after a club move. If a player cannot be matched safely, the entry stays here so you can remove it.</p>
          <p>The list belongs to this club and this saved world. Remove clears an entry. Nothing here promises minutes, growth, a transfer or a future price.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <button ref={briefButton} className={button + ' w-full'} onClick={() => setBriefOpen(true)}>Recruitment brief</button>
          <button ref={successionButton} className={button + ' w-full'} onClick={() => setSuccessionOpen(true)}>Squad succession</button>
          {closed && <p className="text-sm text-muted-foreground">The transfer window is shut. You can compare and remove targets; Find in Buy returns when it opens.</p>}
          {!targets.length && <p className="rounded-xl border border-border p-3 text-sm">No saved targets for this club and world. Use Save beside a player on Buy.</p>}
          {targets.length > 0 && !selectedTarget && <TransferWindowPlan career={career} market={market} onFind={onFind} />}
          {overview ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {targets.map(target => {
              const key = recruitmentKey(target), player = resolveRecruitmentTarget(career, target, market);
              const name = player?.name ?? target.name;
              const term = player && terms.get(player);
              const free = !player && releasedTarget(career, target);
              return <button key={key} aria-label={`View ${name}`} className="min-h-20 min-w-0 rounded-xl border border-border bg-card p-3 text-left"
                ref={node => { if (node) tileButtons.current.set(key, node); else tileButtons.current.delete(key); }}
                onClick={() => setSelected(key)}>
                <span className="block font-bold text-sm break-words">{name}</span>
                <span className="block text-xs text-muted-foreground break-words">{free ? 'Free agent' : player?.club ?? target.club} · {player?.position ?? target.position}</span>
                {term && <span className="block text-xs font-semibold text-primary">{term.endYear === worldYear(career) + 1
                  ? 'Final year' : 'Ends ' + term.endYear}</span>}
              </button>;
            })}
          </div> : showing.map(target => {
            const player = resolveRecruitmentTarget(career, target, market);
            const term = player && terms.get(player);
            const free = !player && releasedTarget(career, target);
            const quote = free && freeAgentTerms(free, career);
            const block = free && freeAgentBlock(career, free);
            const approach = player && transferApproach(career, player);
            const peers = player ? [...career.squad].filter(p => p.position === player.position)
              .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)).slice(0, 3) : [];
            const name = player?.name ?? target.name;
            return (
              <article key={recruitmentKey(target)} aria-label={name} className="min-w-0 rounded-xl border border-border bg-card p-3 space-y-3">
                <h4 ref={detailHeading} tabIndex={-1} className="font-bold break-words">{name}</h4>
                {validBrief(target.fromBrief) && <p className="text-sm">Scouted for {target.fromBrief.position} · {BRIEF_JOBS[target.fromBrief.job]} · {target.fromBrief.budgetShare}% of the transfer kitty.</p>}
                {player && approach ? <>
                  <p className="text-xs text-muted-foreground break-words">{player.club}{player.generated ? ' · MADE UP' : ''}</p>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                    {[['Asking price', approach.refusal ? 'No ordinary sale' : cash(approach.askingFee)], ['Age', `${player.age}y`], ['Game rating', String(player.rating)], ['Primary position', player.position]].map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-lg bg-secondary/30 p-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-bold break-words">{value}</dd></div>
                    ))}
                  </dl>
                  {term && <ContractWatch career={career} market={market} term={term} player={player} target={target} commit={onCommit} />}
                  {player.joinedThisSeason && <p className="text-xs text-muted-foreground">Joined this club this season. The ordinary Buy desk keeps its sale restrictions.</p>}
                  {approach.refusal ? <p className="text-xs text-muted-foreground">{approach.refusal}</p> : <>
                    <p className="text-xs text-muted-foreground">{approach.attitude}. {approach.wageReason}</p>
                    {approach.sellerReason && <p className="text-xs text-muted-foreground">{approach.sellerReason}</p>}
                    {validBrief(target.fromBrief) && <p className="text-sm">Estimated commitment at current asking terms {cash(reportTerms(player, career).total)}, including the fee, signing bonus and wages.</p>}
                  </>}
                  <div className="text-xs space-y-1">
                    <p className="text-muted-foreground">Highest-rated current players at {player.position}, up to 3:</p>
                    {peers.length ? peers.map(p => <p key={p.id} className="break-words">{p.name} · {p.age}y · {p.rating} · {p.position}</p>) : <p>No current player at this primary position.</p>}
                  </div>
                </> : free && quote ? <div className="space-y-2 text-sm">
                  <p className="font-bold text-primary">Free agent · {free.position}</p>
                  {free.rivalExit && <p>Released by {free.rivalExit.club}.</p>}
                  {block === 'notInterested' ? <p>{freeAgentRefusal(career, free).title}</p>
                    : block === 'releasedByYou' ? <p>You let him go. He won’t sign for you again.</p>
                    : <><p>No transfer fee. Current ask is {cash(quote.fee)} to sign and {cash(quote.wage / 1000)} a week
                      for {quote.years} {quote.years === 1 ? 'year' : 'years'}.</p>
                      <p>{block ? 'Check the hold on this deal in Free agents.' : 'You can sign him on these terms.'}</p></>}
                </div> : <p className="text-sm text-muted-foreground">Unavailable in the current market. This entry stays here so you can remove it.</p>}
                <div className="grid grid-cols-2 gap-2">
                  {free && onFree ? <button className={button} onClick={() => onFree(free.name)}>View free agent</button>
                    : <button className={button} disabled={!player || closed} aria-label={`Find ${name} in Buy`} onClick={() => { if (player && !closed) onFind(player); }}>Find in Buy</button>}
                  <button className={button} aria-label={`Remove ${name}`} onClick={() => remove(target)}>Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p aria-live="polite" className="text-sm break-words">{message}</p>
    </section>
  );
}
