import { germanSecondTierRecord } from './soccerGermanSecondTier';
import type { Membership } from './clubManagerMembership';

const opening = new Map<number, string[]>();
export function germanChallengers(year: number): readonly string[] | undefined {
  if (![2005, 2010, 2015, 2020].includes(year)) return;
  if (!opening.has(year)) {
    const names = germanSecondTierRecord(year)?.map(t => t.club).sort();
    if (names?.length === 18 && new Set(names).size === 18) opening.set(year, names);
  }
  return opening.get(year);
}

export function germanMembership(raw: unknown, year: number, original: readonly string[]): Membership | null {
  const initial = germanChallengers(year);
  if (!initial || original.length !== 18 || !raw || Array.isArray(raw) || typeof raw !== 'object') return null;
  const top = 'bundesliga' + year, second = 'zweite' + year;
  const fields = raw as Membership;
  if (Object.keys(fields).length !== 2 || !Object.prototype.hasOwnProperty.call(fields, top) || !Object.prototype.hasOwnProperty.call(fields, second)) return null;
  const rest = new Set(original.concat(initial));
  if (rest.size !== 36) return null;
  for (const id of [top, second]) {
    const clubs = fields[id];
    if (!Array.isArray(clubs) || clubs.length !== 18 || !clubs.every(n => typeof n === 'string' && rest.delete(n))) return null;
  }
  return rest.size ? null : { [top]: fields[top].slice(), [second]: fields[second].slice() };
}
