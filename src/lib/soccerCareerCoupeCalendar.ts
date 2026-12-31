import { clubKeyOf } from '@/data/clubRivalries';
import { frenchCalendar } from './soccerCareerFrenchCalendar';
import { shortSeasonFor } from './ligue1ShortSeason';
import type { PlayedLeague } from './soccerCareerPlayedLeague';

// RSSSF fran04.html. Bayonne was drawn first, but played in Paris.
const spring2004 = [
  ['Nantes', 'Brest', '0211'], ['Toulouse', 'Rennes', '0211'],
  ['Brive', 'Auxerre', '0210'], ['Bayonne', 'PSG', '0210'],
  ['Monaco', 'Lyon', '0211'], ['Châteauroux', 'Créteil', '0211'],
  ['Amiens', 'Caen', '0211'], ['Dijon', 'Reims', '0211'],
];

// RSSSF fran05.html. The Clermont vs Lyon winner visits the
// winner of Rennes vs Monaco in the third quarter-final slot.
const spring2005 = [
  ['Boulogne', 'Nantes', '0316'], ['Auxerre', 'PSG', '0302'],
  ['Nîmes', 'Nice', '0301'], ['Albi', 'Sochaux', '0302'],
  ['Rennes', 'Monaco', '0302'], ['Clermont', 'Lyon', '0301'],
  ['Sedan', 'Quevilly', '0301'], ['Lille', 'Grenoble', '0302'],
];

// RSSSF fran06.html. Nantes host PSG, who occupy the first final slot.
const spring2006 = [
  ['Calais', 'Brest', '0322'], ['Nantes', 'Dijon', '0321'],
  ['Lyon-Duchère', 'PSG', '0314'], ['Vitré', 'Lille', '0322'],
  ['Lyon', 'Bastia', '0321'], ['Marseille', 'Sochaux', '0322'],
  ['Colmar', 'Rennes', '0321'], ['Montpellier', 'Bordeaux', '0322'],
];

// RSSSF fran07.html. The second semifinal kicks off first.
const spring2007 = [
  ['Marseille', 'Lyon', '0131'], ['Montpellier', 'Vannes', '0130'],
  ['Libourne', 'Sedan', '0130'], ['Nantes', 'Lille', '0131'],
  ['Montceau', 'Bordeaux', '0131'], ['Clermont', 'Lens', '0131'],
  ['Monaco', 'Sochaux', '0130'], ['PSG', 'Valenciennes', '0130'],
];

// RSSSF fran08.html. The 7 May winner is listed first in the final.
const spring2008 = [
  ['Lyon', 'Sochaux', '0318'], ['Lorient', 'Metz', '0319'],
  ['Bordeaux', 'Lille', '0319'], ['Sedan', 'Angers', '0318'],
  ['Amiens', 'Arles', '0319'], ['Dijon', 'Tours', '0318'],
  ['Carquefou', 'Marseille', '0319'], ['PSG', 'Bastia', '0318'],
];

// RSSSF fran09.html. Keep the two halves of the draw in final-sheet order.
const spring2009 = [
  ['Dijon', 'Grenoble', '0303'], ['AC Ajaccio', 'Monaco', '0304'],
  ['Rennes', 'Lorient', '0304'], ['Rodez', 'PSG', '0304'],
  ['Boulogne', 'Toulouse', '0303'], ['Lille', 'Lyon', '0304'],
  ['Sedan', 'Vitré', '0304'], ['Guingamp', 'Le Mans', '0303'],
];

// RSSSF fran2010.html#coupefrance, ordered by quarter-final path.
// Lens vs Brest followed the delayed round of 32 on 17 February.
const spring2010 = [
  ['Bordeaux', 'Monaco', '0210'], ['Beauvais', 'Sochaux', '0209'],
  ['Lens', 'Brest', '0217'], ['Saint-Étienne', 'Vannes', '0210'],
  ['Quevilly', 'Rennes', '0209'], ['Boulogne', 'Guingamp', '0209'],
  ['Auxerre', 'Plabennec', '0210'], ['Vesoul', 'PSG', '0209'],
];

