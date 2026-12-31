import type { SportKey } from '@/data/homeFront';
import type { Discipline, Job } from './format';

interface CareerLink {
  title: string;
  icon: SportKey;
  id?: Discipline;
  athlete?: string;
  manager?: string;
  note: string;
}
export const careers: CareerLink[] = [
  { title: 'Soccer', icon: 'soccer', athlete: '/soccer-career', manager: '/club-manager', note: 'Academy, transfers and the title race' },
  { title: 'Pro football', icon: 'football', athlete: '/nfl-my-career', manager: '/front-office', note: 'Draft night, the cap and the postseason' },
  { title: 'Pro basketball', icon: 'basketball', athlete: '/nba-my-career', manager: '/nba-front-office', note: 'Minutes, contracts and the playoffs' },
  { title: 'Baseball', icon: 'baseball', athlete: '/mlb-my-career', manager: '/mlb-front-office', note: 'From the farm to the big leagues' },
  { title: 'Ice hockey', icon: 'hockey', athlete: '/nhl-my-career', manager: '/nhl-front-office', note: 'Lines, depth and a run at the Cup' },
  { title: 'College football', icon: 'college', id: 'cfb', manager: '/cfb-dynasty', note: 'Earn your snaps or build a programme' },
  { title: 'College basketball', icon: 'basketball', id: 'cbb', manager: '/cbb-dynasty', note: 'Court time and conference play' },
  { title: 'Formula racing', icon: 'f1', id: 'f1', note: 'Two cars, one pit wall' },
  { title: 'Stock car racing', icon: 'nascar', id: 'nascar', note: 'Stage points and the Chase' },
  { title: 'Tennis', icon: 'tennis', id: 'tennis', note: 'Surfaces, service games and tiebreaks' },
  { title: 'Golf', icon: 'golf', id: 'golf', note: 'Make the cut and manage Sunday risk' },
  { title: 'Aussie Rules', icon: 'aussie', id: 'afl', manager: '/aussie-rules-manager', note: 'Contested marks and ladder position' },
  { title: 'Rugby league', icon: 'rugby', id: 'nrl', manager: '/nrl-team-manager', note: 'Possession, field position and tries' },
  { title: 'Boxing', icon: 'combat', athlete: '/fight-career', manager: '/fight-promoter', note: 'Fight camps, opponents and promotion' },
  { title: 'Mixed martial arts', icon: 'combat', id: 'mma', note: 'A full division and seven fight nights' },
  { title: 'Athletics', icon: 'world', id: 'athletics', note: 'Qualifying marks and finals' },
];
export const worldPath = (id: Discipline, job: Job) => `/career-hub?sport=${id}&job=${job}`;

export const modes: Job[] = ['athlete', 'manager'];
export const jobs = { athlete: 'My Career', manager: 'Manager' };
export const saveKey = (sport: string, job: Job) => 'dukb:career-world:' + sport + ':' + job;
export const careerKeys = new Set(careers.flatMap(game => {
  const id = game.id;
  return id ? modes.map(job => saveKey(id, job)) : [];
}));
