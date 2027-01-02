type Calendar = { startYear?: number; season?: number; historicalFrenchCalendar?: 1 };
type Line = { club: string; w: number; d: number; l: number; gf: number; ga: number; pts: number };

export function frenchMeetingsSeason(state: Calendar, league: string) {
  if (state.historicalFrenchCalendar !== 1 || !state.startYear || league !== 'ligue1' + state.startYear) return false;
  const year = state.startYear + (state.season ?? 1) - 1;
  return year >= 2022 && year <= 2025;
}

// Ligue 1 applies the mini-table to clubs still level after overall goal
// difference. Metz and Lorient in 2023/24 were level on all but away goals
// in the two meetings. The higher scorer overall finished below the other.
export function frenchMeetingStandings<T extends Line>(rows: T[], pairs: Record<string, [number, number]>) {
  const perClub = 2 * (rows.length - 1);
  if (![18, 20].includes(rows.length) || rows.some(row => row.w + row.d + row.l !== perClub)) return null;
  const order = [...rows].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga));
  const result: T[] = [];
  for (let start = 0; start < order.length;) {
    const first = order[start];
    let end = start + 1;
    while (end < order.length && order[end].pts === first.pts && order[end].gf - order[end].ga === first.gf - first.ga) end++;
    const group = order.slice(start, end);
    start = end;
    if (group.length === 1) {
      result.push(first);
      continue;
    }
    const keys = new Map<T, number[]>();
    for (const row of group) {
      let points = 0, gf = 0, ga = 0, away = 0, awayAll = 0;
      for (const other of rows) {
        if (other === row) continue;
        const visit = pairs[other.club + '|' + row.club];
        if (!visit) return null;
        awayAll += visit[1];
        if (!group.includes(other)) continue;
        const home = pairs[row.club + '|' + other.club];
        if (!home) return null;
        for (const [scored, conceded] of [home, [visit[1], visit[0]]]) {
          points += scored > conceded ? 3 : scored === conceded ? 1 : 0;
          gf += scored;
          ga += conceded;
        }
        away += visit[1];
      }
      keys.set(row, [points, gf - ga, gf, away, row.gf, awayAll]);
    }
    result.push(...group.sort((a, b) => {
      const left = keys.get(a)!, right = keys.get(b)!;
      for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return right[i] - left[i];
      return a.club.localeCompare(b.club);
    }));
  }
  return result;
}
