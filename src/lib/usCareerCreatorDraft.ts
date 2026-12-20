import type { UsCareerDraft } from '@/components/us-career/UsCareerCreator';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import type { UsCareerCreate } from '@/lib/usCareerSport';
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
    && create.positions.some(pos => pos === draft.pos)
    && create.archetypes[draft.pos].some(archetype => archetype.id === draft.archetypeId)
    && isAppearance(draft.appearance);
}

export function readUsCareerCreatorDraft(sport: UsSport, create: UsCareerCreate, careerKey: string) {
  const raw = safeLocalStorage.getItem(keyFor(sport));
  if (raw === null || safeLocalStorage.getItem(careerKey)) return { raw, draft: null };
  try {
    const draft = JSON.parse(raw);
    return { raw, draft: isCreatorDraft(draft, create) ? draft : null };
  } catch {
    return { raw, draft: null };
  }
}

// Only durable storage counts for a setup that must survive a reload.
// Never advance the caller's expected bytes after a refused or silent write.
export function keepUsCareerCreatorDraft(sport: UsSport, careerKey: string | null, previous: string | null, current: string) {
  const key = keyFor(sport);
  try {
    if (careerKey && localStorage.getItem(careerKey) !== null) return 'changed';
    const actual = localStorage.getItem(key);
    if (actual === current) return 'saved';
    if (actual !== previous) return 'changed';
    if (!safeSetItem(key, current)) return 'unavailable';
    return localStorage.getItem(key) === current ? 'saved' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export function clearUsCareerCreatorDraft(sport: UsSport, expected: string | null) {
  const key = keyFor(sport);
  if (expected !== null && safeLocalStorage.getItem(key) === expected) safeLocalStorage.removeItem(key);
}

export function keepReturningCreatorDraft(sport: UsSport, previous: string | null, current: string): boolean {
  // This handoff intentionally still has a prospect save until readback.
  return keepUsCareerCreatorDraft(sport, null, previous, current) === 'saved';
}
