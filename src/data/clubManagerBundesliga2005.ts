import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// DFB 2005/06 registrations after the August deadline. The only delayed
// senior registration here is Lamprecht. See clubManagerBundesliga2005.py.
export const BUNDESLIGA_2005 = 20050918;
export const wolfsburg05 = [
  { shirt: 1, dfb: 28503, name: 'Simon Jentzsch', position: 'GK', nation: 'Germany', age: 28, priceEur: 3000000 },
  { shirt: 3, dfb: 416, name: 'Peter Van der Heyden', position: 'LB', nation: 'Belgium', age: 28, retained: 'Peter Van der Heyden' },
  { shirt: 4, dfb: 56569, name: 'Matthias Langkamp', position: 'CB', nation: 'Germany', age: 20, estimatedGbpM: 0.8 },
  { shirt: 5, dfb: 40812, name: 'Stefan Schnoor', position: 'CB', nation: 'Germany', age: 33, estimatedGbpM: 0.8 },
  { shirt: 6, dfb: 28532, name: 'Pablo Thiam', position: 'CDM', nation: 'Guinea', age: 30, retained: 'Pablo Thiam' },
  { shirt: 8, dfb: 40665, name: 'Marian Hristov', position: 'CM', nation: 'Bulgaria', age: 31, estimatedGbpM: 1.5 },
  { shirt: 9, dfb: 3960, name: 'Diego Klimowicz', position: 'ST', nation: 'Argentina', age: 30, retained: 'Diego Klimowicz' },
  { shirt: 10, dfb: 22679, name: "Andrés D'Alessandro", position: 'CAM', nation: 'Argentina', age: 23, retained: "Andrés D'Alessandro" },
  { shirt: 11, dfb: 7507, name: 'Mike Hanke', position: 'ST', nation: 'Germany', age: 21, priceEur: 3000000 },
  { shirt: 15, dfb: 19077, name: 'Cédric Makiadi', position: 'CM', nation: 'DR Congo', age: 20, priceEur: 250000 },
  { shirt: 16, dfb: 28008, name: 'Abuda', position: 'ST', nation: 'Brazil', age: 18, retained: 'Abuda', other: ['RW'] },
  { shirt: 17, dfb: 18200, name: 'Levan Tskitishvili', position: 'LM', nation: 'Georgia', age: 28, retained: 'Levan Tskitishvili' },
  { shirt: 18, dfb: 41191, name: 'Facundo Quiroga', position: 'CB', nation: 'Argentina', age: 26, retained: 'Facundo Quiroga' },
  { shirt: 19, dfb: 28512, name: 'Alex', position: 'RB', nation: 'Portugal', age: 25, priceEur: 2500000 },
  { shirt: 20, dfb: 47321, name: 'Mirko Hrgović', position: 'LB', nation: 'Bosnia and Herzegovina', age: 25, estimatedGbpM: 0.8 },
  { shirt: 21, dfb: 46471, name: 'Steve Marlet', position: 'ST', nation: 'France', age: 30, estimatedGbpM: 2.3 },
  { shirt: 22, dfb: 9186, name: 'Bojan Neziri', position: 'LB', nation: 'Serbia & Montenegro', age: 22, retained: 'Bojan Neziri', parent: 'Metalurh Donetsk' },
  { shirt: 26, dfb: 23101, name: 'Karsten Fischer', position: 'CDM', nation: 'Germany', age: 20, estimatedGbpM: 0.4 },
  { shirt: 27, dfb: 422, name: 'Miroslav Karhan', position: 'CM', nation: 'Slovakia', age: 28, retained: 'Miroslav Karhan', other: ['RM'] },
  { shirt: 29, dfb: 11288, name: 'Kevin Hofland', position: 'CB', nation: 'Netherlands', age: 25, retained: 'Kevin Hofland' },
  { shirt: 30, dfb: 28504, name: 'André Lenz', position: 'GK', nation: 'Germany', age: 31, retained: 'André Lenz' },
  { shirt: 31, dfb: 3120, name: 'Hans Sarpei', position: 'LB', nation: 'Ghana', age: 28, retained: 'Hans Sarpei', other: ['RB', 'CDM'] },
  { shirt: 32, dfb: 94, name: 'Christopher Lamprecht', position: 'RB', nation: 'Germany', age: 19, estimatedGbpM: 0.4 },
  { shirt: 33, dfb: 16472, name: 'Maik Franz', position: 'CB', nation: 'Germany', age: 23, priceEur: 1800000 },
  { shirt: 36, dfb: 22688, name: 'Juan Carlos Menseguez', position: 'RW', nation: 'Argentina', age: 20, retained: 'Juan Carlos Menseguez', other: ['CAM'] },
  { shirt: 40, dfb: 28505, name: 'Patrick Platins', position: 'GK', nation: 'Germany', age: 21, priceEur: 50000 },
] as const;

