import { soccerCareerPhaseLabel } from './soccerCareerPhase';
import { ballotSummary } from './soccerBallotComparison';
import { tournamentReportSummary } from './soccerTournamentReport';

// Only these codes can be shown. Never pass a button label, selection,
// action arguments or an engine result through the report.
const steps = {
  fast: 'Advance season', league: 'Start league', continental: 'Start continental final', shield: 'Start opening cup penalty',
  leagueStep: 'Continue league', finalStep: 'Continue continental final', shieldStep: 'Continue opening cup penalty',
  kickoff: 'Start 90 minutes', matchCall: 'Answer a match decision', whistle: 'Confirm match result',
  recover: 'Recover a decision', event: 'Answer an event', appeal: 'Continue after an appeal',
  cardLoading: 'Load an event card', cardLate: 'Event card timed out', cardFailed: 'Event card failed to load',
  contract: 'Accept a contract', loan: 'Accept a loan', extend: 'Extend contract', request: 'Request transfer',
  stay: 'Continue transfer window', summary: 'Close season review', headlines: 'Close headlines',
  tournament: 'Continue tournament', award: 'Continue award ceremony', debut: 'Continue after debut',
  rivalry: 'Continue rivalry', rehab: 'Choose rehab', dilemma: 'Continue off-field decision',
  retirement: 'Respond to retirement decision', nextRole: 'Choose next role', manager: 'Advance manager season',
  academy: 'Choose academy focus', training: 'Finish training', drill: 'Finish position drill',
  phone: 'Answer phone message', social: 'Continue social media', update: 'Update career',
} as const;
export type SoccerProgressStep = keyof typeof steps;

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
  const ballot = ballotSummary(context.ballot);
  if (!record(p)) return ballot ? { heading: 'Award review', details: ballot } : null;
  if (p.phase === 'referee') {
    const labels = { briefing: 'Before kickoff', live: 'Incident', ruling: 'Ruling', season: 'Season review', unavailable: 'Save unavailable' };
    if (typeof p.screen !== 'string' || !Object.prototype.hasOwnProperty.call(labels, p.screen)) return null;
    const heading = 'Referee Career · ' + labels[p.screen as keyof typeof labels];
    const summary: string[] = [];
    if (count(p.level) && p.level < 4) summary.push(['District', 'Regional', 'National', 'International'][p.level]);
    if (count(p.season) && p.season > 0) summary.push('Season ' + p.season);
    if (count(p.match) && p.match >= 1 && p.match <= 6) summary.push('Match ' + p.match);
    if (count(p.incident) && p.incident >= 1 && p.incident <= 5) summary.push('Call ' + p.incident);
    if (p.save === 'moved') summary.push('Save changed in another tab');
    if (p.save === 'failed') summary.push('Save write failed');
    return { heading, details: summary.join(' · ') };
  }
  const phase = soccerCareerPhaseLabel(p.phase);
  if (!phase) return null;
  const heading = count(p.year) && p.year >= 1800 && p.year <= 9999 ? `${phase} · Season ${p.year}` : phase;
  const details: string[] = [];
  if (ballot) details.push(ballot);
  if (p.save === 'moved') details.push('Save changed in another tab');
  if (p.save === 'write failed') details.push('Save write failed');
  if (p.save === 'backup failed') details.push('Backup could not be verified');
  if (p.save === 'loading') details.push('Save check pending');
  if (p.clubsReady === false) details.push('Club data pending');
  if (p.pendingMatch === true) details.push('League match pending');
  details.push(...tournamentReportSummary(p.tournaments));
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
  if (typeof p.lastStep === 'string' && Object.prototype.hasOwnProperty.call(steps, p.lastStep)) {
    details.push('Last step attempted', steps[p.lastStep as SoccerProgressStep]);
  }
  return { heading, details: details.join(' · ') };
}
