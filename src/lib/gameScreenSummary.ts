import { soccerProgressSummary } from './soccerProgressSummary';
import { costsGuess, gridFeedback, type GridOutcome } from './gridAnswer';

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const label = (key: unknown, labels: Record<string, string>) =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : undefined;
function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

const draftActions = {
  openPosition: 'Opened position', keepCase: 'Kept case', selectCase: 'Changed selection', reveal: 'Revealed cases',
  requestOffer: 'Called banker', counter: 'Requested chemistry counter', reject: 'Rejected offer', accept: 'Accepted offer',
  finishCase: 'Picked final case',
};
const managerActions = {
  lineup: 'Edit lineup', keepLineup: 'Keep lineup', autoLineup: 'Auto lineup', carryLineup: 'Carry over lineup',
  prepare: 'Prepare', play: 'Play quarter', playMatch: 'Play match', swap: 'Interchange',
  planHalftime: 'Book half-time change', cancelHalftime: 'Cancel half-time change', next: 'Continue',
  simWeek: 'Simulate week', tradePick: 'Trade pick', delist: 'Delist', pick: 'Pick prospect', draftAuto: 'Auto draft',
};

function clubSeasonSummary(value: unknown) {
  if (!isObject(value)) return null;
  const phase = label(value.phase, { boot: 'Opening', resume: 'Save slots', clubSelect: 'Club selection', hub: 'Club hub',
    halftime: 'Live match', matchResult: 'Match result', seasonEnd: 'Season review', sacked: 'Between jobs', retired: 'Retired' });
  if (!phase) return null;
  const details: string[] = [];
  const save = value.save;
  if (isObject(save)) {
    if (save.slot === 'damaged') details.push('Damaged slot');
    if (save.writeWarning === true) details.push('Save failed');
    if (save.moved === true) details.push('Save changed elsewhere');
    if (save.restoredCheckpoint === true) details.push('Checkpoint restored');
  }
  if (between(value.startYear, 1800, 2100)) details.push(`Started in ${value.startYear}`);
  if (between(value.season, 1, 1000)) details.push(`Season ${value.season}`);
  if (between(value.leagueMatchesPlayed, 1, 200) && between(value.rank, 1, 100)) details.push(`Rank ${value.rank}`);
  if (between(value.leagueMatchesRemaining, 0, 200)) details.push(`League matches left ${value.leagueMatchesRemaining}`);
  const p = value.promotion;
  if (isObject(p)) {
    const format = label(p.format, { direct: 'Direct promotion', segunda: 'Segunda playoff', championship: 'Championship playoff',
      german: 'Bundesliga playoff', french: 'French barrage' });
    const table = label(p.partnerTable, { missing: 'missing', mismatch: 'membership mismatch', unfinished: 'unfinished', complete: 'complete' });
    const final = label(p.outcome, { won: 'Won decider', lost: 'Lost decider', other: 'Other clubs played decider' });
    if (format) details.push(format);
    if (table && (p.tier === 1 || p.tier === 2)) details.push(`${p.tier === 1 ? 'Lower' : 'Upper'} division table ${table}`);
    if (between(p.remaining, 1, 6)) details.push(`Playoff dates left ${p.remaining}`);
    if (final) details.push(final);
  }
  const review = value.review;
  if (isObject(review)) {
    const outcome = label(review.outcome, { up: 'Promoted', down: 'Relegated', escape: 'Stayed up' });
    if (outcome && between(review.season, 1, 1000)) details.push(`${outcome} in season ${review.season}`);
  }
  return { title: 'Club Manager season', heading: `Club Manager · ${phase}`, details: details.join(' · ') };
}

