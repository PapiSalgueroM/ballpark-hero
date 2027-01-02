/** The opening catalogue stays immutable. A swap may move clubs only within
 * one edition. Validate against its actual lineups before importing a board. */
type Division = { id: string; clubs: string[] };
export type Membership = Record<string, string[]>;

export function sameLeagueMembers(a: string[], b: string[]): boolean {
  const set = new Set(a);
  // Count each club once on either side. A duplicated fixture entry must
  // never take another club's place in a supposedly identical draw.
  return a.length === b.length && set.size === a.length && b.every(club => set.delete(club));
}

export function checkedMembership(raw: unknown, leagues: Division[]): Membership | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Membership = {};
  for (const [id, clubs] of Object.entries(raw)) {
    const original = leagues.find(l => l.id === id);
    if (!original || !Array.isArray(clubs) || clubs.length !== original.clubs.length
      || !clubs.every(c => typeof c === 'string')) return null;
    if (!sameLeagueMembers(clubs, original.clubs)) out[id] = [...clubs];
  }
  if (!Object.keys(out).length) return null;
  const remaining = new Set(leagues.flatMap(l => l.clubs));
  for (const league of leagues) {
    for (const club of out[league.id] ?? league.clubs) if (!remaining.delete(club)) return null;
  }
  return remaining.size ? null : out;
}
