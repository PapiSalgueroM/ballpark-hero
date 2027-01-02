interface Entry {
  club: string;
  financialRuling?: { response: string; deduction: number; season: number };
  w: number; d: number; l: number; gf: number; ga: number; pts: number;
}

export interface LeagueFinish {
  clubs: readonly string[];
  table: readonly Entry[];
  results: Record<string, [number, number]>;
  season?: number;
}

// Rebuild each row from the two scores against every other club. Check the
// saved financial decision separately so one penalty cannot be counted twice.
export function completeLeagueFinish(field: LeagueFinish, size: number): boolean {
  const { clubs, table, results } = field;
  if (!Array.isArray(clubs) || clubs.length !== size || new Set(clubs).size !== size
    || !clubs.every(n => typeof n === 'string' && n.length && !n.includes('|'))
    || !Array.isArray(table) || table.length !== size || new Set(table.map(t => t?.club)).size !== size
    || !results || Object.keys(results).length !== size * (size - 1)) return false;
  for (const row of table) {
    if (!row || !clubs.includes(row.club)) return false;
    let w = 0, d = 0, l = 0, gf = 0, ga = 0;
    for (const other of clubs) {
      if (other === row.club) continue;
      for (const home of [true, false]) {
        const score = results[home ? row.club + '|' + other : other + '|' + row.club];
        if (!Array.isArray(score) || score.length !== 2 || !score.every(n => Number.isSafeInteger(n) && n >= 0)) return false;
        const mine = score[home ? 0 : 1], theirs = score[home ? 1 : 0];
        gf += mine;
        ga += theirs;
        if (mine > theirs) w++;
        else if (mine === theirs) d++;
        else l++;
      }
    }
    const ruling = row.financialRuling;
    if (ruling && (ruling.season !== field.season || !Number.isSafeInteger(ruling.season) || ruling.season < 1
      || !(ruling.response === 'settle' && ruling.deduction === 3
        || ruling.response === 'defend' && [0, 6].includes(ruling.deduction)
        || ruling.response === 'restructure' && ruling.deduction === 9))) return false;
    if (w !== row.w || d !== row.d || l !== row.l || gf !== row.gf || ga !== row.ga
      || row.pts !== w * 3 + d - (ruling?.deduction ?? 0)) return false;
  }
  return true;
}
