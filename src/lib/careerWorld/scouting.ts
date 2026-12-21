import type { World } from './engine';
import type { SportFormat } from './format';

const parse = (mark: string) => /^[WDL] (\d+)-(\d+)$/.exec(mark);

export function fixtureList(f: SportFormat, w: World, round: number) {
  const event = w.events[round];
  return (f.fixtures?.(round, w.season) ?? []).map(([h, a]) => {
    const score = event && parse(event.marks[h]);
    const home = w.field[h], away = w.field[a];
    return { home, away, mine: h === 0 || a === 0, score: score ? [Number(score[1]), Number(score[2])] : null };
  });
}

export function formGuide(w: World, id: number) {
  const played = w.events.map(e => e.marks[id]).filter(mark => parse(mark));
  let wins = 0, draws = 0, scored = 0, conceded = 0;
  for (const mark of played) {
    const score = parse(mark)!;
    wins += Number(mark.startsWith('W'));
    draws += Number(mark.startsWith('D'));
    scored += Number(score[1]);
    conceded += Number(score[2]);
  }
  const total = played.length;
  return {
    wins, draws, losses: total - wins - draws,
    scored: total ? (scored / total).toFixed(1) : null,
    conceded: total ? (conceded / total).toFixed(1) : null,
    recent: played.slice(-5),
  };
}

// Match by club name in each archived field. Moving to a new team swaps
// field positions, and a completed season appears on both desks.
export function previousMeetings(f: SportFormat, w: World, left: string, right: string) {
  const seasons = [...w.history.filter(h => h.season < w.season), { season: w.season, entries: w.field, events: w.events }];
  return seasons.flatMap(({ season, events, entries }) => {
    const x = entries.findIndex(p => p.team === left);
    const y = entries.findIndex(p => p.team === right);
    return events.flatMap((event, round) => {
      const pairing = f.fixtures?.(round, season).find(([h, a]) => (h === x && a === y) || (h === y && a === x));
      if (!pairing || !parse(event.marks[x])) return [];
      return [{ season, round, home: pairing[0] === x, mark: event.marks[x] }];
    });
  }).reverse();
}
