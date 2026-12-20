import { nflCareerPlayers } from '@/data/nflCareerPlayers';
import { normalizeName } from '@/lib/playerSearch';

// Positive evidence only. Each row names the franchise where the player
// appeared. Draft status, passing seasons and Pro Bowls are career clues.
const rows = [
  // Player, team, overall pick, yards in a 4,000+ season, Pro Bowl season
  ['Joe Burrow', 'Bengals', 1, 4918, 2022],
  ['Carson Palmer', 'Bengals', 1, 4035, 2005],
  ['Jared Goff', 'Lions', 1, 4575, 2022],
  ['Matthew Stafford', 'Lions', 1, 5038, 2014],
  ['Trevor Lawrence', 'Jaguars', 1, 4113, 2022],
  ['Alex Smith', 'Chiefs', 1, 4042, 2017],
  ['Michael Vick', 'Eagles', 1, null, 2010],
  ['Sam Bradford', 'Eagles', 1, null, null],
  ['Drew Bledsoe', 'Bills', 1, 4359, 2002],
  ['David Carr', 'Texans', 1, null, null],
  ['C.J. Stroud', 'Texans', 2, 4108, 2023],
  ['Patrick Mahomes', 'Chiefs', 10, 5097, 2018],
  ['Josh Allen', 'Bills', 7, 4544, 2020],
] as const;

export function nflRecordMatch(key: string, column: string, row: string): string | null {
  const record = rows.find(([name]) => normalizeName(name) === key);
  if (!record) return null;
  const [name, team, pick, passing, proBowl] = record;
  const matches = (clue: string) => clue === team
    || (clue === '#1 Overall Draft Pick' && pick === 1)
    || (clue === '4,000-Yard Passing Season' && passing !== null && passing >= 4000)
    || (clue === 'Pro Bowler' && proBowl !== null);
  return matches(column) && matches(row) ? name : null;
}

export const recordNames = rows.map(([name]) => name);

export const localNflNames = Array.from(new Set([...recordNames, ...nflCareerPlayers.map(player => player.name)]));
const reportNames = new Map(localNflNames.map(name => [normalizeName(name), name]));
export const knownNflReportName = (key: string) => reportNames.get(key);
