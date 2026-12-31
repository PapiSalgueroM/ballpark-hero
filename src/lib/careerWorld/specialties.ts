import type { World } from './engine';
import type { Discipline } from './format';

export type Specialty = 'attack' | 'control';
export type SpecialtyAction = { type: 'specialty'; id: Specialty | null; season: number; round: number };
type Event = World['events'][number];
type SkillIndex = 0 | 1 | 2;
type Target = { goal: string; hits: (e: Event) => boolean };
type Route = Target & { name: string; skill: SkillIndex };
const value = (e: Event, label: string) => e.stats.find(s => s.label === label)?.value;
const count = (e: Event, label: string) => Number.parseInt(value(e, label) ?? '', 10);
const atLeast = (label: string, n: number): Target => ({
  goal: n + '+ ' + label.toLowerCase(), hits: e => count(e, label) >= n,
});
const custom = (goal: string, hits: Target['hits']): Target => ({ goal, hits });
const path = (name: string, skill: SkillIndex, target: Target): Route => ({ name, skill, ...target });

// Each stat is taken from the final box score, including the position played
// that week. Retraining never erases a qualifying performance.
const football: Record<string, [Target, Target]> = {
  Quarterback: [atLeast('Passing yards', 180), custom('Complete 12+ throws', e => count(e, 'Completions / attempts') >= 12)],
  'Running back': [atLeast('Rushing yards', 65), atLeast('Carries', 10)],
  'Wide receiver': [atLeast('Receiving yards', 55), custom('Catch 4+ passes', e => count(e, 'Catches / targets') >= 4)],
  Linebacker: [custom('Record a sack or interception', e => count(e, 'Sacks') > 0 || count(e, 'Interceptions') > 0), atLeast('Tackles', 5)],
  Cornerback: [atLeast('Passes defended', 1), atLeast('Tackles', 3)],
};
const league: Record<string, [Target, Target]> = {
  Fullback: [atLeast('Run metres', 100), atLeast('Try assists', 1)],
  'Outside back': [atLeast('Run metres', 95), atLeast('Runs', 10)],
  'Middle forward': [atLeast('Run metres', 75), atLeast('Tackles', 18)],
  Hooker: [atLeast('Try assists', 1), atLeast('Tackles', 20)],
  Halfback: [atLeast('Try assists', 1), atLeast('Kick metres', 180)],
};

function positionTarget(table: typeof football, role: string, index: 0 | 1): Target {
  return custom(table[role][index].goal, event => !!table[event.role]?.[index].hits(event));
}

function routes(sport: Discipline, coach: boolean, role: string): [Route, Route] {
  switch (sport) {
    case 'cfb': return coach ? [
      path('Chunk plays', 0, atLeast('Total yards', 320)), path('Disguise coverage', 1, atLeast('Takeaways', 1)),
    ] : [path('Impact snaps', 0, positionTarget(football, role, 0)), path('Assignment discipline', 1, positionTarget(football, role, 1))];
    case 'cbb': return coach ? [
      path('Five out', 0, atLeast('Three-pointers made', 6)), path('Press break', 2, custom('12 or fewer turnovers', e => count(e, 'Turnovers') <= 12)),
    ] : [path('Heat check', 0, atLeast('Points', 12)), path('Extra possession', 1, custom('6+ rebounds and assists combined', e => count(e, 'Rebounds') + count(e, 'Assists') >= 6))];
    case 'afl': return coach ? [
      path('Forward press', 0, atLeast('Goals', 10)), path('Territory game', 1, atLeast('Inside 50s', 40)),
    ] : [path('Overlap run', 0, atLeast('Disposals', 15)),
      path('Contest craft', 1, custom('3+ clearances, marks or tackles in one category', e => ['Clearances','Marks','Tackles'].some(s => count(e, s) >= 3)))];
    case 'nrl': return coach ? [
      path('Short side raid', 0, atLeast('Tries', 3)), path('Set management', 1, custom('Complete 20+ sets', e => count(e, 'Completed sets') >= 20)),
    ] : [path('Break the line', 0, positionTarget(league, role, 0)), path('Field position', 1, positionTarget(league, role, 1))];
    case 'f1': return coach ? [
      path('Split strategy', 2, custom('Both cars earn points', e => !!e.cars?.every(c => c.base + c.bonus > 0))),
      path('Clean weekend', 1, custom('Bring both cars to the finish', e => !!e.cars?.every(c => !c.out))),
    ] : [path('Pole hunter', 0, custom('Start in the top six', e => (e.cars?.[0].grid ?? Infinity) <= 6)),
      path('Traffic management', 2, custom('Finish ahead of your grid position', e => Number(e.marks[0].replace(/^P/, '')) < (e.cars?.[0].grid ?? 0)))];
    case 'nascar': return coach ? [
      path('Stage hunters', 2, custom('Earn 6+ combined stage points', e => !!e.cars && e.cars[0].bonus + e.cars[1].bonus >= 6)),
      path('Draft partners', 1, custom('Both cars finish inside the top 15', e => e.marks.slice(0,2).every(m => Number(m.replace(/^P/, '')) <= 15))),
    ] : [path('Stage sprint', 2, atLeast('Stage points', 4)), path('Hold the groove', 0, custom('Finish in the top 12', e => Number(e.marks[0].replace(/^P/, '')) <= 12))];
    case 'tennis': return coach ? [
      path('Return patterns', 1, atLeast('Breaks of serve', 4)), path('Tournament pacing', 2, atLeast('Matches won', 1)),
    ] : [path('Wide serve', 0, atLeast('Aces', 6)), path('Early return', 1, atLeast('Breaks of serve', 2))];
    case 'golf': return coach ? [
      path('Pin hunting', 1, atLeast('Birdies', 10)), path('Safe landing zones', 0, custom('One penalty stroke or fewer', e => count(e, 'Penalty strokes') <= 1)),
    ] : [path('Birdie streak', 2, atLeast('Birdies', 8)), path('Weekend regular', 1, custom('Make the cut', e => /^P\d+ /.test(e.marks[0])))];
    case 'athletics': return [
      path(coach ? 'Peak timing' : 'Final burst', 0, custom('Reach the final with 65+ performance', e => value(e, 'Qualification') === 'Finalist' && e.performance >= 65)),
      path(coach ? 'Qualification plan' : 'Heat control', 2, custom('Qualify for the final', e => value(e, 'Qualification') === 'Finalist')),
    ];
    case 'mma': return [
      path(coach ? 'Finish drills' : 'Closer', 0, custom('Win by stoppage', e => e.marks[0].startsWith('W · R'))),
      path(coach ? 'Deep water camp' : 'Distance fighter', 2, custom('Reach round three', e => count(e, 'Rounds') === 3)),
    ];
  }
}

export function specialties(w: World) {
  const events = w.history.flatMap(h => h.events);
  if (w.history.length < w.season) events.push(...w.events);
  return routes(w.sport, w.job === 'manager', w.role).map((route, i) => {
    const id: Specialty = i ? 'control' : 'attack';
    const completed = events.filter(e => e.marks[0] !== 'Bye' && route.hits(e));
    const progress = completed.length;
    const rank = [1, 3, 6].filter(n => progress >= n).length;
    const bonuses = i ? [3,5,7] : [6,9,12];
    const bonus = bonuses[rank - 1] ?? 0;
    return { ...route, id, progress, rank, bonus, bonuses, energyCost: i ? 0 : 5, last: completed[progress - 1] };
  });
}
