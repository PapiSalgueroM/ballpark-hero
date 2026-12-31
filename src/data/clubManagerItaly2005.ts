import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// After the 2005 summer window. League sheets alone miss the reserves
// and the loan of Zé Rodolpho. See clubManagerItaly2005.py.
export const ITALY_2005 = 20050917;
export const cagliari05 = [
  { shirt: 1, bdf: 4049, name: 'Fabián Carini', position: 'GK', nation: 'Uruguay', age: 25, estimatedGbpM: 1.5, parent: 'Inter Milan' },
  { shirt: 2, bdf: 12655, name: 'Joe Bizera', position: 'CB', nation: 'Uruguay', age: 24, estimatedGbpM: 1.5 },
  { shirt: 3, bdf: 96961, name: 'Michele Canini', position: 'CB', nation: 'Italy', age: 19, priceEur: 350000 },
  { shirt: 4, bdf: 96792, name: 'Francesco Bega', position: 'CB', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 5, bdf: 96816, name: 'Daniele Conti', position: 'CDM', nation: 'Italy', age: 25, priceEur: 1000000 },
  { shirt: 6, bdf: 575, name: 'Diego López', position: 'CB', nation: 'Uruguay', age: 30, estimatedGbpM: 2.3, other: ['RB'] },
  { shirt: 7, bdf: 96135, name: 'Mauro Esposito', position: 'RW', nation: 'Italy', age: 25, retained: true },
  { shirt: 8, bdf: 96797, name: 'Massimo Gobbi', position: 'LB', nation: 'Italy', age: 24, priceEur: 2000000, other: ['CM'] },
  { shirt: 9, bdf: 96799, name: 'David Suazo', position: 'ST', nation: 'Honduras', age: 25, retained: true },
  { shirt: 12, bdf: 96972, name: 'Andrea Campagnolo', position: 'GK', nation: 'Italy', age: 26, priceEur: 400000 },
  { shirt: 13, bdf: 96922, name: 'Fabio Vignati', position: 'CB', nation: 'Italy', age: 20, estimatedGbpM: 0.4 },
  { shirt: 14, bdf: 96833, name: 'Francesco Pisano', position: 'RB', nation: 'Italy', age: 18, estimatedGbpM: 0.8, other: ['LB'] },
  { shirt: 16, bdf: 96631, name: 'Alessandro Budel', position: 'CDM', nation: 'Italy', age: 23, retained: true },
  { shirt: 18, bdf: 2074, name: 'Nelson Abeijón', position: 'CDM', nation: 'Uruguay', age: 31, retained: true },
  { shirt: 19, bdf: 97022, name: 'Andrea Cocco', position: 'ST', nation: 'Italy', age: 18, estimatedGbpM: 0.4 },
  { shirt: 20, bdf: 96923, name: 'Claudio Pani', position: 'CDM', nation: 'Italy', age: 18, estimatedGbpM: 0.4 },
  { shirt: 21, bdf: 96962, name: 'Andrea Capone', position: 'CAM', nation: 'Italy', age: 23, retained: true },
  { shirt: 22, bdf: 90855, name: 'Luca Tomasig', position: 'GK', nation: 'Italy', age: 21, estimatedGbpM: 0.4 },
  { shirt: 23, bdf: 96794, name: 'Antonio Langella', position: 'CF', nation: 'Italy', age: 27, retained: true },
  { shirt: 24, bdf: 96101, name: 'Alessandro Conticchio', position: 'CM', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 27, bdf: 96960, name: 'Andrea Cossu', position: 'CAM', nation: 'Italy', age: 24, priceEur: 3000000 },
  { shirt: 28, name: 'Nicola Lai', position: 'CM', nation: 'Italy', age: 18, estimatedGbpM: 0.4 },
  { shirt: 30, bdf: 95809, name: 'Claudio Ferrarese', position: 'RW', nation: 'Italy', age: 26, estimatedGbpM: 0.8 },
  { shirt: 31, bdf: 96376, name: 'Alessandro Agostini', position: 'LB', nation: 'Italy', age: 25, priceEur: 900000 },
] as const;