// RSSSF fran2011.html#coupefrance. The two semi-finals are in
// final-sheet order. Angers vs PSG was played second.
const spring2011 = [
  ['Chambéry', 'Sochaux', '0202'], ['Angers', 'Strasbourg', '0201'],
  ['Martigues', 'PSG', '0202'], ['Nancy', 'Le Mans', '0202'],
  ['Rennes', 'Reims', '0201'], ['Drancy', 'Nice', '0202'],
  ['Lille', 'Nantes', '0202'], ['Lorient', 'Metz', '0201'],
];

// RSSSF tablesf/fran2012.html#coupefrance. The federation moved the
// Bourg-Péronnas tie to Marseille. Keep the order used at the Vélodrome.
const spring2012 = [
  ['GFC Ajaccio', 'Drancy', '0208'], ['Châteauroux', 'Montpellier', '0208'],
  ['Dijon', 'PSG', '0215'], ['Lyon', 'Bordeaux', '0208'],
  ['Quevilly', 'Orléans', '0221'], ['Marseille', 'Bourg-Péronnas', '0215'],
  ['Valenciennes', 'Lille', '0208'], ['Rennes', 'Evian', '0207'],
];

// RSSSF tablesf/fran2013.html#coupefrance. The 8 May semi-final
// supplies the first team on the neutral final sheet.
const spring2013 = [
  ['Evian', 'Le Havre', '0226'], ['PSG', 'Marseille', '0227'],
  ['Saint-Étienne', 'Lille', '0226'], ['Lorient', 'Brest', '0227'],
  ['Sochaux', 'Troyes', '0226'], ['Vénissieux', 'Nancy', '0227'],
  ['Lens', 'Épinal', '0228'], ["Raon-l'Étape", 'Bordeaux', '0227'],
];

// RSSSF tablesf/fran2014.html#coupefrance. Île-Rousse and Moulins
// retain hosting rights in Ajaccio and Gueugnon respectively.
const spring2014 = [
  ['Auxerre', 'Rennes', '0212'], ['Lille', 'Caen', '0211'],
  ['Moulins', 'Sète', '0212'], ['Angers', 'CA Bastia', '0211'],
  ['Cannes', 'Montpellier', '0211'], ['Île-Rousse', 'Guingamp', '0212'],
  ['Nice', 'Monaco', '0212'], ['Lyon', 'Lens', '0213'],
];

// RSSSF tablesf/fran2015.html#coupefrance. Use the played dates and
// hosts for Metz and Monaco. Auxerre were first on the neutral sheet.
const spring2015 = [
  ['Metz', 'Brest', '0212'], ['Le Poiré', 'Auxerre', '0210'],
  ['Croix', 'Concarneau', '0210'], ['Yzeure', 'Guingamp', '0211'],
  ['PSG', 'Nantes', '0211'], ['Monaco', 'Rennes', '0211'],
  ['Boulogne', 'Quevilly', '0210'], ['Red Star', 'Saint-Étienne', '0210'],
];

// RSSSF tablesf/fran2016.html#coupefrance. List the ties by their
// quarter-final path. Marseille were first on the neutral final sheet.
const spring2016 = [
  ['Sochaux', 'Monaco', '0209'], ['Bordeaux', 'Nantes', '0210'],
  ['Granville', 'Bourg-en-Bresse', '0209'], ['Trélissac', 'Marseille', '0211'],
  ['Sarre-Union', 'Lorient', '0210'], ['Saint-Malo', 'GFC Ajaccio', '0209'],
  ['Troyes', 'Saint-Étienne', '0210'], ['PSG', 'Lyon', '0210'],
];

// RSSSF tablesf/fran2017.html#coupefrance. CA Bastia were in
// National, a different club from the Ligue 1 side Bastia.
const spring2017 = [
  ['CA Bastia', 'Angers', '0228'], ['Bordeaux', 'Lorient', '0228'],
  ['Fréjus', 'Auxerre', '0228'], ['Quevilly-Rouen', 'Guingamp', '0301'],
  ['Avranches', 'Strasbourg', '0301'], ['Niort', 'PSG', '0301'],
  ['Marseille', 'Monaco', '0301'], ['Bergerac', 'Lille', '0302'],
];

