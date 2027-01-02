import { getEraLeagueClubs } from './careerEras';
import { keyedRng } from './keyedRng';
import type { CareerState } from './soccerCareerEngine';

const priorities = ['Starts', 'Salary', 'Security'] as const;
type Priority = typeof priorities[number];
export type Request = 'wage' | 'role' | 'term';
export interface Offer {
  request?: Request;
  club: string;
  wage: number;
  years: number;
  starts: number;
  counter?: 'accepted' | 'declined';
}
export interface Client {
  returningFrom?: string;
  name: string;
  age: number;
  position: string;
  overall: number;
  priority: Priority;
  offers: Offer[];
}
export interface Representation {
  signed: number;
  name: string;
  club: string;
  position: string;
  age: number;
  rating: number;
  years: number;
  wage: number;
  projection: number;
  fee: number;
  retained: boolean;
  support?: number;
  reviews: { starts: number; rating: number }[];
}
export interface AgencyState {
  portfolio?: Representation[];
  invested?: number;
  season: number;
  reputation: number;
  fees: number;
  completed: number;
  clients: Client[];
  selected?: number;
  last?: Omit<Offer, 'counter'> & { name: string; priority: Priority; fee: number; metPriority: boolean };
}

/** Fictional free agents. Keep both proposals in the save until one is signed. */
export function agencyClients(career: CareerState, season: number, reputation: number): Client[] {
  const year = career.seasons[career.seasons.length - 1].year + season;
  const rng = keyedRng(`agency-v1|${career.playerName}|${career.nationality}|${year}|${season}`);
  const clubs = Array.from(new Set(Object.values(getEraLeagueClubs(year)).flat()));
  const take = <T>(list: T[]): T => list.splice(Math.floor(rng() * list.length), 1)[0];
  const firsts = ['Emil', 'Owen', 'Nuno', 'Joel', 'Luca', 'Ravi', 'Marco', 'Yanis', 'Jasper', 'Tomas', 'Kai', 'Idris'];
  const lasts = ['Vale', 'Alves', 'Legrand', 'Sato', 'Keller', 'Hale', 'Rossi', 'Morel', 'Hassan', 'Dalen', 'Silva', 'Costa'];
  const positions = ['ST', 'GK', 'CB', 'CM', 'LB', 'RW', 'CAM', 'RB'];
  const wishes = [...priorities];
  return [true, false].map(young => {
    const age = (young ? 18 : 24) + Math.floor(rng() * (young ? 5 : 7));
    const overall = Math.min(92, (young ? 68 : 73) + Math.floor(reputation / 10) + Math.floor(rng() * 9));
    const wage = Math.round(8 * Math.pow(1.13, overall - 68)) * 1000;
    const longer = rng() < 0.5;
    return {
      name: `${take(firsts)} ${take(lasts)}`, age, overall, position: take(positions), priority: take(wishes),
      offers: [
        { club: take(clubs), wage, years: longer ? 4 : 2, starts: 22 + Math.floor(rng() * 8) },
        { club: take(clubs), wage: Math.round(wage * (1.05 + rng() * 0.25)), years: longer ? 2 : 4, starts: 7 + Math.floor(rng() * 12) },
      ],
    };
  });
}
