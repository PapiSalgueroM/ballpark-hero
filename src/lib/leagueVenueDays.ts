type LeagueMatch = [home: number, away: number, matchday: number];
type VenueFactor = { edges: Int16Array; cycles: number[][] };

const MATCHING_LIMIT = 1024;

/**
 * A directed cycle of even length fits two matchdays. Alternate its fixtures
 * and each club hosts once and visits once without playing twice in a day.
 * A full schedule needs four disjoint sets of these cycles. Opponents and
 * venues come from the draw, and only their matchdays are chosen here.
 */
export function layBalancedVenueDays(
  matches: readonly LeagueMatch[],
  clubCount: number,
  random: () => number,
): LeagueMatch[] | null {
  const outgoing = Array.from({ length: clubCount }, (): number[] => []);
  matches.forEach(([home], edge) => outgoing[home].push(edge));
  const used = new Uint8Array(matches.length);
  const clubs = outgoing.map((_, club) => club);
  const offset = new Uint8Array(clubCount);
  const byHome = new Int16Array(clubCount);
  const byAway = new Int16Array(clubCount);
  const visited = new Uint8Array(clubCount);
  let remaining = MATCHING_LIMIT;

  function matchClub(home: number, search: number): boolean {
    const options = outgoing[home];
    for (let i = 0; i < options.length; i++) {
      const edge = options[(offset[home] + i) % options.length];
      const away = matches[edge][1];
      if (used[edge] || visited[away] === search) continue;
      visited[away] = search;
      if (byAway[away] < 0 || matchClub(byAway[away], search)) {
        byAway[away] = home;
        byHome[home] = edge;
        return true;
      }
    }
    return false;
  }

  function drawFactor(): Int16Array | null {
    if (remaining === 0) return null;
    remaining--;
    const order = [...clubs];
    clubs.forEach(club => { offset[club] = Math.floor(random() * outgoing[club].length); });
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    byAway.fill(-1);
    visited.fill(0);
    return order.every((home, i) => matchClub(home, i + 1)) ? byHome.slice() : null;
  }

  function evenCycles(edges: Int16Array): number[][] | null {
    const seen = new Uint8Array(clubCount);
    const cycles: number[][] = [];
    for (const start of clubs) {
      if (seen[start]) continue;
      const cycle: number[] = [];
      let club = start;
      do {
        const edge = edges[club];
        if (edge < 0) return null;
        seen[club] = 1;
        cycle.push(edge);
        club = matches[edge][1];
      } while (!seen[club]);
      if (club !== start || cycle.length % 2) return null;
      cycles.push(cycle);
    }
    return cycles;
  }

  function pickEvenFactor(attempts: number): VenueFactor | null {
    for (let attempt = 0; attempt < attempts; attempt++) {
      const edges = drawFactor();
      if (!edges) return null;
      const cycles = evenCycles(edges);
      if (cycles) return { edges, cycles };
    }
    return null;
  }

  while (remaining) {
    used.fill(0);
    const first = pickEvenFactor(20);
    if (!first) continue;
    first.edges.forEach(edge => { used[edge] = 1; });
    for (let attempt = 0; attempt < 5 && remaining; attempt++) {
      const second = pickEvenFactor(16);
      if (!second) continue;
      second.edges.forEach(edge => { used[edge] = 1; });
      for (let last = 0; last < 12 && remaining; last++) {
        const third = pickEvenFactor(1);
        if (!third) continue;
        const lastEdges = Int16Array.from(outgoing, (options, home) =>
          options.find(edge => !used[edge] && edge !== third.edges[home]) ?? -1);
        const lastCycles = evenCycles(lastEdges);
        if (!lastCycles) continue;
        return [first.cycles, second.cycles, third.cycles, lastCycles].flatMap((cycles, window) =>
          cycles.flatMap(cycle => {
            const firstDay = Math.floor(random() * 2);
            return cycle.map((edge, i): LeagueMatch => {
              const [home, away] = matches[edge];
              return [home, away, 2 * window + (firstDay + i) % 2];
            });
          }));
      }
      second.edges.forEach(edge => { used[edge] = 0; });
    }
  }
  return null;
}