// RSSSF tablesf/fran2018.html#coupefrance. Les Herbiers and
// Chambly occupy the first half of the draw, PSG the second.
const spring2018 = [
  ['Auxerre', 'Les Herbiers', '0206'], ['Lens', 'Troyes', '0207'],
  ['Chambly', 'Granville', '0207'], ['Grenoble', 'Strasbourg', '0208'],
  ['Metz', 'Caen', '0207'], ['Montpellier', 'Lyon', '0207'],
  ['Sochaux', 'PSG', '0206'], ['Bourg-en-Bresse', 'Marseille', '0206'],
];

// RSSSF tablesf/fran2019.html#coupefrance. Keep both halves in
// bracket order so a different winner inherits the correct next date.
const spring2019 = [
  ['Guingamp', 'Lyon', '0207'], ['Bastia', 'Caen', '0205'],
  ['Rennes', 'Lille', '0206'], ['Metz', 'Orléans', '0205'],
  ['Villefranche', 'PSG', '0206'], ['Croix', 'Dijon', '0205'],
  ['Vitré', 'Lyon-Duchère', '0206'], ['Nantes', 'Toulouse', '0205'],
];

// RSSSF tablesf/fran2020.html#coupefrance, Coupe de France 2019/20.
// The order pairs winners in the slots of the next
// draw. Never feed historical winners or scores into a player's season.
const last16 = [
  ['Nice', 'Lyon', '0130'], ['Marseille', 'Strasbourg', '0129'],
  ['Limonest', 'Dijon', '0128'], ['Pau', 'PSG', '0129'],
  ['Épinal', 'Lille', '0129'], ['Monaco', 'Saint-Étienne', '0128'],
  ['Belfort', 'Montpellier', '0128'], ['Angers', 'Rennes', '0128'],
];

// RSSSF tablesf/fran2021.html#coupefrance. PSG vs Lille was brought
// forward to March, three weeks before the other last-16 ties.
const spring2021 = [
  ['Rumilly Vallières', 'Le Puy', '0407'], ['Saumur', 'Toulouse', '0407'],
  ['Red Star', 'Lyon', '0408'], ['Monaco', 'Metz', '0406'],
  ['Canet Roussillon', 'Boulogne', '0407'], ['Châteaubriant', 'Montpellier', '0407'],
  ['PSG', 'Lille', '0317'], ['Sedan', 'Angers', '0407'],
];

// RSSSF tablesf/fran2022.html#coupefrance. Each adjacent pair feeds
// one quarter-final. These are draw slots, not historical results.
const winter2022 = [
  ['PSG', 'Nice', '0131'], ['Marseille', 'Montpellier', '0129'],
  ['Bergerac', 'Saint-Étienne', '0130'], ['Toulouse', 'Versailles', '0129'],
  ['Nantes', 'Brest', '0128'], ['Reims', 'Bastia', '0129'],
  ['Lens', 'Monaco', '0130'], ['Nancy', 'Amiens', '0129'],
];

// RSSSF tablesf/fran2023.html#coupefrance. Adjacent slots feed
// the March and April draws even if a different club goes through.
const spring2023 = [
  ['Angers', 'Nantes', '0208'], ['Lorient', 'Lens', '0209'],
  ['Lyon', 'Lille', '0208'], ['Vierzon', 'Grenoble', '0208'],
  ['Marseille', 'PSG', '0208'], ['Paris FC', 'Annecy', '0208'],
  ['Toulouse', 'Reims', '0208'], ['Auxerre', 'Rodez', '0208'],
];

