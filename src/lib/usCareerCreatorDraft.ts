import type { UsCareerDraft } from '@/components/us-career/UsCareerCreator';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import { usCareerArchetypeForPosition, type UsCareerCreate } from '@/lib/usCareerSport';
import type { UsSport } from '@/lib/usCareerToCoach';
import {
  ACCESSORIES, BOOTS, CELEBRATIONS, FACIAL_HAIR, HAIR_COLORS, HAIRSTYLES, SKIN_TONES,
  type PlayerAppearance,
} from '@/lib/soccerCareerAppearance';

const keyFor = (sport: UsSport) => `dukb-${sport}-career-creator-v1`;
const appearanceOptions = {
  skinTone: SKIN_TONES, hairstyle: HAIRSTYLES, hairColor: HAIR_COLORS, facialHair: FACIAL_HAIR,
  celebration: CELEBRATIONS, boots: BOOTS, accessory: ACCESSORIES,
};

function isAppearance(value: unknown): value is PlayerAppearance {
  return value !== null && typeof value === 'object'
    && Object.entries(appearanceOptions).every(([key, options]) =>
      options.some(option => option.id === (value as Record<string, unknown>)[key]));
}

function isCreatorDraft(draft: Partial<UsCareerDraft> | null, create: UsCareerCreate): draft is UsCareerDraft {
  return draft !== null && typeof draft === 'object'
    && typeof draft.nameInput === 'string' && draft.nameInput.length <= 24
    && create.eras.some(era => era.id === draft.eraId)
    && usCareerArchetypeForPosition(create, draft.pos, draft.archetypeId) !== undefined
    && isAppearance(draft.appearance);
}

export function readUsCareerCreatorDraft(sport: UsSport, create: UsCareerCreate, careerKey: string) {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(keyFor(sport));
    if (raw === null || localStorage.getItem(careerKey)) return { raw, draft: null };
    const draft = JSON.parse(raw);
    return { raw, draft: isCreatorDraft(draft, create) ? draft : null };
  } catch {
    return { raw, draft: null };
  }
}

export type CreatorDraftSaveResult = 'saved' | 'failed' | 'moved';

export function keepUsCareerCreatorDraft(
  sport: UsSport, careerKey: string, expected: string | null, bytes: string,
): CreatorDraftSaveResult {
  const key = keyFor(sport);
  try {
    if (localStorage.getItem(careerKey) !== null) return 'moved';
    const current = localStorage.getItem(key);
    if (current === bytes) return 'saved';
    if (current !== expected) return 'moved';
    return safeSetItem(key, bytes) && localStorage.getItem(key) === bytes ? 'saved' : 'failed';
  } catch {
    return 'failed';
  }
}

export function clearUsCareerCreatorDraft(sport: UsSport, expected: string | null) {
  if (expected === null) return;
  const key = keyFor(sport);
  try {
    if (localStorage.getItem(key) === expected) localStorage.removeItem(key);
  } catch { /* The accepted career already contains the setup. */ }
}

export function keepReturningCreatorDraft(sport: Exclude<UsSport, 'nba'>, previous: string | null, current: string): boolean {
  const key = keyFor(sport);
  return safeLocalStorage.getItem(key) === previous && safeSetItem(key, current);
}