export const livorno05 = [
  { shirt: 1, bdf: 96628, name: 'Marco Amelia', position: 'GK', nation: 'Italy', age: 22, priceEur: 3000000 },
  { shirt: 2, bdf: 97038, name: 'Stefano Fanucci', position: 'CB', nation: 'Italy', age: 25, estimatedGbpM: 0.8 },
  { shirt: 4, bdf: 96388, name: 'Stefano Morrone', position: 'CM', nation: 'Italy', age: 26, priceEur: 1500000 },
  { shirt: 6, bdf: 96306, name: 'Fabio Galante', position: 'CB', nation: 'Italy', age: 31, estimatedGbpM: 1.5 },
  { shirt: 7, bdf: 92786, name: 'Marc Pfertzel', position: 'RB', nation: 'France', age: 23, retained: true },
  { shirt: 8, bdf: 96926, name: 'Luis Fernando Centi', position: 'CM', nation: 'Italy', age: 28, estimatedGbpM: 0.8 },
  { shirt: 9, bdf: 1055, name: 'Ibrahima Bakayoko', position: 'ST', nation: 'Ivory Coast', age: 28, retained: true },
  { shirt: 11, bdf: 90858, name: 'Zé Rodolpho', position: 'LM', nation: 'Brazil', age: 20, estimatedGbpM: 0.4, parent: 'Juventude' },
  { shirt: 13, bdf: 95879, name: 'Jorge Vargas', position: 'CB', nation: 'Chile', age: 28, estimatedGbpM: 2.3 },
  { shirt: 14, bdf: 99968, name: 'Paolo Ginestra', position: 'GK', nation: 'Italy', age: 25, estimatedGbpM: 0.8 },
  { shirt: 15, bdf: 96302, name: 'Diego De Ascentis', position: 'CDM', nation: 'Italy', age: 28, estimatedGbpM: 2.3, parent: 'Torino' },
  { shirt: 17, bdf: 96549, name: 'Nikola Lazetić', position: 'RM', nation: 'Serbia & Montenegro', age: 26, estimatedGbpM: 1.5 },
  { shirt: 19, bdf: 97036, name: 'Paolo Acerbis', position: 'GK', nation: 'Italy', age: 23, estimatedGbpM: 0.8, parent: 'AlbinoLeffe' },
  { shirt: 20, bdf: 96925, name: 'Raffaele Palladino', position: 'LW', nation: 'Italy', age: 20, priceEur: 4000000, parent: 'Juventus' },
  { shirt: 21, bdf: 96901, name: 'Paulinho', position: 'ST', nation: 'Brazil', age: 18, estimatedGbpM: 0.4 },
  { shirt: 22, name: 'Edoardo Grosso', position: 'GK', nation: 'Italy', age: 17, estimatedGbpM: 0.4 },
  { shirt: 23, bdf: 803, name: 'Francesco Coco', position: 'LB', nation: 'Italy', age: 27, retained: true, parent: 'Inter Milan' },
  { shirt: 24, bdf: 96080, name: 'Giuseppe Colucci', position: 'CM', nation: 'Italy', age: 24, priceEur: 2000000, parent: 'Hellas Verona' },
  { shirt: 26, name: 'Alessandro Gambadori', position: 'CDM', nation: 'Italy', age: 23, estimatedGbpM: 0.8 },
  { shirt: 28, bdf: 96548, name: 'Dario Passoni', position: 'CM', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 29, bdf: 6847, name: 'César Prates', position: 'RB', nation: 'Brazil', age: 29, retained: true },
  { shirt: 67, bdf: 96772, name: 'Gennaro Ruotolo', position: 'CM', nation: 'Italy', age: 37, estimatedGbpM: 0.4 },
  { shirt: 69, bdf: 95961, name: 'David Balleri', position: 'RB', nation: 'Italy', age: 35, retained: true },
  { shirt: 77, bdf: 96624, name: 'Alessandro Grandoni', position: 'CB', nation: 'Italy', age: 27, estimatedGbpM: 2.3, other: ['RB'] },
  { shirt: 79, bdf: 96819, name: 'Matteo Melara', position: 'RB', nation: 'Italy', age: 25, retained: true },
  { shirt: 99, bdf: 464, name: 'Cristiano Lucarelli', position: 'ST', nation: 'Italy', age: 29, retained: true },
  // Listed as a forward without a shirt number on the Italian roster.
  { shirt: null, name: 'Gabriele Falchini', position: 'ST', nation: 'Italy', age: 18, estimatedGbpM: 0.4 },
] as const;

const registrations = { Cagliari: cagliari05, Livorno: livorno05 };
type Club = keyof typeof registrations;
export function italyEstimates05(club: Club) {
  return registrations[club].filter(row => 'estimatedGbpM' in row).map(row => row.name);
}

function borrowed(club: Club) {
  return registrations[club].flatMap(row => 'parent' in row ? [{
    name: row.name, position: row.position, age: row.age, nation: row.nation,
    parent: row.parent, club, other: [],
    endDate: row.bdf === 90858 ? '2005-12-31' : '2006-06-30',
  } as const] : []);
}

// These two were already at their borrowing clubs in the previous edition.
export const italyLoans05 = [
  ...borrowed('Cagliari'), ...borrowed('Livorno'),
  { name: 'Andrea Giallombardo', position: 'LB', age: 24, nation: 'Italy', club: 'Lazio',
    parent: 'Livorno', other: [], endDate: '2006-06-30' },
  { name: 'Luca Vigiani', position: 'RM', age: 28, nation: 'Italy', club: 'Reggina',
    parent: 'Livorno', other: [], endDate: '2006-06-30' },
] as const;
export const rodolpho05 = italyLoans05.find(l => l.name === 'Zé Rodolpho')!;
export const italySummerLoans05 = italyLoans05.filter(l => l !== rodolpho05);

export function withItaly05(base: Record<string, BakedPlayer[]>) {
  function squad(club: Club): BakedPlayer[] {
    return registrations[club].map(row => {
      const { name: n, age: a, position: p, nation } = row;
      if ('retained' in row) {
        const previous = base[club].filter(player => player.n === n && player.a === a && player.p === p);
        if (previous.length !== 1) throw new Error('Check the 2005 registration for ' + n);
        return { ...previous[0], nation };
      }
      const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
      return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
    }).sort((a, b) => b.v - a.v);
  }
  return { ...base, Cagliari: squad('Cagliari'), Livorno: squad('Livorno') };
}

const cover = new Map(Object.entries(registrations).flatMap(([club, players]) => players.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', club, row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : [])));
export function italyRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Cagliari' && club !== 'Livorno')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