// RSSSF tablesf/fran2024.html#coupefrance. The PSG vs Brest and
// Montpellier vs Nice winners use the later March quarter-final.
const spring2024 = [
  ['Lyon', 'Lille', '0207'], ['Strasbourg', 'Le Havre', '0207'],
  ['Rouen', 'Monaco', '0208'], ['Saint-Priest', 'Valenciennes', '0207'],
  ['PSG', 'Brest', '0207'], ['Montpellier', 'Nice', '0207'],
  ['Le Puy', 'Laval', '0207'], ['Sochaux', 'Rennes', '0206'],
];

// RSSSF tablesf/fran2025.html#coupefrance. Feed the February ties
// into the quarter-final and semi-final draw slots in bracket order.
const spring2025 = [
  ['Troyes', 'Brest', '0204'], ['Lille', 'Dunkerque', '0204'],
  ['Stade Briochin', 'Nice', '0205'], ['Le Mans', 'PSG', '0204'],
  ['Cannes', 'Dives-Cabourg', '0205'], ['Toulouse', 'Guingamp', '0205'],
  ['Strasbourg', 'Angers', '0205'], ['Bourgoin-Jallieu', 'Reims', '0206'],
];

// RSSSF tablesf/fran2026.html#coupefrance. The first four slots
// lead to the 21 April semi-final. The other half plays on 22 April.
const spring2026 = [
  ['Lyon', 'Laval', '0204'], ['Troyes', 'Lens', '0204'],
  ['Marseille', 'Rennes', '0203'], ['Toulouse', 'Amiens', '0204'],
  ['Strasbourg', 'Monaco', '0205'], ['Reims', 'Le Mans', '0203'],
  ['Lorient', 'Paris FC', '0204'], ['Nice', 'Montpellier', '0204'],
];

export const isFrenchCupSeason = (league: Pick<PlayedLeague, 'year' | 'league' | 'frenchCalendar'>) =>
  league.league === 'Ligue 1' && (league.year === 2019
    || ((league.year >= 2003 && league.year <= 2025) && league.frenchCalendar === 'ligue-1-v1'));

export function frenchCupFixtures(league: PlayedLeague) {
  if (!isFrenchCupSeason(league)) return null;
  return league.year === 2019 ? shortSeasonFor(league.club) : frenchCalendar(league.year, league.club);
}

