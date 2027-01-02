import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const BLACKPOOL_2010 = 20100905;
type Role = BakedPlayer['p'];
// 11v11 ID, shirt, name, position, nation, age on 1 January, price, other roles.
// Price = [player-scores ID, euros], estimated £m or null for unchanged.
type Row = [number, number, string, Role, string, number, [number, number] | number | null, Role[]?];
export const blackpool10: Row[] = [
  [2193, 1, 'Paul Rachubka', 'GK', 'USA', 28, null],
  [4874, 2, 'Danny Coid', 'RB', 'England', 28, 0.6],
  [3670, 3, 'Stephen Crainey', 'LB', 'Scotland', 28, 0.7],
  [15899, 4, 'Keith Southern', 'CM', 'England', 28, 0.8, ['RM', 'LM']],
  [49866, 5, 'Neal Eardley', 'RB', 'Wales', 21, 0.5],
  [6209, 6, 'Ian Evatt', 'CB', 'England', 28, null],
  [49561, 7, 'Billy Clarke', 'CF', 'Ireland', 22, null],
  [224894, 8, 'Malaury Martin', 'CDM', 'France', 21, [40875, 500000]],
  [1399, 9, 'Marlon Harewood', 'ST', 'England', 30, 0.8],
  [4883, 10, 'Brett Ormerod', 'ST', 'England', 33, 0.8, ['LW']],
  [6309, 11, 'David Vaughan', 'CM', 'Wales', 26, [14178, 1000000], ['RM', 'LM', 'CDM']],
  [10319, 12, 'Gary Taylor-Fletcher', 'RW', 'England', 28, null, ['ST', 'LW', 'RM', 'LM']],
  [229713, 13, 'Mark Halstead', 'GK', 'England', 19, 0.4],
  [228986, 14, 'Elliot Grandin', 'CAM', 'France', 22, [56785, 1000000], ['ST', 'RM', 'CM', 'LM', 'RW']],
  [19999, 15, 'Alex Baptiste', 'CB', 'England', 23, null, ['RB', 'LB', 'CM']],
  [20218, 16, 'Luke Varney', 'ST', 'England', 27, 1.0, ['LW', 'LM']],
  [226254, 17, 'Chris Basham', 'CB', 'England', 21, [52495, 1000000], ['RB']],
  [598, 18, 'Jason Euell', 'LW', 'Jamaica', 32, null, ['ST']],
  [236395, 19, 'Ludovic Sylvestre', 'CM', 'France', 25, [43248, 1500000], ['RM', 'LM']],
  [226751, 20, 'Craig Cathcart', 'CB', 'Northern Ireland', 20, null],
  [8255, 21, 'Matt Gilks', 'GK', 'Scotland', 27, null],
  [228580, 23, 'Matt Phillips', 'RW', 'Scotland', 18, [77274, 200000], ['RM']],
  [20151, 24, 'Rob Edwards', 'CB', 'Wales', 27, 0.9],
  [39755, 26, 'Charlie Adam', 'CM', 'Scotland', 24, null, ['LM', 'RM']],
  [49139, 27, 'Ishmel Demontagnac', 'LM', 'England', 21, 0.8],
  [224349, 28, 'Richard Kingson', 'GK', 'Ghana', 31, null],
  [20400, 29, 'David Carney', 'LB', 'Australia', 26, 0.6, ['LM']],
  [230804, 30, 'Stephen Husband', 'CM', 'Scotland', 19, 0.7],
  [143967, 31, 'Dekel Keinan', 'CB', 'Israel', 25, 1.0],
  [14694, 39, 'DJ Campbell', 'ST', 'England', 28, [37896, 1500000]],
];

export const estimatesPool10 = new Set(blackpool10.filter(t => typeof t[6] === 'number'
  || [6, 20, 21, 28].includes(t[1])).map(t => t[2]));

export function withBlackpool10(base: Record<string, BakedPlayer[]>) {
  const squad = blackpool10.map(([, , n, p, nation, a, price]) => {
    if (price === null) {
      const old = base.Blackpool.find(r => r.n === n && r.p === p && r.a === a);
      if (!old) throw new Error('Check Blackpool registration for ' + n);
      return { ...old, nation };
    }
    const quoted = Array.isArray(price);
    const usd = quoted ? usdOfEur(price[1]) : price * 1e6 / .75;
    return { n, p, nation, a, v: gbpM(usd, quoted ? 5 : 1), r: ratingOf(usd) };
  });
  return { ...base, Blackpool: squad.sort((a, b) => b.v - a.v) };
}

const cover = new Map(blackpool10.map(([, , name, pos, , age, , other]) =>
  [JSON.stringify(['era2010', 'Blackpool', name, pos, 2010 - age, 0]), other]));

export function poolRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated || (!p.worldRosterKey && club !== 'Blackpool')) return;
  return cover.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}

const [, , name, position, nation, age, , other] = blackpool10.find(t => t[1] === 16)!;
export const varney10 = { name, position, nation, age, other: other ?? [],
  parent: 'Derby County', club: 'Blackpool', endDate: '2011-05-31' } as const;
