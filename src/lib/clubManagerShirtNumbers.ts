import type { CareerState } from '@/lib/clubManager';

export function validShirtNumber(number?: number): number is number {
  return typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= 99;
}

export function assignShirtNumber(career: CareerState, playerId: string, number: number | null, swapWith?: string): CareerState | null {
  if (career.live || career.sacked || career.retired || career.wilderness) return null;
  const matches = career.squad.filter(p => p.id === playerId);
  if (matches.length !== 1 || (number !== null && !validShirtNumber(number))) return null;
  const player = matches[0];
  if ((player.shirtNumber ?? null) === number) return null;
  const reserved = (n: number) => career.loanedOut?.some(loan => loan.player?.shirtNumber === n);
  if (number !== null && reserved(number)) return null;
  const holders = number === null ? [] : career.squad.filter(p => p.shirtNumber === number);
  const holder = holders[0];
  if (holders.length > 1 || holder?.id !== swapWith) return null;
  if (holder) {
    // On damaged saves never give a third player's number to the
    // outgoing holder. A unique player can still clear a duplicate.
    if (career.squad.filter(p => p.id === holder.id).length !== 1) return null;
    const outgoing = player.shirtNumber;
    if (outgoing !== undefined && (!validShirtNumber(outgoing) || reserved(outgoing)
      || career.squad.some(p => p !== player && p.shirtNumber === outgoing))) return null;
  }
  return {
    ...career,
    squad: career.squad.map(p => {
      if (p.id === playerId) return { ...p, shirtNumber: number ?? undefined };
      if (p.id === holder?.id) return { ...p, shirtNumber: player.shirtNumber };
      return p;
    }),
  };
}