// FFF 2010/11 art. 6.2 used groups, with Ligue 2 and National
// together, and CFA and CFA2 together. From 2011/12, count divisions.
const levels2003 = new Map([
  ['Brest', 2], ['Châteauroux', 2], ['Créteil', 2], ['Amiens', 2],
  ['Caen', 2], ['Dijon', 2], ['Reims', 2], ['Brive', 3], ['Bayonne', 3],
]);
const levels2004 = new Map([
  ['Nîmes', 2], ['Sedan', 2], ['Grenoble', 2], ['Clermont', 2],
  ['Boulogne', 3], ['Albi', 3], ['Quevilly', 3],
]);
const levels2005 = new Map([
  ['Brest', 2], ['Bastia', 2], ['Dijon', 2], ['Montpellier', 2],
  ['Calais', 3], ['Lyon-Duchère', 3], ['Vitré', 3], ['Colmar', 3],
]);
const levels2006 = new Map([
  ['Libourne', 2], ['Montpellier', 2], ['Clermont', 2], ['Vannes', 2], ['Montceau', 3],
]);
const levels2007 = new Map([
  ['Sedan', 2], ['Angers', 2], ['Amiens', 2], ['Arles', 2], ['Dijon', 2], ['Tours', 2], ['Bastia', 2],
  ['Carquefou', 3],
]);
const levels2008 = new Map([
  ['Dijon', 2], ['AC Ajaccio', 2], ['Boulogne', 2], ['Sedan', 2], ['Guingamp', 2], ['Rodez', 2],
  ['Vitré', 3],
]);
const levels2009 = new Map([
  ['Guingamp', 2], ['Vannes', 2], ['Brest', 2], ['Beauvais', 2], ['Plabennec', 2],
  ['Vesoul', 3], ['Quevilly', 3],
]);
const levels2010 = new Map([
  ['Angers', 2], ['Strasbourg', 2], ['Metz', 2], ['Reims', 2], ['Nantes', 2], ['Le Mans', 2],
  ['Chambéry', 3], ['Drancy', 3], ['Martigues', 3],
]);
const levels2011 = new Map([
  ['GFC Ajaccio', 3], ['Drancy', 4], ['Châteauroux', 2], ['Quevilly', 3], ['Orléans', 3], ['Bourg-Péronnas', 4],
]);
const levels2012 = new Map([
  ['Lens', 2], ['Le Havre', 2], ['Épinal', 3], ["Raon-l'Étape", 4], ['Vénissieux', 5],
]);
const levels2013 = new Map([
  ['Angers', 2], ['CA Bastia', 2], ['Caen', 2], ['Auxerre', 2], ['Lens', 2],
  ['Cannes', 4], ['Moulins', 4], ['Île-Rousse', 5], ['Sète', 5],
]);
const levels2014 = new Map([
  ['Brest', 2], ['Auxerre', 2], ['Boulogne', 3], ['Red Star', 3], ['Le Poiré', 3],
  ['Quevilly', 4], ['Croix', 4], ['Concarneau', 4], ['Yzeure', 4],
]);
const levels2015 = new Map([
  ['Sochaux', 2], ['Bourg-en-Bresse', 2], ['Saint-Malo', 4], ['Trélissac', 4],
  ['Sarre-Union', 4], ['Granville', 5],
]);
const levels2016 = new Map([
  ['CA Bastia', 3], ['Fréjus', 4], ['Auxerre', 2], ['Quevilly-Rouen', 3],
  ['Avranches', 3], ['Strasbourg', 2], ['Niort', 2], ['Bergerac', 4],
]);
const levels2017 = new Map([
  ['Auxerre', 2], ['Lens', 2], ['Sochaux', 2], ['Bourg-en-Bresse', 2],
  ['Les Herbiers', 3], ['Chambly', 3], ['Grenoble', 3], ['Granville', 4],
]);
const levels2018 = new Map([
  ['Metz', 2], ['Orléans', 2], ['Villefranche', 3], ['Lyon-Duchère', 3],
  ['Croix', 4], ['Vitré', 4], ['Bastia', 5],
]);
const levels2019 = new Map([['Pau', 3], ['Belfort', 4], ['Épinal', 4], ['Limonest', 5]]);
const levels2020 = new Map([
  ['Toulouse', 2], ['Boulogne', 3], ['Red Star', 3], ['Sedan', 4], ['Châteaubriant', 4],
  ['Canet Roussillon', 4], ['Rumilly Vallières', 4], ['Le Puy', 4], ['Saumur', 5],
]);
const levels2021 = new Map([
  ['Nancy', 2], ['Amiens', 2], ['Toulouse', 2], ['Bastia', 2], ['Bergerac', 4], ['Versailles', 4],
]);
const levels2022 = new Map([
  ['Rodez', 2], ['Paris FC', 2], ['Annecy', 2], ['Grenoble', 2], ['Vierzon', 4],
]);
const levels2023 = new Map([
  ['Laval', 2], ['Valenciennes', 2], ['Sochaux', 3], ['Rouen', 3], ['Le Puy', 4], ['Saint-Priest', 5],
]);
const levels2024 = new Map([
  ['Troyes', 2], ['Guingamp', 2], ['Dunkerque', 2], ['Le Mans', 3], ['Stade Briochin', 4],
  ['Cannes', 4], ['Bourgoin-Jallieu', 5], ['Dives-Cabourg', 5],
]);
const levels2025 = new Map([
  ['Laval', 2], ['Troyes', 2], ['Amiens', 2], ['Reims', 2], ['Le Mans', 2], ['Montpellier', 2],
]);
const cupLevels = [levels2003, levels2004, levels2005, levels2006, levels2007, levels2008, levels2009, levels2010, levels2011, levels2012, levels2013, levels2014, levels2015, levels2016, levels2017, levels2018, levels2019, levels2020, levels2021, levels2022, levels2023, levels2024, levels2025];

