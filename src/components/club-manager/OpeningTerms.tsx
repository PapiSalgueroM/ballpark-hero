import { MONTH_NAMES, parseIsoDate } from '@/lib/calDate';
import type { CMPlayer } from '@/lib/clubManager';

function dateText(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const { y, m, d } = parseIsoDate(value);
    return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
  } catch {
    return undefined;
  }
}

export function OpeningContractEnd({ player, parent }: { player: CMPlayer; parent?: string }) {
  const term = player.openingContract;
  if (!term) return null;
  if (term.status === 'undisclosed') {
    return <span data-cm-deal-label data-cm-opening-contract="undisclosed">Opening end unpublished</span>;
  }
  const end = term.endSummerYear;
  const exact = dateText(term.exactEnd);
  return (
    <span data-cm-deal-label data-cm-opening-contract="verified" data-cm-opening-contract-end={exact ? term.exactEnd : end}>
      {parent ? `${parent} contract` : 'Published contract'}{' '}
      {exact
        ? <>ends <time dateTime={term.exactEnd}>{exact}</time></>
        : `through ${end - 1}/${String(end).slice(-2)}`}
    </span>
  );
}

export function OpeningContractOption({ player }: { player: CMPlayer }) {
  const term = player.openingContract;
  if (term?.status !== 'verified' || term.reportedOptionYears === undefined) return null;
  const years = term.reportedOptionYears;
  return <span className="block">Reported{term.reportedOptionHolder === 'club' ? ' club' : ''} option for {years} more {years === 1 ? 'year' : 'years'} (for reference).</span>;
}

export function OpeningLoanTerms({ player }: { player: CMPlayer }) {
  const loan = player.openingLoan;
  if (!loan) return null;
  const ends = dateText(loan.endDate);
  return (
    <>
      {ends && <span className="block" data-cm-opening-loan-end={loan.endDate}>
        Loan ends <time dateTime={loan.endDate}>{ends}</time>
      </span>}
      {loan.reportedPurchaseOptionEuro !== undefined && (
        <span className="block" data-cm-opening-purchase-option-eur={loan.reportedPurchaseOptionEuro}>
          Reported purchase option €{loan.reportedPurchaseOptionEuro}m (for reference).
        </span>
      )}
    </>
  );
}

export function gameWageText(player: CMPlayer): string {
  return player.wage === undefined ? 'Game wage not set' : `Game wage ${player.wage}k a week`;
}
