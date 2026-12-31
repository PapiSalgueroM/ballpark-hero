import { gbpM, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// New saves only. The transfer lists date the early return to 5 November.
// Mainz announced the deal on the 6th. The fee was not disclosed, so the
// game uses the reported figure. See scripts/qa/clubManagerMainz2010.py.
export const MAINZ_2010 = 20100913;
export const mainzDay = '2010-11-05';
export const mainzFee = gbpM(usdOfEur(1100000), 1);
export const polanski10 = {
  name: 'Eugen Polanski', club: 'Mainz', parent: 'Getafe', position: 'CDM',
  age: 23, nation: 'Poland', other: ['CM', 'LM', 'RM'], endDate: '2011-06-30',
} as const;
