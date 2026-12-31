import type { UsCareerCore, UsCareerSeason, UsCareerSport } from './usCareerSport';

type Sport = UsCareerSport['slug'];
type Goal = [stat: string, label: string, target: number, precision?: number];
export type Sponsor = 'local' | 'gear' | 'signature';
export type SponsorAction = { type: 'sponsor'; year: number; sponsor: Sponsor | null };
export interface Campaign {
  year: number;
  sponsor: Sponsor;
  stat: string;
  label: string;
  target: number;
  pay: number;
  fans: number;
  morale: number;
}
export interface CampaignResult extends Campaign { actual: number; met: boolean; grant?: number }
const goals: Record<Sport, Record<string, Goal>> = {
  nfl: {
    QB: ['passYds', 'passing yards', 3300], RB: ['rushYds', 'rushing yards', 850],
    WR: ['recYds', 'receiving yards', 900], TE: ['rec', 'receptions', 52],
    LB: ['tackles', 'tackles', 95], CB: ['passDef', 'passes defended', 11],
    EDGE: ['sacks', 'sacks', 9], K: ['fgMade', 'field goals made', 24],
  },
  nba: {
    PG: ['apg', 'assists per game', 6, 1], SG: ['ppg', 'points per game', 17, 1],
    SF: ['ppg', 'points per game', 16, 1], PF: ['rpg', 'rebounds per game', 7, 1],
    C: ['bpg', 'blocks per game', 1.5, 1],
  },
  nhl: {
    G: ['wins', 'wins', 25], D: ['assists', 'assists', 25], C: ['assists', 'assists', 38],
    LW: ['goals', 'goals', 23], RW: ['goals', 'goals', 23],
  },
  mlb: {
    SP: ['so', 'strikeouts', 155], RP: ['so', 'strikeouts', 65],
    C: ['hr', 'home runs', 14], '1B': ['hr', 'home runs', 25], '2B': ['sb', 'stolen bases', 14],
    '3B': ['rbi', 'RBI', 75], SS: ['sb', 'stolen bases', 17], LF: ['hr', 'home runs', 21],
    CF: ['sb', 'stolen bases', 20], RF: ['rbi', 'RBI', 78], DH: ['hr', 'home runs', 27],
  },
};
const gear = { nfl: 'Gridiron cleats', nba: 'Hardcourt sneakers', nhl: 'Ice equipment', mlb: 'Diamond equipment' };
export const sponsorNames = (sport: Sport) => ({ local: 'Hometown clinics', gear: gear[sport], signature: 'Signature collection' });
const brands: Sponsor[] = ['local', 'gear', 'signature'];
const tenth = (v: number) => Math.round(v * 10) / 10;
export const payout = (value: number) => '$' + value.toFixed(1) + 'M';

function historyOf(c: UsCareerCore) {
  const rows = c.development?.campaigns;
  if (!Array.isArray(rows) || rows.length > 60 || rows.some((r, i) => !r || !brands.includes(r.sponsor)
    || !Number.isSafeInteger(r.year) || (i > 0 && r.year <= rows[i - 1].year)
    || typeof r.label !== 'string' || ![r.target, r.pay, r.actual].every(Number.isFinite)
    || (r.grant !== undefined && (r.grant !== 0.1 || !r.met || r.pay < r.grant))
    || typeof r.met !== 'boolean')) return [];
  return rows;
}

function validOffer(c: Campaign | undefined, year: number) {
  return c && c.year === year && brands.includes(c.sponsor) && typeof c.stat === 'string' && typeof c.label === 'string'
    && Number.isFinite(c.pay) && c.pay > 0 && c.pay <= 5 && c.target > 0 && Number.isFinite(c.target)
    && Number.isInteger(c.fans) && c.fans >= 0 && c.fans <= 8 && Number.isInteger(c.morale) && c.morale >= 0 && c.morale <= 10;
}

export function sponsorDesk(c: UsCareerCore, sport: Sport) {
  const goal = goals[sport][c.pos];
  if (!goal) return null;
  const history = historyOf(c);
  const current = c.development?.campaign;
  const active = validOffer(current, c.year) ? current : undefined;
  const names = sponsorNames(sport);
  const [stat, label, standard, precision = 0] = goal;
  const last = c.seasons.filter(s => s.games > 0 && s.year < c.year).at(-1);
  const previous = last && Number((last as unknown as Record<string, number>)[stat]);
  const factor = 10 ** precision;
  const target = Math.round(standard * (c.role === 'backup' ? 0.6 : 1) * factor) / factor;
  const games = sport === 'nfl' ? 6 : sport === 'mlb' ? c.pos === 'SP' ? 10 : c.pos === 'RP' ? 20 : 60 : sport === 'nhl' && c.pos === 'G' ? 15 : 30;
  const offers = brands.map(sponsor => {
    const level = Math.min(3, history.filter(r => r.sponsor === sponsor && r.met).length);
    const popular = c.fanbase >= 75;
    const local = sponsor === 'local';
    const big = sponsor === 'signature';
    const wins = history.filter(r => r.met).length;
    const locked = big && !popular && wins < 2;
    const terms: Campaign = {
      year: c.year, sponsor, stat: local ? 'games' : stat, label: local ? 'games played' : label,
      target: local ? games : big ? Math.ceil(target * 1.25 * factor) / factor : target,
      pay: tenth((local ? 0.2 : big ? 1.2 : 0.5) + 0.1 * level + (popular ? 0.2 : 0)),
      fans: local ? 2 : big ? 7 : 4, morale: local ? 0 : big ? 6 : 2,
    };
    return { name: names[sponsor], level, locked, terms: active?.sponsor === sponsor ? active : terms,
      previous: local ? last?.games : Number.isFinite(previous) ? previous : undefined };
  });
  return { active, history, names, offers };
}

export function paySponsor(c: UsCareerCore, sport: Sport, line: UsCareerSeason, fundClinic = false) {
  const deal = c.development?.campaign;
  if (!deal || !validOffer(deal, line.year) || line.games <= 0) return null;
  const history = historyOf(c);
  if ((history.at(-1)?.year ?? -1) >= line.year) return null;
  const stat = (line as unknown as Record<string, number>)[deal.stat];
  const actual = Number.isFinite(stat) ? stat : 0;
  const met = actual >= deal.target;
  const grant = fundClinic && met && deal.pay >= 0.1 ? 0.1 : 0;
  const result = { ...deal, met, actual, ...(grant && { grant }) };
  let note = sponsorNames(sport)[deal.sponsor] + ' · ' + actual + ' / ' + deal.target + ' ' + deal.label + '. ';
  if (met) {
    const fans = Math.min(deal.fans, Math.max(0, 100 - c.fanbase));
    c.fanbase += fans;
    c.netWorth = tenth((c.netWorth ?? c.earnings * 0.45) + deal.pay - grant);
    note += payout(deal.pay) + ' earned and +' + fans + ' fan points.';
    if (grant) note += ' ' + payout(grant) + ' sent to the academy. ' + payout(deal.pay - grant) + ' banked.';
  } else {
    const loss = Math.min(c.morale, deal.morale);
    c.morale -= loss;
    note += loss ? 'Missed the target. Lost ' + loss + ' morale.' : 'No payout.';
  }
  return { note, grant, campaigns: [...history, result] };
}
