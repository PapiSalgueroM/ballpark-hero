import fields from '@/data/germanEuropeanDraw.json';
import directGroups from '@/data/germanEurope2018.json';
import finalGroups from '@/data/germanCalendars2022.json';

const directFields: Readonly<Partial<Record<number, { pots: string[][][] }>>> = { ...directGroups, ...finalGroups };

// Each German qualifying winner takes the open place. When the real
// German entrant lost, this replaces the side it just beat in the save.
const qualifierSlots: Readonly<Partial<Record<number, string>>> = {
  2005: 'Werder Bremen', 2006: 'Hamburg', 2007: 'Werder Bremen', 2008: 'Atlético Madrid',
  2009: 'Stuttgart', 2010: 'Werder Bremen', 2011: 'Bayern Munich', 2012: 'Dynamo Kyiv',
  2013: 'Schalke 04', 2014: 'Leverkusen', 2015: 'Leverkusen', 2016: 'Gladbach', 2017: 'Liverpool',
};

// Schalke's 67.078 coefficient puts them between Sporting and Juventus.
// A German club already in the draw keeps its own seed. Otherwise the
// simulated qualifier takes Schalke's spot and Atlético miss out.
function romePots(club: string) {
  const pots = fields[2008];
  const entrant = pots.flat().some(([name]) => name === club) ? 'Schalke 04' : club;
  return [
    pots[0],
    [...pots[1].slice(0, 7), [entrant, 'Germany']],
    [pots[1][7], ...pots[2].slice(0, 7)],
    [pots[2][7], ...pots[3].filter(([name]) => name !== 'Atlético Madrid')],
  ];
}

// If Liverpool go out, Celtic lead the fourth pot and move up a seed.
// Hoffenheim enter in pot four. A different simulated qualifier takes
// that place unless already seeded, in which case Hoffenheim stay in.
function kyivPots(club: string) {
  const pots = fields[2017];
  const fourth = pots.flat().some(([name]) => name === club) ? 'Hoffenheim' : club;
  return pots.map(pot => pot.map(pair => pair[0] === 'Liverpool' ? ['Celtic', 'Scotland']
    : pair[0] === 'Celtic' ? [fourth, 'Germany'] : pair));
}

// Kyiv were the last seed in pot two in 2012. If they lose, Olympiacos
// and Celtic each advance one pot. A German club already in the field
// keeps its historical seed and Gladbach fill the fourth German berth.
function wembleyPots(club: string) {
  const pots = fields[2012];
  const fourth = pots.flat().some(([name]) => name === club) ? 'Gladbach' : club;
  return pots.map(pot => pot.map(pair => pair[0] === 'Dynamo Kyiv' ? ['Olympiacos', 'Greece']
    : pair[0] === 'Olympiacos' ? ['Celtic', 'Scotland']
      : pair[0] === 'Celtic' ? [fourth, 'Germany'] : pair));
}

// Liverpool entered as holders in 2005 without England's country protection.
// Apply this to every group and the last 16 without changing their nationality.
export function drawAssociation(year: number, club: string, nation: string) {
  return year === 2005 && club === 'Liverpool' ? 'holders' : nation;
}

export function germanEuropeanDraw(year: number, club: string, wonQualifier: boolean, fullField = false) {
  const qualifyingSlot = qualifierSlots[year];
  const direct = directFields[year];
  if (!qualifyingSlot && (!direct || wonQualifier)) return;
  const reseed = fullField && wonQualifier;
  const pots = reseed && year === 2008 ? romePots(club)
    : reseed && year === 2012 ? wembleyPots(club)
    : reseed && year === 2017 ? kyivPots(club) : direct?.pots ?? (fields as Record<number, string[][][]>)[year];
  const field = pots.flat();
  const countries = new Map(field.map(([team, country]) => [team, country]));
  // A simulated direct entrant without a recorded seed replaces the
  // lowest seeded German slot. Never add a 33rd team to the draw.
  // A simulated fourth-place finish can send an already seeded club
  // through the playoff. Keep its recorded pot and the original field.
  const seeded = fullField && countries.has(club);
  const slot = wonQualifier && !seeded ? qualifyingSlot
    : countries.has(club) ? club : field.filter(([, country]) => country === 'Germany').at(-1)![0];
  const otherPots = pots.filter(pot => !pot.some(([team]) => team === slot));
  const opponents = field.map(([team]) => team).filter(team => team !== slot && team !== club);
  const association = (team: string) => drawAssociation(year, team, countries.get(team)!);
  return {
    opponents, slot, pots,
    candidates(index: number, selected: string[]) {
      const blocked = new Set(['Germany', ...selected.map(association)]);
      if (year >= 2014 && blocked.has('Russia')) blocked.add('Ukraine');
      if (year >= 2014 && blocked.has('Ukraine')) blocked.add('Russia');
      return otherPots[index].filter(([team]) => !blocked.has(association(team))).map(([team]) => team);
    },
  };
}
