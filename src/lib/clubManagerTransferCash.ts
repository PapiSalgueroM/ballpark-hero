import type { CareerState } from './clubManager';

// Balances are stored in millions, with smaller receipts from the gate
// and shirts. Round each component to pence before adding or comparing.
export const pencePerMillion = 100_000_000;
export const toPence = (amount: number) => Math.round(amount * pencePerMillion);

// Both deferred fee ledgers record hundredths of a million. A club can
// pay only whole units without dipping below the reserve. Keep any smaller
// balance in the account. Previous editions rounded the balance itself.
export function feePaymentCash(career: Pick<CareerState, 'budget' | 'exactTransferCosts'>) {
  if (career.exactTransferCosts !== 1) {
    return { units: Math.round(career.budget * 100), remaining: (units: number) => units / 100 };
  }
  const cash = toPence(career.budget);
  const step = pencePerMillion / 100;
  const units = Number.isSafeInteger(cash) ? Math.floor(cash / step) : 0;
  return { units, remaining: (left: number) => (cash - (units - left) * step) / pencePerMillion };
}