// Incoming context can be absent, old or malformed. Keep unknown values
// in the original details and only interpret codes that the game emits.
export function gameScreenSummary(game: string, context: unknown) {
  const career = soccerProgressSummary(game, context);
  if (career) return { ...career, title: 'Soccer Career progress' };
  if (!isObject(context) || typeof context.path !== 'string') return null;
  const path = context.path.replace(/\/$/, '');
  const club = path === '/club-manager' && ['club-manager', 'Club Manager', 'site'].includes(game);
  const season = club ? clubSeasonSummary(context.clubManagerSeason) : null;
  if (!isObject(context.gameScreen)) return season;
  const s = context.gameScreen;
  const details: string[] = [];
  if (path === '/soccer-grid' || path === '/hockey-grid') {
    const soccer = path === '/soccer-grid';
    const title = soccer ? 'Soccer Grid' : 'NHL Franchise Grid';
    if (![path.slice(1), title, 'site'].includes(game)) return null;
    const mode = soccer ? label(s.mode, { classic: 'Classic', overtime: 'Overtime' })
      : label(s.mode, { daily: 'Daily', unlimited: 'Unlimited' });
    const ruling = label(s.outcome, gridFeedback);
    const clean = (v: unknown) => typeof v === 'string' && v.trim().length && v.length <= 150 &&
      !/[<>\p{Cc}\p{Cf}]/u.test(v) ? v.trim() : undefined;
    const row = clean(s.row), column = clean(s.column), player = clean(s.player);
    if (!mode || !ruling || !row || !column || !between(s.cell, 1, 9)) return null;
    const outcome = s.outcome as GridOutcome;
    if ((soccer ? ['missing', 'duplicate', 'neither', 'namesakes']
      : ['unavailable', 'unverified', 'exhausted', 'wrong']).includes(outcome)) return null;
    const spent = costsGuess(outcome) && s.mode !== 'overtime';
    return { title: title + ' answer', heading: `${title} · ${mode} · Cell ${s.cell}`,
      details: [row + ' × ' + column, player, spent ? 'One guess used' : 'No guess used', ruling].filter(Boolean).join(' · ') };
  }
  const sport = /^\/(nba|nfl|mlb|nhl)-my-career$/.exec(path)?.[1];
  if (sport) {
    const title = sport.toUpperCase() + ' My Career';
    if (![path.slice(1), title, 'site'].includes(game)) return null;
    const phase = label(s.phase, { create: 'Player setup', prospect: 'Road to the draft', season: 'Season',
      extension: 'Extension', freeagency: 'Free agency', event: 'Decision', retired: 'Retirement', coach: 'Coaching' });
    if (!phase) return null;
    const panel = label(s.panel, { hall: 'Hall wall', reveal: 'Season results', camp: 'Rotation camp', practice: 'Practice',
      international: 'International', class: 'Draft class', bank: 'Bank', log: 'Career log', stats: 'Stats',
      trophies: 'Trophy case', news: 'News', inbox: 'Inbox', dirty: 'Off-court event' });
    if (panel) details.push(panel);
    if (between(s.seasons, 0, 150)) details.push(`${s.seasons} seasons recorded`);
    if (s.decision === true) details.push('Choice pending');
    if (s.outcome === true) details.push('Outcome shown');
    const setup = label(s.setup, { return: 'Return to player blocked', changed: 'Setup changed elsewhere', unavailable: 'Setup save failed' });
    if (setup) details.push(setup);
    if (s.opening === 'error') details.push('Draft failed to open');
    if (s.opening === 'loading') details.push('Opening draft');
    if (s.failed === 'write') details.push('Save failed');
    if (s.failed === 'remove') details.push('Could not clear save');
    if (s.moved === true) details.push('Career changed in another tab');
    return { title: title + ' progress', heading: `${title} · ${phase}`, details: details.join(' · ') };
  }
  if (club) {
    const screen = label(s.phase, { squad: 'Squad', buy: 'Transfer market', free: 'Free agents' });
    if (!screen || s.searchActive !== true) return season;
    if (!season && between(s.startYear, 1800, 2100)) details.push(`Started in ${s.startYear}`);
    if (between(s.matches, 0, 100000)) details.push(s.matches === 0 ? 'No results' : `${s.matches} found`);
    if (between(s.hidden, 1, 100000)) details.push(`${s.hidden} hidden by filters`);
    if (between(s.onLoan, 1, 1000)) details.push(`${s.onLoan} out on loan`);
    if (between(s.page, 2, 2000)) details.push(`Page ${s.page}`);
    if (s.closed === true) details.push('Transfer window closed');
    if (season?.details) details.push(season.details);
    return { title: 'Club Manager search', heading: `Player search · ${screen}`, details: details.join(' · ') };
  }
  if (path === '/squad-deal' && ['squad-deal', 'Squad Deal', 'site'].includes(game)) {
    const phase = label(s.phase, { config: 'Setup', loading: 'Loading players', draft: 'Draft', extras: 'Extras', done: 'Results' });
    if (!phase) return null;
    if (s.loadError === true) details.push('Draft could not start');
    if (s.unavailable === true) details.push('Topic unavailable');
    if (between(s.filled, 0, 11)) details.push(`${s.filled}/11 positions filled`);
    if (s.phase === 'draft') {
      if (between(s.slot, 1, 11)) details.push(`Slot ${s.slot}`);
      if (between(s.opened, 0, 10) && between(s.cases, s.opened, 10)) details.push(`${s.opened}/${s.cases} cases opened`);
      const action = label(s.action, draftActions);
      if (action) details.push(action);
      if (s.calling === true) details.push('Waiting for banker');
    }
    if (s.phase === 'extras' && between(s.extras, 0, 5)) details.push(`${s.extras}/5 chosen`);
    return { title: 'Squad Deal progress', heading: `Squad Deal · ${phase}`, details: details.join(' · ') };
  }
  if (path !== '/aussie-rules-manager' || !['aussie-rules-manager', 'Aussie Rules Manager', 'site'].includes(game)) return null;
  const mode = label(s.mode, { league: 'Full league', legacy: 'Ten-round league' });
  const phase = label(s.phase, {
    menu: 'Club selection', prepare: 'Preparation', quarter: 'Quarter', break: 'Break', report: 'Full time',
    complete: 'Season complete', seasonOver: 'Season complete', summer: 'Summer', draft: 'Draft',
  });
  if (!mode || !phase) return null;
  if (between(s.season, 1, 9999)) details.push(`Season ${s.season}`);
  if (between(s.round, 1, s.mode === 'league' ? 23 : 10)) details.push(`Round ${s.round}`);
  if (between(s.finalsWeek, 1, 5)) details.push(`Finals week ${s.finalsWeek}`);
  if (between(s.quartersPlayed, 0, 4)) details.push(`${s.quartersPlayed}/4 quarters played`);
  const action = label(s.action, managerActions);
  if (action && typeof s.applied === 'boolean') details.push(s.applied ? action : `${action} did not apply`);
  if (s.saveNotice === true) details.push('Storage notice shown');
  return { title: 'Aussie Rules Manager progress', heading: `${mode} · ${phase}`, details: details.join(' · ') };
}
