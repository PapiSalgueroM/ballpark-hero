import { GERMAN_SECOND_TIER } from '@/data/soccerGermanSecondTier';
import { recordedGermanPlayoff } from './soccerBundesligaPlayoff';

// The league records, career employers and existing playoff reports use
// different short names. Keep the existing keys in their respective saves.
export function germanLedgerName(club: string) {
  return aliases.get(club) ?? club;
}
const aliases = new Map([
  ['Duisburg', 'MSV Duisburg'], ['Hansa Rostock', 'FC Hansa Rostock'],
  ['Köln', 'Koln'], ['Nürnberg', 'Nurnberg'], ['Hertha BSC', 'Hertha Berlin'],
  ['Eintracht Frankfurt', 'Frankfurt'], ['Greuther Fürth', 'Greuther Furth'],
  ['Ingolstadt', 'FC Ingolstadt 04'], ['RB Leipzig', 'Leipzig'],
  ['Bayer Leverkusen', 'Leverkusen'], ['Borussia Dortmund', 'Dortmund'],
]);

export function germanSecondTierRecord(year: number) {
  if (!Number.isSafeInteger(year)) return null;
  const season = GERMAN_SECOND_TIER[year];
  if (!season) return null;
  const automatic = year < 2008 ? 3 : 2;
  const playoff = recordedGermanPlayoff(year);
  if (automatic === 2 && (!playoff || germanLedgerName(season[2][0]) !== germanLedgerName(playoff.second))) return null;
  return season.map(([club, w, d, l, gf, ga, points], i) => {
    const third = i === 2 && !!playoff;
    const promoted = i < automatic || (third && playoff !== null && playoff.winner === playoff.second);
    return {
      club, position: i + 1, w, d, l, gf, ga, points, deduction: 3 * w + d - points,
      playoff: third, promoted,
    };
  });
}
