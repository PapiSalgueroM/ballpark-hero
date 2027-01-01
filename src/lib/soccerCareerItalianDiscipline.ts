import { drawLeagueCards, emptyDiscipline, type CardDraw, type CardSample, type Dismissal,
  type ItalianCycle, type LeagueDiscipline, type PersonalDiscipline } from './soccerCareerPersonalDiscipline';

export type ItalianBan = Dismissal | 'accumulation';
export type ItalianCardRules = { v: 1; captain?: 'calm' | 'rally'; openingBan?: ItalianBan };
export const italianDisciplineYear = (year: number) => year >= 2005;
export const italianRulesKey = (rules: ItalianCardRules) =>
  ['figc-1', rules.captain ?? '', rules.openingBan ?? ''].join('|');

export function validItalianRules(rules: ItalianCardRules, league: string, year: number) {
  if (!rules || rules.v !== 1 || !italianDisciplineYear(year)
    || !Object.keys(rules).every(k => ['v', 'captain', 'openingBan'].includes(k))) return false;
  if (rules.openingBan !== undefined && rules.openingBan !== 'red' && rules.openingBan !== 'second-yellow'
    && rules.openingBan !== 'accumulation') return false;
  if (league === 'Serie B') return year >= 2026 && !!rules.openingBan && rules.captain === undefined;
  return league === 'Serie A' && (rules.captain === undefined || rules.captain === 'calm' || rules.captain === 'rally');
}

// Football-Data I1. Each value is per 760 team games. Missing data for
// Cagliari vs Roma in 2012 and Roma's cautions vs Juventus in 2015 is
// excluded from the relevant denominator. No blank is counted as zero.
const samples: Record<number, CardSample> = {
  2005: [1577, 125],
  2006: [1686, 146],
  2007: [1755, 118],
  2008: [1658, 119],
  2009: [1728, 117],
  2010: [1499, 108],
  2011: [1649, 104],
  2012: [1819 * 760 / 758, 120 * 760 / 758],
  2013: [1748, 107],
  2014: [1824 * 760 / 759, 118],
  2015: [1849, 129],
  2016: [1672, 94],
  2017: [1547, 89],
  2018: [1767, 90],
  2019: [1934, 98],
  2020: [1669, 69],
  2021: [1790, 89],
  2022: [1713, 68],
  2023: [1641, 66],
  2024: [1452, 75],
  2025: [1406, 69],
};

// Counts between bans in each FIGC edition, including the correction
// published in CU 20/A in December 2018. The final step repeats.
export function italianThresholds(year = 2019): readonly number[] {
  if (year < 2008) return [4, 4, 3, 2, 1];
  if (year < 2015) return [4, 4, 4, 3, 2, 1];
  if (year < 2019) return [5, 5, 5, 4, 3, 2, 1];
  return [5, 5, 4, 3, 2, 1];
}

function ladder(cycles: number, year = 2019): ItalianCycle {
  const era = year < 2008 ? 2005 : year < 2015 ? 2008 : year < 2019 ? 2015 : 2019;
  return { era, cycles, threshold: italianThresholds(era)[cycles] ?? 1 };
}

export function italianOpening(year: number): LeagueDiscipline {
  return { ...emptyDiscipline(), italy: ladder(0, year) };
}

export function settleItalianCards(before: LeagueDiscipline, report: PersonalDiscipline, last: boolean) {
  const current = before.italy ?? report.italy ?? ladder(0);
  const after = { ...before, italy: current };
  if (report.suspended) after.suspensions++;
  let ban: ItalianBan | undefined;
  for (const card of report.cards) {
    if (card.kind !== 'red') after.yellowCards++;
    if (card.kind !== 'yellow') {
      after.redCards++;
      ban = card.kind;
    }
  }
  if (!ban && report.cards.some(c => c.kind === 'yellow')) {
    after.cycle++;
    if (after.cycle === current.threshold) {
      after.cycle = 0;
      after.italy = ladder(current.cycles + 1, current.era);
      ban = 'accumulation';
    }
  }
  // Only an imposed suspension is carried. Keep the closing count on
  // the historical season, even when its unused cautions expire.
  return { after, ban, ...(last && ban && { carry: ban }) };
}

export function italianCardPlan(league: CardDraw & { italianDiscipline?: ItalianCardRules }) {
  const rules = league.italianDiscipline;
  if (!rules) return;
  return drawLeagueCards(league, rules, {
    seed: '|italian-cards-1',
    dismissalInYellowTotal: false,
    sample: league.league === 'Serie A' ? samples[Math.min(2025, league.year)] : undefined,
    start: italianOpening(league.year), settle: settleItalianCards,
  });
}