export const hertha05 = [
  { shirt: 1, dfb: 8370, name: 'Gerhard Tremmel', position: 'GK', nation: 'Germany', age: 26, priceEur: 625000 },
  { shirt: 3, dfb: 7498, name: 'Arne Friedrich', position: 'CB', nation: 'Germany', age: 25, retained: 'Arne Friedrich' },
  { shirt: 4, dfb: 40743, name: 'Dick van Burik', position: 'CB', nation: 'Netherlands', age: 31, retained: 'Dick van Burik' },
  { shirt: 5, dfb: 16937, name: 'Niko Kovač', position: 'CDM', nation: 'Croatia', age: 33, retained: 'Niko Kovac' },
  { shirt: 6, dfb: 4142, name: 'Gilberto', position: 'LM', nation: 'Brazil', age: 28, retained: 'Gilberto', other: ['LB'] },
  { shirt: 7, dfb: 28320, name: 'Yıldıray Baştürk', position: 'CAM', nation: 'Turkey', age: 26, retained: 'Yıldıray Baştürk' },
  { shirt: 8, dfb: 14945, name: 'Pál Dárdai', position: 'CDM', nation: 'Hungary', age: 28, retained: 'Pál Dárdai' },
  { shirt: 9, dfb: 14957, name: 'Marko Pantelić', position: 'ST', nation: 'Serbia & Montenegro', age: 26, priceEur: 1000000, parent: 'Red Star Belgrade' },
  { shirt: 10, dfb: 28519, name: 'Marcelinho Paraíba', position: 'CAM', nation: 'Brazil', age: 29, retained: 'Marcelinho Paraíba' },
  { shirt: 11, dfb: 6541, name: 'Ellery Cairo', position: 'RW', nation: 'Netherlands', age: 26, retained: 'Ellery Cairo' },
  { shirt: 12, dfb: 14936, name: 'Christian Fiedler', position: 'GK', nation: 'Germany', age: 29, retained: 'Christian Fiedler' },
  { shirt: 14, dfb: 14940, name: 'Josip Šimunić', position: 'CB', nation: 'Croatia', age: 26, retained: 'Josip Simunic' },
  { shirt: 16, dfb: 28514, name: 'Ashkan Dejagah', position: 'RW', nation: 'Germany', age: 18, priceEur: 400000 },
  { shirt: 17, dfb: 28507, name: 'Alexander Madlung', position: 'CB', nation: 'Germany', age: 22, priceEur: 1250000 },
  { shirt: 18, dfb: 1887, name: 'Artur Wichniarek', position: 'ST', nation: 'Poland', age: 27, estimatedGbpM: 1.5 },
  { shirt: 19, dfb: 14979, name: 'Andreas Schmidt', position: 'CDM', nation: 'Germany', age: 31, estimatedGbpM: 0.4 },
  { shirt: 20, dfb: 9727, name: 'Andreas Neuendorf', position: 'CM', nation: 'Germany', age: 29, retained: 'Andreas Neuendorf' },
  { shirt: 21, dfb: 14956, name: 'Solomon Okoronkwo', position: 'ST', nation: 'Nigeria', age: 17, estimatedGbpM: 0.4 },
  { shirt: 22, dfb: 28400, name: 'Oliver Schröder', position: 'CDM', nation: 'Germany', age: 24, retained: 'Oliver Schröder' },
  { shirt: 24, dfb: 598, name: 'Nando Rafael', position: 'ST', nation: 'Germany', age: 20, priceEur: 1500000 },
  { shirt: 27, dfb: 26461, name: 'Kevin-Prince Boateng', position: 'CAM', nation: 'Germany', age: 17, priceEur: 300000 },
  { shirt: 28, dfb: 14944, name: 'Sofian Chahed', position: 'RB', nation: 'Tunisia', age: 21, priceEur: 250000 },
  { shirt: 29, dfb: 24382, name: 'Malik Fathi', position: 'LB', nation: 'Germany', age: 21, priceEur: 1500000 },
  { shirt: 32, dfb: 1879, name: 'Thorben Marx', position: 'CDM', nation: 'Germany', age: 23, retained: 'Thorben Marx' },
  { shirt: 33, dfb: 21444, name: 'Kevin Stuhr-Ellegaard', position: 'GK', nation: 'Denmark', age: 21, priceEur: 900000 },
  { shirt: 34, dfb: 484, name: 'Sejad Salihović', position: 'CM', nation: 'Bosnia and Herzegovina', age: 20, priceEur: 450000 },
  { shirt: 35, dfb: 3513, name: 'Christopher Samba', position: 'CB', nation: 'Congo', age: 20, priceEur: 100000 },
  { shirt: 36, dfb: 247, name: 'Pascal Bieler', position: 'LB', nation: 'Germany', age: 18, estimatedGbpM: 0.4 },
  { shirt: 37, dfb: 8387, name: 'Christian Müller', position: 'CAM', nation: 'Germany', age: 20, retained: 'Christian Müller' },
] as const;