export function frenchCupHosts(first: string, second: string, year = 2019): [string, string] {
  // Versailles had no suitable home ground. Toulouse and Nice hosted
  // the reversed ties. The same constraint holds for alternate opponents.
  if (year === 2021 && (first === 'Versailles' || second === 'Versailles')) {
    return first === 'Versailles' ? [second, first] : [first, second];
  }
  if (year === 2011 && first === 'Marseille' && second === 'Bourg-Péronnas') return [first, second];
  const levels = cupLevels[year - 2003] ?? levels2019;
  return (levels.get(second) ?? 1) - (levels.get(first) ?? 1) >= 2 ? [second, first] : [first, second];
}

// The four quarter-final dates and two semi-final dates are indexed
// by bracket slot. The order can differ from the order of kickoff.
type Draw = [string[][], [string, string, string, string], [string, string], string];
const drawBySeason: Partial<Record<number, Draw>> = {
  2003: [spring2004, ['0317', '0316', '0317', '0316'], ['0428', '0428'], '0529'],
  2004: [spring2005, ['0420', '0420', '0419', '0419'], ['0510', '0511'], '0604'],
  2005: [spring2006, ['0412', '0411', '0411', '0412'], ['0420', '0420'], '0429'],
  2006: [spring2007, ['0227', '0227', '0228', '0228'], ['0418', '0417'], '0512'],
  2007: [spring2008, ['0415', '0416', '0415', '0416'], ['0507', '0506'], '0524'],
  2008: [spring2009, ['0318', '0318', '0317', '0317'], ['0421', '0422'], '0509'],
  2009: [spring2010, ['0324', '0324', '0323', '0323'], ['0413', '0414'], '0501'],
  2010: [spring2011, ['0302', '0302', '0301', '0302'], ['0420', '0419'], '0514'],
  2011: [spring2012, ['0321', '0321', '0320', '0321'], ['0410', '0411'], '0428'],
  2012: [spring2013, ['0417', '0416', '0416', '0417'], ['0508', '0514'], '0531'],
  2013: [spring2014, ['0327', '0325', '0326', '0326'], ['0415', '0416'], '0503'],
  2014: [spring2015, ['0305', '0305', '0304', '0303'], ['0407', '0408'], '0530'],
  2015: [spring2016, ['0302', '0303', '0302', '0302'], ['0420', '0419'], '0521'],
  2016: [spring2017, ['0405', '0404', '0405', '0404'], ['0425', '0426'], '0527'],
  2017: [spring2018, ['0227', '0228', '0301', '0228'], ['0417', '0418'], '0508'],
  2018: [spring2019, ['0227', '0227', '0226', '0306'], ['0402', '0403'], '0427'],
  2019: [last16, ['0212', '0212', '0213', '0211'], ['0304', '0305'], '0724'],
  2020: [spring2021, ['0420', '0421', '0420', '0421'], ['0513', '0512'], '0519'],
  2021: [winter2022, ['0209', '0209', '0210', '0208'], ['0301', '0302'], '0507'],
  2022: [spring2023, ['0301', '0228', '0301', '0301'], ['0405', '0406'], '0429'],
  2023: [spring2024, ['0227', '0228', '0313', '0229'], ['0402', '0403'], '0525'],
  2024: [spring2025, ['0226', '0226', '0225', '0225'], ['0401', '0402'], '0524'],
  2025: [spring2026, ['0305', '0304', '0303', '0304'], ['0421', '0422'], '0522'],
};

export function frenchCupDraw(league: PlayedLeague) {
  const draw = drawBySeason[league.year];
  if (!draw || !frenchCupFixtures(league)) return null;
  const [opening, quarters, semis, final] = draw;
  const names = new Map(league.members.map(m => [clubKeyOf(m.club), m.club]));
  const entrant = (club: string) => names.get(clubKeyOf(club)) ?? club;
  return {
    last16: opening.map(([a, b, date]) => [entrant(a), entrant(b), date]),
    quarters: quarters.map(date => [date]),
    semis: semis.map(date => [date]),
    final: [final],
  };
}
