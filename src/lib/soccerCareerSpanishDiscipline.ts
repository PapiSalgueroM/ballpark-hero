import { keyedRng } from './keyedRng';
import type { PlayedLeague, PlayedLeagueAppearance } from './soccerCareerPlayedLeague';

export type Dismissal = 'red' | 'second-yellow';
export type BanReason = 'five-yellows' | Dismissal;
export type PersonalCard = { minute: number; kind: 'yellow' | Dismissal };
export type PersonalDiscipline = {
  yellowsBefore: number;
  cards: PersonalCard[];
  suspended?: BanReason;
  back?: true;
};
export type LeagueDiscipline = { yellowCards: number; redCards: number; cycle: number; suspensions: number };
export type SpanishCardRules = { v: 1; captain?: 'calm' | 'rally'; openingBan?: Dismissal };
type Entry = {
  report: PersonalDiscipline;
  appearance: PlayedLeagueAppearance | null;
  after: LeagueDiscipline;
  ban?: BanReason;
};
type Draw = Pick<PlayedLeague, 'edition' | 'league' | 'year' | 'spanishDiscipline' | 'player'>;
export const emptyDiscipline = (): LeagueDiscipline => ({ yellowCards: 0, redCards: 0, cycle: 0, suspensions: 0 });

export function validSpanishRules(rules: SpanishCardRules, league: string, year: number) {
  if (!rules || rules.v !== 1 || year < 2024 || !Object.keys(rules).every(k => ['v', 'captain', 'openingBan'].includes(k))) return false;
  if (rules.openingBan !== undefined && rules.openingBan !== 'red' && rules.openingBan !== 'second-yellow') return false;
  // A relegated player can serve a dismissal without applying top-flight
  // booking rates to an entire season in the second division.
  if (league === 'Segunda Division') return !!rules.openingBan && rules.captain === undefined;
  return league === 'La Liga' && (rules.captain === undefined || rules.captain === 'calm' || rules.captain === 'rally');
}

export const spanishRulesKey = (rules: SpanishCardRules) =>
  ['rfef-1', rules.captain ?? '', rules.openingBan ?? ''].join('|');

// RFEF disciplinary code, arts. 56 and 119-121. Both cautions in one
// dismissal stay on the match report but neither enters the five-card
// cycle. The fifth on the last league date has no suspension attached.
// Model ordinary challenges for the ball, not serious misconduct.
export function settleSpanishCards(before: LeagueDiscipline, report: PersonalDiscipline, last: boolean) {
  const after = { ...before };
  if (report.suspended) after.suspensions++;
  let ban: BanReason | undefined;
  for (const card of report.cards) {
    if (card.kind !== 'red') after.yellowCards++;
    if (card.kind !== 'yellow') {
      after.redCards++;
      ban = card.kind;
    }
  }
  if (ban !== 'second-yellow' && report.cards.some(c => c.kind === 'yellow')) {
    after.cycle++;
    if (after.cycle === 5) {
      after.cycle = 0;
      if (!last) ban = 'five-yellows';
    }
  }
  return { after, ban };
}

// Team totals in Football-Data SP1, 380 matches in each edition.
// Scale per 90 by role and time on the pitch. Position weights, the
// straight-red split and incident minutes are simulation assumptions.
const sample = { 2024: [1703, 78], 2025: [1677, 103] };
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

function drawCards(shift: PlayedLeagueAppearance, rules: SpanishCardRules, role: number, year: number,
  draw: number, timing: number, later: number): PersonalCard[] {
  const minutes = shift.offAt - shift.onAt;
  const [yellows, reds] = sample[year === 2024 ? 2024 : 2025];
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
  return draw < red * 0.6 + yellow - second ? [{ minute, kind: 'yellow' }] : [];
}

// Three independent draws per fixture even when unavailable. The prepared
// schedule is derived, never stored or sent to the live view. A suspension
// consumes the next league fixture regardless of selection or injury.
export function spanishCardPlan(league: Draw): Entry[] | undefined {
  const rules = league.spanishDiscipline;
  if (!rules) return;
  const random = keyedRng(league.edition + '|personal-cards-1');
  const role = involvement(league.player.position);
  let total = emptyDiscipline();
  let ban: BanReason | undefined = rules.openingBan;
  let back = false;
  return league.player.appearances.map((scheduled, i, calendar) => {
    const draw = random(), when = random(), later = random();
    const shift = ban ? null : scheduled;
    const cards = shift && league.league === 'La Liga' ? drawCards(shift, rules, role, league.year, draw, when, later) : [];
    const report: PersonalDiscipline = { yellowsBefore: total.cycle, cards,
      ...(ban && { suspended: ban }), ...(back && { back: true }) };
    const dismissal = cards.find(c => c.kind !== 'yellow');
    const appearance = dismissal && shift ? { onAt: shift.onAt, offAt: dismissal.minute + 1 } : shift;
    back = !!ban;
    const result = settleSpanishCards(total, report, i === calendar.length - 1);
    total = result.after;
    ban = result.ban;
    return { report, appearance, ...result };
  });
}

export function completedDiscipline(league: Draw & Pick<PlayedLeague, 'rounds'>) {
  const plan = spanishCardPlan(league);
  return plan && (plan[league.rounds.length - 1]?.after ?? emptyDiscipline());
}

export function visibleDiscipline(report: PersonalDiscipline, through: number): PersonalDiscipline {
  return { ...report, cards: report.cards.filter(c => c.minute <= through) };
}