export const lamprecht05 = { name: 'Christopher Lamprecht', firstSquad: '2005-10-01' } as const;
const registrations = { Wolfsburg: wolfsburg05, 'Hertha BSC': hertha05 };
type Club = keyof typeof registrations;
export function bundesligaEstimates05(club: Club) {
  return registrations[club].filter(row => 'estimatedGbpM' in row).map(row => row.name);
}

const neziri = wolfsburg05.find(row => 'parent' in row)!;
const pantelic = hertha05.find(row => 'parent' in row)!;
export const neziri05 = { ...neziri, club: 'Wolfsburg', other: [], endDate: '2006-06-30' } as const;
// Use the recorded €2.6m purchase as the game option, with the same
// conversion as the squad values. The loan fee was paid before this start.
export const pantelic05 = { ...pantelic, club: 'Hertha BSC', other: [], endDate: '2006-06-01',
  purchase: gbpM(usdOfEur(2600000), 1) } as const;
export const bundesligaLoans05 = [neziri05, pantelic05] as const;

export function withBundesliga05(base: Record<string, BakedPlayer[]>) {
  function squad(club: Club): BakedPlayer[] {
    return registrations[club].map(row => {
      const { name: n, age: a, position: p, nation } = row;
      if ('retained' in row) {
        const previous = base[club].filter(player => player.n === row.retained && player.a === a);
        if (previous.length !== 1) throw new Error('Check the 2005 registration for ' + n);
        return { ...previous[0], n, p, nation };
      }
      const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
      return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
    }).sort((a, b) => b.v - a.v);
  }
  return { ...base, Wolfsburg: squad('Wolfsburg'), 'Hertha BSC': squad('Hertha BSC') };
}

const cover = new Map(Object.entries(registrations).flatMap(([club, players]) => players.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', club, row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : [])));
export function bundesligaRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Wolfsburg' && club !== 'Hertha BSC')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
