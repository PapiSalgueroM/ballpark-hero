import type { SportFormat } from './format';
import { teamSports } from './teamSports';
import { tour } from './tour';
import { racing } from './racing';
import { mma } from './mma';

export const formats: SportFormat[] = [...teamSports, ...racing, ...tour, mma];
export { careers, worldPath } from './directory';
