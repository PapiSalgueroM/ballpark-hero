import { keyedRng } from './keyedRng';
import type { PlayedLeague, PlayedLeagueAppearance } from './soccerCareerPlayedLeague';

export type Dismissal = 'red' | 'second-yellow';
export type BanReason = 'five-yellows' | 'accumulation' | Dismissal;
export type PersonalCard = { minute: number; kind: 'yellow' | Dismissal };
export type ItalianCycle = { cycles: number; threshold: number; era?: 2005 | 2008 | 2015 | 2019 };
export type TransferredBan = { origin: 'Italy' | 'Spain'; reason: 'accumulation' | Dismissal };
export function validTransferBan(ban: TransferredBan, league: string, year: number) {
  if (!ban || Object.keys(ban).length !== 2 || !Object.prototype.hasOwnProperty.call(ban, 'origin')
    || !Object.prototype.hasOwnProperty.call(ban, 'reason')
    || !['red', 'second-yellow', 'accumulation'].includes(ban.reason)) return false;
  if (ban.origin === 'Italy') return year >= 2006 && league !== 'Serie A' && league !== 'Serie B';
  return ban.origin === 'Spain' && year >= 2025 && ban.reason !== 'accumulation'
    && league !== 'La Liga' && league !== 'Segunda Division';
}

export function transferBanKey(ban?: TransferredBan) {
  return ban && ['transfer-1', ban.origin, ban.reason].join('|');
}

// A transferred suspension already cost one projected appearance. Reserve
// that league opener before allocating other missed matches. Only the
// generic suspension and injury window affect cup selection.
export function leagueAbsences(rounds: number, plannedApps: number,
  row: { suspensionMatches?: number; injuryWeeks?: number }, transfer?: TransferredBan) {
  const opener = transfer ? 1 : 0;
  const missed = Math.max(0, rounds - plannedApps - opener);
  // A 38-game projection can fill a shorter calendar even after the
  // deduction. Keep all outstanding matches out of selection on a move.
  const unavailable = Math.min(transfer ? rounds - opener : missed, row.suspensionMatches ?? 0);
  const injuryLength = Math.min(Math.max(0, missed - unavailable), Math.round((row.injuryWeeks ?? 0) * rounds / 46));
  return { unavailable, injuryLength, firstFit: unavailable + opener };
}
export type PersonalDiscipline = {
  transferredFrom?: TransferredBan['origin'];
  italy?: ItalianCycle;
  yellowsBefore: number;
  cards: PersonalCard[];
  suspended?: BanReason;
  back?: true;
};
export type LeagueDiscipline = { yellowCards: number; redCards: number; cycle: number; suspensions: number; italy?: ItalianCycle };
export type CardEntry = {
  report: PersonalDiscipline;
  appearance: PlayedLeagueAppearance | null;
  after: LeagueDiscipline;
  ban?: BanReason;
};
export type CardDraw = Pick<PlayedLeague, 'edition' | 'league' | 'year' | 'player' | 'transferredBan'>;
export type CardSample = readonly [yellows: number, reds: number];
type DrawRules = { captain?: 'calm' | 'rally'; openingBan?: BanReason };
type Competition = {
  seed: string;
  dismissalInYellowTotal?: boolean;
  sample?: CardSample;
  start: LeagueDiscipline;
  settle: (before: LeagueDiscipline, report: PersonalDiscipline, last: boolean) =>
    { after: LeagueDiscipline; ban?: BanReason };
};
export const emptyDiscipline = (): LeagueDiscipline => ({ yellowCards: 0, redCards: 0, cycle: 0, suspensions: 0 });

// Per 380 matches. Role weights, incident timing and the split between
// straight reds and second cautions are simulation assumptions.
function involvement(position: string) {
  switch (position) {
    case 'GK': return 0.32;
    case 'CB': return 1.32;
    case 'LB': case 'RB': case 'LWB': case 'RWB': return 1.19;
    case 'CDM': return 1.38;
    case 'CM': return 1.15;
    case 'CAM': return 0.81;
    case 'LW': case 'RW': case 'LM': case 'RM': return 0.73;
    default: return 0.86;
  }
}

function drawCards(shift: PlayedLeagueAppearance, rules: DrawRules, role: number, sample: CardSample,
  draw: number, timing: number, later: number, dismissalInYellowTotal = true): PersonalCard[] {
  const minutes = shift.offAt - shift.onAt;
  const [yellows, reds] = sample;
  const exposure = role * minutes / (90 * 380 * 2 * 11);
  const red = exposure * reds * (rules.captain === 'calm' ? 0.8 : 1);
  const yellow = exposure * yellows * (rules.captain === 'calm' ? 0.8 : rules.captain === 'rally' ? 1.1 : 1);
  const minute = shift.onAt + Math.floor(timing * minutes);
  if (draw < red * 0.6) return [{ minute, kind: 'red' }];
  const second = minutes > 1 ? red * 0.4 * minutes / 90 : 0;
  if (draw < red * 0.6 + second) {
    const first = shift.onAt + Math.floor(timing * (minutes - 1));
    return [{ minute: first, kind: 'yellow' },
      { minute: first + 1 + Math.floor(later * (shift.offAt - first - 1)), kind: 'second-yellow' }];
  }
  // I1 records one yellow and a red for a double booking. Both cautions
  // stay visible to the player. Spain's original saved draw counts both.
  return draw < red * 0.6 + yellow - (dismissalInYellowTotal ? second : 0) ? [{ minute, kind: 'yellow' }] : [];
}

// Three independent draws per fixture even when unavailable. The prepared
// schedule is derived, never stored or sent to the live view. A suspension
// consumes the next league fixture regardless of selection or injury.
export function drawLeagueCards(league: CardDraw, rules: DrawRules, options: Competition): CardEntry[] {
  const random = keyedRng(league.edition + options.seed);
  const role = involvement(league.player.position);
  let total = options.start;
  let ban: BanReason | undefined = league.transferredBan?.reason ?? rules.openingBan;
  let back = false;
  return league.player.appearances.map((scheduled, i, calendar) => {
    const draw = random(), when = random(), later = random();
    const shift = ban ? null : scheduled;
    const cards = shift && options.sample
      ? drawCards(shift, rules, role, options.sample, draw, when, later, options.dismissalInYellowTotal) : [];
    const report: PersonalDiscipline = { yellowsBefore: total.cycle, cards,
      ...(i === 0 && league.transferredBan && { transferredFrom: league.transferredBan.origin }),
      ...(total.italy && { italy: { ...total.italy } }), ...(ban && { suspended: ban }), ...(back && { back: true }) };
    const dismissal = cards.find(c => c.kind !== 'yellow');
    const appearance = dismissal && shift ? { onAt: shift.onAt, offAt: dismissal.minute + 1 } : shift;
    back = !!ban;
    const result = options.settle(total, report, i === calendar.length - 1);
    total = result.after;
    ban = result.ban;
    return { report, appearance, ...result };
  });
}

export function visibleDiscipline(report: PersonalDiscipline, through: number): PersonalDiscipline {
  return { ...report, cards: report.cards.filter(c => c.minute <= through) };
}
