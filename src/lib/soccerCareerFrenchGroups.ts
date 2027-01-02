import { clubKeyOf } from '@/data/clubRivalries';
import { frenchOrder } from '@/data/ligue1Seasons';
import first from '@/data/frenchEuropeanDraw2003.json';
import earliest from '@/data/germanEuropeanDraw.json';
import older from '@/data/germanEurope2018.json';
import newer from '@/data/germanCalendars2022.json';
import { drawAssociation } from './soccerCareerGermanDraw';
import { qualifyingAssociation } from './soccerEuropeanQualifying';

// Each pair follows the order of the playoff ties in leaguePathView.
// A replacement earns the berth of the winner of that route. These are
// simulated slots, not claims about the new club's historical coefficient.
// The Europa League holder's vacancy admitted third directly for three
// seasons. Pot order can differ from league order. Lyon was seeded above
// Lille in 2019/20 despite finishing behind them.
const editions: Record<number, { pots: string[][][]; playoff: string[]; places?: number[]; earlySlot?: string }> = {
  2003: { pots: first[2003], playoff: [], earlySlot: 'Marseille' },
  2004: { pots: first[2004], playoff: [], earlySlot: 'Monaco' },
  2005: { pots: earliest[2005], playoff: [], earlySlot: 'Real Betis' },
  2006: { pots: earliest[2006], playoff: [], earlySlot: 'Lille' },
  2007: { pots: earliest[2007], playoff: [], earlySlot: 'Liverpool' },
  2008: { pots: earliest[2008], playoff: [], earlySlot: 'Marseille' },
  2009: { pots: earliest[2009], playoff: [], earlySlot: 'Lyon', places: [2, 1] },
  2010: { pots: earliest[2010], playoff: [], earlySlot: 'Auxerre', places: [2, 1] },
  2011: { pots: earliest[2011], playoff: [], earlySlot: 'Lyon', places: [2, 1] },
  2012: { pots: earliest[2012], playoff: [], earlySlot: 'Lille', places: [2, 1] },
  2013: { pots: earliest[2013], playoff: [], earlySlot: 'Real Sociedad', places: [2, 1] },
  2014: { pots: earliest[2014], playoff: [], earlySlot: 'Porto' },
  2015: { pots: earliest[2015], playoff: [], earlySlot: 'Valencia' },
  2016: { pots: earliest[2016], playoff: [], earlySlot: 'Monaco' },
  2017: { pots: earliest[2017], playoff: [], earlySlot: 'Napoli' },
  2018: { pots: older[2018].pots, playoff: [], places: [1, 3, 2] },
  2019: { pots: older[2019].pots, playoff: [], places: [1, 3, 2] },
  2020: { pots: older[2020].pots, playoff: [], places: [1, 2, 3] },
  2021: { pots: older[2021].pots, playoff: ['Shakhtar Donetsk', 'Benfica'] },
  2022: { pots: newer[2022].pots, playoff: ['Benfica', 'Rangers'] },
  2023: { pots: newer[2023].pots, playoff: ['PSV Eindhoven', 'Braga'] },
};

type Entry = {
  order?: readonly string[];
  rank?: number;
  winners?: readonly string[];
  exempt?: string;
  holders?: boolean;
};

export function frenchGroupDraw(year: number, club: string, { order, rank, winners, exempt, holders }: Entry) {
  const field = editions[year];
  if (!field || !club || (field.places?.length === 3 && (winners || exempt))) return;
  const places = field.places ?? [1, 2];
  const own = clubKeyOf(club);
  const isMine = (team: string) => clubKeyOf(team) === own;
  if (field.earlySlot && exempt) return;
  if (winners && (winners.length !== (field.earlySlot ? 1 : 2) || !winners.some(isMine))) return;
  // A played table supersedes the historic qualifiers. A quick season
  // knows only our finish, so fill the remaining place from the archive.
  const table = order ?? frenchOrder[year - 1];
  const direct = table.slice(0, places.length);
  if (direct.length !== places.length) return;
  const archivedSlot = direct.findIndex(isMine);
  const titleSlot = holders && archivedSlot < 0;
  if (winners || titleSlot) {
    if (archivedSlot >= 0) {
      const replacement = table[places.length];
      if (!replacement) return;
      direct[archivedSlot] = replacement;
    }
  } else {
    const slot = rank && places.includes(rank) ? rank - 1 : Math.max(0, archivedSlot);
    if (archivedSlot >= 0) direct[archivedSlot] = direct[slot];
    direct[slot] = club;
  }

  let place = 0;
  const pots = field.pots.map((pot, i) => pot.map(([name, country], j) => {
    // Only the winner of this playoff takes the archived berth. In
    // 2003, 2004, 2006, 2008 to 2012 and 2016 a French team won it. A new direct pair
    // can displace the original qualifier.
    if (name === field.earlySlot) {
      if (winners) return [club, 'France'];
      if (country !== 'France' || (!order && !isMine(name) && !direct.includes(name))) return [name, country];
      return [table.find(team => !isMine(team) && !direct.includes(team)) ?? '', 'France'];
    }
    if (country === 'France') return [direct[places[place++] - 1], 'France'];
    if (i === 0 && j === 0 && titleSlot) return [club, 'France'];
    if (i === 0 && j === 0 && exempt) return [exempt, qualifyingAssociation(exempt) ?? ''];
    const index = field.playoff.indexOf(name);
    if (index < 0 || !winners) return [name, country];
    const winner = winners[index];
    return [winner, isMine(winner) ? 'France' : qualifyingAssociation(winner) ?? ''];
  }));
  const teams = pots.flat();
  if (teams.some(([name, country]) => !name || !country)
    || new Set(teams.map(([team]) => clubKeyOf(team))).size !== 32) return;
  // Liverpool entered as holders without England's draw protection in
  // 2005/06. Keep the club's actual country in the saved field.
  const associations = new Map(teams.map(([team, country]) => [team, drawAssociation(year, team, country)]));
  const otherPots = pots.filter(pot => !pot.some(([team]) => isMine(team)));
  if (otherPots.length !== 3) return;
  return {
    pots,
    opponents: teams.map(([team]) => team).filter(team => !isMine(team)),
    domestic: new Set(teams.filter(([, country]) => country === 'France').map(([team]) => clubKeyOf(team))),
    candidates(index: number, selected: string[]) {
      const blocked = new Set(['France', ...selected.map(team => associations.get(team))]);
      if (year >= 2014 && blocked.has('Russia')) blocked.add('Ukraine');
      if (year >= 2014 && blocked.has('Ukraine')) blocked.add('Russia');
      return otherPots[index].filter(([team, country]) => !blocked.has(drawAssociation(year, team, country))).map(([name]) => name);
    },
  };
}
