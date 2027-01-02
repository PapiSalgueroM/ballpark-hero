import type { PlayedLeague } from './soccerCareerPlayedLeague';
import { drawLeagueCards, emptyDiscipline, type Dismissal, type BanReason, type LeagueDiscipline,
  type PersonalDiscipline } from './soccerCareerPersonalDiscipline';

export { emptyDiscipline, visibleDiscipline } from './soccerCareerPersonalDiscipline';
export type { BanReason, Dismissal, LeagueDiscipline, PersonalCard, PersonalDiscipline } from './soccerCareerPersonalDiscipline';

export type SpanishCardRules = { v: 1; captain?: 'calm' | 'rally'; openingBan?: Dismissal };
type Draw = Pick<PlayedLeague, 'edition' | 'league' | 'year' | 'spanishDiscipline' | 'player'>;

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
const sample = { 2024: [1703, 78], 2025: [1677, 103] } as const;

export function spanishCardPlan(league: Draw) {
  const rules = league.spanishDiscipline;
  if (!rules) return;
  return drawLeagueCards(league, rules, {
    seed: '|personal-cards-1',
    sample: league.league === 'La Liga' ? sample[league.year === 2024 ? 2024 : 2025] : undefined,
    start: emptyDiscipline(), settle: settleSpanishCards,
  });
}

export function completedDiscipline(league: Draw & Pick<PlayedLeague, 'rounds'>) {
  const plan = spanishCardPlan(league);
  return plan && (plan[league.rounds.length - 1]?.after ?? emptyDiscipline());
}
