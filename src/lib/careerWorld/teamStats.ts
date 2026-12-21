import type { World } from './engine';

type Match = World['events'][number];
interface Sample {
  games: number;
  total: number;
  attempts: number | null;
  high: number;
}

// A finished season appears both in history and on the current desk. Use its
// desk copy once and keep the original team when looking back after a move.
export function recordedSeasons(w: World) {
  return [...w.history.filter(h => h.season < w.season)
    .map(h => ({ season: h.season, team: h.entries[0].team, events: h.events })),
    { season: w.season, team: w.field[0].team, events: w.events }];
}

export function teamStats(events: Match[]) {
  const samples = new Map<string, Sample>();
  let wins = 0, losses = 0, draws = 0, scored = 0, allowed = 0, grades = 0;
  let best: Match | undefined;
  for (const event of events) {
    const result = /^([WLD]) (\d+)-(\d+)$/.exec(event.marks[0]);
    if (!result) continue;
    wins += Number(result[1] === 'W');
    losses += Number(result[1] === 'L');
    draws += Number(result[1] === 'D');
    scored += Number(result[2]);
    allowed += Number(result[3]);
    grades += event.performance;
    if (!best || event.performance > best.performance) best = event;

    for (const { label, value } of event.stats) {
      // Never add a rounded rate. The league box score includes the actual
      // numerator and denominator, so reconstruct it on the affected nights.
      const rate = label === 'Tries per completed set';
      const raw = rate ? event.stats.find(s => s.label === 'Tries')?.value + '/' +
        event.stats.find(s => s.label === 'Completed sets')?.value.split('/')[0] : value;
      if (!/^-?\d+(?:\/\d+)?$/.test(raw)) continue;
      const [count, attempts] = raw.split('/').map(Number);
      const sample = samples.get(label) ?? { games: 0, total: 0, attempts: null, high: -Infinity };
      sample.games++;
      sample.total += count;
      if (attempts !== undefined) sample.attempts = (sample.attempts ?? 0) + attempts;
      sample.high = Math.max(sample.high, count);
      samples.set(label, sample);
    }
  }
  const games = wins + losses + draws;
  const rows = [...samples].map(([label, sample]) => {
    const { games, total, attempts, high } = sample;
    const rate = label === 'Tries per completed set';
    return {
      label, games,
      total: attempts === null ? String(total) : total + '/' + attempts,
      average: attempts === null ? (total / games).toFixed(1) : !attempts ? 'N/A'
        : rate ? (total / attempts).toFixed(2) : (100 * total / attempts).toFixed(1) + '%',
      high: attempts === null ? high : null,
    };
  });
  return { games, wins, losses, draws, scored, allowed, grade: games ? (grades / games).toFixed(1) : 'N/A', rows, best };
}
