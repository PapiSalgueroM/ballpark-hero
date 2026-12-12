export const CLUB_MANAGER_SAVE_LOCK = 'dukb-cm-save:dukb-club-manager-save';
export const soccerCareerSaveLockName = (saveKey: string) => `dukb-soccer-save:${saveKey}`;
export const nrlCareerSaveLockName = (saveKey: string) => `dukb-nrl-save:${saveKey}`;
export const localCareerSaveLockName = (saveKey: string) => `dukb-career-save:${saveKey}`;

export function careerSaveLockName(path: string, saveKey: string): string | null {
  switch (path.split('?')[0]) {
    case '/soccer-career': return soccerCareerSaveLockName(saveKey);
    case '/club-manager': return CLUB_MANAGER_SAVE_LOCK;
    case '/nrl-team-manager': return nrlCareerSaveLockName(saveKey);
    case '/rebuild':
    case '/wonderkid-factory':
    case '/hall-of-champions':
    case '/cfb-dynasty':
    case '/cbb-dynasty':
    case '/nba-front-office':
    case '/front-office':
    case '/mlb-front-office':
    case '/nhl-front-office':
    case '/aussie-rules-manager':
    case '/fight-gym':
    case '/fight-career':
    case '/fight-promoter':
    case '/idle-arena':
    case '/stadium-tycoon':
    case '/nba-my-career':
    case '/nfl-my-career':
    case '/mlb-my-career':
    case '/nhl-my-career': return localCareerSaveLockName(saveKey);
    default: return null;
  }
}

export function hasCareerSaveLock(): boolean {
  return typeof globalThis.navigator?.locks?.request === 'function';
}

/** Runs the full save decision while the browser grants this tab the named lock. */
export async function withCareerSaveLock<T>(name: string, mutate: () => T | PromiseLike<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  if (typeof locks?.request !== 'function') return mutate();
  return locks.request(name, { mode: 'exclusive' }, mutate);
}
