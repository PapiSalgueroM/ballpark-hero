import { afterClubManagerSave, type ClubManagerSaveResult } from '@/lib/clubManagerSaveResult';
import { useId, useState } from 'react';
import { activeRelegationExit, incomingBidRegistrationRefusal, moneyIn, ownedRelegationTerms, relegationRenewalLocked, relegationRenewalTerms, squadDepartureRefusal, type CareerState, type CMPlayer } from '@/lib/clubManager';

export function RelegationRenewalOffer({ career, player, onSign }: {
  career: CareerState;
  player: CMPlayer;
  onSign: () => ClubManagerSaveResult;
}) {
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState(false);
  const detailId = useId();
  const terms = relegationRenewalTerms(career, player.id);
  if (!terms) return null;
  const money = moneyIn(career);
  const canAfford = career.budget >= terms.fee;
  return (
    <div className="mt-1.5 rounded-lg border border-border bg-card">
      <button type="button" data-cm-rider-offer={player.id} aria-expanded={open} aria-controls={detailId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-bold text-foreground hover:bg-secondary">
        <span>Compare relegation terms</span><span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <div id={detailId} hidden={!open} className="space-y-2 border-t border-border px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
        <p><strong className="text-foreground">{terms.years} years at {terms.wage}k a week.</strong> Pay {money(terms.fee)} today.
          {' '}{canAfford ? `That leaves ${money(career.budget - terms.fee)} to spend.` : `You need ${money(terms.fee - career.budget)} more to sign.`}</p>
        <p>If you stay up, pay {terms.wage}k a week. If you go down during this deal, the wage falls to <strong className="text-foreground">{terms.relegatedWage}k
          a week</strong> at the start of the next season.</p>
        <p>In return, a club that can register him and pay <strong className="text-foreground">{money(terms.exitFee)}</strong> can trigger a move that summer.
          Your last keeper and minimum squad are protected. The exit closes on deadline day. If the player stays, the lower wage continues.</p>
        <button type="button" data-cm-rider-sign={player.id} disabled={!canAfford}
          onClick={() => afterClubManagerSave(onSign(), saved => setRefused(!saved))}
          className="min-h-11 w-full rounded-lg bg-primary px-2 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
          Sign relegation terms · {money(terms.fee)}
        </button>
        <p aria-live="polite">{refused ? 'These terms could not be saved. Reopen your current club slot to check the deal.' : ''}</p>
      </div>
    </div>
  );
}

export function RelegationTermsList({ career }: { career: CareerState }) {
  const owned = [...career.squad, ...(career.loanedOut ?? []).map(loan => loan.player)];
  const records = owned.flatMap(player => {
    const terms = ownedRelegationTerms(career, player);
    return terms ? [{ player, terms }] : [];
  });
  if (!records.length) return null;
  const money = moneyIn(career);
  return (
    <section aria-label="Signed relegation terms" className="space-y-1.5 border-t border-border/40 pt-2">
      <h3 className="text-xs font-bold text-foreground">Signed relegation terms</h3>
      <p className="text-xs text-muted-foreground">These are the deals you signed in this save.</p>
      {records.map(({ player: p, terms }) => {
        const open = activeRelegationExit(career, p) !== null;
        const state = open ? 'open' : terms.activatedSeason === undefined ? 'armed' : 'spent';
        const loan = (career.loanedOut ?? []).find(l => l.player.id === p.id);
        const bid = open && career.incomingBids?.find(b => b.playerId === p.id && b.relegationExit);
        const protection = open && !loan ? squadDepartureRefusal(career, p, true) ?? (bid ? incomingBidRegistrationRefusal(career, bid, p) : null) : null;
        const sale = loan ? 'He must be back from loan before a club can buy him.' : protection ?? (bid
          ? `${bid.club} have met the fee. Agree the move in Transfers or it goes through on deadline day.`
          : 'A club with room to register him and enough money to pay the fee can trigger a sale.');
        return (
          <div key={p.id} id={`cm-relegation-terms-${p.id}`} tabIndex={-1} data-cm-rider-record={p.id} data-cm-rider-state={state}
            className="rounded-lg border border-border bg-secondary/30 p-2 text-xs leading-relaxed text-muted-foreground">
            <p className="font-bold text-foreground">{p.name} · {p.position}{loan ? ` · on loan at ${loan.club}` : ''}</p>
            {state === 'armed' && ((p.contractYears ?? 0) <= 1
              ? <p>{p.wage}k a week. His deal ends at the season change, so the relegation terms expire before another summer exit can open.</p>
              : <p>{p.wage}k a week now. Relegation would cut the wage to {terms.relegatedWage}k a week from the next season
                and open a {money(terms.exitFee)} exit for that summer only.</p>)}
            {state === 'armed' && relegationRenewalLocked(career, p) && <p>Relegation is settled. The new terms take effect at the season change.</p>}
            {open && <><p>Relegation cut the wage to {terms.relegatedWage}k a week. The {money(terms.exitFee)} exit is open this summer.
              You can negotiate a new deal after deadline day.</p>
              <p>{sale}</p></>}
            {state === 'spent' && <p>The {money(terms.exitFee)} exit closed after the summer of season {terms.activatedSeason}. His wage is {p.wage}k a week.</p>}
          </div>
        );
      })}
    </section>
  );
}
