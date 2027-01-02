import { ERA_LEAGUES, type CareerState } from '@/lib/clubManager';

// The calendar belongs to the same saved Bundesliga field. A half-time save
// has not finished that league round. Cup dates never move this table.
export function germanDivisionClock(career: CareerState) {
  const { startYear: year, worldSeed: seed } = career;
  if (career.historicalGermanOpening === 1 || career.historicalGermanTier !== 1 || !year || ![2005, 2010, 2015, 2020].includes(year)
    || !career.eraId || career.eraId !== 'era' + year || career.customClub
    || (career.leagueOverrides && (career.historicalGermanPyramid !== 1 || career.season === 1))
    || seed === undefined || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff
    || !Number.isInteger(career.season) || career.season < 1) return null;
  if (career.season > 1) return { year, seed, completed: 34, archive: true };
  const id = 'bundesliga' + year;
  const members = ERA_LEAGUES[career.eraId]?.find(l => l.id === id)?.clubs;
  if (!members || members.length !== 18) return null;
  const home = members.includes(career.clubName);
  const league = home ? undefined : career.world?.[id];
  const rows = home ? career.table : league?.table;
  if (rows?.length !== 18 || new Set(rows.map(t => t?.club)).size !== 18
    || !rows.every(t => t && members.includes(t.club))) return null;
  const completed = rows[0].w + rows[0].d + rows[0].l;
  if (completed > 34 || (league && league.round !== completed)
    || !rows.every(t => [t.w, t.d, t.l].every(n => Number.isInteger(n) && n >= 0) && t.w + t.d + t.l === completed)
    || rows.reduce((sum, row) => sum + row.w - row.l, 0) !== 0) return null;
  return { year, seed, completed, archive: false };
}
