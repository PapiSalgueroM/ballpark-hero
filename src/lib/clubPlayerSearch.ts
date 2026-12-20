import { normalizeName } from './playerSearch';

function words(value: string) {
  return normalizeName(value).replace(/['’‘.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Resolve only against the player's current world. Match a reordered name,
// punctuation variants and a player plus club without inventing aliases.
export function clubPlayerSearch(query: string) {
  const folded = words(query);
  const parts = folded.split(' ');
  const matches = (name: string, club = '') => {
    if (!folded) return true;
    const text = words(club ? name + ' ' + club : name);
    return text.includes(folded) || parts.every(part => text.includes(part));
  };
  return { active: !!folded, matches };
}

export type ClubSearchTarget = { query: string; mode: 'buy' | 'free' };
