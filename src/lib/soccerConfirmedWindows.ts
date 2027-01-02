import type { CalDate } from './calDate';

// Men's international release dates shared by the two soccer games.
// See clubManagerInternationals.ts for the international match calendar and UEFA fixture
// sources. Keep approximate windows out of the player career calendar.
export const VERIFIED_WINDOWS: Record<string, { start: CalDate; end: CalDate }> = {
  '2026-sepoct': { start: { y: 2026, m: 9, d: 21 }, end: { y: 2026, m: 10, d: 6 } },
  '2026-nov': { start: { y: 2026, m: 11, d: 9 }, end: { y: 2026, m: 11, d: 17 } },
};
