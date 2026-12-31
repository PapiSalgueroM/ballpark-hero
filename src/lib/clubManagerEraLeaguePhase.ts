import { UCL_LEAGUE, drawUclLeaguePhase, leaguePhasePots, type UclLeagueSlate } from './uclLeaguePhase';

type Region = (club: string) => string | null | undefined;

export interface HistoricEuropeanField {
  season?: number;
  direct: string[];
  domestic: string[];
  period: string[];
  additional: string[];
  country: Region;
  excluded: readonly string[];
}

/**
 * Prioritise earned places. Outside the simulated domestic competitions
 * use the era's known entrants, then the next domestic finishers. This
 * models qualification, it never claims these were the actual entrants.
 */
export function historicEuropeanField(input: HistoricEuropeanField, format: 'g8' | 'l36' = 'l36'): string[] | null {
  const size = format === 'g8' ? 32 : UCL_LEAGUE.clubs;
  const { direct, domestic, period, additional, country } = input;
  if (!direct.length || direct.length > size || new Set(direct).size !== direct.length) return null;
  const field = new Set<string>();
  const played = new Set(domestic);
  const excluded = new Set(input.excluded);
  const counts = new Map<string, number>();
  function add(club: string): boolean {
    if (field.size >= size || !club || excluded.has(club) || field.has(club)) return false;
    const association = country(club);
    if (!association || (association === 'Russia' && !(input.season && input.season >= 2018 && input.season <= 2021))) return false;
    const next = (counts.get(association) ?? 0) + 1;
    // Eight teams from one association cannot play in four pots of
    // nine with two opponents per pot and a two-opponent country cap.
    // The old group phase capped entry at five teams per association.
    if (next > (format === 'g8' ? 5 : 7)) return false;
    counts.set(association, next);
    field.add(club);
    return true;
  }
  for (const club of direct) if (!add(club)) return null;
  for (const club of period) if (!played.has(club)) add(club);
  for (const club of additional) if (played.has(club)) add(club);
  return field.size === size ? [...field] : null;
}

/**
 * Take the highest seed that leaves room for the remaining associations. If a pot has k clubs from a country with n entrants, those n
 * need 2n matches against the other 9-k clubs in the pot, each of which
 * can meet this country at most twice. The same pot must also pair its
 * members with other countries. Hence k <= min(9-n,4).
 */
function seededOrder(order: string[], country: Region): string[] | null {
  const totals = new Map<string, number>();
  for (const club of order) {
    const key = country(club);
    if (!key) return null;
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  const remaining = [...order];
  const output: string[] = [];
  for (let pot = 0; pot < UCL_LEAGUE.pots; pot++) {
    const used = new Map<string, number>();
    const need = new Map<string, number>();
    const capacity = (key: string) => Math.min(4, UCL_LEAGUE.potSize - totals.get(key)!);
    const left = UCL_LEAGUE.pots - 1 - pot;
    for (const club of remaining) {
      const key = country(club)!;
      need.set(key, (need.get(key) ?? 0) + 1);
    }
    for (const [key, n] of need) need.set(key, Math.max(0, n - left * capacity(key)));
    for (let i = 0; i < UCL_LEAGUE.potSize; i++) {
      const required = [...need.values()].reduce((a, b) => a + b, 0);
      const slots = UCL_LEAGUE.potSize - i;
      if (required > slots) return null;
      const index = remaining.findIndex(club => {
        const key = country(club)!;
        return (used.get(key) ?? 0) < capacity(key) && (required < slots || !!need.get(key));
      });
      if (index < 0) return null;
      const [club] = remaining.splice(index, 1);
      const key = country(club)!;
      output.push(club);
      used.set(key, (used.get(key) ?? 0) + 1);
      if (need.get(key)) need.set(key, need.get(key)! - 1);
    }
  }
  return output;
}

export function historicLeagueDraw(input: Parameters<typeof drawUclLeaguePhase>[0]): UclLeagueSlate | null {
  const pots = leaguePhasePots(input.field, input.holder, input.strengthOf);
  if (!pots) return null;
  const order = seededOrder(pots.flat(), input.assocOf);
  if (!order || (input.holder && order[0] !== input.holder)) return null;
  const rank = new Map(order.map((club, i) => [club, -i]));
  const slate = drawUclLeaguePhase({ ...input, strengthOf: club => rank.get(club)! });
  return slate && !slate.breaks && !slate.overCap ? slate : null;
}
