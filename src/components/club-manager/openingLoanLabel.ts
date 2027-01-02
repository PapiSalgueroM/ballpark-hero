import type { CMPlayer } from '@/lib/clubManager';

export function loanLabel(player: CMPlayer, parent = player.loanFrom, borrower?: string) {
  if (player.openingLoan?.endDate === '2011-06-30' && player.name === 'Adrián Gunino') return 'On loan, returns to Danubio';
  if (!parent) return borrower ? 'On loan at ' + borrower : 'On loan';
  return 'On loan from ' + parent + (borrower ? ' to ' + borrower : '');
}
