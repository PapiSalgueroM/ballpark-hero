import { isLoanEdition, openingDeals20, revisedPairing20, withLoans20, type LoanEdition } from './clubManagerLoans2020';
import type { BakedPlayer } from './clubManagerRosters';
import { withSheffield2020 } from './clubManagerSheffield2020';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Keep the original, Sheffield and October editions readable.
export const OCT_2020 = 202010;
export type Squads20 = 1 | typeof OCT_2020 | LoanEdition;
export function isSquads20(value: unknown): value is Squads20 {
  return value === 1 || value === OCT_2020 || isLoanEdition(value);
}

// https://www.kaggle.com/datasets/davidcariboo/player-scores/versions/679
// Match players and dated valuations to appearances by ID. Skip borrowed
// defenders and reserve registrations. Price uses the last row by 31 October.
// ID, name, country, birth year, valuation date (2020 MMDD), thousands of EUR.
// All ten birthdays fall after 1 January, the age cutoff for this era.
type Defender = readonly [number, string, string, number, string, number];
export const defenders2020: Readonly<Record<string, readonly Defender[]>> = {
  'Celta Vigo': [
    [358250, 'Joseph Aidoo', 'Ghana', 1995, '1008', 7000],
    [64134, 'Néstor Araújo', 'Mexico', 1991, '1008', 7000],
  ],
  Granada: [
    [257376, 'Domingos Duarte', 'Portugal', 1995, '1008', 10000],
    [95963, 'Germán Sánchez', 'Spain', 1986, '1008', 800],
  ],
  Parma: [
    [358165, 'Yordan Osorio', 'Venezuela', 1994, '1029', 3000],
    [59699, 'Simone Iacoponi', 'Italy', 1987, '0825', 1600],
    [543727, 'Botond Balogh', 'Hungary', 2002, '1029', 300],
  ],
  Augsburg: [
    [106405, 'Jeffrey Gouweleeuw', 'Netherlands', 1991, '0408', 9500],
    [278343, 'Felix Uduokhai', 'Germany', 1997, '0708', 10000],
    [314295, 'Reece Oxford', 'England', 1998, '0916', 2000],
  ],
};

export function revisedClub20(version: Squads20 | undefined, club: string): boolean {
  return version !== undefined && (['Sheffield United', 'West Brom', 'Manchester United', 'Alavés', 'RB Leipzig'].includes(club)
    || version !== 1 && Object.prototype.hasOwnProperty.call(defenders2020, club)
    || revisedPairing20(version, club)
    || isLoanEdition(version) && openingDeals20(version).some(l => club === l.parent || club === l.club));
}

export function squads20(base: Record<string, BakedPlayer[]>, version: Squads20) {
  const out = withSheffield2020(base);
  if (version !== 1) {
    for (const [club, rows] of Object.entries(defenders2020)) {
      const extra = rows.map(([, n, nation, year, , euros]) => {
        const usd = usdOfEur(euros * 1000);
        return { n, nation, p: 'CB' as const, a: 2019 - year, r: ratingOf(usd), v: gbpM(usd) };
      });
      out[club] = [...out[club], ...extra].sort((a, b) => b.v - a.v);
    }
  }
  return isLoanEdition(version) ? withLoans20(out, version) : out;
}
