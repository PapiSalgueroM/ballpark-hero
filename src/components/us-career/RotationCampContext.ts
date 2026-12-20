import { createContext, type ReactNode } from 'react';
import type { nbaCampSaveRevision } from '@/lib/nbaCampSaveRevision';
import type { NBA_ROTATION_CAMP } from '@/lib/nbaRotationCamp';
import type { NbaRotationCamp } from '@/components/nba-my-career/NbaRotationCamp';
import type { UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

export const RotationCampContext = createContext<(typeof NBA_ROTATION_CAMP & {
  Panel: typeof NbaRotationCamp;
  saveRevision: typeof nbaCampSaveRevision;
  annual: UsCareerSport['campBattle'];
  review: (season: UsCareerSeason) => ReactNode;
}) | null>(null);
