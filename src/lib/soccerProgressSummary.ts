import { soccerCareerPhaseLabel } from './soccerCareerPhase';

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

// Only describe values with a known meaning. Old reports and incomplete
// submissions remain accessible in their original game context.
export function soccerProgressSummary(game: string, context: unknown) {
  if (!['soccer-career', 'Soccer Career', 'site'].includes(game) || !record(context)
    || (context.path !== '/soccer-career' && context.path !== '/soccer-career/')) return null;
  const p = context.soccerProgress;
  if (!record(p)) return null;
  const phase = soccerCareerPhaseLabel(p.phase);
  if (!phase) return null;
  const heading = count(p.year) && p.year >= 1800 && p.year <= 9999 ? `${phase} · Season ${p.year}` : phase;
  const details: string[] = [];
  if (p.save === 'moved') details.push('Save changed in another tab');
  if (p.save === 'write failed') details.push('Save write failed');
  if (p.save === 'backup failed') details.push('Backup could not be verified');
  if (p.save === 'loading') details.push('Save check pending');
  if (p.clubsReady === false) details.push('Club data pending');
  if (p.pendingMatch === true) details.push('League match pending');
  if (p.phase === 'red_card_appeal_result') {
    if (p.appeal === 'recoverable') details.push('Missing ruling with a saved draw');
    if (p.appeal === 'unknown') details.push('Appeal ruling could not be verified');
  } else if (p.phase === 'transfer_window') {
    if (p.transfer === 'missing') details.push('Transfer details missing');
    if (p.transfer === 'partial') details.push('Some transfer offers remain readable');
    if (p.damagedLoans === true) details.push('Damaged loan list');
  } else if (typeof p.recovery === 'string' && p.recovery) details.push('Empty decision screen');
  if (count(p.queuedEvents) && p.queuedEvents) details.push(`${p.queuedEvents} queued ${p.queuedEvents === 1 ? 'event' : 'events'}`);
  if (count(p.firstOffers) && p.firstOffers) details.push(`${p.firstOffers} first contract ${p.firstOffers === 1 ? 'offer' : 'offers'}`);
  return { heading, details: details.join(' · ') };
}
