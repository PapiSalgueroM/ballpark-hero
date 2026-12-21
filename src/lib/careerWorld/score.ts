import type { World } from './engine';

// Use the same 100-point scale across different field and fixture counts.
export function seasonScore(w: World) {
  const season = w.history[w.season - 1];
  return season ? Math.round(100 * (w.field.length - season.finish) / (w.field.length - 1)) : undefined;
}

export function campaignScore(table: { finished: boolean; schedule: unknown[]; score: number }) {
  return table.finished && table.schedule.length > 0 ? Math.round(50 * table.score / table.schedule.length) : undefined;
}
