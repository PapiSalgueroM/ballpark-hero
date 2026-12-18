// Public-domain openfootball match records. Each edition is fetched only when selected.
export interface Fixture {
  stage: string;
  date: string;
  ground: string;
  teams: string[];
  score: number[];
  pens?: number[];
  starters: string[][];
  captains: string[];
  goals: string[][];
}
export interface Edition { matches: Fixture[]; source: string; blob: string }
export const hosts: Record<number, string> = {
  1950: 'Brazil', 1954: 'Switzerland', 1958: 'Sweden', 1962: 'Chile', 1966: 'England',
  1970: 'Mexico', 1974: 'West Germany', 1978: 'Argentina', 1982: 'Spain', 1986: 'Mexico', 1990: 'Italy',
};
export const years = Object.keys(hosts).map(Number);
const editions = import.meta.glob<Edition>('../../data/classicCup/*.json', { import: 'default' });
export function loadYear(year: number) {
  return editions['../../data/classicCup/' + year + '.json']();
}

export function fixtures(data: Edition, side: string) {
  return data.matches.filter(m => m.teams.includes(side)).map(m => {
    const i = m.teams.indexOf(side), j = 1 - i;
    return { ...m, side, opponent: m.teams[j], xi: m.starters[i], rivals: m.starters[j],
      captain: m.captains[i], rivalCaptain: m.captains[j], scored: m.goals[i],
      ours: m.score[i], theirs: m.score[j], kicks: m.pens ? [m.pens[i], m.pens[j]] : null };
  });
}
export type Match = ReturnType<typeof fixtures>[number];

export function scout(schedule: Match[]) {
  const names = new Set(schedule.flatMap(g => g.xi));
  return [...names].map(name => {
    const starts = schedule.filter(m => m.xi.includes(name)).length;
    const goals = schedule.flatMap(m => m.scored).filter(n => n === name).length;
    const captain = schedule.some(m => m.captain === name);
    const rating = Math.min(96, 66 + Math.round(14 * starts / schedule.length) + (captain ? 4 : 0) + Math.min(12, goals * 3));
    return { name, starts, goals, captain, rating };
  }).sort((a,b) => b.rating - a.rating || b.starts - a.starts || a.name.localeCompare(b.name));
}

export function strength(matches: Match[]) {
  const margin = matches.reduce((sum, m) => sum + Math.max(-3, Math.min(3, m.ours - m.theirs)), 0);
  return Math.max(60, Math.min(94, 76 + Math.round(margin / matches.length * 6)));
}

export function archiveScore(m: Match) {
  return m.ours + '–' + m.theirs + (m.kicks ? ' (' + m.kicks.join('–') + ' pens)' : '');
}
