import { soccerCareerSaveLockName, withCareerSaveLock } from './careerSaveLock';

export { hasCareerSaveLock as hasSoccerCareerSaveLock } from './careerSaveLock';

export function withSoccerCareerSaveLock<T>(saveKey: string, mutate: () => T): Promise<T> {
  return withCareerSaveLock(soccerCareerSaveLockName(saveKey), mutate);
}
